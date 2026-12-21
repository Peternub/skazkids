begin;
set local role skazkids_owner;

create table public.telegram_notifications (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('purchase', 'child_profile')),
  subject_id uuid not null,
  product_code text,
  amount_rub integer,
  created_at timestamptz not null default now(),
  unique (kind, subject_id)
);

grant select, update, delete on public.telegram_notifications to skazkids_app;

create function public.enqueue_telegram_notification()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_table_name = 'payments' then
    insert into public.telegram_notifications (kind, subject_id, product_code, amount_rub)
    values ('purchase', new.id, new.product_code, new.amount_rub)
    on conflict (kind, subject_id) do nothing;
  else
    insert into public.telegram_notifications (kind, subject_id)
    values ('child_profile', new.id);
  end if;
  return null;
end;
$$;

revoke all on function public.enqueue_telegram_notification() from public;

create trigger payments_enqueue_telegram_notification
after update of status on public.payments
for each row when (
  old.status is distinct from new.status and new.status = 'succeeded'
  and new.paid_at is not null and not new.is_test and new.product_code is not null
)
execute function public.enqueue_telegram_notification();

create trigger children_enqueue_telegram_notification
after insert on public.children
for each row execute function public.enqueue_telegram_notification();

commit;
