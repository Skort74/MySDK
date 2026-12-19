use axum::{
    http::{header, HeaderMap, HeaderValue, StatusCode},
    Json,
};
use chrono::{Duration, Utc};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use uuid::Uuid;

pub const COOKIE_NAME: &str = "mysdk_token";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Claims {
    pub sub: Uuid,
    pub role: String,
    pub exp: usize,
}

pub fn make_token(user_id: Uuid, role: &str, secret: &str) -> Result<String, (StatusCode, Json<Value>)> {
    let exp = (Utc::now() + Duration::days(7)).timestamp() as usize;
    let claims = Claims {
        sub: user_id,
        role: role.to_string(),
        exp,
    };
    encode(&Header::default(), &claims, &EncodingKey::from_secret(secret.as_bytes()))
        .map_err(|_| err(StatusCode::INTERNAL_SERVER_ERROR, "Gagal membuat token"))
}

pub fn auth_cookie(token: &str, secure: bool) -> HeaderValue {
    let sec = if secure { "; Secure" } else { "" };
    let val = format!("{COOKIE_NAME}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800{sec}");
    HeaderValue::from_str(&val).expect("valid cookie header")
}

pub fn clear_cookie(secure: bool) -> HeaderValue {
    let sec = if secure { "; Secure" } else { "" };
    let val = format!("{COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{sec}");
    HeaderValue::from_str(&val).expect("valid cookie header")
}

pub fn require_user(headers: &HeaderMap, secret: &str) -> Result<Claims, (StatusCode, Json<Value>)> {
    let cookie_header = headers
        .get(header::COOKIE)
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| err(StatusCode::UNAUTHORIZED, "Silakan login terlebih dahulu"))?;

    let token = cookie_header
        .split(';')
        .filter_map(|part| part.trim().split_once('='))
        .find(|(k, _)| *k == COOKIE_NAME)
        .map(|(_, v)| v)
        .ok_or_else(|| err(StatusCode::UNAUTHORIZED, "Sesi tidak ditemukan"))?;

    decode::<Claims>(
        token,
        &DecodingKey::from_secret(secret.as_bytes()),
        &Validation::default(),
    )
    .map(|d| d.claims)
    .map_err(|_| err(StatusCode::UNAUTHORIZED, "Sesi tidak valid atau kedaluwarsa"))
}

pub fn require_role(
    headers: &HeaderMap,
    secret: &str,
    expected: &str,
) -> Result<Claims, (StatusCode, Json<Value>)> {
    let claims = require_user(headers, secret)?;
    if claims.role != expected {
        return Err(err(StatusCode::FORBIDDEN, "Akses ditolak"));
    }
    Ok(claims)
}

pub fn err(status: StatusCode, msg: &str) -> (StatusCode, Json<Value>) {
    (status, Json(json!({ "error": msg })))
}
