begin;

set local role skazkids_owner;

alter table public.children
  add column if not exists consent_version text,
  add column if not exists consent_recorded_at timestamptz,
  add column if not exists representative_confirmed_at timestamptz;

commit;
