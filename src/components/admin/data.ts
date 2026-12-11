"use client";

import { aromas } from "@/data/aromas";
import type { AromaRow, NewsRow, OrderItem } from "@/lib/live";
import { rest, upload } from "@/lib/supabase";

/**
 * Данные админки: заказы, правки ароматов, уведомления, события аналитики.
 * Api — настоящая база (Supabase, таблицы mdm_*) или демо (примерные данные в памяти — пока база не подключена).
 */

export type OrderStatus = "new" | "confirmed" | "ready" | "done" | "cancelled";
export type Order = {
  id: number;
  created_at: string;
  code: string | null;
  name: string;
  phone: string;
  address: string | null;
  comment: string | null;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  note: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
};
export type Event = { created_at: string; kind: "view" | "cart" | "fav" | "search"; slug: string | null };

export const ORDER_STATUS: Record<OrderStatus, { label: string; dot: string }> = {
  new: { label: "Новый", dot: "#a87a2e" },
  confirmed: { label: "Подтверждён", dot: "#c08a3e" },
  ready: { label: "Собран", dot: "#5b7fa6" },
  done: { label: "Выдан", dot: "#4f8a5b" },
  cancelled: { label: "Отменён", dot: "#9b948c" },
};

export type Api = {
  demo: boolean;
  orders(): Promise<Order[]>;
  updateOrder(id: number, patch: Partial<Pick<Order, "status" | "note">>): Promise<void>;
  aromaRows(): Promise<AromaRow[]>;
  saveAroma(row: Partial<AromaRow> & { slug: string }): Promise<void>;
  deleteAroma(slug: string): Promise<void>;
  news(): Promise<NewsRow[]>;
  saveNews(row: Partial<NewsRow>): Promise<void>;
  deleteNews(id: string): Promise<void>;
  events(sinceIso: string): Promise<Event[]>;
  upload(file: File, folder: string): Promise<string>;
};

