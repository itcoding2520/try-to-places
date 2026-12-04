'use client';

import Image from "next/image";
import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { Place, PlaceImage } from "@/types/place";
import { changePlaceStatus, deletePlace, updatePlace } from "@/app/(private)/actions";
import type { CreatePlaceState } from "@/app/(private)/actions";
import { uploadPlaceImages, withoutPlaceImageFiles } from "@/lib/supabase/place-images";

type PlaceCardProps = {
  place: Place;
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

export default function PlaceCard({ place }: PlaceCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirmDelete, setIsConfirmDelete] = useState(false);
  const [isMobileActionsOpen, setIsMobileActionsOpen] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [galleryTab, setGalleryTab] = useState<GalleryTab | null>(null);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [thumbnailRatios, setThumbnailRatios] = useState<Record<string, number>>({});
  const [isStatusPending, startStatusTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const activeThumbnailRef = useRef<HTMLButtonElement>(null);
  const mobileActionsRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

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

  const allGalleryImages = [
    ...place.images.filter((image) => image.image_type === "place"),
    ...place.images.filter((image) => image.image_type === "menu"),
  ];
  const galleryImages = galleryTab === "all"
    ? allGalleryImages
    : galleryTab
      ? place.images.filter((image) => image.image_type === galleryTab)
      : [];

  function openGallery(imageType: PlaceImage["image_type"], index: number) {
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
      <article className="card" data-place-id={place.id}>
        <div className="cardtop">
          <div>
            <h2 className="text-lg font-semibold">{place.name}</h2>
            <span className="dish place-card-info"><DiningIcon />{place.specialties || "Chưa ghi món muốn thử"}</span>
          </div>

          <span className={`status ${place.status}`}>
            {statusLabels[place.status]}
          </span>
        </div>

        <p className="details place-card-info">
          <LocationIcon />{place.address ?? "Chưa có địa chỉ"}
        </p>

        <p className="price">
          {place.average_dish_price_vnd !== null
            ? `${place.average_dish_price_vnd.toLocaleString("vi-VN")}đ / món`
            : "Chưa có giá"}
        </p>
        {renderImageGroup("place", "Ảnh quán")}
        {renderImageGroup("menu", "Ảnh menu")}
        <div className="cardbottom">
          <button
            aria-label={`Đổi ngẫu nhiên trạng thái, hiện tại: ${statusLabels[place.status]}`}
            className="smallbtn place-status-action"
            data-action="status"
            disabled={isStatusPending}
            onClick={changeStatusRandomly}
            type="button"
          >
            {isStatusPending ? "Đang cập nhật…" : "↻ Đổi trạng thái"}
          </button>
          <button className="smallbtn desktop-card-action" data-action="edit" onClick={() => setIsOpen(true)}>Sửa</button>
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
                <button data-action="edit" onClick={() => { setIsMobileActionsOpen(false); setIsOpen(true); }} role="menuitem" type="button">Sửa quán</button>
                <button data-action="delete" onClick={() => { setIsMobileActionsOpen(false); setIsConfirmDelete(true); }} role="menuitem" type="button">Xóa quán</button>
              </div>
            )}
          </div>
        </div>
        {statusError && <p className="place-form-error" role="alert">{statusError}</p>}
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
