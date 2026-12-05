"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import type { PlaceImage } from "@/types/place";
import { useBodyScrollLock } from "@/components/common/useBodyScrollLock";

type PlaceImageGalleryProps = {
  images: PlaceImage[];
  placeName: string;
  label: string;
  variant: "hero" | "grid" | "journal" | "review";
};

export default function PlaceImageGallery({ images, placeName, label, variant }: PlaceImageGalleryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
      if (event.key === "ArrowLeft") setActiveIndex((index) => (index - 1 + images.length) % images.length);
      if (event.key === "ArrowRight") setActiveIndex((index) => (index + 1) % images.length);
      if (event.key === "Tab") {
        const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? []);
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [images.length, isOpen]);

  function openGallery(index: number) {
    setActiveIndex(index);
    setIsOpen(true);
  }

  const gallery = isOpen && typeof document !== "undefined" ? createPortal(
    <div className="place-dialog-backdrop place-gallery-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsOpen(false); }}>
      <section aria-label={`Gallery ${label.toLowerCase()} của ${placeName}`} aria-modal="true" className="place-gallery-dialog" ref={dialogRef} role="dialog">
        <header className="place-gallery-heading">
          <div><h2>{placeName}</h2><span>{activeIndex + 1} / {images.length} ảnh · {label}</span></div>
          <button aria-label="Đóng gallery" className="place-dialog-close" onClick={() => setIsOpen(false)} ref={closeButtonRef} type="button">×</button>
        </header>
        <div className={`place-gallery-layout${images.length > 1 ? " has-thumbnails" : ""}`}>
          {images.length > 1 && <aside aria-label="Chọn ảnh" className="place-gallery-thumbnails">
            {[0, 1].map((column) => <div className="place-gallery-column" key={column}>
              {images.map((image, index) => ({ image, index })).filter(({ index }) => index % 2 === column).map(({ image, index }) => <button aria-current={index === activeIndex ? "true" : undefined} aria-label={`Xem ảnh ${index + 1}`} className={`place-gallery-thumbnail${index === activeIndex ? " active" : ""}`} key={image.id} onClick={() => setActiveIndex(index)} type="button">
                <Image alt="" fill sizes="(max-width: 700px) 90px, 130px" src={image.url} unoptimized />
              </button>)}
            </div>)}
          </aside>}
          <div className="place-gallery-main"><div className="place-gallery-stage">
            <Image alt={`${label} ${activeIndex + 1} của ${placeName}`} className="place-gallery-image" fill priority sizes="(max-width: 900px) 94vw, 900px" src={images[activeIndex]?.url ?? images[0]?.url ?? ""} unoptimized />
            {images.length > 1 && <>
              <button aria-label="Ảnh trước" className="place-gallery-arrow place-gallery-previous" onClick={() => setActiveIndex((index) => (index - 1 + images.length) % images.length)} type="button">‹</button>
              <button aria-label="Ảnh tiếp theo" className="place-gallery-arrow place-gallery-next" onClick={() => setActiveIndex((index) => (index + 1) % images.length)} type="button">›</button>
            </>}
          </div></div>
        </div>
      </section>
    </div>,
    document.body,
  ) : null;

  if (variant === "hero") {
    return <>
      <div aria-label={`Ảnh quán ${placeName}`} className={`detail-hero-gallery${images.length === 0 ? " is-empty" : images.length <= 2 ? " is-compact" : ""}${images.length === 1 ? " is-single" : ""}`}>
        {images.slice(0, 4).map((image, index) => <button aria-label={`Mở ảnh ${index + 1} trong gallery`} className={`detail-hero-image${index === 0 ? " is-featured" : ""}`} key={image.id} onClick={() => openGallery(index)} type="button">
          <Image alt={`${placeName} ${index + 1}`} fill priority={index === 0} sizes="(max-width: 700px) 100vw, 55vw" src={image.url} unoptimized />
          {index === 3 && images.length > 4 && <span className="detail-hero-more">+{images.length - 4} ảnh</span>}
        </button>)}
        {images.length === 0 && <span>Quán chưa có ảnh</span>}
      </div>
      {gallery}
    </>;
  }

  const gridClassName = variant === "journal" ? "visit-photos" : variant === "review" ? "community-review-photos" : "detail-photo-grid";
  return <>
    {images.length > 0 ? <div className={gridClassName}>{images.map((image, index) => <button aria-label={`Mở ${label.toLowerCase()} ${index + 1}`} key={image.id} onClick={() => openGallery(index)} type="button"><Image alt={`${label} ${index + 1} của ${placeName}`} src={image.url} width={600} height={450} unoptimized /></button>)}</div> : <p className="detail-muted">Chưa có ảnh trong mục này.</p>}
    {gallery}
  </>;
}
