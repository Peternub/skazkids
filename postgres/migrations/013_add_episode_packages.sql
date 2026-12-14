begin;

set local role skazkids_owner;

alter table public.profiles
  add column episode_pack_balance integer not null default 0 check (episode_pack_balance >= 0);

alter table public.payments
  add column package_episodes integer check (package_episodes between 3 and 100);

alter table public.story_series
  add column uses_episode_pack boolean not null default false;

alter table public.stories
  add column uses_episode_pack boolean not null default false;

create function public.update_episode_pack_balance()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  held_before boolean := false;
  held_after boolean := false;
  target_user_id uuid;
begin
  if tg_op = 'INSERT' then
    select uses_episode_pack into new.uses_episode_pack
    from public.story_series where id = new.series_id;
    new.uses_episode_pack := coalesce(new.uses_episode_pack, false);
  end if;

  if tg_op = 'DELETE' then
    target_user_id := old.user_id;
    held_before := old.uses_episode_pack and old.status in ('pending', 'generating');
  else
    target_user_id := new.user_id;
    held_after := new.uses_episode_pack and new.status <> 'failed';
    if tg_op = 'UPDATE' then
      held_before := old.uses_episode_pack and old.status <> 'failed';
    end if;
  end if;

  if held_after and not held_before then
    update public.profiles set episode_pack_balance = episode_pack_balance - 1
    where id = target_user_id and episode_pack_balance > 0;
    if not found then
      raise exception 'EPISODE_PACK_EMPTY';
    end if;
  elsif held_before and not held_after then
    update public.profiles set episode_pack_balance = episode_pack_balance + 1
    where id = target_user_id;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

revoke all on function public.update_episode_pack_balance() from public;

create trigger stories_update_episode_pack_balance
before insert or update of status or delete on public.stories
for each row execute function public.update_episode_pack_balance();

create or replace function public.create_series_with_first_episode(
  target_user_id uuid,
  target_child_id uuid,
  series_title text,
  series_premise text,
  episode_count integer,
  target_creation_key uuid,
  target_generation_key uuid,
  target_generation_input jsonb,
  use_starter_offer boolean default false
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
  pay_from_pack boolean := false;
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
    select plan.model_code into selected_model
    from public.subscriptions subscription
    join public.subscription_plans plan on plan.id = subscription.plan_id
    where subscription.user_id = target_user_id
      and subscription.status = 'active'
      and (subscription.current_period_end is null or subscription.current_period_end > now())
      and plan.is_active = true
    order by subscription.created_at desc
    limit 1;

    if selected_model is null then
      selected_model := 'gpt-5.6-terra';
      pay_from_pack := true;
    end if;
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
    pay_from_pack,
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

commit;
