-- Papéis de acesso
create type public.app_role as enum ('admin', 'user');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Perfis
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  first_login boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (first_login) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

-- Papéis (separados do perfil para ninguém conseguir se promover a administrador)
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;

create policy "Users can read own roles" on public.user_roles
for select to authenticated using (auth.uid() = user_id);

create policy "Users can read own profile" on public.profiles
for select to authenticated using (auth.uid() = id);
create policy "Admins can read all profiles" on public.profiles
for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Users can update own profile" on public.profiles
for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Configuração da carteira (linha única)
create table public.config (
  id integer primary key default 1 check (id = 1),
  capital_inicial numeric not null default 1000,
  meta_percent numeric not null default 10,
  updated_at timestamptz not null default now()
);
grant select, update on public.config to authenticated;
grant all on public.config to service_role;
alter table public.config enable row level security;

create trigger config_set_updated_at before update on public.config
for each row execute function public.set_updated_at();

create policy "Members can read config" on public.config
for select to authenticated
using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'user'));
create policy "Admins can update config" on public.config
for update to authenticated
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));

-- Lançamentos diários
create table public.financial_entries (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  resultado numeric not null,
  created_at timestamptz not null default now()
);
create index financial_entries_date_idx on public.financial_entries (date);
grant select, insert, update, delete on public.financial_entries to authenticated;
grant all on public.financial_entries to service_role;
alter table public.financial_entries enable row level security;

create policy "Members can read entries" on public.financial_entries
for select to authenticated
using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'user'));
create policy "Admins can insert entries" on public.financial_entries
for insert to authenticated
with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins can update entries" on public.financial_entries
for update to authenticated
using (public.has_role(auth.uid(), 'admin'))
with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins can delete entries" on public.financial_entries
for delete to authenticated
using (public.has_role(auth.uid(), 'admin'));

-- has_role só para usuários conectados
do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon: add to authenticated before this revoke';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- Configuração inicial
insert into public.config (id, capital_inicial, meta_percent) values (1, 1000, 10);

-- Atualização ao vivo do painel
alter publication supabase_realtime add table public.financial_entries, public.config;