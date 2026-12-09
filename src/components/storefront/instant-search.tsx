"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Link, useRouter } from "@/i18n/navigation";
import { formatMoney } from "@/lib/utils";
import type { ProductCardDTO } from "@/components/storefront/product-card";

export function InstantSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const locale = useLocale();
  const t = useTranslations("catalog");
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [debounced, setDebounced] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { data, isFetching } = useQuery<{ items: ProductCardDTO[] }>({
    queryKey: ["products", "instant-search", locale, debounced],
    enabled: debounced.length >= 2,
    queryFn: async () => {
      const res = await fetch(
        `/api/products/search?q=${encodeURIComponent(debounced)}&locale=${encodeURIComponent(locale)}`,
      );
      if (!res.ok) return { items: [] };
      return res.json();
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOpen(false);
    router.push(`/products?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={t("searchPlaceholder")}
          className="pl-9 pr-9"
          aria-label={t("searchLabel")}
        />
        {isFetching && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </form>

      {open && debounced.length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          {data?.items && data.items.length > 0 ? (
            <ul className="divide-y divide-border">
              {data.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-secondary"
                  >
                    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-md bg-secondary">
                      {item.primaryImage && (
                        <Image
                          src={item.primaryImage}
                          alt={item.name}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.category.name}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold">
                      {formatMoney(item.basePrice, item.currency)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 text-center text-sm text-muted-foreground">
              {isFetching ? t("searching") : t("noSearchResults")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
