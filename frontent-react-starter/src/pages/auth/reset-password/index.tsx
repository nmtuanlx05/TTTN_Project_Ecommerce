import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { AuthShell } from "@/features/auth/components/auth-shell"
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form"
import { useResetToken } from "@/features/auth/use-reset-token"

function ResetPasswordPage() {
  const token = useResetToken()
  return (
    <AuthShell
      title="Mật khẩu mới"
      description="Đặt lại xong, mọi thiết bị đang đăng nhập sẽ phải đăng nhập lại."
      footer={
        <Link to="/forgot-password" className="max-sm:py-2 text-ink underline underline-offset-4 hover:text-ink-muted">
          Xin liên kết mới
        </Link>
      }
    >
      {token ? (
        <ResetPasswordForm key={token} token={token} />
      ) : (
        <Alert variant="warning" title="Không tìm thấy liên kết">
          Hãy mở lại liên kết trong thư, hoặc xin liên kết mới bên dưới.
        </Alert>
      )}
    </AuthShell>
  )
}

export default ResetPasswordPage
