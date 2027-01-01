"use client";

import {
  fieldPasswordInputClassName,
  labelClassName,
  primaryButtonClassName,
  signInCardClassName,
} from "@/components/auth/sign-in-ui";
import { useSignIn } from "@clerk/nextjs";
import { Eye, EyeOff } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

export function ForgotPasswordNewPasswordForm() {
  const { signIn, setActive, isLoaded } = useSignIn();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      if (!isLoaded || !signIn) return;

      if (password.length < 8) {
        toast.error("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirm) {
        toast.error("Passwords do not match.");
        return;
      }

      setPending(true);
      try {
        const result = await signIn.resetPassword({ password });
        if (result.status === "complete" && result.createdSessionId) {
          await setActive({ session: result.createdSessionId });
          return;
        }
        toast.error("Could not finish password reset. Try signing in with your new password.");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not update password.");
      } finally {
        setPending(false);
      }
    },
    [confirm, isLoaded, password, setActive, signIn],
  );

  return (
    <form onSubmit={handleSubmit} className={signInCardClassName}>
      <header className="text-center">
        <h1 className="mt-4 text-xl font-medium tracking-tight text-zinc-950">Choose a new password</h1>
      </header>

      <div className="space-y-4">
        <PasswordInput
          id="new-password"
          label="New password"
          value={password}
          onChange={setPassword}
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
        />
      </div>

      <button type="submit" disabled={pending} className={primaryButtonClassName}>
        {pending ? "Updating…" : "Update password"}
      </button>
    </form>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  showPassword,
  onToggleShow,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  showPassword: boolean;
  onToggleShow: () => void;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={fieldPasswordInputClassName}
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-700 focus:outline-none"
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}