import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getPlaceDetail, getPlaceJournal, type PublicPlaceReview } from "@/lib/supabase/place-detail";
import PlaceStatusSelect from "@/components/places/PlaceStatusSelect";
import RatingStars from "@/components/places/RatingStars";
import VisitJournal from "@/components/places/VisitJournal";
import PlaceDetailTabs from "@/components/places/PlaceDetailTabs";
import PlaceImageGallery from "@/components/places/PlaceImageGallery";
import SharePlaceButton from "@/components/places/SharePlaceButton";

const placeTypeLabels: Record<string, string> = {
  cafe_garden: "Cà phê sân vườn",
  cafe_air_conditioned: "Cà phê máy lạnh",
  cafe_play_area: "Cà phê có khu vui chơi",
  cafe_work_friendly: "Cà phê phù hợp làm việc",
  family_restaurant: "Nhà hàng gia đình",
  pub: "Pub",
  restaurant: "Nhà hàng",
  other: "Khác",
};

export default function PlaceDetailPage({ params, searchParams }: { params: Promise<{ placeId: string }>; searchParams: Promise<{ reviewPage?: string | string[]; tab?: string | string[] }> }) {
  return <Suspense fallback={<main className="place-detail-page"><Link href="/">← Về danh sách quán</Link><p role="status">Đang tải quán…</p></main>}><PlaceDetail params={params} searchParams={searchParams} /></Suspense>;
}

