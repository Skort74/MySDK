"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { api, formatRupiah, type Order } from "@/lib/api";

interface OrderItem {
  id: string;
  order_id: string;
  menu_id: string;
  menu_name_snap: string;
  price_snapshot: number;
  qty: number;
}

type PayMethod = "QRIS" | "Transfer Bank" | "Bayar di Tempat";

const CARD = "bg-[#FBF9EF] text-[#2A1E19] shadow-[0_8px_28px_rgba(20,14,10,0.2)]";

export default function PaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#ECEAE0] text-[#2A1E19]">
          <Navbar variant="stone" />
          <main className="w-full px-[clamp(20px,3.2vw,56px)] py-10">
            <p className="text-sm text-[#5C4E44]">Memuat halaman pembayaran...</p>
          </main>
        </div>
      }
    >
      <PaymentContent params={params} />
    </Suspense>
  );
}

function PaymentContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [method, setMethod] = useState<PayMethod>("QRIS");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    api<{ order: Order; items: OrderItem[] }>(`/api/orders/${id}`)
      .then((res) => {
        setOrder(res.order);
        setItems(res.items);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleConfirm() {
    if (!order) return;
    setError(null);
    setConfirming(true);
    try {
      await api<Order>(`/api/orders/${order.id}/pay`, {
        method: "POST",
        body: JSON.stringify({ payment_method: method }),
      });
      router.push(`/payment/${order.id}/success`);
    } catch (e) {
      setError((e as Error).message);
      setConfirming(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#3B2F28] text-[#FBF9EF]">
      <div className="w-full bg-[#ECEAE0] text-[#2A1E19]">
        <Navbar variant="stone" />
        <div className="w-full px-[clamp(20px,3.2vw,56px)] pt-5 pb-10">
          <Link
            href="/orders"
            className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#3D4122] hover:underline underline-offset-4"
          >
            ← Riwayat Pesanan
          </Link>
          <p
            className="mt-4 text-3xl text-[#593323]"
            style={{ fontFamily: "var(--font-script), cursive" }}
          >
            penyelesaian
          </p>
          <h1
            className="mt-1 text-[clamp(32px,4.5vw,56px)] font-medium leading-tight text-[#3D4122]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Pembayaran <em className="italic">Pesanan</em>
          </h1>
        </div>
      </div>

      <main className="w-full px-[clamp(20px,3.2vw,56px)] py-12">
        {loading && <p className="text-sm text-[#D4C8BA]">Memuat rincian pesanan...</p>}
        {error && (
          <div className="bg-[#593323] p-4 text-sm text-[#FBF9EF]">
            {error}{" "}
            <Link href="/orders" className="underline">
              Kembali ke Riwayat Pesanan
            </Link>
          </div>
        )}

        {order && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.25fr_1fr]">
            {/* Payment Method & Instructions */}
            <section className={`${CARD} p-[clamp(24px,3.5vw,44px)]`}>
              <h2
                className="text-2xl font-medium"
                style={{ fontFamily: "var(--font-display), Georgia, serif" }}
              >
                Pilih Metode <em className="italic">Pembayaran</em>
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(["QRIS", "Transfer Bank", "Bayar di Tempat"] as PayMethod[]).map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`min-h-[52px] px-4 py-3 text-[12px] font-bold uppercase tracking-[0.12em] transition ${
                        method === m
                          ? "bg-[#231C19] text-[#FBF9EF] shadow-[0_4px_14px_rgba(35,28,25,0.2)]"
                          : "bg-[#ECEAE0] text-[#5C4E44] hover:bg-[#D4C8BA]"
                      }`}
                    >
                      {m}
                    </button>
                  )
                )}
              </div>

              <div className="mt-6 bg-[#ECEAE0] p-6">
                {method === "QRIS" && (
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                    <div
                      aria-label="Placeholder kode QRIS"
                      className="grid h-28 w-28 shrink-0 grid-cols-5 gap-1 bg-[#FBF9EF] p-2.5 shadow-sm"
                    >
                      {[
                        1,1,1,0,1,
                        1,0,1,1,0,
                        1,1,0,1,1,
                        0,1,1,0,1,
                        1,0,1,1,1,
                      ].map((on, i) => (
                        <span
                          key={i}
                          className={on ? "bg-[#231C19]" : "bg-[#ECEAE0]"}
                        />
                      ))}
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#593323]">
                        QRIS mySDK
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-[#5C4E44]">
                        Pindai kode QR di kasir atau aplikasi pembayaran Anda
                        untuk nominal{" "}
                        <strong className="text-[#2A1E19]">
                          {formatRupiah(order.total_price)}
                        </strong>
                        .
                      </p>
                    </div>
                  </div>
                )}

                {method === "Transfer Bank" && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#593323]">
                      Rekening Tujuan (Simulasi MVP)
                    </p>
                    <p className="mt-2 font-mono text-lg font-bold text-[#2A1E19]">
                      1234 5678 9012
                    </p>
                    <p className="mt-1 text-sm text-[#5C4E44]">
                      a.n. Warung Kawasan SDK · Cantumkan kode{" "}
                      <span className="font-mono font-semibold text-[#2A1E19]">
                        {order.order_code}
                      </span>{" "}
                      di berita transfer.
                    </p>
                  </div>
                )}

                {method === "Bayar di Tempat" && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#593323]">
                      Bayar Langsung di Kasir
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[#5C4E44]">
                      Tunjukkan kode pesanan{" "}
                      <span className="font-mono font-semibold text-[#2A1E19]">
                        {order.order_code}
                      </span>{" "}
                      kepada penjual saat mengambil makanan.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={confirming || order.status === "batal"}
                  onClick={handleConfirm}
                  className="min-h-[50px] flex-1 bg-[#231C19] px-7 py-3 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] shadow-[0_6px_18px_rgba(35,28,25,0.2)] transition hover:bg-[#593323] disabled:opacity-40 sm:flex-none"
                >
                  {confirming ? "Memproses..." : "Konfirmasi Pembayaran"}
                </button>
                <Link
                  href="/orders"
                  className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#5C4E44] hover:text-[#2A1E19] hover:underline underline-offset-4"
                >
                  Bayar Nanti
                </Link>
              </div>
              {order.status === "batal" && (
                <p className="mt-3 text-xs text-[#593323]">
                  Pesanan ini sudah dibatalkan.
                </p>
              )}
              <p className="mt-5 text-xs text-[#6B5D51]">
                Tahap MVP: konfirmasi pembayaran bersifat manual (belum terhubung
                payment gateway eksternal).
              </p>
            </section>

            {/* Order Summary */}
            <aside className={`${CARD} h-fit p-[clamp(24px,3.5vw,36px)]`}>
              <div className="flex items-baseline justify-between gap-2 pb-4">
                <h2
                  className="text-2xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  Ringkasan
                </h2>
                <span className="font-mono text-xs font-bold text-[#593323]">
                  {order.order_code}
                </span>
              </div>

              <ul className="space-y-3 py-2 text-sm">
                {items.map((it) => (
                  <li
                    key={it.id}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span className="text-[#5C4E44]">
                      <strong className="text-[#2A1E19]">{it.qty}×</strong>{" "}
                      {it.menu_name_snap}
                    </span>
                    <span className="shrink-0 font-medium">
                      {formatRupiah(it.price_snapshot * it.qty)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-2 pt-4 text-sm">
                {order.promo_code && order.discount_amount > 0 && (
                  <div className="flex justify-between text-[#3D4122]">
                    <span>Promo ({order.promo_code})</span>
                    <span>−{formatRupiah(order.discount_amount)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#5C4E44]">
                    Total Bayar
                  </span>
                  <span
                    className="text-3xl font-medium text-[#593323]"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    {formatRupiah(order.total_price)}
                  </span>
                </div>
              </div>

              {order.note && (
                <p className="mt-4 bg-[#ECEAE0] p-3 text-xs text-[#5C4E44]">
                  Catatan: {order.note}
                </p>
              )}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
