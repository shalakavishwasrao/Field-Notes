create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null default '',
  contact text not null default '',
  created_at timestamptz not null default now()
);

create table public.agent_shop_assignments (
  agent_id uuid not null references auth.users(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (agent_id, shop_id)
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  client_visit_id text not null,
  agent_id uuid not null references auth.users(id) on delete cascade,
  shop_id uuid not null references public.shops(id),
  shop_name text not null,
  outcome text not null check (outcome in ('Interested', 'Follow-up', 'Not Interested', 'Closed')),
  notes text not null default '',
  created_at timestamptz not null,
  date_key date not null,
  follow_up_date date,
  location jsonb,
  products jsonb not null default '[]'::jsonb,
  unique (agent_id, client_visit_id)
);

create index visits_agent_date_idx on public.visits (agent_id, date_key desc);
create index shop_assignments_agent_idx on public.agent_shop_assignments (agent_id);

alter table public.shops enable row level security;
alter table public.agent_shop_assignments enable row level security;
alter table public.visits enable row level security;

create policy "Agents read their assigned shops"
  on public.shops for select to authenticated
  using (
    exists (
      select 1
      from public.agent_shop_assignments assignment
      where assignment.shop_id = shops.id
        and assignment.agent_id = (select auth.uid())
    )
  );

create policy "Agents read their own shop assignments"
  on public.agent_shop_assignments for select to authenticated
  using (agent_id = (select auth.uid()));

create policy "Agents read their own visits"
  on public.visits for select to authenticated
  using (agent_id = (select auth.uid()));

create policy "Agents insert visits for assigned shops"
  on public.visits for insert to authenticated
  with check (
    agent_id = (select auth.uid())
    and exists (
      select 1
      from public.agent_shop_assignments assignment
      where assignment.agent_id = (select auth.uid())
        and assignment.shop_id = visits.shop_id
    )
  );

revoke all on public.shops, public.agent_shop_assignments, public.visits from anon;
revoke all on public.shops, public.agent_shop_assignments, public.visits from authenticated;
grant select on public.shops, public.agent_shop_assignments to authenticated;
grant select, insert on public.visits to authenticated;
