-- =========================================================
-- مهندس ولكن | 𝐸𝑁𝐺.. 𝐷𝐴𝑊𝐴𝐇
-- Supabase schema + RLS
-- الصق الملف ده كله في SQL Editor في مشروع Supabase مرة واحدة.
-- الملف آمن لو اتشغّل تاني: بيستخدم if not exists و drop policy if exists.
-- =========================================================

create extension if not exists pgcrypto;

-- ---------- الأنواع ----------
do $$ begin
  create type public.member_role as enum ('student', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.subscription_status as enum ('pending', 'active', 'expired', 'blocked');
exception when duplicate_object then null; end $$;

-- ---------- الجداول ----------
create table if not exists public.plans (
  id          text primary key,
  name_ar     text not null,
  name_en     text not null,
  price       integer not null default 0 check (price >= 0),
  enabled     boolean not null default true,
  sort        integer not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  email       text not null default '',
  phone       text not null default '',
  plan_id     text references public.plans(id) on delete set null default 'free',
  status      public.subscription_status not null default 'pending',
  role        public.member_role not null default 'student',
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name_ar     text not null,
  name_en     text not null,
  icon        text not null default 'book',
  visible     boolean not null default true,
  sort        integer not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.files (
  id            uuid primary key default gen_random_uuid(),
  subject_id    uuid not null references public.subjects(id) on delete cascade,
  title         text not null,
  storage_path  text not null unique,
  lecture_no    integer check (lecture_no is null or (lecture_no between 1 and 999)),
  size_bytes    bigint,
  uploaded_by   uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);

create table if not exists public.schedule (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  subject_id  uuid references public.subjects(id) on delete set null,
  starts_at   timestamptz not null,
  kind        text not null default 'lecture' check (kind in ('lecture', 'exam', 'study')),
  note        text,
  created_at  timestamptz not null default now()
);

-- للنسخ اللي اتعملت قبل إضافة نوع الموعد
alter table public.schedule add column if not exists kind text not null default 'lecture';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'schedule_kind_check') then
    alter table public.schedule add constraint schedule_kind_check check (kind in ('lecture', 'exam', 'study'));
  end if;
end $$;

-- تقدّم الطالب في كل ملف: اتفرج (seen) أو خلّص (done)
create table if not exists public.progress (
  user_id     uuid not null references auth.users(id) on delete cascade,
  file_id     uuid not null references public.files(id) on delete cascade,
  status      text not null default 'seen' check (status in ('seen', 'done')),
  updated_at  timestamptz not null default now(),
  primary key (user_id, file_id)
);

-- المفضلة
create table if not exists public.favorites (
  user_id     uuid not null references auth.users(id) on delete cascade,
  file_id     uuid not null references public.files(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, file_id)
);

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references auth.users(id) on delete cascade,
  author_name  text not null default '',
  body         text not null check (char_length(body) between 1 and 500),
  created_at   timestamptz not null default now()
);

create table if not exists public.settings (
  id            integer primary key default 1 check (id = 1),
  schedule_on   boolean not null default true,
  assistant_on  boolean not null default true,
  chat_on       boolean not null default true,
  payment_note  text,
  updated_at    timestamptz not null default now()
);

-- ---------- الفهارس ----------
create index if not exists files_subject_idx on public.files (subject_id);
create index if not exists schedule_starts_idx on public.schedule (starts_at);
create index if not exists messages_created_idx on public.messages (created_at);
create index if not exists progress_user_idx on public.progress (user_id);
create index if not exists favorites_user_idx on public.favorites (user_id);
create index if not exists files_created_idx on public.files (created_at);
create index if not exists profiles_status_idx on public.profiles (status);

-- ---------- بيانات أساسية ----------
insert into public.plans (id, name_ar, name_en, price, enabled, sort) values
  ('free',     'مجاني',  'Free',     0,   true, 1),
  ('standard', 'أساسية', 'Standard', 100, true, 2),
  ('plus',     'بلس',    'Plus',     500, true, 3)
