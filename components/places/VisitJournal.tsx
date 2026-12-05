"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { PlaceVisit } from "@/types/place";
import { useBodyScrollLock } from "@/components/common/useBodyScrollLock";
import ToastMessage from "@/components/common/ToastMessage";
import PlaceImageGallery from "@/components/places/PlaceImageGallery";

const ratingFields = [
  ["food_rating", "Món ăn"], ["value_rating", "Giá cả"], ["atmosphere_rating", "Không gian"],
] as const;
const dateValue = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
const displayDate = (value: string) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "long" }).format(new Date(value));

export default function VisitJournal({ placeId, visits, error, isPublic }: { placeId: string; visits: PlaceVisit[]; error: string; isPublic: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<PlaceVisit | "new" | null>(null);
  const [deleting, setDeleting] = useState<PlaceVisit | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [today, setToday] = useState("");
  const dialogRef = useRef<HTMLElement>(null);
  const isOpen = editing !== null || deleting !== null;
  const dismissNotice = useCallback(() => setNotice(""), []);
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    function keyboard(event: KeyboardEvent) {
      if (event.key === "Escape" && !pending.current) { setEditing(null); setDeleting(null); }
      if (event.key !== "Tab") return;
      const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]') ?? []);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    window.addEventListener("keydown", keyboard);
    return () => { window.removeEventListener("keydown", keyboard); previousFocus?.focus(); };
  }, [isOpen]);

  const current = editing && editing !== "new" ? editing : null;
  function close() { if (!pending.current) { setEditing(null); setDeleting(null); } }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = new FormData(event.currentTarget);
    const files = form.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);
    if (files.length > 5 || files.some((file) => file.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) || files.reduce((total, file) => total + file.size, 0) > 4 * 1024 * 1024) {
      setFormError("Chọn tối đa 5 ảnh JPEG, PNG hoặc WebP, mỗi ảnh tối đa 2 MB và tổng tối đa 4 MB.");
      return;
    }
    pending.current = true;
    setBusy(true); setFormError("");
    if (current) form.set("id", current.id);
    try {
      const response = await fetch(`/api/places/${placeId}/visits`, { method: current ? "PATCH" : "POST", body: form, signal: AbortSignal.timeout(60_000) });
      const result = await response.json();
      if (!response.ok) { setFormError(result.error ?? "Không thể lưu lần ghé."); return; }
      setEditing(null); setNotice(current ? "Đã cập nhật lần ghé." : "Đã lưu lần ghé. Bạn có thể đổi trạng thái quán phía trên."); router.refresh();
    } catch { setFormError("Kết nối bị gián đoạn. Tải lại lịch sử để kiểm tra trước khi gửi lại."); }
    finally { pending.current = false; setBusy(false); }
  }
  async function remove() {
    if (!deleting || pending.current) return;
    pending.current = true; setBusy(true); setFormError("");
    try {
      const response = await fetch(`/api/places/${placeId}/visits?id=${deleting.id}`, { method: "DELETE", signal: AbortSignal.timeout(30_000) });
      const result = await response.json();
      if (!response.ok) { setFormError(result.error ?? "Không thể xóa lần ghé."); return; }
      setDeleting(null); setNotice("Đã xóa lần ghé và các ảnh liên quan."); router.refresh();
    } catch { setFormError("Không thể kết nối. Tải lại lịch sử để kiểm tra trước khi thử lại."); }
    finally { pending.current = false; setBusy(false); }
  }

  const total = visits.reduce((sum, visit) => sum + (visit.amount_spent_vnd ?? 0), 0);
  return <section className="visit-journal" aria-labelledby="journal-title">
    <div className="journal-heading"><div><span className="detail-eyebrow">{isPublic ? "MỘT SỐ THÔNG TIN HIỂN THỊ CÔNG KHAI" : "CHỈ MÌNH BẠN XEM ĐƯỢC"}</span><h2 id="journal-title">Những lần ghé quán</h2></div><button className="btn primary" disabled={Boolean(error)} onClick={() => { setFormError(""); setToday(dateValue(new Date().toISOString())); setEditing("new"); }}>+ Ghi lại lần ghé</button></div>
    <p className="detail-muted journal-privacy-note">{isPublic ? "Ngày ghé, chi phí, điểm, ghi chú và ảnh của các lần ghé có đánh giá đang hiển thị công khai." : "Nhật ký đang riêng tư. Nếu công khai quán, ngày ghé, chi phí, điểm, ghi chú và ảnh của các lần ghé có đánh giá sẽ hiển thị công khai."}</p>
    {error ? <div className="detail-panel" role="alert"><p>{error}</p><button className="btn secondary" onClick={() => router.refresh()}>Tải lại lịch sử</button></div> : <>
      {notice && <ToastMessage key={notice} message={notice} onDismiss={dismissNotice} />}
      {visits.length > 0 && <p className="journal-summary">{visits.length} lần ghé · Chi phí đã ghi: {total.toLocaleString("vi-VN")}đ</p>}
      {visits.length === 0 && <div className="journal-empty"><span aria-hidden="true">✎</span><h3>Lưu lại một bữa ăn đáng nhớ</h3><p>Ghi món ngon, chi phí và cảm nhận để dành cho lần quay lại.</p></div>}
      {visits.map((visit) => <article className="visit-entry detail-panel" key={visit.id}>
        <header><h3>{displayDate(visit.visited_at)}</h3><div><button className="journal-text-button" onClick={() => { setFormError(""); setToday(dateValue(new Date().toISOString())); setEditing(visit); }}>Sửa</button><button className="journal-text-button danger" onClick={() => { setFormError(""); setDeleting(visit); }}>Xóa</button></div></header>
        <p className="visit-cost">Chi phí: {visit.amount_spent_vnd !== null ? `${visit.amount_spent_vnd.toLocaleString("vi-VN")}đ` : "Chưa ghi chi phí"}</p>
        <div className="visit-ratings">{ratingFields.map(([field, label]) => visit[field] !== null && <span key={field}>{label} <b>{visit[field]}/5 ★</b></span>)}</div>
        {visit.notes && <p className="visit-notes">{visit.notes}</p>}
        {visit.dishes_to_order && <p className="visit-dishes"><b>Món nên gọi lại:</b> {visit.dishes_to_order}</p>}
        {visit.images.length > 0 && <PlaceImageGallery images={visit.images.map((image, index) => ({ ...image, image_type: "place" as const, sort_order: index }))} label="Ảnh lần ghé" placeName={`Lần ghé ${displayDate(visit.visited_at)}`} variant="journal" />}
      </article>)}
    </>}
    {isOpen && createPortal(<div className="place-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <section ref={dialogRef} className="place-dialog visit-dialog" role="dialog" aria-modal="true" aria-labelledby="visit-dialog-title">
        <header className="place-dialog-heading"><h2 id="visit-dialog-title">{deleting ? "Xóa lần ghé" : current ? "Sửa lần ghé" : "Ghi lại lần ghé"}</h2><button className="place-dialog-close" disabled={busy} onClick={close} aria-label="Đóng">×</button></header>
        {deleting ? <><p>Xóa lần ghé ngày {displayDate(deleting.visited_at)} cùng ghi chú, đánh giá và toàn bộ ảnh liên quan?</p>{formError && <p role="alert" className="place-form-error">{formError}</p>}<div className="place-dialog-actions"><button className="btn secondary" disabled={busy} onClick={close}>Hủy</button><button className="btn primary" disabled={busy} onClick={remove}>{busy ? "Đang xóa…" : "Xóa lần ghé"}</button></div></> : <form onSubmit={send}>
          <fieldset disabled={busy} className="visit-fields">
            <p className="detail-muted">{isPublic ? "Quán đang công khai: ngày ghé, chi phí, điểm, ghi chú và ảnh của lần ghé có đánh giá sẽ xuất hiện trong phần Đánh giá cộng đồng." : "Nhật ký hiện riêng tư. Nếu công khai quán, ngày ghé, chi phí, điểm, ghi chú và ảnh của lần ghé có đánh giá sẽ hiển thị trong phần Đánh giá cộng đồng."}</p>
            <div className="place-form-row"><label className="place-form-field"><span>Ngày ghé *</span><input name="visited_at" type="date" required defaultValue={current ? dateValue(current.visited_at) : today} max={today || undefined} /></label><label className="place-form-field"><span>Chi phí (đ)</span><input name="amount_spent_vnd" type="number" inputMode="numeric" min="0" max="2147483647" step="1" defaultValue={current?.amount_spent_vnd ?? ""} placeholder="Ví dụ: 150000" /></label></div>
            <label className="place-form-field"><span>Ghi chú</span><textarea name="notes" rows={3} maxLength={3000} defaultValue={current?.notes ?? ""} placeholder="Bữa ăn hôm đó thế nào?" /></label>
            <label className="place-form-field"><span>Món nên gọi lại</span><input name="dishes_to_order" maxLength={1000} defaultValue={current?.dishes_to_order ?? ""} placeholder="Món ngon bạn muốn nhớ" /></label>
            <div className="visit-rating-fields">{ratingFields.map(([field, label]) => <label className="place-form-field" key={field}><span>{label}</span><select name={field} defaultValue={current?.[field] ?? ""}><option value="">Chưa đánh giá</option>{[1, 2, 3, 4, 5].map((score) => <option key={score} value={score}>{score} / 5 ★</option>)}</select></label>)}</div>
            {current && current.images.length > 0 && <p className="detail-muted">Đã có {current.images.length} ảnh. Ảnh chọn bên dưới sẽ được thêm vào lần ghé này.</p>}
            <label className="place-form-field"><span>Ảnh lần ghé</span><input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple /><small>Tối đa 5 ảnh mỗi lần lưu · JPEG, PNG, WebP · 2 MB/ảnh · tổng tối đa 4 MB</small></label>
          </fieldset>
          {formError && <p className="place-form-error" role="alert">{formError}</p>}
          <div className="place-dialog-actions"><button type="button" className="btn secondary" disabled={busy} onClick={close}>Hủy</button><button className="btn primary" disabled={busy} type="submit">{busy ? "Đang lưu…" : "Lưu lần ghé"}</button></div>
        </form>}
      </section>
    </div>, document.body)}
  </section>;
}
