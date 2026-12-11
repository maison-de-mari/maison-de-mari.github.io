"use client";

import { useSyncExternalStore } from "react";

/** Корзина распива: позиция = аромат + объём + количество. Хранится в localStorage этого браузера. */
/** name и img — у новых ароматов из админки (их нет в коде сайта) */
export type CartItem = { slug: string; label: string; price: number; qty: number; name?: string; img?: string };

const KEY = "mdm-cart";
const MAX = 9; // больше 9 одинаковых распивов — уже разговор с менеджером
const EMPTY: CartItem[] = [];
let items: CartItem[] = EMPTY;
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    // старые корзины были без количества — считаем по одному
    if (raw) items = (JSON.parse(raw) as Partial<CartItem>[]).map((i) => ({ ...(i as CartItem), qty: Math.max(1, Math.min(MAX, i.qty ?? 1)) }));
  } catch {
    items = EMPTY;
  }
}

function emit(next: CartItem[]) {
  items = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* приватный режим — корзина живёт до перезагрузки */
  }
  subs.forEach((f) => f());
}

const same = (i: CartItem, slug: string, label: string) => i.slug === slug && i.label === label;

export const cart = {
  has: (slug: string, label: string) => (load(), items.some((i) => same(i, slug, label))),
  /** положить (или добавить к уже лежащему) */
  add(item: Omit<CartItem, "qty">, qty = 1) {
    load();
    const cur = items.find((i) => same(i, item.slug, item.label));
    emit(cur ? items.map((i) => (i === cur ? { ...i, qty: Math.min(MAX, i.qty + qty) } : i)) : [...items, { ...item, qty: Math.min(MAX, qty) }]);
  },
  /** кнопка «в корзину / убрать» в витрине */
  toggle(item: Omit<CartItem, "qty">) {
    load();
    if (cart.has(item.slug, item.label)) cart.remove(item.slug, item.label);
    else cart.add(item);
  },
  setQty(slug: string, label: string, qty: number) {
    load();
    emit(items.map((i) => (same(i, slug, label) ? { ...i, qty: Math.max(1, Math.min(MAX, qty)) } : i)));
  },
  remove(slug: string, label: string) {
    load();
    emit(items.filter((i) => !same(i, slug, label)));
  },
  clear() {
    emit(EMPTY);
  },
  max: MAX,
};

export function useCart() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => {
      load();
      return items;
    },
    () => EMPTY,
  );
}

/** сколько флакончиков всего (с учётом количества) */
export const countOf = (list: CartItem[]) => list.reduce((s, i) => s + i.qty, 0);
export const totalOf = (list: CartItem[]) => list.reduce((s, i) => s + i.price * i.qty, 0);

export const sum = (n: number) => n.toLocaleString("ru-RU").replace(/ /g, " ") + " сум";

/* --- панель корзины: открыта или нет (одна на весь сайт) --- */
let open = false;
const openSubs = new Set<() => void>();
export const cartPanel = {
  open() {
    open = true;
    openSubs.forEach((f) => f());
  },
  close() {
    open = false;
    openSubs.forEach((f) => f());
  },
};
export function useCartOpen() {
  return useSyncExternalStore(
    (f) => {
      openSubs.add(f);
      return () => openSubs.delete(f);
    },
    () => open,
    () => false,
  );
}
