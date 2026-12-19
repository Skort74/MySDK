"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { api, formatRupiah, type Order } from "@/lib/api";

export default function PaymentSuccessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#3B2F28] text-[#FBF9EF]">
          <Navbar variant="stone" />
          <main className="w-full px-[clamp(20px,3.2vw,56px)] py-16 text-center">
            <p className="text-sm text-[#D4C8BA]">Memuat konfirmasi...</p>
          </main>
        </div>
      }
    >
      <PaymentSuccessContent params={params} />
    </Suspense>
  );
}

function PaymentSuccessContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ order: Order }>(`/api/orders/${id}`)
      .then((res) => setOrder(res.order))
      .catch((e: Error) => setError(e.message));
  }, [id]);

  return (
    <div className="min-h-screen w-full bg-[#3B2F28] text-[#FBF9EF]">
      <Navbar variant="stone" />
      <main className="flex min-h-[calc(100vh-72px)] w-full items-center justify-center px-[clamp(20px,3.2vw,56px)] py-12">
        <div className="w-full max-w-2xl bg-[#FBF9EF] p-[clamp(32px,5vw,60px)] text-center text-[#2A1E19] shadow-[0_14px_40px_rgba(20,14,10,0.32)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center bg-[#3D4122] text-2xl font-bold text-[#FBF9EF] shadow-[0_6px_18px_rgba(61,65,34,0.28)]">
            ✓
          </div>

          <p
            className="mt-5 text-3xl text-[#593323]"
            style={{ fontFamily: "var(--font-script), cursive" }}
          >
            terima kasih
          </p>
          <h1
            className="mt-1 text-[clamp(30px,4vw,46px)] font-medium leading-tight text-[#2A1E19]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Pembayaran <em className="italic">Berhasil</em>
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5C4E44]">
            Pesanan Anda telah dicatat dan diteruskan ke dapur warung. Tunjukkan
            kode di bawah ini saat pengambilan.
          </p>

          {error && (
            <p className="mt-5 bg-[#593323]/10 p-3 text-sm text-[#593323]">
              {error}
            </p>
          )}

          {order && (
            <div className="mt-7 grid grid-cols-1 gap-3 bg-[#ECEAE0] p-6 text-left sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B5D51]">
                  Kode Pesanan
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-[#2A1E19]">
                  {order.order_code}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B5D51]">
                  Metode
                </p>
                <p className="mt-1 text-sm font-semibold text-[#2A1E19]">
                  {order.payment_method ?? "Belum dipilih"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B5D51]">
                  Total
                </p>
                <p className="mt-1 text-sm font-bold text-[#593323]">
                  {formatRupiah(order.total_price)}
                </p>
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/orders"
              className="min-h-[48px] bg-[#231C19] px-7 py-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] shadow-[0_6px_18px_rgba(35,28,25,0.2)] transition hover:bg-[#3B2F28]"
            >
              Lihat Riwayat Pesanan
            </Link>
            <Link
              href="/"
              className="min-h-[48px] bg-[#ECEAE0] px-7 py-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-[#2A1E19] transition hover:bg-[#D4C8BA]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
