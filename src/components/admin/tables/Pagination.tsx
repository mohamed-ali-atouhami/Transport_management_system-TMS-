"use client";

import { ITEMS_PER_PAGE } from "@/lib/settings";
import { getPaginationWindow } from "@/lib/display/pagination-window";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Pagination as PaginationRoot,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationProps = {
  page: number;
  totalCount: number;
  /** Defaults to `ITEMS_PER_PAGE` (admin tables). Notifications pass `NOTIFICATIONS_PER_PAGE`. */
  pageSize?: number;
};

export default function Pagination({
  page,
  totalCount,
  pageSize = ITEMS_PER_PAGE,
}: PaginationProps) {
  const totalPages = Math.ceil(totalCount / pageSize);
  const rawStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const pastEnd = rawStart > totalCount;
  const start = pastEnd ? 0 : rawStart;
  const end = pastEnd ? 0 : Math.min(page * pageSize, totalCount);
  const router = useRouter();
  const pageItems = getPaginationWindow(page, totalPages);

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams(window.location.search);
    if (nextPage <= 1) params.delete("page");
    else params.set("page", String(nextPage));
    const query = params.toString();
    router.push(query ? `${window.location.pathname}?${query}` : window.location.pathname);
  };

  return (
    <div className="flex flex-col gap-3 px-2 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Showing {start} to {end} of {totalCount} results
      </p>
      {totalPages > 1 ? (
        <PaginationRoot className="mx-0 w-full justify-end sm:w-auto">
          <PaginationContent>
            <PaginationItem>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Previous</span>
                <span className="sr-only sm:hidden">Previous page</span>
              </Button>
            </PaginationItem>
            {pageItems.map((item, index) =>
              item === "ellipsis" ? (
                <PaginationItem key={`ellipsis-${index}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : (
                <PaginationItem key={item}>
                  <Button
                    type="button"
                    variant={page === item ? "default" : "outline"}
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => goToPage(item)}
                    aria-current={page === item ? "page" : undefined}
                  >
                    {item}
                  </Button>
                </PaginationItem>
              ),
            )}
            <PaginationItem>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={() => goToPage(page + 1)}
                disabled={page >= totalPages}
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-4 w-4" />
                <span className="sr-only sm:hidden">Next page</span>
              </Button>
            </PaginationItem>
          </PaginationContent>
        </PaginationRoot>
      ) : null}
    </div>
  );
}