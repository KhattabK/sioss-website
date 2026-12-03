-- «تجمّع رجال العلم والبناء» — invite codes + members admin (3 Dec 2026).
-- Each member gets invite_code; friends joining via ?ref=<code> are stored with source = that code.
-- The admin page eiast.se/binaa/admin reads members through binaa_admin(key) (key hash below; the key itself
-- is in the founder's Desktop folder «9- تجمّع رجال العلم والبناء/مفتاح إدارة الأعضاء.txt»).

alter table public.binaa_members add column if not exists invite_code text check (invite_code ~ '^[a-z0-9]{6,10}$');
alter table public.binaa_members add column if not exists welcomed_at timestamptz;
alter table public.binaa_members add column if not exists invited_at timestamptz;
alter table public.binaa_members add column if not exists attended boolean not null default false;
alter table public.binaa_members add column if not exists grant_code text check (char_length(grant_code) <= 20);
alter table public.binaa_members add column if not exists admin_note text check (char_length(admin_note) <= 300);
create unique index if not exists binaa_members_invite_code on public.binaa_members (invite_code) where invite_code is not null;
grant insert (invite_code) on public.binaa_members to anon, authenticated;

create table if not exists public.binaa_admin_keys (key_hash text primary key, created_at timestamptz not null default now());
alter table public.binaa_admin_keys enable row level security;
revoke all on public.binaa_admin_keys from anon, authenticated;
insert into public.binaa_admin_keys (key_hash) values ('d8f2af7f7a5981476c8d0530278f68078adb955dc6403da98c713ed4ba14f2ce') on conflict do nothing;

create or replace function public.binaa_admin_ok(p_key text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from binaa_admin_keys where key_hash = encode(extensions.digest(coalesce(p_key, ''), 'sha256'), 'hex'));
$$;
revoke all on function public.binaa_admin_ok(text) from public, anon, authenticated;

-- Every member, newest first, with how many friends joined through their link.
create or replace function public.binaa_admin(p_key text) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not binaa_admin_ok(p_key) then raise exception 'denied' using errcode = '42501'; end if;
  return coalesce((select json_agg(row_to_json(x) order by x.created_at desc) from (
    select m.id, m.created_at, m.full_name, m.governorate, m.phone, m.age_group, m.field, m.roles, m.source,
           m.invite_code, m.welcomed_at, m.invited_at, m.attended, m.grant_code, m.admin_note,
           (select count(*) from binaa_members f where m.invite_code is not null and f.source = m.invite_code) as invites
      from binaa_members m) x), '[]'::json);
end $$;

-- One change to one member: welcomed / invited (stamp now or clear), attended (true/false), grant_code, admin_note.
create or replace function public.binaa_admin_set(p_key text, p_id bigint, p_field text, p_value text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not binaa_admin_ok(p_key) then raise exception 'denied' using errcode = '42501'; end if;
  if p_field = 'welcomed' then update binaa_members set welcomed_at = case when p_value = '1' then now() end where id = p_id;
  elsif p_field = 'invited' then update binaa_members set invited_at = case when p_value = '1' then now() end where id = p_id;
  elsif p_field = 'attended' then update binaa_members set attended = (p_value = '1') where id = p_id;
  elsif p_field = 'grant_code' then update binaa_members set grant_code = nullif(left(trim(p_value), 20), '') where id = p_id;
  elsif p_field = 'admin_note' then update binaa_members set admin_note = nullif(left(trim(p_value), 300), '') where id = p_id;
  else raise exception 'field'; end if;
  return found;
end $$;

revoke all on function public.binaa_admin(text) from public;
revoke all on function public.binaa_admin_set(text, bigint, text, text) from public;
grant execute on function public.binaa_admin(text) to anon, authenticated;
grant execute on function public.binaa_admin_set(text, bigint, text, text) to anon, authenticated;
