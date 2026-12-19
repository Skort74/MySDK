mod auth;

use auth::{auth_cookie, clear_cookie, err, make_token, require_role, require_user};
use axum::{
    extract::{DefaultBodyLimit, Multipart, Path, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
    response::IntoResponse,
    routing::{get, patch, post},
    Json, Router,
};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::{postgres::PgPoolOptions, FromRow, PgPool};
use std::env;
use tower_http::cors::CorsLayer;
use uuid::Uuid;

const MAX_UPLOAD_BYTES: usize = 5 * 1024 * 1024;

#[derive(Clone)]
struct AppState {
    db: PgPool,
    http: reqwest::Client,
    supabase_url: String,
    supabase_service_key: String,
    supabase_bucket: String,
    jwt_secret: String,
    cookie_secure: bool,
}

type ApiResult<T> = Result<T, (StatusCode, Json<Value>)>;

#[derive(Serialize, FromRow)]
struct UserRow {
    id: Uuid,
    name: String,
    email: String,
    role: String,
    is_active: bool,
    created_at: DateTime<Utc>,
}

#[derive(FromRow)]
struct AuthUserRow {
    id: Uuid,
    name: String,
    email: String,
    password_hash: String,
    role: String,
    is_active: bool,
}

#[derive(Serialize, FromRow)]
struct WarungRow {
    id: Uuid,
    owner_id: Uuid,
    name: String,
    description: Option<String>,
    is_open: bool,
    is_active: bool,
    created_at: DateTime<Utc>,
}

#[derive(Serialize, FromRow)]
struct MenuRow {
    id: Uuid,
    warung_id: Uuid,
    name: String,
    description: Option<String>,
    price: i32,
    photo_url: Option<String>,
    is_available: bool,
    created_at: DateTime<Utc>,
}

#[derive(Serialize, FromRow)]
struct OrderRow {
    id: Uuid,
    order_code: String,
    customer_id: Uuid,
    warung_id: Uuid,
    status: String,
    total_price: i32,
    promo_code: Option<String>,
    discount_amount: i32,
    payment_method: Option<String>,
    payment_status: String,
    paid_at: Option<DateTime<Utc>>,
    note: Option<String>,
    created_at: DateTime<Utc>,
    updated_at: DateTime<Utc>,
}

#[derive(Serialize, FromRow)]
struct PromoRow {
    id: Uuid,
    warung_id: Uuid,
    code: String,
    discount_amount: i32,
    min_order: i32,
    is_active: bool,
    expires_at: Option<DateTime<Utc>>,
    created_at: DateTime<Utc>,
}

#[derive(Serialize, FromRow)]
struct ReservationRow {
    id: Uuid,
    customer_id: Uuid,
    warung_id: Uuid,
    table_count: i32,
    reserved_for: DateTime<Utc>,
    status: String,
    note: Option<String>,
    created_at: DateTime<Utc>,
}

#[derive(Serialize, FromRow)]
struct OrderItemRow {
    id: Uuid,
    order_id: Uuid,
    menu_id: Uuid,
    menu_name_snap: String,
    price_snapshot: i32,
    qty: i32,
}

#[derive(Deserialize)]
struct RegisterReq {
    name: String,
    email: String,
    password: String,
}

#[derive(Deserialize)]
struct LoginReq {
    email: String,
    password: String,
}

#[derive(Deserialize)]
struct CreateOrderItemReq {
    menu_id: Uuid,
    qty: i32,
}

#[derive(Deserialize)]
struct CreateOrderReq {
    warung_id: Uuid,
    note: Option<String>,
    promo_code: Option<String>,
    items: Vec<CreateOrderItemReq>,
}

#[derive(Deserialize)]
struct CreatePromoReq {
    code: String,
    discount_amount: i32,
    min_order: Option<i32>,
    expires_at: Option<DateTime<Utc>>,
}

#[derive(Deserialize)]
struct UpdatePromoReq {
    is_active: bool,
}

#[derive(Deserialize)]
struct CreateReservationReq {
    warung_id: Uuid,
    table_count: i32,
    reserved_for: DateTime<Utc>,
    note: Option<String>,
}

#[derive(Deserialize)]
struct UpdateReservationStatusReq {
    status: String,
}

#[derive(Deserialize)]
struct UpsertMenuReq {
    name: String,
    description: Option<String>,
    price: i32,
    photo_url: Option<String>,
    is_available: Option<bool>,
}

#[derive(Deserialize)]
struct UpdateOrderStatusReq {
    status: String,
}

#[derive(Deserialize)]
struct PayOrderReq {
    payment_method: String,
}

#[derive(Deserialize)]
struct CreateWarungReq {
    owner_id: Uuid,
    name: String,
    description: Option<String>,
}

#[derive(Deserialize)]
struct UpdateWarungReq {
    name: Option<String>,
    description: Option<String>,
    is_open: Option<bool>,
    is_active: Option<bool>,
}

#[derive(Deserialize)]
struct AdminCreateUserReq {
    name: String,
    email: String,
    password: String,
    role: String,
}

#[derive(Deserialize)]
struct AdminUpdateUserReq {
    is_active: bool,
}

fn db_err(e: sqlx::Error) -> (StatusCode, Json<Value>) {
    eprintln!("DB error: {e}");
    err(StatusCode::INTERNAL_SERVER_ERROR, "Terjadi kesalahan database")
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();

    let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    let jwt_secret = env::var("JWT_SECRET").expect("JWT_SECRET must be set");
    let supabase_url = env::var("SUPABASE_URL")
        .expect("SUPABASE_URL must be set")
        .trim_end_matches('/')
        .to_string();
    let supabase_service_key = env::var("SUPABASE_SERVICE_ROLE_KEY")
        .expect("SUPABASE_SERVICE_ROLE_KEY must be set");
    let supabase_bucket =
        env::var("SUPABASE_BUCKET").unwrap_or_else(|_| "menu-photos".into());
    let port: u16 = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);
    let cors_origin = env::var("CORS_ORIGIN").unwrap_or_else(|_| "http://localhost:3000".into());
    let cookie_secure = env::var("COOKIE_SECURE").ok().as_deref() == Some("true");

    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await
        .expect("failed to connect to Supabase Postgres");

    let state = AppState {
        db,
        http: reqwest::Client::new(),
        supabase_url,
        supabase_service_key,
        supabase_bucket,
        jwt_secret,
        cookie_secure,
    };

    let cors = CorsLayer::new()
        .allow_origin(cors_origin.parse::<HeaderValue>().expect("valid CORS_ORIGIN"))
        .allow_methods([Method::GET, Method::POST, Method::PATCH, Method::DELETE])
        .allow_headers([header::CONTENT_TYPE])
        .allow_credentials(true);

    let app = Router::new()
        .route("/api/health", get(health))
        // Auth
        .route("/api/auth/register", post(register))
        .route("/api/auth/login", post(login))
        .route("/api/auth/logout", post(logout))
        .route("/api/auth/me", get(me))
        // Public katalog
        .route("/api/warungs", get(list_warungs))
        .route("/api/warungs/{id}", get(get_warung))
        // Customer orders & reservations
        .route("/api/orders", get(list_my_orders).post(create_order))
        .route("/api/orders/{id}", get(get_order_detail))
        .route("/api/orders/{id}/pay", post(pay_my_order))
        .route("/api/orders/{id}/cancel", post(cancel_my_order))
        .route("/api/reservations", get(list_my_reservations).post(create_reservation))
        .route("/api/reservations/{id}/cancel", post(cancel_my_reservation))
        // Seller
        .route(
            "/api/seller/upload",
            post(seller_upload_image).layer(DefaultBodyLimit::max(MAX_UPLOAD_BYTES + 64 * 1024)),
        )
        .route("/api/seller/menus", get(seller_list_menus).post(seller_create_menu))
        .route(
            "/api/seller/menus/{id}",
            patch(seller_update_menu).delete(seller_delete_menu),
        )
        .route("/api/seller/orders", get(seller_list_orders))
        .route("/api/seller/orders/{id}/status", patch(seller_update_order_status))
        .route("/api/seller/report", get(seller_report))
        .route("/api/seller/promos", get(seller_list_promos).post(seller_create_promo))
        .route(
            "/api/seller/promos/{id}",
            patch(seller_update_promo).delete(seller_delete_promo),
        )
        .route("/api/seller/reservations", get(seller_list_reservations))
        .route(
            "/api/seller/reservations/{id}/status",
            patch(seller_update_reservation_status),
        )
        // Admin
        .route("/api/admin/warungs", get(admin_list_warungs).post(admin_create_warung))
        .route("/api/admin/warungs/{id}", patch(admin_update_warung))
        .route("/api/admin/users", get(admin_list_users).post(admin_create_user))
        .route("/api/admin/users/{id}", patch(admin_update_user))
        .route("/api/pos/state", get(get_pos_state).put(put_pos_state))
        .layer(cors)
        .with_state(state);

    let addr = format!("0.0.0.0:{port}");
    println!("mySDK backend listening on http://{addr}");
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn health() -> Json<Value> {
    Json(json!({ "ok": true }))
}

async fn register(
    State(state): State<AppState>,
    Json(req): Json<RegisterReq>,
) -> ApiResult<impl IntoResponse> {
    let name = req.name.trim();
    let email = req.email.trim().to_lowercase();
    if name.is_empty() || !email.contains('@') || req.password.len() < 8 {
        return Err(err(
            StatusCode::BAD_REQUEST,
            "Nama, email valid, dan password minimal 8 karakter wajib diisi",
        ));
    }

    let hash = bcrypt::hash(&req.password, bcrypt::DEFAULT_COST)
        .map_err(|_| err(StatusCode::INTERNAL_SERVER_ERROR, "Gagal memproses password"))?;

    // Public registration is strictly locked to role 'customer'.
    let user = sqlx::query_as::<_, UserRow>(
        "INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'customer')
         RETURNING id, name, email, role, is_active, created_at",
    )
    .bind(name)
    .bind(&email)
    .bind(hash)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        if let sqlx::Error::Database(db) = &e {
            if db.code().as_deref() == Some("23505") {
                return err(StatusCode::CONFLICT, "Email sudah terdaftar");
            }
        }
        db_err(e)
    })?;

    let token = make_token(user.id, &user.role, &state.jwt_secret)?;
    let mut headers = HeaderMap::new();
    headers.insert(header::SET_COOKIE, auth_cookie(&token, state.cookie_secure));
    Ok((StatusCode::CREATED, headers, Json(user)))
}

