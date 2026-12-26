import { redirect } from "next/navigation";

/** Page numbers from the address bar. Anything that is not a positive integer becomes page 1. */
export function listPage(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1;
}

/** Prisma only accepts these two directions. Any other query value falls back to descending. */
export function sortDirection(value: string | undefined): "asc" | "desc" {
  return value === "asc" ? "asc" : "desc";
}

/** Keep a query value only when it is one of the allowed enum values. */
export function oneOf<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  if (!value || value === "ALL") return undefined;
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

/**
 * The last page that still has rows.
 * Returns null when the requested page is already in range, including an empty list.
 */
export function clampedListPage(page: number, count: number, pageSize: number): number | null {
  if (pageSize <= 0 || count <= 0) return null;
  const last = Math.ceil(count / pageSize);
  return page > last ? last : null;
}

/**
 * Client-side equivalent of {@link redirectIfPagePastEnd}: when `page` is past the last page,
 * returns the URL to replace with (last valid page). Otherwise `null`.
 */
export function hrefIfPagePastEnd(
  pathname: string,
  currentQuery: URLSearchParams,
  page: number,
  count: number,
  pageSize: number,
): string | null {
  const nextPage = clampedListPage(page, count, pageSize);
  if (nextPage === null) return null;

  const next = new URLSearchParams(currentQuery.toString());
  if (nextPage > 1) {
    next.set("page", String(nextPage));
  } else {
    next.delete("page");
  }
  const query = next.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Send the browser to the last page that has rows, keeping the other filters. */
export function redirectIfPagePastEnd(
  pathname: string,
  params: object,
  page: number,
  count: number,
  pageSize: number
) {
  const nextPage = clampedListPage(page, count, pageSize);
  if (nextPage === null) return;

  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params as Record<string, string | undefined>)) {
    if (value && key !== "page") next.set(key, value);
  }
  if (nextPage > 1) next.set("page", String(nextPage));

  const query = next.toString();
  redirect(query ? `${pathname}?${query}` : pathname);
}