async function PlaceDetail({ params, searchParams }: { params: Promise<{ placeId: string }>; searchParams: Promise<{ reviewPage?: string | string[]; tab?: string | string[] }> }) {
  await connection();
  const [{ placeId }, query] = await Promise.all([params, searchParams]);
  const rawPage = Array.isArray(query.reviewPage) ? query.reviewPage[0] : query.reviewPage;
  const requestedPage = rawPage && /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  const rawTab = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const detail = await getPlaceDetail(placeId, requestedPage, rawTab === "reviews");
  if (!detail) notFound();
  const { place } = detail;
  const initialTab = rawTab === "photos" || (rawTab === "reviews" && place.is_public) || (rawTab === "journal" && place.is_owner) ? rawTab : "info";
  const placeImages = place.images.filter((image) => image.image_type === "place");
  const menuImages = place.images.filter((image) => image.image_type === "menu");
  const rating = place.public_review_summary;
  const tabInfo = <section className="detail-panel" id="detail-info">
    <span className="detail-eyebrow">KHÁM PHÁ QUÁN</span>
    <h2>Thông tin quán</h2>
    {place.specialties && <p className="detail-specialties">{place.specialties}</p>}
    <div className="detail-info-grid">
      <div><span>Địa chỉ</span><p>{place.address || "Chưa cập nhật"}</p></div>
      <div><span>Giá trung bình</span><p>{place.average_dish_price_vnd !== null ? `${place.average_dish_price_vnd.toLocaleString("vi-VN")}đ / món` : "Chưa cập nhật"}</p></div>
      <div><span>Loại quán</span><p>{place.place_types.map((type) => placeTypeLabels[type] ?? type).join(", ") || "Chưa phân loại"}</p></div>
    </div>
    {place.address && <a className="btn secondary" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.address)}`} rel="noopener noreferrer" target="_blank">Mở Google Maps ↗</a>}
  </section>;
  const tabPhotos = <section className="detail-panel" id="detail-photos">
    <div className="detail-section-heading"><div><span className="detail-eyebrow">HÌNH ẢNH</span><h2>Ảnh quán</h2></div><span>{placeImages.length} ảnh</span></div>
    <PlaceImageGallery images={placeImages} label="Ảnh quán" placeName={place.name} variant="grid" />
    {menuImages.length > 0 && <div className="detail-menu-tab-section" id="detail-menu">
      <div className="detail-section-heading"><div><span className="detail-eyebrow">MÓN VÀ GIÁ</span><h2>Thực đơn</h2></div><span>{menuImages.length} ảnh</span></div>
      <PlaceImageGallery images={menuImages} label="Thực đơn" placeName={place.name} variant="grid" />
    </div>}
  </section>;
  const tabReviews = place.is_public && rawTab === "reviews" ? <section className="detail-panel detail-reviews" id="detail-reviews">
    <span className="detail-eyebrow">ĐÁNH GIÁ CỘNG ĐỒNG</span>
    <h2>Khách ghé quán đánh giá</h2>
    {rating ? <div className="detail-review-score"><RatingStars className="detail-rating-stars" rating={rating.average_rating} /><strong>{rating.average_rating.toFixed(1)}<small>/5</small></strong><span>({detail.reviewCount} lượt đánh giá)</span></div> : <p className="detail-muted">{detail.reviewCount > 0 ? `Có ${detail.reviewCount} lượt chia sẻ, chưa có điểm chấm.` : "Quán chưa có lượt đánh giá. Điểm tổng hợp sẽ xuất hiện khi có người ghi lại đánh giá."}</p>}
    {detail.reviews.length > 0 && <div className="community-review-list">{detail.reviews.map((review) => <CommunityReview key={review.visit_id} review={review} />)}</div>}
    {detail.reviewTotalPages > 1 && <nav className="review-pagination" aria-label="Phân trang đánh giá">
      {detail.reviewPage > 1 && <Link href={`/places/${placeId}?reviewPage=${detail.reviewPage - 1}&tab=reviews#detail-reviews`} scroll={false} rel="prev">← Trước</Link>}
      {Array.from({ length: detail.reviewTotalPages }, (_, index) => index + 1).filter((page) => page === 1 || page === detail.reviewTotalPages || Math.abs(page - detail.reviewPage) <= 1).map((page, index, visible) => <span className="review-page-item" key={page}>
        {index > 0 && visible[index - 1] !== page - 1 && <span aria-hidden="true">…</span>}
        {page === detail.reviewPage ? <span aria-current="page">{page}</span> : <Link href={`/places/${placeId}?reviewPage=${page}&tab=reviews#detail-reviews`} scroll={false}>{page}</Link>}
      </span>)}
      {detail.reviewPage < detail.reviewTotalPages && <Link href={`/places/${placeId}?reviewPage=${detail.reviewPage + 1}&tab=reviews#detail-reviews`} scroll={false} rel="next">Sau →</Link>}
    </nav>}
  </section> : undefined;
  const tabJournal = place.is_owner ? <Suspense fallback={<section className="detail-panel" aria-live="polite"><h2>Những lần ghé quán</h2><p className="detail-muted">Đang tải nhật ký…</p></section>}><PlaceVisitJournal placeId={place.id} isPublic={place.is_public} /></Suspense> : undefined;
  const aside = <>
    <section className="detail-panel detail-contact-card">
      <span className="detail-eyebrow">THÔNG TIN NHANH</span>
      <h2>{place.name}</h2>
      <p>{place.address || "Chưa cập nhật địa chỉ"}</p>
      {place.address && <a className="detail-map-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.address)}`} rel="noopener noreferrer" target="_blank">Chỉ đường trên Google Maps ↗</a>}
      <div className="detail-side-divider" />
      <span className="detail-side-label">Giá trung bình</span>
      <strong>{place.average_dish_price_vnd !== null ? `${place.average_dish_price_vnd.toLocaleString("vi-VN")}đ / món` : "Chưa cập nhật"}</strong>
      {rating && <><div className="detail-side-divider" /><span className="detail-side-label">Đánh giá</span><div className="detail-side-rating"><RatingStars rating={rating.average_rating} /><b>{rating.average_rating.toFixed(1)}</b><span>({rating.review_count})</span></div></>}
    </section>
    {!place.is_owner && <section className="detail-panel detail-private-note"><h2>Đánh giá minh bạch</h2><p>Điểm trên trang được tổng hợp từ các lượt ghé có đánh giá. Với quán công khai, ngày ghé, chi phí, điểm, nội dung review và ảnh đính kèm sẽ hiển thị trong phần đánh giá cộng đồng.</p></section>}
  </>;

  return (
    <main className="place-detail-page">
      <Link className="detail-back" href="/">← Về danh sách quán</Link>

      <section className="detail-hero">
        <div className="detail-hero-copy">
          <span className="detail-eyebrow">GÓC ĂN NGON · {place.is_public ? "QUÁN CÔNG KHAI" : "QUÁN RIÊNG TƯ"}</span>
          <div className="detail-hero-title-row"><h1>{place.name}</h1>{place.is_public && <SharePlaceButton placeName={place.name} />}</div>
          {place.specialties && <p className="detail-hero-description">{place.specialties}</p>}
          {rating ? (
            <div className="detail-rating-summary">
              <RatingStars className="detail-rating-stars" rating={rating.average_rating} />
              <strong>{rating.average_rating.toFixed(1)}</strong>
              <Link href={`/places/${placeId}?tab=reviews&reviewPage=${detail.reviewPage}#detail-reviews`} scroll={false}>{rating.review_count} lượt đánh giá</Link>
            </div>
          ) : place.is_public ? <p className="detail-no-rating">Quán chưa có đánh giá</p> : null}
          <div className="detail-hero-meta">
            <span>{place.address || "Chưa có địa chỉ"}</span>
            {place.average_dish_price_vnd !== null && <span>{place.average_dish_price_vnd.toLocaleString("vi-VN")}đ / món</span>}
          </div>
          {place.place_types.length > 0 && <div className="detail-type-list">{place.place_types.map((type) => <span key={type}>{placeTypeLabels[type] ?? type}</span>)}</div>}
          {place.is_owner && <PlaceStatusSelect placeId={place.id} status={place.status} />}
        </div>

        <PlaceImageGallery images={placeImages} label="Ảnh quán" placeName={place.name} variant="hero" />
      </section>

      <PlaceDetailTabs key={initialTab} initialTab={initialTab} isPublic={place.is_public} hasJournal={place.is_owner} info={tabInfo} photos={tabPhotos} reviews={tabReviews} reviewsLoaded={rawTab === "reviews" && place.is_public} journal={tabJournal} aside={aside} />
    </main>
  );
}

