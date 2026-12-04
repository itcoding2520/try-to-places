"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setPending(true);
    setError("");
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/recovery`,
      });
      if (error) setError("Không thể gửi email lúc này. Vui lòng thử lại sau.");
      else setSent(true);
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    } finally { setPending(false); }
  }
  return sent ? <p className="login-success" role="status">Nếu email đã được đăng ký, bạn sẽ nhận được link đặt lại mật khẩu. Hãy kiểm tra cả thư rác và mở link trên trình duyệt này.</p> : (
    <form className="login-form" onSubmit={submit}>
      <label className="login-field"><span>Email</span><input autoComplete="email" name="email" required type="email" /></label>
      {error && <p className="login-error" role="alert">{error}</p>}
      <button className="login-submit" disabled={pending} type="submit">{pending ? "Đang gửi…" : "Gửi link đặt lại mật khẩu"}</button>
    </form>
  );
}
