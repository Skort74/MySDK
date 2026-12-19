"use client";

import { Suspense, use, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import {
  api,
  formatRupiah,
  type Menu,
  type Order,
  type Promo,
  type Warung,
} from "@/lib/api";

const CARD = "rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)]";
const INPUT =
  "min-h-[42px] rounded-xl bg-[#FAF7F2] px-3.5 py-2 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/30";

export default function WarungPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F1EA] text-[#26211C]">
          <Navbar />
          <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
            <p className="text-sm text-[#7A6F63]">Memuat warung...</p>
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
  const [reservedFor, setReservedFor] = useState("");
  const [resNote, setResNote] = useState("");
  const [resMsg, setResMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
    setSubmitting(true);
    try {
      const items = Object.entries(cart).map(([menu_id, qty]) => ({
        menu_id,
        qty,
      }));
      await api<Order>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          warung_id: warung.id,
          note: note.trim() || null,
          promo_code: promoCode.trim() || null,
          items,
        }),
      });
      router.push("/orders");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function reserveTable(e: FormEvent) {
    e.preventDefault();
    if (!warung || !reservedFor) return;
    setError(null);
    setResMsg(null);
    try {
      await api("/api/reservations", {
        method: "POST",
        body: JSON.stringify({
          warung_id: warung.id,
          table_count: Number(tableCount),
          reserved_for: new Date(reservedFor).toISOString(),
          note: resNote.trim() || null,
        }),
      });
      setResMsg("Reservasi meja berhasil dikirim.");
      setResNote("");
      setReservedFor("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F1EA] pb-32 text-[#26211C]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link href="/" className="text-sm text-[#7A6F63] hover:text-[#26211C]">
          ← Kembali ke katalog
        </Link>

        {loading && <p className="mt-6 text-sm text-[#7A6F63]">Memuat menu...</p>}
        {error && (
          <p className="mt-4 rounded-2xl bg-[#F9ECE9] p-3.5 text-sm text-[#7A3B2E] shadow-[0_1px_4px_rgba(38,33,28,0.05)]">
            {error}
          </p>
        )}

        {warung && (
          <>
            <div className="mt-4 flex items-start justify-between gap-2">
              <div>
                <h1
                  className="text-3xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  {warung.name}
                </h1>
                {warung.description && (
                  <p className="mt-1 text-sm text-[#7A6F63]">{warung.description}</p>
                )}
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  warung.is_open
                    ? "bg-[#EEF3EC] text-[#354930]"
                    : "bg-[#EFE9DF] text-[#7A6F63]"
                }`}
              >
                {warung.is_open ? "Buka" : "Tutup"}
              </span>
            </div>

            {promos.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {promos.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPromoCode(p.code)}
                    className={`rounded-full px-3.5 py-2 text-left text-xs shadow-[0_1px_5px_rgba(38,33,28,0.07)] transition ${
                      promoCode.toUpperCase() === p.code
                        ? "bg-[#EEF3EC] text-[#354930]"
                        : "bg-[#FFFDF9] text-[#5C5247] hover:bg-[#EFE9DF]"
                    }`}
                  >
                    <span className="font-mono font-semibold">{p.code}</span> · hemat{" "}
                    {formatRupiah(p.discount_amount)}
                    {p.min_order > 0 ? ` (min. ${formatRupiah(p.min_order)})` : ""}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-6 space-y-3">
              {menus.map((m) => {
                const qty = cart[m.id] ?? 0;
                return (
                  <div
                    key={m.id}
                    className={`${CARD} flex items-center justify-between gap-4 p-4`}
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      {m.photo_url && (
                        <img
                          src={m.photo_url}
                          alt={m.name}
                          className="h-16 w-16 shrink-0 rounded-xl object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <h2
                          className="text-lg font-medium"
                          style={{
                            fontFamily: "var(--font-display), Georgia, serif",
                          }}
                        >
                          {m.name}
                        </h2>
                        {m.description && (
                          <p className="text-sm text-[#7A6F63]">{m.description}</p>
                        )}
                        <p className="mt-1 text-sm font-semibold text-[#8A5A3C]">
                          {formatRupiah(m.price)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {qty > 0 && (
                        <>
                          <button
                            onClick={() => updateQty(m.id, -1)}
                            className="h-9 w-9 rounded-xl bg-[#FAF7F2] text-sm font-bold shadow-[0_1px_3px_rgba(38,33,28,0.08)] hover:bg-[#EFE9DF]"
                          >
                            −
                          </button>
                          <span className="w-5 text-center text-sm font-semibold">
                            {qty}
                          </span>
                        </>
                      )}
                      <button
                        disabled={!warung.is_open}
                        onClick={() => updateQty(m.id, 1)}
                        className="h-9 rounded-xl bg-[#2C251E] px-3.5 text-sm font-medium text-[#FAF7F2] shadow-[0_2px_6px_rgba(38,33,28,0.14)] hover:bg-[#1F1A15] disabled:opacity-40"
                      >
                        {qty > 0 ? "+" : "Tambah"}
                      </button>
                    </div>
                  </div>
                );
              })}
              {menus.length === 0 && (
                <p className="text-sm text-[#7A6F63]">
                  Belum ada menu tersedia di warung ini.
                </p>
              )}
            </div>

            <section className={`${CARD} mt-8 p-5`}>
              <h2
                className="text-xl font-medium"
                style={{ fontFamily: "var(--font-display), Georgia, serif" }}
              >
                Reservasi Meja
              </h2>
              <p className="text-xs text-[#7A6F63]">
                Pesan meja terlebih dahulu sebelum datang ke warung.
              </p>
              {resMsg && (
                <p className="mt-2.5 rounded-xl bg-[#EEF3EC] p-2.5 text-xs text-[#354930]">
                  {resMsg}{" "}
                  <Link href="/orders" className="underline">
                    Lihat di Pesanan
                  </Link>
                </p>
              )}
              <form
                onSubmit={reserveTable}
                className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-4"
              >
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
                  type="datetime-local"
                  required
                  value={reservedFor}
                  onChange={(e) => setReservedFor(e.target.value)}
                  aria-label="Waktu reservasi"
                  className={INPUT}
                />
                <input
                  type="text"
                  placeholder="Catatan (opsional)"
                  value={resNote}
                  onChange={(e) => setResNote(e.target.value)}
                  className={INPUT}
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-xl bg-[#2C251E] px-4 py-2 text-sm font-medium text-[#FAF7F2] shadow-[0_2px_6px_rgba(38,33,28,0.14)] hover:bg-[#1F1A15]"
                >
                  Pesan Meja
                </button>
              </form>
            </section>
          </>
        )}
      </main>

      {totalItems > 0 && warung && (
        <div className="fixed inset-x-0 bottom-0 bg-[#FFFDF9]/95 p-4 shadow-[0_-4px_20px_rgba(38,33,28,0.09)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                placeholder="Catatan (opsional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={`${INPUT} sm:w-48`}
              />
              <input
                type="text"
                placeholder="Kode promo (opsional)"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className={`${INPUT} font-mono sm:w-44`}
              />
            </div>
            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <div className="text-sm">
                <span className="text-[#7A6F63]">{totalItems} item · </span>
                <span className="font-bold">{formatRupiah(subtotal)}</span>
              </div>
              <button
                onClick={checkout}
                disabled={submitting}
                className="min-h-[44px] rounded-xl bg-[#8A5A3C] px-5 py-2 text-sm font-semibold text-[#FFFDF9] shadow-[0_2px_8px_rgba(138,90,60,0.22)] hover:bg-[#754B31] disabled:opacity-50"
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
