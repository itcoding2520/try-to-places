"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPlace, type CreatePlaceState } from "@/app/(private)/actions";
import { uploadPlaceImages, withoutPlaceImageFiles } from "@/lib/supabase/place-images";
import { useBodyScrollLock } from "@/components/common/useBodyScrollLock";
import PlaceLocationFields from "./PlaceLocationFields";

const initialState: CreatePlaceState = {};

export default function AddPlaceDialog({ openOnLoad = false }: { openOnLoad?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  useBodyScrollLock(isOpen);
  const [hasCreatedPlace, setHasCreatedPlace] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const createdPlaceIdRef = useRef<string | null>(null);
  const router = useRouter();
  const submitPlace = useCallback(async (previousState: CreatePlaceState, formData: FormData) => {
    const images = formData.getAll("place_images").filter((value): value is File => value instanceof File && value.size > 0);
    const menuImages = formData.getAll("menu_images").filter((value): value is File => value instanceof File && value.size > 0);
    let placeId = createdPlaceIdRef.current;
    const isRetry = Boolean(placeId);
    if (!placeId) {
      const result = await createPlace(previousState, withoutPlaceImageFiles(formData));
      if (result.error || !result.placeId) return result;
      placeId = result.placeId;
      createdPlaceIdRef.current = placeId;
      setHasCreatedPlace(true);
    }

    if (isRetry && images.length === 0 && menuImages.length === 0) {
      return { error: "Quán đã được lưu. Hãy chọn lại ảnh chưa tải lên rồi nhấn lưu để thử lại." };
    }

    const uploadResult = await uploadPlaceImages(placeId, images, menuImages);
    if (!uploadResult.success) {
      router.refresh();
      return { error: `Quán đã được lưu. ${uploadResult.error} Hãy chọn lại ảnh rồi nhấn lưu để thử lại.` };
    }

    createdPlaceIdRef.current = null;
    setHasCreatedPlace(false);
    if (placeId) {
      formRef.current?.reset();
      setIsOpen(false);
      router.refresh();
    }
    return { success: true };
  }, [router]);
  const [state, formAction, isPending] = useActionState(submitPlace, initialState);

  useEffect(() => {
    if (!openOnLoad) return;
    setIsOpen(true);
    window.history.replaceState(null, "", window.location.pathname);
  }, [openOnLoad]);

  useEffect(() => {
    if (!isOpen) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        createdPlaceIdRef.current = null;
        setHasCreatedPlace(false);
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  return (
    <>
      <button className="btn secondary" type="button" onClick={() => setIsOpen(true)}>
        ＋ Thêm quán
      </button>

      {isOpen && (
        <div className="place-dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            createdPlaceIdRef.current = null;
            setHasCreatedPlace(false);
            setIsOpen(false);
          }
        }}>
          <section
            aria-labelledby="add-place-title"
            aria-modal="true"
            className="place-dialog"
            role="dialog"
          >
            <div className="place-dialog-heading">
              <h2 id="add-place-title">Thêm quán mới</h2>
              <button
                aria-label="Đóng"
                className="place-dialog-close"
                type="button"
                onClick={() => { createdPlaceIdRef.current = null; setHasCreatedPlace(false); setIsOpen(false); }}
              >
                ×
              </button>
            </div>

            <form action={formAction} ref={formRef}>
              <label className="place-form-field">
                <span>Tên quán <b>*</b></span>
                <input autoFocus name="name" placeholder="Ví dụ: Bún chả Hương Liên" required />
              </label>

              <label className="place-form-field">
                <span>Món muốn thử </span>
                <input name="specialties" placeholder="Món bạn đang muốn ăn" />
              </label>

              <label className="place-form-field">
                <span>Địa chỉ</span>
                <input name="address" placeholder="Nhập địa chỉ đầy đủ của quán" />
                <small>Nhập số nhà, tên đường, phường/xã và quận/huyện nếu có.</small>
              </label>

              <PlaceLocationFields />

              <div className="place-form-row">
                <label className="place-form-field">
                  <span>Giá dự kiến / món</span>
                  <input
                    inputMode="numeric"
                    min="1"
                    name="average_dish_price_vnd"
                    placeholder="100000"
                    type="number"
                  />
                </label>

                <label className="place-form-field">
                  <span>Trạng thái</span>
                  <select defaultValue="want_to_try" name="status">
                    <option value="want_to_try">Muốn thử</option>
                    <option value="visited">Đã đi</option>
                    <option value="want_to_return">Muốn quay lại</option>
                  </select>
                </label>
              </div>

              <label className="place-visibility-toggle">
                <input name="is_public" type="hidden" value="false" />
                <input name="is_public" type="checkbox" value="true" />
                <span><b>Công khai quán này</b><small>Người khác và khách chưa đăng nhập có thể tìm thấy quán cùng ảnh/menu.</small></span>
              </label>

              <div className="place-media-upload-grid">
                <label className="place-form-field">
                  <span>Ảnh quán</span>
                  <input accept="image/jpeg,image/png,image/webp" multiple name="place_images" type="file" />
                  <small>JPEG, PNG hoặc WebP · tối đa 2 MB mỗi ảnh</small>
                </label>
                <label className="place-form-field">
                  <span>Ảnh menu</span>
                  <input accept="image/jpeg,image/png,image/webp" multiple name="menu_images" type="file" />
                  <small>Có thể chọn nhiều ảnh menu</small>
                </label>
              </div>

              {state.error && <p className="place-form-error" role="alert">{state.error}</p>}

              <div className="place-dialog-actions">
                <button className="btn secondary" type="button" onClick={() => { createdPlaceIdRef.current = null; setHasCreatedPlace(false); setIsOpen(false); }}>
                  Huỷ
                </button>
                <button className="btn primary" disabled={isPending} type="submit">
                  {isPending ? "Đang lưu…" : hasCreatedPlace ? "Thử tải ảnh lại" : "Lưu quán"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