async fn login(
    State(state): State<AppState>,
    Json(req): Json<LoginReq>,
) -> ApiResult<impl IntoResponse> {
    let email = req.email.trim().to_lowercase();
    let user = sqlx::query_as::<_, AuthUserRow>(
        "SELECT id, name, email, password_hash, role, is_active
         FROM users WHERE email = $1",
    )
    .bind(email)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::UNAUTHORIZED, "Email atau password salah"))?;

    if !user.is_active {
        return Err(err(StatusCode::FORBIDDEN, "Akun dinonaktifkan"));
    }

    let ok = bcrypt::verify(&req.password, &user.password_hash).unwrap_or(false);
    if !ok {
        return Err(err(StatusCode::UNAUTHORIZED, "Email atau password salah"));
    }

    let token = make_token(user.id, &user.role, &state.jwt_secret)?;
    let mut headers = HeaderMap::new();
    headers.insert(header::SET_COOKIE, auth_cookie(&token, state.cookie_secure));
    Ok((
        StatusCode::OK,
        headers,
        Json(json!({
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
        })),
    ))
}

async fn logout(State(state): State<AppState>) -> impl IntoResponse {
    let mut headers = HeaderMap::new();
    headers.insert(header::SET_COOKIE, clear_cookie(state.cookie_secure));
    (StatusCode::OK, headers, Json(json!({ "ok": true })))
}

