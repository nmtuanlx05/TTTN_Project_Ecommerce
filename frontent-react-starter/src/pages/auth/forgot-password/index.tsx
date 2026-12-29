import { Link } from "react-router-dom"
import { AuthShell } from "@/features/auth/components/auth-shell"
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form"

function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Quên mật khẩu"
      description="Nhập email đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu."
      footer={
        <Link to="/login" className="max-sm:py-2 text-ink underline underline-offset-4 hover:text-ink-muted">
          Quay lại đăng nhập
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}

export default ForgotPasswordPage