export function liveApi(token: string): Api {
  const r = <T>(path: string, init: RequestInit = {}) => rest<T>(path, { ...init, token });
  return {
    demo: false,
    orders: () => r<Order[]>("mdm_orders?select=*&order=created_at.desc&limit=500"),
    updateOrder: (id, patch) => r(`mdm_orders?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(patch), headers: { Prefer: "return=minimal" } }),
    aromaRows: () => r<AromaRow[]>("mdm_aromas?select=*"),
    saveAroma: (row) =>
      r("mdm_aromas?on_conflict=slug", { method: "POST", body: JSON.stringify(row), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } }),
    deleteAroma: (slug) => r(`mdm_aromas?slug=eq.${encodeURIComponent(slug)}`, { method: "DELETE" }),
    news: () => r<NewsRow[]>("mdm_news?select=*&order=created_at.desc"),
    saveNews: (row) =>
      row.id
        ? r(`mdm_news?id=eq.${row.id}`, { method: "PATCH", body: JSON.stringify(row), headers: { Prefer: "return=minimal" } })
        : r("mdm_news", { method: "POST", body: JSON.stringify(row), headers: { Prefer: "return=minimal" } }),
    deleteNews: (id) => r(`mdm_news?id=eq.${id}`, { method: "DELETE" }),
    events: (since) => r<Event[]>(`mdm_events?select=created_at,kind,slug&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=20000`),
    upload: (file, folder) => upload(file, token, folder),
  };
}

/* ---------- демо: правдоподобные примерные данные, ничего не сохраняется ---------- */

const NAMES = ["Дилфуза", "Азиз", "Камила", "Шахзод", "Нигора", "Тимур", "Мадина", "Жасур", "Лола", "Рустам", "Севинч", "Бехруз"];
const STREETS = ["Чиланзар, 9 кв.", "Юнусабад, 4", "Мирзо-Улугбек, ул. Буюк Ипак Йули", "Яккасарай, ул. Шота Руставели", "Сергели, 7", "Шайхантахур, ул. Навои"];

function rnd(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function demoApi(): Api {
  const R = rnd(42);
  const now = Date.now();
  const sellable = aromas.filter((a) => a.variants?.length);
  let orders: Order[] = Array.from({ length: 64 }, (_, k) => {
    const at = new Date(now - Math.floor(R() * 21 * 864e5) - k * 6e4);
    const items: OrderItem[] = Array.from({ length: 1 + Math.floor(R() * 3) }, () => {
      const a = sellable[Math.floor(R() * sellable.length)];
      const v = a.variants![Math.floor(R() * a.variants!.length)];
      return { slug: a.slug, name: `${a.brand} — ${a.name}`, label: v.label, qty: 1 + Math.floor(R() * 2), price: v.price };
    });
    const age = (now - at.getTime()) / 864e5;
    const status: OrderStatus = age < 1 ? (R() < 0.6 ? "new" : "confirmed") : age < 3 ? (R() < 0.5 ? "ready" : "confirmed") : R() < 0.88 ? "done" : "cancelled";
    const d = at;
    const p = (n: number) => String(n).padStart(2, "0");
    return {
      id: 1000 + k,
      created_at: at.toISOString(),
      code: `MDM-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${1000 + Math.floor(R() * 9000)}`,
      name: NAMES[Math.floor(R() * NAMES.length)],
      phone: `+998 9${Math.floor(R() * 10)} ${100 + Math.floor(R() * 900)} ${10 + Math.floor(R() * 90)} ${10 + Math.floor(R() * 90)}`,
      address: STREETS[Math.floor(R() * STREETS.length)],
      comment: R() < 0.25 ? "Позвонить за час до доставки" : null,
      items,
      total: items.reduce((s, i) => s + i.price * i.qty, 0),
      status,
      note: null,
    };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  let rows: AromaRow[] = [];
  let news: NewsRow[] = [
    { id: "demo-1", created_at: new Date(now - 2 * 864e5).toISOString(), tag: "Акция", title: "−10% на второй распив", text: "До конца недели: второй распив в заказе — со скидкой 10%.", img: null, href: "https://t.me/Maisondemari", published: true },
  ];
  const events: Event[] = [];
  for (let k = 0; k < 900; k++) {
    const a = aromas[Math.floor(Math.pow(R(), 1.6) * aromas.length)];
    const x = R();
    events.push({ created_at: new Date(now - Math.floor(R() * 30 * 864e5)).toISOString(), kind: x < 0.72 ? "view" : x < 0.86 ? "cart" : x < 0.95 ? "fav" : "search", slug: x >= 0.95 ? ["роза", "ваниль", "creed", "табак", "уд"][Math.floor(R() * 5)] : a.slug });
  }
  const wait = <T>(v: T) => new Promise<T>((res) => setTimeout(() => res(structuredClone(v)), 120));
  return {
    demo: true,
    orders: () => wait(orders),
    updateOrder: async (id, patch) => {
      orders = orders.map((o) => (o.id === id ? { ...o, ...patch, updated_by: "Демо", updated_at: new Date().toISOString() } : o));
    },
    aromaRows: () => wait(rows),
    saveAroma: async (row) => {
      const cur = rows.find((x) => x.slug === row.slug);
      const base: AromaRow = { slug: row.slug, extra: false, brand: null, name: null, description: null, image: null, variants: null, bottle: null, sold_out: false, published: true };
      rows = [...rows.filter((x) => x.slug !== row.slug), { ...base, ...cur, ...row, updated_by: "Демо", updated_at: new Date().toISOString() }];
    },
    deleteAroma: async (slug) => {
      rows = rows.filter((x) => x.slug !== slug);
    },
    news: () => wait(news),
    saveNews: async (row) => {
      if (row.id) news = news.map((n) => (n.id === row.id ? { ...n, ...row } : n));
      else news = [{ id: `demo-${Date.now()}`, created_at: new Date().toISOString(), tag: "Новость", title: "", text: "", img: null, href: null, published: true, ...row } as NewsRow, ...news];
    },
    deleteNews: async (id) => {
      news = news.filter((n) => n.id !== id);
    },
    events: (since) => wait(events.filter((e) => e.created_at >= since)),
    upload: async (file) => URL.createObjectURL(file),
  };
}

/** короткий slug из бренда и названия: «Creed Aventus» → creed-aventus */
export function slugify(s: string) {
  const map: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ы: "y", э: "e", ю: "yu", я: "ya" };
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split("")
    .map((c) => map[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const sumFmt = (n: number) => n.toLocaleString("ru-RU").replace(/ /g, " ") + " сум";
export const dateFmt = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
