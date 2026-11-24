create policy place_images_storage_select_own
  on storage.objects for select to authenticated
  using (
    bucket_id = 'place-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy place_images_storage_insert_own
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'place-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy place_images_storage_update_own
  on storage.objects for update to authenticated
  using (
    bucket_id = 'place-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'place-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy place_images_storage_delete_own
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'place-images'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );