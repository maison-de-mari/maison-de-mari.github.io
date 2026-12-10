import { PerfumeCarousel } from "@/components/ui/perfume-carousel";
import { FamilyShelf } from "@/components/ui/family-shelf";
import type { RingSpec } from "@/components/ui/glass-showcase/glass-ring";
import { getAroma, type AromaWithImages } from "@/data/aromas";
import { PHOTO_BOTTLES } from "@/data/photo-bottles";

/**
 * Главная — 3D-витрина: все флаконы — фото-флаконы с листов «спереди | сбоку | сзади» по настоящим снимкам
 * (Out of the Blue — по официальному снимку бренда; открывает витрину).
 * Uncovered и PHLUR Vanilla Skin используют полные фото-модели: объём по силуэтам,
 * оригинальные корпус, крышка и надписи со снимков спереди, сбоку и сзади.
 * Полки со всеми ароматами — на отдельной странице /aromaty (главная легче).
 */
const FIRST = ["clive-christian-out-of-the-blue", "clive-christian-uncovered"];
const ring: RingSpec[] = [
  ...FIRST.flatMap((slug) => PHOTO_BOTTLES.filter((p) => p.slug === slug).map((photo) => ({ photo }))),
  ...PHOTO_BOTTLES.filter((p) => !FIRST.includes(p.slug)).map((photo) => ({ photo })),
];
const slugOf = (s: RingSpec) => ("photo" in s ? s.photo.slug : s.slug);
const ringItems = ring.map((s) => getAroma(slugOf(s))).filter((a): a is AromaWithImages => !!a);

export default function Home() {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <PerfumeCarousel items={ringItems} glass={ring} />
      {/* внизу — выбор по семейству: арки-ниши, под ними ароматы выбранного */}
      <FamilyShelf />
    </main>
  );
}
