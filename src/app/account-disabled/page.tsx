"use client";

import { useClerk } from "@clerk/nextjs";

export default function AccountDisabledPage() {
  const { signOut } = useClerk();

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-md">
        <h1 className="text-2xl font-semibold text-gray-900">Account unavailable</h1>
        <p className="mt-3 text-sm text-gray-600">
          This sign-in cannot use the dashboard. Common reasons: the account was deactivated, there is no matching
          database profile yet, or your session role does not match your account. Contact an administrator or sign out
          and try again after your access is fixed.
        </p>
        <button
          type="button"
          onClick={() => signOut({ redirectUrl: "/" })}
          className="mt-6 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
