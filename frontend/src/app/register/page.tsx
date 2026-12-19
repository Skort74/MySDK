"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { api } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F1EA] text-[#26211C]">
      <Navbar />
      <main className="mx-auto max-w-sm px-4 py-14">
        <h1
          className="text-3xl font-medium"
          style={{ fontFamily: "var(--font-display), Georgia, serif" }}
        >
          Daftar Akun
        </h1>
        <form
          onSubmit={onSubmit}
          className="mt-6 space-y-4 rounded-2xl bg-[#FFFDF9] p-6 shadow-[0_4px_18px_rgba(38,33,28,0.07)]"
        >
          {error && (
            <p className="rounded-xl bg-[#F9ECE9] p-3 text-sm text-[#7A3B2E]">
              {error}
            </p>
          )}
          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-[#5C5247]">
              Nama
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl bg-[#FAF7F2] px-3.5 py-2 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/30"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-[#5C5247]">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl bg-[#FAF7F2] px-3.5 py-2 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/30"
            />
          </div>
          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-[#5C5247]">
              Password (min. 8 karakter)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl bg-[#FAF7F2] px-3.5 py-2 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/30"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[46px] w-full rounded-xl bg-[#8A5A3C] py-2 text-sm font-semibold text-[#FFFDF9] shadow-[0_2px_8px_rgba(138,90,60,0.22)] transition hover:bg-[#754B31] disabled:opacity-50"
          >
            {submitting ? "Memproses..." : "Daftar"}
          </button>
          <p className="text-center text-sm text-[#7A6F63]">
            Sudah punya akun?{" "}
            <Link href="/login" className="font-medium text-[#26211C] underline">
              Masuk
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
