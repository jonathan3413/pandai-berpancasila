-- Pancasila Digital - skema Supabase
-- Jalankan seluruh file ini di Supabase Dashboard > SQL Editor. Aman dijalankan ulang.

-- ========== PROFIL & ROLE ==========
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  role text not null default 'user' check (role in ('user','admin')),
  must_change_password boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Profil dibuat otomatis dengan role 'user'. Role admin hanya bisa diberikan lewat service role (scripts/create-admin.js).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, display_name, role)
  values (new.id, split_part(new.email,'@',1), split_part(new.email,'@',1), 'user')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Pengguna biasa tidak punya UPDATE/INSERT/DELETE pada profiles. Hanya boleh membaca profilnya sendiri.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;

-- Menandai penggantian password pertama selesai (hanya untuk akun sendiri).
create or replace function public.clear_must_change_password() returns void
language sql security definer set search_path = public as $$
  update public.profiles set must_change_password = false where id = auth.uid();
$$;
revoke all on function public.clear_must_change_password() from public;
grant execute on function public.clear_must_change_password() to authenticated;

-- ========== KOMENTAR ==========
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  name varchar(30) not null check (char_length(btrim(name)) between 2 and 30),
  message text not null check (char_length(btrim(message)) between 3 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_created_idx on public.comments (created_at desc);
alter table public.comments enable row level security;

-- Anti-spam sederhana di sisi database: maksimal 5 komentar per nama per menit dan tolak duplikat persis.
create or replace function public.comments_guard() returns trigger language plpgsql as $$
begin
  new.name := btrim(new.name); new.message := btrim(new.message);
  if (select count(*) from public.comments where lower(name) = lower(new.name) and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Terlalu banyak komentar, coba lagi sebentar lagi.';
  end if;
  if exists (select 1 from public.comments where lower(name) = lower(new.name) and message = new.message and created_at > now() - interval '10 minutes') then
    raise exception 'Komentar yang sama sudah dikirim.';
  end if;
  return new;
end $$;
drop trigger if exists comments_guard_trg on public.comments;
create trigger comments_guard_trg before insert on public.comments for each row execute function public.comments_guard();

drop policy if exists "comments_select_all" on public.comments;
drop policy if exists "comments_insert_public" on public.comments;
drop policy if exists "comments_delete_admin" on public.comments;
create policy "comments_select_all" on public.comments for select to anon, authenticated using (true);
create policy "comments_insert_public" on public.comments for insert to anon, authenticated
  with check (char_length(btrim(name)) between 2 and 30 and char_length(btrim(message)) between 3 and 500);
create policy "comments_delete_admin" on public.comments for delete to authenticated using (public.is_admin());
revoke update on public.comments from anon, authenticated;
revoke delete on public.comments from anon;

-- ========== KONTEN ==========
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  category text not null default 'Dasar',
  title text not null,
  summary text,
  content text not null default '',
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.historical_events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  period text not null,
  date_label text not null,
  title text not null,
  summary text,
  details text,
  figure text,
  image_url text,
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.historical_figures (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text,
  life_span text,
  tags text[] not null default '{}',
  role text,
  bio text,
  contributions text,
  extra text,
  photo_url text,
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  category text not null,
  difficulty text not null check (difficulty in ('mudah','sedang','sulit')),
  question text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index smallint not null check (correct_index between 0 and 3),
  explanation text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists quiz_questions_cat_idx on public.quiz_questions (category, difficulty) where is_active;
create index if not exists materials_order_idx on public.materials (sort_order);
create index if not exists events_order_idx on public.historical_events (sort_order);
create index if not exists figures_order_idx on public.historical_figures (sort_order);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['materials','historical_events','historical_figures','quiz_questions'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s', t);
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Publik hanya membaca konten terbit; admin boleh semuanya.
do $$ declare t text; pubcol text; begin
  foreach t in array array['materials','historical_events','historical_figures','quiz_questions'] loop
    pubcol := case when t = 'quiz_questions' then 'is_active' else 'is_published' end;
    execute format('drop policy if exists "%1$s_read_public" on public.%1$s', t);
    execute format('drop policy if exists "%1$s_admin_all" on public.%1$s', t);
    execute format('create policy "%1$s_read_public" on public.%1$s for select to anon, authenticated using (%2$s or public.is_admin())', t, pubcol);
    execute format('create policy "%1$s_admin_all" on public.%1$s for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke insert, update, delete on public.%I from anon', t);
  end loop;
end $$;

-- ========== ANALITIK ==========
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id text not null check (char_length(session_id) between 8 and 64),
  mode text not null check (mode in ('latihan','ujian')),
  category text not null default 'Semua' check (char_length(category) <= 60),
  total smallint not null check (total between 1 and 1000),
  correct smallint not null check (correct >= 0),
  score numeric(5,2) not null check (score between 0 and 100),
  duration_sec int check (duration_sec between 0 and 86400),
  created_at timestamptz not null default now(),
  check (correct <= total)
);
create table if not exists public.visitor_analytics (
  id bigint generated always as identity primary key,
  session_id text not null check (char_length(session_id) between 8 and 64),
  event_type text not null check (event_type in ('page_view','material_view')),
  page text not null check (char_length(page) <= 100),
  ref text check (char_length(ref) <= 100),
  created_at timestamptz not null default now()
);
create index if not exists visitor_created_idx on public.visitor_analytics (created_at);
create index if not exists attempts_created_idx on public.quiz_attempts (created_at);
alter table public.quiz_attempts enable row level security;
alter table public.visitor_analytics enable row level security;
drop policy if exists "attempts_insert_public" on public.quiz_attempts;
drop policy if exists "attempts_select_admin" on public.quiz_attempts;
drop policy if exists "visitor_insert_public" on public.visitor_analytics;
drop policy if exists "visitor_select_admin" on public.visitor_analytics;
create policy "attempts_insert_public" on public.quiz_attempts for insert to anon, authenticated with check (true);
create policy "attempts_select_admin" on public.quiz_attempts for select to authenticated using (public.is_admin());
create policy "visitor_insert_public" on public.visitor_analytics for insert to anon, authenticated with check (true);
create policy "visitor_select_admin" on public.visitor_analytics for select to authenticated using (public.is_admin());

-- ========== LOG AKTIVITAS ADMIN ==========
create table if not exists public.admin_activity_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_activity_logs enable row level security;
drop policy if exists "logs_select_admin" on public.admin_activity_logs;
create policy "logs_select_admin" on public.admin_activity_logs for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.admin_activity_logs from anon, authenticated;

create or replace function public.log_admin_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare r jsonb; begin
  if auth.uid() is null or not public.is_admin() then return coalesce(new, old); end if;
  if current_setting('app.bulk', true) = 'on' then return coalesce(new, old); end if;
  r := to_jsonb(coalesce(new, old));
  insert into public.admin_activity_logs (admin_id, action, entity, entity_id, detail)
  values (auth.uid(), lower(tg_op), tg_table_name, r->>'id',
          jsonb_build_object('label', coalesce(r->>'title', r->>'name', r->>'code', left(r->>'message', 60))));
  return coalesce(new, old);
end $$;
do $$ declare t text; begin
  foreach t in array array['comments','materials','historical_events','historical_figures','quiz_questions'] loop
    execute format('drop trigger if exists log_%1$s on public.%1$s', t);
    execute format('create trigger log_%1$s after insert or update or delete on public.%1$s for each row execute function public.log_admin_change()', t);
  end loop;
end $$;
-- Komentar publik juga memicu trigger; fungsi di atas hanya mencatat bila pelakunya admin.

create or replace function public.log_admin_login() returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    insert into public.admin_activity_logs (admin_id, action, entity) values (auth.uid(), 'login', 'auth');
  end if;
end $$;
revoke all on function public.log_admin_login() from public;
grant execute on function public.log_admin_login() to authenticated;

create or replace function public.log_admin_event(p_action text, p_entity text, p_detail jsonb default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    insert into public.admin_activity_logs (admin_id, action, entity, detail) values (auth.uid(), left(p_action,60), left(p_entity,60), p_detail);
  end if;
end $$;
revoke all on function public.log_admin_event(text,text,jsonb) from public;
grant execute on function public.log_admin_event(text,text,jsonb) to authenticated;

-- ========== IMPOR SOAL (hanya admin) ==========
create or replace function public.admin_import_questions(p_items jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh mengimpor soal.'; end if;
  perform set_config('app.bulk','on',true);
  insert into public.quiz_questions (code, category, difficulty, question, options, correct_index, explanation, is_active)
  select x.code, x.category, x.difficulty, x.question, x.options, x.correct_index, x.explanation, coalesce(x.is_active, true)
  from jsonb_to_recordset(p_items) as x(code text, category text, difficulty text, question text, options jsonb, correct_index smallint, explanation text, is_active boolean)
  on conflict (code) do update set category = excluded.category, difficulty = excluded.difficulty, question = excluded.question,
    options = excluded.options, correct_index = excluded.correct_index, explanation = excluded.explanation, is_active = excluded.is_active;
  get diagnostics n = row_count;
  perform set_config('app.bulk','off',true);
  insert into public.admin_activity_logs (admin_id, action, entity, detail)
  values (auth.uid(), 'import', 'quiz_questions', jsonb_build_object('count', n));
  return n;
end $$;
revoke all on function public.admin_import_questions(jsonb) from public;
grant execute on function public.admin_import_questions(jsonb) to authenticated;

-- ========== STATISTIK ==========
create or replace function public.public_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'comments', (select count(*) from comments),
    'questions', (select count(*) from quiz_questions where is_active),
    'materials', (select count(*) from materials where is_published),
    'figures', (select count(*) from historical_figures where is_published),
    'attempts', (select count(*) from quiz_attempts));
$$;
grant execute on function public.public_stats() to anon, authenticated;

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare res jsonb; begin
  if not public.is_admin() then raise exception 'Akses ditolak.'; end if;
  select jsonb_build_object(
    'visitors', (select count(distinct session_id) from visitor_analytics),
    'page_views', (select count(*) from visitor_analytics where event_type = 'page_view'),
    'comments', (select count(*) from comments),
    'questions', (select count(*) from quiz_questions),
    'materials', (select count(*) from materials),
    'figures', (select count(*) from historical_figures),
    'events', (select count(*) from historical_events),
    'attempts', (select count(*) from quiz_attempts),
    'avg_score', (select round(avg(score),1) from quiz_attempts),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'views', v, 'attempts', a, 'comments', c) order by d), '[]'::jsonb) from (
        select g::date d,
          (select count(*) from visitor_analytics where created_at::date = g::date and event_type = 'page_view') v,
          (select count(*) from quiz_attempts where created_at::date = g::date) a,
          (select count(*) from comments where created_at::date = g::date) c
        from generate_series(current_date - 29, current_date, '1 day') g) s),
    'monthly', (select coalesce(jsonb_agg(jsonb_build_object('m', to_char(m,'YYYY-MM'), 'views', v, 'attempts', a, 'comments', c) order by m), '[]'::jsonb) from (
        select m,
          (select count(*) from visitor_analytics where date_trunc('month', created_at) = m and event_type = 'page_view') v,
          (select count(*) from quiz_attempts where date_trunc('month', created_at) = m) a,
          (select count(*) from comments where date_trunc('month', created_at) = m) c
        from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), '1 month') m) s),
    'top_materials', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select ref, count(*) as views from visitor_analytics where event_type = 'material_view' and ref is not null group by ref order by count(*) desc limit 5) t)
  ) into res;
  return res;
