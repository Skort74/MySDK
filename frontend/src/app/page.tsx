"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { api, formatRupiah, type Warung } from "@/lib/api";

const HERO_STRIP = [
  { src: "/pos/nasi-goreng.jpg", alt: "Nasi Goreng Kampung", cls: "hidden sm:block sm:translate-y-6 aspect-[3/4]" },
  { src: "/pos/sate-ayam.jpg", alt: "Sate Ayam Kacang", cls: "-translate-y-2 aspect-[4/5]" },
  { src: "/pos/ayam-geprek.jpg", alt: "Ayam Geprek Sambal", cls: "translate-y-4 aspect-[3/4]" },
  { src: "/pos/mie-goreng.jpg", alt: "Mie Goreng Tek-Tek", cls: "-translate-y-3 aspect-[4/5]" },
  { src: "/pos/es-teh.jpg", alt: "Es Teh Melati", cls: "translate-y-5 aspect-[3/4]" },
  { src: "/pos/kopi-susu.jpg", alt: "Es Kopi Gula Aren", cls: "hidden sm:block sm:-translate-y-1 aspect-[4/5]" },
];

const FEATURED_DISHES = [
  {
    name: "Nasi Goreng Kampung",
    price: 15000,
    photo: "/pos/nasi-goreng.jpg",
    desc: "Nasi goreng hangat dengan telur mata sapi, kerupuk renyah, dan irisan timun segar.",
  },
  {
    name: "Ayam Geprek Sambal",
    price: 18000,
    photo: "/pos/ayam-geprek.jpg",
    desc: "Ayam goreng renyah digeprek sambal bawang pedas, disajikan bersama nasi putih pulen.",
  },
  {
    name: "Mie Goreng Tek-Tek",
    price: 16000,
    photo: "/pos/mie-goreng.jpg",
    desc: "Mie telur tumis bumbu kecap dengan sawi, ayam suwir, bawang goreng, dan telur rebus.",
  },
  {
    name: "Sate Ayam Kacang",
    price: 20000,
    photo: "/pos/sate-ayam.jpg",
    desc: "Tusuk sate ayam panggang arang dengan bumbu kacang kental, bawang merah, dan jeruk nipis.",
  },
  {
    name: "Es Teh Melati",
    price: 5000,
    photo: "/pos/es-teh.jpg",
    desc: "Teh melati seduh segar dengan es batu jernih dan irisan lemon tipis.",
  },
  {
    name: "Es Kopi Gula Aren",
    price: 12000,
    photo: "/pos/kopi-susu.jpg",
    desc: "Paduan espresso, susu dingin lembut, dan gula aren karamel khas kawasan SDK.",
  },
];

