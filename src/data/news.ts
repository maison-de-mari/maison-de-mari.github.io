import { aromas } from "./aromas";
import { photoSrc } from "./photos";

/**
 * Уведомления (колокольчик в шапке): новости бутика и новинки.
 * NEWS — новости и акции вручную: новая запись сверху, id не меняем (по нему помним, что уже прочитано).
 * Новинки добавляются сами — последние ароматы по номеру поста в Telegram-канале.
 */
export type News = {
  id: string;
  title: string;
  text: string;
  /** картинка справа (путь от корня сайта) */
  img?: string;
  /** куда ведёт: страница сайта или внешняя ссылка */
  href: string;
  /** подпись над заголовком: «Новинка», «Акция»… */
  tag: string;
};

const NEWS: News[] = [
  // { id: "sale-2026-12", tag: "Акция", title: "…", text: "…", img: "/…", href: "https://t.me/Maisondemari/…" },
];

const ARRIVALS = 8;

const arrivals: News[] = [...aromas]
  .sort((a, b) => b.post - a.post)
  .slice(0, ARRIVALS)
  .map((a) => ({
    id: `new-${a.slug}`,
    tag: "Новинка",
    title: `${a.brand} — ${a.name}`,
    text: a.description.ru,
    img: photoSrc(a.slug),
    href: `/aromaty/${a.slug}/`,
  }));

export const news: News[] = [...NEWS, ...arrivals];
