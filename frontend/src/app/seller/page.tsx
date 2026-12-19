"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Navbar } from "@/components/Navbar";
import {
  api,
  formatRupiah,
  type Menu,
  type Order,
  type Promo,
  type Reservation,
} from "@/lib/api";

interface Report {
  today_orders: number;
  today_revenue: number;
  month_orders: number;
  month_revenue: number;
}

const CARD = "bg-[#FBF9EF] text-[#2A1E19] shadow-[0_6px_22px_rgba(20,14,10,0.16)]";
const INPUT =
  "min-h-[44px] bg-[#ECEAE0] px-4 py-2 text-sm text-[#2A1E19] shadow-[inset_0_1px_3px_rgba(36,26,21,0.08)] outline-none focus:ring-2 focus:ring-[#3D4122]/30";

export default function SellerPage() {
  const [menus, setMenus] = useState<Menu[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState("");
  const [promoMin, setPromoMin] = useState("0");

  async function loadAll() {
    setError(null);
    try {
      const [m, o, r, p, res] = await Promise.all([
        api<Menu[]>("/api/seller/menus"),
        api<Order[]>("/api/seller/orders"),
        api<Report>("/api/seller/report"),
        api<Promo[]>("/api/seller/promos"),
        api<Reservation[]>("/api/seller/reservations"),
      ]);
      setMenus(m);
      setOrders(o);
      setReport(r);
      setPromos(p);
      setReservations(res);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 20000);
    return () => clearInterval(timer);
  }, []);

  async function uploadPhoto(file: File) {
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/seller/upload", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Upload gagal");
      setPhotoUrl(data.url);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function addMenu(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/seller/menus", {
        method: "POST",
        body: JSON.stringify({
          name,
          price: Number(price),
          description: description.trim() || null,
          photo_url: photoUrl.trim() || null,
          is_available: true,
        }),
      });
      setName("");
      setPrice("");
      setDescription("");
      setPhotoUrl("");
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggleMenu(m: Menu) {
    try {
      await api(`/api/seller/menus/${m.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: m.name,
          price: m.price,
          description: m.description,
          photo_url: m.photo_url,
          is_available: !m.is_available,
        }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function deleteMenu(id: string) {
    try {
      await api(`/api/seller/menus/${id}`, { method: "DELETE" });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function setStatus(
    orderId: string,
    status: "diproses" | "selesai" | "batal"
  ) {
    try {
      await api(`/api/seller/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function setResStatus(id: string, status: "dikonfirmasi" | "batal") {
    try {
      await api(`/api/seller/reservations/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function addPromo(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/seller/promos", {
        method: "POST",
        body: JSON.stringify({
          code: promoCode,
          discount_amount: Number(promoDiscount),
          min_order: Number(promoMin) || 0,
        }),
      });
      setPromoCode("");
      setPromoDiscount("");
      setPromoMin("0");
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function togglePromo(p: Promo) {
    try {
      await api(`/api/seller/promos/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !p.is_active }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function deletePromo(id: string) {
    try {
      await api(`/api/seller/promos/${id}`, { method: "DELETE" });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#3B2F28] text-[#FBF9EF]">
      <div className="w-full bg-[#ECEAE0] text-[#2A1E19]">
        <Navbar variant="stone" />
        <div className="w-full px-[clamp(20px,3.2vw,56px)] pt-6 pb-10">
          <p
            className="text-3xl text-[#593323]"
            style={{ fontFamily: "var(--font-script), cursive" }}
          >
            dapur warung
          </p>
          <h1
            className="mt-1 text-[clamp(32px,4.5vw,56px)] font-medium leading-tight text-[#3D4122]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Dashboard <em className="italic">Penjual</em>
          </h1>
          {report && (
            <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Order Hari Ini", value: String(report.today_orders) },
                { label: "Omzet Hari Ini", value: formatRupiah(report.today_revenue) },
                { label: "Order Bulan Ini", value: String(report.month_orders) },
                { label: "Omzet Bulan Ini", value: formatRupiah(report.month_revenue) },
              ].map((kpi) => (
                <div key={kpi.label} className={`${CARD} p-5`}>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B5D51]">
                    {kpi.label}
                  </p>
                  <p
                    className="mt-2 text-2xl font-medium text-[#2A1E19]"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <main className="w-full space-y-12 px-[clamp(20px,3.2vw,56px)] py-12">
        {error && (
          <p className="bg-[#593323] p-4 text-sm text-[#FBF9EF]">{error}</p>
        )}

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Pesanan <em className="italic">Masuk</em>
          </h2>
          <div className="mt-4 space-y-3">
            {orders.length === 0 && (
              <p className="text-sm text-[#D4C8BA]">Belum ada pesanan.</p>
            )}
            {orders.map((o) => (
              <div
                key={o.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-4 p-5`}
              >
                <div>
                  <p className="font-mono text-sm font-bold">{o.order_code}</p>
                  <p className="mt-0.5 text-sm text-[#5C4E44]">
                    {formatRupiah(o.total_price)}
                    {o.promo_code && o.discount_amount > 0
                      ? ` (promo ${o.promo_code})`
                      : ""}{" "}
                    · status:{" "}
                    <span className="font-semibold text-[#2A1E19]">{o.status}</span>
                    {" · "}
                    <span
                      className={
                        o.payment_status === "paid"
                          ? "font-semibold text-[#3D4122]"
                          : "text-[#593323]"
                      }
                    >
                      {o.payment_status === "paid"
                        ? `Lunas (${o.payment_method ?? "Manual"})`
                        : "Belum bayar"}
                    </span>
                  </p>
                  {o.note && (
                    <p className="mt-1 text-xs text-[#6B5D51]">Catatan: {o.note}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {o.status === "pending" && (
                    <button
                      onClick={() => setStatus(o.id, "diproses")}
                      className="bg-[#231C19] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#3B2F28]"
                    >
                      Proses
                    </button>
                  )}
                  {o.status === "diproses" && (
                    <button
                      onClick={() => setStatus(o.id, "selesai")}
                      className="bg-[#3D4122] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:opacity-90"
                    >
                      Selesai
                    </button>
                  )}
                  {(o.status === "pending" || o.status === "diproses") && (
                    <button
                      onClick={() => setStatus(o.id, "batal")}
                      className="bg-[#593323] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#231C19]"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Reservasi <em className="italic">Meja Masuk</em>
          </h2>
          <div className="mt-4 space-y-3">
            {reservations.length === 0 && (
              <p className="text-sm text-[#D4C8BA]">Belum ada reservasi meja.</p>
            )}
            {reservations.map((r) => (
              <div
                key={r.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-5`}
              >
                <div>
                  <p className="text-sm font-semibold">
                    {r.table_count} meja ·{" "}
                    {new Date(r.reserved_for).toLocaleString("id-ID")} ·{" "}
                    <span className="font-normal text-[#5C4E44]">{r.status}</span>
                  </p>
                  {r.note && (
                    <p className="mt-0.5 text-xs text-[#6B5D51]">Catatan: {r.note}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {r.status === "pending" && (
                    <button
                      onClick={() => setResStatus(r.id, "dikonfirmasi")}
                      className="bg-[#3D4122] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:opacity-90"
                    >
                      Konfirmasi
                    </button>
                  )}
                  {(r.status === "pending" || r.status === "dikonfirmasi") && (
                    <button
                      onClick={() => setResStatus(r.id, "batal")}
                      className="bg-[#593323] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#231C19]"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Promo &amp; <em className="italic">Voucher</em>
          </h2>
          <form
            onSubmit={addPromo}
            className={`${CARD} mt-4 grid grid-cols-1 gap-3 p-5 sm:grid-cols-4`}
          >
            <input
              required
              placeholder="Kode (mis. HEMAT5K)"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              className={`${INPUT} font-mono`}
            />
            <input
              required
              type="number"
              min={1}
              placeholder="Diskon (Rp)"
              value={promoDiscount}
              onChange={(e) => setPromoDiscount(e.target.value)}
              className={INPUT}
            />
            <input
              type="number"
              min={0}
              placeholder="Min. belanja (Rp)"
              value={promoMin}
              onChange={(e) => setPromoMin(e.target.value)}
              className={INPUT}
            />
            <button
              type="submit"
              className="min-h-[44px] bg-[#231C19] px-5 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] hover:bg-[#3B2F28]"
            >
              Tambah Promo
            </button>
          </form>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {promos.map((p) => (
              <div
                key={p.id}
                className={`${CARD} flex items-center justify-between gap-3 p-5`}
              >
                <div>
                  <p className="font-mono text-sm font-bold">{p.code}</p>
                  <p className="text-xs text-[#5C4E44]">
                    Diskon {formatRupiah(p.discount_amount)} · min.{" "}
                    {formatRupiah(p.min_order)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => togglePromo(p)}
                    className={`px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] ${
                      p.is_active
                        ? "bg-[#3D4122] text-[#FBF9EF]"
                        : "bg-[#ECEAE0] text-[#5C4E44]"
                    }`}
                  >
                    {p.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                  <button
                    onClick={() => deletePromo(p.id)}
                    className="bg-[#593323] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#231C19]"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Kelola <em className="italic">Menu</em>
          </h2>
          <form
            onSubmit={addMenu}
            className={`${CARD} mt-4 grid grid-cols-1 gap-3 p-5 sm:grid-cols-2`}
          >
            <input
              required
              placeholder="Nama menu"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT}
            />
            <input
              required
              type="number"
              min={1}
              placeholder="Harga (Rp)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={INPUT}
            />
            <input
              placeholder="Deskripsi singkat"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${INPUT} sm:col-span-2`}
            />
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <label
                htmlFor="menu-photo-file"
                className="cursor-pointer bg-[#ECEAE0] px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] text-[#2A1E19] transition hover:bg-[#D4C8BA]"
              >
                {uploading ? "Mengupload..." : "Upload Foto"}
              </label>
              <input
                id="menu-photo-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadPhoto(f);
                }}
              />
              {photoUrl && (
                <img
                  src={photoUrl}
                  alt="Preview menu"
                  className="h-11 w-11 object-cover shadow-sm"
                />
              )}
              <input
                type="text"
                placeholder="atau tempel URL foto"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                className={`${INPUT} min-w-0 flex-1`}
              />
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="min-h-[46px] bg-[#231C19] px-5 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] hover:bg-[#593323] disabled:opacity-50 sm:col-span-2"
            >
              Tambah Menu
            </button>
          </form>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {menus.map((m) => (
              <div
                key={m.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-4`}
              >
                <div className="flex items-center gap-3">
                  {m.photo_url && (
                    <img
                      src={m.photo_url}
                      alt={m.name}
                      className="h-14 w-14 object-cover"
                    />
                  )}
                  <div>
                    <p
                      className="text-lg font-medium"
                      style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                    >
                      {m.name}
                    </p>
                    <p className="text-sm font-bold text-[#593323]">
                      {formatRupiah(m.price)}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => toggleMenu(m)}
                    className={`px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] ${
                      m.is_available
                        ? "bg-[#3D4122] text-[#FBF9EF]"
                        : "bg-[#ECEAE0] text-[#5C4E44]"
                    }`}
                  >
                    {m.is_available ? "Tersedia" : "Habis"}
                  </button>
                  <button
                    onClick={() => deleteMenu(m.id)}
                    className="bg-[#593323] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#231C19]"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
