import { Suspense } from "react";
import Link from "next/link";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export default function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <main className="login-page"><section className="password-recovery-card login-panel"><h1>Đặt lại mật khẩu</h1><Suspense fallback={<p>Đang tải…</p>}><Content searchParams={searchParams} /></Suspense></section></main>;
}
async function Content({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if ((await searchParams).error) return <><p className="login-error" role="alert">Link không hợp lệ hoặc đã hết hạn.</p><Link href="/forgot-password">Yêu cầu link mới</Link></>;
  return <><ResetPasswordForm /><p className="login-back-link"><Link href="/forgot-password">Yêu cầu link mới</Link></p></>;
}
