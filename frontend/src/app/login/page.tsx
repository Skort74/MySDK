"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { api, type User } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await api<Pick<User, "id" | "name" | "email" | "role">>(
        "/api/auth/login",
        { method: "POST", body: JSON.stringify({ email, password }) }
      );
      if (user.role === "admin") router.push("/admin");
      else if (user.role === "penjual") router.push("/seller");
      else router.push("/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#3B2F28] text-[#FBF9EF]">
      <Navbar variant="stone" />
      <main className="flex min-h-[calc(100vh-72px)] w-full items-center justify-center px-[clamp(20px,3.2vw,56px)] py-12">
        <div className="grid w-full max-w-4xl grid-cols-1 bg-[#FBF9EF] text-[#2A1E19] shadow-[0_14px_40px_rgba(20,14,10,0.32)] md:grid-cols-2">
          <div className="hidden overflow-hidden bg-[#A5977B] md:block">
            <img
              src="/pos/kopi-susu.jpg"
              alt="mySDK"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="p-[clamp(28px,4vw,48px)]">
            <p
              className="text-3xl text-[#593323]"
              style={{ fontFamily: "var(--font-script), cursive" }}
            >
              selamat datang
            </p>
            <h1
              className="mt-1 text-3xl font-medium"
              style={{ fontFamily: "var(--font-display), Georgia, serif" }}
            >
              Masuk ke <em className="italic">mySDK</em>
            </h1>
            <form onSubmit={onSubmit} className="mt-7 space-y-4">
              {error && (
                <p className="bg-[#593323]/10 p-3 text-sm text-[#593323]">
                  {error}
                </p>
              )}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#5C4E44]"
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full bg-[#ECEAE0] px-4 py-2 text-sm text-[#2A1E19] shadow-[inset_0_1px_3px_rgba(36,26,21,0.08)] outline-none focus:ring-2 focus:ring-[#3D4122]/30"
                />
              </div>
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#5C4E44]"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full bg-[#ECEAE0] px-4 py-2 text-sm text-[#2A1E19] shadow-[inset_0_1px_3px_rgba(36,26,21,0.08)] outline-none focus:ring-2 focus:ring-[#3D4122]/30"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full bg-[#231C19] py-3 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] shadow-[0_4px_14px_rgba(35,28,25,0.2)] transition hover:bg-[#3B2F28] disabled:opacity-50"
              >
                {submitting ? "Memproses..." : "Masuk"}
              </button>
              <p className="pt-1 text-center text-sm text-[#5C4E44]">
                Belum punya akun?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-[#593323] underline underline-offset-4"
                >
                  Daftar
                </Link>
              </p>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
