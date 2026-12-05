"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "./useBodyScrollLock";

type FooterProps = { isAuthenticated?: boolean };

export default function Footer({ isAuthenticated = false }: FooterProps) {
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [feedbackSuccess, setFeedbackSuccess] = useState("");
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);
  const [copyrightYear, setCopyrightYear] = useState(2026);
  useBodyScrollLock(isFeedbackOpen);

  useEffect(() => {
    setCopyrightYear(new Date().getFullYear());
  }, []);

  useEffect(() => {
    if (!isFeedbackOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsFeedbackOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isFeedbackOpen]);

  function selectView(view: "all" | "mine" | "community") {
    window.dispatchEvent(new CustomEvent("place-list-view", { detail: view }));
    if (view === "all") window.scrollTo({ top: 0, behavior: "smooth" });
    else document.getElementById("cards")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function sendFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();

    if (!phone && !email) {
      setFeedbackError("Vui lòng nhập số điện thoại hoặc email để liên hệ với bạn.");
      return;
    }
    if (!message) {
      setFeedbackError("Vui lòng nhập nội dung góp ý.");
      return;
    }

    setFeedbackError("");
    setFeedbackSuccess("");
    setIsSendingFeedback(true);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, message }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        setFeedbackError(result?.error ?? "Chưa gửi được góp ý. Vui lòng thử lại sau.");
        return;
      }

      form.reset();
      setFeedbackSuccess("Góp ý đã được gửi. Cảm ơn bạn!");
    } catch {
      setFeedbackError("Không thể kết nối để gửi góp ý. Vui lòng thử lại sau.");
    } finally {
      setIsSendingFeedback(false);
    }
  }

  return (
    <footer className="home-footer" id="footer">
      <div className="footer-main">
        <section aria-label="Góc ăn ngon" className="footer-brand">
          <a className="footer-logo" href="#top">
            <span aria-hidden="true" className="footer-brandmark"><svg fill="none" viewBox="0 0 48 48"><path d="M24 8.5 28.6 19.4 39.5 24l-10.9 4.6L24 39.5l-4.6-10.9L8.5 24l10.9-4.6L24 8.5Z" fill="currentColor"/><path d="m36.5 5 .9 3.1 3.1.9-3.1.9-.9 3.1-.9-3.1-3.1-.9 3.1-.9.9-3.1Z" fill="currentColor"/></svg></span>
            <span>Góc ăn ngon</span>
          </a>
          <p className="footer-description">Lưu lại những quán ngon, để dành cho dịp phù hợp.</p>
        </section>

        <nav aria-label="Khám phá" className="footer-column">
          <h2>Khám phá</h2>
          <FooterAction icon={<HomeIcon />} onClick={() => selectView("all")}>Trang chủ</FooterAction>
          {isAuthenticated ? (
            <FooterAction icon={<BookmarkIcon />} onClick={() => selectView("mine")}>Quán của mình</FooterAction>
          ) : (
            <Link className="footer-link" href="/login"><BookmarkIcon />Quán của mình</Link>
          )}
          <FooterAction icon={<PeopleIcon />} onClick={() => selectView("community")}>Cộng đồng</FooterAction>
        </nav>

        <section aria-label="Liên hệ" className="footer-column footer-contact-column">
          <h2>Liên hệ</h2>
          <button className="footer-link" onClick={() => { setFeedbackError(""); setFeedbackSuccess(""); setIsFeedbackOpen(true); }} type="button"><ChatIcon />Gửi góp ý</button>
        </section>

      </div>
      <div className="footer-bottom">
        <p>© {copyrightYear} Góc ăn ngon. Lưu giữ những cuộc hẹn ngon lành.</p>
        <p className="footer-made-with">Làm bằng <span aria-label="tình yêu" role="img">♡</span></p>
      </div>
      {isFeedbackOpen && createPortal((
        <div className="feedback-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsFeedbackOpen(false); }}>
          <section aria-labelledby="feedback-title" aria-modal="true" className="feedback-dialog" role="dialog">
            <button aria-label="Đóng popup góp ý" className="feedback-close" onClick={() => setIsFeedbackOpen(false)} type="button">×</button>
            <span aria-hidden="true" className="feedback-kicker">GÓC ĂN NGON</span>
            <h2 id="feedback-title">Gửi góp ý</h2>
            <p className="feedback-description">Chia sẻ ý kiến của bạn để chúng mình phục vụ tốt hơn nhé.</p>
            <form className="feedback-form" onSubmit={sendFeedback}>
              <label>Tên<input autoComplete="name" name="name" onChange={() => { setFeedbackError(""); setFeedbackSuccess(""); }} placeholder="Tên của bạn" /></label>
              <label>Số điện thoại<input autoComplete="tel" inputMode="tel" name="phone" onChange={() => { setFeedbackError(""); setFeedbackSuccess(""); }} placeholder="Số điện thoại" /></label>
              <label>Email<input autoComplete="email" name="email" onChange={() => { setFeedbackError(""); setFeedbackSuccess(""); }} placeholder="email@example.com" type="email" /></label>
              <label className="feedback-message-field">Message<textarea maxLength={3000} name="message" onChange={() => { setFeedbackError(""); setFeedbackSuccess(""); }} placeholder="Góp ý của bạn..." required rows={4} /></label>
              {feedbackError && <p className="feedback-error" role="alert">{feedbackError}</p>}
              {feedbackSuccess && <p className="feedback-success" role="status">{feedbackSuccess}</p>}
              <button className="feedback-submit" disabled={isSendingFeedback} type="submit">{isSendingFeedback ? "Đang gửi…" : "Gửi góp ý"}</button>
            </form>
          </section>
        </div>
      ), document.body)}
    </footer>
  );
}

function FooterAction({ icon, children, onClick }: { icon: ReactNode; children: ReactNode; onClick: () => void }) {
  return <button className="footer-link" onClick={onClick} type="button">{icon}{children}</button>;
}

function Icon({ children }: { children: ReactNode }) {
  return <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">{children}</svg>;
}
function HomeIcon() { return <Icon><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" /></Icon>; }
function BookmarkIcon() { return <Icon><path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4V4Z" /></Icon>; }
function PeopleIcon() {
  return (
    <Icon>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </Icon>
  );
}
function ChatIcon() { return <Icon><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8v.5Z" /><path d="M8 12h.01M12 12h.01M16 12h.01" strokeWidth="2.5" /></Icon>; }
