create extension if not exists unaccent with schema extensions;

alter table public.places
  add column slug text;

do $$
declare
  place_row record;
  base_slug text;
  candidate_slug text;
  suffix integer;
begin
  for place_row in
    select id, name
    from public.places
    order by created_at desc, id desc
  loop
    base_slug := trim(both '-' from regexp_replace(
      lower(extensions.unaccent(replace(replace(place_row.name, 'đ', 'd'), 'Đ', 'D'))),
      '[^a-z0-9]+',
      '-',
      'g'
    ));
    base_slug := coalesce(nullif(base_slug, ''), 'quan');
    candidate_slug := base_slug;
    suffix := 0;

    while exists (
      select 1 from public.places where slug = candidate_slug
    ) loop
      suffix := suffix + 1;
      candidate_slug := base_slug || '-' || place_row.id::text;
      if suffix > 1 then
        candidate_slug := candidate_slug || '-' || suffix::text;
      end if;
    end loop;

    update public.places
    set slug = candidate_slug
    where id = place_row.id;
  end loop;
end;
$$;

alter table public.places
  alter column slug set not null,
  add constraint places_slug_not_blank check (btrim(slug) <> '');

create unique index places_slug_unique_idx
  on public.places (slug);

grant select (slug) on public.places to anon;
