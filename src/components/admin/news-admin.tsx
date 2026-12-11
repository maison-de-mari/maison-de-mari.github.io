"use client";

import { useState } from "react";
import type { NewsRow } from "@/lib/live";
import { dateFmt, type Api } from "./data";

/**
 * Уведомления и акции — колокольчик в шапке сайта. Свои записи показываются сверху, под ними сами собой — новинки.
 * Запись: метка (Акция, Новость, Новинка), заголовок, текст, ссылка (страница сайта или Telegram), фото; можно скрыть.
 */
const TAGS = ["Акция", "Новость", "Новинка"];
type Draft = { id?: string; tag: string; title: string; text: string; href: string; img: string | null; published: boolean };
const EMPTY: Draft = { tag: "Акция", title: "", text: "", href: "", img: null, published: true };

export function NewsAdmin({ api, news, onChange }: { api: Api; news: NewsRow[]; onChange: () => void }) {
  const [edit, setEdit] = useState<Draft | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="max-w-[40rem] text-[14px] text-soft">Записи появляются в колокольчике на сайте сверху; ниже — новинки, они добавляются сами.</p>
        {!edit && (
          <button type="button" onClick={() => setEdit(EMPTY)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-6 text-[11px] font-medium uppercase tracking-[0.22em] text-night">
            <span aria-hidden className="text-[16px] leading-none">+</span> Новая запись
          </button>
        )}
      </div>

      {edit && (
        <Editor
          api={api}
          draft={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            onChange();
          }}
        />
      )}

      <ul className="space-y-2.5">
        {news.map((n) => (
          <li key={n.id} className={`flex items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-ink/[0.07] sm:p-5 ${n.published ? "" : "opacity-60"}`}>
            {n.img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={n.img} alt="" className="size-14 shrink-0 rounded-xl object-cover ring-1 ring-ink/[0.06]" />
            ) : (
              <span aria-hidden className="size-14 shrink-0 rounded-xl bg-paper ring-1 ring-ink/[0.06]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-gold">
                {n.tag}
                {!n.published && <span className="ml-2 text-soft">· скрыто</span>}
              </p>
              <p className="mt-1 truncate font-serif text-[17px] text-ink">{n.title}</p>
              <p className="truncate text-[13px] text-soft">
                {dateFmt(n.created_at)}
                {n.updated_by ? ` · ${n.updated_by}` : ""}
                {n.text ? ` · ${n.text}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
              <button
                type="button"
                onClick={() => setEdit({ id: n.id, tag: n.tag, title: n.title, text: n.text, href: n.href ?? "", img: n.img, published: n.published })}
                className="h-9 rounded-full px-4 text-[12px] text-ink ring-1 ring-ink/10 hover:ring-gold/50"
              >
                Изменить
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!confirm(`Удалить «${n.title}»?`)) return;
                  await api.deleteNews(n.id);
                  onChange();
                }}
                className="h-9 rounded-full px-4 text-[12px] text-soft ring-1 ring-ink/10 hover:text-ink"
              >
                Удалить
              </button>
            </div>
          </li>
        ))}
        {!news.length && <li className="rounded-2xl bg-card p-8 text-center text-[14px] text-soft ring-1 ring-ink/[0.07]">Своих записей пока нет — в колокольчике только новинки</li>}
      </ul>
    </div>
  );
}

function Editor({ api, draft, onClose, onSaved }: { api: Api; draft: Draft; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState(draft);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const field = "mt-1 block h-11 w-full rounded-xl bg-paper px-3.5 text-[14px] text-ink ring-1 ring-ink/10 outline-none! focus:ring-2 focus:ring-gold";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.title.trim()) return setErr("Нужен заголовок");
    const href = d.href.trim();
    if (href && !/^(https?:\/\/|\/)/.test(href)) return setErr("Ссылка — адрес страницы сайта (/aromaty/…) или полный адрес https://…");
    setErr("");
    setBusy(true);
    try {
      const img = file ? await api.upload(file, "news") : d.img;
      await api.saveNews({ ...(d.id ? { id: d.id } : {}), tag: d.tag, title: d.title.trim(), text: d.text.trim(), href: href || null, img, published: d.published });
      onSaved();
    } catch {
      setErr("Не сохранилось — проверьте интернет и попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-2xl bg-card p-5 ring-1 ring-gold/30 sm:grid-cols-2 sm:p-6">
      <h2 className="font-serif text-[1.3rem] sm:col-span-2">{d.id ? "Изменить запись" : "Новая запись"}</h2>
      <fieldset className="sm:col-span-2">
        <legend className="text-[12px] text-soft">Метка</legend>
        <div className="mt-1 flex gap-1.5">
          {TAGS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={d.tag === t}
              onClick={() => setD({ ...d, tag: t })}
              className={`min-h-10 rounded-full px-4 text-[13px] ring-1 ${d.tag === t ? "bg-ink text-night ring-ink" : "bg-paper text-ink ring-ink/10"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block text-[12px] text-soft sm:col-span-2">
        Заголовок
        <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={120} className={field} placeholder="−10% на второй распив" />
      </label>
      <label className="block text-[12px] text-soft sm:col-span-2">
        Текст
        <textarea value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} maxLength={600} rows={3} className={`${field} h-auto resize-none py-2.5`} />
      </label>
      <label className="block text-[12px] text-soft">
        Ссылка (необязательно)
        <input value={d.href} onChange={(e) => setD({ ...d, href: e.target.value })} className={field} placeholder="https://t.me/Maisondemari" />
      </label>
      <label className="block text-[12px] text-soft">
        Фото (необязательно)
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-[13px] text-ink file:mr-3 file:h-11 file:rounded-full file:border-0 file:bg-paper file:px-4 file:text-[13px] file:text-ink file:ring-1 file:ring-ink/10" />
      </label>
      <label className="inline-flex items-center gap-2.5 text-[14px] text-ink">
        <input type="checkbox" checked={d.published} onChange={(e) => setD({ ...d, published: e.target.checked })} className="size-4 accent-[#9a7438]" />
        Показывать на сайте
      </label>
      <div className="flex justify-end gap-2 sm:col-span-1">
        <button type="button" onClick={onClose} className="h-11 rounded-full px-6 text-[13px] text-soft ring-1 ring-ink/10 hover:text-ink">
          Отмена
        </button>
        <button type="submit" disabled={busy} className="h-11 rounded-full bg-ink px-8 text-[11px] font-medium uppercase tracking-[0.22em] text-night disabled:opacity-40">
          {busy ? "Сохраняем…" : "Сохранить"}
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
