-- Optional, run once in the project's SQL editor. No browser access.
create table if not exists public.kaansen_reports (
  id uuid primary key,
  consented_at timestamptz not null default now(),
  review jsonb not null,
  notes text not null default '' check (char_length(notes) <= 1000),
  verified boolean not null default false
);
alter table public.kaansen_reports enable row level security;
revoke all on public.kaansen_reports from public,anon,authenticated;
grant select,insert on public.kaansen_reports to service_role;
insert into storage.buckets (id,name,public) values ('kaansen-clips','kaansen-clips',false)
on conflict (id) do update set public = false;
