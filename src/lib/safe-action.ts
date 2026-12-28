import { AuthError } from "@/lib/auth/rbac";

/** User-facing failure the client may show verbatim. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

function isPrismaClientError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && code.startsWith("P");
}

export function authErrorClientMessage(error: AuthError): string {
  switch (error.code) {
    case "UNAUTHENTICATED":
      return "Unauthorized";
    case "DEACTIVATED":
      return "This account is deactivated";
    case "NO_ACCOUNT":
      return "No account record for this user";
    case "ROLE_MISMATCH":
      return "Account role mismatch";
    case "MUST_CHANGE_PASSWORD":
      return "Change your password before continuing";
    case "FORBIDDEN":
      return "You do not have permission to perform this action";
    default:
      return "Unauthorized";
  }
}

/**
 * Map an unexpected error to a safe client string; log details server-side.
 */
export function clientErrorMessage(
  error: unknown,
  fallback: string,
  logContext: string,
): string {
  if (error instanceof DomainError) {
    return error.message;
  }
  if (error instanceof AuthError) {
    return authErrorClientMessage(error);
  }
  if (isPrismaClientError(error) || error instanceof Error) {
    console.error(`[${logContext}]`, error);
    return fallback;
  }
  console.error(`[${logContext}]`, error);
  return fallback;
}

type FailureKeys = "error" | "message";

/**
 * Run a server action body; on throw, return a failure object with a sanitized message.
 */
export async function safeAction<T extends Record<string, unknown>>(
  logContext: string,
  fallback: string,
  failureKey: FailureKeys,
  fn: () => Promise<T>,
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const text = clientErrorMessage(error, fallback, logContext);
    return { success: false, [failureKey]: text } as unknown as T;
  }
}