"use client";
import { useCallback, useSyncExternalStore } from "react";

export function useIsMobile(breakpoint: "md" | "lg" = "md") {
  const query = breakpoint === "lg" ? "(width < 64rem)" : "(width < 48rem)";
  const subscribe = useCallback((notify: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
