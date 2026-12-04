create unique index places_public_name_address_unique
  on public.places (
    lower(trim(name)),
    lower(coalesce(trim(address), ''))
  )
  where is_public;