async fn me(State(state): State<AppState>, headers: HeaderMap) -> ApiResult<Json<UserRow>> {
    let claims = require_user(&headers, &state.jwt_secret)?;
    let user = sqlx::query_as::<_, UserRow>(
        "SELECT id, name, email, role, is_active, created_at FROM users WHERE id = $1",
    )
    .bind(claims.sub)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::UNAUTHORIZED, "User tidak ditemukan"))?;
    Ok(Json(user))
}

async fn list_warungs(State(state): State<AppState>) -> ApiResult<Json<Vec<WarungRow>>> {
    let rows = sqlx::query_as::<_, WarungRow>(
        "SELECT id, owner_id, name, description, is_open, is_active, created_at
         FROM warungs WHERE is_active = TRUE ORDER BY name ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn get_warung(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<Value>> {
    let warung = sqlx::query_as::<_, WarungRow>(
        "SELECT id, owner_id, name, description, is_open, is_active, created_at
         FROM warungs WHERE id = $1 AND is_active = TRUE",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::NOT_FOUND, "Warung tidak ditemukan"))?;

    let menus = sqlx::query_as::<_, MenuRow>(
        "SELECT id, warung_id, name, description, price, photo_url, is_available, created_at
         FROM menus WHERE warung_id = $1 AND is_available = TRUE ORDER BY name ASC",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let promos = sqlx::query_as::<_, PromoRow>(
        "SELECT id, warung_id, code, discount_amount, min_order, is_active, expires_at, created_at
         FROM promos
         WHERE warung_id = $1 AND is_active = TRUE
           AND (expires_at IS NULL OR expires_at > NOW())
         ORDER BY discount_amount DESC",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(Json(json!({ "warung": warung, "menus": menus, "promos": promos })))
}

async fn create_order(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<CreateOrderReq>,
) -> ApiResult<(StatusCode, Json<OrderRow>)> {
    let claims = require_role(&headers, &state.jwt_secret, "customer")?;
    if req.items.is_empty() || req.items.iter().any(|i| i.qty <= 0) {
        return Err(err(StatusCode::BAD_REQUEST, "Item pesanan tidak valid"));
    }

    let mut tx = state.db.begin().await.map_err(db_err)?;

    let warung_open: Option<bool> = sqlx::query_scalar(
        "SELECT is_open FROM warungs WHERE id = $1 AND is_active = TRUE",
    )
    .bind(req.warung_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?;

    match warung_open {
        Some(true) => {}
        Some(false) => return Err(err(StatusCode::BAD_REQUEST, "Warung sedang tutup")),
        None => return Err(err(StatusCode::NOT_FOUND, "Warung tidak ditemukan")),
    }

    // Recompute prices strictly on server from DB menu records.
    let mut snapshots: Vec<(Uuid, String, i32, i32)> = Vec::with_capacity(req.items.len());
    let mut total: i32 = 0;

    for item in &req.items {
        let menu = sqlx::query_as::<_, MenuRow>(
            "SELECT id, warung_id, name, description, price, photo_url, is_available, created_at
             FROM menus WHERE id = $1 AND warung_id = $2 AND is_available = TRUE",
        )
        .bind(item.menu_id)
        .bind(req.warung_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(db_err)?
        .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Ada menu yang tidak tersedia"))?;

        let line = menu
            .price
            .checked_mul(item.qty)
            .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Jumlah pesanan terlalu besar"))?;
        total = total
            .checked_add(line)
            .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Total pesanan melebihi batas"))?;
        snapshots.push((menu.id, menu.name, menu.price, item.qty));
    }

    // Apply optional promo code strictly on server.
    let mut applied_promo: Option<String> = None;
    let mut discount_amount: i32 = 0;
    if let Some(raw_code) = req.promo_code.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let code = raw_code.to_uppercase();
        let promo = sqlx::query_as::<_, PromoRow>(
            "SELECT id, warung_id, code, discount_amount, min_order, is_active, expires_at, created_at
             FROM promos
             WHERE warung_id = $1 AND code = $2 AND is_active = TRUE
               AND (expires_at IS NULL OR expires_at > NOW())",
        )
        .bind(req.warung_id)
        .bind(&code)
        .fetch_optional(&mut *tx)
        .await
        .map_err(db_err)?
        .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Kode promo tidak valid atau sudah kedaluwarsa"))?;

        if total < promo.min_order {
            return Err(err(StatusCode::BAD_REQUEST, "Subtotal belum memenuhi minimal belanja promo"));
        }
        discount_amount = promo.discount_amount.min(total);
        total -= discount_amount;
        applied_promo = Some(promo.code);
    }

    let short = &Uuid::new_v4().to_string()[..6].to_uppercase();
    let order_code = format!("SDK-{}-{short}", Utc::now().format("%Y%m%d"));

    let order = sqlx::query_as::<_, OrderRow>(
        "INSERT INTO orders (order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, note)
         VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7)
         RETURNING id, order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, payment_method, payment_status, paid_at, note, created_at, updated_at",
    )
    .bind(order_code)
    .bind(claims.sub)
    .bind(req.warung_id)
    .bind(total)
    .bind(applied_promo)
    .bind(discount_amount)
    .bind(req.note)
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;

    for (menu_id, name_snap, price_snap, qty) in snapshots {
        sqlx::query(
            "INSERT INTO order_items (order_id, menu_id, menu_name_snap, price_snapshot, qty)
             VALUES ($1, $2, $3, $4, $5)",
        )
        .bind(order.id)
        .bind(menu_id)
        .bind(name_snap)
        .bind(price_snap)
        .bind(qty)
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }

    tx.commit().await.map_err(db_err)?;
    Ok((StatusCode::CREATED, Json(order)))
}

async fn list_my_orders(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<OrderRow>>> {
    let claims = require_role(&headers, &state.jwt_secret, "customer")?;
    let rows = sqlx::query_as::<_, OrderRow>(
        "SELECT id, order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, payment_method, payment_status, paid_at, note, created_at, updated_at
         FROM orders WHERE customer_id = $1 ORDER BY created_at DESC",
    )
    .bind(claims.sub)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn get_order_detail(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<Value>> {
    let claims = require_user(&headers, &state.jwt_secret)?;
    let order = sqlx::query_as::<_, OrderRow>(
        "SELECT id, order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, payment_method, payment_status, paid_at, note, created_at, updated_at
         FROM orders WHERE id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::NOT_FOUND, "Pesanan tidak ditemukan"))?;

    let allowed = match claims.role.as_str() {
        "admin" => true,
        "customer" => order.customer_id == claims.sub,
        "penjual" => {
            let owner_id: Option<Uuid> =
                sqlx::query_scalar("SELECT owner_id FROM warungs WHERE id = $1")
                    .bind(order.warung_id)
                    .fetch_optional(&state.db)
                    .await
                    .map_err(db_err)?;
            owner_id == Some(claims.sub)
        }
        _ => false,
    };
    if !allowed {
        return Err(err(StatusCode::FORBIDDEN, "Akses ditolak"));
    }

    let items = sqlx::query_as::<_, OrderItemRow>(
        "SELECT id, order_id, menu_id, menu_name_snap, price_snapshot, qty
         FROM order_items WHERE order_id = $1",
    )
    .bind(order.id)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(Json(json!({ "order": order, "items": items })))
}

async fn cancel_my_order(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<OrderRow>> {
    let claims = require_role(&headers, &state.jwt_secret, "customer")?;
    let order = sqlx::query_as::<_, OrderRow>(
        "UPDATE orders SET status = 'batal', updated_at = NOW()
         WHERE id = $1 AND customer_id = $2 AND status = 'pending'
         RETURNING id, order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, payment_method, payment_status, paid_at, note, created_at, updated_at",
    )
    .bind(id)
    .bind(claims.sub)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Hanya pesanan pending yang bisa dibatalkan"))?;
    Ok(Json(order))
}

async fn seller_warung_id(db: &PgPool, owner_id: Uuid) -> ApiResult<Uuid> {
    sqlx::query_scalar("SELECT id FROM warungs WHERE owner_id = $1 AND is_active = TRUE")
        .bind(owner_id)
        .fetch_optional(db)
        .await
        .map_err(db_err)?
        .ok_or_else(|| err(StatusCode::NOT_FOUND, "Warung penjual belum terdaftar"))
}

async fn seller_list_menus(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<MenuRow>>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let rows = sqlx::query_as::<_, MenuRow>(
        "SELECT id, warung_id, name, description, price, photo_url, is_available, created_at
         FROM menus WHERE warung_id = $1 ORDER BY created_at DESC",
    )
    .bind(warung_id)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn seller_create_menu(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<UpsertMenuReq>,
) -> ApiResult<(StatusCode, Json<MenuRow>)> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    if req.name.trim().is_empty() || req.price <= 0 {
        return Err(err(StatusCode::BAD_REQUEST, "Nama menu dan harga > 0 wajib diisi"));
    }
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let row = sqlx::query_as::<_, MenuRow>(
        "INSERT INTO menus (warung_id, name, description, price, photo_url, is_available)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, warung_id, name, description, price, photo_url, is_available, created_at",
    )
    .bind(warung_id)
    .bind(req.name.trim())
    .bind(req.description)
    .bind(req.price)
    .bind(req.photo_url)
    .bind(req.is_available.unwrap_or(true))
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;
    Ok((StatusCode::CREATED, Json(row)))
}

async fn seller_update_menu(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(req): Json<UpsertMenuReq>,
) -> ApiResult<Json<MenuRow>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    if req.name.trim().is_empty() || req.price <= 0 {
        return Err(err(StatusCode::BAD_REQUEST, "Nama menu dan harga > 0 wajib diisi"));
    }
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let row = sqlx::query_as::<_, MenuRow>(
        "UPDATE menus
         SET name = $1, description = $2, price = $3, photo_url = $4, is_available = COALESCE($5, is_available)
         WHERE id = $6 AND warung_id = $7
         RETURNING id, warung_id, name, description, price, photo_url, is_available, created_at",
    )
    .bind(req.name.trim())
    .bind(req.description)
    .bind(req.price)
    .bind(req.photo_url)
    .bind(req.is_available)
    .bind(id)
    .bind(warung_id)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::NOT_FOUND, "Menu tidak ditemukan"))?;
    Ok(Json(row))
}

async fn seller_delete_menu(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<Value>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let res = sqlx::query("DELETE FROM menus WHERE id = $1 AND warung_id = $2")
        .bind(id)
        .bind(warung_id)
        .execute(&state.db)
        .await
        .map_err(|e| {
            // Soft-fallback hint if menu already referenced by order_items
            if let sqlx::Error::Database(db) = &e {
                if db.code().as_deref() == Some("23503") {
                    return err(
                        StatusCode::CONFLICT,
                        "Menu sudah pernah dipesan; nonaktifkan ketersediaan saja",
                    );
                }
            }
            db_err(e)
        })?;
    if res.rows_affected() == 0 {
        return Err(err(StatusCode::NOT_FOUND, "Menu tidak ditemukan"));
    }
    Ok(Json(json!({ "ok": true })))
}

async fn seller_list_orders(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<OrderRow>>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let rows = sqlx::query_as::<_, OrderRow>(
        "SELECT id, order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, payment_method, payment_status, paid_at, note, created_at, updated_at
         FROM orders WHERE warung_id = $1 ORDER BY created_at DESC",
    )
    .bind(warung_id)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn seller_update_order_status(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateOrderStatusReq>,
) -> ApiResult<Json<OrderRow>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;

    let current: Option<String> =
        sqlx::query_scalar("SELECT status FROM orders WHERE id = $1 AND warung_id = $2")
            .bind(id)
            .bind(warung_id)
            .fetch_optional(&state.db)
            .await
            .map_err(db_err)?;

    let current = current.ok_or_else(|| err(StatusCode::NOT_FOUND, "Pesanan tidak ditemukan"))?;
    let valid = matches!(
        (current.as_str(), req.status.as_str()),
        ("pending", "diproses")
            | ("pending", "batal")
            | ("diproses", "selesai")
            | ("diproses", "batal")
    );
    if !valid {
        return Err(err(
            StatusCode::BAD_REQUEST,
            "Transisi status pesanan tidak valid",
        ));
    }

    let order = sqlx::query_as::<_, OrderRow>(
        "UPDATE orders SET status = $1, updated_at = NOW()
         WHERE id = $2 AND warung_id = $3
         RETURNING id, order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, payment_method, payment_status, paid_at, note, created_at, updated_at",
    )
    .bind(&req.status)
    .bind(id)
    .bind(warung_id)
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(order))
}

async fn seller_report(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Value>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;

    let (today_orders, today_revenue): (i64, i64) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total_price), 0)::bigint
         FROM orders
         WHERE warung_id = $1 AND status = 'selesai' AND created_at >= CURRENT_DATE",
    )
    .bind(warung_id)
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    let (month_orders, month_revenue): (i64, i64) = sqlx::query_as(
        "SELECT COUNT(*)::bigint, COALESCE(SUM(total_price), 0)::bigint
         FROM orders
         WHERE warung_id = $1 AND status = 'selesai'
           AND created_at >= DATE_TRUNC('month', CURRENT_DATE)",
    )
    .bind(warung_id)
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    Ok(Json(json!({
        "today_orders": today_orders,
        "today_revenue": today_revenue,
        "month_orders": month_orders,
        "month_revenue": month_revenue,
    })))
}

async fn admin_list_warungs(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<WarungRow>>> {
    require_role(&headers, &state.jwt_secret, "admin")?;
    let rows = sqlx::query_as::<_, WarungRow>(
        "SELECT id, owner_id, name, description, is_open, is_active, created_at
         FROM warungs ORDER BY created_at DESC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn admin_create_warung(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<CreateWarungReq>,
) -> ApiResult<(StatusCode, Json<WarungRow>)> {
    require_role(&headers, &state.jwt_secret, "admin")?;
    if req.name.trim().is_empty() {
        return Err(err(StatusCode::BAD_REQUEST, "Nama warung wajib diisi"));
    }
    let row = sqlx::query_as::<_, WarungRow>(
        "INSERT INTO warungs (owner_id, name, description)
         VALUES ($1, $2, $3)
         RETURNING id, owner_id, name, description, is_open, is_active, created_at",
    )
    .bind(req.owner_id)
    .bind(req.name.trim())
    .bind(req.description)
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;
    Ok((StatusCode::CREATED, Json(row)))
}

async fn admin_update_warung(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateWarungReq>,
) -> ApiResult<Json<WarungRow>> {
    require_role(&headers, &state.jwt_secret, "admin")?;
    let row = sqlx::query_as::<_, WarungRow>(
        "UPDATE warungs
         SET name = COALESCE($1, name),
             description = COALESCE($2, description),
             is_open = COALESCE($3, is_open),
             is_active = COALESCE($4, is_active)
         WHERE id = $5
         RETURNING id, owner_id, name, description, is_open, is_active, created_at",
    )
    .bind(req.name)
    .bind(req.description)
    .bind(req.is_open)
    .bind(req.is_active)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::NOT_FOUND, "Warung tidak ditemukan"))?;
    Ok(Json(row))
}

async fn admin_list_users(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<UserRow>>> {
    require_role(&headers, &state.jwt_secret, "admin")?;
    let rows = sqlx::query_as::<_, UserRow>(
        "SELECT id, name, email, role, is_active, created_at FROM users ORDER BY created_at DESC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn admin_create_user(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<AdminCreateUserReq>,
) -> ApiResult<(StatusCode, Json<UserRow>)> {
    require_role(&headers, &state.jwt_secret, "admin")?;
    if !matches!(req.role.as_str(), "customer" | "penjual" | "admin")
        || req.name.trim().is_empty()
        || !req.email.contains('@')
        || req.password.len() < 8
    {
        return Err(err(StatusCode::BAD_REQUEST, "Data user tidak valid"));
    }
    let hash = bcrypt::hash(&req.password, bcrypt::DEFAULT_COST)
        .map_err(|_| err(StatusCode::INTERNAL_SERVER_ERROR, "Gagal memproses password"))?;
    let row = sqlx::query_as::<_, UserRow>(
        "INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, role, is_active, created_at",
    )
    .bind(req.name.trim())
    .bind(req.email.trim().to_lowercase())
    .bind(hash)
    .bind(&req.role)
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;
    Ok((StatusCode::CREATED, Json(row)))
}

async fn admin_update_user(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(req): Json<AdminUpdateUserReq>,
) -> ApiResult<Json<UserRow>> {
    require_role(&headers, &state.jwt_secret, "admin")?;
    let row = sqlx::query_as::<_, UserRow>(
        "UPDATE users SET is_active = $1 WHERE id = $2
         RETURNING id, name, email, role, is_active, created_at",
    )
    .bind(req.is_active)
    .bind(id)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::NOT_FOUND, "User tidak ditemukan"))?;
    Ok(Json(row))
}

async fn seller_list_promos(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<PromoRow>>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let rows = sqlx::query_as::<_, PromoRow>(
        "SELECT id, warung_id, code, discount_amount, min_order, is_active, expires_at, created_at
         FROM promos WHERE warung_id = $1 ORDER BY created_at DESC",
    )
    .bind(warung_id)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn seller_create_promo(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<CreatePromoReq>,
) -> ApiResult<(StatusCode, Json<PromoRow>)> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let code = req.code.trim().to_uppercase();
    let min_order = req.min_order.unwrap_or(0);
    if code.is_empty() || req.discount_amount <= 0 || min_order < 0 {
        return Err(err(
            StatusCode::BAD_REQUEST,
            "Kode promo, diskon > 0, dan minimal belanja >= 0 wajib valid",
        ));
    }
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let row = sqlx::query_as::<_, PromoRow>(
        "INSERT INTO promos (warung_id, code, discount_amount, min_order, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, warung_id, code, discount_amount, min_order, is_active, expires_at, created_at",
    )
    .bind(warung_id)
    .bind(code)
    .bind(req.discount_amount)
    .bind(min_order)
    .bind(req.expires_at)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        if let sqlx::Error::Database(db) = &e {
            if db.code().as_deref() == Some("23505") {
                return err(StatusCode::CONFLICT, "Kode promo sudah ada di warung ini");
            }
        }
        db_err(e)
    })?;
    Ok((StatusCode::CREATED, Json(row)))
}

