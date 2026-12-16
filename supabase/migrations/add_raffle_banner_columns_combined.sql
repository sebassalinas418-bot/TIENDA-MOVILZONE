-- Ejecutar UNA VEZ en Supabase SQL Editor si falla "show_winners_banner" / winners / winners_count.

alter table public.raffles
  add column if not exists show_winners_banner boolean not null default true;

alter table public.raffles
  add column if not exists winners jsonb not null default '[]'::jsonb;

alter table public.raffles
  add column if not exists winners_count integer not null default 1;

alter table public.raffles
  drop constraint if exists raffles_winners_is_array;

alter table public.raffles
  add constraint raffles_winners_is_array check (jsonb_typeof(winners) = 'array');

alter table public.raffles
  drop constraint if exists raffles_winners_count_range;

alter table public.raffles
  add constraint raffles_winners_count_range check (winners_count >= 1 and winners_count <= 3);

comment on column public.raffles.show_winners_banner is
  'Banner público de ganadores cuando el sorteo está finished.';
comment on column public.raffles.winners is
  'Premios y ganadores: place, prize_title, prize_image_url, prize_description, number_label, winner_name, delivered.';
comment on column public.raffles.winners_count is 'Cantidad de premios en banners (1, 2 o 3).';