"use client";

import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { api, formatRupiah, type Order, type Reservation } from "@/lib/api";

const CARD = "rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)]";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-[#FBF3E4] text-[#855E22]",
  diproses: "bg-[#EAEFF5] text-[#2F4E6F]",
  dikonfirmasi: "bg-[#EEF3EC] text-[#354930]",
  selesai: "bg-[#EEF3EC] text-[#354930]",
  batal: "bg-[#EFE9DF] text-[#7A6F63]",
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
    <div className="min-h-screen bg-[#F5F1EA] text-[#26211C]">
      <Navbar />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <section>
          <h1
            className="text-3xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Riwayat Pesanan
          </h1>
          <p className="mt-1 text-sm text-[#7A6F63]">
            Tunjukkan kode pesanan saat membayar di warung.
          </p>

          {loading && <p className="mt-6 text-sm text-[#7A6F63]">Memuat pesanan...</p>}
          {error && (
            <p className="mt-4 rounded-2xl bg-[#F9ECE9] p-3.5 text-sm text-[#7A3B2E]">
              {error}
            </p>
          )}

          {!loading && !error && orders.length === 0 && (
            <p className="mt-6 text-sm text-[#7A6F63]">Belum ada pesanan.</p>
          )}

          <div className="mt-6 space-y-3">
            {orders.map((o) => (
              <div key={o.id} className={`${CARD} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold">
                    {o.order_code}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLE[o.status]}`}
                  >
                    {o.status}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-semibold text-[#8A5A3C]">
                      {formatRupiah(o.total_price)}
                    </span>
                    {o.promo_code && o.discount_amount > 0 && (
                      <span className="ml-2 text-xs text-[#354930]">
                        (promo {o.promo_code} −{formatRupiah(o.discount_amount)})
                      </span>
                    )}
                  </div>
                  {o.status === "pending" && (
                    <button
                      onClick={() => cancelOrder(o.id)}
                      className="rounded-full bg-[#F9ECE9] px-3.5 py-1.5 text-xs font-medium text-[#7A3B2E] transition hover:bg-[#F1DDD8]"
                    >
                      Batalkan
                    </button>
                  )}
                </div>
                {o.note && (
                  <p className="mt-1.5 text-xs text-[#7A6F63]">Catatan: {o.note}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2
            className="text-xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Reservasi Meja Saya
          </h2>
          {!loading && !error && reservations.length === 0 && (
            <p className="mt-2 text-sm text-[#7A6F63]">Belum ada reservasi meja.</p>
          )}
          <div className="mt-3 space-y-2.5">
            {reservations.map((r) => (
              <div
                key={r.id}
                className={`${CARD} flex flex-wrap items-center justify-between gap-2 p-4`}
              >
                <div>
                  <p className="text-sm font-medium">
                    {r.table_count} meja ·{" "}
                    {new Date(r.reserved_for).toLocaleString("id-ID")}
                  </p>
                  {r.note && (
                    <p className="text-xs text-[#7A6F63]">Catatan: {r.note}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLE[r.status]}`}
                  >
                    {r.status}
                  </span>
                  {r.status === "pending" && (
                    <button
                      onClick={() => cancelReservation(r.id)}
                      className="rounded-full bg-[#F9ECE9] px-3.5 py-1.5 text-xs font-medium text-[#7A3B2E] transition hover:bg-[#F1DDD8]"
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
