"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPlace, type CreatePlaceState } from "@/app/(private)/actions";

const initialState: CreatePlaceState = {};

export default function AddPlaceDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const submitPlace = useCallback(async (previousState: CreatePlaceState, formData: FormData) => {
    const result = await createPlace(previousState, formData);
    if (result.success) {
      formRef.current?.reset();
      setIsOpen(false);
      router.refresh();
    }
    return result;
  }, [router]);
  const [state, formAction, isPending] = useActionState(submitPlace, initialState);

  useEffect(() => {
    if (!isOpen) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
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
          if (event.target === event.currentTarget) setIsOpen(false);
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
                onClick={() => setIsOpen(false)}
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

              {state.error && <p className="place-form-error" role="alert">{state.error}</p>}

              <div className="place-dialog-actions">
                <button className="btn secondary" type="button" onClick={() => setIsOpen(false)}>
                  Huỷ
                </button>
                <button className="btn primary" disabled={isPending} type="submit">
                  {isPending ? "Đang lưu…" : "Lưu quán"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