async fn seller_update_promo(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdatePromoReq>,
) -> ApiResult<Json<PromoRow>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let row = sqlx::query_as::<_, PromoRow>(
        "UPDATE promos SET is_active = $1 WHERE id = $2 AND warung_id = $3
         RETURNING id, warung_id, code, discount_amount, min_order, is_active, expires_at, created_at",
    )
    .bind(req.is_active)
    .bind(id)
    .bind(warung_id)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::NOT_FOUND, "Promo tidak ditemukan"))?;
    Ok(Json(row))
}

async fn seller_delete_promo(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<Value>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let res = sqlx::query("DELETE FROM promos WHERE id = $1 AND warung_id = $2")
        .bind(id)
        .bind(warung_id)
        .execute(&state.db)
        .await
        .map_err(db_err)?;
    if res.rows_affected() == 0 {
        return Err(err(StatusCode::NOT_FOUND, "Promo tidak ditemukan"));
    }
    Ok(Json(json!({ "ok": true })))
}

async fn list_my_reservations(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<ReservationRow>>> {
    let claims = require_role(&headers, &state.jwt_secret, "customer")?;
    let rows = sqlx::query_as::<_, ReservationRow>(
        "SELECT id, customer_id, warung_id, table_count, reserved_for, status, note, created_at
         FROM table_reservations WHERE customer_id = $1 ORDER BY reserved_for DESC",
    )
    .bind(claims.sub)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn create_reservation(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<CreateReservationReq>,
) -> ApiResult<(StatusCode, Json<ReservationRow>)> {
    let claims = require_role(&headers, &state.jwt_secret, "customer")?;
    if req.table_count <= 0 || req.table_count > 20 {
        return Err(err(StatusCode::BAD_REQUEST, "Jumlah meja harus 1–20"));
    }
    if req.reserved_for <= Utc::now() {
        return Err(err(StatusCode::BAD_REQUEST, "Waktu reservasi harus di masa depan"));
    }

    let exists: Option<Uuid> =
        sqlx::query_scalar("SELECT id FROM warungs WHERE id = $1 AND is_active = TRUE")
            .bind(req.warung_id)
            .fetch_optional(&state.db)
            .await
            .map_err(db_err)?;
    if exists.is_none() {
        return Err(err(StatusCode::NOT_FOUND, "Warung tidak ditemukan"));
    }

    let row = sqlx::query_as::<_, ReservationRow>(
        "INSERT INTO table_reservations (customer_id, warung_id, table_count, reserved_for, note)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, customer_id, warung_id, table_count, reserved_for, status, note, created_at",
    )
    .bind(claims.sub)
    .bind(req.warung_id)
    .bind(req.table_count)
    .bind(req.reserved_for)
    .bind(req.note)
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;
    Ok((StatusCode::CREATED, Json(row)))
}

async fn cancel_my_reservation(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
) -> ApiResult<Json<ReservationRow>> {
    let claims = require_role(&headers, &state.jwt_secret, "customer")?;
    let row = sqlx::query_as::<_, ReservationRow>(
        "UPDATE table_reservations SET status = 'batal'
         WHERE id = $1 AND customer_id = $2 AND status = 'pending'
         RETURNING id, customer_id, warung_id, table_count, reserved_for, status, note, created_at",
    )
    .bind(id)
    .bind(claims.sub)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Hanya reservasi pending yang bisa dibatalkan"))?;
    Ok(Json(row))
}

async fn seller_list_reservations(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Vec<ReservationRow>>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let rows = sqlx::query_as::<_, ReservationRow>(
        "SELECT id, customer_id, warung_id, table_count, reserved_for, status, note, created_at
         FROM table_reservations WHERE warung_id = $1 ORDER BY reserved_for DESC",
    )
    .bind(warung_id)
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(rows))
}

async fn seller_update_reservation_status(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(req): Json<UpdateReservationStatusReq>,
) -> ApiResult<Json<ReservationRow>> {
    let claims = require_role(&headers, &state.jwt_secret, "penjual")?;
    let warung_id = seller_warung_id(&state.db, claims.sub).await?;
    let current: Option<String> = sqlx::query_scalar(
        "SELECT status FROM table_reservations WHERE id = $1 AND warung_id = $2",
    )
    .bind(id)
    .bind(warung_id)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?;

    let current = current.ok_or_else(|| err(StatusCode::NOT_FOUND, "Reservasi tidak ditemukan"))?;
    let valid = matches!(
        (current.as_str(), req.status.as_str()),
        ("pending", "dikonfirmasi") | ("pending", "batal") | ("dikonfirmasi", "batal")
    );
    if !valid {
        return Err(err(StatusCode::BAD_REQUEST, "Transisi status reservasi tidak valid"));
    }

    let row = sqlx::query_as::<_, ReservationRow>(
        "UPDATE table_reservations SET status = $1 WHERE id = $2 AND warung_id = $3
         RETURNING id, customer_id, warung_id, table_count, reserved_for, status, note, created_at",
    )
    .bind(&req.status)
    .bind(id)
    .bind(warung_id)
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(row))
}