end $$;
revoke all on function public.admin_stats() from public;
grant execute on function public.admin_stats() to authenticated;

-- ========== REALTIME ==========
do $$ begin
  alter publication supabase_realtime add table public.comments;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ========== PROFIL ADMIN ==========
create or replace function public.update_my_display_name(p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if char_length(btrim(p_name)) not between 2 and 40 then raise exception 'Nama tampilan harus 2 sampai 40 karakter.'; end if;
  update public.profiles set display_name = btrim(p_name) where id = auth.uid();
end $$;
revoke all on function public.update_my_display_name(text) from public;
grant execute on function public.update_my_display_name(text) to authenticated;

-- ========== STORAGE GAMBAR (menu Admin > Gambar) ==========
-- Bucket publik untuk gambar yang diunggah admin. Publik hanya boleh membaca; hanya admin yang boleh menulis/menghapus.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 2097152, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "site_images_read" on storage.objects;
drop policy if exists "site_images_admin_insert" on storage.objects;
drop policy if exists "site_images_admin_update" on storage.objects;
drop policy if exists "site_images_admin_delete" on storage.objects;
create policy "site_images_read" on storage.objects for select to anon, authenticated using (bucket_id = 'site-images');
create policy "site_images_admin_insert" on storage.objects for insert to authenticated with check (bucket_id = 'site-images' and public.is_admin());
create policy "site_images_admin_update" on storage.objects for update to authenticated using (bucket_id = 'site-images' and public.is_admin()) with check (bucket_id = 'site-images' and public.is_admin());
create policy "site_images_admin_delete" on storage.objects for delete to authenticated using (bucket_id = 'site-images' and public.is_admin());
