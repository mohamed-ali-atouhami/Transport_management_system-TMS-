"use client";

import {
  fieldInputClassName,
  labelClassName,
  linkButtonClassName,
  primaryButtonClassName,
  signInCardClassName,
} from "@/components/auth/sign-in-ui";
import { useForgotResetFlow } from "@/components/auth/forgot-reset-flow-context";
import { resetPasswordEmailAddressId } from "@/lib/auth/sign-in-reset-flow";
import { useSignIn } from "@clerk/nextjs";
import { useCallback, useState } from "react";
import { toast } from "sonner";

export function ForgotPasswordResetCodeForm() {
  const { signIn, isLoaded } = useSignIn();
  const { clearAwaitingEmailCode } = useForgotResetFlow();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [resendPending, setResendPending] = useState(false);

  const destination = signIn?.identifier?.includes("@") ? signIn.identifier : "your email";

  const handleBack = useCallback(() => {
    clearAwaitingEmailCode();
    window.location.assign("/");
  }, [clearAwaitingEmailCode]);

  const handleResend = useCallback(async () => {
    if (!isLoaded || !signIn) return;
    const emailAddressId = resetPasswordEmailAddressId(signIn);
    if (!emailAddressId) {
      toast.error("Could not resend the code.");
      return;
    }
    setResendPending(true);
    try {
      await signIn.prepareFirstFactor({
        strategy: "reset_password_email_code",
        emailAddressId,
      });
      toast.success("We sent a new code.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resend the code.");
    } finally {
      setResendPending(false);
    }
  }, [isLoaded, signIn]);

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!isLoaded || !signIn) return;
      const trimmed = code.trim();
      if (!trimmed) {
        toast.error("Enter the code from your email.");
        return;
      }

      setPending(true);
      try {
        await signIn.attemptFirstFactor({
          strategy: "reset_password_email_code",
          code: trimmed,
        });
        clearAwaitingEmailCode();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Invalid or expired code.");
      } finally {
        setPending(false);
      }
    },
    [clearAwaitingEmailCode, code, isLoaded, signIn],
  );

  return (
    <form onSubmit={handleSubmit} className={signInCardClassName}>
      <header className="text-center">
        <h1 className="mt-4 text-xl font-medium tracking-tight text-zinc-950">Check your email</h1>
        <p className="mt-2 text-sm text-zinc-600">
          We sent a verification code to <span className="font-medium">{destination}</span>.
        </p>
      </header>

      <div className="space-y-2">
        <label htmlFor="reset-email-code" className={labelClassName}>
          Email code
        </label>
        <input
          id="reset-email-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className={fieldInputClassName}
        />
      </div>

      <button type="submit" disabled={pending} className={primaryButtonClassName}>
        {pending ? "Verifying…" : "Continue"}
      </button>

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          disabled={resendPending}
          onClick={handleResend}
          className={linkButtonClassName}
        >
          {resendPending ? "Resending…" : "Resend code"}
        </button>
        <button type="button" onClick={handleBack} className="text-sm text-zinc-500 hover:text-zinc-800">
          Back to sign in
        </button>
      </div>
    </form>
  );
}