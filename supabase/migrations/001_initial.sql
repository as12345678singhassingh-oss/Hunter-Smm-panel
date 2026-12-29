
-- Hunter SMM Panel schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price_per_unit numeric(12,4) not null check (price_per_unit >= 0),
  unit_label text not null default 'unit',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  amount numeric(12,2) not null check (amount <> 0),
  entry_type text not null check (entry_type in ('credit','debit','refund','admin_adjustment')),
  reference text,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  service_id uuid not null references public.services(id),
  target_url text not null,
  quantity integer not null check (quantity between 1 and 100000),
  unit_price numeric(12,4) not null check (unit_price >= 0),
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'pending'
    check (status in ('pending','processing','completed','cancelled','refunded','failed')),
  provider_order_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create index if not exists wallet_user_created_idx on public.wallet_ledger(user_id, created_at desc);
create index if not exists services_active_idx on public.services(active);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id, username)
  values (new.id, nullif(new.raw_user_meta_data->>'username',''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.wallet_balance(p_user_id uuid)
returns numeric language sql stable security invoker
as $$
  select coalesce(sum(amount),0)::numeric(12,2)
  from public.wallet_ledger
  where user_id = p_user_id;
$$;

alter table public.profiles enable row level security;
alter table public.services enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.orders enable row level security;

create policy "user can read own profile"
on public.profiles for select to authenticated
using (id = auth.uid());

create policy "authenticated users read active services"
on public.services for select to authenticated
using (active = true or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.is_admin
));

create policy "users read own ledger, admins read all"
on public.wallet_ledger for select to authenticated
using (user_id = auth.uid() or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.is_admin
));

create policy "users read own orders, admins read all"
on public.orders for select to authenticated
using (user_id = auth.uid() or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.is_admin
));

insert into public.services(name, description, price_per_unit, unit_label)
values
('Content calendar planning','Plan original posts and a publishing schedule.',25,'plan'),
('Caption writing','Writing support for content on an account you own.',10,'caption'),
('Profile audit','Review public profile presentation and content clarity.',50,'audit')
on conflict do nothing;

create or replace function public.place_panel_order(
  p_user_id uuid,
  p_service_id uuid,
  p_target_url text,
  p_quantity integer
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_service public.services%rowtype;
  v_total numeric(12,2);
  v_balance numeric(12,2);
  v_order public.orders%rowtype;
begin
  if p_quantity < 1 or p_quantity > 100000 then
    raise exception 'Invalid quantity';
  end if;
  if p_target_url !~* '^https://[^[:space:]]+$' then
    raise exception 'HTTPS URL required';
  end if;

  select * into v_service from public.services
    where id = p_service_id and active = true for share;
  if not found then raise exception 'Service unavailable'; end if;

  v_total := round(v_service.price_per_unit * p_quantity, 2);
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then raise exception 'User profile not found'; end if;
  select coalesce(sum(amount),0) into v_balance
    from public.wallet_ledger where user_id = p_user_id;
  if v_balance < v_total then raise exception 'Insufficient wallet balance'; end if;

  insert into public.orders(user_id,service_id,target_url,quantity,unit_price,total,status)
    values(p_user_id,p_service_id,p_target_url,p_quantity,v_service.price_per_unit,v_total,'pending')
    returning * into v_order;

  if v_total > 0 then
    insert into public.wallet_ledger(user_id,amount,entry_type,reference,note)
      values(p_user_id,-v_total,'debit',v_order.id::text,'Order debit');
  end if;

  return jsonb_build_object('id',v_order.id,'status',v_order.status,'total',v_order.total);
end;
$$;

revoke all on function public.place_panel_order(uuid,uuid,text,integer) from public, anon, authenticated;
grant execute on function public.place_panel_order(uuid,uuid,text,integer) to service_role;
