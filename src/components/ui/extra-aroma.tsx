"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cart, cartPanel, sum, useCart } from "@/lib/cart";
import { track, useAllAromas } from "@/lib/live";
import { FavHeart } from "./fav-heart";

/**
 * Страница нового аромата из админки (/aromat/?s=slug): сайт статический, своей страницы у такого аромата нет —
 * данные приходят из базы в браузере. Фото, бренд, название, описание, распив с ценами, «в корзину», избранное.
 */
const EASE = [0.22, 1, 0.36, 1] as const;
const noop = () => () => {};
const TG = "https://t.me/Maisondemari";

export function ExtraAroma() {
  const reduce = useReducedMotion();
  const slug = useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get("s") ?? "",
    () => "",
  );
  const all = useAllAromas();
  const a = all.find((x) => x.slug === slug && x.extra);
  const [v, setV] = useState(0);
  const items = useCart();

  useEffect(() => {
    if (a) track("view", a.slug);
  }, [a]);

  if (!a)
    return (
      <div className="mx-auto max-w-[30rem] px-5 text-center">
        <p className="font-serif text-[1.6rem] leading-snug text-ink">{slug ? "Загружаем аромат…" : "Аромат не найден"}</p>
        <Link href="/aromaty/" className="mt-6 inline-flex min-h-11 items-center text-[12px] text-soft underline decoration-ink/20 underline-offset-4 hover:text-ink">
          Ко всем ароматам
        </Link>
      </div>
    );

  const variants = a.variants ?? [];
  const variant = variants[v];
  const inCart = !!variant && items.some((i) => i.slug === a.slug && i.label === variant.label);

  return (
    <div className="mx-auto grid max-w-[1100px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
      <motion.div
        initial={{ opacity: 0, y: reduce ? 0 : 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE }}
        className="relative mx-auto aspect-[4/5] w-full max-w-[26rem] overflow-hidden rounded-t-[999px] rounded-b-3xl bg-card/80 ring-1 ring-ink/[0.07]"
      >
        {a.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.photo} alt={`${a.brand} ${a.name}`} className="absolute inset-0 size-full object-cover" />
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}>
        <Link href="/aromaty/" className="mb-8 inline-flex min-h-11 items-center text-[11px] font-medium uppercase tracking-[0.26em] text-soft transition-colors hover:text-ink">
          ← Ко всем ароматам
        </Link>
        <div className="flex items-center justify-between gap-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.36em] text-gold">{a.brand}</p>
          <FavHeart slug={a.slug} name={`${a.brand} ${a.name}`} className="-my-3" />
        </div>
        <h1 className="mt-3 font-serif text-[clamp(2.4rem,4.6vw,3.6rem)] leading-[1.02] text-ink">{a.name}</h1>
        {a.description.ru && <p className="mt-5 max-w-[36rem] text-[16px] leading-relaxed text-soft">{a.description.ru}</p>}

        {variants.length ? (
          <>
            <div className="mt-9 flex gap-8" role="radiogroup" aria-label="Объём распива">
              {variants.map((x, i) => (
                <button
                  key={x.label}
                  type="button"
                  role="radio"
                  aria-checked={i === v}
                  onClick={() => setV(i)}
                  className={`relative pb-2 text-left transition-colors ${i === v ? "text-ink" : "text-soft hover:text-ink"}`}
                >
                  <span className="block text-[10px] font-medium uppercase tracking-[0.26em]">Распив · {x.label}</span>
                  <span className="mt-1 block font-serif text-[22px] tabular-nums">{sum(x.price)}</span>
                  {i === v && <span className="absolute inset-x-0 bottom-0 h-px bg-gold" />}
                </button>
              ))}
            </div>
            {a.soldOut && !inCart ? (
              <a href={TG} target="_blank" rel="noopener" className="mt-8 inline-flex h-[52px] w-full items-center justify-center rounded-full text-[11px] font-medium uppercase tracking-[0.24em] text-soft ring-1 ring-ink/15 transition-colors hover:text-ink sm:w-auto sm:px-10">
                Нет в наличии · спросить
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (inCart) return cartPanel.open();
                  cart.add({ slug: a.slug, label: variant.label, price: variant.price, name: `${a.brand} — ${a.name}`, img: a.photo });
                  track("cart", a.slug);
                }}
                className={`group relative mt-8 h-[52px] w-full overflow-hidden rounded-full text-[11px] font-medium uppercase tracking-[0.28em] transition-colors duration-500 sm:w-auto sm:px-12 ${
                  inCart ? "text-gold ring-1 ring-gold/60" : "bg-ink text-night hover:text-ink"
                }`}
              >
                {!inCart && <span aria-hidden className="absolute inset-0 translate-y-full bg-[linear-gradient(180deg,#d4b072,#a57d3c)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0" />}
                <span className="relative">{inCart ? "В корзине · открыть" : `В корзину · ${sum(variant.price)}`}</span>
              </button>
            )}
          </>
        ) : (
          <a href={TG} target="_blank" rel="noopener" className="mt-9 inline-flex h-[52px] items-center rounded-full bg-ink px-9 text-[11px] font-medium uppercase tracking-[0.28em] text-night transition-opacity hover:opacity-90">
            Узнать цену в Telegram
          </a>
        )}
        {a.bottle && <p className="mt-5 font-serif text-[15px] italic text-soft">Полный флакон — <span className="not-italic text-ink/85">{a.bottle}</span></p>}
      </motion.div>
    </div>
  );
}
