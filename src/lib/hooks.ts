"use client";

import { useEffect, useState } from "react";
import { useStore } from "./store";

/** Search box state that can be pre-filled from ?q= (used by the global search). */
export function useSearchQuery() {
  const { ready } = useStore();
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!ready) return;
    const read = () => {
      const v = new URLSearchParams(window.location.search).get("q");
      if (v) setQ(v);
    };
    read();
    window.addEventListener("sf-query", read);
    return () => window.removeEventListener("sf-query", read);
  }, [ready]);
  return [q, setQ] as const;
}

/**
 * Runs `fn` once, after saved data has loaded, if the URL has ?new=1
 * (used by quick actions such as "New Order" or "Dispatch trip").
 */
export function useOpenOnNewParam(fn: () => void) {
  const { ready, user } = useStore();
  const allowed = ready && !!user;
  useEffect(() => {
    if (allowed && new URLSearchParams(window.location.search).get("new")) fn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);
}
