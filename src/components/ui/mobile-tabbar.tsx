"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { countOf, useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/saved";
import { HeartIcon } from "./site-nav";

/**
 * Телефон и планшет (уже 768 px): нижняя панель вкладок, как в приложении, под большим пальцем.
 * Пять вкладок: главная, ароматы, поиск, избранное, корзина (у двух последних — число).
 * Витрина и админка — в меню шапки. На компьютере панели нет: там всё в шапке.
 * Высота панели — переменная --tabbar (globals.css): на неё у страницы запас снизу.
 */

type Tab = { href: string; label: string; match: (p: string) => boolean; icon: (on: boolean) => React.ReactNode };

const svg = "size-[22px]";
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const TABS: Tab[] = [
  {
    href: "/",
    label: "Главная",
    match: (p) => p === "/",
    icon: () => (
      <svg aria-hidden viewBox="0 0 24 24" className={svg} {...stroke}>
        <path d="M4 10.5 12 4l8 6.5" />
        <path d="M6 9v10.5h12V9" />
        <path d="M10 19.5v-5h4v5" />
      </svg>
    ),
  },
  {
    href: "/aromaty/",
    label: "Ароматы",
    match: (p) => p.startsWith("/aromaty") || p.startsWith("/aromat/") || p.startsWith("/vitrina"),
    icon: () => (
      // флакон: крышка, горлышко, корпус
      <svg aria-hidden viewBox="0 0 24 24" className={svg} {...stroke}>
        <rect x="9.5" y="3" width="5" height="3.5" rx="0.8" />
        <path d="M10.5 6.5v2M13.5 6.5v2" />
        <rect x="6" y="8.5" width="12" height="12.5" rx="3" />
        <path d="M9 13.5h6" />
      </svg>
    ),
  },
  {
    href: "/poisk/",
    label: "Поиск",
    match: (p) => p.startsWith("/poisk"),
    icon: () => (
      <svg aria-hidden viewBox="0 0 24 24" className={svg} {...stroke}>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </svg>
    ),
  },
  {
    href: "/izbrannoe/",
    label: "Избранное",
    match: (p) => p.startsWith("/izbrannoe"),
    icon: (on) => <HeartIcon filled={on} className={svg} />,
  },
  {
    href: "/korzina/",
    label: "Корзина",
    match: (p) => p.startsWith("/korzina"),
    icon: () => (
      <svg aria-hidden viewBox="0 0 24 24" className={svg} {...stroke}>
        <path d="M6 8h12l-1 12H7L6 8Z" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      </svg>
    ),
  },
];

export function MobileTabBar() {
  const path = usePathname() ?? "/";
  const cart = countOf(useCart());
  const favs = useFavorites().length;
  const reduce = useReducedMotion();

  // в админке — своя навигация
  if (path.startsWith("/admin")) return null;

  const count = (href: string) => (href === "/korzina/" ? cart : href === "/izbrannoe/" ? favs : 0);

  return (
    <nav
      aria-label="Быстрые разделы"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/25 bg-paper/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_40px_-28px_rgba(70,45,20,0.45)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-xl grid-cols-5">
        {TABS.map((t) => {
          const on = t.match(path);
          const n = count(t.href);
          return (
            <li key={t.href} className="relative">
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                aria-label={n ? `${t.label}: ${n}` : undefined}
                className={`group relative flex h-full flex-col items-center justify-center gap-1 outline-none transition-colors duration-300 focus-visible:text-gold ${on ? "text-gold" : "text-ink/75 active:text-ink"}`}
              >
                {/* золотая черта над активной вкладкой — переезжает к новой */}
                {on && (
                  <motion.span
                    layoutId="tabbar-line"
                    aria-hidden
                    className="absolute inset-x-[30%] top-0 h-[2px] rounded-full bg-gold"
                    transition={reduce ? { duration: 0 } : { type: "spring", bounce: 0.2, duration: 0.5 }}
                  />
                )}
                <motion.span whileTap={reduce ? undefined : { scale: 0.88 }} transition={{ duration: 0.15 }} className="relative grid place-items-center">
                  {t.icon(on || (t.href === "/izbrannoe/" && favs > 0))}
                  <AnimatePresence initial={false}>
                    {n > 0 && (
                      <motion.span
                        key={n}
                        initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.4, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.2, 0.9, 0.3, 1.2] }}
                        aria-hidden
                        className="absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 text-[10px] font-semibold leading-none text-night tabular-nums ring-2 ring-paper"
                      >
                        {n}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.span>
                <span className="text-[11px] leading-none tracking-[0.02em]">{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default MobileTabBar;
