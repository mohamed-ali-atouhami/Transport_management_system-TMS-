export type PaginationWindowItem = number | "ellipsis";

/**
 * Windowed page numbers for list UIs (M4 d). Always includes first and last when omitted from the window.
 */
export function getPaginationWindow(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
): PaginationWindowItem[] {
  if (totalPages <= 0) return [];
  if (totalPages === 1) return [1];

  const delta = siblingCount;
  const pages: number[] = [];

  for (let page = 1; page <= totalPages; page++) {
    if (
      page === 1 ||
      page === totalPages ||
      (page >= currentPage - delta && page <= currentPage + delta)
    ) {
      pages.push(page);
    }
  }

  const window: PaginationWindowItem[] = [];
  let previous: number | undefined;

  for (const page of pages) {
    if (previous !== undefined) {
      if (page - previous === 2) {
        window.push(previous + 1);
      } else if (page - previous !== 1) {
        window.push("ellipsis");
      }
    }
    window.push(page);
    previous = page;
  }

  return window;
}