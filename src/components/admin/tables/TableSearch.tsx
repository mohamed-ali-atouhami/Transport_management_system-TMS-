"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Input } from "@/components/ui/input";

interface TableSearchProps {
  placeholder?: string;
}

function TableSearchInput({ placeholder = "Search..." }: TableSearchProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const [value, setValue] = useState(urlSearch);

  useEffect(() => {
    setValue(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    if (value === urlSearch) return;

    const handle = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set("search", value);
      else params.delete("search");
      params.delete("page");
      const query = params.toString();
      router.replace(query ? `${window.location.pathname}?${query}` : window.location.pathname);
    }, 300);

    return () => clearTimeout(handle);
  }, [value, urlSearch, router, searchParams]);

  return (
    <div className="relative w-full md:max-w-sm">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        placeholder={placeholder}
        className="pl-9"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={placeholder}
      />
    </div>
  );
}

export default function TableSearch({ placeholder = "Search..." }: TableSearchProps) {
  return (
    <Suspense
      fallback={
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder={placeholder} readOnly aria-label={placeholder} />
        </div>
      }
    >
      <TableSearchInput placeholder={placeholder} />
    </Suspense>
  );
}