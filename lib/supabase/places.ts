import { createClient } from "@/lib/supabase/server";
import type { Place } from "@/types/place";

export async function getPlaces(): Promise<Place[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("places")
    .select(
      "id, name, specialties, address, place_types, average_dish_price_vnd, status, place_images(id, storage_path, image_type, sort_order)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Không thể tải danh sách quán: ${error.message}`);
  }

  const places = data ?? [];
  const allImagePaths = places.flatMap((place) => place.place_images.map((image) => image.storage_path));
  const signedUrls = new Map<string, string>();

  if (allImagePaths.length > 0) {
    const { data: signedImages, error: signedUrlError } = await supabase
      .storage
      .from("place-images")
      .createSignedUrls(allImagePaths, 60 * 60 * 6);

    if (signedUrlError) {
      throw new Error(`Không thể tải ảnh quán: ${signedUrlError.message}`);
    }

    for (const image of signedImages ?? []) {
      if (image.path && image.signedUrl) signedUrls.set(image.path, image.signedUrl);
    }
  }

  return places.map(({ place_images, ...place }) => ({
    ...place,
    images: place_images
      .map((image) => ({
        id: image.id,
        image_type: image.image_type,
        sort_order: image.sort_order,
        url: signedUrls.get(image.storage_path),
      }))
      .filter((image): image is typeof image & { url: string } => Boolean(image.url))
      .sort((a, b) => a.sort_order - b.sort_order),
  }));
}
