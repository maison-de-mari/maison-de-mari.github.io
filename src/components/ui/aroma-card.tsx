import Link from "next/link";
import { minSum, minUsd, type AromaWithImages } from "@/data/aromas";
import { sum } from "@/lib/cart";

/** Карточка аромата в сетках главной (семейства, бренды): фото флакона в арке, бренд, название, цена — ведёт на страницу аромата */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const priceFrom = (a: AromaWithImages) => (a.ask ? "цена по запросу" : a.usd ? `от ${minUsd(a)} $` : `от ${sum(minSum(a))}`);

export const plural = (n: number) => {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return "аромат";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "аромата";
  return "ароматов";
};

export function AromaCard({ a }: { a: AromaWithImages }) {
  return (
    <Link href={`/aromaty/${a.slug}/`} className="group block text-center">
      <span className="relative mx-auto flex aspect-[4/5] w-full items-end justify-center overflow-hidden rounded-t-[999px] rounded-b-2xl bg-card/75 px-6 pb-6 pt-10 ring-1 ring-ink/[0.06] backdrop-blur-[2px] transition-shadow duration-500 group-hover:shadow-[0_18px_40px_-24px_rgba(90,60,25,0.5)] group-hover:ring-gold/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${BASE}/models/${a.slug}-front.webp`}
          alt=""
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full object-contain drop-shadow-[0_14px_14px_rgba(40,25,10,.18)] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5"
        />
      </span>
      <span className="mt-4 block text-[10px] font-medium uppercase tracking-[0.26em] text-gold">{a.brand}</span>
      <span className="mt-1 block font-serif text-[19px] leading-snug">{a.name}</span>
      <span className="mt-1 block text-[13px] text-soft">{priceFrom(a)}</span>
    </Link>
  );
}
