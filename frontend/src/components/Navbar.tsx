"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, type User } from "@/lib/api";

export function Navbar() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    api<User>("/api/auth/me")
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  async function handleLogout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 bg-[#FAF7F2]/95 shadow-[0_2px_12px_rgba(38,33,28,0.06)] backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="text-2xl font-medium tracking-tight text-[#26211C]"
          style={{ fontFamily: "var(--font-display), Georgia, serif" }}
        >
          mySDK
        </Link>
        <nav className="flex items-center gap-2 text-sm font-medium">
          <Link
            href="/pos"
            className="rounded-full px-3 py-1.5 text-[#5C5247] transition hover:bg-[#EFE9DF] hover:text-[#26211C]"
          >
            POS
          </Link>
          {user ? (
            <>
              {user.role === "customer" && (
                <Link
                  href="/orders"
                  className="rounded-full px-3 py-1.5 text-[#5C5247] transition hover:bg-[#EFE9DF] hover:text-[#26211C]"
                >
                  Pesanan
                </Link>
              )}
              {user.role === "penjual" && (
                <Link
                  href="/seller"
                  className="rounded-full px-3 py-1.5 text-[#5C5247] transition hover:bg-[#EFE9DF] hover:text-[#26211C]"
                >
                  Warung Saya
                </Link>
              )}
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="rounded-full px-3 py-1.5 text-[#5C5247] transition hover:bg-[#EFE9DF] hover:text-[#26211C]"
                >
                  Admin
                </Link>
              )}
              <span className="hidden px-1 text-xs text-[#7A6F63] sm:inline">
                {user.name}
              </span>
              <button
                onClick={handleLogout}
                className="rounded-full bg-[#FFFDF9] px-3.5 py-1.5 text-[#5C5247] shadow-[0_1px_4px_rgba(38,33,28,0.08)] transition hover:bg-[#EFE9DF]"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/register"
                className="rounded-full px-3 py-1.5 text-[#5C5247] transition hover:bg-[#EFE9DF] hover:text-[#26211C]"
              >
                Daftar
              </Link>
              <Link
                href="/login"
                className="rounded-full bg-[#2C251E] px-4 py-1.5 text-[#FAF7F2] shadow-[0_2px_6px_rgba(38,33,28,0.14)] transition hover:bg-[#1F1A15]"
              >
                Masuk
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
