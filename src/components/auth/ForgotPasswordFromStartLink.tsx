"use client";

import { useForgotResetFlow } from "@/components/auth/forgot-reset-flow-context";
import { linkButtonClassName } from "@/components/auth/sign-in-ui";
import { useSignIn } from "@clerk/nextjs";
import { useCallback, useState } from "react";
import { toast } from "sonner";

const START_FORM_ID = "tms-sign-in-start";

function readIdentifierFromStartForm(): string {
  const root = document.getElementById(START_FORM_ID);
  const input = root?.querySelector<HTMLInputElement>('input[autocomplete="username"]');
  return input?.value?.trim() ?? "";
}

/** Starts email reset without the identifier-then-continue sign-in step. */
export function ForgotPasswordFromStartLink() {
  const { signIn, isLoaded } = useSignIn();
  const { markAwaitingEmailCode } = useForgotResetFlow();
  const [pending, setPending] = useState(false);

  const onClick = useCallback(async () => {
    if (!isLoaded || !signIn) {
      return;
    }

    const identifier = readIdentifierFromStartForm();
    if (!identifier) {
      toast.error("Enter your username or email above, then try again.");
      return;
    }

    setPending(true);
    try {
      await signIn.create({ identifier });

      const resetFactor = signIn.supportedFirstFactors?.find(
        (factor) => factor.strategy === "reset_password_email_code",
      );

      if (!resetFactor || !("emailAddressId" in resetFactor)) {
        toast.error(
          "This account has no email for self-service reset. Contact an administrator.",
        );
        return;
      }

      await signIn.prepareFirstFactor({
        strategy: "reset_password_email_code",
        emailAddressId: resetFactor.emailAddressId,
      });
      markAwaitingEmailCode();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not start password reset.";
      toast.error(message);
    } finally {
      setPending(false);
    }
  }, [isLoaded, markAwaitingEmailCode, signIn]);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={onClick}
      className={`${linkButtonClassName} disabled:opacity-50`}
    >
      {pending ? "Sending code…" : "Forgot password?"}
    </button>
  );
}

export { START_FORM_ID };