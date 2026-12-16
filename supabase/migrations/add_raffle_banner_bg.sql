-- Fondo personalizado opcional para banners públicos (activo + ganadores).

alter table public.raffles
  add column if not exists banner_bg_url text;

comment on column public.raffles.banner_bg_url is
  'URL opcional de imagen de fondo para ActiveRaffleBanner y WinnersPodiumBanner.';