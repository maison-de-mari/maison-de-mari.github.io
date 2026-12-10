"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { cartPanel, countOf, useCart } from "@/lib/cart";

/**
 * Шапка сайта — закреплена сверху: слева логотип, рядом разделы, справа корзина.
 * Наверху страницы шапка прозрачная, при прокрутке — бумажная подложка с размытием и тонкой золотой линией.
 * Компьютер и планшет (≥ 768 px): разделы строкой рядом с логотипом, текущий — золотой с чертой снизу.
 * Телефон: разделы — в меню по кнопке (их будет больше, в строку не поместятся).
 * Новый раздел — просто строка в SECTIONS.
 */
const SECTIONS: { href: string; label: string; match: (p: string) => boolean }[] = [
  { href: "/", label: "Главная", match: (p) => p === "/" },
  { href: "/vitrina/", label: "Витрина", match: (p) => p.startsWith("/vitrina") },
  { href: "/aromaty/", label: "Ароматы", match: (p) => p.startsWith("/aromaty") },
];

const EASE = [0.22, 1, 0.36, 1] as const;

export function SiteNav() {
  const path = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  // меню закрывается при переходе на другую страницу
  const [seenPath, setSeenPath] = useState(path);
  if (seenPath !== path) {
    setSeenPath(path);
    setOpen(false);
  }

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const solid = scrolled || open;

  return (
    <header className="fixed inset-x-0 top-0 z-40">
      {/* подложка: прозрачно наверху, бумага с размытием при прокрутке */}
      <div
        aria-hidden
        className={`absolute inset-0 border-b bg-paper/80 backdrop-blur-md transition-[opacity,border-color] duration-500 ${solid ? "border-gold/25 opacity-100" : "border-transparent opacity-0"}`}
      />
      <div className="relative mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-4 sm:h-20 sm:px-8">
        <Link href="/" className="shrink-0 font-script text-[1.55rem] leading-none text-gold sm:text-[2rem]">
          Maison De Mari
        </Link>

        {/* разделы рядом с логотипом */}
        <nav aria-label="Разделы сайта" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {SECTIONS.map((s) => {
              const on = s.match(path);
              return (
                <li key={s.href}>
                  <Link
                    href={s.href}
                    aria-current={on ? "page" : undefined}
                    className={`group relative inline-flex h-11 items-center px-3.5 text-[11px] font-medium uppercase tracking-[0.24em] transition-colors duration-300 ${on ? "text-gold" : "text-ink hover:text-gold"}`}
                  >
                    {s.label}
                    <span
                      aria-hidden
                      className={`absolute inset-x-3.5 bottom-2 h-px origin-left bg-gold transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${on ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"}`}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <CartButton />
          {/* телефон: кнопка меню */}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Закрыть меню" : "Открыть меню"}
            className="grid size-11 place-items-center rounded-full bg-card/85 text-ink ring-1 ring-ink/15 backdrop-blur-md md:hidden"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <motion.path animate={{ d: open ? "M6 6l12 12" : "M4 8h16" }} transition={{ duration: 0.3, ease: EASE }} />
              <motion.path animate={{ d: open ? "M6 18L18 6" : "M4 16h16" }} transition={{ duration: 0.3, ease: EASE }} />
            </svg>
          </button>
        </div>
      </div>

      {/* телефон: меню разделов */}
      <AnimatePresence>
        {open && (
          <motion.nav
            id="site-menu"
            aria-label="Разделы сайта"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }}
            transition={{ duration: 0.35, ease: EASE }}
            className="relative border-b border-gold/25 bg-paper/95 backdrop-blur-md md:hidden"
          >
            <ul className="px-4 pb-4 pt-1">
              {SECTIONS.map((s) => {
                const on = s.match(path);
                return (
                  <li key={s.href} className="border-t border-ink/10 first:border-t-0">
                    <Link
                      href={s.href}
                      onClick={() => setOpen(false)}
                      aria-current={on ? "page" : undefined}
                      className={`flex h-14 items-center justify-between font-serif text-[22px] ${on ? "text-gold" : "text-ink"}`}
                    >
                      {s.label}
                      {on && <span aria-hidden className="size-1.5 rounded-full bg-gold" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

/** число в корзине: подпрыгивает и перелистывается, когда меняется */
function Count({ n }: { n: number }) {
  return (
    <span className="relative grid h-7 min-w-7 place-items-center overflow-hidden rounded-full bg-gold px-2 text-xs font-semibold tracking-normal text-night tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={n}
          initial={{ y: "110%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-110%", opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.2, 0.9, 0.3, 1.2] }}
        >
          {n}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** корзина: круглая кнопка с сумкой, число — золотым кружком на уголке */
function CartButton() {
  const n = countOf(useCart());
  return (
    <motion.button
      type="button"
      onClick={() => cartPanel.open()}
      key={n}
      initial={false}
      animate={n ? { y: [0, -4, 1, 0] } : undefined}
      transition={{ duration: 0.6, ease: [0.3, 1.6, 0.5, 1] }}
      aria-label={`Открыть корзину: ${n}`}
      aria-haspopup="dialog"
      className="relative grid size-11 place-items-center rounded-full bg-card/85 shadow-[0_14px_30px_-18px_rgba(70,45,20,0.45)] ring-1 ring-ink/15 backdrop-blur-md transition-colors hover:ring-gold/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 8h12l-1 12H7L6 8Z" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      </svg>
      <span className="absolute -right-1.5 -top-1.5 scale-[0.8]">
        <Count n={n} />
      </span>
    </motion.button>
  );
}

export default SiteNav;