fn detect_image_type(bytes: &[u8]) -> Option<(&'static str, &'static str)> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some(("png", "image/png"))
    } else if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some(("jpg", "image/jpeg"))
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some(("webp", "image/webp"))
    } else {
        None
    }
}

async fn seller_upload_image(
    State(state): State<AppState>,
    headers: HeaderMap,
    mut multipart: Multipart,
) -> ApiResult<Json<Value>> {
    require_role(&headers, &state.jwt_secret, "penjual")?;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|_| err(StatusCode::BAD_REQUEST, "Format upload tidak valid"))?
    {
        if field.name() != Some("file") {
            continue;
        }
        let bytes = field
            .bytes()
            .await
            .map_err(|_| err(StatusCode::BAD_REQUEST, "Gagal membaca file (maks. 5 MB)"))?;
        if bytes.is_empty() || bytes.len() > MAX_UPLOAD_BYTES {
            return Err(err(StatusCode::BAD_REQUEST, "Ukuran file harus 1 byte – 5 MB"));
        }
        let (ext, mime) = detect_image_type(&bytes)
            .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Format gambar harus PNG, JPEG, atau WebP"))?;

        let filename = format!("{}.{ext}", Uuid::new_v4());
        let upload_url = format!(
            "{}/storage/v1/object/{}/{}",
            state.supabase_url, state.supabase_bucket, filename
        );

        let resp = state
            .http
            .post(&upload_url)
            .header("Authorization", format!("Bearer {}", state.supabase_service_key))
            .header("apikey", &state.supabase_service_key)
            .header("Content-Type", mime)
            .body(bytes)
            .send()
            .await
            .map_err(|e| {
                eprintln!("Supabase Storage request error: {e}");
                err(StatusCode::BAD_GATEWAY, "Gagal menghubungi Supabase Storage")
            })?;

        if !resp.status().is_success() {
            let status = resp.status();
            let body = resp.text().await.unwrap_or_default();
            eprintln!("Supabase Storage upload failed ({status}): {body}");
            return Err(err(StatusCode::BAD_GATEWAY, "Gagal mengunggah foto ke Supabase Storage"));
        }

        let public_url = format!(
            "{}/storage/v1/object/public/{}/{}",
            state.supabase_url, state.supabase_bucket, filename
        );
        return Ok(Json(json!({ "url": public_url })));
    }

    Err(err(StatusCode::BAD_REQUEST, "Field file tidak ditemukan"))
}

