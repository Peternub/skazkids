begin;

set local role skazkids_owner;

alter table public.profiles
  add column premium_episode_pack_balance integer not null default 0 check (premium_episode_pack_balance >= 0);
alter table public.payments
  add column package_premium boolean not null default false,
  add constraint payments_premium_package_quantity check (not package_premium or package_episodes is not null);
alter table public.story_series add column pack_premium boolean not null default false;
alter table public.stories add column pack_premium boolean not null default false;

insert into public.subscription_plans
  (code, name, description, price_rub, billing_period, is_unlimited, model_code)
values
  ('series-unlimited-standard', 'Безлимит', 'Обычные текстовые серии без ограничений в течение месяца.', 399, 'month', true, 'gpt-5.6-terra'),
  ('series-unlimited-premium', 'Премиум-безлимит', 'Премиум-серии без ограничений в течение месяца.', 666, 'month', true, 'gpt-6.2-sol');

create function public.has_monthly_episode_access(target_user_id uuid, premium boolean)
returns boolean
language sql
stable
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
    where s.user_id = target_user_id
      and s.status = 'active'
      and p.is_active
      and (s.current_period_end is null or s.current_period_end > now())
      and (not premium or p.model_code = 'gpt-6.2-sol')
  );
$$;

revoke all on function public.has_monthly_episode_access(uuid, boolean) from public;
grant execute on function public.has_monthly_episode_access(uuid, boolean) to skazkids_app;

create or replace function public.update_episode_pack_balance()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  held_before boolean := false;
  held_after boolean := false;
  recalculate boolean := false;
  target_user_id uuid;
  premium boolean;
  adjustment integer;
begin
  if tg_op = 'INSERT' then
    recalculate := true;
  elsif tg_op = 'UPDATE' then
    recalculate := old.status = 'failed' and new.status <> 'failed';
  end if;

  if recalculate then
    select s.uses_episode_pack and not public.has_monthly_episode_access(new.user_id, s.pack_premium),
           s.pack_premium
      into new.uses_episode_pack, new.pack_premium
    from public.story_series s where s.id = new.series_id;
    new.uses_episode_pack := coalesce(new.uses_episode_pack, false);
    new.pack_premium := coalesce(new.pack_premium, false);
  end if;

  if tg_op = 'DELETE' then
    target_user_id := old.user_id;
    premium := old.pack_premium;
    held_before := old.uses_episode_pack and old.status in ('pending', 'generating');
  else
    target_user_id := new.user_id;
    premium := new.pack_premium;
    held_after := new.uses_episode_pack and new.status <> 'failed';
    if tg_op = 'UPDATE' then
      held_before := old.uses_episode_pack and old.status <> 'failed';
    end if;
  end if;

  adjustment := held_before::integer - held_after::integer;
  if adjustment <> 0 then
    update public.profiles
    set episode_pack_balance = episode_pack_balance + case when premium then 0 else adjustment end,
        premium_episode_pack_balance = premium_episode_pack_balance + case when premium then adjustment else 0 end
    where id = target_user_id
      and (adjustment > 0 or case when premium then premium_episode_pack_balance else episode_pack_balance end > 0);
    if not found and adjustment < 0 then
      raise exception 'EPISODE_PACK_EMPTY';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create or replace function public.create_series_with_first_episode(
  target_user_id uuid,
  target_child_id uuid,
  series_title text,
  series_premise text,
  episode_count integer,
  target_creation_key uuid,
  target_generation_key uuid,
  target_generation_input jsonb,
  use_starter_offer boolean,
  use_premium boolean
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  created_series_id uuid;
  created_story_id uuid;
  selected_model text := 'gpt-5.6-terra';
  offer_order public.starter_offer_orders%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(target_user_id::text, 0));

  select id into created_series_id
  from public.story_series
  where user_id = target_user_id and creation_key = target_creation_key;

  if created_series_id is not null then
    select id into created_story_id
    from public.stories
    where series_id = created_series_id and episode_number = 1;

    return jsonb_build_object(
      'series_id', created_series_id,
      'story_id', created_story_id
    );
  end if;

  if not exists (
    select 1
    from public.children
    where id = target_child_id and user_id = target_user_id
  ) then
    raise exception 'CHILD_NOT_FOUND';
  end if;

  if episode_count <> 3 and (episode_count < 8 or episode_count > 16) then
    raise exception 'INVALID_EPISODE_COUNT';
  end if;

  perform public.expire_stale_story_generations(target_user_id);

  if exists (
    select 1
    from public.stories
    where user_id = target_user_id and status in ('pending', 'generating')
  ) then
    raise exception 'GENERATION_ALREADY_RUNNING';
  end if;

  if use_starter_offer then
    if episode_count <> 3 then
      raise exception 'STARTER_OFFER_REQUIRES_THREE_EPISODES';
    end if;

    select * into offer_order
    from public.starter_offer_orders
    where user_id = target_user_id
    for update;

    if offer_order.user_id is null
      or offer_order.status <> 'paid'
      or offer_order.series_id is not null then
      raise exception 'STARTER_OFFER_NOT_AVAILABLE';
    end if;
  else
    selected_model := case when use_premium then 'gpt-6.2-sol' else 'gpt-5.6-terra' end;
  end if;

  insert into public.story_series (
    user_id,
    child_id,
    title,
    premise,
    planned_episodes,
    status,
    model_code,
    uses_episode_pack,
    pack_premium,
    creation_key
  )
  values (
    target_user_id,
    target_child_id,
    series_title,
    series_premise,
    episode_count,
    'pending',
    selected_model,
    not use_starter_offer,
    use_premium and not use_starter_offer,
    target_creation_key
  )
  returning id into created_series_id;

  insert into public.stories (
    user_id,
    child_id,
    series_id,
    episode_number,
    theme,
    status,
    generation_key,
    generation_input
  )
  values (
    target_user_id,
    target_child_id,
    created_series_id,
    1,
    'Серия 1',
    'pending',
    target_generation_key,
    coalesce(target_generation_input, '{}'::jsonb)
  )
  returning id into created_story_id;

  if use_starter_offer then
    update public.starter_offer_orders
    set
      status = 'used',
      series_id = created_series_id,
      consumed_at = now()
    where user_id = target_user_id;
  end if;

  return jsonb_build_object(
    'series_id', created_series_id,
    'story_id', created_story_id
  );
end;
$$;

revoke all on function public.create_series_with_first_episode(uuid, uuid, text, text, integer, uuid, uuid, jsonb, boolean, boolean) from public;
grant execute on function public.create_series_with_first_episode(uuid, uuid, text, text, integer, uuid, uuid, jsonb, boolean, boolean) to skazkids_app;

commit;
