import type { Metadata } from "next";
import { PerfumeCarousel } from "@/components/ui/perfume-carousel";
import type { RingSpec } from "@/components/ui/glass-showcase/glass-ring";
import { getAroma, type AromaWithImages } from "@/data/aromas";
import { PHOTO_BOTTLES } from "@/data/photo-bottles";

/**
 * Витрина (/vitrina) — 3D-ротонда: все флаконы — фото-флаконы с листов «спереди | сбоку | сзади» по настоящим снимкам
 * (Out of the Blue — по официальному снимку бренда; открывает витрину).
 * Uncovered и PHLUR Vanilla Skin используют полные фото-модели: объём по силуэтам,
 * оригинальные корпус, крышка и надписи со снимков спереди, сбоку и сзади.
 * Полки со всеми ароматами — на отдельной странице /aromaty, главная — обычная страница бутика.
 */
export const metadata: Metadata = {
  title: "Витрина ароматов — Maison De Mari",
  description: "3D-витрина бутика: флаконы по кругу в гипсовой ротонде — покрутите стол и откройте любой аромат.",
  openGraph: {
    title: "Витрина ароматов — Maison De Mari",
    description: "3D-витрина бутика: флаконы по кругу в гипсовой ротонде.",
    url: "/vitrina/",
    siteName: "Maison De Mari",
    locale: "ru_RU",
    type: "website",
  },
};

const FIRST = ["clive-christian-out-of-the-blue", "clive-christian-uncovered"];
const ring: RingSpec[] = [
  ...FIRST.flatMap((slug) => PHOTO_BOTTLES.filter((p) => p.slug === slug).map((photo) => ({ photo }))),
  ...PHOTO_BOTTLES.filter((p) => !FIRST.includes(p.slug)).map((photo) => ({ photo })),
];
const slugOf = (s: RingSpec) => ("photo" in s ? s.photo.slug : s.slug);
const ringItems = ring.map((s) => getAroma(slugOf(s))).filter((a): a is AromaWithImages => !!a);

export default function Vitrina() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <PerfumeCarousel items={ringItems} glass={ring} />
    </main>
  );
}
