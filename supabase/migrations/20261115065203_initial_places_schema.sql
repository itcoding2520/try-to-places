create table public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,

  name text not null
    check (btrim(name) <> ''),
  address text,
  specialties text,

  place_types text[] not null default '{}'::text[],
  other_type text,

  average_dish_price_vnd integer
    check (average_dish_price_vnd is null or average_dish_price_vnd > 0),
  menu text,

  status text not null default 'want_to_try'
    check (status in ('want_to_try', 'visited', 'want_to_return')),

  created_at timestamptz not null default now(),

  constraint places_types_allowed_check check (
    place_types <@ array[
      'cafe_garden',
      'cafe_air_conditioned',
      'cafe_play_area',
      'cafe_work_friendly',
      'family_restaurant',
      'pub',
      'restaurant',
      'other'
    ]::text[]
  ),

  constraint places_other_type_check check (
    (
      'other' = any(place_types)
      and nullif(btrim(other_type), '') is not null
    )
    or (
      'other' <> all(place_types)
      and other_type is null
    )
  ),

  constraint places_id_user_id_unique unique (id, user_id)
);

create table public.place_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  place_id uuid not null,

  status text not null default 'planned'
    check (status in ('planned', 'completed', 'cancelled')),

  planned_for timestamptz,
  visited_at timestamptz,

  review_content text,
  rating smallint,

  created_at timestamptz not null default now(),

  constraint place_visits_place_owner_fk
    foreign key (place_id, user_id)
    references public.places (id, user_id)
    on delete cascade,

  constraint place_visits_id_user_id_unique unique (id, user_id),

  constraint place_visits_status_time_check check (
    (status = 'completed' and visited_at is not null)
    or
    (status in ('planned', 'cancelled') and visited_at is null)
  ),

  constraint place_visits_rating_check check (
    rating is null or rating between 1 and 5
  ),

  constraint place_visits_review_pair_check check (
    (review_content is null and rating is null)
    or (
      status = 'completed'
      and nullif(btrim(review_content), '') is not null
      and rating is not null
    )
  )
);

create table public.place_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  place_id uuid not null,

  storage_path text not null
    check (btrim(storage_path) <> ''),
  sort_order integer not null default 0
    check (sort_order >= 0),

  created_at timestamptz not null default now(),

  constraint place_images_place_owner_fk
    foreign key (place_id, user_id)
    references public.places (id, user_id)
    on delete cascade,

  constraint place_images_unique_path unique (place_id, storage_path)
);

create table public.place_visit_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  place_visit_id uuid not null,

  storage_path text not null
    check (btrim(storage_path) <> ''),
  sort_order integer not null default 0
    check (sort_order >= 0),

  created_at timestamptz not null default now(),

  constraint place_visit_images_visit_owner_fk
    foreign key (place_visit_id, user_id)
    references public.place_visits (id, user_id)
    on delete cascade,

  constraint place_visit_images_unique_path
    unique (place_visit_id, storage_path)
);

create index places_user_created_at_idx
  on public.places (user_id, created_at desc);

create index place_visits_place_status_visited_at_idx
  on public.place_visits (place_id, status, visited_at desc);

create index place_visits_user_status_planned_for_idx
  on public.place_visits (user_id, status, planned_for);

create index place_images_place_sort_order_idx
  on public.place_images (place_id, sort_order);

create index place_visit_images_visit_sort_order_idx
  on public.place_visit_images (place_visit_id, sort_order);

revoke all on table
  public.places,
  public.place_visits,
  public.place_images,
  public.place_visit_images
from anon, public;

grant select, insert, update, delete on table
  public.places,
  public.place_visits,
  public.place_images,
  public.place_visit_images
to authenticated;

alter table public.places enable row level security;
alter table public.place_visits enable row level security;
alter table public.place_images enable row level security;
alter table public.place_visit_images enable row level security;

create policy places_select_own
  on public.places for select to authenticated
  using ((select auth.uid()) = user_id);

create policy places_insert_own
  on public.places for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy places_update_own
  on public.places for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy places_delete_own
  on public.places for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy place_visits_select_own
  on public.place_visits for select to authenticated
  using ((select auth.uid()) = user_id);

create policy place_visits_insert_own
  on public.place_visits for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy place_visits_update_own
  on public.place_visits for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy place_visits_delete_own
  on public.place_visits for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy place_images_select_own
  on public.place_images for select to authenticated
  using ((select auth.uid()) = user_id);

create policy place_images_insert_own
  on public.place_images for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy place_images_update_own
  on public.place_images for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy place_images_delete_own
  on public.place_images for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy place_visit_images_select_own
  on public.place_visit_images for select to authenticated
  using ((select auth.uid()) = user_id);

create policy place_visit_images_insert_own
  on public.place_visit_images for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.place_visits
      where id = place_visit_id
        and user_id = (select auth.uid())
        and status = 'completed'
    )
  );

create policy place_visit_images_update_own
  on public.place_visit_images for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.place_visits
      where id = place_visit_id
        and user_id = (select auth.uid())
        and status = 'completed'
    )
  );

create policy place_visit_images_delete_own
  on public.place_visit_images for delete to authenticated
  using ((select auth.uid()) = user_id);