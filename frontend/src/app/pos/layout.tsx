import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "mySDK Table — Point of Sale",
  description:
    "Calm, touch-friendly restaurant POS with kitchen display, reservations, inventory, and daily reports.",
};

export default function PosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F5F1EA] text-[#26211C] selection:bg-[#D9C7AE]">
      {children}
    </div>
  );
}
