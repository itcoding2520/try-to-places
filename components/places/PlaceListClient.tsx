"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Place } from "@/types/place";
import type { PlaceListView } from "@/components/common/HomeNavigation";
import PlaceCard from "./PlaceCard";
import { useBodyScrollLock } from "@/components/common/useBodyScrollLock";

type PlaceListClientProps = { places: Place[]; isAuthenticated: boolean; resumeWishlistPlaceId?: string; initialHasMore?: boolean };

const priority: Place["status"][] = ["want_to_try", "want_to_return", "visited"];

export default function PlaceListClient({ places: initialPlaces, isAuthenticated, resumeWishlistPlaceId, initialHasMore = false }: PlaceListClientProps) {
  const [extraPlaces, setExtraPlaces] = useState<Place[]>([]);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const places = [...initialPlaces, ...extraPlaces.filter((place) => !initialPlaces.some((initial) => initial.id === place.id))];
  async function loadMore() {
    if (loadingRef.current || !hasMore) return;
    loadingRef.current = true;
    setLoading(true);
    setLoadError(false);
    try {
      const response = await fetch(`/api/places?offset=${initialPlaces.length + extraPlaces.length}`);
      if (!response.ok) throw new Error("load failed");
      const data = await response.json();
      setExtraPlaces((current) => [...current, ...data.places]);
      setHasMore(data.hasMore);
    } catch {
      setLoadError(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasMore || loadError) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) void loadMore();
    }, { rootMargin: "400px" });
    observer.observe(node);
    return () => observer.disconnect();
  });
  const [isOpen, setIsOpen] = useState(false);
  useBodyScrollLock(isOpen);
  const [pickedPlace, setPickedPlace] = useState<Place | null>(null);
  const [drawnIds, setDrawnIds] = useState<string[]>([]);
  const [selectedAddress, setSelectedAddress] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState<Place["status"] | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedView, setSelectedView] = useState<PlaceListView>("all");
  const [wishlistToResume, setWishlistToResume] = useState<string | null>(null);

  useEffect(() => {
    if (!resumeWishlistPlaceId) return;
    const target = places.find((place) => place.id === resumeWishlistPlaceId && place.is_public && !place.is_owner && !place.is_saved);
    if (target) setWishlistToResume(target.id);
    window.history.replaceState(null, "", window.location.pathname);
  }, [places, resumeWishlistPlaceId]);

  useEffect(() => {
    function changeView(event: Event) {
      setSelectedView((event as CustomEvent<PlaceListView>).detail);
    }
    window.addEventListener("place-list-view", changeView);
    return () => window.removeEventListener("place-list-view", changeView);
  }, []);

  function getArea(address: string | null) {
    if (!address?.trim()) return "Chưa có địa chỉ";
    const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
    const area = parts.length > 1 ? parts[parts.length - 2] : parts[0];
    return /^(hà nội|ho chi minh|hồ chí minh|việt nam)$/i.test(area) ? "Khác" : area;
  }

  const scopedPlaces = places.filter((place) => selectedView === "all"
    || (selectedView === "mine" && place.is_owner)
    || (selectedView === "community" && place.is_public)
    || (selectedView === "saved" && place.is_saved));
  const addresses = [...new Set(scopedPlaces.map((place) => getArea(place.address)))].sort((a, b) => a.localeCompare(b, "vi"));
  const visiblePlaces = scopedPlaces.filter((place) =>
    (selectedAddress === "all" || getArea(place.address) === selectedAddress)
    && (selectedStatus === "all" || place.status === selectedStatus),
  ).filter((place) => !searchQuery.trim() || [place.name, place.specialties, place.address]
    .some((value) => value?.toLocaleLowerCase("vi").includes(searchQuery.trim().toLocaleLowerCase("vi"))));
  const pickerPlaces = useMemo(
    () => isAuthenticated ? places : places.filter((place) => place.is_public),
    [isAuthenticated, places],
  );

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("place-picker-availability", { detail: visiblePlaces.length > 0 }));
  }, [visiblePlaces.length]);

  function resetFilters() {
    setSelectedAddress("all");
    setSelectedStatus("all");
    setSearchQuery("");
  }

  useEffect(() => {
    function openPicker() {
      if (!pickerPlaces.length) return;
      setDrawnIds([]);
      const preferredStatus = isAuthenticated
        ? priority.find((status) => pickerPlaces.some((place) => place.status === status))
        : null;
      const pool = preferredStatus
        ? pickerPlaces.filter((place) => place.status === preferredStatus)
        : pickerPlaces;
      const firstPick = pool[Math.floor(Math.random() * pool.length)] ?? null;
      setPickedPlace(firstPick);
      setDrawnIds(firstPick ? [firstPick.id] : []);
      setIsOpen(true);
    }
    window.addEventListener("open-place-picker", openPicker);
    return () => window.removeEventListener("open-place-picker", openPicker);
  }, [isAuthenticated, pickerPlaces]);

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
    let remaining = pickerPlaces.filter((place) => !excluded.has(place.id));
    if (!remaining.length && excludeCurrent && pickedPlace) {
      remaining = pickerPlaces.filter((place) => place.id !== pickedPlace.id);
      setDrawnIds([]);
    }
    if (!remaining.length) remaining = pickerPlaces;
    const preferredStatus = isAuthenticated
      ? priority.find((status) => remaining.some((place) => place.status === status))
      : null;
    const pool = preferredStatus
      ? remaining.filter((place) => place.status === preferredStatus)
      : remaining;
    const nextPlace = pool[Math.floor(Math.random() * pool.length)];
    if (!nextPlace) return;
    setPickedPlace(nextPlace);
    setDrawnIds((current) => excludeCurrent && current.includes(nextPlace.id)
      ? [nextPlace.id]
      : [...current, nextPlace.id]);
  }

  function goToPlace() {
    if (!pickedPlace) return;
    if (!visiblePlaces.some((place) => place.id === pickedPlace.id)) {
      setSelectedView("all");
      resetFilters();
      window.dispatchEvent(new CustomEvent("place-list-view", { detail: "all" }));
    }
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
        <h2><svg aria-hidden="true" fill="none" viewBox="0 0 32 32"><circle cx="16" cy="8.5" r="3.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="25.5" cy="12" r="2.5"/><path d="M9 25c0-4.8 2.5-7.5 7-7.5s7 2.7 7 7.5M2.5 24c0-3.7 1.5-5.8 4.4-5.8 1.2 0 2.1.3 2.8.9m19.8 4.9c0-3.7-1.5-5.8-4.4-5.8-1.2 0-2.1.3-2.8.9"/></svg>{selectedView === "mine" ? "Quán của mình" : selectedView === "community" ? "Cộng đồng" : selectedView === "saved" ? "Quán đã lưu" : isAuthenticated ? "Quán của mình & cộng đồng" : "Quán được chia sẻ công khai"}</h2>

        <span className="mobile-place-count">{visiblePlaces.length} quán</span>
      </section>
      {scopedPlaces.length > 0 && (
        <section aria-label="Lọc danh sách quán" className="place-filters">
          <label className="sr-only" htmlFor="place-search">Tìm tên quán, món ăn hoặc địa chỉ</label>
          <div className="place-filter-search-wrap">
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
            <input className="place-search" id="place-search" onChange={(event) => setSearchQuery(event.target.value)} placeholder="Tìm quán, món ăn, địa chỉ" type="search" value={searchQuery} />
          </div>
          <label className="place-filter-select">
            <span className="sr-only">Địa chỉ</span>
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
            <select id="place-address-filter" value={selectedAddress} onChange={(event) => setSelectedAddress(event.target.value)}>
              <option value="all">Tất cả địa chỉ</option>
              {addresses.map((address) => <option key={address} value={address}>{address}</option>)}
            </select>
          </label>
          <label className="place-filter-select">
            <span className="sr-only">Trạng thái</span>
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10m-7 6h4"/><circle cx="8" cy="6" r="2"/><circle cx="15" cy="12" r="2"/></svg>
            <select id="place-status-filter" value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value as Place["status"] | "all")}>
              <option value="all">Tất cả trạng thái</option>
              <option value="want_to_try">Muốn thử</option>
              <option value="want_to_return">Muốn quay lại</option>
              <option value="visited">Đã đi</option>
            </select>
          </label>
          {(selectedAddress !== "all" || selectedStatus !== "all" || searchQuery !== "") && (
            <button
              className="place-filter-reset"
              onClick={resetFilters}
              type="button"
            >
              Đặt lại
            </button>
          )}
          <span className="place-filter-count">{visiblePlaces.length} quán</span>
        </section>
      )}
      <section className="cards mb-10 md:mb-20" id="cards">
        {scopedPlaces.length === 0
          ? <p className="place-filter-empty">{selectedView === "saved" ? "Bạn chưa lưu quán nào. Nhấn biểu tượng trái tim trên quán công khai để thêm vào đây." : selectedView === "mine" || (selectedView === "all" && isAuthenticated) ? "Bạn chưa lưu quán nào." : "Chưa có quán nào được chia sẻ công khai."}</p>
          : visiblePlaces.length === 0
            ? <p className="place-filter-empty">Không có quán nào khớp với bộ lọc này.</p>
            : visiblePlaces.map((place) => <PlaceCard isAuthenticated={isAuthenticated} key={place.id} place={place} resumeWishlist={place.id === wishlistToResume} />)}
      </section>

      <div ref={sentinel} aria-live="polite">{loading && "Đang tải thêm quán…"}{loadError && <button type="button" onClick={loadMore}>Tải lại</button>}</div>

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
