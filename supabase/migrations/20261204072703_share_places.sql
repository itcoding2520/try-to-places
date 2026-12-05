alter table public.places
  add column is_public boolean not null default false;

create index places_public_created_at_idx
  on public.places (created_at desc)
  where is_public;

drop policy places_select_own on public.places;

create policy places_select_visible
  on public.places for select to authenticated
  using ((select auth.uid()) = user_id or is_public);

create policy places_select_public
  on public.places for select to anon
  using (is_public);

grant select (
  id,
  name,
  address,
  specialties,
  place_types,
  other_type,
  average_dish_price_vnd,
  menu,
  status,
  is_public,
  created_at
) on public.places to anon;

create policy place_images_select_public
  on public.place_images for select to anon, authenticated
  using (
    exists (
      select 1
      from public.places
      where places.id = place_images.place_id
        and places.is_public
    )
  );

grant select (
  id,
  place_id,
  storage_path,
  image_type,
  sort_order,
  created_at
) on public.place_images to anon;

create policy place_images_storage_select_public
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'place-images'
    and exists (
      select 1
      from public.place_images
      join public.places on places.id = place_images.place_id
      where place_images.storage_path = storage.objects.name
        and places.is_public
    )
  );
