import { createClient } from "./server";
import type { Place, PlaceVisit } from "@/types/place";
import { uuidPattern } from "@/lib/places/status";
import { placeSlug } from "@/lib/places/slug";

export const PUBLIC_REVIEW_PAGE_SIZE = 10;

export type PublicPlaceReview = {
  visit_id: string;
  visited_at: string;
  created_at: string;
  amount_spent_vnd: number | null;
  review_content: string | null;
  notes: string | null;
  dishes_to_order: string | null;
  rating: number | null;
  food_rating: number | null;
  value_rating: number | null;
  atmosphere_rating: number | null;
  images: { id: string; url: string }[];
};

export async function getPlaceDetail(idOrSlug: string, requestedReviewPage = 1, includeReviews = false) {
  const db = await createClient();
  const claimsPromise = db.auth.getClaims();
  let userId: string | null = null;
  const fields = "id,name,address,specialties,place_types,average_dish_price_vnd,status,is_public";
  let id = idOrSlug;
  if (!uuidPattern.test(idOrSlug)) {
    const [{ data: claimsData }, { data: candidates, error: lookupError }] = await Promise.all([
      claimsPromise,
      db.from("places").select("id,name").order("created_at", { ascending: false }),
    ]);
    userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
    if (lookupError) throw new Error("Không thể tải quán. Vui lòng thử lại.");
    const matches = (candidates ?? []).filter((candidate) => placeSlug(candidate.name) === idOrSlug);
    if (!matches.length) return null;
    if (userId) {
      const { data: ownedCandidates, error: ownedCandidatesError } = await db.from("places").select("id,name").eq("user_id", userId).in("id", matches.map((candidate) => candidate.id));
      if (ownedCandidatesError) throw new Error("Không thể tải quán. Vui lòng thử lại.");
      const matchingIds = new Set(matches.map((candidate) => candidate.id));
      id = ownedCandidates?.find((candidate) => matchingIds.has(candidate.id))?.id ?? matches[0].id;
    } else id = matches[0].id;
  }
  const [{ data: claimsData }, { data: row, error }, { data: imageRows, error: imageError }, { data: reviewRow, error: reviewError }] = await Promise.all([
    claimsPromise,
    db.from("places").select(fields).eq("id", id).maybeSingle(),
    db.from("place_images").select("id,storage_path,image_type,sort_order").eq("place_id", id).order("sort_order"),
    db.from("place_review_summaries").select("average_rating,review_count").eq("place_id", id).maybeSingle(),
  ]);
  userId = userId ?? (typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null);
  if (error) throw new Error("Không thể tải quán. Vui lòng thử lại.");
  if (!row) return null;
  if (imageError) throw new Error("Không thể tải ảnh quán.");
  if (reviewError) throw new Error("Không thể tải đánh giá quán.");
  const { data: owned, error: ownerError } = userId
    ? await db.from("places").select("id").eq("id", id).eq("user_id", userId).maybeSingle()
    : { data: null, error: null };
  if (ownerError) throw new Error("Không thể tải quán. Vui lòng thử lại.");
  let reviews: PublicPlaceReview[] = [];
  let reviewCount = Number(reviewRow?.review_count ?? 0);
  let reviewPage = 1;
  let reviewTotalPages = 0;
  let reviewImageRows: { id: string; visit_id: string; storage_path: string; sort_order: number }[] = [];
  if (row.is_public && includeReviews) {
    const page = Number.isInteger(requestedReviewPage) && requestedReviewPage > 0 ? requestedReviewPage : 1;
    const fetchPage = async (currentPage: number) => db.from("place_public_reviews")
      .select("visit_id,visited_at,created_at,amount_spent_vnd,review_content,notes,dishes_to_order,rating,food_rating,value_rating,atmosphere_rating", { count: "exact" })
      .eq("place_id", id)
      .order("visited_at", { ascending: false })
      .order("created_at", { ascending: false })
      .range((currentPage - 1) * PUBLIC_REVIEW_PAGE_SIZE, currentPage * PUBLIC_REVIEW_PAGE_SIZE - 1);
    let result = await fetchPage(page);
    if (result.error) throw new Error("Không thể tải đánh giá quán.");
    reviewCount = result.count ?? 0;
    reviewTotalPages = Math.ceil(reviewCount / PUBLIC_REVIEW_PAGE_SIZE);
    reviewPage = reviewTotalPages ? Math.min(page, reviewTotalPages) : 1;
    if (reviewPage !== page) {
      result = await fetchPage(reviewPage);
      if (result.error) throw new Error("Không thể tải đánh giá quán.");
    }
    reviews = (result.data ?? []) as PublicPlaceReview[];
    if (reviews.length) {
      const { data: imageRows, error: reviewImageError } = await db.from("place_public_review_images")
        .select("id,visit_id,storage_path,sort_order")
        .in("visit_id", reviews.map((review) => review.visit_id))
        .order("sort_order");
      if (reviewImageError) throw new Error("Không thể tải ảnh đánh giá quán.");
      reviewImageRows = imageRows ?? [];
    }
  }
  const imagePaths = imageRows ?? [];
  const [signed, signedReviewImages] = await Promise.all([
    imagePaths.length ? db.storage.from("place-images").createSignedUrls(imagePaths.map((image) => image.storage_path), 3600) : Promise.resolve({ data: [], error: null }),
    reviewImageRows.length ? db.storage.from("place-images").createSignedUrls(reviewImageRows.map((image) => image.storage_path), 3600) : Promise.resolve({ data: [], error: null }),
  ]);
  if (signed.error) throw new Error("Không thể tải ảnh quán.");
  if (signedReviewImages.error) throw new Error("Không thể tải ảnh đánh giá quán.");
  const reviewImagesByVisit = new Map<string, { id: string; url: string }[]>();
  reviewImageRows.forEach((image, index) => {
    const url = signedReviewImages.data?.[index]?.signedUrl;
    if (!url) return;
    const current = reviewImagesByVisit.get(image.visit_id) ?? [];
    current.push({ id: image.id, url });
    reviewImagesByVisit.set(image.visit_id, current);
  });
  reviews = reviews.map((review) => ({ ...review, images: reviewImagesByVisit.get(review.visit_id) ?? [] }));
  const place: Place = { ...row, is_owner: Boolean(owned), is_saved: false, public_review_summary: reviewRow ? { average_rating: Number(reviewRow.average_rating), review_count: Number(reviewRow.review_count) } : null, images: imagePaths.flatMap((image, index) => {
    const url = signed.data?.[index]?.signedUrl;
    return url ? [{ id: image.id, url, image_type: image.image_type, sort_order: image.sort_order }] : [];
  }) };
  return { place, is_owner: Boolean(owned), placeId: id, reviews, reviewCount, reviewPage, reviewTotalPages };
}

