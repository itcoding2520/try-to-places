-- When an existing visit becomes a review, publish its already-uploaded photos.
create function private.sync_public_review_images_after_review_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.place_public_review_images (id, visit_id, storage_path, sort_order)
  select image.id, image.place_visit_id, image.storage_path, image.sort_order
  from public.place_visit_images as image
  where image.place_visit_id = new.visit_id
  on conflict (id) do update set
    visit_id = excluded.visit_id,
    storage_path = excluded.storage_path,
    sort_order = excluded.sort_order;
  return null;
end;
$$;

revoke all on function private.sync_public_review_images_after_review_change() from public, anon, authenticated;

create trigger place_public_reviews_sync_images
  after insert or update on public.place_public_reviews
  for each row execute function private.sync_public_review_images_after_review_change();
