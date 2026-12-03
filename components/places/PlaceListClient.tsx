"use client";

import { useEffect, useState } from "react";
import type { Place } from "@/types/place";
import PlaceCard from "./PlaceCard";

type PlaceListClientProps = { places: Place[] };

const priority: Place["status"][] = ["want_to_try", "want_to_return", "visited"];

export default function PlaceListClient({ places }: PlaceListClientProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [pickedPlace, setPickedPlace] = useState<Place | null>(null);
  const [drawnIds, setDrawnIds] = useState<string[]>([]);
  const [selectedAddress, setSelectedAddress] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState<Place["status"] | "all">("all");

  function getArea(address: string | null) {
    if (!address?.trim()) return "Chưa có địa chỉ";
    const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
    const area = parts.length > 1 ? parts[parts.length - 2] : parts[0];
    return /^(hà nội|ho chi minh|hồ chí minh|việt nam)$/i.test(area) ? "Khác" : area;
  }

  const addresses = [...new Set(places.map((place) => getArea(place.address)))].sort((a, b) => a.localeCompare(b, "vi"));
  const visiblePlaces = places.filter((place) =>
    (selectedAddress === "all" || getArea(place.address) === selectedAddress)
    && (selectedStatus === "all" || place.status === selectedStatus),
  );

  useEffect(() => {
    function openPicker() {
      if (!visiblePlaces.length) return;
      setDrawnIds([]);
      const preferredStatus = priority.find((status) => visiblePlaces.some((place) => place.status === status));
      const pool = visiblePlaces.filter((place) => place.status === preferredStatus);
      const firstPick = pool[Math.floor(Math.random() * pool.length)] ?? null;
      setPickedPlace(firstPick);
      setDrawnIds(firstPick ? [firstPick.id] : []);
      setIsOpen(true);
    }
    window.addEventListener("open-place-picker", openPicker);
    return () => window.removeEventListener("open-place-picker", openPicker);
  }, [visiblePlaces]);

  useEffect(() => {
    if (!isOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  function choosePlace(excludeCurrent = false) {
    const excluded = new Set(drawnIds);
    if (excludeCurrent && pickedPlace) excluded.add(pickedPlace.id);
    let remaining = visiblePlaces.filter((place) => !excluded.has(place.id));
    if (!remaining.length && excludeCurrent && pickedPlace) {
      remaining = visiblePlaces.filter((place) => place.id !== pickedPlace.id);
      setDrawnIds([]);
    }
    if (!remaining.length) remaining = visiblePlaces;
    const preferredStatus = priority.find((status) => remaining.some((place) => place.status === status));
    const pool = remaining.filter((place) => place.status === preferredStatus);
    const nextPlace = pool[Math.floor(Math.random() * pool.length)];
    if (!nextPlace) return;
    setPickedPlace(nextPlace);
    setDrawnIds((current) => excludeCurrent && current.includes(nextPlace.id)
      ? [nextPlace.id]
      : [...current, nextPlace.id]);
  }

  function goToPlace() {
    if (!pickedPlace) return;
    setIsOpen(false);
    window.setTimeout(() => {
      const card = document.querySelector<HTMLElement>(`[data-place-id="${CSS.escape(pickedPlace.id)}"]`);
      if (!card) return;
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.remove("card-highlight");
      window.requestAnimationFrame(() => card.classList.add("card-highlight"));
      window.setTimeout(() => card.classList.remove("card-highlight"), 2600);
    }, 80);
  }

  return (
    <>
      <section className="sectionhead">
        <h2>Danh sách của mình</h2>
        {places.length > 0 && <span id="subhead">{places.length} địa điểm đang nằm trong danh sách</span>}
      </section>
      {places.length > 0 && (
        <section aria-label="Lọc danh sách quán" className="place-filters">
          <span className="place-filters-label">LỌC THEO</span>
          <label className="sr-only" htmlFor="place-address-filter">Địa chỉ</label>
          <select id="place-address-filter" value={selectedAddress} onChange={(event) => setSelectedAddress(event.target.value)}>
            <option value="all">Tất cả địa chỉ</option>
            {addresses.map((address) => <option key={address} value={address}>{address}</option>)}
          </select>
          <label className="sr-only" htmlFor="place-status-filter">Trạng thái</label>
          <select id="place-status-filter" value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value as Place["status"] | "all")}>
            <option value="all">Tất cả trạng thái</option>
            <option value="want_to_try">Muốn thử</option>
            <option value="want_to_return">Muốn quay lại</option>
            <option value="visited">Đã đi</option>
          </select>
          {(selectedAddress !== "all" || selectedStatus !== "all") && (
            <button
              className="place-filter-reset"
              onClick={() => {
                setSelectedAddress("all");
                setSelectedStatus("all");
              }}
              type="button"
            >
              Đặt lại
            </button>
          )}
          <span className="place-filter-count">{visiblePlaces.length} quán</span>
        </section>
      )}
      <section className="cards" id="cards">
        {places.length === 0 ? <p>Bạn chưa lưu quán nào.</p> : visiblePlaces.length === 0 ? <p className="place-filter-empty">Không có quán nào khớp với bộ lọc này.</p> : visiblePlaces.map((place) => <PlaceCard key={place.id} place={place} />)}
      </section>

      {isOpen && (
        <div className="place-dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsOpen(false);
        }}>
          <section aria-labelledby="picker-title" aria-modal="true" className="place-picker-dialog" role="dialog">
            <div className="place-picker-icon" aria-hidden="true">🥢</div>
            <span className="eyebrow">Để chiếc bụng quyết định</span>
            <h2 id="picker-title">Tối nay mình đi...</h2>
            {pickedPlace ? (
              <>
                <h3 className="picked-place-name">{pickedPlace.name}</h3>
                <p className="picked-place-details">
                  {[pickedPlace.specialties, pickedPlace.address, pickedPlace.average_dish_price_vnd !== null ? `${pickedPlace.average_dish_price_vnd.toLocaleString("vi-VN")}đ` : null].filter(Boolean).join(" · ")}
                </p>
              </>
            ) : (
              <p className="picked-place-details">Bốc thăm theo thứ tự ưu tiên: muốn thử, muốn quay lại, rồi đã đi.</p>
            )}
            <div className="place-picker-actions">
              <button className="btn secondary" onClick={() => choosePlace(Boolean(pickedPlace))} type="button">
                🎲 {pickedPlace ? "Chọn lại" : "Bốc thăm"}
              </button>
              {pickedPlace && <button className="btn primary" onClick={goToPlace} type="button">Đi thôi!</button>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
