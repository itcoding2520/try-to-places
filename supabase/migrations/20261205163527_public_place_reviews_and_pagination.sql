-- Keep the personal visit journal private. This projection contains only fields
-- the owner chose to record as a review and never includes user IDs or images.
create table public.place_public_reviews (
  visit_id uuid primary key references public.place_visits (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  visited_at timestamptz not null,
  created_at timestamptz not null,
  amount_spent_vnd integer,
  review_content text,
  notes text,
  dishes_to_order text,
  rating smallint,
  food_rating smallint,
  value_rating smallint,
  atmosphere_rating smallint
);

create index place_public_reviews_place_visited_idx
  on public.place_public_reviews (place_id, visited_at desc, created_at desc);

alter table public.place_public_reviews enable row level security;
revoke all on public.place_public_reviews from public, anon, authenticated, service_role;
grant select on public.place_public_reviews to anon, authenticated;

create policy place_public_reviews_select_public
  on public.place_public_reviews for select to anon, authenticated
  using (
    exists (
      select 1 from public.places
      where places.id = place_public_reviews.place_id
        and places.is_public
    )
  );

create function private.sync_public_place_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.place_public_reviews where visit_id = old.id;
    return null;
  end if;

  if new.status <> 'completed'
    or not (
      new.rating is not null
      or new.food_rating is not null
      or new.value_rating is not null
      or new.atmosphere_rating is not null
      or nullif(btrim(new.review_content), '') is not null
      or nullif(btrim(new.notes), '') is not null
      or nullif(btrim(new.dishes_to_order), '') is not null
    ) then
    delete from public.place_public_reviews where visit_id = new.id;
    return null;
  end if;

  insert into public.place_public_reviews (
    visit_id, place_id, visited_at, created_at, amount_spent_vnd,
    review_content, notes, dishes_to_order, rating,
    food_rating, value_rating, atmosphere_rating
  ) values (
    new.id, new.place_id, new.visited_at, new.created_at, new.amount_spent_vnd,
    new.review_content, new.notes, new.dishes_to_order, new.rating,
    new.food_rating, new.value_rating, new.atmosphere_rating
  )
  on conflict (visit_id) do update set
    place_id = excluded.place_id,
    visited_at = excluded.visited_at,
    created_at = excluded.created_at,
    amount_spent_vnd = excluded.amount_spent_vnd,
    review_content = excluded.review_content,
    notes = excluded.notes,
    dishes_to_order = excluded.dishes_to_order,
    rating = excluded.rating,
    food_rating = excluded.food_rating,
    value_rating = excluded.value_rating,
    atmosphere_rating = excluded.atmosphere_rating;

  return null;
end;
$$;

revoke all on function private.sync_public_place_review() from public, anon, authenticated;

create trigger place_visits_sync_public_review
  after insert or update or delete on public.place_visits
  for each row execute function private.sync_public_place_review();

-- Backfill existing completed reviews. RLS keeps rows hidden until a place is public.
insert into public.place_public_reviews (
  visit_id, place_id, visited_at, created_at, amount_spent_vnd,
  review_content, notes, dishes_to_order, rating,
  food_rating, value_rating, atmosphere_rating
)
select
  visit.id, visit.place_id, visit.visited_at, visit.created_at, visit.amount_spent_vnd,
  visit.review_content, visit.notes, visit.dishes_to_order, visit.rating,
  visit.food_rating, visit.value_rating, visit.atmosphere_rating
from public.place_visits as visit
where visit.status = 'completed'
  and (
    visit.rating is not null
    or visit.food_rating is not null
    or visit.value_rating is not null
    or visit.atmosphere_rating is not null
    or nullif(btrim(visit.review_content), '') is not null
    or nullif(btrim(visit.notes), '') is not null
    or nullif(btrim(visit.dishes_to_order), '') is not null
  );

create or replace function private.recalculate_place_review_summary(p_place_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  calculated_average numeric;
  calculated_count integer;
begin
  select round(avg(review.average_rating), 1), count(*)::integer
  into calculated_average, calculated_count
  from (
    select visit.id,
      (
        select avg(scores.rating)::numeric
        from unnest(array_remove(array[
          visit.rating,
          visit.food_rating,
          visit.value_rating,
          visit.atmosphere_rating
        ], null)) as scores(rating)
      ) as average_rating
    from public.place_visits as visit
    where visit.place_id = p_place_id
      and visit.status = 'completed'
      and (
        visit.rating is not null
        or visit.food_rating is not null
        or visit.value_rating is not null
        or visit.atmosphere_rating is not null
        or nullif(btrim(visit.review_content), '') is not null
        or nullif(btrim(visit.notes), '') is not null
        or nullif(btrim(visit.dishes_to_order), '') is not null
      )
  ) as review;

  if calculated_count = 0 or calculated_average is null then
    delete from public.place_review_summaries where place_id = p_place_id;
  else
    insert into public.place_review_summaries (place_id, average_rating, review_count)
    values (p_place_id, calculated_average, calculated_count)
    on conflict (place_id) do update
      set average_rating = excluded.average_rating,
          review_count = excluded.review_count;
  end if;
end;
$$;
