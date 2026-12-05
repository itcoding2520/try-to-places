create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- This table contains aggregates only. Its RLS policy exposes them only while
-- the associated place is public; visit notes and source rows stay private.
create table public.place_review_summaries (
  place_id uuid primary key references public.places (id) on delete cascade,
  average_rating numeric(2, 1) not null check (average_rating between 1 and 5),
  review_count integer not null check (review_count > 0)
);

alter table public.place_review_summaries enable row level security;

create policy place_review_summaries_select_public
  on public.place_review_summaries for select to anon, authenticated
  using (
    exists (
      select 1 from public.places
      where places.id = place_review_summaries.place_id
        and places.is_public
    )
  );

revoke all on public.place_review_summaries from public, anon, authenticated, service_role;
grant select on public.place_review_summaries to anon, authenticated;

create function private.recalculate_place_review_summary(p_place_id uuid)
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
      avg(scores.rating)::numeric as average_rating
    from public.place_visits as visit
    cross join lateral unnest(array_remove(array[
      visit.rating,
      visit.food_rating,
      visit.value_rating,
      visit.atmosphere_rating
    ], null)) as scores(rating)
    where visit.place_id = p_place_id
      and visit.status = 'completed'
    group by visit.id
  ) as review
  where review.average_rating is not null;

  if calculated_count = 0 then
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

create function private.sync_place_review_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.recalculate_place_review_summary(old.place_id);
  elsif tg_op = 'UPDATE' then
    if old.place_id is distinct from new.place_id then
      perform private.recalculate_place_review_summary(old.place_id);
    end if;
    perform private.recalculate_place_review_summary(new.place_id);
  else
    perform private.recalculate_place_review_summary(new.place_id);
  end if;
  return null;
end;
$$;

revoke all on function private.recalculate_place_review_summary(uuid) from public, anon, authenticated;
revoke all on function private.sync_place_review_summary() from public, anon, authenticated;

create trigger place_visits_sync_review_summary
  after insert or update or delete on public.place_visits
  for each row execute function private.sync_place_review_summary();

do $$
declare
  place_row record;
begin
  for place_row in select id from public.places loop
    perform private.recalculate_place_review_summary(place_row.id);
  end loop;
end;
$$;