export default function HomePage() {
  const [warungs, setWarungs] = useState<Warung[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<Warung[]>("/api/warungs")
      .then(setWarungs)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return warungs;
    return warungs.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        (w.description ?? "").toLowerCase().includes(q)
    );
  }, [warungs, query]);

  const firstWarungHref = warungs[0] ? `/warung/${warungs[0].id}` : "/login";

  return (
    <div className="min-h-screen w-full bg-[#3B2F28] text-[#FBF9EF]">
      {/* Sunlit Stone Hero */}
      <div className="w-full bg-[#ECEAE0] text-[#2A1E19]">
        <Navbar variant="stone" />

        <section className="w-full px-[clamp(20px,3.2vw,56px)] pt-6 pb-[clamp(48px,6vw,96px)]">
          <p className="max-w-[48ch] text-[12px] font-semibold uppercase tracking-[0.14em] text-[#3D4122]">
            Kawasan Kuliner SDK · Buka Setiap Hari 06.00 – 22.00 · Pesan Online,
            Promo Warung &amp; Reservasi Meja
          </p>

          {/* 6-photo staggered strip */}
          <div className="mt-8 grid grid-cols-2 items-center gap-[clamp(10px,1.6vw,22px)] sm:grid-cols-3 lg:grid-cols-6">
            {HERO_STRIP.map((img) => (
              <Link
                key={img.src}
                href={firstWarungHref}
                className={`group overflow-hidden bg-[#A5977B] shadow-[0_8px_24px_rgba(36,26,21,0.12)] transition duration-300 hover:-translate-y-1 ${img.cls}`}
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                />
              </Link>
            ))}
          </div>

          {/* Oversized Olive Display Headline + Sharp CTAs */}
          <div className="mt-14 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <h1
              className="max-w-[16ch] text-[clamp(36px,5.7vw,86px)] font-extrabold leading-[0.95] tracking-[-0.03em] text-[#3D4122]"
              style={{ fontFamily: "var(--font-sans), system-ui, sans-serif" }}
            >
              Masakan hangat, pesan tenang tanpa antre
            </h1>

            <div className="flex flex-wrap items-center gap-5 pb-2">
              <Link
                href={firstWarungHref}
                className="bg-[#231C19] px-7 py-4 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] shadow-[0_6px_18px_rgba(35,28,25,0.22)] transition hover:bg-[#3B2F28]"
              >
                Pesan Sekarang
              </Link>
              <a
                href="#menu"
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#3D4122] underline-offset-4 hover:underline"
              >
                Jelajahi Menu →
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* Espresso Band: Warung Directory */}
      <section
        id="warung"
        className="w-full bg-[#3B2F28] px-[clamp(20px,3.2vw,56px)] py-[clamp(56px,7vw,112px)]"
      >
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p
              className="text-3xl text-[#D4C8BA]"
              style={{ fontFamily: "var(--font-script), cursive" }}
            >
              pilihan hari ini
            </p>
            <h2
              className="mt-1 text-[clamp(30px,4vw,52px)] font-medium leading-tight text-[#FBF9EF]"
              style={{ fontFamily: "var(--font-display), Georgia, serif" }}
            >
              Warung <em className="italic">Kawasan SDK</em>
            </h2>
          </div>
          <input
            type="search"
            placeholder="Cari warung..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari warung"
            className="min-h-[46px] w-full bg-[#4A3B32] px-4 text-sm text-[#FBF9EF] placeholder:text-[#D4C8BA]/70 shadow-[inset_0_1px_4px_rgba(0,0,0,0.2)] outline-none focus:ring-2 focus:ring-[#D4C8BA]/35 md:w-72"
          />
        </div>

        {loading && (
          <p className="mt-8 text-sm text-[#D4C8BA]">Memuat daftar warung...</p>
        )}
        {error && (
          <p className="mt-8 bg-[#593323] p-4 text-sm text-[#FBF9EF]">
            Backend belum terhubung: {error}
          </p>
        )}
        {!loading && !error && filtered.length === 0 && (
          <p className="mt-8 text-sm text-[#D4C8BA]">
            {query ? "Warung tidak ditemukan." : "Belum ada warung aktif."}
          </p>
        )}

        <div className="mt-8 grid grid-cols-1 gap-[clamp(16px,2vw,28px)] sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((w, idx) => (
            <Link
              key={w.id}
              href={`/warung/${w.id}`}
              className="group flex h-full flex-col bg-[#FBF9EF] text-[#2A1E19] shadow-[0_10px_28px_rgba(20,14,10,0.24)] transition hover:-translate-y-1"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#A5977B]">
                <img
                  src={
                    idx % 3 === 0
                      ? "/pos/nasi-goreng.jpg"
                      : idx % 3 === 1
                      ? "/pos/ayam-geprek.jpg"
                      : "/pos/mie-goreng.jpg"
                  }
                  alt={w.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                />
                <span
                  className={`absolute right-3 top-3 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${
                    w.is_open
                      ? "bg-[#3D4122] text-[#FBF9EF]"
                      : "bg-[#231C19]/85 text-[#D4C8BA]"
                  }`}
                >
                  {w.is_open ? "Buka" : "Tutup"}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h3
                  className="text-2xl font-medium"
                  style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                >
                  {w.name}
                </h3>
                {w.description && (
                  <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-[#5C4E44]">
                    {w.description}
                  </p>
                )}
                <span className="mt-5 text-[12px] font-bold uppercase tracking-[0.12em] text-[#593323]">
                  Lihat Menu &amp; Reservasi →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Cream Editorial Ritual Diptych */}
      <section className="w-full bg-[#2E231D] px-[clamp(20px,3.2vw,56px)] py-[clamp(56px,7vw,104px)]">
        <div className="grid grid-cols-1 bg-[#FBF9EF] text-[#2A1E19] shadow-[0_12px_36px_rgba(20,14,10,0.3)] lg:grid-cols-2">
          <div className="flex flex-col justify-center p-[clamp(28px,4.5vw,64px)]">
            <p
              className="text-3xl text-[#593323]"
              style={{ fontFamily: "var(--font-script), cursive" }}
            >
              ritual makan
            </p>
            <h2
              className="mt-2 text-[clamp(28px,3.5vw,44px)] font-medium leading-[1.12]"
              style={{ fontFamily: "var(--font-display), Georgia, serif" }}
            >
              Pesan dari mana saja, <em className="italic">langsung disajikan</em>
            </h2>
            <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-[#5C4E44]">
              Tidak perlu menunggu di depan kasir saat jam makan siang. Pilih
              menu dari warung favoritmu, pakai voucher promo aktif, dan
              tunjukkan kode pesanan saat tiba.
            </p>
            <div className="mt-7">
              <Link
                href={firstWarungHref}
                className="inline-block bg-[#231C19] px-6 py-3.5 text-[12px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] transition hover:bg-[#3B2F28]"
              >
                Mulai Memesan
              </Link>
            </div>
          </div>
          <div className="aspect-[4/3] w-full overflow-hidden bg-[#A5977B] lg:aspect-auto lg:min-h-[420px]">
            <img
              src="/pos/ayam-geprek.jpg"
              alt="Ayam Geprek Sambal"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* From the Pass: Featured Dishes Grid */}
      <section
        id="menu"
        className="w-full bg-[#3B2F28] px-[clamp(20px,3.2vw,56px)] py-[clamp(56px,7vw,112px)]"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p
              className="text-3xl text-[#D4C8BA]"
              style={{ fontFamily: "var(--font-script), cursive" }}
            >
              dari dapur
            </p>
            <h2
              className="mt-1 text-[clamp(30px,4vw,52px)] font-medium leading-tight text-[#FBF9EF]"
              style={{ fontFamily: "var(--font-display), Georgia, serif" }}
            >
              Sajian <em className="italic">Populer</em>
            </h2>
          </div>
          <Link
            href={firstWarungHref}
            className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#D4C8BA] underline-offset-4 hover:text-[#FBF9EF] hover:underline"
          >
            Lihat Menu Lengkap →
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-[clamp(16px,2vw,28px)] sm:grid-cols-2 lg:grid-cols-3">
          {FEATURED_DISHES.map((dish) => (
            <article
              key={dish.name}
              className="group flex h-full flex-col bg-[#FBF9EF] text-[#2A1E19] shadow-[0_10px_28px_rgba(20,14,10,0.24)]"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#A5977B]">
                <img
                  src={dish.photo}
                  alt={dish.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h3
                    className="text-xl font-medium"
                    style={{ fontFamily: "var(--font-display), Georgia, serif" }}
                  >
                    {dish.name}
                  </h3>
                  <span className="shrink-0 text-sm font-bold text-[#593323]">
                    {formatRupiah(dish.price)}
                  </span>
                </div>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[#5C4E44]">
                  {dish.desc}
                </p>
                <div className="mt-5">
                  <Link
                    href={firstWarungHref}
                    className="inline-block bg-[#231C19] px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#FBF9EF] transition hover:bg-[#593323]"
                  >
                    Pesan di Warung
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Espresso Footer */}
      <footer className="w-full bg-[#241A15] px-[clamp(20px,3.2vw,56px)] pt-14 pb-10 text-[#D4C8BA]">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p
              className="text-3xl font-medium text-[#FBF9EF]"
              style={{ fontFamily: "var(--font-display), Georgia, serif" }}
            >
              mySDK
            </p>
            <p className="mt-3 max-w-[38ch] text-sm leading-relaxed">
              Platform pemesanan makanan digital dan reservasi meja untuk
              warung-warung di kawasan SDK.
            </p>
          </div>
          <div className="md:col-span-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#FBF9EF]">
              Jam Operasional
            </p>
            <p className="mt-3 text-sm leading-relaxed">
              Senin – Minggu · 06.00 – 22.00 WIB
              <br />
              Kawasan SDK, Surabaya
            </p>
          </div>
          <div className="flex flex-col gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] md:col-span-3">
            <Link href="/" className="hover:text-[#FBF9EF]">
              Beranda ↗
            </Link>
            <a href="#warung" className="hover:text-[#FBF9EF]">
              Daftar Warung ↗
            </a>
            <Link href="/orders" className="hover:text-[#FBF9EF]">
              Riwayat Pesanan ↗
            </Link>
            <Link href="/login" className="hover:text-[#FBF9EF]">
              Masuk Akun ↗
            </Link>
          </div>
        </div>
        <p className="mt-12 text-xs text-[#A5977B]">
          © 2026 mySDK — Telkom University Surabaya
        </p>
      </footer>
    </div>
  );
}
