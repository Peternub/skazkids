begin;
set local role skazkids_owner;

-- Для старых сериалов включаем списание только при новых резервах.
-- Оплаченный пробный сериал уже включает все три серии.
update public.story_series s
set uses_episode_pack = true,
    pack_premium = coalesce(s.model_code = 'gpt-6.2-sol', false)
where not s.uses_episode_pack
  and not exists (
    select 1 from public.starter_offer_orders o
    where o.user_id = s.user_id and o.series_id = s.id
      and o.status = 'used' and o.paid_at is not null and s.planned_episodes = 3
  );

commit;
