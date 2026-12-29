import { useId, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useNavigate } from "react-router-dom"
import { PasswordInput } from "@/components/shared/password-input"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { useToast } from "@/components/ui/toast"
import { applyServerErrors } from "@/lib/form-errors"
import { PASSWORD_HINT } from "@/lib/password-rules"
import { formatWait } from "@/lib/retry-wait"
import { useResetPassword } from "../queries"
import { resetPasswordSchema, type ResetPasswordFormValues } from "../schemas"
import { useRetryCooldown } from "../use-retry-cooldown"

function ResetPasswordForm({ token }: { token: string }) {
  const id = useId()
  const navigate = useNavigate()
  const toast = useToast()
  const { mutate, isPending } = useResetPassword()
  const [formError, setFormError] = useState<string | null>(null)
  const cooldown = useRetryCooldown()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  })

  const onSubmit = ({ password }: ResetPasswordFormValues) => {
    if (isPending || cooldown.waitSeconds > 0) return
    setFormError(null)
    mutate(
      { token, password },
      {
        onSuccess: ({ message }) => {
          toast.add({ title: message, data: { tone: "success" } })
          navigate("/login", { replace: true })
        },
        onError: (error) => {
          if (cooldown.start(error, "")) {
            setFormError(error.message)
            return
          }
          const general = applyServerErrors(error, setError, ["password"])
          if (general) setFormError(general)
        },
      },
    )
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-stack">
      {formError ? (
        <Alert variant="danger" title="Chưa đặt lại được">
          {formError}
        </Alert>
      ) : null}

      <Field
        label="Mật khẩu mới"
        htmlFor={`${id}-password`}
        description={PASSWORD_HINT}
        error={errors.password?.message}
        required
      >
        <PasswordInput {...register("password", { deps: ["confirmPassword"] })} />
      </Field>

      <Field
        label="Nhập lại mật khẩu mới"
        htmlFor={`${id}-confirm-password`}
        error={errors.confirmPassword?.message}
        required
      >
        <PasswordInput {...register("confirmPassword")} />
      </Field>

      <Button type="submit" loading={isPending} disabled={cooldown.waitSeconds > 0} className="w-full">
        {cooldown.waitSeconds > 0 ? `Thử lại sau ${formatWait(cooldown.waitSeconds)}` : "Đặt mật khẩu mới"}
      </Button>
    </form>
  )
}

export { ResetPasswordForm }
