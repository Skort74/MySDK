"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  INITIAL_POS_STATE,
  formatIdr,
  loadPosState,
  savePosState,
  type DishCategory,
  type PosDish,
  type PosReservation,
  type PosState,
  type PosTicket,
  type TicketItem,
} from "@/lib/pos-store";

type Tab = "register" | "kitchen" | "reservations" | "inventory" | "report";
type PayMethod = "Cash" | "Card" | "QRIS";

const CATEGORIES: ("All" | DishCategory)[] = [
  "All",
  "Plates",
  "Small Bites",
  "Drinks",
];
const TABLES = [
  "Table 1",
  "Table 2",
  "Table 3",
  "Table 4",
  "Table 5",
  "Table 6",
  "Counter",
  "Takeaway",
];

function minutesAgo(iso: string): string {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return diff === 0 ? "Just now" : `${diff}m ago`;
}

export default function PosPage() {
  const [state, setState] = useState<PosState>(INITIAL_POS_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [syncMode, setSyncMode] = useState<"checking" | "synced" | "saving" | "local" | "error">("checking");
  const [tab, setTab] = useState<Tab>("register");

  // Register state
  const [category, setCategory] = useState<"All" | DishCategory>("All");
  const [tableLabel, setTableLabel] = useState("Table 1");
  const [cart, setCart] = useState<TicketItem[]>([]);
  const [happyHour, setHappyHour] = useState(false);
  const [orderNote, setOrderNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PayMethod>("Cash");
  const [cashInput, setCashInput] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Reservation form state
  const [resName, setResName] = useState("");
  const [resParty, setResParty] = useState("2");
  const [resTime, setResTime] = useState("19:30");
  const [resPhone, setResPhone] = useState("");
  const [resType, setResType] = useState<"reservation" | "waitlist">("reservation");
  const [resNote, setResNote] = useState("");

  useEffect(() => {
    const local = loadPosState();
    setState(local);
    let cancelled = false;
    fetch("/api/pos/state", { credentials: "include" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          setSyncMode("local");
          return;
        }
        if (!res.ok) throw new Error("sync failed");
        const data = (await res.json()) as { state: Partial<PosState> | null };
        if (data.state && Array.isArray(data.state.dishes) && Array.isArray(data.state.tickets)) {
          const remote: PosState = {
            dishes: data.state.dishes,
            tickets: data.state.tickets,
            reservations: Array.isArray(data.state.reservations) ? data.state.reservations : [],
            happyHourPercent:
              typeof data.state.happyHourPercent === "number" ? data.state.happyHourPercent : 20,
            nextTicketSeq:
              typeof data.state.nextTicketSeq === "number" ? data.state.nextTicketSeq : 103,
          };
          setState(remote);
          savePosState(remote);
        }
        setSyncMode("synced");
      })
      .catch(() => {
        if (!cancelled) setSyncMode("error");
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    savePosState(state);
    if (syncMode !== "synced" && syncMode !== "saving") return;
    const timer = setTimeout(() => {
      setSyncMode("saving");
      fetch("/api/pos/state", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      })
        .then((res) => setSyncMode(res.ok ? "synced" : "error"))
        .catch(() => setSyncMode("error"));
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );
  const discount = happyHour
    ? Math.round((subtotal * state.happyHourPercent) / 100)
    : 0;
  const total = Math.max(0, subtotal - discount);
  const tendered =
    paymentMethod === "Cash" ? Number(cashInput) || 0 : total;
  const change = paymentMethod === "Cash" ? Math.max(0, tendered - total) : 0;

  const filteredDishes = useMemo(
    () =>
      category === "All"
        ? state.dishes
        : state.dishes.filter((d) => d.category === category),
    [state.dishes, category]
  );

  const openTickets = useMemo(
    () => state.tickets.filter((t) => t.status !== "served"),
    [state.tickets]
  );
  const soldOutCount = useMemo(
    () => state.dishes.filter((d) => d.soldOut).length,
    [state.dishes]
  );
  const activeReservations = useMemo(
    () =>
      state.reservations.filter(
        (r) => r.type === "reservation" && r.status !== "cancelled"
      ),
    [state.reservations]
  );
  const waitlistEntries = useMemo(
    () =>
      state.reservations.filter(
        (r) => r.type === "waitlist" && r.status !== "cancelled"
      ),
    [state.reservations]
  );

  function addToCart(dish: PosDish) {
    if (dish.soldOut) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.dishId === dish.id);
      if (existing) {
        return prev.map((i) =>
          i.dishId === dish.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        { dishId: dish.id, name: dish.name, price: dish.price, qty: 1 },
      ];
    });
  }

  function updateQty(dishId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.dishId === dishId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }

  function completeOrder() {
    if (cart.length === 0) return;
    if (paymentMethod === "Cash" && tendered < total) {
      setToast("Cash received is less than the order total.");
      return;
    }
    const number = `#${state.nextTicketSeq}`;
    const newTicket: PosTicket = {
      id: `t-${Date.now()}`,
      number,
      tableLabel,
      items: cart,
      subtotal,
      happyHourApplied: happyHour,
      discount,
      total,
      paymentMethod,
      amountTendered: paymentMethod === "Cash" ? tendered : total,
      change: paymentMethod === "Cash" ? tendered - total : 0,
      status: "open",
      note: orderNote.trim(),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      tickets: [newTicket, ...prev.tickets],
      nextTicketSeq: prev.nextTicketSeq + 1,
    }));
    setCart([]);
    setOrderNote("");
    setCashInput("");
    setToast(`Ticket ${number} paid & sent to kitchen`);
  }

  function advanceTicket(id: string, next: PosTicket["status"]) {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === id ? { ...t, status: next } : t
      ),
    }));
  }

  function addReservation(e: FormEvent) {
    e.preventDefault();
    if (!resName.trim()) return;
    const entry: PosReservation = {
      id: `r-${Date.now()}`,
      guestName: resName.trim(),
      partySize: Math.max(1, Number(resParty) || 2),
      time: resType === "waitlist" ? "Now" : resTime,
      phone: resPhone.trim(),
      type: resType,
      status: resType === "waitlist" ? "waiting" : "booked",
      note: resNote.trim(),
    };
    setState((prev) => ({
      ...prev,
      reservations: [entry, ...prev.reservations],
    }));
    setResName("");
    setResParty("2");
    setResPhone("");
    setResNote("");
    setToast(
      entry.type === "waitlist"
        ? `${entry.guestName} added to waitlist`
        : `Reservation saved for ${entry.guestName}`
    );
  }

  function updateReservationStatus(id: string, status: PosReservation["status"]) {
    setState((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) =>
        r.id === id ? { ...r, status } : r
      ),
    }));
  }

  function toggleSoldOut(id: string) {
    setState((prev) => ({
      ...prev,
      dishes: prev.dishes.map((d) =>
        d.id === id ? { ...d, soldOut: !d.soldOut } : d
      ),
    }));
    setCart((prev) => prev.filter((item) => item.dishId !== id));
  }

  function updateStockNote(id: string, stockNote: string) {
    setState((prev) => ({
      ...prev,
      dishes: prev.dishes.map((d) => (d.id === id ? { ...d, stockNote } : d)),
    }));
  }

  // End-of-day report calculations
  const report = useMemo(() => {
    const gross = state.tickets.reduce((s, t) => s + t.subtotal, 0);
    const discounts = state.tickets.reduce((s, t) => s + t.discount, 0);
    const net = state.tickets.reduce((s, t) => s + t.total, 0);
    const count = state.tickets.length;
    const byMethod: Record<PayMethod, { count: number; total: number }> = {
      Cash: { count: 0, total: 0 },
      Card: { count: 0, total: 0 },
      QRIS: { count: 0, total: 0 },
    };
    const itemMap = new Map<string, { name: string; qty: number; rev: number }>();

    for (const t of state.tickets) {
      byMethod[t.paymentMethod].count += 1;
      byMethod[t.paymentMethod].total += t.total;
      for (const item of t.items) {
        const cur = itemMap.get(item.dishId) ?? {
          name: item.name,
          qty: 0,
          rev: 0,
        };
        cur.qty += item.qty;
        cur.rev += item.price * item.qty;
        itemMap.set(item.dishId, cur);
      }
    }

    const topItems = Array.from(itemMap.values()).sort((a, b) => b.qty - a.qty);
    return {
      gross,
      discounts,
      net,
      count,
      avg: count > 0 ? Math.round(net / count) : 0,
      byMethod,
      topItems,
    };
  }, [state.tickets]);

  return (
    <div className="min-h-screen bg-[#F5F1EA] text-[#26211C]">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-20 bg-[#FAF7F2]/95 shadow-[0_2px_12px_rgba(38,33,28,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-3">
            <h1
              className="text-2xl font-medium tracking-tight text-[#26211C]"
              style={{ fontFamily: "var(--font-display), Georgia, serif" }}
            >
              mySDK Table
            </h1>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "register", label: "Register" },
                { id: "kitchen", label: `Kitchen (${openTickets.length})` },
                {
                  id: "reservations",
                  label: `Book (${activeReservations.length + waitlistEntries.length})`,
                },
                {
                  id: "inventory",
                  label:
                    soldOutCount > 0
                      ? `Inventory (${soldOutCount} out)`
                      : "Inventory",
                },
                { id: "report", label: "End-of-Day" },
              ] as { id: Tab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`min-h-[42px] rounded-full px-4 py-2 text-sm font-medium transition ${
                  tab === t.id
                    ? "bg-[#2C251E] text-[#FAF7F2]"
                    : "text-[#5C5247] hover:bg-[#EAE3D8]"
                }`}
              >
                {t.label}
              </button>
            ))}
            <Link
              href="/"
              className="ml-1 min-h-[42px] rounded-full bg-[#FFFDF9] px-3.5 py-2 text-xs font-medium text-[#6B6054] shadow-[0_1px_4px_rgba(38,33,28,0.07)] transition hover:bg-[#EAE3D8] flex items-center"
            >
              Catalog
            </Link>
          </nav>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="no-print fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#2C251E] px-5 py-3 text-sm font-medium text-[#FAF7F2] shadow-lg">
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* REGISTER */}
        {tab === "register" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCategory(c)}
                      className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-medium transition ${
                        category === c
                          ? "bg-[#8A5A3C] text-[#FFFDF9] shadow-[0_2px_8px_rgba(138,90,60,0.2)]"
                          : "bg-[#FFFDF9] text-[#5C5247] shadow-[0_1px_4px_rgba(38,33,28,0.06)] hover:bg-[#EFE9DF]"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-[#7A6F63]">
                  Tap a dish photo to add it to the ticket
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredDishes.map((dish) => {
                  const inCartQty =
                    cart.find((i) => i.dishId === dish.id)?.qty ?? 0;
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      disabled={dish.soldOut}
                      onClick={() => addToCart(dish)}
                      className={`group flex h-full flex-col overflow-hidden rounded-2xl bg-[#FFFDF9] text-left transition active:scale-[0.985] ${
                        dish.soldOut
                          ? "cursor-not-allowed opacity-60 shadow-[0_1px_4px_rgba(38,33,28,0.04)]"
                          : inCartQty > 0
                          ? "ring-2 ring-[#8A5A3C]/25 shadow-[0_6px_18px_rgba(38,33,28,0.1)]"
                          : "shadow-[0_2px_10px_rgba(38,33,28,0.06)] hover:shadow-[0_6px_18px_rgba(38,33,28,0.09)]"
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE3D8]">
                        <img
                          src={dish.photo}
                          alt={dish.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                        {inCartQty > 0 && !dish.soldOut && (
                          <span className="absolute right-3 top-3 flex h-8 min-w-8 items-center justify-center rounded-full bg-[#2C251E] px-2.5 text-sm font-semibold text-[#FAF7F2] shadow">
                            {inCartQty}
                          </span>
                        )}
                        {dish.soldOut && (
                          <div className="absolute inset-0 flex items-center justify-center bg-[#26211C]/45">
                            <span className="rounded-full bg-[#FAF7F2] px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[#7A3B2E]">
                              Sold Out
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="text-lg font-medium leading-snug text-[#26211C]"
                            style={{
                              fontFamily: "var(--font-display), Georgia, serif",
                            }}
                          >
                            {dish.name}
                          </h3>
                          <span className="shrink-0 text-sm font-semibold text-[#8A5A3C]">
                            {formatIdr(dish.price)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#7A6F63]">
                          {dish.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Ticket Sidebar */}
            <aside className="flex h-fit flex-col rounded-2xl bg-[#FFFDF9] p-5 shadow-[0_3px_14px_rgba(38,33,28,0.07)] lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-3 shadow-[0_1px_0_rgba(38,33,28,0.04)] pb-4">
                <div>
                  <h2
                    className="text-xl font-medium"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    Order #{state.nextTicketSeq}
                  </h2>
                  <p className="text-xs text-[#7A6F63]">
                    Saved locally in browser
                  </p>
                </div>
                <select
                  aria-label="Table"
                  value={tableLabel}
                  onChange={(e) => setTableLabel(e.target.value)}
                  className="min-h-[42px] rounded-xl bg-[#FAF7F2] px-3 text-sm font-medium shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/25"
                >
                  {TABLES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>

              {/* Cart Items */}
              <div className="my-4 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                {cart.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#8F8478]">
                    No items yet. Tap any dish photo to begin.
                  </p>
                ) : (
                  cart.map((item) => (
                    <div
                      key={item.dishId}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#26211C]">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#7A6F63]">
                          {formatIdr(item.price * item.qty)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          onClick={() => updateQty(item.dishId, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className="h-9 w-9 rounded-lg bg-[#FFFDF9] text-base font-medium shadow-[0_1px_3px_rgba(38,33,28,0.08)] hover:bg-[#EFE9DF]"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">
                          {item.qty}
                        </span>
                        <button
                          onClick={() => updateQty(item.dishId, 1)}
                          aria-label={`Add one ${item.name}`}
                          className="h-9 w-9 rounded-lg bg-[#FFFDF9] text-base font-medium shadow-[0_1px_3px_rgba(38,33,28,0.08)] hover:bg-[#EFE9DF]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Happy hour & Note */}
              <div className="space-y-3  pt-4">
                <button
                  type="button"
                  onClick={() => setHappyHour((h) => !h)}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                    happyHour
                      ? "bg-[#EEF3EC] text-[#354930] shadow-[0_1px_5px_rgba(53,73,48,0.12)]"
                      : "bg-[#FAF7F2] text-[#5C5247] shadow-[0_1px_3px_rgba(38,33,28,0.05)] hover:bg-[#EFE9DF]"
                  }`}
                >
                  <span>Happy Hour Discount ({state.happyHourPercent}% off)</span>
                  <span className="text-xs uppercase tracking-wider">
                    {happyHour ? "Applied" : "Off"}
                  </span>
                </button>

                <input
                  type="text"
                  placeholder="Kitchen note (optional)"
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl bg-[#FAF7F2] px-3.5 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/25"
                />
              </div>

              {/* Totals */}
              <div className="mt-4 space-y-1.5  pt-4 text-sm">
                <div className="flex justify-between text-[#7A6F63]">
                  <span>Subtotal</span>
                  <span>{formatIdr(subtotal)}</span>
                </div>
                {happyHour && (
                  <div className="flex justify-between text-[#354930]">
                    <span>Happy Hour ({state.happyHourPercent}%)</span>
                    <span>−{formatIdr(discount)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="font-medium text-[#26211C]">Total</span>
                  <span
                    className="text-2xl font-medium text-[#26211C]"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    {formatIdr(total)}
                  </span>
                </div>
              </div>

              {/* Payment */}
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(["Cash", "Card", "QRIS"] as PayMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`min-h-[44px] rounded-xl text-sm font-medium transition ${
                        paymentMethod === m
                          ? "bg-[#2C251E] text-[#FAF7F2] shadow-[0_2px_6px_rgba(38,33,28,0.16)]"
                          : "bg-[#FAF7F2] text-[#5C5247] shadow-[0_1px_3px_rgba(38,33,28,0.05)] hover:bg-[#EFE9DF]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {paymentMethod === "Cash" && total > 0 && (
                  <div className="space-y-2 rounded-xl bg-[#FAF7F2] p-3">
                    <div className="flex gap-1.5">
                      {[total, 50000, 100000, 200000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setCashInput(String(amt))}
                          className="min-h-[36px] flex-1 rounded-lg bg-[#FFFDF9] px-1 text-xs font-medium shadow-[0_1px_3px_rgba(38,33,28,0.06)] hover:bg-[#EFE9DF]"
                        >
                          {amt === total ? "Exact" : `${amt / 1000}k`}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={0}
                      placeholder="Cash received (Rp)"
                      value={cashInput}
                      onChange={(e) => setCashInput(e.target.value)}
                      className="min-h-[42px] w-full rounded-lg bg-[#FFFDF9] px-3 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/25"
                    />
                    {tendered >= total && tendered > 0 && (
                      <p className="text-right text-xs font-medium text-[#354930]">
                        Change: {formatIdr(change)}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex gap-2">
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="min-h-[50px] rounded-xl bg-[#FAF7F2] px-4 text-sm font-medium text-[#6B6054] shadow-[0_1px_4px_rgba(38,33,28,0.06)] hover:bg-[#EFE9DF]"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={completeOrder}
                    className="min-h-[50px] flex-1 rounded-xl bg-[#8A5A3C] px-4 text-sm font-semibold text-[#FFFDF9] transition hover:bg-[#754B31] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Take Payment & Send
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* KITCHEN DISPLAY */}
        {tab === "kitchen" && (
          <section>
            <div className="mb-5 flex items-baseline justify-between">
              <h2
                className="text-3xl font-medium"
                style={{ fontFamily: "var(--font-display), Georgia, serif" }}
              >
                Kitchen Display
              </h2>
              <p className="text-sm text-[#7A6F63]">
                {openTickets.length} open ticket{openTickets.length === 1 ? "" : "s"}
              </p>
            </div>

            {openTickets.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] py-16 text-center">
                <p
                  className="text-xl text-[#6B6054]"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  All clear in the kitchen
                </p>
                <p className="mt-1 text-sm text-[#8F8478]">
                  New orders from the Register appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {openTickets.map((ticket) => (
                  <article
                    key={ticket.id}
                    className={`flex flex-col rounded-2xl bg-[#FFFDF9] p-5 shadow-sm ${
                      ticket.status === "ready"
                        ? "shadow-[0_3px_14px_rgba(53,73,48,0.16)]"
                        : ticket.status === "preparing"
                        ? "shadow-[0_3px_14px_rgba(133,94,34,0.16)]"
                        : "shadow-[0_2px_10px_rgba(38,33,28,0.06)]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 shadow-[0_1px_0_rgba(38,33,28,0.04)] pb-3">
                      <div>
                        <h3
                          className="text-2xl font-medium"
                          style={{
                            fontFamily: "var(--font-display), Georgia, serif",
                          }}
                        >
                          {ticket.number} · {ticket.tableLabel}
                        </h3>
                        <p className="text-xs text-[#7A6F63]">
                          {minutesAgo(ticket.createdAt)} · {ticket.paymentMethod}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                          ticket.status === "ready"
                            ? "bg-[#EEF3EC] text-[#354930]"
                            : ticket.status === "preparing"
                            ? "bg-[#FBF3E4] text-[#855E22]"
                            : "bg-[#EFE9DF] text-[#5C5247]"
                        }`}
                      >
                        {ticket.status}
                      </span>
                    </div>

                    <ul className="my-4 flex-1 space-y-2">
                      {ticket.items.map((i) => (
                        <li
                          key={i.dishId}
                          className="flex items-center gap-3 text-base"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F3EDE3] text-sm font-semibold">
                            {i.qty}
                          </span>
                          <span>{i.name}</span>
                        </li>
                      ))}
                    </ul>

                    {ticket.note && (
                      <p className="mb-4 rounded-xl bg-[#FBF3E4] px-3 py-2 text-sm text-[#7A541C]">
                        Note: {ticket.note}
                      </p>
                    )}

                    <div className="flex gap-2">
                      {ticket.status === "open" && (
                        <button
                          onClick={() => advanceTicket(ticket.id, "preparing")}
                          className="min-h-[48px] flex-1 rounded-xl bg-[#8A5A3C] text-sm font-semibold text-[#FFFDF9] hover:bg-[#754B31]"
                        >
                          Start Preparing
                        </button>
                      )}
                      {ticket.status === "preparing" && (
                        <button
                          onClick={() => advanceTicket(ticket.id, "ready")}
                          className="min-h-[48px] flex-1 rounded-xl bg-[#536B4D] text-sm font-semibold text-[#FFFDF9] hover:bg-[#43583E]"
                        >
                          Mark Ready
                        </button>
                      )}
                      {ticket.status === "ready" && (
                        <button
                          onClick={() => advanceTicket(ticket.id, "served")}
                          className="min-h-[48px] flex-1 rounded-xl bg-[#2C251E] text-sm font-semibold text-[#FAF7F2] hover:bg-[#1F1A15]"
                        >
                          Served / Clear
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* RESERVATIONS & WAITLIST */}
        {tab === "reservations" && (
          <section className="space-y-6">
            <div>
              <h2
                className="text-3xl font-medium"
                style={{ fontFamily: "var(--font-display), Georgia, serif" }}
              >
                Reservations & Waitlist
              </h2>
              <p className="text-sm text-[#7A6F63]">
                Track booked tables and walk-in guests waiting for a seat.
              </p>
            </div>

            <form
              onSubmit={addReservation}
              className="grid grid-cols-1 gap-3 rounded-2xl shadow-[0_2px_10px_rgba(38,33,28,0.06)] bg-[#FFFDF9] p-5 sm:grid-cols-6"
            >
              <input
                required
                placeholder="Guest name"
                value={resName}
                onChange={(e) => setResName(e.target.value)}
                className="min-h-[46px] rounded-xl bg-[#FAF7F2] shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] px-3.5 text-sm sm:col-span-2"
              />
              <input
                type="number"
                min={1}
                max={20}
                aria-label="Party size"
                value={resParty}
                onChange={(e) => setResParty(e.target.value)}
                className="min-h-[46px] rounded-xl bg-[#FAF7F2] shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] px-3.5 text-sm"
              />
              <select
                aria-label="Entry type"
                value={resType}
                onChange={(e) =>
                  setResType(e.target.value as "reservation" | "waitlist")
                }
                className="min-h-[46px] rounded-xl bg-[#FAF7F2] shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] px-3 text-sm"
              >
                <option value="reservation">Reservation</option>
                <option value="waitlist">Waitlist</option>
              </select>
              {resType === "reservation" ? (
                <input
                  type="time"
                  aria-label="Time"
                  value={resTime}
                  onChange={(e) => setResTime(e.target.value)}
                  className="min-h-[46px] rounded-xl bg-[#FAF7F2] shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] px-3.5 text-sm"
                />
              ) : (
                <input
                  placeholder="Phone (optional)"
                  value={resPhone}
                  onChange={(e) => setResPhone(e.target.value)}
                  className="min-h-[46px] rounded-xl bg-[#FAF7F2] shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] px-3.5 text-sm"
                />
              )}
              <button
                type="submit"
                className="min-h-[46px] rounded-xl bg-[#8A5A3C] px-4 text-sm font-semibold text-[#FFFDF9] hover:bg-[#754B31]"
              >
                Add Guest
              </button>
              <input
                placeholder="Note (e.g. window seat, quoted 15m)"
                value={resNote}
                onChange={(e) => setResNote(e.target.value)}
                className="min-h-[44px] rounded-xl bg-[#FAF7F2] shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] px-3.5 text-sm sm:col-span-6"
              />
            </form>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h3
                  className="text-xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  Reservations Book ({activeReservations.length})
                </h3>
                {activeReservations.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-4"
                  >
                    <div>
                      <p className="text-base font-medium">
                        {r.guestName}{" "}
                        <span className="text-sm font-normal text-[#7A6F63]">
                          · Party of {r.partySize}
                        </span>
                      </p>
                      <p className="text-xs text-[#7A6F63]">
                        {r.time}
                        {r.phone ? ` · ${r.phone}` : ""}
                        {r.note ? ` · ${r.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.status === "seated" ? (
                        <span className="rounded-full bg-[#EEF3EC] px-3 py-1.5 text-xs font-semibold text-[#354930]">
                          Seated
                        </span>
                      ) : (
                        <>
                          <button
                            onClick={() => updateReservationStatus(r.id, "seated")}
                            className="min-h-[40px] rounded-xl bg-[#536B4D] px-3.5 text-xs font-semibold text-[#FFFDF9] hover:bg-[#43583E]"
                          >
                            Seat
                          </button>
                          <button
                            onClick={() =>
                              updateReservationStatus(r.id, "cancelled")
                            }
                            className="min-h-[40px] rounded-xl bg-[#FAF7F2] px-3 text-xs font-medium text-[#6B6054] shadow-[0_1px_3px_rgba(38,33,28,0.06)] hover:bg-[#EFE9DF]"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3
                  className="text-xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  Waitlist ({waitlistEntries.length})
                </h3>
                {waitlistEntries.length === 0 ? (
                  <p className="rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-6 text-sm text-[#8F8478]">
                    Waitlist is currently empty.
                  </p>
                ) : (
                  waitlistEntries.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-4"
                    >
                      <div>
                        <p className="text-base font-medium">
                          {r.guestName}{" "}
                          <span className="text-sm font-normal text-[#7A6F63]">
                            · Party of {r.partySize}
                          </span>
                        </p>
                        <p className="text-xs text-[#7A6F63]">
                          Waiting
                          {r.phone ? ` · ${r.phone}` : ""}
                          {r.note ? ` · ${r.note}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {r.status === "seated" ? (
                          <span className="rounded-full bg-[#EEF3EC] px-3 py-1.5 text-xs font-semibold text-[#354930]">
                            Seated
                          </span>
                        ) : (
                          <>
                            <button
                              onClick={() =>
                                updateReservationStatus(r.id, "seated")
                              }
                              className="min-h-[40px] rounded-xl bg-[#8A5A3C] px-3.5 text-xs font-semibold text-[#FFFDF9] hover:bg-[#754B31]"
                            >
                              Seat Now
                            </button>
                            <button
                              onClick={() =>
                                updateReservationStatus(r.id, "cancelled")
                              }
                              className="min-h-[40px] rounded-xl bg-[#FAF7F2] px-3 text-xs font-medium text-[#6B6054] shadow-[0_1px_3px_rgba(38,33,28,0.06)] hover:bg-[#EFE9DF]"
                            >
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* INVENTORY */}
        {tab === "inventory" && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2
                  className="text-3xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  Inventory & 86 List
                </h2>
                <p className="text-sm text-[#7A6F63]">
                  Tap a dish toggle to mark it sold out immediately across the register.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm text-[#5C5247]">
                Happy Hour %
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={state.happyHourPercent}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      happyHourPercent: Math.max(
                        0,
                        Math.min(80, Number(e.target.value) || 0)
                      ),
                    }))
                  }
                  className="w-20 rounded-xl bg-[#FFFDF9] shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] px-3 py-2 text-center text-sm font-medium"
                />
              </label>
            </div>

            <div className="space-y-3">
              {state.dishes.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-4"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={d.photo}
                      alt={d.name}
                      className={`h-16 w-20 rounded-xl object-cover ${
                        d.soldOut ? "grayscale opacity-60" : ""
                      }`}
                    />
                    <div>
                      <h3
                        className="text-lg font-medium"
                        style={{
                          fontFamily: "var(--font-display), Georgia, serif",
                        }}
                      >
                        {d.name}
                      </h3>
                      <p className="text-xs text-[#7A6F63]">
                        {d.category} · {formatIdr(d.price)}
                      </p>
                      <input
                        type="text"
                        aria-label={`Stock note for ${d.name}`}
                        value={d.stockNote}
                        onChange={(e) => updateStockNote(d.id, e.target.value)}
                        className="mt-1.5 rounded-lg bg-[#FAF7F2] shadow-[inset_0_1px_2px_rgba(38,33,28,0.05)] px-2.5 py-1 text-xs text-[#5C5247]"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => toggleSoldOut(d.id)}
                    className={`min-h-[46px] min-w-[140px] rounded-full px-5 text-sm font-semibold transition ${
                      d.soldOut
                        ? "bg-[#7A3B2E] text-[#FAF7F2] hover:bg-[#663025]"
                        : "bg-[#EEF3EC] text-[#354930] hover:bg-[#DFE8DC]"
                    }`}
                  >
                    {d.soldOut ? "Sold Out" : "Available"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* END OF DAY REPORT */}
        {tab === "report" && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  className="text-3xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  End-of-Day Report
                </h2>
                <p className="text-sm text-[#7A6F63]">
                  {new Date().toLocaleDateString("en-GB", {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </div>
              <div className="no-print flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="min-h-[46px] rounded-xl bg-[#2C251E] px-5 text-sm font-semibold text-[#FAF7F2] hover:bg-[#1F1A15]"
                >
                  Print Report
                </button>
                <button
                  onClick={() => {
                    if (
                      window.confirm("Reset all POS demo data saved in this browser?")
                    ) {
                      setState(INITIAL_POS_STATE);
                      setCart([]);
                      setToast("Demo data restored");
                    }
                  }}
                  className="min-h-[46px] rounded-xl bg-[#FAF7F2] px-4 text-sm font-medium text-[#6B6054] shadow-[0_1px_4px_rgba(38,33,28,0.06)] hover:bg-[#EFE9DF]"
                >
                  Reset Data
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "Gross Sales", value: formatIdr(report.gross) },
                { label: "Happy Hour Discounts", value: `−${formatIdr(report.discounts)}` },
                { label: "Net Revenue", value: formatIdr(report.net) },
                {
                  label: "Orders / Avg Ticket",
                  value: `${report.count} · ${formatIdr(report.avg)}`,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-5"
                >
                  <p className="text-xs uppercase tracking-wider text-[#7A6F63]">
                    {kpi.label}
                  </p>
                  <p
                    className="mt-2 text-2xl font-medium text-[#26211C]"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-5">
                <h3
                  className="text-xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  By Payment Method
                </h3>
                <div className="mt-4 divide-y divide-[#ECE5DA] text-sm">
                  {(["Cash", "Card", "QRIS"] as PayMethod[]).map((m) => (
                    <div key={m} className="flex items-center justify-between py-3">
                      <span className="font-medium">{m}</span>
                      <span className="text-[#7A6F63]">
                        {report.byMethod[m].count} {report.byMethod[m].count === 1 ? "order" : "orders"} ·{" "}
                        <strong className="text-[#26211C]">
                          {formatIdr(report.byMethod[m].total)}
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-5">
                <h3
                  className="text-xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  Top Dishes
                </h3>
                <div className="mt-4 divide-y divide-[#ECE5DA] text-sm">
                  {report.topItems.length === 0 ? (
                    <p className="py-3 text-[#8F8478]">No items sold yet.</p>
                  ) : (
                    report.topItems.map((it) => (
                      <div
                        key={it.name}
                        className="flex items-center justify-between py-3"
                      >
                        <span className="font-medium">{it.name}</span>
                        <span className="text-[#7A6F63]">
                          {it.qty} sold ·{" "}
                          <strong className="text-[#26211C]">
                            {formatIdr(it.rev)}
                          </strong>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)] p-5">
              <h3
                className="text-xl font-medium"
                style={{ fontFamily: "var(--font-display), Georgia, serif" }}
              >
                Ticket Ledger
              </h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className=" text-xs uppercase tracking-wider text-[#7A6F63]">
                      <th className="py-2 pr-4">Ticket</th>
                      <th className="py-2 pr-4">Table</th>
                      <th className="py-2 pr-4">Method</th>
                      <th className="py-2 pr-4">Discount</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE5DA]">
                    {state.tickets.map((t) => (
                      <tr key={t.id}>
                        <td className="py-3 pr-4 font-medium">{t.number}</td>
                        <td className="py-3 pr-4">{t.tableLabel}</td>
                        <td className="py-3 pr-4">{t.paymentMethod}</td>
                        <td className="py-3 pr-4 text-[#354930]">
                          {t.discount > 0 ? `−${formatIdr(t.discount)}` : "—"}
                        </td>
                        <td className="py-3 pr-4 capitalize">{t.status}</td>
                        <td className="py-3 text-right font-semibold">
                          {formatIdr(t.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
