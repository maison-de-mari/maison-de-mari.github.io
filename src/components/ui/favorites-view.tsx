"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useLiveMap, type LiveAroma } from "@/lib/live";
import { favorites, useFavorites } from "@/lib/saved";
import { AromaCard, plural } from "./aroma-card";
import { HeartIcon } from "./site-nav";

/**
 * Избранное (/izbrannoe): ароматы, отложенные сердцем на карточках, — в этом браузере, без входа.
 * Новые — первыми; сердце на карточке убирает аромат прямо отсюда.
 */
const EASE = [0.22, 1, 0.36, 1] as const;
const noop = () => () => {};

export function FavoritesView() {
  const reduce = useReducedMotion();
  const slugs = useFavorites();
  // до гидрации список не знаем (он в браузере) — не мигаем «пусто»
  const client = useSyncExternalStore(noop, () => true, () => false);
  const live = useLiveMap();
  const list = slugs.map((s) => live.get(s)).filter((a): a is LiveAroma => !!a);

  return (
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
      <header className="text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.32em] text-soft">{client && list.length ? `${list.length} ${plural(list.length)}` : "Отложенные ароматы"}</p>
        <h1 className="mt-4 font-serif text-[clamp(2.4rem,5vw,3.8rem)] font-light leading-[1.05] text-ink">Избранное</h1>
      </header>

      {!client ? null : list.length ? (
        <>
          <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 sm:mt-16 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5">
            <AnimatePresence initial={false} mode="popLayout">
              {list.map((a) => (
                <motion.li
                  key={a.slug}
                  layout={!reduce}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: reduce ? 1 : 0.94, transition: { duration: 0.25 } }}
                  transition={{ duration: 0.4, ease: EASE }}
                >
                  <AromaCard a={a} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="mt-14 flex justify-center">
            <button
              type="button"
              onClick={() => favorites.clear()}
              className="min-h-11 text-[12px] text-soft underline decoration-ink/20 underline-offset-4 transition-colors hover:text-ink"
            >
              Очистить избранное
            </button>
          </div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mx-auto mt-14 flex max-w-[30rem] flex-col items-center text-center"
        >
          <span className="grid size-20 place-items-center rounded-full bg-card/80 text-gold ring-1 ring-gold/30">
            <HeartIcon className="size-8" />
          </span>
          <p className="mt-6 font-serif text-[1.6rem] leading-snug">Здесь пока пусто</p>
          <p className="mt-3 text-[15px] leading-relaxed text-soft">Нажмите на сердце на карточке аромата — он появится здесь, чтобы вернуться к нему позже.</p>
          <Link
            href="/aromaty/"
            className="mt-8 inline-flex h-12 items-center rounded-full bg-ink px-8 text-[11px] font-medium uppercase tracking-[0.26em] text-night transition-opacity hover:opacity-90"
          >
            Выбрать аромат
          </Link>
        </motion.div>
      )}
    </div>
  );
}
