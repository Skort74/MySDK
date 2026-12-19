"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Navbar } from "@/components/Navbar";
import { api, type User, type Warung } from "@/lib/api";

const CARD = "bg-[#FBF9EF] text-[#2A1E19] shadow-[0_6px_22px_rgba(20,14,10,0.16)]";
const INPUT =
  "min-h-[44px] bg-[#ECEAE0] px-4 py-2 text-sm text-[#2A1E19] shadow-[inset_0_1px_3px_rgba(36,26,21,0.08)] outline-none focus:ring-2 focus:ring-[#3D4122]/30";

const ROLE_STYLE: Record<User["role"], string> = {
  admin: "bg-[#593323] text-[#FBF9EF]",
  penjual: "bg-[#3D4122] text-[#FBF9EF]",
  customer: "bg-[#ECEAE0] text-[#5C4E44]",
};

export default function AdminPage() {
  const [warungs, setWarungs] = useState<Warung[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [wName, setWName] = useState("");
  const [wOwnerId, setWOwnerId] = useState("");
  const [wDesc, setWDesc] = useState("");

  async function loadAll() {
    setError(null);
    try {
      const [w, u] = await Promise.all([
        api<Warung[]>("/api/admin/warungs"),
        api<User[]>("/api/admin/users"),
      ]);
      setWarungs(w);
      setUsers(u);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function createWarung(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/admin/warungs", {
        method: "POST",
        body: JSON.stringify({
          name: wName,
          owner_id: wOwnerId,
          description: wDesc.trim() || null,
        }),
      });
      setWName("");
      setWOwnerId("");
      setWDesc("");
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggleWarung(w: Warung) {
    try {
      await api(`/api/admin/warungs/${w.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !w.is_active }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function toggleUser(u: User) {
    try {
      await api(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      await loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const sellers = users.filter((u) => u.role === "penjual");
  const activeWarungs = warungs.filter((w) => w.is_active).length;
  const activeUsers = users.filter((u) => u.is_active).length;

  return (
    <div className="min-h-screen w-full bg-[#3B2F28] text-[#FBF9EF]">
      <div className="w-full bg-[#ECEAE0] text-[#2A1E19]">
        <Navbar variant="stone" />
        <div className="w-full px-[clamp(20px,3.2vw,56px)] pt-6 pb-10">
          <p
            className="text-3xl text-[#593323]"
            style={{ fontFamily: "var(--font-script), cursive" }}
          >
            administrasi
          </p>
          <h1
            className="mt-1 text-[clamp(32px,4.5vw,56px)] font-medium leading-tight text-[#3D4122]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Panel <em className="italic">Admin</em>
          </h1>
          <p className="mt-1 text-sm text-[#5C4E44]">
            Kelola warung terdaftar dan status akun pengguna kawasan SDK.
          </p>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { label: "Warung Aktif", value: `${activeWarungs} / ${warungs.length}` },
              { label: "Pengguna Aktif", value: `${activeUsers} / ${users.length}` },
              { label: "Akun Penjual", value: String(sellers.length) },
            ].map((kpi) => (
              <div key={kpi.label} className={`${CARD} p-6`}>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6B5D51]">
                  {kpi.label}
                </p>
                <p
                  className="mt-2 text-3xl font-medium text-[#2A1E19]"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <main className="w-full space-y-12 px-[clamp(20px,3.2vw,56px)] py-12">
        {error && (
          <p className="bg-[#593323] p-4 text-sm text-[#FBF9EF]">{error}</p>
        )}

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Kelola <em className="italic">Warung</em>
          </h2>
          <form
            onSubmit={createWarung}
            className={`${CARD} mt-4 grid grid-cols-1 gap-3 p-5 sm:grid-cols-4`}
          >
            <input
              required
              placeholder="Nama warung"
              value={wName}
              onChange={(e) => setWName(e.target.value)}
              className={INPUT}
            />
            <select
              required
              value={wOwnerId}
              onChange={(e) => setWOwnerId(e.target.value)}
              className={INPUT}
            >
              <option value="">Pilih akun penjual</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.email})
                </option>
              ))}
            </select>
            <input
              placeholder="Deskripsi"
              value={wDesc}
              onChange={(e) => setWDesc(e.target.value)}
              className={INPUT}
            />
            <button
              type="submit"
              className="min-h-[44px] bg-[#231C19] px-5 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] transition hover:bg-[#593323]"
            >
              Tambah Warung
            </button>
          </form>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {warungs.map((w) => (
              <div
                key={w.id}
                className={`${CARD} flex items-center justify-between gap-4 p-5`}
              >
                <div>
                  <p
                    className="text-xl font-medium"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    {w.name}
                  </p>
                  {w.description && (
                    <p className="mt-0.5 text-xs text-[#5C4E44]">{w.description}</p>
                  )}
                </div>
                <button
                  onClick={() => toggleWarung(w)}
                  className={`min-h-[40px] px-4 text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                    w.is_active
                      ? "bg-[#3D4122] text-[#FBF9EF] hover:opacity-90"
                      : "bg-[#ECEAE0] text-[#5C4E44] hover:bg-[#D4C8BA]"
                  }`}
                >
                  {w.is_active ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2
            className="text-2xl font-medium text-[#FBF9EF]"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Kelola <em className="italic">Pengguna</em>
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {users.map((u) => (
              <div
                key={u.id}
                className={`${CARD} flex items-center justify-between gap-4 p-5`}
              >
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {u.name}
                    <span
                      className={`px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] ${ROLE_STYLE[u.role]}`}
                    >
                      {u.role}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#5C4E44]">{u.email}</p>
                </div>
                <button
                  onClick={() => toggleUser(u)}
                  className={`min-h-[40px] px-4 text-[11px] font-bold uppercase tracking-[0.12em] transition ${
                    u.is_active
                      ? "bg-[#3D4122] text-[#FBF9EF] hover:opacity-90"
                      : "bg-[#ECEAE0] text-[#5C4E44] hover:bg-[#D4C8BA]"
                  }`}
                >
                  {u.is_active ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