export async function getPlaceJournal(placeId: string) {
  const db = await createClient();
  const { data: claimsData } = await db.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
  const { data: owned } = userId ? await db.from("places").select("id").eq("id", placeId).eq("user_id", userId).maybeSingle() : { data: null };
  if (!owned || !userId) return { visits: [] as PlaceVisit[], journalError: "Bạn không có quyền xem nhật ký này." };
  const visits: PlaceVisit[] = [];
  let journalError = "";
  {
    const { data, error: visitError } = await db.from("place_visits").select("id,visited_at,amount_spent_vnd,notes,dishes_to_order,food_rating,value_rating,atmosphere_rating").eq("place_id", placeId).eq("user_id", userId).eq("status", "completed").order("visited_at", { ascending: false }).order("created_at", { ascending: false });
    if (visitError) journalError = "Chưa tải được lịch sử ghé. Vui lòng tải lại trang; nếu lỗi tiếp diễn, kiểm tra migration Phase 4.";
    else {
      const rows = data ?? [];
      const { data: photos, error: photosError } = rows.length ? await db.from("place_visit_images").select("id,place_visit_id,storage_path").in("place_visit_id", rows.map((visit) => visit.id)).eq("user_id", userId).order("sort_order") : { data: [], error: null };
      const paths = photos ?? [];
      const { data: urls, error: urlsError } = paths.length ? await db.storage.from("place-images").createSignedUrls(paths.map((photo) => photo.storage_path), 3600) : { data: [], error: null };
      if (photosError || urlsError) journalError = "Chưa tải đủ ảnh lần ghé. Vui lòng tải lại trang trước khi chỉnh sửa.";
      else for (const visit of rows) visits.push({ ...visit, images: paths.flatMap((photo, index) => photo.place_visit_id === visit.id && urls?.[index]?.signedUrl ? [{ id: photo.id, url: urls[index].signedUrl }] : []) });
    }
  }
  return { visits, journalError };
}
