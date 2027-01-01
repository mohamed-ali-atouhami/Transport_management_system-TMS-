"use client";

import * as Clerk from "@clerk/elements/common";
import * as SignIn from "@clerk/elements/sign-in";
import {
  ForgotPasswordFromStartLink,
  START_FORM_ID,
} from "@/components/auth/ForgotPasswordFromStartLink";
import { ForgotPasswordNewPasswordForm } from "@/components/auth/ForgotPasswordNewPasswordForm";
import { ForgotPasswordResetCodeForm } from "@/components/auth/ForgotPasswordResetCodeForm";
import { SignInPasswordField } from "@/components/auth/SignInPasswordField";
import {
  fieldErrorClassName,
  fieldInputClassName,
  labelClassName,
  linkButtonClassName,
  primaryButtonClassName,
  signInCardClassName,
} from "@/components/auth/sign-in-ui";
import {
  ForgotResetFlowProvider,
  useForgotResetFlow,
} from "@/components/auth/forgot-reset-flow-context";
import { isResetPasswordEmailCodeFactor } from "@/lib/auth/sign-in-reset-flow";
import { useSignIn } from "@clerk/nextjs";

function SignInHeader({ title }: { title: string }) {
  return (
    <header className="text-center">
      <h1 className="mt-4 text-xl font-medium tracking-tight text-zinc-950">{title}</h1>
    </header>
  );
}

function ClerkSignInSteps() {
  return (
    <SignIn.Root>
      <SignIn.Step name="start" className={signInCardClassName} id={START_FORM_ID}>
        <SignInHeader title="Sign in to TMS" />
        <Clerk.GlobalError className={fieldErrorClassName} />

        <div className="space-y-4">
          <Clerk.Field name="identifier" className="space-y-2">
            <Clerk.Label className={labelClassName}>Username or email</Clerk.Label>
            <Clerk.Input
              type="text"
              required
              className={fieldInputClassName}
              autoComplete="username"
            />
            <Clerk.FieldError className={fieldErrorClassName} />
          </Clerk.Field>

          <SignInPasswordField label="Password" />
        </div>

        <div className="-mt-2 flex justify-end">
          <ForgotPasswordFromStartLink />
        </div>

        <SignIn.Action submit className={primaryButtonClassName}>
          Sign in
        </SignIn.Action>
      </SignIn.Step>

      <SignIn.Step name="verifications" className={signInCardClassName}>
        <Clerk.GlobalError className={fieldErrorClassName} />

        <SignIn.Strategy name="password">
          <SignInHeader title="Enter your password" />
          <SignInPasswordField label="Password" />
          <SignIn.Action submit className={primaryButtonClassName}>
            Sign in
          </SignIn.Action>
          <div className="text-center">
            <SignIn.Action navigate="forgot-password" className={linkButtonClassName}>
              Forgot password?
            </SignIn.Action>
          </div>
        </SignIn.Strategy>

        <SignIn.Strategy name="reset_password_email_code">
          <SignInHeader title="Check your email" />
          <p className="text-center text-sm text-zinc-600">
            We sent a code to <SignIn.SafeIdentifier />.
          </p>
          <Clerk.Field name="code" className="space-y-2">
            <Clerk.Label className={labelClassName}>Email code</Clerk.Label>
            <Clerk.Input
              type="otp"
              required
              className={fieldInputClassName}
              autoComplete="one-time-code"
            />
            <Clerk.FieldError className={fieldErrorClassName} />
          </Clerk.Field>
          <SignIn.Action submit className={primaryButtonClassName}>
            Continue
          </SignIn.Action>
          <SignIn.Action
            resend
            className={linkButtonClassName}
            fallback={({ resendableAfter }: { resendableAfter: number }) => (
              <p className="text-center text-sm text-zinc-500">Resend code in {resendableAfter}s</p>
            )}
          >
            Resend code
          </SignIn.Action>
        </SignIn.Strategy>
      </SignIn.Step>

      <SignIn.Step name="forgot-password" className={signInCardClassName}>
        <SignInHeader title="Reset your password" />
        <p className="text-center text-sm text-zinc-600">
          We will email a verification code to the address on your account.
        </p>
        <SignIn.SupportedStrategy name="reset_password_email_code" className={primaryButtonClassName}>
          Email me a reset code
        </SignIn.SupportedStrategy>
        <SignIn.Action navigate="previous" className={`${linkButtonClassName} w-full text-center`}>
          Back to sign in
        </SignIn.Action>
      </SignIn.Step>

      <SignIn.Step name="reset-password" className={signInCardClassName}>
        <SignInHeader title="Choose a new password" />
        <Clerk.GlobalError className={fieldErrorClassName} />
        <div className="space-y-4">
          <SignInPasswordField label="New password" name="password" />
          <SignInPasswordField label="Confirm password" name="confirmPassword" />
        </div>
        <SignIn.Action submit className={primaryButtonClassName}>
          Update password
        </SignIn.Action>
      </SignIn.Step>
    </SignIn.Root>
  );
}

export function TmsSignInFlow() {
  return (
    <ForgotResetFlowProvider>
      <TmsSignInFlowInner />
    </ForgotResetFlowProvider>
  );
}

function TmsSignInFlowInner() {
  const { isLoaded, signIn } = useSignIn();
  const { awaitingEmailCode } = useForgotResetFlow();

  if (!isLoaded) {
    return null;
  }

  if (signIn?.status === "needs_new_password") {
    return <ForgotPasswordNewPasswordForm />;
  }

  if (awaitingEmailCode || isResetPasswordEmailCodeFactor(signIn)) {
    return <ForgotPasswordResetCodeForm />;
  }

  return <ClerkSignInSteps />;
}