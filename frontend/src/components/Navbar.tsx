"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, type User } from "@/lib/api";

export function Navbar({ variant = "light" }: { variant?: "light" | "stone" }) {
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

  const bg =
    variant === "stone"
      ? "bg-[#ECEAE0]/95"
      : "bg-[#FBF9EF]/95 shadow-[0_2px_12px_rgba(38,33,28,0.06)]";

  return (
    <header className={`sticky top-0 z-20 w-full backdrop-blur ${bg}`}>
      <div className="flex h-[72px] w-full items-center justify-between px-[clamp(20px,3.2vw,56px)]">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="text-[22px] font-medium tracking-tight text-[#2A1E19]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            mySDK
          </Link>
          <nav className="hidden items-center gap-5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#3D4122] sm:flex">
            <Link href="/" className="hover:underline underline-offset-4">
              Beranda
            </Link>
            <Link href="/#warung" className="hover:underline underline-offset-4">
              Warung
            </Link>
            <Link href="/#menu" className="hover:underline underline-offset-4">
              Menu
            </Link>
            {user?.role === "customer" && (
              <Link href="/orders" className="hover:underline underline-offset-4">
                Pesanan
              </Link>
            )}
            {user?.role === "penjual" && (
              <Link href="/seller" className="hover:underline underline-offset-4">
                Warung Saya
              </Link>
            )}
            {user?.role === "admin" && (
              <Link href="/admin" className="hover:underline underline-offset-4">
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3 text-[12px] font-semibold uppercase tracking-[0.12em]">
          {user ? (
            <>
              <span className="hidden normal-case tracking-normal text-xs font-normal text-[#6B5D51] md:inline">
                {user.name}
              </span>
              <button
                onClick={handleLogout}
                className="bg-[#231C19] px-4 py-2.5 text-[#FBF9EF] transition hover:bg-[#3B2F28]"
              >
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/register"
                className="hidden text-[#3D4122] hover:underline underline-offset-4 sm:inline"
              >
                Daftar
              </Link>
              <Link
                href="/login"
                className="bg-[#231C19] px-5 py-2.5 text-[#FBF9EF] transition hover:bg-[#3B2F28]"
              >
                Masuk
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
