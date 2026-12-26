"use client";
import { ITEMS_PER_PAGE } from "@/lib/settings";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaginationProps = {
    page: number;
    totalCount: number;
    /** Defaults to `ITEMS_PER_PAGE` (admin tables). Notifications pass `NOTIFICATIONS_PER_PAGE`. */
    pageSize?: number;
};

export default function Pagination({ page, totalCount, pageSize = ITEMS_PER_PAGE }: PaginationProps) {
    const totalPages = Math.ceil(totalCount / pageSize);
    const rawStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
    const pastEnd = rawStart > totalCount;
    const start = pastEnd ? 0 : rawStart;
    const end = pastEnd ? 0 : Math.min(page * pageSize, totalCount);
    const router = useRouter();
    const handlePageClick = (page: number) => {
        const params = new URLSearchParams(window.location.search);
        params.set('page', page.toString());
        router.push(`${window.location.pathname}?${params.toString()}`);
    }
    return (
        <div className="flex items-center justify-between px-2 py-4">
            <div className="flex-1 text-sm text-muted-foreground">
                Showing {start} to {end} of {totalCount} results
            </div>
            <div className="flex items-center space-x-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageClick(page - 1)}
                    disabled={page === 1}
                >
                    <ChevronLeft className="h-4 w-4" />
                    <span className="sr-only">Previous page</span>
                </Button>
                <div className="flex items-center gap-1">
                    {Array.from(
                        {length: totalPages},
                        (_, i) => (
                        <Button
                            key={i}
                            variant={page === i + 1 ? "default" : "outline"}
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => handlePageClick(i + 1)}
                        >
                            {i + 1}
                        </Button>
                    ))}
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageClick(page + 1)}
                    disabled={page === totalPages || totalPages === 0}
                >
                    <ChevronRight className="h-4 w-4" />
                    <span className="sr-only">Next page</span>
                </Button>
            </div>
        </div>
    );
}

