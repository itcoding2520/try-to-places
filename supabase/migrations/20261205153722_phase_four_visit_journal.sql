alter table public.place_visits
  add column amount_spent_vnd integer check (amount_spent_vnd is null or amount_spent_vnd >= 0),
  add column notes text check (notes is null or char_length(notes) <= 3000),
  add column dishes_to_order text check (dishes_to_order is null or char_length(dishes_to_order) <= 1000),
  add column food_rating smallint check (food_rating is null or food_rating between 1 and 5),
  add column value_rating smallint check (value_rating is null or value_rating between 1 and 5),
  add column atmosphere_rating smallint check (atmosphere_rating is null or atmosphere_rating between 1 and 5);

-- The existing ownership foreign keys and RLS keep visits, reviews and images private.
-- Signed visit images use user_id/visits/visit_id/... and never place_images metadata,
-- so the public-place storage policy does not expose them.
create index place_visits_user_place_idx on public.place_visits (user_id, place_id);
create index place_visit_images_user_idx on public.place_visit_images (user_id);

-- Save visit details and image metadata in one transaction after file uploads.
create function public.save_place_visit(
  p_id uuid, p_place_id uuid, p_edit boolean, p_data jsonb, p_paths text[]
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
  affected uuid;
begin
  if current_user_id is null or not exists (
    select 1 from public.places where id = p_place_id and user_id = current_user_id
  ) then raise exception 'Not allowed' using errcode = '42501'; end if;
  if exists (select 1 from unnest(p_paths) path where path not like current_user_id::text || '/visits/' || p_id::text || '/%') then
    raise exception 'Invalid image path';
  end if;
  if p_edit then
    update public.place_visits set
      visited_at = (p_data->>'visited_at')::timestamptz, status = 'completed',
      amount_spent_vnd = (p_data->>'amount_spent_vnd')::integer,
      notes = p_data->>'notes', dishes_to_order = p_data->>'dishes_to_order',
      food_rating = (p_data->>'food_rating')::smallint,
      value_rating = (p_data->>'value_rating')::smallint,
      atmosphere_rating = (p_data->>'atmosphere_rating')::smallint
    where id = p_id and place_id = p_place_id and user_id = current_user_id
    returning id into affected;
    if affected is null then raise exception 'Visit not found'; end if;
  else
    insert into public.place_visits (id, user_id, place_id, status, visited_at, amount_spent_vnd, notes, dishes_to_order, food_rating, value_rating, atmosphere_rating)
    values (p_id, current_user_id, p_place_id, 'completed', (p_data->>'visited_at')::timestamptz,
      (p_data->>'amount_spent_vnd')::integer, p_data->>'notes', p_data->>'dishes_to_order',
      (p_data->>'food_rating')::smallint, (p_data->>'value_rating')::smallint, (p_data->>'atmosphere_rating')::smallint);
  end if;
  insert into public.place_visit_images (user_id, place_visit_id, storage_path, sort_order)
    select current_user_id, p_id, path, ord::integer - 1 from unnest(p_paths) with ordinality as paths(path, ord);
end;
$$;
revoke all on function public.save_place_visit(uuid, uuid, boolean, jsonb, text[]) from public, anon;
grant execute on function public.save_place_visit(uuid, uuid, boolean, jsonb, text[]) to authenticated;
