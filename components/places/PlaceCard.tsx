'use client';

import Image from "next/image";
import Link from "next/link";
import { useActionState, useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { Place, PlaceImage } from "@/types/place";
import { changePlaceStatus, deletePlace, setPlaceWishlist, updatePlace } from "@/app/(private)/actions";
import type { CreatePlaceState } from "@/app/(private)/actions";
import { uploadPlaceImages, withoutPlaceImageFiles } from "@/lib/supabase/place-images";
import { useBodyScrollLock } from "@/components/common/useBodyScrollLock";

type PlaceCardProps = {
  place: Place;
  isAuthenticated: boolean;
  resumeWishlist?: boolean;
};

const initialState: CreatePlaceState = {};
type GalleryTab = "all" | "menu" | "place";

const statusLabels: Record<Place["status"], string> = {
  want_to_try: "Muốn thử",
  visited: "Đã đi",
  want_to_return: "Muốn quay lại",
};

function DiningIcon() {
  return (
    <svg aria-hidden="true" className="place-info-icon" fill="none" viewBox="0 0 24 24">
      <path d="M5 3v6m4-6v6M5 6h4m-2-3v18M17 3c-2 2-3 4.4-3 7v1h5V3m-2 8v10" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg aria-hidden="true" className="place-info-icon" fill="none" viewBox="0 0 24 24">
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function PriceIcon() {
  return (
    <svg aria-hidden="true" className="place-info-icon" fill="none" viewBox="0 0 24 24">
      <ellipse cx="9" cy="6" rx="6" ry="2.5" />
      <path d="M3 6v3.5C3 10.9 5.7 12 9 12s6-1.1 6-2.5V6M3 9.5V13c0 1.4 2.7 2.5 6 2.5 1.7 0 3.3-.3 4.5-.9" />
      <ellipse cx="16.5" cy="14" rx="4.5" ry="2" />
      <path d="M12 14v3.2c0 1.1 2 2 4.5 2s4.5-.9 4.5-2V14" />
    </svg>
  );
}

export default function PlaceCard({ place, isAuthenticated, resumeWishlist = false }: PlaceCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirmDelete, setIsConfirmDelete] = useState(false);
  const [isPublicOverride, setIsPublicOverride] = useState<boolean | null>(null);
  const [isMobileActionsOpen, setIsMobileActionsOpen] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [galleryTab, setGalleryTab] = useState<GalleryTab | null>(null);
  useBodyScrollLock(isOpen || isConfirmDelete || galleryTab !== null);
  const [loadedGalleryImages, setLoadedGalleryImages] = useState<PlaceImage[] | null>(null);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [thumbnailRatios, setThumbnailRatios] = useState<Record<string, number>>({});
  const [isStatusPending, startStatusTransition] = useTransition();
  const [isWishlistPending, startWishlistTransition] = useTransition();
  const [isWishlisted, setWishlisted] = useOptimistic(place.is_saved);
  const [wishlistError, setWishlistError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const activeThumbnailRef = useRef<HTMLButtonElement>(null);
  const mobileActionsRef = useRef<HTMLDivElement>(null);
  const resumedWishlistRef = useRef(false);
  const router = useRouter();

  const toggleWishlist = useCallback(() => {
    const shouldSave = !isWishlisted;
    setWishlistError("");
    startWishlistTransition(async () => {
      setWishlisted(shouldSave);
      const result = await setPlaceWishlist(place.id, shouldSave);
      if (!result.success) {
        setWishlistError(result.error ?? "Không thể cập nhật quán đã lưu.");
        return;
      }
      router.refresh();
    });
  }, [isWishlisted, place.id, router]);

  useEffect(() => {
    if (!resumedWishlistRef.current && resumeWishlist && isAuthenticated && place.is_public && !place.is_owner && !place.is_saved) {
      resumedWishlistRef.current = true;
      toggleWishlist();
    }
  }, [isAuthenticated, place.id, place.is_owner, place.is_public, place.is_saved, resumeWishlist, toggleWishlist]);

  function changeStatusRandomly() {
    const availableStatuses = (Object.keys(statusLabels) as Place["status"][])
      .filter((status) => status !== place.status);
    const nextStatus = availableStatuses[Math.floor(Math.random() * availableStatuses.length)];
    if (!nextStatus) return;

    const formData = new FormData();
    formData.set("id", place.id);
    formData.set("status", nextStatus);
    setStatusError("");

    startStatusTransition(async () => {
      const result = await changePlaceStatus(formData);
      if (result.success) {
        router.refresh();
      } else {
        setStatusError(result.error ?? "Không thể đổi trạng thái.");
      }
    });
  }

  const submitPlace = useCallback(async (previousState: CreatePlaceState, formData: FormData) => {
    const images = formData.getAll("place_images").filter((value): value is File => value instanceof File && value.size > 0);
    const menuImages = formData.getAll("menu_images").filter((value): value is File => value instanceof File && value.size > 0);
    const result = await updatePlace(previousState, withoutPlaceImageFiles(formData));
    if (result.success) {
      const uploadResult = await uploadPlaceImages(place.id, images, menuImages);
      if (!uploadResult.success) return { error: uploadResult.error };
      formRef.current?.reset();
      setIsOpen(false);
      router.refresh();
    }
    return result;
  }, [place.id, router]);
  const [state, formAction, isPending] = useActionState(submitPlace, initialState);

  const removePlace = useCallback(async (previousState: CreatePlaceState, formData: FormData) => {
    const result = await deletePlace(previousState, formData);
    if (result.success) {
      setIsConfirmDelete(false);
      router.refresh();
    }
    return result;
  }, [router]);

  const [stateRemove, formActionRemove, isPendingRemove] = useActionState(removePlace, initialState);

  const isPublic = isPublicOverride ?? place.is_public;

  const displayedImages = loadedGalleryImages ?? place.images;
  const allGalleryImages = [
    ...displayedImages.filter((image) => image.image_type === "place"),
    ...displayedImages.filter((image) => image.image_type === "menu"),
  ];
  const galleryImages = galleryTab === "all"
    ? allGalleryImages
    : galleryTab
      ? place.images.filter((image) => image.image_type === galleryTab)
      : [];

  function openGallery(imageType: PlaceImage["image_type"], index: number) {
    if (!loadedGalleryImages) {
      setGalleryLoading(true);
      void fetch(`/api/places/${encodeURIComponent(place.id)}/images`, { cache: "no-store" })
        .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
        .then((data: { images: PlaceImage[] }) => setLoadedGalleryImages(data.images))
        .catch(() => setLoadedGalleryImages(place.images))
        .finally(() => setGalleryLoading(false));
    }
    const clickedImage = place.images.filter((image) => image.image_type === imageType)[index];
    setGalleryTab("all");
    setActiveGalleryIndex(Math.max(0, allGalleryImages.findIndex((image) => image.id === clickedImage?.id)));
  }

  function renderImageGroup(imageType: PlaceImage["image_type"], label: string) {
    const images = place.images.filter((image) => image.image_type === imageType);
    if (!images.length) return null;

    const previewImages = images.slice(0, 4);
    return (
      <div className="place-card-media-group">
        <span>{label}</span>
        <div className="place-card-media-strip">
          {previewImages.map((image, index) => (
            <button
              aria-label={index === previewImages.length - 1 ? `Xem tất cả ${label.toLowerCase()}, ${images.length} ảnh` : `Mở ${label.toLowerCase()} ${index + 1}`}
              className="place-card-media-thumb"
              key={image.id}
              onClick={() => openGallery(imageType, index)}
              type="button"
            >
              <Image alt={`${label} ${index + 1} của ${place.name}`} fill sizes="(max-width: 600px) 22vw, 110px" src={image.url} unoptimized />
              {index === previewImages.length - 1 && <span className="place-card-media-all">Xem tất cả <b>›</b></span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  useEffect(() => {
    if (!galleryTab) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleGalleryKeys(event: KeyboardEvent) {
      if (event.key === "Escape") setGalleryTab(null);
      if (event.key === "ArrowLeft" && galleryImages.length > 1) {
        setActiveGalleryIndex((index) => (index - 1 + galleryImages.length) % galleryImages.length);
      }
      if (event.key === "ArrowRight" && galleryImages.length > 1) {
        setActiveGalleryIndex((index) => (index + 1) % galleryImages.length);
      }
    }

    window.addEventListener("keydown", handleGalleryKeys);
    return () => {
      window.removeEventListener("keydown", handleGalleryKeys);
      document.body.style.overflow = previousOverflow;
    };
  }, [galleryTab, galleryImages.length]);

  useEffect(() => {
    if (galleryTab) activeThumbnailRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeGalleryIndex, galleryTab]);

  useEffect(() => {
    if (!isOpen) return;

    if (!isConfirmDelete) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setIsConfirmDelete(false);
      }
    }

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, isConfirmDelete]);

  useEffect(() => {
    if (!isMobileActionsOpen) return;

    function closeOnPointerDown(event: PointerEvent) {
      if (!mobileActionsRef.current?.contains(event.target as Node)) setIsMobileActionsOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsMobileActionsOpen(false);
    }

    document.addEventListener("pointerdown", closeOnPointerDown);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMobileActionsOpen]);

  return (
    <>
      <article className={`card${isOpen || isConfirmDelete || galleryTab ? " has-open-dialog" : ""}`} data-place-id={place.id}>
        <button className="mobile-place-cover" type="button" aria-label={`Xem ảnh ${place.name}`} disabled={!allGalleryImages.length} onClick={() => { setGalleryTab("all"); setActiveGalleryIndex(0); }}>
          {allGalleryImages[0] ? <Image alt={place.name} src={allGalleryImages[0].url} fill sizes="32vw" unoptimized /> : <span>Chưa có ảnh</span>}
        </button>
        <div className="cardtop">
          <div>
            <h2 className="text-lg font-semibold">{place.name}</h2>
            <span className="dish place-card-info"><DiningIcon />{place.specialties || "Chưa ghi món muốn thử"}</span>
          </div>

          <div className={`place-card-badges${place.is_public && !place.is_owner ? " has-wishlist" : ""}`}>
            {place.is_owner && <span className={`status ${place.status}`}>{statusLabels[place.status]}</span>}
            {place.is_public && (
              <span aria-label="Quán được chia sẻ công khai" className="status place-public-status">
                <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18m0-18a14 14 0 0 0 0 18"/></svg>
                Công khai
              </span>
            )}
            {place.is_public && !place.is_owner && (
              isAuthenticated ? (
                <button
                  aria-label={isWishlisted ? `Bỏ ${place.name} khỏi quán đã lưu` : `Lưu ${place.name} vào quán đã lưu`}
                  aria-pressed={isWishlisted}
                  className={`wishlist-action${isWishlisted ? " is-saved" : ""}`}
                  disabled={isWishlistPending}
                  onClick={toggleWishlist}
                  title={isWishlisted ? "Bỏ khỏi quán đã lưu" : "Lưu quán yêu thích"}
                  type="button"
                >
                  <HeartIcon filled={isWishlisted} />
                </button>
              ) : (
                <Link aria-label={`Đăng nhập để lưu ${place.name}`} className="wishlist-action" href={`/login?returnTo=${encodeURIComponent(`/?wishlist=${encodeURIComponent(place.id)}`)}`} title="Đăng nhập để lưu quán">
                  <HeartIcon filled={false} />
                </Link>
              )
            )}
          </div>
        </div>

        <p className="details place-card-info">
          <LocationIcon />{place.address ?? "Chưa có địa chỉ"}
        </p>

        <p className="price place-price-row">
          <PriceIcon />
          {place.average_dish_price_vnd !== null
            ? `${place.average_dish_price_vnd.toLocaleString("vi-VN")}đ / món`
            : "Chưa có giá"}
        </p>
        {renderImageGroup("place", "Ảnh quán")}
        {renderImageGroup("menu", "Ảnh menu")}
        <div className={`cardbottom ${place.is_owner ? "place-card-owned-actions" : "place-card-readonly-actions"}`}>
          {place.address?.trim() && (
            <a
              aria-label={`Xem ${place.name} trên Google Maps (mở tab mới)`}
              className="place-directions"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.address.trim())}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m12 2 10 10-10 10L2 12 10 2Z" fill="currentColor"/><path d="M8 16v-5h8m-3-3 3 3-3 3" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"/></svg>
              Đường đi
            </a>
          )}
          {place.is_owner && <><button
            aria-label={`Đổi ngẫu nhiên trạng thái, hiện tại: ${statusLabels[place.status]}`}
            className="smallbtn place-status-action"
            data-action="status"
            disabled={isStatusPending}
            onClick={changeStatusRandomly}
            type="button"
          >
            {isStatusPending ? "Đang cập nhật…" : "↻ Đổi trạng thái"}
          </button>
          <button className="smallbtn desktop-card-action" data-action="edit" onClick={() => { setIsPublicOverride(null); setIsOpen(true); }}>Sửa</button>
          <button className="smallbtn desktop-card-action" data-action="delete" onClick={() => setIsConfirmDelete(true)}>Xoá</button>
          <div className="mobile-card-actions" ref={mobileActionsRef}>
            <button
              aria-controls={`place-actions-${place.id}`}
              aria-expanded={isMobileActionsOpen}
              aria-label="Tùy chọn quán"
              className="smallbtn mobile-card-more"
              onClick={() => setIsMobileActionsOpen((open) => !open)}
              type="button"
            >
              •••
            </button>
            {isMobileActionsOpen && (
              <div className="place-card-action-menu" id={`place-actions-${place.id}`} role="menu">
              <button data-action="edit" onClick={() => { setIsMobileActionsOpen(false); setIsPublicOverride(null); setIsOpen(true); }} role="menuitem" type="button">Sửa quán</button>
                <button data-action="delete" onClick={() => { setIsMobileActionsOpen(false); setIsConfirmDelete(true); }} role="menuitem" type="button">Xóa quán</button>
              </div>
            )}
          </div>
          </> }
        </div>
        {statusError && <p className="place-form-error" role="alert">{statusError}</p>}
        {wishlistError && <p className="place-form-error" role="alert">{wishlistError}</p>}
      </article>

      {isOpen && (
        <div className="place-dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsOpen(false);
        }}>
          <section
            aria-labelledby="add-place-title"
            aria-modal="true"
            className="place-dialog"
            role="dialog"
          >
            <div className="place-dialog-heading">
              <h2 id="add-place-title">Sửa thông tin quán</h2>
              <button
                aria-label="Đóng"
                className="place-dialog-close"
                type="button"
                onClick={() => setIsOpen(false)}
              >
                ×
              </button>
            </div>

            <form action={formAction} ref={formRef}>
              <label className="place-form-field">
                <span>Tên quán <b>*</b></span>
                <input autoFocus name="name" placeholder="Ví dụ: Bún chả Hương Liên" required defaultValue={place.name || ""}/>
              </label>

              <label className="place-form-field">
                <span>Món muốn thử</span>
                <input name="specialties" placeholder="Món bạn đang muốn ăn" defaultValue={place.specialties || ""}/>
              </label>

              <label className="place-form-field">
                <span>Địa chỉ</span>
                <input name="address" placeholder="Nhập địa chỉ đầy đủ của quán" defaultValue={place.address || ""}/>
                <small>Có thể để trống nếu chưa biết địa chỉ.</small>
              </label>

              <div className="place-form-row">
                <label className="place-form-field">
                  <span>Giá dự kiến / món</span>
                  <input
                    inputMode="numeric"
                    min="1"
                    name="average_dish_price_vnd"
                    placeholder="100000"
                    type="number"
                    defaultValue={`${place.average_dish_price_vnd}` }
                  />
                </label>

                <label className="place-form-field">
                  <span>Trạng thái</span>
                  <select defaultValue={place.status} name="status">
                    <option value="want_to_try">Muốn thử</option>
                    <option value="visited">Đã đi</option>
                    <option value="want_to_return">Muốn quay lại</option>
                  </select>
                </label>
              </div>

              <label className="place-visibility-toggle">
                <input name="is_public" type="hidden" value="false" />
                <input checked={isPublic} name="is_public" onChange={(event) => setIsPublicOverride(event.currentTarget.checked)} type="checkbox" value="true" />
                <span><b>Công khai quán này</b><small>Người khác và khách chưa đăng nhập có thể tìm thấy quán cùng ảnh/menu.</small></span>
              </label>

              <div className="place-media-upload-grid">
                <label className="place-form-field">
                  <span>Thêm ảnh quán</span>
                  <input accept="image/jpeg,image/png,image/webp" multiple name="place_images" type="file" />
                  <small>JPEG, PNG hoặc WebP · tối đa 10 MB mỗi ảnh</small>
                </label>
                <label className="place-form-field">
                  <span>Thêm ảnh menu</span>
                  <input accept="image/jpeg,image/png,image/webp" multiple name="menu_images" type="file" />
                  <small>Có thể chọn nhiều ảnh menu</small>
                </label>
              </div>

              {state.error && <p className="place-form-error" role="alert">{state.error}</p>}

              <div className="place-dialog-actions">
                <button className="btn secondary" type="button" onClick={() => setIsOpen(false)}>
                  Huỷ
                </button>
                <button className="btn primary" disabled={isPending} type="submit">
                  {isPending ? "Đang lưu…" : "Lưu quán"}
                </button>
                <input type="hidden" name="id" value={place.id}/>
              </div>
            </form>
          </section>
        </div>
      )}

      {isConfirmDelete && (
        <div className="place-dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsConfirmDelete(false);
        }}>
          <section
            aria-labelledby="add-place-title"
            aria-modal="true"
            className="place-dialog"
            role="dialog"
          >
            <div className="place-dialog-heading">
              <h2 id="add-place-title">Xóa quán</h2>
              <button
                aria-label="Đóng"
                className="place-dialog-close"
                type="button"
                onClick={() => setIsConfirmDelete(false)}
              >
                ×
              </button>
            </div>

            <form action={formActionRemove} ref={formRef}>
              {stateRemove.error && <p className="place-form-error" role="alert">{stateRemove.error}</p>}
              <p>
                Xóa <b>{place.name}</b> sẽ xóa quán, lịch sử ghé, review, điểm đánh giá và toàn bộ hình ảnh liên quan.
              </p>

              <div className="place-dialog-actions">
                <button className="btn secondary" type="button" onClick={() => setIsConfirmDelete(false)}>
                  Huỷ
                </button>
                <button className="btn primary" disabled={isPendingRemove} type="submit">
                  {isPendingRemove ? "Đang xóa…" : "Xóa quán"}
                </button>
                <input type="hidden" name="id" value={place.id}/>
              </div>
            </form>
          </section>
        </div>
      )}

      {galleryTab && (
        <div className="place-dialog-backdrop place-gallery-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setGalleryTab(null);
        }}>
          <section
            aria-label={`Gallery ảnh của ${place.name}`}
            aria-modal="true"
            className="place-gallery-dialog"
            role="dialog"
          >
            <header className="place-gallery-heading">
              <div>
                <h2>{place.name}</h2>
                <span>{galleryImages.length > 0 ? `${activeGalleryIndex + 1} / ${galleryImages.length} ảnh` : "Thư viện ảnh"}</span>
              </div>
              <button aria-label="Đóng gallery" className="place-dialog-close" onClick={() => setGalleryTab(null)} type="button">×</button>
            </header>
            <nav aria-label="Danh mục ảnh" className="place-gallery-tabs">
              {([
                ["all", "Tất cả", allGalleryImages.length],
                ["menu", "Thực đơn", place.images.filter((image) => image.image_type === "menu").length],
                ["place", "Ảnh quán", place.images.filter((image) => image.image_type === "place").length],
              ] as const).filter(([, , count]) => count > 0).map(([tab, label, count]) => {
                const tabImages = tab === "all" ? allGalleryImages : place.images.filter((image) => image.image_type === tab);
                const previewImage = tabImages[0];
                return (
                  <button
                    aria-pressed={galleryTab === tab}
                    className={`place-gallery-tab${galleryTab === tab ? " active" : ""}`}
                    key={tab}
                    onClick={() => { setGalleryTab(tab); setActiveGalleryIndex(0); }}
                    type="button"
                  >
                    <span className="place-gallery-tab-preview">
                      {previewImage && <Image alt="" fill sizes="34px" src={previewImage.url} unoptimized />}
                    </span>
                    {label}<span className="place-gallery-tab-count">{count}</span>
                  </button>
                );
              })}
            </nav>
            <div className={`place-gallery-layout${galleryImages.length > 0 ? " has-thumbnails" : ""}`}>
              {galleryImages.length > 0 && (
                <aside aria-label="Chọn ảnh" className="place-gallery-thumbnails">
                  {[0, 1].map((column) => (
                    <div className="place-gallery-column" key={column}>
                      {galleryImages.map((image, index) => ({ image, index })).filter(({ index }) => index % 2 === column).map(({ image, index }) => (
                        <button
                          aria-current={index === activeGalleryIndex ? "true" : undefined}
                          aria-label={`Xem ảnh ${index + 1}`}
                          className={`place-gallery-thumbnail${index === activeGalleryIndex ? " active" : ""}`}
                          key={image.id}
                          onClick={() => setActiveGalleryIndex(index)}
                          ref={index === activeGalleryIndex ? activeThumbnailRef : undefined}
                          style={thumbnailRatios[image.id] ? { aspectRatio: `${thumbnailRatios[image.id]}` } : undefined}
                          type="button"
                        >
                          <Image
                            alt=""
                            fill
                            onLoad={(event) => {
                              const { naturalWidth, naturalHeight } = event.currentTarget;
                              if (!naturalHeight) return;
                              const ratio = naturalWidth / naturalHeight;
                              setThumbnailRatios((current) => current[image.id] === ratio ? current : { ...current, [image.id]: ratio });
                            }}
                            sizes="(max-width: 700px) 90px, 130px"
                            src={image.url}
                            unoptimized
                          />
                        </button>
                      ))}
                    </div>
                  ))}
                </aside>
              )}
              <div className="place-gallery-main">
                {galleryLoading && <p role="status">Đang tải ảnh…</p>}
                {galleryImages.length > 0 ? <div className="place-gallery-stage">
                  <Image
                    alt={`${galleryImages[activeGalleryIndex]?.image_type === "menu" ? "Thực đơn" : "Ảnh quán"} ${activeGalleryIndex + 1} của ${place.name}`}
                    className="place-gallery-image"
                    fill
                    priority
                    sizes="(max-width: 900px) 94vw, 900px"
                    src={galleryImages[activeGalleryIndex]?.url ?? galleryImages[0].url}
                    unoptimized
                  />
                  {galleryImages.length > 1 && (
                    <>
                      <button
                        aria-label="Ảnh trước"
                        className="place-gallery-arrow place-gallery-previous"
                        onClick={() => setActiveGalleryIndex((index) => (index - 1 + galleryImages.length) % galleryImages.length)}
                        type="button"
                      >
                        ‹
                      </button>
                      <button
                        aria-label="Ảnh tiếp theo"
                        className="place-gallery-arrow place-gallery-next"
                        onClick={() => setActiveGalleryIndex((index) => (index + 1) % galleryImages.length)}
                        type="button"
                      >
                        ›
                      </button>
                    </>
                  )}
                </div> : <p className="place-gallery-empty">Chưa có ảnh trong mục này.</p>}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return <svg aria-hidden="true" fill={filled ? "currentColor" : "none"} viewBox="0 0 24 24"><path d="M20.8 8.9c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.7Z" /></svg>;
}
