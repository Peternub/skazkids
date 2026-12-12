begin;

set local role skazkids_owner;

alter table public.payments
  add column renewal_consent_at timestamptz,
  add column renewal_period_end timestamptz,
  add column renewal_submitted_at timestamptz;

create unique index payments_renewal_period_idx
  on public.payments (subscription_id, renewal_period_end) where renewal_period_end is not null;

alter table public.subscriptions
  add column renewal_method_id text,
  add column renewal_amount_rub integer check (renewal_amount_rub > 0),
  add column renewal_notified_at timestamptz,
  add constraint subscriptions_active_renewal_details check (
    renewal_method_id is null or (renewal_amount_rub is not null and current_period_end is not null)
  );

create index subscriptions_due_renewal_idx on public.subscriptions (current_period_end)
  where renewal_method_id is not null and status = 'active';

commit;
