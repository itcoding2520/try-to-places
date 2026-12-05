"use client";

import { login } from "@/app/login/actions";
import Link from "next/link";
import PasswordInput from "./PasswordInput";

export default function LoginForm({ hasError, returnTo }: { hasError: boolean; returnTo: string }) {
  return (
    <form action={login} className="login-form">
      <input name="returnTo" type="hidden" value={returnTo} />
      <label className="login-field">
        <span>Email</span>
        <input autoComplete="email" name="email" required type="email" />
      </label>

      <label className="login-field">
        <span>Mật khẩu</span>
        <PasswordInput autoComplete="current-password" name="password" required />
      </label>

      <Link className="login-back-link" href="/forgot-password">Quên mật khẩu?</Link>

      {hasError && <p className="login-error" role="alert">Email hoặc mật khẩu không đúng.</p>}

      <button className="login-submit" type="submit">Đăng nhập</button>
    </form>
  );
}
