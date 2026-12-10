"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { RevealText } from "./reveal-text";
import { FAMILIES } from "@/data/families";
import { minSum, minUsd, type AromaWithImages } from "@/data/aromas";
import { sum } from "@/lib/cart";

/**
 * Конец главной — «Семейства ароматов»: арки-ниши (как в гипсовой ротонде витрины) с натюрмортами из сырья нот,
 * в тонкой золотой окантовке; лента листается стрелками, колесом и пальцем, под ней — золотая полоса прогресса.
 * Нажали на арку — ниже ароматы бутика этого семейства (фото, бренд, цена), каждый ведёт на свою страницу.
 */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const EASE = [0.22, 1, 0.36, 1] as const;

const plural = (n: number) => {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return "аромат";
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return "аромата";
  return "ароматов";
};
const priceFrom = (a: AromaWithImages) => (a.ask ? "цена по запросу" : a.usd ? `от ${minUsd(a)} $ · под заказ` : `от ${sum(minSum(a))}`);

export function FamilyShelf() {
  const [sel, setSel] = useState(FAMILIES[0].id);
  const track = useRef<HTMLUListElement>(null);
  const [bar, setBar] = useState({ w: 0.3, x: 0, start: true, end: false });
  const reduce = useReducedMotion();
  const fam = FAMILIES.find((f) => f.id === sel)!;

  // полоса прогресса: ширина — видимая доля ленты, положение — прокрутка
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const on = () => {
      const max = el.scrollWidth - el.clientWidth;
      const w = el.clientWidth / el.scrollWidth;
      setBar({ w, x: max > 0 ? (el.scrollLeft / max) * (1 - w) : 0, start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2 });
    };
    on();
    el.addEventListener("scroll", on, { passive: true });
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", on);
      ro.disconnect();
    };
  }, []);

  const page = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 20 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step * Math.max(1, Math.floor(el.clientWidth / step) - 1), behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section aria-labelledby="families-title" className="relative pt-24 pb-28 text-ink sm:pt-32">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="text-center">
          <RevealText as="p" text="Выберите по настроению" className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft" />
          <h2 id="families-title" className="mt-4 font-serif text-[clamp(2.2rem,4.6vw,3.4rem)] font-light leading-[1.05]">
            <RevealText text="Семейства ароматов" delay={0.2} />
          </h2>
          <span aria-hidden className="mx-auto mt-6 block h-px w-16 bg-gold/70" />
        </div>

        {/* лента арок */}
        <ul
          ref={track}
          aria-label="Семейства ароматов"
          className="no-scrollbar -mx-5 mt-12 flex [mask-image:linear-gradient(to_right,transparent,#000_20px,#000_calc(100%-20px),transparent)] sm:[mask-image:linear-gradient(to_right,transparent,#000_32px,#000_calc(100%-32px),transparent)] snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-5 px-5 pb-2 pt-3 sm:-mx-8 sm:scroll-px-8 sm:px-8"
        >
          {FAMILIES.map((f) => {
            const on = f.id === sel;
            return (
              <li key={f.id} className="w-[min(68vw,15.5rem)] shrink-0 snap-start sm:w-[clamp(13rem,19vw,16.5rem)]">
                <button
                  type="button"
                  aria-pressed={on}
                  aria-controls="family-items"
                  onClick={() => setSel(f.id)}
                  className="group block w-full text-left"
                >
                  {/* ниша: внешняя арка — золотой кант, внутри — снимок */}
                  <span
                    className={`block rounded-t-full p-[5px] transition-[transform,box-shadow,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      on
                        ? "-translate-y-1.5 bg-[linear-gradient(180deg,#e2c487,#a8803f)] shadow-[0_22px_40px_-22px_rgba(110,80,30,0.55)]"
                        : "bg-card/70 ring-1 ring-gold/35 group-hover:-translate-y-1 group-hover:ring-gold/70"
                    }`}
                  >
                    <span className="relative block aspect-[3/4] overflow-hidden rounded-t-full bg-paper">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`${BASE}${f.img}`}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                      />
                      {/* тонкая внутренняя линия ниши */}
                      <span aria-hidden className="pointer-events-none absolute inset-[7px] rounded-t-full ring-1 ring-white/45" />
                    </span>
                  </span>
                  <span className="mt-4 flex items-baseline justify-between gap-3 px-1">
                    <span className={`font-serif text-[22px] italic leading-tight transition-colors ${on ? "text-ink" : "text-ink/85"}`}>{f.title}</span>
                    <span className="shrink-0 text-[11px] tabular-nums tracking-[0.08em] text-gold">
                      {f.items.length} {plural(f.items.length)}
                    </span>
                  </span>
                  <span className="mt-1 block px-1 text-[13px] text-soft">{f.notes}</span>
                  <span aria-hidden className={`mx-1 mt-3 block h-px origin-left bg-gold transition-transform duration-500 ${on ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50"}`} />
                </button>
              </li>
            );
          })}
        </ul>

        {/* прогресс и стрелки */}
        <div className="mt-7 flex items-center gap-5">
          <div aria-hidden className="relative h-px flex-1 bg-ink/15">
            <span className="absolute inset-y-[-0.5px] rounded-full bg-gold transition-[left,width] duration-300" style={{ left: `${bar.x * 100}%`, width: `${bar.w * 100}%` }} />
          </div>
          <div className="flex gap-2">
            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => page(d)}
                disabled={d < 0 ? bar.start : bar.end}
                aria-label={d < 0 ? "Предыдущие семейства" : "Следующие семейства"}
                className="grid size-11 place-items-center rounded-full bg-card/85 text-ink ring-1 ring-ink/15 backdrop-blur-sm transition-colors duration-300 enabled:hover:bg-ink enabled:hover:text-night disabled:opacity-35"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
                </svg>
              </button>
            ))}
          </div>
        </div>

        {/* ароматы выбранного семейства */}
        <div id="family-items" aria-live="polite" className="mt-16">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={fam.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-gold/30 pb-4">
                <h3 className="font-serif text-[clamp(1.6rem,3vw,2.2rem)] font-light leading-none">
                  {fam.title} <span className="font-sans text-[12px] tracking-[0.12em] text-gold">{fam.items.length} {plural(fam.items.length)}</span>
                </h3>
                <p className="font-serif text-[17px] italic text-soft">{fam.notes}</p>
              </div>

              <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
                {fam.items.map((a, i) => (
                  <motion.li
                    key={a.slug}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE, delay: reduce ? 0 : Math.min(i, 8) * 0.04 }}
                  >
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
                  </motion.li>
                ))}
              </ul>

              <div className="mt-14 text-center">
                <Link
                  href={fam.mood ? `/aromaty/#mood-${fam.mood}` : "/aromaty/"}
                  className="group relative inline-flex h-[52px] items-center gap-3 overflow-hidden rounded-full bg-ink px-9 text-[11px] font-medium uppercase tracking-[0.28em] text-night transition-colors duration-500 hover:text-ink"
                >
                  <span aria-hidden className="absolute inset-0 translate-y-full bg-[linear-gradient(180deg,#d4b072,#a57d3c)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0" />
                  <span className="relative">{fam.mood ? `Полка «${fam.title}»` : "Смотреть все ароматы"}</span>
                  <svg aria-hidden viewBox="0 0 24 24" className="relative size-4 transition-transform duration-500 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12h15M14 7l5 5-5 5" />
                  </svg>
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