fn require_staff(headers: &HeaderMap, secret: &str) -> ApiResult<()> {
    let claims = require_user(headers, secret)?;
    if !matches!(claims.role.as_str(), "admin" | "penjual") {
        return Err(err(StatusCode::FORBIDDEN, "Hanya admin atau penjual yang dapat mengakses data POS"));
    }
    Ok(())
}

async fn get_pos_state(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> ApiResult<Json<Value>> {
    require_staff(&headers, &state.jwt_secret)?;
    let raw: Option<String> =
        sqlx::query_scalar("SELECT state::text FROM pos_state WHERE id = 'default'")
            .fetch_optional(&state.db)
            .await
            .map_err(db_err)?;

    let parsed = match raw {
        Some(s) => serde_json::from_str::<Value>(&s)
            .map_err(|_| err(StatusCode::INTERNAL_SERVER_ERROR, "Data POS tidak valid"))?,
        None => Value::Null,
    };
    Ok(Json(json!({ "state": parsed })))
}

async fn put_pos_state(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(payload): Json<Value>,
) -> ApiResult<Json<Value>> {
    require_staff(&headers, &state.jwt_secret)?;
    if !payload.is_object() {
        return Err(err(StatusCode::BAD_REQUEST, "State POS harus berupa objek JSON"));
    }
    let serialized = serde_json::to_string(&payload)
        .map_err(|_| err(StatusCode::BAD_REQUEST, "JSON POS tidak valid"))?;

    sqlx::query(
        "INSERT INTO pos_state (id, state, updated_at)
         VALUES ('default', $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()",
    )
    .bind(serialized)
    .execute(&state.db)
    .await
    .map_err(db_err)?;

    Ok(Json(json!({ "ok": true })))
}

async fn pay_my_order(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<Uuid>,
    Json(req): Json<PayOrderReq>,
) -> ApiResult<Json<OrderRow>> {
    let claims = require_role(&headers, &state.jwt_secret, "customer")?;
    if !matches!(
        req.payment_method.as_str(),
        "QRIS" | "Transfer Bank" | "Bayar di Tempat"
    ) {
        return Err(err(StatusCode::BAD_REQUEST, "Metode pembayaran tidak valid"));
    }

    let order = sqlx::query_as::<_, OrderRow>(
        "UPDATE orders
         SET payment_method = $1,
             payment_status = 'paid',
             paid_at = COALESCE(paid_at, NOW()),
             updated_at = NOW()
         WHERE id = $2 AND customer_id = $3 AND status <> 'batal'
         RETURNING id, order_code, customer_id, warung_id, status, total_price, promo_code, discount_amount, payment_method, payment_status, paid_at, note, created_at, updated_at",
    )
    .bind(&req.payment_method)
    .bind(id)
    .bind(claims.sub)
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or_else(|| err(StatusCode::BAD_REQUEST, "Pesanan tidak ditemukan atau sudah dibatalkan"))?;

    Ok(Json(order))
}
