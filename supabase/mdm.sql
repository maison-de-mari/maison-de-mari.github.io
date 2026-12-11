-- Maison De Mari: таблицы админки в ТОМ ЖЕ проекте Supabase, что у BeautyBrand.
-- Свои таблицы с приставкой mdm_, права — через общие public.admins / public.is_admin() / public.my_name()
-- (они уже созданы admin.sql BeautyBrand): в админку Maison входят те же сотрудницы своими логинами.
--
-- Как выполнить: Supabase → SQL Editor → New query → вставить весь файл → Run. Повторный запуск безопасен.
-- Таблицы BeautyBrand этот файл не трогает.

-- ——— заказы из корзины сайта ———
create table if not exists public.mdm_orders (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  code        text check (char_length(code) <= 40),           -- номер заказа MDM-251211-4821
  name        text not null check (char_length(name) between 1 and 80),
  phone       text not null check (char_length(phone) between 5 and 30),
  address     text check (char_length(address) <= 300),
  comment     text check (char_length(comment) <= 1000),
  items       jsonb not null,                                  -- [{slug, name, label, qty, price}]
  total       bigint not null check (total >= 0),
  status      text not null default 'new'
              check (status in ('new', 'confirmed', 'ready', 'done', 'cancelled')),
  note        text check (char_length(note) <= 1000),          -- заметка менеджера
  updated_by  text,
  updated_at  timestamptz
);
create index if not exists mdm_orders_created on public.mdm_orders (created_at desc);
alter table public.mdm_orders enable row level security;

-- посетитель может только отправить новый заказ; читать заказы не может
drop policy if exists "mdm_orders: submit" on public.mdm_orders;
create policy "mdm_orders: submit" on public.mdm_orders
  for insert to anon, authenticated
  with check (status = 'new' and note is null and updated_by is null);
drop policy if exists "mdm_orders: admin read" on public.mdm_orders;
create policy "mdm_orders: admin read" on public.mdm_orders
  for select to authenticated using (public.is_admin());
drop policy if exists "mdm_orders: admin update" on public.mdm_orders;
create policy "mdm_orders: admin update" on public.mdm_orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert on public.mdm_orders to anon, authenticated;
grant select, update on public.mdm_orders to authenticated;

-- ——— ароматы: правки цен и наличия + новые ароматы, которых ещё нет в коде сайта ———
-- extra = false: строка только меняет аромат с сайта (slug тот же): цены распива, «нет в наличии», цена флакона.
-- extra = true: новый аромат целиком (бренд, название, описание, фото, цены).
create table if not exists public.mdm_aromas (
  slug        text primary key check (slug ~ '^[a-z0-9-]{2,80}$'),
  extra       boolean not null default false,
  brand       text check (char_length(brand) <= 80),
  name        text check (char_length(name) <= 120),
  description text check (char_length(description) <= 1000),
  image       text check (char_length(image) <= 500),
  variants    jsonb,                                           -- [{label: "5 ml", price: 225000}, …]
  bottle      text check (char_length(bottle) <= 120),         -- «100 ml — 550 $»
  sold_out    boolean not null default false,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_by  text,
  updated_at  timestamptz
);
alter table public.mdm_aromas enable row level security;
drop policy if exists "mdm_aromas: read published" on public.mdm_aromas;
create policy "mdm_aromas: read published" on public.mdm_aromas
  for select to anon, authenticated using (published or public.is_admin());
drop policy if exists "mdm_aromas: admin write" on public.mdm_aromas;
create policy "mdm_aromas: admin write" on public.mdm_aromas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.mdm_aromas to anon, authenticated;
grant insert, update, delete on public.mdm_aromas to authenticated;

-- ——— уведомления и акции (колокольчик в шапке сайта) ———
create table if not exists public.mdm_news (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  tag         text not null default 'Новость' check (char_length(tag) <= 30),
  title       text not null check (char_length(title) between 1 and 120),
  text        text not null default '' check (char_length(text) <= 600),
  img         text check (char_length(img) <= 500),
  href        text check (char_length(href) <= 500),
  published   boolean not null default true,
  updated_by  text,
  updated_at  timestamptz
);
create index if not exists mdm_news_created on public.mdm_news (created_at desc);
alter table public.mdm_news enable row level security;
drop policy if exists "mdm_news: read published" on public.mdm_news;
create policy "mdm_news: read published" on public.mdm_news
  for select to anon, authenticated using (published or public.is_admin());
drop policy if exists "mdm_news: admin write" on public.mdm_news;
create policy "mdm_news: admin write" on public.mdm_news
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.mdm_news to anon, authenticated;
grant insert, update, delete on public.mdm_news to authenticated;

-- ——— события для аналитики: открыли аромат, положили в корзину, в избранное, поиск ———
-- без имён и телефонов: только что и когда
create table if not exists public.mdm_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('view', 'cart', 'fav', 'search')),
  slug        text check (char_length(slug) <= 120)
);
create index if not exists mdm_events_created on public.mdm_events (created_at desc);
alter table public.mdm_events enable row level security;
drop policy if exists "mdm_events: insert" on public.mdm_events;
create policy "mdm_events: insert" on public.mdm_events
  for insert to anon, authenticated with check (true);
drop policy if exists "mdm_events: admin read" on public.mdm_events;
create policy "mdm_events: admin read" on public.mdm_events
  for select to authenticated using (public.is_admin());
grant insert on public.mdm_events to anon, authenticated;
grant select on public.mdm_events to authenticated;

-- ——— кто из сотрудниц менял: имя ставится само ———
create or replace function public.mdm_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_by := public.my_name();
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.mdm_stamp() from public, anon, authenticated;

drop trigger if exists mdm_orders_stamp on public.mdm_orders;
create trigger mdm_orders_stamp before update on public.mdm_orders for each row execute function public.mdm_stamp();
drop trigger if exists mdm_aromas_stamp on public.mdm_aromas;
create trigger mdm_aromas_stamp before insert or update on public.mdm_aromas for each row execute function public.mdm_stamp();
drop trigger if exists mdm_news_stamp on public.mdm_news;
create trigger mdm_news_stamp before insert or update on public.mdm_news for each row execute function public.mdm_stamp();

-- ——— фото новых ароматов и акций: публичная папка, загружают только сотрудницы ———
insert into storage.buckets (id, name, public)
values ('mdm-images', 'mdm-images', true)
on conflict (id) do update set public = true;
drop policy if exists "mdm-images: admin write" on storage.objects;
create policy "mdm-images: admin write" on storage.objects
  for all to authenticated
  using (bucket_id = 'mdm-images' and public.is_admin())
  with check (bucket_id = 'mdm-images' and public.is_admin());
