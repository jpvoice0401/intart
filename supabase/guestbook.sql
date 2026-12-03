-- Run this entire file in the Supabase SQL Editor for the intended project.
-- No other example's tables or policies are changed.
begin;

create table if not exists public.guestbook_entries (
  id uuid primary key default gen_random_uuid(),
  name text not null constraint guestbook_name_length check (
    char_length(name) between 1 and 40 and name ~ '[^[:space:]]'
  ),
  message text not null constraint guestbook_message_length check (
    char_length(message) between 1 and 500 and message ~ '[^[:space:]]'
  ),
  created_at timestamptz not null default now()
);

create index if not exists guestbook_entries_newest_idx
  on public.guestbook_entries (created_at desc, id desc);

alter table public.guestbook_entries enable row level security;

-- The browser can read and insert only. It cannot forge creation timestamps,
-- update notes, delete notes, truncate the table, or change its schema.
revoke all on table public.guestbook_entries from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on table public.guestbook_entries to anon, authenticated;
grant insert (id, name, message) on public.guestbook_entries to anon, authenticated;

drop policy if exists "Guestbook public read" on public.guestbook_entries;
create policy "Guestbook public read" on public.guestbook_entries
  for select to anon, authenticated using (true);

drop policy if exists "Guestbook public insert" on public.guestbook_entries;
create policy "Guestbook public insert" on public.guestbook_entries
  for insert to anon, authenticated with check (true);

-- Idempotent: running this file again does not duplicate publication membership.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'guestbook_entries'
  ) then
    alter publication supabase_realtime add table public.guestbook_entries;
  end if;
end $$;

commit;
