begin;

set local role skazkids_owner;

insert into public.subscription_plans (
  code, name, description, price_rub, billing_period, is_unlimited, model_code
)
values
  (
    'unlimited-plus', 'Обычные серии',
    'Создавайте сколько угодно серий с обычной моделью генерации.',
    555, 'month', true, 'gpt-5.6-terra'
  ),
  (
    'unlimited-premium', 'Премиум-серии',
    'Создавайте сколько угодно серий с премиальной моделью генерации.',
    888, 'month', true, 'gpt-6.2-sol'
  )
on conflict (code) do update
  set model_code = excluded.model_code
  where subscription_plans.model_code is distinct from excluded.model_code;

commit;
