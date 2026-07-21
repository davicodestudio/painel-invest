-- Create tables
CREATE TABLE public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  role text not null check (role in ('admin', 'user')),
  nome text
);

CREATE TABLE public.config (
  id integer primary key default 1 check (id = 1),
  capital_inicial numeric not null default 1000,
  meta_percent numeric not null default 10
);

CREATE TABLE public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  resultado numeric not null,
  created_at timestamptz default now()
);

-- RLS
alter table public.profiles enable row level security;
alter table public.config enable row level security;
alter table public.financial_entries enable row level security;

-- Profiles Policies
create policy "Users can read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Admins can read all profiles" on public.profiles for select using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- Config Policies
create policy "Everyone can read config" on public.config for select using (auth.uid() is not null);
create policy "Admins can update config" on public.config for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins can insert config" on public.config for insert with check (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- Entries Policies
create policy "Everyone can read entries" on public.financial_entries for select using (auth.uid() is not null);
create policy "Admins can insert entries" on public.financial_entries for insert with check (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins can update entries" on public.financial_entries for update using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);
create policy "Admins can delete entries" on public.financial_entries for delete using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- Seed Config
insert into public.config (id, capital_inicial, meta_percent) values (1, 1000, 10);
