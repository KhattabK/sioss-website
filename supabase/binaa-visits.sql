-- «مبادرة رجال العلم والبناء في العراق» — visitor counter (5 Dec 2026).
-- The page eiast.se/binaa calls binaa_hit(is_new_today) once per page view; a browser counts as one visitor per day
-- (remembered in its localStorage). The admin page reads the numbers through binaa_visits(key), same key as binaa_admin.

create table if not exists public.binaa_visits (
  day date primary key,
  views integer not null default 0,
  visitors integer not null default 0
);
alter table public.binaa_visits enable row level security;
revoke all on public.binaa_visits from anon, authenticated;

create or replace function public.binaa_hit(p_new boolean) returns void
language sql security definer set search_path = public as $$
  insert into binaa_visits (day, views, visitors)
  values ((now() at time zone 'Asia/Baghdad')::date, 1, case when p_new then 1 else 0 end)
  on conflict (day) do update
    set views = binaa_visits.views + 1,
        visitors = binaa_visits.visitors + case when p_new then 1 else 0 end;
$$;
revoke all on function public.binaa_hit(boolean) from public;
grant execute on function public.binaa_hit(boolean) to anon, authenticated;

create or replace function public.binaa_visits(p_key text) returns json
language plpgsql stable security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Baghdad')::date;
begin
  if not binaa_admin_ok(p_key) then raise exception 'denied' using errcode = '42501'; end if;
  return json_build_object(
    'today_visitors', coalesce((select visitors from binaa_visits where day = d), 0),
    'today_views',    coalesce((select views from binaa_visits where day = d), 0),
    'total_visitors', coalesce((select sum(visitors) from binaa_visits), 0),
    'total_views',    coalesce((select sum(views) from binaa_visits), 0),
    'days', coalesce((select json_agg(json_build_object('day', day, 'visitors', visitors, 'views', views) order by day desc)
                        from (select * from binaa_visits where day > d - 30) x), '[]'::json));
end $$;
revoke all on function public.binaa_visits(text) from public;
grant execute on function public.binaa_visits(text) to anon, authenticated;
