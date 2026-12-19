export type Role = "customer" | "penjual" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface Warung {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  is_open: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Menu {
  id: string;
  warung_id: string;
  name: string;
  description: string | null;
  price: number;
  photo_url: string | null;
  is_available: boolean;
  created_at: string;
}

export interface Order {
  id: string;
  order_code: string;
  customer_id: string;
  warung_id: string;
  status: "pending" | "diproses" | "selesai" | "batal";
  total_price: number;
  promo_code: string | null;
  discount_amount: number;
  payment_method: "QRIS" | "Transfer Bank" | "Bayar di Tempat" | null;
  payment_status: "unpaid" | "paid";
  paid_at: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface Promo {
  id: string;
  warung_id: string;
  code: string;
  discount_amount: number;
  min_order: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export interface Reservation {
  id: string;
  customer_id: string;
  warung_id: string;
  table_count: number;
  reserved_for: string;
  status: "pending" | "dikonfirmasi" | "batal";
  note: string | null;
  created_at: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error ?? `Request gagal (${res.status})`, res.status);
  }
  return data as T;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
