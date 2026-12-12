begin;

set local role skazkids_owner;

alter table public.payments
  add column product_code text,
  add column is_test boolean not null default false,
  add constraint payments_checkout_has_key check (product_code is null or idempotency_key is not null);

create unique index payments_one_open_checkout_idx
  on public.payments (user_id, is_test)
  where product_code is not null and status in ('pending', 'waiting_for_capture');

commit;
