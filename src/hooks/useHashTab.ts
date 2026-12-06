"use client";

import { useCallback, useSyncExternalStore } from "react";

/** The five ledger tabs, in the order they appear. */
export const TAB_IDS = ["overview", "expiry", "transfers", "orders", "ask"] as const;
export type TabId = (typeof TAB_IDS)[number];

/** A hash names a tab only if it is one of ours; anything else shows Overview. */
function tabFromHash(hash: string): TabId {
  const id = hash.replace(/^#/, "");
  return TAB_IDS.find((tab) => tab === id) ?? "overview";
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

const readHash = () => window.location.hash;
// The server has no hash; it renders Overview and the client takes over on hydration.
const serverHash = () => "";

/** Active tab kept in the URL hash, so a shared link opens the same tab and Back steps through. */
export function useHashTab(): [TabId, (tab: TabId) => void] {
  const hash = useSyncExternalStore(subscribe, readHash, serverHash);
  // Panels use "panel-…" ids, so setting the hash switches tab without jumping the scroll.
  const select = useCallback((tab: TabId) => {
    window.location.hash = tab;
  }, []);
  return [tabFromHash(hash), select];
}
