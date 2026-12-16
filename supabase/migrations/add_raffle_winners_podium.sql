-- Podio de ganadores en home y /sorteo (columnas en raffles).

alter table public.raffles
  add column if not exists show_winners_banner boolean not null default true;

alter table public.raffles
  add column if not exists winners jsonb not null default '[]'::jsonb;

alter table public.raffles
  add constraint raffles_winners_is_array check (jsonb_typeof(winners) = 'array');

comment on column public.raffles.show_winners_banner is
  'Si true y el sorteo está finished, puede mostrarse el banner público de ganadores.';
comment on column public.raffles.winners is
  'Podio: [{ place, number_label, winner_name, prize_title, prize_image_url, delivered }, ...]';