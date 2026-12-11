"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { aromas } from "@/data/aromas";
import { dropLiveCache, type AromaRow, type NewsRow } from "@/lib/live";
import { currentSession, isAdmin, myName, signIn, signOut, supabaseEnabled } from "@/lib/supabase";
import { AromasAdmin } from "./aromas-admin";
import { Dashboard } from "./dashboard";
import { demoApi, liveApi, type Api, type Event, type Order } from "./data";
import { NewsAdmin } from "./news-admin";
import { Orders } from "./orders";

/**
 * Админка Maison De Mari (/admin): дашборд и аналитика, заказы, ароматы, уведомления и акции.
 * База — тот же Supabase, что у BeautyBrand (таблицы mdm_*, supabase/mdm.sql); входят те же сотрудницы своими логинами
 * (таблица admins). Пока ключи базы не заданы при сборке — можно открыть демо с примерными данными (ничего не сохраняется).
 */
type Tab = "overview" | "orders" | "aromas" | "news";
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "overview", label: "Дашборд", icon: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z" },
  { id: "orders", label: "Заказы", icon: "M6 8h12l-1 12H7L6 8Zm3 0V6.5a3 3 0 0 1 6 0V8" },
  { id: "aromas", label: "Ароматы", icon: "M10 3h4v3h-4zM8 6h8l1 3v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V9l1-3Z" },
  { id: "news", label: "Уведомления", icon: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Zm4 4.5a2 2 0 0 0 4 0" },
];

type Data = { orders: Order[]; rows: AromaRow[]; news: NewsRow[]; events: Event[] };

