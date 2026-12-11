"use client";

import { motion } from "framer-motion";
import { favorites, useFavorites } from "@/lib/saved";
import { track } from "@/lib/live";
import { HeartIcon } from "./site-nav";

/** Сердце «в избранное» — на карточке аромата и в окне аромата. Отложенные ароматы — на странице /izbrannoe */
export function FavHeart({ slug, name, className = "" }: { slug: string; name: string; className?: string }) {
  const on = useFavorites().includes(slug);
  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!on) track("fav", slug);
        favorites.toggle(slug);
      }}
      whileTap={{ scale: 0.86 }}
      aria-pressed={on}
      aria-label={on ? `Убрать ${name} из избранного` : `Добавить ${name} в избранное`}
      className={`grid size-11 place-items-center rounded-full bg-card/90 shadow-[0_10px_24px_-14px_rgba(70,45,20,0.5)] ring-1 backdrop-blur-md transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
        on ? "text-gold ring-gold/50" : "text-ink/70 ring-ink/10 hover:text-gold"
      } ${className}`}
    >
      <motion.span key={on ? "on" : "off"} initial={on ? { scale: 0.5 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 14 }} className="grid">
        <HeartIcon filled={on} className="size-[17px]" />
      </motion.span>
    </motion.button>
  );
}
