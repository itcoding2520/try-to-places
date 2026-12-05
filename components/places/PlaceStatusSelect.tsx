"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changePlaceStatus } from "@/app/(private)/actions";
import { placeStatuses, type PlaceStatus } from "@/lib/places/status";

export default function PlaceStatusSelect({ placeId, status }: { placeId: string; status: PlaceStatus }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return <div className="place-status-control">
    <select aria-label="Trạng thái quán" className="smallbtn place-status-action" disabled={isPending} value={status} onChange={(event) => {
      const next = event.currentTarget.value;
      setError("");
      startTransition(async () => {
        const data = new FormData();
        data.set("id", placeId);
        data.set("status", next);
        try {
          const result = await changePlaceStatus(data);
          if (result.error) setError(result.error);
          else router.refresh();
        } catch { setError("Không thể đổi trạng thái. Vui lòng thử lại."); }
      });
    }}>
      {Object.entries(placeStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
    {isPending && <span role="status">Đang lưu…</span>}
    {error && <p className="place-form-error" role="alert">{error}</p>}
  </div>;
}