function CommunityReview({ review }: { review: PublicPlaceReview }) {
  const displayDate = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "long" }).format(new Date(review.visited_at));
  const ratings = [["Món ăn", review.food_rating], ["Giá cả", review.value_rating], ["Không gian", review.atmosphere_rating]] as const;
  return <article className="community-review-card">
    <time dateTime={review.visited_at}>{displayDate}</time>
    {review.amount_spent_vnd !== null && <p className="community-review-cost">Chi phí: {review.amount_spent_vnd.toLocaleString("vi-VN")}đ</p>}
    <div className="community-review-ratings">{ratings.map(([label, score]) => score !== null && <span key={label}>{label} <b>{score}/5 ★</b></span>)}</div>
    {review.review_content && <p className="community-review-text">{review.review_content}</p>}
    {review.notes && <p className="community-review-text">{review.notes}</p>}
    {review.dishes_to_order && <p className="community-review-dishes"><b>Món nên gọi:</b> {review.dishes_to_order}</p>}
    {review.images.length > 0 && <PlaceImageGallery images={review.images.map((image, index) => ({ ...image, image_type: "place" as const, sort_order: index }))} label="Ảnh review" placeName={`Đánh giá ngày ${displayDate}`} variant="review" />}
  </article>;
}

async function PlaceVisitJournal({ placeId, isPublic }: { placeId: string; isPublic: boolean }) {
  const { visits, journalError } = await getPlaceJournal(placeId);
  return <VisitJournal placeId={placeId} visits={visits} error={journalError} isPublic={isPublic} />;
}
