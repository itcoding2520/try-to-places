-- Public review photos are exposed only while their associated place is public.
-- The projection omits user IDs and keeps visit image metadata owner-controlled.
create table public.place_public_review_images (
  id uuid primary key references public.place_visit_images (id) on delete cascade,
  visit_id uuid not null references public.place_public_reviews (visit_id) on delete cascade,
  storage_path text not null,
  sort_order integer not null
);

create index place_public_review_images_visit_sort_idx
  on public.place_public_review_images (visit_id, sort_order);

alter table public.place_public_review_images enable row level security;
revoke all on public.place_public_review_images from public, anon, authenticated, service_role;
grant select on public.place_public_review_images to anon, authenticated;

create policy place_public_review_images_select_public
  on public.place_public_review_images for select to anon, authenticated
  using (
    exists (
      select 1
      from public.place_public_reviews as review
      join public.places as place on place.id = review.place_id
      where review.visit_id = place_public_review_images.visit_id
        and place.is_public
    )
  );

-- Allow Storage reads only for photos attached to a projected review at a
-- currently public place. Existing owner-only policies continue to apply.
create policy place_review_images_storage_select_public
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'place-images'
    and exists (
      select 1
      from public.place_public_review_images as image
      join public.place_public_reviews as review on review.visit_id = image.visit_id
      join public.places as place on place.id = review.place_id
      where image.storage_path = storage.objects.name
        and place.is_public
    )
  );

create function private.sync_public_place_review_image()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.place_public_review_images where id = old.id;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    delete from public.place_public_review_images where id = old.id;
  end if;

  insert into public.place_public_review_images (id, visit_id, storage_path, sort_order)
  select new.id, new.place_visit_id, new.storage_path, new.sort_order
  where exists (
    select 1 from public.place_public_reviews as review
    where review.visit_id = new.place_visit_id
  )
  on conflict (id) do update set
    visit_id = excluded.visit_id,
    storage_path = excluded.storage_path,
    sort_order = excluded.sort_order;

  return null;
end;
$$;

revoke all on function private.sync_public_place_review_image() from public, anon, authenticated;

create trigger place_visit_images_sync_public_review
  after insert or update or delete on public.place_visit_images
  for each row execute function private.sync_public_place_review_image();

insert into public.place_public_review_images (id, visit_id, storage_path, sort_order)
select image.id, image.place_visit_id, image.storage_path, image.sort_order
from public.place_visit_images as image
join public.place_public_reviews as review on review.visit_id = image.place_visit_id;