on conflict (id) do nothing;

insert into public.settings (id) values (1) on conflict (id) do nothing;

-- =========================================================
-- الدوال المساعدة
-- =========================================================
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'active'
  );
$$;

-- تحديث updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- إنشاء صف البروفايل تلقائيًا مع كل حساب جديد
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_plan  text;
  v_price integer;
  v_name  text;
  v_phone text;
begin
  v_name  := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), '');
  v_phone := nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '');
  v_plan  := nullif(trim(coalesce(new.raw_user_meta_data->>'plan_id', '')), '');

  if v_plan is null or not exists (select 1 from public.plans where id = v_plan and enabled) then
    v_plan := 'free';
  end if;

  select price into v_price from public.plans where id = v_plan;

  insert into public.profiles (id, full_name, email, phone, plan_id, status)
  values (
    new.id,
    coalesce(v_name, ''),
    coalesce(new.email, ''),
    coalesce(v_phone, ''),
    v_plan,
    case when coalesce(v_price, 0) = 0
         then 'active'::public.subscription_status
         else 'pending'::public.subscription_status end
  )
  on conflict (id) do update set email = excluded.email;

  return new;
end;
$$;

-- إبقاء الإيميل متزامن لو المستخدم غيّره
create or replace function public.sync_user_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
after update of email on auth.users
for each row
when (old.email is distinct from new.email)
execute function public.sync_user_email();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
for each row execute function public.touch_updated_at();

