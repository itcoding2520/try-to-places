create or replace function private.default_place_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  base_slug text;
begin
  if new.slug is not null and btrim(new.slug) <> '' then
    return new;
  end if;

  base_slug := trim(both '-' from regexp_replace(
    lower(extensions.unaccent(replace(replace(new.name, 'đ', 'd'), 'Đ', 'D'))),
    '[^a-z0-9]+',
    '-',
    'g'
  ));
  base_slug := trim(trailing '-' from left(coalesce(nullif(base_slug, ''), 'quan'), 120));
  new.slug := coalesce(nullif(base_slug, ''), 'quan') || '-' || new.id::text;
  return new;
end;
$$;

revoke all on function private.default_place_slug() from public, anon, authenticated, service_role;

create trigger places_default_missing_slug
  before insert on public.places
  for each row execute function private.default_place_slug();
