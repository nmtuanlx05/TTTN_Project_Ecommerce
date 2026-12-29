import { useId, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { applyServerErrors } from "@/lib/form-errors"
import { formatWait } from "@/lib/retry-wait"
import { useForgotPassword } from "../queries"
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "../schemas"
import { useRetryCooldown } from "../use-retry-cooldown"

/** Khớp giới hạn "1 lần/phút mỗi email" của backend: vượt thì backend im lặng không gửi. */
const RESEND_WAIT_SECONDS = 60

function ForgotPasswordForm() {
  const id = useId()
  const { mutate, isPending } = useForgotPassword()
  const [sentMessage, setSentMessage] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })

  const email = useWatch({ control, name: "email" })
  const cooldown = useRetryCooldown(email)

  const onSubmit = (values: ForgotPasswordFormValues) => {
    if (isPending || cooldown.waitSeconds > 0) return
    setFormError(null)
    setSentMessage(null)
    mutate(values.email, {
      onSuccess: ({ message }) => {
        setSentMessage(message)
        cooldown.startSeconds(RESEND_WAIT_SECONDS, values.email)
      },
      onError: (error) => {
        if (cooldown.start(error, values.email)) {
          setFormError(error.message)
          return
        }
        const general = applyServerErrors(error, setError, ["email"])
        if (general) setFormError(general)
      },
    })
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-stack">
      {formError ? (
        <Alert variant="danger" title="Chưa gửi được">
          {formError}
        </Alert>
      ) : sentMessage ? (
        <Alert variant="success" title="Đã nhận yêu cầu">
          {sentMessage}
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

      <Button type="submit" loading={isPending} disabled={cooldown.waitSeconds > 0} className="w-full">
        {cooldown.waitSeconds > 0 ? `Gửi lại sau ${formatWait(cooldown.waitSeconds)}` : "Gửi liên kết"}
      </Button>
    </form>
  )
}

export { ForgotPasswordForm }
