import { Route } from "react-router-dom"
import ForgotPasswordPage from "@/pages/auth/forgot-password"
import LoginPage from "@/pages/auth/login"
import RegisterPage from "@/pages/auth/register"
import ResetPasswordPage from "@/pages/auth/reset-password"
import { RedirectIfAuthenticated } from "./guards/redirect-if-authenticated"

/**
 * /login, /register, /forgot-password: đã đăng nhập thì không vào lại được.
 * /reset-password nằm ngoài guard: người đang đăng nhập vẫn mở được link trong thư.
 */
export const authRoutes = (
  <>
    <Route element={<RedirectIfAuthenticated />}>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    </Route>
    <Route path="/reset-password" element={<ResetPasswordPage />} />
  </>
)
