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

const CARD = "rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)]";
const INPUT =
  "min-h-[42px] rounded-xl bg-[#FAF7F2] px-3.5 py-2 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/30";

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
    <div className="min-h-screen bg-[#F5F1EA] text-[#26211C]">
      <Navbar />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <h1
          className="text-3xl font-medium"
          style={{ fontFamily: "var(--font-display), Georgia, serif" }}
        >
          Dashboard Penjual
        </h1>
        {error && (
          <p className="rounded-2xl bg-[#F9ECE9] p-3.5 text-sm text-[#7A3B2E]">
            {error}
          </p>
        )}

        {report && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Order Hari Ini", value: String(report.today_orders) },
              { label: "Omzet Hari Ini", value: formatRupiah(report.today_revenue) },
              { label: "Order Bulan Ini", value: String(report.month_orders) },
              { label: "Omzet Bulan Ini", value: formatRupiah(report.month_revenue) },
            ].map((kpi) => (
              <div key={kpi.label} className={`${CARD} p-5`}>
                <p className="text-xs uppercase tracking-wider text-[#7A6F63]">
                  {kpi.label}
                </p>
                <p
                  className="mt-2 text-2xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
        )}

        <section>
          <h2
            className="text-xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Pesanan Masuk
          </h2>
          <div className="mt-3 space-y-3">
            {orders.length === 0 && (
              <p className="text-sm text-[#7A6F63]">Belum ada pesanan.</p>
            )}
            {orders.map((o) => (
              <div
                key={o.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-4`}
              >
                <div>
                  <p className="font-mono text-sm font-semibold">{o.order_code}</p>
                  <p className="text-sm text-[#7A6F63]">
                    {formatRupiah(o.total_price)}
                    {o.promo_code && o.discount_amount > 0
                      ? ` (promo ${o.promo_code})`
                      : ""}{" "}
                    · status:{" "}
                    <span className="font-medium text-[#26211C]">{o.status}</span>
                  </p>
                  {o.note && (
                    <p className="text-xs text-[#7A6F63]">Catatan: {o.note}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {o.status === "pending" && (
                    <button
                      onClick={() => setStatus(o.id, "diproses")}
                      className="rounded-xl bg-[#8A5A3C] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] hover:bg-[#754B31]"
                    >
                      Proses
                    </button>
                  )}
                  {o.status === "diproses" && (
                    <button
                      onClick={() => setStatus(o.id, "selesai")}
                      className="rounded-xl bg-[#536B4D] px-3.5 py-2 text-xs font-semibold text-[#FFFDF9] hover:bg-[#43583E]"
                    >
                      Selesai
                    </button>
                  )}
                  {(o.status === "pending" || o.status === "diproses") && (
                    <button
                      onClick={() => setStatus(o.id, "batal")}
                      className="rounded-xl bg-[#F9ECE9] px-3.5 py-2 text-xs font-medium text-[#7A3B2E] hover:bg-[#F1DDD8]"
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
            className="text-xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Reservasi Meja Masuk
          </h2>
          <div className="mt-3 space-y-2.5">
            {reservations.length === 0 && (
              <p className="text-sm text-[#7A6F63]">Belum ada reservasi meja.</p>
            )}
            {reservations.map((r) => (
              <div
                key={r.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-2 p-4`}
              >
                <div>
                  <p className="text-sm font-medium">
                    {r.table_count} meja ·{" "}
                    {new Date(r.reserved_for).toLocaleString("id-ID")} ·{" "}
                    <span className="text-[#7A6F63]">{r.status}</span>
                  </p>
                  {r.note && (
                    <p className="text-xs text-[#7A6F63]">Catatan: {r.note}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {r.status === "pending" && (
                    <button
                      onClick={() => setResStatus(r.id, "dikonfirmasi")}
                      className="rounded-xl bg-[#536B4D] px-3.5 py-1.5 text-xs font-semibold text-[#FFFDF9] hover:bg-[#43583E]"
                    >
                      Konfirmasi
                    </button>
                  )}
                  {(r.status === "pending" || r.status === "dikonfirmasi") && (
                    <button
                      onClick={() => setResStatus(r.id, "batal")}
                      className="rounded-xl bg-[#F9ECE9] px-3.5 py-1.5 text-xs font-medium text-[#7A3B2E] hover:bg-[#F1DDD8]"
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
            className="text-xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Promo & Voucher
          </h2>
          <form
            onSubmit={addPromo}
            className={`${CARD} mt-3 grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-4`}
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
              className="min-h-[42px] rounded-xl bg-[#2C251E] px-4 py-2 text-sm font-medium text-[#FAF7F2] hover:bg-[#1F1A15]"
            >
              Tambah Promo
            </button>
          </form>
          <div className="mt-3 space-y-2.5">
            {promos.map((p) => (
              <div
                key={p.id}
                className={`${CARD} flex items-center justify-between gap-2 p-4`}
              >
                <div>
                  <p className="font-mono text-sm font-semibold">{p.code}</p>
                  <p className="text-xs text-[#7A6F63]">
                    Diskon {formatRupiah(p.discount_amount)} · min.{" "}
                    {formatRupiah(p.min_order)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => togglePromo(p)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                      p.is_active
                        ? "bg-[#EEF3EC] text-[#354930]"
                        : "bg-[#EFE9DF] text-[#7A6F63]"
                    }`}
                  >
                    {p.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                  <button
                    onClick={() => deletePromo(p.id)}
                    className="rounded-full bg-[#F9ECE9] px-3.5 py-1.5 text-xs font-medium text-[#7A3B2E] hover:bg-[#F1DDD8]"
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
            className="text-xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Kelola Menu
          </h2>
          <form
            onSubmit={addMenu}
            className={`${CARD} mt-3 grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2`}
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
              className={INPUT}
            />
            <div className="flex items-center gap-2 sm:col-span-2">
              <label
                htmlFor="menu-photo-file"
                className="cursor-pointer rounded-xl bg-[#EFE9DF] px-3.5 py-2.5 text-sm font-medium text-[#5C5247] transition hover:bg-[#E3DBD0]"
              >
                {uploading ? "Mengupload..." : "Upload Foto (PNG/JPG/WebP)"}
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
                  className="h-10 w-10 rounded-lg object-cover shadow-sm"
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
              className="min-h-[44px] rounded-xl bg-[#8A5A3C] px-4 py-2 text-sm font-semibold text-[#FFFDF9] shadow-[0_2px_8px_rgba(138,90,60,0.22)] hover:bg-[#754B31] disabled:opacity-50 sm:col-span-2"
            >
              Tambah Menu
            </button>
          </form>

          <div className="mt-3 space-y-2.5">
            {menus.map((m) => (
              <div
                key={m.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-2 p-4`}
              >
                <div className="flex items-center gap-3">
                  {m.photo_url && (
                    <img
                      src={m.photo_url}
                      alt={m.name}
                      className="h-12 w-12 rounded-xl object-cover"
                    />
                  )}
                  <div>
                    <p className="font-medium">{m.name}</p>
                    <p className="text-sm text-[#8A5A3C]">{formatRupiah(m.price)}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => toggleMenu(m)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                      m.is_available
                        ? "bg-[#EEF3EC] text-[#354930]"
                        : "bg-[#EFE9DF] text-[#7A6F63]"
                    }`}
                  >
                    {m.is_available ? "Tersedia" : "Habis"}
                  </button>
                  <button
                    onClick={() => deleteMenu(m.id)}
                    className="rounded-full bg-[#F9ECE9] px-3.5 py-1.5 text-xs font-medium text-[#7A3B2E] hover:bg-[#F1DDD8]"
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
