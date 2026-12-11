"use client";

import { useMemo, useState } from "react";
import { ORDER_STATUS, sumFmt, type Event, type Order } from "./data";

/**
 * Дашборд: показатели (сегодня, 7 дней, новые заказы, средний чек), выручка по дням (14 дней),
 * что покупают (по заказам) и что смотрят (открытия ароматов, корзина, избранное), что ищут.
 * Выручка — по заказам без отменённых. Цвет данных — одно золото (#a87a2e, проверено на контраст), текст — чернила.
 */
const MARK = "#a87a2e";
const DAY = 864e5;
const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function Dashboard({ orders, events, names, onOpenOrders }: { orders: Order[]; events: Event[]; names: Map<string, string>; onOpenOrders: () => void }) {
  // «сегодня» — на момент открытия дашборда
  const [now] = useState(() => Date.now());
  const d = useMemo(() => {
    const live = orders.filter((o) => o.status !== "cancelled");
    const today = startOfDay(now);
    const at = (o: Order) => new Date(o.created_at).getTime();
    const sumOf = (list: Order[]) => list.reduce((s, o) => s + o.total, 0);
    const todayList = live.filter((o) => at(o) >= today);
    const week = live.filter((o) => at(o) >= today - 6 * DAY);
    const prevWeek = live.filter((o) => at(o) >= today - 13 * DAY && at(o) < today - 6 * DAY);
    const days = Array.from({ length: 14 }, (_, k) => {
      const from = today - (13 - k) * DAY;
      const list = live.filter((o) => at(o) >= from && at(o) < from + DAY);
      return { from, revenue: sumOf(list), count: list.length };
    });
    // что покупают — за 30 дней, по количеству распивов
    const sold = new Map<string, { qty: number; revenue: number }>();
    live
      .filter((o) => at(o) >= today - 29 * DAY)
      .forEach((o) =>
        o.items.forEach((i) => {
          const c = sold.get(i.slug) ?? { qty: 0, revenue: 0 };
          c.qty += i.qty;
          c.revenue += i.qty * i.price;
          sold.set(i.slug, c);
        }),
      );
    const count = (kind: Event["kind"]) => {
      const m = new Map<string, number>();
      events.filter((e) => e.kind === kind && e.slug).forEach((e) => m.set(e.slug!, (m.get(e.slug!) ?? 0) + 1));
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    return {
      todayRevenue: sumOf(todayList),
      todayCount: todayList.length,
      weekRevenue: sumOf(week),
      prevWeekRevenue: sumOf(prevWeek),
      avg: week.length ? Math.round(sumOf(week) / week.length) : 0,
      fresh: orders.filter((o) => o.status === "new").length,
      days,
      sold: [...sold.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 8),
      views: count("view").slice(0, 8),
      carts: count("cart").length ? count("cart") : [],
      favs: count("fav"),
      searches: count("search").slice(0, 10),
      viewsTotal: events.filter((e) => e.kind === "view").length,
    };
  }, [orders, events, now]);

  const change = d.prevWeekRevenue ? Math.round(((d.weekRevenue - d.prevWeekRevenue) / d.prevWeekRevenue) * 100) : null;
  const name = (slug: string) => names.get(slug) ?? slug;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Tile label="Сегодня" value={sumFmt(d.todayRevenue)} note={`${d.todayCount} ${plural(d.todayCount, "заказ", "заказа", "заказов")}`} />
        <Tile label="За 7 дней" value={sumFmt(d.weekRevenue)} note={change === null ? "прошлой недели нет" : `${change >= 0 ? "+" : "−"}${Math.abs(change)}% к прошлой неделе`} />
        <Tile label="Новые заказы" value={String(d.fresh)} note="ждут подтверждения" onClick={onOpenOrders} />
        <Tile label="Средний чек" value={sumFmt(d.avg)} note="за 7 дней" />
      </div>

      <Card title="Выручка по дням" sub="14 дней, без отменённых заказов">
        <Columns days={d.days} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Что покупают" sub="30 дней, распивов в заказах">
          <Bars rows={d.sold.map(([slug, v]) => ({ label: name(slug), value: v.qty, note: sumFmt(v.revenue) }))} empty="Заказов пока нет" />
        </Card>
        <Card title="Что смотрят" sub={`30 дней, открытий аромата · всего ${d.viewsTotal}`}>
          <Bars rows={d.views.map(([slug, n]) => ({ label: name(slug), value: n }))} empty="Событий пока нет" />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Чаще в корзине и избранном" sub="30 дней">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.18em] text-soft">
                <th className="pb-2 font-medium">Аромат</th>
                <th className="pb-2 text-right font-medium">В корзину</th>
                <th className="pb-2 text-right font-medium">В избранное</th>
              </tr>
            </thead>
            <tbody>
              {[...new Set([...d.carts.slice(0, 6).map((x) => x[0]), ...d.favs.slice(0, 6).map((x) => x[0])])].slice(0, 8).map((slug) => (
                <tr key={slug} className="border-t border-ink/[0.07]">
                  <td className="py-2 pr-3">{name(slug)}</td>
                  <td className="py-2 text-right tabular-nums">{d.carts.find((x) => x[0] === slug)?.[1] ?? 0}</td>
                  <td className="py-2 text-right tabular-nums">{d.favs.find((x) => x[0] === slug)?.[1] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!d.carts.length && !d.favs.length && <p className="text-[14px] text-soft">Событий пока нет</p>}
        </Card>
        <Card title="Что ищут" sub="30 дней, запросы в поиске">
          {d.searches.length ? (
            <ul className="flex flex-wrap gap-2">
              {d.searches.map(([q, n]) => (
                <li key={q} className="rounded-full bg-paper px-3.5 py-1.5 text-[13px] ring-1 ring-ink/10">
                  {q} <span className="text-soft tabular-nums">· {n}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-soft">Запросов пока нет</p>
          )}
        </Card>
      </div>

      <p className="text-[12px] text-soft">
        Статусы заказов:{" "}
        {Object.values(ORDER_STATUS)
          .map((s) => s.label)
          .join(" → ")}
        . Выручка считается по всем заказам, кроме отменённых.
      </p>
    </div>
  );
}

export const plural = (n: number, one: string, few: string, many: string) => {
  const a = n % 10;
  const h = n % 100;
  if (a === 1 && h !== 11) return one;
  if (a >= 2 && a <= 4 && (h < 12 || h > 14)) return few;
  return many;
};

function Tile({ label, value, note, onClick }: { label: string; value: string; note: string; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`rounded-2xl bg-card p-4 text-left ring-1 ring-ink/[0.07] sm:p-5 ${onClick ? "transition-shadow hover:ring-gold/50" : ""}`}
    >
      <span className="block text-[11px] font-medium uppercase tracking-[0.2em] text-soft">{label}</span>
      <span className="mt-2 block font-serif text-[clamp(1.3rem,2.4vw,1.85rem)] leading-tight tabular-nums text-ink">{value}</span>
      <span className="mt-1.5 block text-[12px] text-soft">{note}</span>
    </Tag>
  );
}

export function Card({ title, sub, children, action }: { title: string; sub?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-ink/[0.07] sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-[1.3rem] leading-tight text-ink">{title}</h2>
          {sub && <p className="mt-1 text-[12px] text-soft">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** столбцы выручки по дням: тонкие, скруглённые сверху, подсказка при наведении и с клавиатуры */
function Columns({ days }: { days: { from: number; revenue: number; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((x) => x.revenue));
  const H = 180;
  const h = hover !== null ? days[hover] : null;
  const label = (t: number) => new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  return (
    <div>
      <div className="mb-3 h-10 text-[13px]" aria-live="polite">
        {h ? (
          <>
            <span className="font-serif text-[1.25rem] tabular-nums text-ink">{sumFmt(h.revenue)}</span>
            <span className="ml-2 text-soft">
              {label(h.from)} · {h.count} {plural(h.count, "заказ", "заказа", "заказов")}
            </span>
          </>
        ) : (
          <span className="text-soft">Наведите на столбец — выручка и заказы за день</span>
        )}
      </div>
      <div className="relative" style={{ height: H }}>
        {/* сетка: тонкие линии на 50% и 100% */}
        {[0.5, 1].map((f) => (
          <div key={f} aria-hidden className="absolute inset-x-0 border-t border-ink/[0.06]" style={{ bottom: H * f }}>
            <span className="absolute -top-4 right-0 text-[10px] tabular-nums text-soft">{Math.round((max * f) / 1000).toLocaleString("ru-RU")} тыс</span>
          </div>
        ))}
        <ul className="absolute inset-0 flex items-end gap-[2px] border-b border-ink/15" role="list" aria-label="Выручка по дням">
          {days.map((x, i) => (
            <li key={x.from} className="flex h-full flex-1 items-end justify-center">
              <button
                type="button"
                aria-label={`${label(x.from)}: ${sumFmt(x.revenue)}, ${x.count} заказов`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="flex h-full w-full items-end justify-center"
              >
                <span
                  className="block w-full max-w-7 rounded-t-[4px] transition-opacity"
                  style={{ height: x.revenue ? Math.max(3, (x.revenue / max) * H) : 0, background: MARK, opacity: hover === null || hover === i ? 1 : 0.45 }}
                />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-2 flex text-[10px] text-soft">
        {days.map((x, i) => (
          <span key={x.from} className="flex-1 text-center tabular-nums">
            {i % 2 === 1 || i === days.length - 1 ? new Date(x.from).getDate() : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** список с полосками: название, полоска длины по значению, число справа */
function Bars({ rows, empty }: { rows: { label: string; value: number; note?: string }[]; empty: string }) {
  if (!rows.length) return <p className="text-[14px] text-soft">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <ol className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
          <span className="truncate text-[14px] text-ink">{r.label}</span>
          <span className="text-right text-[13px] tabular-nums text-ink">
            {r.value}
            {r.note && <span className="ml-2 text-soft">{r.note}</span>}
          </span>
          <span className="col-span-2 block h-2 rounded-full bg-ink/[0.05]">
            <span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: MARK }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
