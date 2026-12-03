-- «تجمّع رجال العلم والبناء» — membership sign-ups from sioss.se/binaa/ (3 Dec 2026).
-- Anyone may INSERT a sign-up (anon key); nobody may read rows through the API.
-- The public page only sees counts per governorate through binaa_stats() (no names, no phones).
-- Read the members in Supabase → Table Editor → binaa_members (or the SQL editor).

create table if not exists public.binaa_members (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  full_name   text not null check (char_length(full_name) between 3 and 80),
  governorate text not null check (governorate in (
    'بغداد','البصرة','نينوى','أربيل','السليمانية','دهوك','كركوك','ديالى','الأنبار','صلاح الدين',
    'بابل','كربلاء','النجف','واسط','القادسية','ميسان','ذي قار','المثنى','حلبجة','خارج العراق')),
  phone       text not null check (char_length(phone) between 7 and 20 and phone ~ '^[+0-9 ]+$'),
  age_group   text check (age_group in ('أقل من 18','18-24','25-34','35-44','45-59','60 فأكثر')),
  field       text check (char_length(field) <= 80),
  roles       text[] not null default '{}' check (cardinality(roles) <= 6),
  note        text check (char_length(note) <= 500),
  consent     boolean not null check (consent),
  source      text check (char_length(source) <= 60)
);

alter table public.binaa_members enable row level security;

drop policy if exists binaa_members_insert on public.binaa_members;
create policy binaa_members_insert on public.binaa_members
  for insert to anon, authenticated with check (consent);

revoke all on public.binaa_members from anon, authenticated;
grant insert (full_name, governorate, phone, age_group, field, roles, note, consent, source)
  on public.binaa_members to anon, authenticated;

-- Public counts for the wall on the page: total and per governorate, nothing personal.
create or replace function public.binaa_stats()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'total', (select count(*) from binaa_members),
    'by_gov', coalesce((select json_object_agg(governorate, n)
                          from (select governorate, count(*) n from binaa_members group by governorate) g), '{}'::json)
  );
$$;
revoke all on function public.binaa_stats() from public;
grant execute on function public.binaa_stats() to anon, authenticated;
