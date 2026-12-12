"use client";

import type { ComponentType } from "react";
import { useStore } from "./store";

/**
 * Wraps a page so its content renders only after saved data (localStorage) has loaded.
 * The page segment itself is always rendered (empty until ready), which keeps
 * Next.js prerendering / instant-navigation validation happy and avoids hydration mismatches.
 */
export function withData<P extends object>(Page: ComponentType<P>) {
  function DataPage(props: P) {
    const { ready, user } = useStore();
    return ready && user ? <Page {...props} /> : null;
  }
  DataPage.displayName = `withData(${Page.displayName ?? Page.name})`;
  return DataPage;
}
