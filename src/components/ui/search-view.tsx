"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { track, useAllAromas, type LiveAroma } from "@/lib/live";
import { DETAILS, NOTE } from "@/data/notes";
import { AromaCard, plural } from "./aroma-card";

/**
 * Поиск (/poisk): поле сверху, результаты — карточками, сразу по мере набора.
 * Ищем по бренду, названию, семейству, нотам пирамиды и описанию; регистр, «ё» и диакритика (Althaïr, Cédrat) не важны.
 * Слово запроса может совпасть с началом любого слова; все слова запроса должны найтись.
 * Запрос попадает в адрес (?q=…) — поиском можно поделиться, «назад» возвращает к нему.
 */

const EASE = [0.22, 1, 0.36, 1] as const;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ё/g, "е")
    .replace(/[’'`&,.—–-]/g, " ");

type Row = { a: LiveAroma; head: string; body: string };

const toRow = (a: LiveAroma): Row => {
  const d = DETAILS[a.slug];
  const notes = d ? [...d.top, ...d.heart, ...d.base].map((n) => NOTE[n][0]).join(" ") : "";
  return {
    a,
    head: norm(`${a.brand} ${a.name}`),
    body: norm(`${d?.family.ru ?? ""} ${notes} ${a.description.ru}`),
  };
};

const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** подходит ли строка: каждое слово запроса — начало какого-то слова (бренд/название весят больше) */
function score(r: Row, q: string[]) {
  let total = 0;
  const hw = words(r.head);
  const bw = words(r.body);
  for (const w of q) {
    if (hw.some((x) => x.startsWith(w))) total += 3;
    else if (r.head.includes(w)) total += 2;
    else if (bw.some((x) => x.startsWith(w))) total += 1;
    else return 0;
  }
  return total;
}

const HINTS = ["Роза", "Ваниль", "Табак", "Уд", "Creed", "Chanel", "Louis Vuitton", "Свежий"];

export function SearchView() {
  const reduce = useReducedMotion();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // запрос из адреса (?q=) — при открытии страницы
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("q");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- адрес читаем только в браузере (статический экспорт)
    if (v) setQ(v);
    input.current?.focus({ preventScroll: true });
  }, []);

  // адрес следует за запросом, не засоряя историю
  useEffect(() => {
    const t = window.setTimeout(() => {
      const url = new URL(window.location.href);
      if (q.trim()) url.searchParams.set("q", q.trim());
      else url.searchParams.delete("q");
      window.history.replaceState(window.history.state, "", url);
    }, 300);
    return () => window.clearTimeout(t);
  }, [q]);

  // все ароматы: из кода и новые из админки
  const all = useAllAromas();
  const rows = useMemo(() => all.map(toRow), [all]);
  const dq = useDeferredValue(q);
  // что ищут — в аналитику (после паузы в наборе)
  useEffect(() => {
    const t = dq.trim();
    if (t.length < 2) return;
    const id = window.setTimeout(() => track("search", t.toLowerCase()), 1500);
    return () => window.clearTimeout(id);
  }, [dq]);
  const found = useMemo(() => {
    const qw = words(norm(dq));
    if (!qw.length) return null;
    return rows.map((r) => ({ r, s: score(r, qw) }))
      .filter((x) => x.s > 0)
      .sort((x, y) => y.s - x.s || x.r.a.brand.localeCompare(y.r.a.brand, "en"))
      .map((x) => x.r.a);
  }, [dq, rows]);

  return (
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
      <header className="mx-auto max-w-[46rem] text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft">Бренд, аромат или нота</p>
        <h1 className="mt-4 font-serif text-[clamp(2.4rem,5vw,3.8rem)] font-light leading-[1.05] text-ink">Поиск</h1>

        <form role="search" onSubmit={(e) => e.preventDefault()} className="relative mt-9">
          <label htmlFor="q" className="sr-only">
            Найти аромат
          </label>
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-5 top-1/2 z-10 size-5 -translate-y-1/2 text-gold" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 4.5 4.5" />
          </svg>
          <input
            ref={input}
            id="q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQ("")}
            placeholder="Например: Creed, роза, ваниль"
            autoComplete="off"
            enterKeyHint="search"
            className="h-16 w-full rounded-full bg-card/90 pl-14 pr-14 text-[17px] text-ink shadow-[0_24px_50px_-34px_rgba(80,55,20,0.55)] ring-1 ring-ink/12 outline-none! backdrop-blur-md transition-shadow placeholder:text-soft/70 focus:ring-2 focus:ring-gold [&::-webkit-search-cancel-button]:hidden"
          />
          <AnimatePresence>
            {q && (
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.2 }}
                onClick={() => {
                  setQ("");
                  input.current?.focus();
                }}
                aria-label="Очистить поиск"
                className="absolute right-2.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-soft transition-colors hover:text-ink"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </motion.button>
            )}
          </AnimatePresence>
        </form>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {HINTS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setQ(h)}
              className={`min-h-10 rounded-full px-4 text-[13px] ring-1 transition-colors ${
                norm(q.trim()) === norm(h) ? "bg-ink text-night ring-ink" : "bg-card/60 text-ink ring-ink/12 hover:text-gold hover:ring-gold/50"
              }`}
            >
              {h}
            </button>
          ))}
        </div>
      </header>

      <section aria-live="polite" aria-label="Результаты поиска" className="mt-14 sm:mt-16">
        {found === null ? (
          <Popular />
        ) : found.length ? (
          <>
            <p className="text-center text-[11px] font-medium uppercase tracking-[0.26em] text-soft">
              Найдено {found.length} {plural(found.length)}
            </p>
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5">
              <AnimatePresence initial={false} mode="popLayout">
                {found.map((a, i) => (
                  <motion.li
                    key={a.slug}
                    layout={!reduce}
                    initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={{ duration: 0.45, ease: EASE, delay: Math.min(i, 8) * 0.03 }}
                  >
                    <AromaCard a={a} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </>
        ) : (
          <div className="mx-auto max-w-[30rem] text-center">
            <p className="font-serif text-[1.6rem] leading-snug">Ничего не нашли по «{q.trim()}»</p>
            <p className="mt-3 text-[15px] leading-relaxed text-soft">
              Проверьте написание или спросите нас в Telegram — привезём аромат под заказ.
            </p>
            <a
              href="https://t.me/Maisondemari"
              target="_blank"
              rel="noopener"
              className="mt-7 inline-flex h-12 items-center rounded-full bg-ink px-8 text-[11px] font-medium uppercase tracking-[0.26em] text-night transition-opacity hover:opacity-90"
            >
              Спросить в Telegram
            </a>
          </div>
        )}
      </section>
    </div>
  );
}

/** пока ничего не ввели — новинки бутика */
function Popular() {
  const all = useAllAromas();
  // новые из админки — первыми, дальше последние по посту в Telegram
  const list = useMemo(() => [...all].sort((a, b) => Number(!!b.extra) - Number(!!a.extra) || b.post - a.post).slice(0, 10), [all]);
  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-serif text-[1.6rem] leading-none">Новинки</h2>
        <Link href="/aromaty/" className="text-[11px] font-medium uppercase tracking-[0.24em] text-gold underline-offset-4 hover:underline">
          Все ароматы
        </Link>
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5">
        {list.map((a) => (
          <li key={a.slug}>
            <AromaCard a={a} />
          </li>
        ))}
      </ul>
    </>
  );
}
