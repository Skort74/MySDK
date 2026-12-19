"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Navbar } from "@/components/Navbar";
import { api, type User, type Warung } from "@/lib/api";

const CARD = "rounded-2xl bg-[#FFFDF9] shadow-[0_2px_10px_rgba(38,33,28,0.06)]";
const INPUT =
  "min-h-[42px] rounded-xl bg-[#FAF7F2] px-3.5 py-2 text-sm shadow-[inset_0_1px_3px_rgba(38,33,28,0.06)] outline-none focus:ring-2 focus:ring-[#8A5A3C]/30";

const ROLE_STYLE: Record<User["role"], string> = {
  admin: "bg-[#FBF3E4] text-[#855E22]",
  penjual: "bg-[#EEF3EC] text-[#354930]",
  customer: "bg-[#EFE9DF] text-[#5C5247]",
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
    <div className="min-h-screen bg-[#F5F1EA] text-[#26211C]">
      <Navbar />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <h1
            className="text-3xl font-medium tracking-tight"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Panel Admin
          </h1>
          <p className="mt-1 text-sm text-[#7A6F63]">
            Kelola warung terdaftar dan status akun pengguna kawasan SDK.
          </p>
        </div>

        {error && (
          <p className="rounded-2xl bg-[#F9ECE9] p-3.5 text-sm text-[#7A3B2E] shadow-[0_1px_4px_rgba(38,33,28,0.05)]">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: "Warung Aktif", value: `${activeWarungs} / ${warungs.length}` },
            { label: "Pengguna Aktif", value: `${activeUsers} / ${users.length}` },
            { label: "Akun Penjual", value: String(sellers.length) },
          ].map((kpi) => (
            <div key={kpi.label} className={`${CARD} p-5`}>
              <p className="text-xs uppercase tracking-wider text-[#7A6F63]">
                {kpi.label}
              </p>
              <p
                className="mt-2 text-2xl font-medium"
                style={{ fontFamily: "var(--font-display), Georgia, serif" }}
              >
                {kpi.value}
              </p>
            </div>
          ))}
        </div>

        <section>
          <h2
            className="text-xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Kelola Warung
          </h2>
          <form
            onSubmit={createWarung}
            className={`${CARD} mt-3 grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-4`}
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
              className="min-h-[42px] rounded-xl bg-[#8A5A3C] px-4 py-2 text-sm font-semibold text-[#FFFDF9] shadow-[0_2px_8px_rgba(138,90,60,0.22)] transition hover:bg-[#754B31]"
            >
              Tambah Warung
            </button>
          </form>

          <div className="mt-3 space-y-2.5">
            {warungs.map((w) => (
              <div
                key={w.id}
                className={`${CARD} flex items-center justify-between gap-3 p-4`}
              >
                <div>
                  <p
                    className="text-lg font-medium"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    {w.name}
                  </p>
                  {w.description && (
                    <p className="text-xs text-[#7A6F63]">{w.description}</p>
                  )}
                </div>
                <button
                  onClick={() => toggleWarung(w)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-semibold transition ${
                    w.is_active
                      ? "bg-[#EEF3EC] text-[#354930] hover:bg-[#DFE8DC]"
                      : "bg-[#EFE9DF] text-[#7A6F63] hover:bg-[#E3DBD0]"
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
            className="text-xl font-medium"
            style={{ fontFamily: "var(--font-display), Georgia, serif" }}
          >
            Kelola Pengguna
          </h2>
          <div className="mt-3 space-y-2.5">
            {users.map((u) => (
              <div
                key={u.id}
                className={`${CARD} flex items-center justify-between gap-3 p-4`}
              >
                <div>
                  <p className="font-medium">
                    {u.name}{" "}
                    <span
                      className={`ml-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${ROLE_STYLE[u.role]}`}
                    >
                      {u.role}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#7A6F63]">{u.email}</p>
                </div>
                <button
                  onClick={() => toggleUser(u)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-semibold transition ${
                    u.is_active
                      ? "bg-[#EEF3EC] text-[#354930] hover:bg-[#DFE8DC]"
                      : "bg-[#EFE9DF] text-[#7A6F63] hover:bg-[#E3DBD0]"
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
