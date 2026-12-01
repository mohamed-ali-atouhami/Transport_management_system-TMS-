"use client"
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

interface TableSearchProps {
  placeholder?: string;
}

function TableSearchInput({ placeholder = "Search..." }: TableSearchProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const urlSearch = searchParams.get("search") ?? "";
    const [value, setValue] = useState(urlSearch);

    // Back, forward, and a cleared filter change the address bar without typing.
    // The box has to follow that, or the next keystroke writes the old text back.
    useEffect(() => {
        setValue(urlSearch);
    }, [urlSearch]);

    useEffect(() => {
        if (value === urlSearch) return;

        const handle = setTimeout(() => {
            const params = new URLSearchParams(searchParams.toString());
            if (value) params.set("search", value);
            else params.delete("search");
            // A search from page 2 would otherwise land on an empty page.
            params.delete("page");
            const query = params.toString();
            router.replace(query ? `${window.location.pathname}?${query}` : window.location.pathname);
        }, 300);

        return () => clearTimeout(handle);
    }, [value, urlSearch, router, searchParams]);

    return (
        <div className="w-full md:w-auto flex items-center gap-2 text-xs rounded-full ring-[1.5px] ring-gray-300 px-2">
            <Search className="h-3.5 w-3.5 text-gray-400" />
            <input 
                type="text" 
                placeholder={placeholder}
                className="w-full p-2 bg-transparent outline-none"
                value={value}
                onChange={(e) => setValue(e.target.value)}
            />
        </div>
    );
}

export default function TableSearch({ placeholder = "Search..." }: TableSearchProps) {
    return (
        <Suspense
            fallback={
                <div className="w-full md:w-auto flex items-center gap-2 text-xs rounded-full ring-[1.5px] ring-gray-300 px-2">
                    <Search className="h-3.5 w-3.5 text-gray-400" />
                    <input
                        type="text"
                        placeholder={placeholder}
                        className="w-full p-2 bg-transparent outline-none"
                        readOnly
                    />
                </div>
            }
        >
            <TableSearchInput placeholder={placeholder} />
        </Suspense>
    );
}
