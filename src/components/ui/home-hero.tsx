"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { quality, useQuality } from "@/lib/quality";

/**
 * Первый экран главной — обычная страница бутика: слева слоган, что продаём и две кнопки,
 * справа арка-ниша (как в ротонде): внутри живой стол 3D-витрины — сам медленно вращается, его можно крутить рукой,
 * нажатие на флакон открывает его страницу; надпись внизу ведёт во всю витрину.
 */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const EASE = [0.22, 1, 0.36, 1] as const;

export function HomeHero({ count, brands }: { count: number; brands: number }) {
  const reduce = useReducedMotion();
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const liteRef = useRef<((l: boolean) => void) | null>(null);
  // режим графики сайта: на слабой видеокарте и телефоне витрина рисуется легче
  const tier = useQuality();
  const known = tier !== null;
  const tierRef = useRef(tier);
  useEffect(() => {
    tierRef.current = tier;
  }, [tier]);

  // живая витрина в арке: подгружается отдельно, когда страница уже показана; до готовности — кадр витрины
  useEffect(() => {
    const el = host.current;
    if (!el || !known) return;
    let ring: { dispose(): void; setLite(l: boolean): void } | null = null;
    let gone = false;
    const start = () =>
      import("./hero-ring").then(({ mountHeroRing, RING_SLUGS }) => {
        if (gone) return;
        ring = mountHeroRing(
          el,
          {
            onFront: () => {},
            // нажали на флакон — его страница
            onPick: (i) => router.push(`/aromaty/${RING_SLUGS[i]}/`),
            onEmpty: () => {},
            onReady: () => setReady(true),
            onSlow: () => quality.reportSlow(),
          },
          BASE,
          tierRef.current === "lite",
        );
        liteRef.current = (l) => ring?.setLite(l);
      });
    const idle = window.requestIdleCallback?.(start, { timeout: 1500 }) ?? window.setTimeout(start, 400);
    return () => {
      gone = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      ring?.dispose();
      liteRef.current = null;
    };
  }, [known, router]);
  // кадры не успевали — витрина переходит на лёгкий режим без пересоздания
  useEffect(() => {
    if (tier) liteRef.current?.(tier === "lite");
  }, [tier]);
  const rise = (i: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, ease: EASE, delay: 0.15 + i * 0.1 },
  });

  return (
    <section className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-5 pt-28 pb-16 sm:px-8 sm:pt-36 lg:min-h-[100svh] lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pt-28 lg:pb-20">
      <div className="text-center lg:text-left">
        <motion.p {...rise(0)} className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft">
          Парфюмерный бутик · Ташкент
        </motion.p>
        <motion.h1 {...rise(1)} className="mt-6 font-serif text-[clamp(2.4rem,5.4vw,4.4rem)] font-light leading-[1.04] text-ink text-balance">
          Любовь нельзя увидеть — её можно только почувствовать. <em className="text-gold">Как аромат.</em>
        </motion.h1>
        <motion.p {...rise(2)} className="mx-auto mt-7 max-w-[34rem] text-[17px] leading-relaxed text-soft lg:mx-0">
          Распив 5 и 10 мл и полные флаконы: Louis Vuitton, Creed, Tom Ford, Maison Francis Kurkdjian, Orto Parisi и другие. Заказы — в Telegram.
        </motion.p>

        <motion.div {...rise(3)} className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
          <Link
            href="/vitrina/"
            className="group relative inline-flex h-[52px] w-full items-center justify-center gap-3 overflow-hidden rounded-full bg-ink px-9 text-[11px] font-medium uppercase tracking-[0.28em] text-night transition-colors duration-500 hover:text-ink sm:w-auto"
          >
            <span aria-hidden className="absolute inset-0 translate-y-full bg-[linear-gradient(180deg,#d4b072,#a57d3c)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0" />
            <span className="relative">Войти в витрину</span>
            <svg aria-hidden viewBox="0 0 24 24" className="relative size-4 transition-transform duration-500 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12h15M14 7l5 5-5 5" />
            </svg>
          </Link>
          <Link
            href="/aromaty/"
            className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-card/70 px-9 text-[11px] font-medium uppercase tracking-[0.28em] text-ink ring-1 ring-ink/20 backdrop-blur-sm transition-[box-shadow,color] duration-300 hover:text-gold hover:ring-gold/60 sm:w-auto"
          >
            Все ароматы
          </Link>
        </motion.div>

        <motion.dl {...rise(4)} className="mx-auto mt-12 grid max-w-[32rem] grid-cols-3 divide-x divide-gold/25 border-t border-gold/30 pt-7 lg:mx-0">
          {[
            [String(count), "ароматов"],
            [String(brands), "брендов"],
            ["5 · 10", "мл распив"],
          ].map(([n, l]) => (
            <div key={l} className="px-2 text-center first:pl-0 lg:px-6 lg:text-left">
              <dt className="sr-only">{l}</dt>
              <dd className="font-serif text-[clamp(2.1rem,3.4vw,2.75rem)] italic leading-none text-gold tabular-nums">{n}</dd>
              <dd className="mt-2.5 text-[11px] font-medium uppercase tracking-[0.2em] text-soft">{l}</dd>
            </div>
          ))}
        </motion.dl>
      </div>

      {/* арка-ниша с кадром витрины */}
      <motion.div
        initial={{ opacity: 0, y: reduce ? 0 : 24, scale: reduce ? 1 : 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1.1, ease: EASE, delay: 0.25 }}
        className="mx-auto w-full max-w-[29rem] lg:max-w-[31rem]"
      >
        <div className="group">
          <div className="rounded-t-full bg-[linear-gradient(180deg,#e2c487,#a8803f)] p-[6px] shadow-[0_40px_70px_-40px_rgba(110,80,30,0.6)]">
            <div className="relative aspect-[4/5] overflow-hidden rounded-t-full bg-paper">
              {/* кадр витрины — пока живая не загрузилась (и если WebGL нет) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${BASE}/home/vitrina-loop.webp`}
                alt=""
                fetchPriority="high"
                decoding="async"
                className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ${ready ? "opacity-0" : "opacity-100"}`}
              />
              {/* живой стол: сам медленно вращается, его можно крутить мышью и пальцем, нажатие на флакон — страница аромата */}
              <div ref={host} className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`} />
              <span aria-hidden className="pointer-events-none absolute inset-[9px] rounded-t-full ring-1 ring-white/50" />
              <span className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center">
                <Link
                  href="/vitrina/"
                  className="pointer-events-auto inline-flex min-h-10 items-center gap-2 rounded-full bg-card/90 px-4 py-2 text-[11px] font-medium uppercase tracking-[0.22em] text-ink shadow-sm ring-1 ring-ink/10 backdrop-blur-md transition-colors hover:text-gold"
                >
                  Покрутите стол · вся витрина
                  <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12h15M14 7l5 5-5 5" />
                  </svg>
                </Link>
              </span>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
