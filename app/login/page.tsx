import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import { createClient } from "@/lib/supabase/server";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    reset?: string;
    registered?: string | string[];
    returnTo?: string | string[];
  }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="login-page">
      <Link aria-label="Về trang chủ Góc ăn ngon" className="login-home-link" href="/">
        <span aria-hidden="true" className="brandmark">✦</span>
        <span className="login-home-link-copy"><b>Góc ăn ngon</b><small>Trang chủ</small></span>
      </Link>
      <Suspense fallback={<section aria-busy="true" className="login-card login-loading">Đang tải trang đăng nhập…</section>}>
        <LoginCard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginCard({ searchParams }: LoginPageProps) {
  const { error, registered, returnTo, reset } = await searchParams;
  const hasError = error === "invalid" || (Array.isArray(error) && error.includes("invalid"));
  const registrationStatus = Array.isArray(registered) ? registered[0] : registered;
  const requestedReturnTo = Array.isArray(returnTo) ? returnTo[0] : returnTo;
  const loginReturnTo = getSafeLoginReturnTo(requestedReturnTo);

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  if (typeof claimsData?.claims?.sub === "string") redirect(loginReturnTo);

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
        <h1>Quán để dành</h1>
        <p className="login-subtitle">Đăng nhập để xem danh sách quán của bạn</p>
        <span aria-hidden="true" className="login-brush" />
        {registrationStatus === "created" && <p className="login-success" role="status">Tạo tài khoản thành công. Đăng nhập để tiếp tục.</p>}
        {registrationStatus === "confirmed" && <p className="login-success" role="status">Email đã được xác nhận. Bạn có thể đăng nhập ngay.</p>}
        {registrationStatus === "confirm-email" && <p className="login-success" role="status">Nếu cần xác nhận email, hãy kiểm tra hộp thư trước khi đăng nhập.</p>}
        {reset === "success" && <p className="login-success" role="status">Đổi mật khẩu thành công. Đăng nhập để tiếp tục.</p>}
        <LoginForm hasError={hasError} returnTo={loginReturnTo} />
        <p className="login-back-link">Chưa có tài khoản? <Link href={`/register?returnTo=${encodeURIComponent(loginReturnTo)}`}>Đăng ký ngay</Link></p>
        <p className="login-back-link login-explore-link">Muốn xem quán công khai? <Link href="/">Khám phá ngay</Link></p>
      </div>
    </section>
  );
}

function getSafeLoginReturnTo(value?: string) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  const destination = new URL(value, "http://localhost");
  if (destination.origin !== "http://localhost" || destination.pathname.startsWith("/login")) return "/";
  return value;
}
