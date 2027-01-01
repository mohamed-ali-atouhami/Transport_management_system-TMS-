/** True when we may send transactional email (M5 — no placeholder.local). */
export function isDeliverableClientEmail(email: string | null | undefined): email is string {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) return false;
  return !normalized.includes("placeholder.local");
}