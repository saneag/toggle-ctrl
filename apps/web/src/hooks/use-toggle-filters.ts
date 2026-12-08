import { useEffect, useState } from "react";

import { useSearchParams } from "react-router-dom";

import type { FeatureToggleFilters, FeatureToggleStateFilter } from "../types.js";

const searchDelayMs = 300;

export function useToggleFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const urlState = searchParams.get("state");
  const state: FeatureToggleStateFilter | null =
    urlState === "on" || urlState === "off" ? urlState : null;
  const targeted = searchParams.get("targeted") === "true";
  const [searchInput, setSearchInput] = useState(urlSearch);

  function updateParams(changes: Record<string, string | null>) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    const value = searchInput.trim();
    if (value === urlSearch) return;
    const timeout = window.setTimeout(() => updateParams({ search: value }), searchDelayMs);
    return () => window.clearTimeout(timeout);
    // updateParams only wraps setSearchParams, so it is safe to leave out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, urlSearch]);

  const filters: FeatureToggleFilters = { search: urlSearch, state, targeted };

  return {
    filters,
    searchInput,
    hasFilters: Boolean(urlSearch || state || targeted),
    setSearchInput,
    setState: (value: FeatureToggleStateFilter | null) => updateParams({ state: value }),
    setTargeted: (value: boolean) => updateParams({ targeted: value ? "true" : null }),
    clear: () => {
      setSearchInput("");
      updateParams({ search: null, state: null, targeted: null });
    },
  };
}
