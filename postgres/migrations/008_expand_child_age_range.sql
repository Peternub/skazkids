begin;

set local role skazkids_owner;

alter table public.children
  drop constraint children_age_check,
  add constraint children_age_check check (age between 1 and 99) not valid;

commit;