export function AdminApp() {
  const [api, setApi] = useState<Api | null>(null);
  const [who, setWho] = useState("");
  const [checking, setChecking] = useState(supabaseEnabled);
  const [tab, setTab] = useState<Tab>("overview");
  const [data, setData] = useState<Data | null>(null);
  const [loadErr, setLoadErr] = useState("");

  // уже входили в этом браузере — сразу внутрь
  useEffect(() => {
    if (!supabaseEnabled) return;
    let off = false;
    (async () => {
      const s = await currentSession();
      if (s && (await isAdmin(s.access_token).catch(() => false)) && !off) {
        setWho((await myName(s.access_token)) || s.email);
        setApi(liveApi(s.access_token));
      }
      if (!off) setChecking(false);
    })();
    return () => {
      off = true;
    };
  }, []);

  const load = useCallback(async (a: Api) => {
    setLoadErr("");
    try {
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const [orders, rows, news, events] = await Promise.all([a.orders(), a.aromaRows(), a.news(), a.events(since)]);
      setData({ orders, rows, news, events });
    } catch (e) {
      setLoadErr(String(e).includes("42P01") || String(e).includes("404") ? "Таблиц Maison в базе ещё нет — выполните supabase/mdm.sql в Supabase → SQL Editor." : "Не удалось загрузить данные. Проверьте интернет и обновите.");
    }
  }, []);

  useEffect(() => {
    if (!api) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- загрузка данных при входе
    void load(api);
  }, [api, load]);

  const names = useMemo(() => {
    const m = new Map(aromas.map((a) => [a.slug, `${a.brand} — ${a.name}`]));
    data?.rows.filter((r) => r.extra).forEach((r) => m.set(r.slug, `${r.brand} — ${r.name}`));
    return m;
  }, [data]);

  const changed = useCallback(() => {
    if (!api) return;
    dropLiveCache();
    void load(api);
  }, [api, load]);

  if (checking) return <Shell><p className="py-24 text-center text-soft">Проверяем вход…</p></Shell>;
  if (!api) return <Shell><Login onDemo={() => { setWho("Демо"); setApi(demoApi()); }} onIn={(a, name) => { setWho(name); setApi(a); }} /></Shell>;

  const fresh = data?.orders.filter((o) => o.status === "new").length ?? 0;

  return (
    <div className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-[#f4f1ec] text-ink lg:flex-row">
      {/* меню разделов: слева на компьютере, сверху на телефоне */}
      <aside className="flex shrink-0 flex-col border-b border-ink/[0.08] bg-card/80 lg:w-60 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:block lg:px-6 lg:py-7">
          <Link href="/" className="font-script text-[1.6rem] leading-none text-gold">
            Maison De Mari
          </Link>
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-soft lg:mt-2">Админка</p>
        </div>
        <nav aria-label="Разделы админки" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:pb-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3.5 text-[14px] transition-colors ${tab === t.id ? "bg-ink text-night" : "text-ink hover:bg-ink/[0.05]"}`}
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d={t.icon} />
              </svg>
              {t.label}
              {t.id === "orders" && fresh > 0 && <span className={`ml-auto rounded-full px-2 text-[12px] tabular-nums ${tab === t.id ? "bg-night/20" : "bg-gold/15 text-gold"}`}>{fresh}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-ink/[0.08] px-6 py-5 lg:block">
          <p className="text-[13px] text-ink">{who}</p>
          <button
            type="button"
            onClick={() => {
              signOut();
              setApi(null);
              setData(null);
            }}
            className="mt-1 text-[12px] text-soft underline decoration-ink/20 underline-offset-4 hover:text-ink"
          >
            Выйти
          </button>
        </div>
      </aside>

      <main id="main" className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-8 sm:py-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <h1 className="font-serif text-[clamp(1.8rem,3vw,2.4rem)] leading-none">{TABS.find((t) => t.id === tab)?.label}</h1>
            <div className="flex items-center gap-2">
              {api.demo && (
                <span className="whitespace-nowrap rounded-full bg-gold/15 px-3 py-1 text-[12px] text-gold">
                  Демо<span className="max-sm:hidden">: примерные данные</span>
                </span>
              )}
              <button type="button" onClick={() => void load(api)} className="h-10 rounded-full px-4 text-[13px] text-ink ring-1 ring-ink/10 hover:ring-gold/50">
                Обновить
              </button>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  setApi(null);
                  setData(null);
                }}
                className="h-10 rounded-full px-4 text-[13px] text-soft ring-1 ring-ink/10 lg:hidden"
              >
                Выйти
              </button>
            </div>
          </div>

          {loadErr ? (
            <p role="alert" className="rounded-2xl bg-card p-6 text-[15px] text-ink ring-1 ring-[#a3452e]/30">
              {loadErr}
            </p>
          ) : !data ? (
            <p className="py-20 text-center text-soft">Загружаем…</p>
          ) : tab === "overview" ? (
            <Dashboard orders={data.orders} events={data.events} names={names} onOpenOrders={() => setTab("orders")} />
          ) : tab === "orders" ? (
            <Orders api={api} orders={data.orders} onChange={(orders) => setData({ ...data, orders })} />
          ) : tab === "aromas" ? (
            <AromasAdmin api={api} rows={data.rows} onChange={changed} />
          ) : (
            <NewsAdmin api={api} news={data.news} onChange={changed} />
          )}
        </div>
      </main>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#f4f1ec] text-ink">{children}</div>;
}

function Login({ onIn, onDemo }: { onIn: (a: Api, name: string) => void; onDemo: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const s = await signIn(email.trim(), password);
      if (!(await isAdmin(s.access_token).catch(() => false))) {
        signOut();
        setErr("У этого аккаунта нет доступа к админке");
        return;
      }
      onIn(liveApi(s.access_token), (await myName(s.access_token)) || s.email);
    } catch (x) {
      setErr(String(x).includes("wrong") ? "Неверная почта или пароль" : "Не удалось войти — проверьте интернет");
    } finally {
      setBusy(false);
    }
  };

  const field = "mt-1.5 block h-12 w-full rounded-xl bg-paper px-4 text-[16px] text-ink ring-1 ring-ink/12 outline-none! focus:ring-2 focus:ring-gold";
  return (
    <div className="mx-auto flex min-h-full max-w-[25rem] flex-col justify-center px-5 py-16">
      <p className="text-center font-script text-[2.2rem] leading-none text-gold">Maison De Mari</p>
      <h1 className="mt-3 text-center font-serif text-[1.9rem]">Админка</h1>
      {supabaseEnabled ? (
        <form onSubmit={submit} className="mt-8 space-y-4 rounded-3xl bg-card p-6 ring-1 ring-ink/[0.07]">
          <label className="block text-[12px] text-soft">
            Почта
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required className={field} />
          </label>
          <label className="block text-[12px] text-soft">
            Пароль
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required className={field} />
          </label>
          {err && (
            <p role="alert" className="text-[13px] text-[#a3452e]">
              {err}
            </p>
          )}
          <button type="submit" disabled={busy} className="h-12 w-full rounded-full bg-ink text-[11px] font-medium uppercase tracking-[0.24em] text-night disabled:opacity-50">
            {busy ? "Входим…" : "Войти"}
          </button>
          <p className="text-[12px] leading-relaxed text-soft">Логины те же, что в админке BeautyBrand.</p>
        </form>
      ) : (
        <div className="mt-8 space-y-4 rounded-3xl bg-card p-6 text-[14px] leading-relaxed ring-1 ring-ink/[0.07]">
          <p className="text-ink">База ещё не подключена.</p>
          <p className="text-soft">
            Нужны адрес проекта Supabase и публичный ключ (anon key) — тот же проект, что у BeautyBrand. После этого здесь появится вход для сотрудниц, а заказы с сайта будут сохраняться в базу.
          </p>
          <button type="button" onClick={onDemo} className="h-12 w-full rounded-full bg-ink text-[11px] font-medium uppercase tracking-[0.24em] text-night">
            Открыть демо
          </button>
          <p className="text-[12px] text-soft">В демо — примерные данные, ничего не сохраняется.</p>
        </div>
      )}
    </div>
  );
}
