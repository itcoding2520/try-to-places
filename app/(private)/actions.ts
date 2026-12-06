"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { placeSlug } from "@/lib/places/slug";

export type CreatePlaceState = {
  error?: string;
  success?: boolean;
  placeId?: string;
};

const PLACE_ID_PATTERN = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function isPublicChecked(formData: FormData): boolean {
  return formData.getAll("is_public").some((value) => value === "true" || value === "on" || value === "1");
}

function getPlaceCoordinates(formData: FormData): { latitude: number | null; longitude: number | null } | { error: string } {
  const latitudeValue = String(formData.get("latitude") ?? "").trim();
  const longitudeValue = String(formData.get("longitude") ?? "").trim();
  if (!latitudeValue && !longitudeValue) return { latitude: null, longitude: null };
  if (!latitudeValue || !longitudeValue) return { error: "Vui lòng nhập đủ vị trí trên bản đồ." };
  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return { error: "Tọa độ trên bản đồ không hợp lệ." };
  }
  return { latitude, longitude };
}

export async function createPlace(
  _previousState: CreatePlaceState,
  formData: FormData,
): Promise<CreatePlaceState> {
  const name = String(formData.get("name") ?? "").trim();
  const specialties = String(formData.get("specialties") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const priceValue = String(formData.get("average_dish_price_vnd") ?? "").trim();
  const coordinates = getPlaceCoordinates(formData);
  const status = String(formData.get("status") ?? "want_to_try");
  const isPublic = isPublicChecked(formData);

  if (!name) {
    return { error: "Vui lòng nhập tên quán." };
  }
  if ("error" in coordinates) return { error: coordinates.error };

  if (priceValue && (!/^\d+$/.test(priceValue) || Number(priceValue) <= 0)) {
    return { error: "Giá dự kiến phải là số lớn hơn 0." };
  }

  if (!["want_to_try", "visited", "want_to_return"].includes(status)) {
    return { error: "Trạng thái không hợp lệ." };
  }

  const supabase = await createClient();
  if (isPublic) {
    const { data: duplicate, error: duplicateError } = await supabase.from("places").select("id").eq("is_public", true).ilike("name", name).ilike("address", address || "").limit(1).maybeSingle();
    if (duplicateError) return { error: "Không thể kiểm tra quán trùng. Vui lòng thử lại." };
    if (duplicate) return { error: "Đã có quán công khai cùng tên và địa chỉ." };
  }
  const id = crypto.randomUUID();
  const baseSlug = placeSlug(name) || "quan";
  const placeValues = {
    id,
    name,
    slug: baseSlug,
    specialties: specialties || null,
    address: address || null,
    ...coordinates,
    average_dish_price_vnd: priceValue ? Number(priceValue) : null,
    status,
    is_public: isPublic,
  };
  let { data, error } = await supabase.from("places").insert(placeValues).select("id").single();

  if (error?.code === "23505") {
    ({ data, error } = await supabase.from("places").insert({ ...placeValues, slug: `${baseSlug}-${id}` }).select("id").single());
  }

  if (error || !data) {
    if (error?.code === "23505") return { error: "Đã có quán công khai cùng tên và địa chỉ." };
    return { error: "Không thể lưu quán. Vui lòng thử lại." };
  }

  revalidateTag("public-places", "max");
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
  const coordinates = getPlaceCoordinates(formData);
  const status = String(formData.get("status") ?? "want_to_try");
  const isPublic = isPublicChecked(formData);

  if (!PLACE_ID_PATTERN.test(id)) {
    return { error: "Không tìm thấy quán để cập nhật." };
  }

  if (!name) {
    return { error: "Vui lòng nhập tên quán." };
  }
  if ("error" in coordinates) return { error: coordinates.error };

  if (priceValue && (!/^\d+$/.test(priceValue) || Number(priceValue) <= 0 || !Number.isSafeInteger(Number(priceValue)) || Number(priceValue) > 2_147_483_647)) {
    return { error: "Giá dự kiến phải là số lớn hơn 0." };
  }

  if (!["want_to_try", "visited", "want_to_return"].includes(status)) {
    return { error: "Trạng thái không hợp lệ." };
  }

  const supabase = await createClient();
  if (isPublic) {
    const { data: duplicate, error: duplicateError } = await supabase.from("places").select("id").eq("is_public", true).neq("id", id).ilike("name", name).ilike("address", address || "").limit(1).maybeSingle();
    if (duplicateError) return { error: "Không thể kiểm tra quán trùng. Vui lòng thử lại." };
    if (duplicate) return { error: "Đã có quán công khai cùng tên và địa chỉ." };
  }
  const { data, error } = await supabase.from("places").update({
    name,
    specialties: specialties || null,
    address: address || null,
    ...coordinates,
    average_dish_price_vnd: priceValue ? Number(priceValue) : null,
    status,
    is_public: isPublic,
  }).eq("id", id).select("id").maybeSingle();

  if (error) {
    if (error.code === "23505") return { error: "Đã có quán công khai cùng tên và địa chỉ." };
    return { error: "Không thể lưu quán. Vui lòng thử lại." };
  }

  if (!data) {
    return { error: "Không tìm thấy quán để cập nhật." };
  }

  revalidateTag("public-places", "max");
  revalidatePath("/");
  return { success: true };
}

export async function setPlaceWishlist(
  placeId: string,
  shouldSave: boolean,
): Promise<CreatePlaceState> {
  if (!PLACE_ID_PATTERN.test(placeId)) {
    return { error: "Không tìm thấy quán để lưu." };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
  if (!userId) return { error: "Vui lòng đăng nhập để lưu quán yêu thích." };

  if (shouldSave) {
    const { error } = await supabase.from("place_wishlists").insert({ user_id: userId, place_id: placeId });
    if (error && error.code !== "23505") return { error: "Không thể lưu quán yêu thích. Vui lòng thử lại." };
  } else {
    const { error } = await supabase.from("place_wishlists").delete().eq("user_id", userId).eq("place_id", placeId);
    if (error) return { error: "Không thể xóa quán khỏi danh sách đã lưu. Vui lòng thử lại." };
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

  revalidateTag("public-places", "max");
  revalidatePath("/");
  revalidatePath(`/places/${id}`);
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

  revalidateTag("public-places", "max");
  revalidatePath("/");
  return { success: true };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  redirect("/login");
}
