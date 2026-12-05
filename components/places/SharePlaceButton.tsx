"use client";

import { useState } from "react";

export default function SharePlaceButton({ placeName }: { placeName: string }) {
  const [shareUrl, setShareUrl] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [result, setResult] = useState<"shared" | "copied" | "error" | null>(null);

  async function copyLink(url: string) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return;
    }

    const input = document.createElement("textarea");
    input.value = url;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("clipboard unavailable");
  }

  async function sharePlace() {
    const url = `${window.location.origin}${window.location.pathname}`;
    setShareUrl(url);
    setIsOpen(true);
    setResult(null);
    if (navigator.share) {
      try {
        await navigator.share({ title: placeName, text: `Khám phá ${placeName}`, url });
        setResult("shared");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
  }

  async function copyShareLink() {
    try {
      await copyLink(shareUrl);
      setResult("copied");
    } catch {
      setResult("error");
    }
  }

  return <>
    <button aria-controls="place-share-popover" aria-expanded={isOpen} aria-label={`Chia sẻ ${placeName}`} className="detail-share-button" onClick={sharePlace} type="button">
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.4"/></svg>
      <span>Chia sẻ quán</span>
    </button>
    {isOpen && <div aria-label="Chia sẻ quán" className="detail-share-popover" id="place-share-popover" role="region">
      <div className="detail-share-popover-heading"><strong>Gửi quán này cho bạn bè</strong><button aria-label="Đóng hướng dẫn chia sẻ" onClick={() => setIsOpen(false)} type="button">×</button></div>
      <p>{result === "shared" ? "Đã chia sẻ quán. Bạn cũng có thể sao chép link bên dưới." : "Chọn chia sẻ qua ứng dụng hoặc sao chép link để gửi qua Zalo, Messenger hay tin nhắn."}</p>
      <div className="detail-share-link-row"><input aria-label="Link quán" readOnly value={shareUrl} /><button onClick={copyShareLink} type="button">Sao chép link</button></div>
      {result === "copied" && <p className="detail-share-result" role="status">Đã sao chép. Mở ứng dụng nhắn tin rồi dán link để gửi.</p>}
      {result === "error" && <p className="detail-share-result is-error" role="alert">Không thể sao chép tự động. Hãy chọn link phía trên rồi sao chép thủ công.</p>}
    </div>}
  </>;
}
