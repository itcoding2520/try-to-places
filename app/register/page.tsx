import { Suspense } from "react";
import Link from "next/link";
import PasswordInput from "@/components/auth/PasswordInput";
import { register } from "./actions";

type RegisterPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    returnTo?: string | string[];
  }>;
};

export default function RegisterPage({ searchParams }: RegisterPageProps) {
  return (
    <main className="login-page">
      <Link aria-label="Về trang chủ Góc ăn ngon" className="login-home-link" href="/">
        <span aria-hidden="true" className="brandmark">✦</span>
        <span className="login-home-link-copy"><b>Góc ăn ngon</b><small>Trang chủ</small></span>
      </Link>
      <Suspense fallback={<section aria-busy="true" className="login-card login-loading">Đang tải trang đăng ký…</section>}>
        <RegisterCard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function RegisterCard({ searchParams }: RegisterPageProps) {
  const { error, returnTo } = await searchParams;
  const errorCode = Array.isArray(error) ? error[0] : error;
  const registerReturnTo = Array.isArray(returnTo) ? returnTo[0] ?? "/" : returnTo ?? "/";
  const loginHref = `/login?returnTo=${encodeURIComponent(registerReturnTo)}`;

  return (
    <section className="login-card">
      <div
        aria-label="Mâm ốc và món ăn Việt Nam"
        className="login-visual"
        role="img"
        style={{ backgroundImage: "linear-gradient(145deg, rgb(25 35 17 / 42%), rgb(25 35 17 / 10%)), url('/login_bg.png')" }}
      >
        <div className="login-visual-copy">
          <h2>Lưu lại những quán ngon,<br />để dành cho dịp phù hợp.</h2>
          <span aria-hidden="true" className="login-brush login-brush-light" />
          <span aria-hidden="true" className="login-spark">⁄⁄</span>
        </div>
      </div>

      <div className="login-panel">
        <div aria-hidden="true" className="login-mark">
          <svg fill="none" viewBox="0 0 96 112">
            <path d="M48 4C24 4 8 22 8 44c0 27 40 64 40 64s40-37 40-64C88 22 72 4 48 4Z" fill="currentColor" />
            <path d="M29 48c1 13 8 21 19 21s18-8 19-21H29Z" fill="#fffdf5" />
            <path d="M25 46h46M33 54c5 5 10 7 15 7s10-2 15-7M42 28c-5-6 4-8 0-14m11 14c-5-6 4-8 0-14m9 32 15-20m-9 24 15-19" stroke="#fffdf5" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" />
            <path d="M20 108c13-8 43-8 56 0-13 7-43 7-56 0Z" fill="#d88958" />
          </svg>
        </div>
        <h1>Tạo tài khoản</h1>
        <p className="login-subtitle">Để dành những quán ngon bạn muốn ghé</p>
        <span aria-hidden="true" className="login-brush" />

        <form action={register} className="login-form">
          <input name="returnTo" type="hidden" value={registerReturnTo} />
          <label className="login-field">
            <span>Email</span>
            <input autoComplete="email" name="email" required type="email" />
          </label>
          <label className="login-field">
            <span>Mật khẩu</span>
            <PasswordInput autoComplete="new-password" minLength={6} name="password" required />
          </label>
          <label className="login-field">
            <span>Nhập lại mật khẩu</span>
            <PasswordInput autoComplete="new-password" minLength={6} name="confirmPassword" required />
          </label>

          {errorCode === "weak-password" && <p className="login-error" role="alert">Mật khẩu cần có ít nhất 6 ký tự.</p>}
          {errorCode === "password-mismatch" && <p className="login-error" role="alert">Mật khẩu nhập lại chưa khớp.</p>}
          {errorCode === "signup" && <p className="login-error" role="alert">Chưa thể tạo tài khoản. Vui lòng kiểm tra thông tin và thử lại.</p>}

          <button className="login-submit" type="submit">Đăng ký</button>
        </form>
        <p className="login-back-link">Đã có tài khoản? <Link href={loginHref}>Đăng nhập</Link></p>
      </div>
    </section>
  );
}
