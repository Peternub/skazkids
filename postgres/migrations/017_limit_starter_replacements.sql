begin;

set local role skazkids_owner;

alter table public.starter_offer_orders
  add column completed_episodes integer not null default 0 check (completed_episodes >= 0);

update public.starter_offer_orders o
set completed_episodes = (
  select count(*) from public.stories s
  where s.series_id = o.series_id and s.user_id = o.user_id and s.status = 'completed'
)
where o.status = 'used' and o.series_id is not null;

create function public.count_completed_starter_episode()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.starter_offer_orders
  set completed_episodes = completed_episodes + 1
  where series_id = new.series_id and user_id = new.user_id and status = 'used';
  return null;
end;
$$;

revoke all on function public.count_completed_starter_episode() from public;

create trigger stories_count_completed_starter_episode
  after update of status on public.stories
  for each row when (old.status <> 'completed' and new.status = 'completed')
  execute function public.count_completed_starter_episode();

commit;
