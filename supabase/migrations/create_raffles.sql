-- Sorteos digitales (Movil Zone). Aislado: no toca products, carrito ni catálogo.
-- Aplicar en SQL Editor de Supabase o vía CLI.

create table if not exists public.raffles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  image_url text not null default '',
  ticket_price numeric(12, 2) not null check (ticket_price >= 0),
  total_numbers integer not null check (total_numbers > 0 and total_numbers <= 10000),
  alias_transferencia text not null default '',
  whatsapp_number text not null default '',
  draw_date timestamptz not null,
  status text not null default 'active'
    check (status in ('active', 'paused', 'finished')),
  winning_number text,
  created_at timestamptz not null default now(),
  constraint raffles_winning_number_format check (
    winning_number is null
    or winning_number ~ '^[0-9]+$'
  )
);

create index if not exists raffles_status_draw_date_idx
  on public.raffles (status, draw_date desc);

create table if not exists public.raffle_tickets (
  id uuid primary key default gen_random_uuid(),
  raffle_id uuid not null references public.raffles (id) on delete cascade,
  number_label text not null,
  buyer_name text,
  buyer_phone text,
  status text not null default 'available'
    check (status in ('available', 'reserved', 'paid')),
  reserved_at timestamptz,
  paid_at timestamptz,
  constraint raffle_tickets_unique_number unique (raffle_id, number_label)
);

create index if not exists raffle_tickets_raffle_status_idx
  on public.raffle_tickets (raffle_id, status);

create index if not exists raffle_tickets_raffle_number_idx
  on public.raffle_tickets (raffle_id, number_label);

-- Vista pública: grilla sin datos del comprador (usar desde el cliente anónimo).
create or replace view public.raffle_tickets_public
with (security_invoker = true) as
select
  id,
  raffle_id,
  number_label,
  status,
  reserved_at,
  paid_at
from public.raffle_tickets;

alter table public.raffles enable row level security;
alter table public.raffle_tickets enable row level security;

-- Lectura pública del sorteo.
drop policy if exists "raffles_select_public" on public.raffles;
create policy "raffles_select_public"
  on public.raffles
  for select
  to anon, authenticated
  using (true);

-- Lectura directa de tickets (server con service_role; evitar exponer buyer_* en el front).
drop policy if exists "raffle_tickets_select_public" on public.raffle_tickets;
create policy "raffle_tickets_select_public"
  on public.raffle_tickets
  for select
  to anon, authenticated
  using (true);

-- Escritura solo vía backend (service_role omite RLS).
drop policy if exists "raffles_no_public_insert" on public.raffles;
create policy "raffles_no_public_insert"
  on public.raffles for insert to anon, authenticated with check (false);

drop policy if exists "raffles_no_public_update" on public.raffles;
create policy "raffles_no_public_update"
  on public.raffles for update to anon, authenticated using (false) with check (false);

drop policy if exists "raffles_no_public_delete" on public.raffles;
create policy "raffles_no_public_delete"
  on public.raffles for delete to anon, authenticated using (false);

drop policy if exists "raffle_tickets_no_public_insert" on public.raffle_tickets;
create policy "raffle_tickets_no_public_insert"
  on public.raffle_tickets for insert to anon, authenticated with check (false);

drop policy if exists "raffle_tickets_no_public_update" on public.raffle_tickets;
create policy "raffle_tickets_no_public_update"
  on public.raffle_tickets for update to anon, authenticated using (false) with check (false);

drop policy if exists "raffle_tickets_no_public_delete" on public.raffle_tickets;
create policy "raffle_tickets_no_public_delete"
  on public.raffle_tickets for delete to anon, authenticated using (false);

grant select on public.raffles to anon, authenticated;
grant select on public.raffle_tickets to anon, authenticated;
grant select on public.raffle_tickets_public to anon, authenticated;

comment on view public.raffle_tickets_public is
  'Grilla pública de números sin buyer_name ni buyer_phone.';
comment on table public.raffles is 'Sorteos digitales Movil Zone.';
comment on table public.raffle_tickets is 'Números de cada sorteo (reserva y pago).';