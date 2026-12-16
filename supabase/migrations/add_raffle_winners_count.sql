-- Cantidad de premios/ganadores visibles (1, 2 o 3).

alter table public.raffles
  add column if not exists winners_count integer not null default 1;

alter table public.raffles
  drop constraint if exists raffles_winners_count_range;

alter table public.raffles
  add constraint raffles_winners_count_range check (winners_count >= 1 and winners_count <= 3);

comment on column public.raffles.winners_count is 'Premios/ganadores publicados en banners (1, 2 o 3).';