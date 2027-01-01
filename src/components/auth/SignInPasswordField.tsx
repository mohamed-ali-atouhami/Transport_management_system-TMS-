"use client";

import * as Clerk from "@clerk/elements/common";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import {
  fieldErrorClassName,
  fieldPasswordInputClassName,
  labelClassName,
} from "@/components/auth/sign-in-ui";

type Props = {
  label: string;
  name?: "password" | "confirmPassword" | "currentPassword" | "newPassword";
};

export function SignInPasswordField({ label, name = "password" }: Props) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <Clerk.Field name={name} className="space-y-2">
      <Clerk.Label className={labelClassName}>{label}</Clerk.Label>
      <div className="relative">
        <Clerk.Input
          type={showPassword ? "text" : "password"}
          required
          className={fieldPasswordInputClassName}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-700 focus:text-zinc-700 focus:outline-none"
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <Clerk.FieldError className={fieldErrorClassName} />
    </Clerk.Field>
  );
}