-- الطالب يعدّل اسمه وتليفونه بس (مش باقته ولا حالته ولا دوره)
create or replace function public.update_my_profile(p_full_name text, p_phone text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if length(coalesce(trim(p_full_name), '')) < 2 then
    raise exception 'name too short';
  end if;
  update public.profiles
     set full_name = left(trim(p_full_name), 70),
         phone     = left(coalesce(trim(p_phone), ''), 24)
   where id = auth.uid();
end;
$$;

revoke all on function public.update_my_profile(text, text) from public;
revoke all on function public.update_my_profile(text, text) from anon;
grant execute on function public.update_my_profile(text, text) to authenticated;

-- تعيين أول أدمن: يتشغّل من SQL Editor بس (مش من الموقع)
create or replace function public.promote_to_admin(p_email text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id   uuid;
  v_mail text;
begin
  if auth.uid() is not null then
    raise exception 'شغّل الدالة دي من SQL Editor في Supabase بس';
  end if;

  select u.id, u.email into v_id, v_mail
  from auth.users u
  where lower(u.email) = lower(trim(p_email))
  limit 1;

  if v_id is null then
    return 'مفيش حساب بالإيميل ده. اعمل حساب من الموقع الأول.';
  end if;

  update public.profiles
     set role = 'admin', status = 'active'
   where id = v_id;

  return 'تم تعيين ' || v_mail || ' أدمن.';
end;
$$;

revoke all on function public.promote_to_admin(text) from public;
revoke all on function public.promote_to_admin(text) from anon;
revoke all on function public.promote_to_admin(text) from authenticated;

-- =========================================================
-- صلاحيات على مستوى الصفوف (RLS)
-- =========================================================
alter table public.plans     enable row level security;
alter table public.profiles  enable row level security;
alter table public.subjects  enable row level security;
alter table public.files     enable row level security;
alter table public.schedule  enable row level security;
alter table public.messages  enable row level security;
alter table public.settings  enable row level security;
alter table public.progress  enable row level security;
alter table public.favorites enable row level security;

-- plans: الزائر يشوف الباقات المتاحة، الأدمن يشوف كل حاجة ويعدّل
drop policy if exists plans_read_anon on public.plans;
create policy plans_read_anon on public.plans
  for select to anon
  using (enabled);

drop policy if exists plans_read_member on public.plans;
create policy plans_read_member on public.plans
  for select to authenticated
  using (enabled or public.is_admin());

drop policy if exists plans_admin_write on public.plans;
create policy plans_admin_write on public.plans
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- profiles: كل واحد يشوف ملفه، والأدمن يشوف الكل ويعدّل
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete on public.profiles
  for delete to authenticated
  using (public.is_admin());

-- subjects: الطلبة يشوفوا الظاهر بس، الأدمن بيدير الكل
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects
  for select to authenticated
  using (visible or public.is_admin());

drop policy if exists subjects_admin_write on public.subjects;
create policy subjects_admin_write on public.subjects
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- files: أسماء الملفات بتظهر للمسجّلين، والتحميل نفسه محمي في Storage
drop policy if exists files_read on public.files;
create policy files_read on public.files
  for select to authenticated
  using (true);

drop policy if exists files_admin_write on public.files;
create policy files_admin_write on public.files
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- schedule
drop policy if exists schedule_read on public.schedule;
create policy schedule_read on public.schedule
  for select to authenticated
  using (true);

drop policy if exists schedule_admin_write on public.schedule;
create policy schedule_admin_write on public.schedule
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- messages: قراءة للكل، كتابة باسم صاحب الحساب بس
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages
  for select to authenticated
  using (true);

drop policy if exists messages_insert_own on public.messages;
create policy messages_insert_own on public.messages
  for insert to authenticated
  with check (author_id = auth.uid());

drop policy if exists messages_delete_own on public.messages;
create policy messages_delete_own on public.messages
  for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

-- settings
-- progress: كل طالب بيقرأ ويكتب تقدّمه هو بس، والأدمن يشوف الكل
drop policy if exists progress_read on public.progress;
create policy progress_read on public.progress
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists progress_write on public.progress;
create policy progress_write on public.progress
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists progress_update on public.progress;
create policy progress_update on public.progress
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists progress_delete on public.progress;
create policy progress_delete on public.progress
  for delete to authenticated
  using (user_id = auth.uid());

-- favorites
drop policy if exists favorites_read on public.favorites;
create policy favorites_read on public.favorites
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists favorites_write on public.favorites;
create policy favorites_write on public.favorites
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists favorites_delete on public.favorites;
create policy favorites_delete on public.favorites
  for delete to authenticated
  using (user_id = auth.uid());

-- settings
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings
  for select to authenticated
  using (true);

drop policy if exists settings_admin_write on public.settings;
create policy settings_admin_write on public.settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- =========================================================
-- التخزين: bucket خاص + قراءة للمفعّلين بس
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lectures', 'lectures', false, 52428800, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 52428800,
      allowed_mime_types = array['application/pdf'];

drop policy if exists lectures_read_active on storage.objects;
create policy lectures_read_active on storage.objects
  for select to authenticated
  using (bucket_id = 'lectures' and (public.is_active_member() or public.is_admin()));

drop policy if exists lectures_admin_insert on storage.objects;
create policy lectures_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'lectures' and public.is_admin());

drop policy if exists lectures_admin_update on storage.objects;
create policy lectures_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'lectures' and public.is_admin())
  with check (bucket_id = 'lectures' and public.is_admin());

drop policy if exists lectures_admin_delete on storage.objects;
create policy lectures_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'lectures' and public.is_admin());

-- =========================================================
-- الدردشة الحقيقية (Realtime)
-- =========================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'files'
  ) then
    alter publication supabase_realtime add table public.files;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'schedule'
  ) then
    alter publication supabase_realtime add table public.schedule;
  end if;
exception
  when undefined_object then null;
  when duplicate_object then null;
end $$;

-- =========================================================
-- صلاحيات أساسية
-- =========================================================
grant usage on schema public to anon, authenticated;
grant select on public.plans to anon;
grant select, insert, update, delete on public.plans, public.profiles, public.subjects, public.files,
  public.schedule, public.messages, public.settings, public.progress, public.favorites to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active_member() to authenticated;
