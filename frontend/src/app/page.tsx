"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { api, type Warung } from "@/lib/api";

export default function HomePage() {
  const [warungs, setWarungs] = useState<Warung[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<Warung[]>("/api/warungs")
      .then(setWarungs)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F1EA] text-[#26211C]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1
          className="text-3xl font-medium tracking-tight"
          style={{ fontFamily: "var(--font-display), Georgia, serif" }}
        >
          Warung Kawasan SDK
        </h1>
        <p className="mt-1 text-sm text-[#7A6F63]">
          Pilih warung untuk melihat menu dan pesan makanan secara online.
        </p>

        {loading && (
          <p className="mt-6 text-sm text-[#7A6F63]">Memuat daftar warung...</p>
        )}

        {error && (
          <div className="mt-6 rounded-2xl bg-[#FBF3E4] p-4 text-sm text-[#855E22] shadow-[0_2px_10px_rgba(38,33,28,0.06)]">
            Backend belum terhubung: {error}
          </div>
        )}

        {!loading && !error && warungs.length === 0 && (
          <p className="mt-6 text-sm text-[#7A6F63]">
            Belum ada warung aktif. Tambahkan melalui panel admin.
          </p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {warungs.map((w) => (
            <Link
              key={w.id}
              href={`/warung/${w.id}`}
              className="rounded-2xl bg-[#FFFDF9] p-5 shadow-[0_2px_10px_rgba(38,33,28,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(38,33,28,0.09)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="text-xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  {w.name}
                </h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    w.is_open
                      ? "bg-[#EEF3EC] text-[#354930]"
                      : "bg-[#EFE9DF] text-[#7A6F63]"
                  }`}
                >
                  {w.is_open ? "Buka" : "Tutup"}
                </span>
              </div>
              {w.description && (
                <p className="mt-1.5 line-clamp-2 text-sm text-[#7A6F63]">
                  {w.description}
                </p>
              )}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
