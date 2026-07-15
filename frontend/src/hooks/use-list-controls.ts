import { useMemo, useState } from "react";
import { useDebounce } from "./use-debounce";
import type { MockListParams } from "@/lib/api/mock-store";

interface UseListControlsOptions {
  pageSize?: number;
  /** Extra filters merged into the query (e.g. status, category). */
  extra?: Record<string, string | number | boolean | undefined>;
}

/**
 * Standard state for a paginated, searchable list page: debounced search, page
 * number, and the assembled filter object. Changing the search or extra filters
 * resets to page 1. Reused by every list screen so behaviour is uniform.
 */
export function useListControls(options: UseListControlsOptions = {}) {
  const { pageSize = 10, extra } = options;
  const [search, setSearchValue] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search);

  const setSearch = (value: string) => {
    setSearchValue(value);
    setPage(1);
  };

  const extraKey = JSON.stringify(extra ?? {});
  const filters = useMemo<MockListParams>(
    () => ({
      page,
      pageSize,
      search: debouncedSearch || undefined,
      ...(extra ?? {}),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, pageSize, debouncedSearch, extraKey]
  );

  return { search, setSearch, page, setPage, filters };
}
