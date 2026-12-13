import type { Metadata } from "next";
import localFont from "next/font/local";
import Schedule from "./Schedule";

const inter = localFont({
  src: [
    { path: "./Inter-Regular.woff", weight: "400" },
    { path: "./Inter-Bold.woff", weight: "700" },
  ],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Графік відключень · Зелений Кут · 4.2",
  description: "Планові відключення та час перемикань за даними Полтаваобленерго.",
};

export default function DisconnectsPage() {
  return (
    <main className={inter.className}>
      <Schedule />
    </main>
  );
}
