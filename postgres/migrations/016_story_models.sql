begin;
set local role skazkids_owner;

alter table public.story_series alter column model_code set default 'gpt-6.1-terra';
alter table public.subscription_plans alter column model_code set default 'gpt-6.1-terra';
update public.subscription_plans set model_code = 'gpt-6.1-terra' where model_code = 'gpt-5.6-terra';

-- Меняем модель продолжения, сохраняя готовые тексты и балансы.
update public.story_series s
set model_code = case when s.pack_premium or exists (
  select 1 from public.starter_offer_orders o
  where o.series_id = s.id and o.user_id = s.user_id and o.status = 'used' and o.paid_at is not null
) then 'gpt-6.2-sol' else 'gpt-6.1-terra' end
where s.status <> 'completed' and s.model_code = 'gpt-5.6-terra';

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
  selected_model text := 'gpt-6.2-sol';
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
    selected_model := case when use_premium then 'gpt-6.2-sol' else 'gpt-6.1-terra' end;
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
