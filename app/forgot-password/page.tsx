import Link from "next/link";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return <main className="login-page"><section className="password-recovery-card login-panel">
    <h1>Quên mật khẩu?</h1>
    <p className="login-subtitle">Nhập email để nhận link đặt lại mật khẩu.</p>
    <ForgotPasswordForm />
    <p className="login-back-link"><Link href="/login">Quay lại đăng nhập</Link></p>
  </section></main>;
}
