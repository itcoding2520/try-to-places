import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Place } from "@/types/place";

type PlaceRow = Pick<Place, "id" | "name" | "slug" | "specialties" | "address" | "latitude" | "longitude" | "place_types" | "average_dish_price_vnd" | "status" | "is_public"> & { created_at: string; cached_images?: Place["images"]; public_review_summary?: Place["public_review_summary"] };
type PlaceImageRow = { id: string; place_id: string; storage_path: string; image_type: "place" | "menu"; sort_order: number };
type PublicReviewSummary = NonNullable<Place["public_review_summary"]>;

// Public rows and their signed image URLs are identical for every visitor, so
// cache this part independently from account-specific ownership and wishlist data.
async function getCachedPublicPlaces(limit: number): Promise<PlaceRow[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 300 });
  cacheTag("public-places");

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
  const { data, error } = await supabase
    .from("places")
    .select("id, name, slug, specialties, address, latitude, longitude, place_types, average_dish_price_vnd, status, is_public, created_at")
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .range(0, limit - 1);

  if (error) throw new Error(`Không thể tải danh sách quán công khai: ${error.message}`);
  const places = (data ?? []) as PlaceRow[];
  const placeIds = places.map((place) => place.id);
  if (!placeIds.length) return places;

  const { data: summaries, error: summaryError } = await supabase
    .from("place_review_summaries")
    .select("place_id,average_rating,review_count")
    .in("place_id", placeIds);
  if (summaryError) throw new Error(`Không thể tải đánh giá quán: ${summaryError.message}`);

  const reviewSummaries = new Map((summaries ?? []).map((summary) => [summary.place_id, {
    average_rating: Number(summary.average_rating),
    review_count: Number(summary.review_count),
  } satisfies PublicReviewSummary]));
  return places.map((place) => ({ ...place, public_review_summary: reviewSummaries.get(place.id) ?? null }));
}

export async function getPlaces(offset = 0): Promise<{ places: Place[]; isAuthenticated: boolean; hasMore: boolean }> {
  const supabase = await createClient();
  const [{ data: claimsData }, publicPlaces] = await Promise.all([
    supabase.auth.getClaims(),
    getCachedPublicPlaces(offset + 24),
  ]);
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  const [ownedResult, wishlistResult] = await Promise.all([
    userId
      ? supabase.from("places").select("id, name, slug, specialties, address, latitude, longitude, place_types, average_dish_price_vnd, status, is_public, created_at").eq("user_id", userId).order("created_at", { ascending: false }).range(0, offset + 23)
      : Promise.resolve({ data: [], error: null }),
    userId
      ? supabase.from("place_wishlists").select("place_id").eq("user_id", userId)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (ownedResult.error || wishlistResult.error) {
    throw new Error(`Không thể tải quán hoặc danh sách đã lưu: ${ownedResult.error?.message ?? wishlistResult.error?.message}`);
  }

  const owned = (ownedResult.data ?? []) as PlaceRow[];
  const ownedIds = new Set(owned.map((place) => place.id));

  const mergedRows = [...owned, ...publicPlaces.filter((place) => !ownedIds.has(place.id))]
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));

  // Private places keep their images and signed URLs in the request scope.
  const pageRows = mergedRows.slice(offset, offset + 24);
  const privatePlaces = pageRows;
  const privateImages = new Map<string, PlaceImageRow[]>();
  if (privatePlaces.length) {
    const { data, error } = await supabase.from("place_images").select("id, place_id, storage_path, image_type, sort_order").in("place_id", privatePlaces.map((place) => place.id));
    if (error) throw new Error(`Không thể tải ảnh quán: ${error.message}`);
    const allRows = (data ?? []) as PlaceImageRow[];
    const counts = new Map<string, number>();
    const rows = allRows.filter((image) => {
      const count = counts.get(image.place_id) ?? 0;
      counts.set(image.place_id, count + 1);
      return count < 4;
    });
    const signed = rows.length ? await supabase.storage.from("place-images").createSignedUrls(rows.map((image) => image.storage_path), 60 * 60 * 6) : { data: [], error: null };
    if (signed.error) throw new Error(`Không thể tải ảnh quán: ${signed.error.message}`);
    const urls = new Map((signed.data ?? []).flatMap((image) => image.path && image.signedUrl ? [[image.path, image.signedUrl] as const] : []));
    for (const image of rows) privateImages.set(image.place_id, [...(privateImages.get(image.place_id) ?? []), image]);
    for (const [id, rowsForPlace] of privateImages) {
      privateImages.set(id, rowsForPlace.flatMap((image) => {
        const url = urls.get(image.storage_path);
        return url ? [{ id: image.id, place_id: image.place_id, storage_path: url, image_type: image.image_type, sort_order: image.sort_order }] : [];
      }));
    }
  }

  const savedIds = new Set((wishlistResult.data ?? []).map((item) => item.place_id));
  const publicReviewSummaries = new Map(publicPlaces.map((place) => [place.id, place.public_review_summary ?? null]));
  const places = pageRows.map((place) => {
    const imageRows = privateImages.get(place.id) ?? [];
    return {
      ...place,
      is_owner: ownedIds.has(place.id),
      is_saved: savedIds.has(place.id),
      public_review_summary: place.is_public ? publicReviewSummaries.get(place.id) ?? null : null,
      images: imageRows.map((image) => ({ id: image.id, image_type: image.image_type, sort_order: image.sort_order, url: image.storage_path })),
    };
  });
  return { places: places as Place[], isAuthenticated: Boolean(userId), hasMore: offset + 24 < mergedRows.length };
}
