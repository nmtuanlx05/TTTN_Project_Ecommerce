import { useEffect, useId, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { Link, useLocation } from "react-router-dom"
import { PasswordInput } from "@/components/shared/password-input"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { ApiError } from "@/lib/api-error"
import { applyServerErrors } from "@/lib/form-errors"
import { formatWait } from "@/lib/retry-wait"
import { useAuthStore } from "../auth-store"
import { SESSION_EXPIRED_MESSAGE } from "../constants"
import { useLogin } from "../queries"
import { loginSchema, type LoginFormValues } from "../schemas"
import { useRetryCooldown } from "../use-retry-cooldown"

const LOGIN_FIELDS = ["email", "password"] as const

/** Thông điệp riêng theo status; `null` thì dùng thông điệp chung từ server. */
function statusMessage(error: ApiError): string | null {
  if (error.statusCode === 401) {
    return "Email hoặc mật khẩu chưa đúng. Kiểm tra lại rồi thử lần nữa."
  }
  if (error.statusCode === 403) {
    return "Tài khoản này đã bị khóa. Liên hệ cửa hàng để được mở khóa."
  }
  return null
}

/**
 * `true` nếu người dùng vừa bị đưa về trang đăng nhập do phiên hết hạn hoặc tài khoản
 * bị khóa. Giá trị được chụp lúc mở trang rồi xóa cờ trong store, nên thông báo chỉ hiện một lần.
 */
function useSessionExpiredNotice(): boolean {
  const [expired] = useState(() => useAuthStore.getState().sessionExpired)
  useEffect(() => {
    useAuthStore.getState().dismissSessionExpired()
  }, [])
  return expired
}

function LoginForm() {
  const id = useId()
  const sessionExpired = useSessionExpiredNotice()
  const { mutate, isPending } = useLogin()
  const [formError, setFormError] = useState<string | null>(null)
  const [limitMessage, setLimitMessage] = useState<string | null>(null)
  // Trang đăng ký chuyển sang đây kèm email vừa đăng ký (chỉ email, không có mật khẩu).
  const state = useLocation().state as { email?: unknown } | null
  const initialEmail = typeof state?.email === "string" ? state.email : ""
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    resetField,
    control,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: initialEmail, password: "" },
  })

  const email = useWatch({ control, name: "email" })
  const cooldown = useRetryCooldown(email)

  useEffect(() => {
    if (initialEmail) setFocus("password")
  }, [initialEmail, setFocus])

  const onSubmit = (values: LoginFormValues) => {
    if (isPending || cooldown.waitSeconds > 0) return
    setFormError(null)
    mutate(values, {
      onError: (error) => {
        // Bị chặn tạm: thông báo đi cùng đếm ngược, hết giờ thì tự ẩn
        if (cooldown.start(error, values.email)) {
          setLimitMessage(error.message)
          return
        }
        const general = applyServerErrors(error, setError, LOGIN_FIELDS)
        const message = statusMessage(error) ?? general
        if (message) setFormError(message)
        // Sai thông tin: xóa mật khẩu đã nhập và đưa con trỏ về ô đó để nhập lại.
        if (error.statusCode === 401) {
          resetField("password")
          setFocus("password")
        }
      },
    })
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-stack">
      {formError || cooldown.waitSeconds > 0 ? (
        <Alert variant="danger" title="Không đăng nhập được">
          {cooldown.waitSeconds > 0 ? limitMessage : formError}
        </Alert>
      ) : sessionExpired ? (
        <Alert variant="warning" title="Bạn đã bị đăng xuất">
          {SESSION_EXPIRED_MESSAGE}
        </Alert>
      ) : null}

      <Field label="Email" htmlFor={`${id}-email`} error={errors.email?.message} required>
        <Input
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          {...register("email")}
        />
      </Field>

      <Field label="Mật khẩu" htmlFor={`${id}-password`} error={errors.password?.message} required>
        <PasswordInput autoComplete="current-password" {...register("password")} />
      </Field>

      <Link
        to="/forgot-password"
        className="max-sm:-my-2 max-sm:py-2 self-end text-body-sm text-ink underline underline-offset-4 hover:text-ink-muted"
      >
        Quên mật khẩu?
      </Link>

      <Button type="submit" loading={isPending} disabled={cooldown.waitSeconds > 0} className="w-full">
        {cooldown.waitSeconds > 0 ? `Thử lại sau ${formatWait(cooldown.waitSeconds)}` : "Đăng nhập"}
      </Button>
    </form>
  )
}

export { LoginForm }
