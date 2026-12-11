"use client";

import { useSyncExternalStore } from "react";

/**
 * Небольшие списки, которые помнит браузер (localStorage): избранные ароматы и прочитанные уведомления.
 * Как корзина (lib/cart.ts): одно хранилище на сайт, все кнопки и страницы видят изменения сразу.
 */
const EMPTY: string[] = [];

function savedList(key: string) {
  let items: string[] = EMPTY;
  let loaded = false;
  const subs = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) items = (JSON.parse(raw) as unknown[]).filter((x): x is string => typeof x === "string");
    } catch {
      items = EMPTY;
    }
  };
  const emit = (next: string[]) => {
    items = next;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* приватный режим — список живёт до перезагрузки */
    }
    subs.forEach((f) => f());
  };
  // из другой вкладки — тоже обновляем
  if (typeof window !== "undefined")
    window.addEventListener("storage", (e) => {
      if (e.key !== key) return;
      loaded = false;
      items = EMPTY;
      load();
      subs.forEach((f) => f());
    });

  return {
    has: (id: string) => (load(), items.includes(id)),
    toggle(id: string) {
      load();
      emit(items.includes(id) ? items.filter((x) => x !== id) : [id, ...items]);
    },
    add(ids: string[]) {
      load();
      const fresh = ids.filter((id) => !items.includes(id));
      if (fresh.length) emit([...fresh, ...items]);
    },
    remove(id: string) {
      load();
      emit(items.filter((x) => x !== id));
    },
    clear: () => emit(EMPTY),
    useList() {
      return useSyncExternalStore(
        (f) => {
          subs.add(f);
          return () => subs.delete(f);
        },
        () => (load(), items),
        () => EMPTY,
      );
    },
  };
}

/** избранные ароматы (slug), новые — первыми */
export const favorites = savedList("mdm-favorites");
export const useFavorites = () => favorites.useList();

/** прочитанные уведомления (id из data/news.ts) */
export const seenNews = savedList("mdm-news-seen");
export const useSeenNews = () => seenNews.useList();
