import { PerfumeCarousel } from "@/components/ui/perfume-carousel";
import { AromasInvite } from "@/components/ui/aromas-invite";
import type { RingSpec } from "@/components/ui/glass-showcase/glass-ring";
import { getAroma, type AromaWithImages } from "@/data/aromas";
import { PHOTO_BOTTLES } from "@/data/photo-bottles";
import { PHLUR_GLASS, UNCOVERED_GLASS } from "@/data/glass-bottles";

/**
 * Главная — 3D-витрина: все флаконы — фото-флаконы с листов «спереди | сбоку | сзади» по настоящим снимкам
 * (Out of the Blue — по официальному снимку бренда; открывает витрину).
 * Полки со всеми ароматами — на отдельной странице /aromaty (главная легче).
 */
const FIRST = ["clive-christian-out-of-the-blue", "clive-christian-uncovered"];
const ring: RingSpec[] = [
  ...PHOTO_BOTTLES.filter((p) => p.slug === FIRST[0]).map((photo) => ({ photo })),
  // Uncovered — стеклянный флакон, собранный в коде: прозрачное стекло, белая жидкость, гравировка
  UNCOVERED_GLASS,
  // PHLUR Vanilla Skin — тоже стеклянный, собранный в коде (на своём месте в витрине)
  ...PHOTO_BOTTLES.filter((p) => !FIRST.includes(p.slug)).map((photo) => (photo.slug === PHLUR_GLASS.slug ? PHLUR_GLASS : { photo })),
];
const slugOf = (s: RingSpec) => ("photo" in s ? s.photo.slug : s.slug);
const ringItems = ring.map((s) => getAroma(slugOf(s))).filter((a): a is AromaWithImages => !!a);

export default function Home() {
  return (
    <main>
      <PerfumeCarousel items={ringItems} glass={ring} />
      <AromasInvite />
    </main>
  );
}
