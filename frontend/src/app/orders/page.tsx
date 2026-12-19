"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { api, formatRupiah, type Order, type Reservation } from "@/lib/api";

const CARD = "bg-[#FBF9EF] text-[#2A1E19] shadow-[0_6px_22px_rgba(20,14,10,0.14)]";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-[#593323]/12 text-[#593323]",
  diproses: "bg-[#3D4122]/15 text-[#3D4122]",
  dikonfirmasi: "bg-[#3D4122] text-[#FBF9EF]",
  selesai: "bg-[#3D4122] text-[#FBF9EF]",
  batal: "bg-[#231C19]/10 text-[#6B5D51]",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setError(null);
    try {
      const [o, r] = await Promise.all([
        api<Order[]>("/api/orders"),
        api<Reservation[]>("/api/reservations"),
      ]);
      setOrders(o);
      setReservations(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function cancelOrder(id: string) {
    setError(null);
    try {
      await api(`/api/orders/${id}/cancel`, { method: "POST" });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function cancelReservation(id: string) {
    setError(null);
    try {
      await api(`/api/reservations/${id}/cancel`, { method: "POST" });
      await load();
    } catch (e) {
      setError((e as Error).message);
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
            aktivitas anda
          </p>
          <h1
            className="mt-1 text-[clamp(32px,4.5vw,56px)] font-medium leading-tight text-[#3D4122]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Riwayat <em className="italic">Pesanan</em>
          </h1>
          <p className="mt-1 text-sm text-[#5C4E44]">
            Tunjukkan kode pesanan saat membayar di warung.
          </p>
        </div>
      </div>

      <main className="w-full space-y-12 px-[clamp(20px,3.2vw,56px)] py-12">
        {loading && <p className="text-sm text-[#D4C8BA]">Memuat pesanan...</p>}
        {error && (
          <p className="bg-[#593323] p-4 text-sm text-[#FBF9EF]">{error}</p>
        )}

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Pesanan <em className="italic">Makanan</em>
          </h2>
          {!loading && !error && orders.length === 0 && (
            <p className="mt-3 text-sm text-[#D4C8BA]">Belum ada pesanan.</p>
          )}
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {orders.map((o) => (
              <div key={o.id} className={`${CARD} p-6`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold">
                    {o.order_code}
                  </span>
                  <span
                    className={`px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${STATUS_STYLE[o.status]}`}
                  >
                    {o.status}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <span
                      className="text-2xl font-medium text-[#593323]"
                      style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                    >
                      {formatRupiah(o.total_price)}
                    </span>
                    {o.promo_code && o.discount_amount > 0 && (
                      <span className="ml-2 text-xs font-medium text-[#3D4122]">
                        (promo {o.promo_code} −{formatRupiah(o.discount_amount)})
                      </span>
                    )}
                    {o.payment_status === "paid" && o.payment_method && (
                      <span className="ml-2 bg-[#3D4122]/12 px-2 py-0.5 text-[11px] font-semibold text-[#3D4122]">
                        Lunas · {o.payment_method}
                      </span>
                    )}
                  </div>
                  {o.status === "pending" && (
                    <div className="flex items-center gap-2">
                      {o.payment_status !== "paid" && (
                        <Link
                          href={`/payment/${o.id}`}
                          className="bg-[#231C19] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#3B2F28]"
                        >
                          Bayar
                        </Link>
                      )}
                      <button
                        onClick={() => cancelOrder(o.id)}
                        className="bg-[#593323] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#231C19]"
                      >
                        Batalkan
                      </button>
                    </div>
                  )}
                </div>
                {o.note && (
                  <p className="mt-2 text-xs text-[#5C4E44]">Catatan: {o.note}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Reservasi <em className="italic">Meja Saya</em>
          </h2>
          {!loading && !error && reservations.length === 0 && (
            <p className="mt-3 text-sm text-[#D4C8BA]">Belum ada reservasi meja.</p>
          )}
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {reservations.map((r) => (
              <div
                key={r.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-6`}
              >
                <div>
                  <p className="text-base font-semibold">
                    {r.table_count} meja ·{" "}
                    {new Date(r.reserved_for).toLocaleString("id-ID")}
                  </p>
                  {r.note && (
                    <p className="mt-1 text-xs text-[#5C4E44]">Catatan: {r.note}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${STATUS_STYLE[r.status]}`}
                  >
                    {r.status}
                  </span>
                  {r.status === "pending" && (
                    <button
                      onClick={() => cancelReservation(r.id)}
                      className="bg-[#593323] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#FBF9EF] hover:bg-[#231C19]"
                    >
                      Batalkan
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
