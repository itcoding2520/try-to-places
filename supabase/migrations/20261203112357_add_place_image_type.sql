alter table public.place_images
  add column image_type text not null default 'place'
  check (image_type in ('place', 'menu'));

create index place_images_place_type_sort_order_idx
  on public.place_images (place_id, image_type, sort_order);
