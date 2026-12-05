"use client";

import { useActionState } from "react";
import { resetPassword } from "@/app/reset-password/actions";
import PasswordInput from "./PasswordInput";

export default function ResetPasswordForm() {
  const [state, action, pending] = useActionState(resetPassword, { error: "" });
  return <form action={action} className="login-form">
    <label className="login-field"><span>Mật khẩu mới</span><PasswordInput autoComplete="new-password" minLength={6} name="password" required /></label>
    <label className="login-field"><span>Xác nhận mật khẩu mới</span><PasswordInput autoComplete="new-password" minLength={6} name="confirmPassword" required /></label>
    {state.error && <p className="login-error" role="alert">{state.error}</p>}
    <button className="login-submit" disabled={pending} type="submit">{pending ? "Đang lưu…" : "Đổi mật khẩu"}</button>
  </form>;
}
