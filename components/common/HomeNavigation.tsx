"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { logout } from "@/app/(private)/actions";

export type PlaceListView = "all" | "mine" | "community" | "saved";

export default function HomeNavigation({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [activeView, setActiveView] = useState<PlaceListView>("all");
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    function syncActiveView(event: Event) {
      setActiveView((event as CustomEvent<PlaceListView>).detail);
      setIsMenuOpen(false);
    }
    window.addEventListener("place-list-view", syncActiveView);
    return () => window.removeEventListener("place-list-view", syncActiveView);
  }, []);

  function selectView(view: PlaceListView) {
    setActiveView(view);
    setIsMenuOpen(false);
    window.dispatchEvent(new CustomEvent("place-list-view", { detail: view }));
    if (view !== "all") document.getElementById("cards")?.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <nav aria-label="Điều hướng chính" className={`home-navigation${isMenuOpen ? " is-open" : ""}`}>
      <button
        aria-controls="home-navigation-items"
        aria-expanded={isMenuOpen}
        aria-label={isMenuOpen ? "Đóng menu" : "Mở menu"}
        className="home-navigation-toggle"
        onClick={() => setIsMenuOpen((open) => !open)}
        type="button"
      >
        <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
          {isMenuOpen ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        <span>Menu</span>
      </button>
      <div className="home-navigation-items" id="home-navigation-items">
        <button aria-pressed={activeView === "all"} className={activeView === "all" ? "active" : ""} onClick={() => selectView("all")} type="button">Trang chủ</button>
        {isAuthenticated && <button aria-pressed={activeView === "mine"} className={activeView === "mine" ? "active" : ""} onClick={() => selectView("mine")} type="button">Quán của mình</button>}
        <button aria-pressed={activeView === "community"} className={activeView === "community" ? "active" : ""} onClick={() => selectView("community")} type="button">Cộng đồng</button>
        <div className="home-mobile-actions">
          <SavedPlacesLink isAuthenticated={isAuthenticated} />
          {isAuthenticated ? (
            <form action={logout}>
              <button aria-label="Đăng xuất" className="header-auth" title="Đăng xuất" type="submit">
                <span aria-hidden="true" className="account-avatar"><svg fill="none" height="19" viewBox="0 0 24 24" width="19"><path d="M10 4H5v16h5M14 8l4 4-4 4m4-4H9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg></span>
                <span className="header-auth-label">Đăng xuất</span>
              </button>
            </form>
          ) : (
            <Link className="header-auth" href="/login" onClick={() => setIsMenuOpen(false)}>
              <span aria-hidden="true" className="account-avatar"><svg fill="none" height="19" viewBox="0 0 24 24" width="19"><path d="M14 4h5v16h-5M10 8l-4 4 4 4m-4-4h9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg></span>
              <span className="header-auth-label">Đăng nhập</span>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}

export function SavedPlacesLink({ isAuthenticated }: { isAuthenticated: boolean }) {
  if (!isAuthenticated) return null;

  return (
    <button aria-label="Quán đã lưu" className="saved-places-link" onClick={() => {
      window.dispatchEvent(new CustomEvent("place-list-view", { detail: "saved" }));
      document.getElementById("cards")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }} type="button">
      <BookmarkIcon />Quán đã lưu
    </button>
  );
}

function BookmarkIcon() {
  return <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="M6 3.5h12v17l-6-4-6 4v-17Z" /></svg>;
}
