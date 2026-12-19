"use client";

import { Suspense, use, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { DateTimePicker } from "@/components/DateTimePicker";
import {
  ApiError,
  api,
  formatRupiah,
  type Menu,
  type Order,
  type Promo,
  type Warung,
} from "@/lib/api";

const CARD = "bg-[#FBF9EF] text-[#2A1E19] shadow-[0_6px_22px_rgba(20,14,10,0.1)]";
const INPUT =
  "min-h-[44px] bg-[#ECEAE0] px-4 py-2 text-sm text-[#2A1E19] shadow-[inset_0_1px_3px_rgba(36,26,21,0.08)] outline-none focus:ring-2 focus:ring-[#3D4122]/30";

export default function WarungPage({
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
            <p className="text-sm text-[#5C4E44]">Memuat warung...</p>
          </main>
        </div>
      }
    >
      <WarungContent params={params} />
    </Suspense>
  );
}

function WarungContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [warung, setWarung] = useState<Warung | null>(null);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [note, setNote] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [tableCount, setTableCount] = useState("1");
  const [resDate, setResDate] = useState("");
  const [resTime, setResTime] = useState("12:00");
  const [resNote, setResNote] = useState("");
  const [resMsg, setResMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api<{ warung: Warung; menus: Menu[]; promos: Promo[] }>(`/api/warungs/${id}`)
      .then((res) => {
        setWarung(res.warung);
        setMenus(res.menus);
        setPromos(res.promos ?? []);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const totalItems = useMemo(
    () => Object.values(cart).reduce((sum, q) => sum + q, 0),
    [cart]
  );
  const subtotal = useMemo(
    () => menus.reduce((sum, m) => sum + (cart[m.id] ?? 0) * m.price, 0),
    [menus, cart]
  );

  function updateQty(menuId: string, delta: number) {
    setCart((prev) => {
      const next = Math.max(0, (prev[menuId] ?? 0) + delta);
      const copy = { ...prev };
      if (next === 0) delete copy[menuId];
      else copy[menuId] = next;
      return copy;
    });
  }

  async function checkout() {
    if (!warung || totalItems === 0) return;
    setError(null);
    setCheckoutError(null);
    setSubmitting(true);
    try {
      const items = Object.entries(cart).map(([menu_id, qty]) => ({
        menu_id,
        qty,
      }));
      const created = await api<Order>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          warung_id: warung.id,
          note: note.trim() || null,
          promo_code: promoCode.trim() || null,
          items,
        }),
      });
      router.push(`/payment/${created.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.push("/login");
        return;
      }
      setCheckoutError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function reserveTable(e: FormEvent) {
    e.preventDefault();
    if (!warung) return;
    if (!resDate || !resTime) {
      setError("Silakan pilih tanggal dan jam reservasi terlebih dahulu.");
      return;
    }
    setError(null);
    setResMsg(null);
    try {
      const iso = new Date(`${resDate}T${resTime}:00`).toISOString();
      await api("/api/reservations", {
        method: "POST",
        body: JSON.stringify({
          warung_id: warung.id,
          table_count: Number(tableCount),
          reserved_for: iso,
          note: resNote.trim() || null,
        }),
      });
      setResMsg("Reservasi meja berhasil dikirim.");
      setResNote("");
      setResDate("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        return;
      }
      setError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#3B2F28] pb-32 text-[#FBF9EF]">
      <div className="w-full bg-[#ECEAE0] text-[#2A1E19]">
        <Navbar variant="stone" />
        <div className="w-full px-[clamp(20px,3.2vw,56px)] pt-4 pb-10">
          <Link
            href="/"
            className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#3D4122] hover:underline underline-offset-4"
          >
            ← Kembali ke Beranda
          </Link>

          {loading && <p className="mt-6 text-sm text-[#5C4E44]">Memuat menu...</p>}
          {error && (
            <p className="mt-4 bg-[#593323]/10 p-3.5 text-sm text-[#593323]">
              {error}
            </p>
          )}

          {warung && (
            <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p
                  className="text-3xl text-[#593323]"
                  style={{ fontFamily: "var(--font-script), cursive" }}
                >
                  menu pilihan
                </p>
                <h1
                  className="mt-1 text-[clamp(32px,4.5vw,56px)] font-medium leading-tight text-[#3D4122]"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  {warung.name}
                </h1>
                {warung.description && (
                  <p className="mt-2 max-w-xl text-sm text-[#5C4E44]">
                    {warung.description}
                  </p>
                )}
              </div>
              <span
                className={`px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] ${
                  warung.is_open
                    ? "bg-[#3D4122] text-[#FBF9EF]"
                    : "bg-[#231C19]/80 text-[#D4C8BA]"
                }`}
              >
                {warung.is_open ? "Buka" : "Tutup"}
              </span>
            </div>
          )}
        </div>
      </div>

      {warung && (
        <main className="w-full space-y-12 px-[clamp(20px,3.2vw,56px)] py-12">
          {promos.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {promos.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPromoCode(p.code)}
                  className={`px-4 py-2.5 text-left text-xs shadow-[0_4px_12px_rgba(0,0,0,0.2)] transition ${
                    promoCode.toUpperCase() === p.code
                      ? "bg-[#3D4122] text-[#FBF9EF]"
                      : "bg-[#FBF9EF] text-[#2A1E19] hover:bg-[#ECEAE0]"
                  }`}
                >
                  <span className="font-mono font-bold">{p.code}</span> · hemat{" "}
                  {formatRupiah(p.discount_amount)}
                  {p.min_order > 0 ? ` (min. ${formatRupiah(p.min_order)})` : ""}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-[clamp(16px,2vw,28px)] sm:grid-cols-2 lg:grid-cols-3">
            {menus.map((m) => {
              const qty = cart[m.id] ?? 0;
              return (
                <article
                  key={m.id}
                  className={`${CARD} flex h-full flex-col overflow-hidden`}
                >
                  {m.photo_url && (
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#A5977B]">
                      <img
                        src={m.photo_url}
                        alt={m.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-baseline justify-between gap-3">
                      <h2
                        className="text-xl font-medium"
                        style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                      >
                        {m.name}
                      </h2>
                      <span className="shrink-0 text-sm font-bold text-[#593323]">
                        {formatRupiah(m.price)}
                      </span>
                    </div>
                    {m.description && (
                      <p className="mt-2 flex-1 text-sm text-[#5C4E44]">
                        {m.description}
                      </p>
                    )}
                    <div className="mt-5 flex items-center justify-end gap-2">
                      {qty > 0 && (
                        <>
                          <button
                            onClick={() => updateQty(m.id, -1)}
                            className="h-10 w-10 bg-[#ECEAE0] text-sm font-bold text-[#2A1E19] hover:bg-[#D4C8BA]"
                          >
                            −
                          </button>
                          <span className="w-6 text-center text-sm font-bold">
                            {qty}
                          </span>
                        </>
                      )}
                      <button
                        disabled={!warung.is_open}
                        onClick={() => updateQty(m.id, 1)}
                        className="h-10 bg-[#231C19] px-5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] transition hover:bg-[#593323] disabled:opacity-40"
                      >
                        {qty > 0 ? "+" : "Tambah"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
            {menus.length === 0 && (
              <p className="text-sm text-[#D4C8BA]">
                Belum ada menu tersedia di warung ini.
              </p>
            )}
          </div>

          <section className={`${CARD} p-[clamp(24px,3.5vw,44px)]`}>
            <p
              className="text-3xl text-[#593323]"
              style={{ fontFamily: "var(--font-script), cursive" }}
            >
              reservasi
            </p>
            <h2
              className="mt-1 text-3xl font-medium"
              style={{ fontFamily: "var(--font-display), Georgia, serif" }}
            >
              Pesan <em className="italic">Meja</em>
            </h2>
            {resMsg && (
              <p className="mt-3 bg-[#3D4122]/10 p-3 text-sm text-[#3D4122]">
                {resMsg}{" "}
                <Link href="/orders" className="font-semibold underline">
                  Lihat di Pesanan
                </Link>
              </p>
            )}
            <form onSubmit={reserveTable} className="mt-5 space-y-5">
              <DateTimePicker
                date={resDate}
                time={resTime}
                onDateChange={setResDate}
                onTimeChange={setResTime}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr_auto]">
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={tableCount}
                  onChange={(e) => setTableCount(e.target.value)}
                  placeholder="Jumlah meja"
                  aria-label="Jumlah meja"
                  className={INPUT}
                />
                <input
                  type="text"
                  placeholder="Catatan (opsional, mis. dekat jendela)"
                  value={resNote}
                  onChange={(e) => setResNote(e.target.value)}
                  className={INPUT}
                />
                <button
                  type="submit"
                  className="min-h-[44px] bg-[#231C19] px-7 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] transition hover:bg-[#3B2F28]"
                >
                  Pesan Meja
                </button>
              </div>
            </form>
          </section>
        </main>
      )}

      {totalItems > 0 && warung && (
        <div className="fixed inset-x-0 bottom-0 z-30 bg-[#FBF9EF] px-[clamp(20px,3.2vw,56px)] py-4 text-[#2A1E19] shadow-[0_-8px_28px_rgba(20,14,10,0.28)]">
          {checkoutError && (
            <p className="mb-2.5 bg-[#593323]/12 px-3 py-2 text-xs font-medium text-[#593323]">
              {checkoutError}
            </p>
          )}
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                placeholder="Catatan (opsional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={`${INPUT} sm:w-52`}
              />
              <input
                type="text"
                placeholder="Kode promo"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className={`${INPUT} font-mono sm:w-44`}
              />
            </div>
            <div className="flex items-center justify-between gap-5 sm:justify-end">
              <div className="text-sm">
                <span className="text-[#5C4E44]">{totalItems} item · </span>
                <span
                  className="text-xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  {formatRupiah(subtotal)}
                </span>
              </div>
              <button
                onClick={checkout}
                disabled={submitting}
                className="min-h-[46px] bg-[#231C19] px-6 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] transition hover:bg-[#593323] disabled:opacity-50"
              >
                {submitting ? "Memesan..." : "Pesan Sekarang"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
