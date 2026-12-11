"use client";

import { useMemo, useState } from "react";
import { aromas } from "@/data/aromas";
import { photoSrc } from "@/data/photos";
import type { AromaRow } from "@/lib/live";
import { slugify, sumFmt, type Api } from "./data";

/**
 * Ароматы: у ароматов сайта меняются цены распива, «нет в наличии» и цена полного флакона (строка в mdm_aromas
 * с тем же slug, extra = false). Новый аромат добавляется целиком: бренд, название, описание, фото, цены —
 * он появляется в поиске, избранном и на своей странице /aromat/?s=… Удалить можно только новые; у ароматов сайта
 * «Сбросить» возвращает цены из кода.
 */
type Draft = { variants: { label: string; price: string }[]; bottle: string; sold_out: boolean };

const toDraft = (variants: { label: string; price: number }[] | undefined | null, bottle: string | null | undefined, sold: boolean): Draft => ({
  variants: (variants ?? []).map((v) => ({ label: v.label, price: String(v.price) })),
  bottle: bottle ?? "",
  sold_out: sold,
});

export function AromasAdmin({ api, rows, onChange }: { api: Api; rows: AromaRow[]; onChange: () => void }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const by = useMemo(() => new Map(rows.map((r) => [r.slug, r])), [rows]);
  const extras = rows.filter((r) => r.extra);
  const s = q.trim().toLowerCase();
  const match = (t: string) => !s || t.toLowerCase().includes(s);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block sm:w-80">
          <span className="sr-only">Найти аромат</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Бренд или название"
            className="h-11 w-full rounded-full bg-card px-5 text-[14px] ring-1 ring-ink/10 outline-none! placeholder:text-soft/70 focus:ring-2 focus:ring-gold"
          />
        </label>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[11px] font-medium uppercase tracking-[0.22em] text-night"
        >
          <span aria-hidden className="text-[16px] leading-none">{adding ? "×" : "+"}</span>
          {adding ? "Закрыть" : "Добавить аромат"}
        </button>
      </div>

      {adding && (
        <NewAroma
          api={api}
          taken={new Set([...aromas.map((a) => a.slug), ...rows.map((r) => r.slug)])}
          onDone={() => {
            setAdding(false);
            onChange();
          }}
        />
      )}

      {extras.some((r) => match(`${r.brand} ${r.name}`)) && (
        <section>
          <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.22em] text-soft">Добавлены в админке</h2>
          <ul className="space-y-2.5">
            {extras
              .filter((r) => match(`${r.brand} ${r.name}`))
              .map((r) => (
                <AromaLine
                  key={r.slug}
                  api={api}
                  slug={r.slug}
                  title={`${r.brand} — ${r.name}`}
                  img={r.image ?? ""}
                  base={toDraft(r.variants, r.bottle, r.sold_out)}
                  row={r}
                  extra
                  onChange={onChange}
                />
              ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.22em] text-soft">Ароматы сайта · {aromas.length}</h2>
        <ul className="space-y-2.5">
          {aromas
            .filter((a) => match(`${a.brand} ${a.name}`))
            .map((a) => {
              const r = by.get(a.slug);
              const variants = r?.variants?.length ? r.variants : (a.variants ?? []);
              return (
                <AromaLine
                  key={a.slug}
                  api={api}
                  slug={a.slug}
                  title={`${a.brand} — ${a.name}`}
                  img={photoSrc(a.slug)}
                  base={toDraft(variants, r?.bottle ?? a.bottle, r?.sold_out ?? false)}
                  row={r}
                  ask={!!(a.usd || a.ask)}
                  onChange={onChange}
                />
              );
            })}
        </ul>
      </section>
    </div>
  );
}

function AromaLine({
  api,
  slug,
  title,
  img,
  base,
  row,
  extra,
  ask,
  onChange,
}: {
  api: Api;
  slug: string;
  title: string;
  img: string;
  base: Draft;
  row?: AromaRow;
  extra?: boolean;
  ask?: boolean;
  onChange: () => void;
}) {
  const [d, setD] = useState(base);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(d) !== JSON.stringify(base);
  const bad = d.variants.some((v) => !/^\d{3,9}$/.test(v.price.replace(/\s/g, "")));

  const save = async () => {
    setBusy(true);
    try {
      await api.saveAroma({
        slug,
        extra: !!extra,
        variants: d.variants.length ? d.variants.map((v) => ({ label: v.label, price: Number(v.price.replace(/\s/g, "")) })) : null,
        bottle: d.bottle.trim() || null,
        sold_out: d.sold_out,
      });
      onChange();
    } catch {
      alert("Не сохранилось — проверьте интернет и попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!confirm(extra ? `Удалить «${title}» с сайта?` : `Вернуть «${title}» цены и наличие из кода сайта?`)) return;
    setBusy(true);
    try {
      await api.deleteAroma(slug);
      onChange();
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`grid gap-4 rounded-2xl bg-card p-4 ring-1 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:items-center sm:p-5 ${d.sold_out ? "ring-ink/[0.07] opacity-80" : "ring-ink/[0.07]"}`}>
      <span className="hidden size-14 place-items-center rounded-xl bg-paper p-1 sm:grid">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {img && <img src={img} alt="" loading="lazy" className="size-full object-contain" />}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[15px] text-ink">
          {title}
          {row?.updated_by && <span className="ml-2 text-[12px] text-soft">· правил(а) {row.updated_by}</span>}
        </p>
        <div className="mt-2.5 flex flex-wrap items-end gap-3">
          {ask && !d.variants.length && <span className="text-[13px] text-soft">Цена по запросу / флакон в $ — меняется в коде</span>}
          {d.variants.map((v, i) => (
            <label key={v.label} className="block">
              <span className="block text-[11px] text-soft">Распив {v.label}, сум</span>
              <input
                inputMode="numeric"
                value={v.price}
                onChange={(e) => setD({ ...d, variants: d.variants.map((x, k) => (k === i ? { ...x, price: e.target.value } : x)) })}
                className="mt-1 h-10 w-32 rounded-xl bg-paper px-3 text-[14px] tabular-nums ring-1 ring-ink/10 outline-none! focus:ring-2 focus:ring-gold"
              />
            </label>
          ))}
          <label className="block">
            <span className="block text-[11px] text-soft">Полный флакон</span>
            <input
              value={d.bottle}
              onChange={(e) => setD({ ...d, bottle: e.target.value })}
              placeholder="100 ml — 550 $"
              className="mt-1 h-10 w-40 rounded-xl bg-paper px-3 text-[14px] ring-1 ring-ink/10 outline-none! placeholder:text-soft/50 focus:ring-2 focus:ring-gold"
            />
          </label>
          <label className="inline-flex h-10 cursor-pointer items-center gap-2.5 rounded-xl px-1 text-[14px]">
            <input type="checkbox" checked={d.sold_out} onChange={(e) => setD({ ...d, sold_out: e.target.checked })} className="size-4 accent-[#9a7438]" />
            Нет в наличии
          </label>
        </div>
        {bad && <p className="mt-2 text-[12px] text-[#a3452e]">Цена — только цифры, например 225000</p>}
      </div>
      <div className="flex gap-2 sm:flex-col">
        <button
          type="button"
          disabled={!dirty || bad || busy}
          onClick={save}
          className="h-10 flex-1 rounded-full bg-ink px-5 text-[11px] font-medium uppercase tracking-[0.2em] text-night transition-opacity disabled:opacity-30"
        >
          Сохранить
        </button>
        {(extra || row) && (
          <button type="button" disabled={busy} onClick={remove} className="h-10 flex-1 rounded-full px-5 text-[12px] text-soft ring-1 ring-ink/10 transition-colors hover:text-ink">
            {extra ? "Удалить" : "Сбросить"}
          </button>
        )}
      </div>
      {!dirty && d.variants.length > 0 && (
        <p className="text-[12px] text-soft sm:col-span-3 sm:-mt-2 sm:pl-[4.5rem]">На сайте: {d.variants.map((v) => `${v.label} — ${sumFmt(Number(v.price))}`).join(" · ")}</p>
      )}
    </li>
  );
}

function NewAroma({ api, taken, onDone }: { api: Api; taken: Set<string>; onDone: () => void }) {
  const [f, setF] = useState({ brand: "", name: "", description: "", p5: "", p10: "", bottle: "" });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const slug = slugify(`${f.brand} ${f.name}`);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p5 = Number(f.p5.replace(/\s/g, ""));
    const p10 = Number(f.p10.replace(/\s/g, ""));
    if (!f.brand.trim() || !f.name.trim()) return setErr("Нужны бренд и название");
    if (taken.has(slug)) return setErr("Такой аромат уже есть");
    if (!file) return setErr("Добавьте фото флакона");
    if ((f.p5 && !p5) || (f.p10 && !p10)) return setErr("Цена — только цифры, например 225000");
    setErr("");
    setBusy(true);
    try {
      const image = await api.upload(file, "aromas");
      const variants = [...(p5 ? [{ label: "5 ml", price: p5 }] : []), ...(p10 ? [{ label: "10 ml", price: p10 }] : [])];
      await api.saveAroma({
        slug,
        extra: true,
        brand: f.brand.trim(),
        name: f.name.trim(),
        description: f.description.trim() || null,
        image,
        variants: variants.length ? variants : null,
        bottle: f.bottle.trim() || null,
        sold_out: false,
        published: true,
      });
      onDone();
    } catch {
      setErr("Не сохранилось — проверьте интернет и попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  };

  const field = "mt-1 block h-11 w-full rounded-xl bg-paper px-3.5 text-[14px] ring-1 ring-ink/10 outline-none! focus:ring-2 focus:ring-gold";
  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-gold/30 sm:grid-cols-2 sm:p-6">
      <h2 className="font-serif text-[1.3rem] sm:col-span-2">Новый аромат</h2>
      <label className="block text-[12px] text-soft">
        Бренд
        <input value={f.brand} onChange={set("brand")} className={field} placeholder="Creed" />
      </label>
      <label className="block text-[12px] text-soft">
        Название
        <input value={f.name} onChange={set("name")} className={field} placeholder="Aventus" />
      </label>
      <label className="block text-[12px] text-soft sm:col-span-2">
        Описание
        <textarea value={f.description} onChange={set("description")} rows={3} maxLength={1000} className={`${field} h-auto resize-none py-2.5`} placeholder="Ноты и характер аромата" />
      </label>
      <label className="block text-[12px] text-soft">
        Распив 5 ml, сум
        <input value={f.p5} onChange={set("p5")} inputMode="numeric" className={field} placeholder="225000" />
      </label>
      <label className="block text-[12px] text-soft">
        Распив 10 ml, сум
        <input value={f.p10} onChange={set("p10")} inputMode="numeric" className={field} placeholder="450000" />
      </label>
      <label className="block text-[12px] text-soft">
        Полный флакон (необязательно)
        <input value={f.bottle} onChange={set("bottle")} className={field} placeholder="100 ml — 550 $" />
      </label>
      <label className="block text-[12px] text-soft">
        Фото флакона
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-[13px] text-ink file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-paper file:px-4 file:text-[13px] file:text-ink file:ring-1 file:ring-ink/10" />
      </label>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] text-soft">{slug ? `Адрес на сайте: /aromat/?s=${slug}` : "Без цен — на сайте будет «цена по запросу»."}</p>
        <button type="submit" disabled={busy} className="h-11 rounded-full bg-ink px-8 text-[11px] font-medium uppercase tracking-[0.22em] text-night disabled:opacity-40">
          {busy ? "Сохраняем…" : "Добавить на сайт"}
        </button>
      </div>
      {err && (
        <p role="alert" className="text-[13px] text-[#a3452e] sm:col-span-2">
          {err}
        </p>
      )}
    </form>
  );
}
