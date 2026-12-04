"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type CreatePlaceState = {
  error?: string;
  success?: boolean;
  placeId?: string;
};

const PLACE_ID_PATTERN = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function createPlace(
  _previousState: CreatePlaceState,
  formData: FormData,
): Promise<CreatePlaceState> {
  const name = String(formData.get("name") ?? "").trim();
  const specialties = String(formData.get("specialties") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const priceValue = String(formData.get("average_dish_price_vnd") ?? "").trim();
  const status = String(formData.get("status") ?? "want_to_try");

  if (!name) {
    return { error: "Vui lòng nhập tên quán." };
  }

  if (priceValue && (!/^\d+$/.test(priceValue) || Number(priceValue) <= 0)) {
    return { error: "Giá dự kiến phải là số lớn hơn 0." };
  }

  if (!["want_to_try", "visited", "want_to_return"].includes(status)) {
    return { error: "Trạng thái không hợp lệ." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("places").insert({
    name,
    specialties: specialties || null,
    address: address || null,
    average_dish_price_vnd: priceValue ? Number(priceValue) : null,
    status,
  }).select("id").single();

  if (error) {
    return { error: "Không thể lưu quán. Vui lòng thử lại." };
  }

  revalidatePath("/");
  return { success: true, placeId: data.id };
}

export async function updatePlace(
  _previousState: CreatePlaceState,
  formData: FormData,
): Promise<CreatePlaceState> {
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const specialties = String(formData.get("specialties") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const priceValue = String(formData.get("average_dish_price_vnd") ?? "").trim();
  const status = String(formData.get("status") ?? "want_to_try");

  if (!PLACE_ID_PATTERN.test(id)) {
    return { error: "Không tìm thấy quán để cập nhật." };
  }

  if (!name) {
    return { error: "Vui lòng nhập tên quán." };
  }

  if (priceValue && (!/^\d+$/.test(priceValue) || Number(priceValue) <= 0 || !Number.isSafeInteger(Number(priceValue)) || Number(priceValue) > 2_147_483_647)) {
    return { error: "Giá dự kiến phải là số lớn hơn 0." };
  }

  if (!["want_to_try", "visited", "want_to_return"].includes(status)) {
    return { error: "Trạng thái không hợp lệ." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("places").update({
    name,
    specialties: specialties || null,
    address: address || null,
    average_dish_price_vnd: priceValue ? Number(priceValue) : null,
    status,
  }).eq("id", id).select("id").maybeSingle();

  if (error) {
    return { error: "Không thể lưu quán. Vui lòng thử lại." };
  }

  if (!data) {
    return { error: "Không tìm thấy quán để cập nhật." };
  }

  revalidatePath("/");
  return { success: true };
}

export async function changePlaceStatus(formData: FormData): Promise<CreatePlaceState> {
  const id = String(formData.get("id") ?? "").trim();
  const status = String(formData.get("status") ?? "");

  if (!PLACE_ID_PATTERN.test(id)) {
    return { error: "Không tìm thấy quán để cập nhật trạng thái." };
  }

  if (!["want_to_try", "visited", "want_to_return"].includes(status)) {
    return { error: "Trạng thái mới không hợp lệ." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("places")
    .update({ status })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: "Không thể đổi trạng thái. Vui lòng thử lại." };
  }

  if (!data) {
    return { error: "Không tìm thấy quán để cập nhật trạng thái." };
  }

  revalidatePath("/");
  return { success: true };
}

export async function deletePlace(
  _previousState: CreatePlaceState,
  formData: FormData,
): Promise<CreatePlaceState> {
  const id = String(formData.get("id") ?? "").trim();

  if (!PLACE_ID_PATTERN.test(id)) {
    return { error: "Không thể xóa quán. Vui lòng thử lại." };
  }

  const supabase = await createClient();

  // Confirm the row is visible to this session before cleaning up any files.
  const { data: place, error: placeLookupError } = await supabase
    .from("places")
    .select("id")
    .eq("id", id)
    .maybeSingle();

  if (placeLookupError || !place) {
    return { error: "Không tìm thấy quán để xóa." };
  }

  const [placeImagesResult, visitsResult] = await Promise.all([
    supabase.from("place_images").select("storage_path").eq("place_id", id),
    supabase.from("place_visits").select("id").eq("place_id", id),
  ]);

  if (placeImagesResult.error || visitsResult.error) {
    return { error: "Không thể tải đầy đủ dữ liệu ảnh để xóa quán." };
  }

  const visitIds = (visitsResult.data ?? []).map((visit) => visit.id);
  const visitImagesResult = visitIds.length
    ? await supabase
        .from("place_visit_images")
        .select("storage_path")
        .in("place_visit_id", visitIds)
    : { data: [], error: null };

  if (visitImagesResult.error) {
    return { error: "Không thể tải đầy đủ dữ liệu ảnh để xóa quán." };
  }

  const storagePaths = [
    ...(placeImagesResult.data ?? []).map((image) => image.storage_path),
    ...(visitImagesResult.data ?? []).map((image) => image.storage_path),
  ];

  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase
      .storage
      .from("place-images")
      .remove([...new Set(storagePaths)]);

    if (storageError) {
      return { error: "Không thể xóa hình ảnh. Quán vẫn được giữ lại; vui lòng thử lại." };
    }
  }

  const { data, error } = await supabase
    .from("places")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: "Không thể xóa quán. Vui lòng thử lại." };
  }

  if (!data) {
    return { error: "Không tìm thấy quán để xóa." };
  }

  revalidatePath("/");
  return { success: true };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  redirect("/login");
}
