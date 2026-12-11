"use client";

import { useMemo, useSyncExternalStore } from "react";
import { aromas, type AromaWithImages } from "@/data/aromas";
import { rest, supabaseEnabled } from "./supabase";

/**
 * Данные из админки на сайте (Supabase, таблицы mdm_*): правки цен и наличия, новые ароматы, уведомления.
 * Сайт статический: эти данные подтягиваются в браузере один раз за визит (кэш в sessionStorage на 5 минут).
 * Нет базы (ключи не заданы) или она недоступна — сайт работает как раньше, на данных из кода.
 * Здесь же — отправка заказа в базу и события для аналитики (без имён и телефонов).
 */

export type AromaRow = {
  slug: string;
  extra: boolean;
  brand: string | null;
  name: string | null;
  description: string | null;
  image: string | null;
  variants: { label: string; price: number }[] | null;
  bottle: string | null;
  sold_out: boolean;
  published: boolean;
  updated_by?: string | null;
  updated_at?: string | null;
};
export type NewsRow = {
  id: string;
  created_at: string;
  tag: string;
  title: string;
  text: string;
  img: string | null;
  href: string | null;
  published: boolean;
  updated_by?: string | null;
};

/** аромат с учётом админки: soldOut — «нет в наличии», photo — фото нового аромата, extra — его нет в коде */
export type LiveAroma = AromaWithImages & { soldOut?: boolean; photo?: string; extra?: boolean };

type Remote = { aromas: AromaRow[]; news: NewsRow[] };
const CACHE = "mdm-live";
const TTL = 5 * 60_000;
let data: Remote | null = null;
let started = false;
const subs = new Set<() => void>();

function load() {
  if (started || typeof window === "undefined" || !supabaseEnabled) return;
  started = true;
  try {
    const raw = window.sessionStorage.getItem(CACHE);
    if (raw) {
      const c = JSON.parse(raw) as { at: number; d: Remote };
      if (Date.now() - c.at < TTL) {
        data = c.d;
        return;
      }
    }
  } catch {
    /* нет кэша — грузим */
  }
  Promise.all([
    rest<AromaRow[]>("mdm_aromas?select=*&published=eq.true"),
    rest<NewsRow[]>("mdm_news?select=*&published=eq.true&order=created_at.desc&limit=30"),
  ])
    .then(([a, n]) => {
      data = { aromas: a ?? [], news: n ?? [] };
      try {
        window.sessionStorage.setItem(CACHE, JSON.stringify({ at: Date.now(), d: data }));
      } catch {
        /* без кэша */
      }
      subs.forEach((f) => f());
    })
    .catch(() => {
      /* база недоступна — остаёмся на данных из кода */
    });
}

/** после правки в админке — сайт в этой вкладке сразу видит новое */
export function dropLiveCache() {
  try {
    window.sessionStorage.removeItem(CACHE);
  } catch {
    /* ничего */
  }
  started = false;
  data = null;
  load();
}

function useRemote(): Remote | null {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      load();
      return () => subs.delete(f);
    },
    () => data,
    () => null,
  );
}

export function applyRow(a: AromaWithImages, o?: AromaRow): LiveAroma {
  if (!o) return a;
  const variants = o.variants?.length ? o.variants : a.variants;
  return {
    ...a,
    variants,
    price: variants?.length ? Math.min(...variants.map((v) => v.price)) : a.price,
    bottle: o.bottle ?? a.bottle,
    soldOut: o.sold_out,
  };
}

export function rowToAroma(o: AromaRow): LiveAroma {
  const variants = o.variants ?? [];
  return {
    slug: o.slug,
    brand: o.brand ?? "",
    name: o.name ?? o.slug,
    price: variants.length ? Math.min(...variants.map((v) => v.price)) : 0,
    variants: variants.length ? variants : undefined,
    bottle: o.bottle ?? undefined,
    ask: !variants.length,
    description: { ru: o.description ?? "", uz: o.description ?? "" },
    post: 0,
    images: o.image ? [o.image] : [],
    photo: o.image ?? undefined,
    soldOut: o.sold_out,
    extra: true,
  };
}

/** один аромат с правками из админки */
export function useLiveAroma<T extends AromaWithImages>(a: T): T & LiveAroma {
  const r = useRemote();
  return useMemo(() => {
    const o = r?.aromas.find((x) => x.slug === a.slug && !x.extra);
    return applyRow(a, o) as T & LiveAroma;
  }, [r, a]);
}

/** все ароматы: из кода (с правками) и новые из админки — для поиска и избранного */
export function useAllAromas(): LiveAroma[] {
  const r = useRemote();
  return useMemo(() => {
    const by = new Map((r?.aromas ?? []).map((x) => [x.slug, x]));
    const base = aromas.map((a) => applyRow(a, by.get(a.slug)));
    const known = new Set(aromas.map((a) => a.slug));
    const extra = (r?.aromas ?? []).filter((x) => x.extra && !known.has(x.slug)).map(rowToAroma);
    return [...extra, ...base];
  }, [r]);
}

/** уведомления из админки (новые сверху) */
export function useLiveNews(): NewsRow[] {
  return useRemote()?.news ?? [];
}

/* ---------- в базу ---------- */

/** событие для аналитики: открыли аромат, положили в корзину, в избранное, искали */
export function track(kind: "view" | "cart" | "fav" | "search", slug?: string) {
  if (!supabaseEnabled) return;
  rest("mdm_events", { method: "POST", body: JSON.stringify({ kind, slug: slug?.slice(0, 120) ?? null }), headers: { Prefer: "return=minimal" } }).catch(() => {});
}

export type OrderItem = { slug: string; name: string; label: string; qty: number; price: number };

/** заказ из корзины — в базу (админка → Заказы). Telegram остаётся главным каналом: ошибка базы заказ не ломает */
export function submitOrder(o: { code: string; name: string; phone: string; address: string; comment: string; items: OrderItem[]; total: number }) {
  if (!supabaseEnabled) return Promise.resolve(false);
  return rest("mdm_orders", {
    method: "POST",
    body: JSON.stringify({ ...o, address: o.address || null, comment: o.comment || null, status: "new" }),
    headers: { Prefer: "return=minimal" },
  })
    .then(() => true)
    .catch(() => false);
}

/** номер заказа: MDM-ГГММДД-XXXX — им удобно найти заказ в админке */
export function orderCode(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `MDM-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`;
}

/** slug → аромат с правками: для списков (полки, витрина) */
export function useLiveMap(): Map<string, LiveAroma> {
  const all = useAllAromas();
  return useMemo(() => new Map(all.map((a) => [a.slug, a])), [all]);
}
