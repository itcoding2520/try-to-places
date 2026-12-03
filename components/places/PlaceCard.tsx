'use client';

import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { Place } from "@/types/place";
import { changePlaceStatus, deletePlace, updatePlace } from "@/app/(private)/actions";
import type { CreatePlaceState } from "@/app/(private)/actions";

type PlaceCardProps = {
  place: Place;
};

const initialState: CreatePlaceState = {};

const statusLabels: Record<Place["status"], string> = {
  want_to_try: "Muốn thử",
  visited: "Đã đi",
  want_to_return: "Muốn quay lại",
};

export default function PlaceCard({ place }: PlaceCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirmDelete, setIsConfirmDelete] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [isStatusPending, startStatusTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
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
    const result = await updatePlace(previousState, formData);
    if (result.success) {
      formRef.current?.reset();
      setIsOpen(false);
      router.refresh();
    }
    return result;
  }, [router]);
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

  return (
    <>
      <article className="card" data-place-id={place.id}>
        <div className="cardtop">
          <div>
            <h2 className="text-lg font-semibold">{place.name}</h2>
            <span className="dish">{place.specialties || "Chưa ghi món muốn thử"}</span>
          </div>

          <span className={`status ${place.status}`}>
            {statusLabels[place.status]}
          </span>
        </div>

        <p className="details">
          ⌖ {place.address ?? "Chưa có địa chỉ"}
        </p>

        <p className="price">
          {place.average_dish_price_vnd !== null
            ? `${place.average_dish_price_vnd.toLocaleString("vi-VN")}đ / món`
            : "Chưa có giá"}
        </p>
        <div className="cardbottom">
          <button
            aria-label={`Đổi ngẫu nhiên trạng thái, hiện tại: ${statusLabels[place.status]}`}
            className="smallbtn"
            data-action="status"
            disabled={isStatusPending}
            onClick={changeStatusRandomly}
            type="button"
          >
            {isStatusPending ? "Đang cập nhật…" : "↻ Đổi trạng thái"}
          </button>
          <button className="smallbtn" data-action="edit" onClick={() => setIsOpen(true)}>Sửa</button>
          <button className="smallbtn" data-action="delete" onClick={() => setIsConfirmDelete(true)}>Xoá</button>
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
    </>
  );
}
