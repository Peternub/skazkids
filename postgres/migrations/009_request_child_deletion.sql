begin;

set local role skazkids_owner;

alter table public.children add column if not exists deletion_requested_at timestamptz;

create index if not exists children_pending_deletion_idx
  on public.children (deletion_requested_at)
  where deletion_requested_at is not null;

commit;
