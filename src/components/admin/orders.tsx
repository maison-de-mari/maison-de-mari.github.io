"use client";

import { useMemo, useState } from "react";
import { ORDER_STATUS, dateFmt, sumFmt, type Api, type Order, type OrderStatus } from "./data";

/**
 * Заказы с сайта: фильтр по статусу, поиск по имени, телефону и номеру; у заказа — состав, адрес, комментарий,
 * статус (новый → подтверждён → собран → выдан / отменён) и заметка менеджера. Кто менял — подписывается сам (база).
 */
const ORDER: OrderStatus[] = ["new", "confirmed", "ready", "done", "cancelled"];

export function Orders({ api, orders, onChange }: { api: Api; orders: Order[]; onChange: (o: Order[]) => void }) {
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const digits = s.replace(/\D/g, "");
    return orders.filter(
      (o) =>
        (filter === "all" || o.status === filter) &&
        (!s ||
          o.name.toLowerCase().includes(s) ||
          (o.code ?? "").toLowerCase().includes(s) ||
          (digits.length >= 3 && o.phone.replace(/\D/g, "").includes(digits))),
    );
  }, [orders, filter, q]);

  const patch = async (o: Order, p: Partial<Pick<Order, "status" | "note">>) => {
    await api.updateOrder(o.id, p);
    onChange(orders.map((x) => (x.id === o.id ? { ...x, ...p } : x)));
  };

  return (
    <div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1" role="tablist" aria-label="Статус">
          {(["all", ...ORDER] as const).map((s) => {
            const n = s === "all" ? orders.length : orders.filter((o) => o.status === s).length;
            const on = filter === s;
            return (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(s)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[13px] ring-1 transition-colors ${on ? "bg-ink text-night ring-ink" : "bg-card text-ink ring-ink/10 hover:ring-gold/50"}`}
              >
                {s !== "all" && <span aria-hidden className="size-2 rounded-full" style={{ background: ORDER_STATUS[s].dot }} />}
                {s === "all" ? "Все" : ORDER_STATUS[s].label}
                <span className={`tabular-nums ${on ? "text-night/70" : "text-soft"}`}>{n}</span>
              </button>
            );
          })}
        </div>
        <label className="relative block lg:w-72">
          <span className="sr-only">Поиск заказа</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Имя, телефон или номер"
            className="h-11 w-full rounded-full bg-card px-5 text-[14px] text-ink ring-1 ring-ink/10 outline-none! placeholder:text-soft/70 focus:ring-2 focus:ring-gold"
          />
        </label>
      </div>

      <ul className="mt-5 space-y-3">
        {list.map((o) => (
          <OrderRow key={o.id} o={o} open={open === o.id} onToggle={() => setOpen(open === o.id ? null : o.id)} onPatch={(p) => patch(o, p)} />
        ))}
        {!list.length && <li className="rounded-2xl bg-card p-8 text-center text-[14px] text-soft ring-1 ring-ink/[0.07]">Заказов нет</li>}
      </ul>
    </div>
  );
}

function OrderRow({ o, open, onToggle, onPatch }: { o: Order; open: boolean; onToggle: () => void; onPatch: (p: Partial<Pick<Order, "status" | "note">>) => Promise<void> }) {
  const [note, setNote] = useState(o.note ?? "");
  const [busy, setBusy] = useState(false);
  const st = ORDER_STATUS[o.status];
  const count = o.items.reduce((s, i) => s + i.qty, 0);
  const run = async (p: Partial<Pick<Order, "status" | "note">>) => {
    setBusy(true);
    try {
      await onPatch(p);
    } catch {
      alert("Не сохранилось — проверьте интернет и попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="overflow-hidden rounded-2xl bg-card ring-1 ring-ink/[0.07]">
      <button type="button" onClick={onToggle} aria-expanded={open} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-4 text-left sm:grid-cols-[9rem_1fr_auto_auto] sm:px-6">
        <span className="text-[12px] text-soft tabular-nums sm:text-[13px]">{dateFmt(o.created_at)}</span>
        <span className="order-3 col-span-2 min-w-0 sm:order-none sm:col-span-1">
          <span className="block truncate text-[15px] text-ink">
            {o.name} <span className="text-soft">· {o.phone}</span>
          </span>
          <span className="block truncate text-[12px] text-soft">
            {o.code ?? `№ ${o.id}`} · {count} распив{count === 1 ? "" : count < 5 ? "а" : "ов"}
          </span>
        </span>
        <span className="font-serif text-[1.1rem] tabular-nums text-ink sm:text-right">{sumFmt(o.total)}</span>
        <span className="inline-flex items-center gap-2 justify-self-end rounded-full bg-paper px-3 py-1 text-[12px] ring-1 ring-ink/10">
          <span aria-hidden className="size-2 rounded-full" style={{ background: st.dot }} />
          {st.label}
        </span>
      </button>

      {open && (
        <div className="grid gap-6 border-t border-ink/[0.07] px-5 py-5 sm:px-6 lg:grid-cols-[1fr_20rem]">
          <div>
            <ul className="divide-y divide-ink/[0.06]">
              {o.items.map((i, k) => (
                <li key={k} className="flex items-baseline justify-between gap-4 py-2 text-[14px]">
                  <span className="min-w-0">
                    {i.name} <span className="text-soft">· {i.label} × {i.qty}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{sumFmt(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid gap-2 text-[14px] sm:grid-cols-[7rem_1fr]">
              <dt className="text-soft">Телефон</dt>
              <dd>
                <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} className="underline decoration-gold/40 underline-offset-4 hover:decoration-gold">
                  {o.phone}
                </a>
              </dd>
              <dt className="text-soft">Адрес</dt>
              <dd>{o.address || "—"}</dd>
              {o.comment && (
                <>
                  <dt className="text-soft">Комментарий</dt>
                  <dd>{o.comment}</dd>
                </>
              )}
              {o.updated_by && (
                <>
                  <dt className="text-soft">Менял(а)</dt>
                  <dd>
                    {o.updated_by}
                    {o.updated_at ? `, ${dateFmt(o.updated_at)}` : ""}
                  </dd>
                </>
              )}
            </dl>
          </div>
          <div className="space-y-4">
            <fieldset>
              <legend className="text-[11px] font-medium uppercase tracking-[0.2em] text-soft">Статус</legend>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {ORDER.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={busy}
                    aria-pressed={o.status === s}
                    onClick={() => o.status !== s && run({ status: s })}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-[13px] ring-1 transition-colors disabled:opacity-60 ${
                      o.status === s ? "bg-ink text-night ring-ink" : "bg-paper text-ink ring-ink/10 hover:ring-gold/50"
                    }`}
                  >
                    <span aria-hidden className="size-2 rounded-full" style={{ background: ORDER_STATUS[s].dot }} />
                    {ORDER_STATUS[s].label}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-soft">Заметка менеджера</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={1000}
                className="mt-2 block w-full resize-none rounded-xl bg-paper px-3.5 py-2.5 text-[14px] ring-1 ring-ink/10 outline-none! focus:ring-2 focus:ring-gold"
              />
            </label>
            <button
              type="button"
              disabled={busy || note === (o.note ?? "")}
              onClick={() => run({ note: note.trim() || null })}
              className="h-10 w-full rounded-full bg-ink text-[11px] font-medium uppercase tracking-[0.22em] text-night transition-opacity disabled:opacity-35"
            >
              Сохранить заметку
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
