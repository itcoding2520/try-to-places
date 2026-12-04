create table public.place_wishlists (
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

create index place_wishlists_user_created_idx
  on public.place_wishlists (user_id, created_at desc);

alter table public.place_wishlists enable row level security;

grant select, insert, delete on public.place_wishlists to authenticated;

create policy place_wishlists_select_own
  on public.place_wishlists for select to authenticated
  using ((select auth.uid()) = user_id);

create policy place_wishlists_insert_public_non_owned
  on public.place_wishlists for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.places
      where places.id = place_wishlists.place_id
        and places.is_public
        and places.user_id <> (select auth.uid())
    )
  );

create policy place_wishlists_delete_own
  on public.place_wishlists for delete to authenticated
  using ((select auth.uid()) = user_id);
