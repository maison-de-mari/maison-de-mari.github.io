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
 * в тонкой золотой окантовке; лента бежит сама по кругу (замирает под мышью, пальцем, при фокусе и на паузе),\n * её листают пальцем, колесом, мышью (тянуть) и стрелками; под ней — золотая полоса прогресса.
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
const priceFrom = (a: AromaWithImages) => (a.ask ? "цена по запросу" : a.usd ? `от ${minUsd(a)} $` : `от ${sum(minSum(a))}`);

/** скорость бегущей ленты, px/с */
const SPEED = 28;
/** копий ленты подряд: средняя — «настоящая», крайние — для бесконечного круга */
const COPIES = 3;
const N = FAMILIES.length;

export function FamilyShelf() {
  const [sel, setSel] = useState(FAMILIES[0].id);
  const track = useRef<HTMLUListElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(true);
  const fam = FAMILIES.find((f) => f.id === sel)!;
  // общие с движком ленты флаги и команда «листнуть стрелкой»
  const ctl = useRef({ playing: true, reduce: false, page: (dir: 1 | -1) => void dir });
  useEffect(() => {
    ctl.current.playing = playing;
    ctl.current.reduce = !!reduce;
  }, [playing, reduce]);

  // Движок: лента — обычная горизонтальная прокрутка (палец, колесо, трекпад работают как всегда);
  // сама она едет, сдвигая прокрутку каждый кадр, и бесконечно повторяется (три копии, позиция держится в средней).
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const st = {
      pos: 0,
      setW: 0,
      last: -1,
      pauseUntil: 0,
      hover: false,
      focus: false,
      visible: true,
      drag: null as null | { x: number; pos: number; moved: boolean },
      tween: null as null | { from: number; to: number; t0: number; dur: number },
    };
    const now = () => performance.now();
    const bar = () => {
      const b = barRef.current;
      if (!b || !st.setW) return;
      const w = Math.min(1, el.clientWidth / st.setW);
      const f = (((st.pos % st.setW) + st.setW) % st.setW) / st.setW;
      b.style.width = `${w * 100}%`;
      b.style.left = `${f * (1 - w) * 100}%`;
    };
    const shift = (d: number) => {
      st.pos += d;
      if (st.tween) {
        st.tween.from += d;
        st.tween.to += d;
      }
      if (st.drag) st.drag.pos += d;
    };
    const wrap = () => {
      if (st.pos < st.setW * 0.5) shift(st.setW);
      else if (st.pos >= st.setW * 1.5) shift(-st.setW);
    };
    const apply = () => {
      wrap();
      el.scrollLeft = st.pos;
      st.last = el.scrollLeft;
      bar();
    };
    const measure = () => {
      const li = el.querySelectorAll<HTMLLIElement>(":scope > li");
      if (li.length < N * 2) return;
      const w = li[N].offsetLeft - li[0].offsetLeft;
      if (!w) return;
      const k = st.setW ? (st.pos - st.setW) / st.setW : 0; // сохранить место при смене размера
      st.setW = w;
      st.pos = w + k * w;
      apply();
    };

    // прокрутили сами (палец, колесо, трекпад) — лента ненадолго замирает
    const onScroll = () => {
      if (Math.abs(el.scrollLeft - st.last) > 1.5) {
        st.pos = el.scrollLeft;
        st.tween = null;
        st.pauseUntil = now() + 2500;
        const before = st.pos;
        wrap();
        if (st.pos !== before) apply();
        else st.last = el.scrollLeft;
      }
      bar();
    };

    // мышью ленту можно тянуть; если тянули — нажатие на арку не считается выбором
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        st.pauseUntil = now() + 3000;
        return;
      }
      if (e.button !== 0) return;
      st.drag = { x: e.clientX, pos: st.pos, moved: false };
      st.tween = null;
    };
    const onMove = (e: PointerEvent) => {
      const d = st.drag;
      if (!d) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) < 5) return;
      d.moved = true;
      el.style.cursor = "grabbing";
      st.pos = d.pos - dx;
      apply();
    };
    const onUp = () => {
      const d = st.drag;
      st.drag = null;
      el.style.cursor = "";
      if (!d?.moved) return;
      st.pauseUntil = now() + 2000;
      const eat = (ev: Event) => (ev.stopPropagation(), ev.preventDefault());
      el.addEventListener("click", eat, { capture: true, once: true });
      window.setTimeout(() => el.removeEventListener("click", eat, { capture: true }), 0);
    };
    const onEnter = (e: PointerEvent) => e.pointerType === "mouse" && (st.hover = true);
    const onLeave = (e: PointerEvent) => e.pointerType === "mouse" && (st.hover = false);
    const onFocusIn = () => (st.focus = true);
    const onFocusOut = () => (st.focus = false);

    // стрелки: плавно на несколько арок
    ctl.current.page = (dir) => {
      const card = el.querySelector("li");
      const step = card ? card.getBoundingClientRect().width + 20 : el.clientWidth * 0.8;
      const to = st.pos + dir * step * Math.max(1, Math.floor(el.clientWidth / step) - 1);
      st.tween = { from: st.pos, to, t0: now(), dur: ctl.current.reduce ? 0 : 650 };
    };

    let raf = 0;
    let prev = now();
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(t - prev, 50);
      prev = t;
      if (!st.visible || !st.setW || st.drag) return;
      if (st.tween) {
        const k = st.tween.dur ? Math.min(1, (t - st.tween.t0) / st.tween.dur) : 1;
        st.pos = st.tween.from + (st.tween.to - st.tween.from) * ease(k);
        if (k >= 1) {
          st.tween = null;
          st.pauseUntil = t + 1800;
        }
        apply();
        return;
      }
      const c = ctl.current;
      if (!c.playing || c.reduce || st.hover || st.focus || t < st.pauseUntil) return;
      st.pos += (SPEED * dt) / 1000;
      apply();
    };

    const io = new IntersectionObserver(([en]) => (st.visible = en.isIntersecting));
    io.observe(el);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const loop = Array.from({ length: COPIES }, (_, c) => FAMILIES.map((f) => ({ f, c }))).flat();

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

        {/* бегущая лента арок (бесконечная): копии по краям скрыты от экранного диктора и клавиатуры */}
        <ul
          ref={track}
          aria-label="Семейства ароматов"
          className="no-scrollbar -mx-5 mt-12 flex cursor-grab select-none gap-5 overflow-x-auto px-5 pb-2 pt-3 [mask-image:linear-gradient(to_right,transparent,#000_20px,#000_calc(100%-20px),transparent)] sm:-mx-8 sm:px-8 sm:[mask-image:linear-gradient(to_right,transparent,#000_32px,#000_calc(100%-32px),transparent)]"
        >
          {loop.map(({ f, c }) => {
            const on = f.id === sel;
            const clone = c !== 1;
            return (
              <li key={`${c}-${f.id}`} aria-hidden={clone || undefined} className="w-[min(68vw,15.5rem)] shrink-0 sm:w-[clamp(13rem,19vw,16.5rem)]">
                <button
                  type="button"
                  tabIndex={clone ? -1 : undefined}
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
                        draggable={false}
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

        {/* прогресс, пауза и стрелки */}
        <div className="mt-7 flex items-center gap-5">
          <div aria-hidden className="relative h-px flex-1 overflow-hidden bg-ink/15">
            <span ref={barRef} className="absolute inset-y-0 left-0 w-1/4 rounded-full bg-gold" />
          </div>
          <div className="flex gap-2">
            {!reduce && (
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Остановить ленту" : "Запустить ленту"}
                aria-pressed={!playing}
                className="grid size-11 place-items-center rounded-full bg-card/85 text-ink ring-1 ring-ink/15 backdrop-blur-sm transition-colors duration-300 hover:bg-ink hover:text-night"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="currentColor">
                  {playing ? <path d="M8 5.5h2.5v13H8zM13.5 5.5H16v13h-2.5z" /> : <path d="M8 5.2v13.6L18.5 12z" />}
                </svg>
              </button>
            )}
            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => ctl.current.page(d)}
                aria-label={d < 0 ? "Предыдущие семейства" : "Следующие семейства"}
                className="grid size-11 place-items-center rounded-full bg-card/85 text-ink ring-1 ring-ink/15 backdrop-blur-sm transition-colors duration-300 hover:bg-ink hover:text-night"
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
