"use client";

import { useMemo, useState } from "react";

const TIME_SLOTS = [
  "08:00",
  "10:00",
  "12:00",
  "13:00",
  "15:00",
  "17:00",
  "18:30",
  "19:30",
  "20:30",
];

const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function DateTimePicker({
  date,
  time,
  onDateChange,
  onTimeChange,
}: {
  date: string;
  time: string;
  onDateChange: (val: string) => void;
  onTimeChange: (val: string) => void;
}) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [view, setView] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );

  const monthLabel = view.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const cells = useMemo(() => {
    const year = view.getFullYear();
    const month = view.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const list: (Date | null)[] = Array(firstDay).fill(null);
    for (let i = 1; i <= totalDays; i += 1) {
      list.push(new Date(year, month, i));
    }
    return list;
  }, [view]);

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.2fr_1fr]">
      {/* Calendar */}
      <div className="bg-[#ECEAE0] p-4">
        <div className="flex items-center justify-between pb-3">
          <button
            type="button"
            onClick={() =>
              setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))
            }
            aria-label="Bulan sebelumnya"
            className="h-9 w-9 bg-[#FBF9EF] text-sm font-bold text-[#2A1E19] shadow-sm transition hover:bg-[#D4C8BA]"
          >
            ‹
          </button>
          <span
            className="text-lg font-medium capitalize text-[#2A1E19]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() =>
              setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))
            }
            aria-label="Bulan berikutnya"
            className="h-9 w-9 bg-[#FBF9EF] text-sm font-bold text-[#2A1E19] shadow-sm transition hover:bg-[#D4C8BA]"
          >
            ›
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B5D51]">
          {DAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((cell, idx) => {
            if (!cell) return <div key={`e-${idx}`} />;
            const key = toDateKey(cell);
            const isPast = cell < today;
            const isSelected = key === date;
            return (
              <button
                key={key}
                type="button"
                disabled={isPast}
                onClick={() => onDateChange(key)}
                className={`min-h-[38px] text-sm font-medium transition ${
                  isSelected
                    ? "bg-[#231C19] text-[#FBF9EF] shadow-sm"
                    : isPast
                    ? "cursor-not-allowed text-[#A5977B]/60"
                    : "bg-[#FBF9EF] text-[#2A1E19] hover:bg-[#D4C8BA]"
                }`}
              >
                {cell.getDate()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Time slots */}
      <div className="bg-[#ECEAE0] p-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#5C4E44]">
          Pilih Jam
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {TIME_SLOTS.map((slot) => {
            const active = slot === time;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => onTimeChange(slot)}
                className={`min-h-[42px] text-sm font-semibold transition ${
                  active
                    ? "bg-[#3D4122] text-[#FBF9EF] shadow-sm"
                    : "bg-[#FBF9EF] text-[#2A1E19] hover:bg-[#D4C8BA]"
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>
        {date && time && (
          <p className="mt-4 bg-[#FBF9EF] px-3.5 py-2.5 text-xs text-[#5C4E44]">
            Dipilih:{" "}
            <strong className="text-[#2A1E19]">
              {date} · {time} WIB
            </strong>
          </p>
        )}
      </div>
    </div>
  );
}
