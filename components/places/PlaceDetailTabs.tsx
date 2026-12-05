"use client";

import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

type PlaceTab = "info" | "photos" | "reviews" | "journal";

type PlaceDetailTabsProps = {
  initialTab: PlaceTab;
  isPublic: boolean;
  hasJournal: boolean;
  info: ReactNode;
  photos: ReactNode;
  reviews?: ReactNode;
  reviewsLoaded: boolean;
  journal?: ReactNode;
  aside: ReactNode;
};

export default function PlaceDetailTabs({ initialTab, isPublic, hasJournal, info, photos, reviews, reviewsLoaded, journal, aside }: PlaceDetailTabsProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PlaceTab>(initialTab);
  const tabs: { id: PlaceTab; label: string }[] = [
    { id: "info", label: "Thông tin" },
    { id: "photos", label: "Ảnh quán" },
    ...(isPublic ? [{ id: "reviews" as const, label: "Đánh giá" }] : []),
    ...(hasJournal ? [{ id: "journal" as const, label: "Nhật ký" }] : []),
  ];

  useEffect(() => {
    function syncTabFromUrl() {
      const value = new URL(window.location.href).searchParams.get("tab") as PlaceTab | null;
      if (value === "info" || value === "photos" || (value === "reviews" && isPublic) || (value === "journal" && hasJournal)) setActiveTab(value);
      else setActiveTab("info");
    }
    window.addEventListener("popstate", syncTabFromUrl);
    return () => window.removeEventListener("popstate", syncTabFromUrl);
  }, [hasJournal, isPublic]);

  function selectTab(tab: PlaceTab) {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    if (tab !== "reviews") url.searchParams.delete("reviewPage");
    url.hash = "";
    if (tab === "reviews" && !reviewsLoaded) {
      router.push(`${url.pathname}${url.search}`, { scroll: false });
      return;
    }
    window.history.pushState(null, "", `${url.pathname}${url.search}`);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentTab: PlaceTab) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const currentIndex = tabs.findIndex((tab) => tab.id === currentTab);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const nextTab = tabs[(currentIndex + step + tabs.length) % tabs.length];
    selectTab(nextTab.id);
    document.getElementById(`place-tab-${nextTab.id}`)?.focus();
  }

  const content = activeTab === "reviews" && !reviewsLoaded
    ? <section className="detail-panel" aria-live="polite"><h2>Đánh giá cộng đồng</h2><p className="detail-muted">Đang tải đánh giá…</p></section>
    : { info, photos, reviews, journal }[activeTab];
  return <div className="detail-tab-layout">
    <nav aria-label="Nội dung trang quán" className="detail-tabs" role="tablist">
      {tabs.map((tab) => <button aria-controls={`place-tabpanel-${tab.id}`} aria-selected={activeTab === tab.id} id={`place-tab-${tab.id}`} key={tab.id} onClick={() => selectTab(tab.id)} onKeyDown={(event) => handleTabKeyDown(event, tab.id)} role="tab" tabIndex={activeTab === tab.id ? 0 : -1} type="button">{tab.label}</button>)}
    </nav>
    <section aria-labelledby={`place-tab-${activeTab}`} className="detail-main-column detail-tab-content" id={`place-tabpanel-${activeTab}`} role="tabpanel" tabIndex={0}>
      {content}
    </section>
    <aside className="detail-side-column">{aside}</aside>
  </div>;
}
