"use client";

import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { useRef, useState } from "react";
import { aromas, type AromaWithImages } from "@/data/aromas";
import { AromaCard, plural } from "./aroma-card";

/**
 * «Бренды в бутике» — стена квадратных плиток: в каждой медальон-монограмма бренда в золотом кольце и название.
 * Появляются по очереди при прокрутке; при наведении плитка приподнимается, кольцо медальона дорисовывается, рамка — золотом;
 * нажатие — плитка «вдавливается» и становится золотой, ниже раскрываются ароматы бренда. Повторное нажатие — закрыть.
 */
const EASE = [0.22, 1, 0.36, 1] as const;

/** монограммы, где буквы по словам звучат хуже, чем принято у самого бренда */
const MONO: Record<string, string> = {
  Chanel: "CC",
  Dior: "CD",
  "Dolce & Gabbana": "D&G",
  "Zielinski & Rozen": "Z&R",
  "Parfums de Marly": "PdM",
  "Maison Francis Kurkdjian": "MFK",
  YSL: "YSL",
};
const mono = (b: string) =>
  MONO[b] ??
  b
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÀ-ÿ]/.test(w))
    .map((w) => w[0].toUpperCase())
    .join("")
    .slice(0, 3);

type Brand = { name: string; mono: string; items: AromaWithImages[] };
const BRANDS: Brand[] = [...new Set(aromas.map((a) => a.brand))]
  .sort((a, b) => a.localeCompare(b, "en"))
  .map((name) => ({ name, mono: mono(name), items: aromas.filter((a) => a.brand === name) }));

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export function BrandWall() {
  const [sel, setSel] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const brand = BRANDS.find((b) => b.name === sel);

  const pick = (name: string) => {
    const next = sel === name ? null : name;
    setSel(next);
    if (next)
      window.setTimeout(() => panel.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }), 120);
  };

  const grid: Variants = { show: { transition: { staggerChildren: reduce ? 0 : 0.035 } } };
  const cell: Variants = {
    hide: { opacity: 0, y: reduce ? 0 : 18, scale: reduce ? 1 : 0.96 },
    show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE } },
  };

  return (
    <section aria-labelledby="brands-title" className="relative py-24 sm:py-28">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <div className="text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft">{BRANDS.length} домов парфюмерии</p>
          <h2 id="brands-title" className="mt-4 font-serif text-[clamp(2rem,4vw,3rem)] font-light leading-tight text-ink">
            Бренды в бутике
          </h2>
          <span aria-hidden className="mx-auto mt-6 block h-px w-16 bg-gold/70" />
        </div>

        <motion.ul
          variants={grid}
          initial="hide"
          whileInView="show"
          viewport={{ once: true, amount: 0.04 }}
          className="mt-12 grid grid-cols-3 gap-2.5 sm:mt-14 sm:gap-4 md:grid-cols-4 lg:grid-cols-6"
        >
          {BRANDS.map((b) => (
            <motion.li key={b.name} variants={cell}>
              <Tile b={b} on={sel === b.name} onClick={() => pick(b.name)} />
            </motion.li>
          ))}
        </motion.ul>

        {/* ароматы выбранного бренда */}
        <div ref={panel} id="brand-items" aria-live="polite" className="scroll-mt-28">
          <AnimatePresence mode="wait" initial={false}>
            {brand && (
              <motion.div
                key={brand.name}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}
                transition={{ duration: 0.5, ease: EASE }}
                className="mt-14"
              >
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-gold/30 pb-4">
                  <h3 className="font-serif text-[clamp(1.6rem,3vw,2.2rem)] font-light leading-none text-ink">
                    {brand.name}{" "}
                    <span className="font-sans text-[12px] tracking-[0.12em] text-gold">
                      {brand.items.length} {plural(brand.items.length)}
                    </span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSel(null)}
                    className="inline-flex h-11 items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-soft transition-colors hover:text-gold"
                  >
                    Свернуть
                    <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
                <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
                  {brand.items.map((a, i) => (
                    <motion.li
                      key={a.slug}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: EASE, delay: reduce ? 0 : i * 0.06 }}
                    >
                      <AromaCard a={a} />
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/** плитка бренда: квадрат, медальон-монограмма и имя; состояния rest / hover / on передаются вниз вариантами */
function Tile({ b, on, onClick }: { b: Brand; on: boolean; onClick: () => void }) {
  const reduce = useReducedMotion();
  const id = `ring-${slug(b.name)}`;
  const long = b.mono.length > 2;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-controls="brand-items"
      initial={false}
      animate={on ? "on" : "rest"}
      whileHover={on ? "on" : "hover"}
      whileFocus={on ? "on" : "hover"}
      whileTap={{ scale: 0.96 }}
      variants={{
        rest: { y: 0 },
        hover: { y: reduce ? 0 : -5 },
        on: { y: reduce ? 0 : -3 },
      }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
      className={`group relative flex aspect-square w-full flex-col items-center justify-center gap-2.5 overflow-hidden rounded-xl px-2 sm:gap-4 sm:rounded-2xl sm:px-3 text-center outline-none ring-1 backdrop-blur-[2px] transition-[background-color,box-shadow] duration-500 focus-visible:ring-2 focus-visible:ring-gold ${
        on
          ? "bg-[linear-gradient(160deg,#e9cf98,#b58c4a)] shadow-[0_24px_44px_-26px_rgba(110,80,30,0.7)] ring-gold/60"
          : "bg-card/70 shadow-[0_10px_30px_-26px_rgba(70,45,20,0.4)] ring-ink/[0.07] hover:shadow-[0_22px_40px_-26px_rgba(110,80,30,0.55)] hover:ring-gold/45"
      }`}
    >
      {/* блик, пробегающий по плитке при наведении */}
      <motion.span
        aria-hidden
        variants={{ rest: { x: "-120%" }, hover: { x: "120%" }, on: { x: "120%" } }}
        transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-18deg] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)]"
      />

      {/* медальон: тонкое двойное кольцо, внешнее дорисовывается при наведении */}
      <span className="relative grid size-[clamp(2.7rem,8.5vw,4.6rem)] place-items-center">
        <svg aria-hidden viewBox="0 0 80 80" className="absolute inset-0 size-full -rotate-90">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={on ? "#3a2c1c" : "#d9b878"} />
              <stop offset="1" stopColor={on ? "#1f1914" : "#8a672f"} />
            </linearGradient>
          </defs>
          <circle cx="40" cy="40" r="31" fill="none" stroke={`url(#${id})`} strokeOpacity={on ? 0.9 : 0.55} strokeWidth="1" />
          <motion.circle
            cx="40"
            cy="40"
            r="37"
            fill="none"
            stroke={`url(#${id})`}
            strokeWidth="1.2"
            strokeLinecap="round"
            variants={{ rest: { pathLength: 0.28, rotate: 0 }, hover: { pathLength: 1, rotate: 120 }, on: { pathLength: 1, rotate: 0 } }}
            transition={{ duration: reduce ? 0 : 0.9, ease: EASE }}
            style={{ originX: "50%", originY: "50%" }}
          />
        </svg>
        <motion.span
          variants={{ rest: { scale: 1 }, hover: { scale: reduce ? 1 : 1.08 }, on: { scale: 1 } }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className={`font-serif italic leading-none transition-colors duration-500 ${long ? "text-[clamp(0.8rem,2.2vw,1.2rem)]" : "text-[clamp(1.1rem,3vw,1.65rem)]"} ${
            on ? "text-ink" : "text-gold"
          }`}
        >
          {b.mono}
        </motion.span>
      </span>

      <span className={`relative font-serif text-[clamp(0.8rem,1.5vw,1.08rem)] leading-tight text-ink`}>{b.name}</span>
    </motion.button>
  );
}
