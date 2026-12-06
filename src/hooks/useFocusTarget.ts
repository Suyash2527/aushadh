"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TabId } from "./useHashTab";

/**
 * Open a tab and move focus to one item in it. The item sits in a hidden panel until the tab
 * change renders, so focus waits until the element is visible, then clears the pending target.
 */
export function useFocusTarget(
  active: TabId,
  select: (tab: TabId) => void,
): (tab: TabId, elementId: string) => void {
  const pending = useRef<string | null>(null);
  // Bumped on every request so the effect runs even when the tab is already open.
  const [requests, setRequests] = useState(0);

  useEffect(() => {
    const targetId = pending.current;
    if (targetId === null) return;
    const element = document.getElementById(targetId);
    if (element === null || element.closest("[hidden]") !== null) return;
    element.focus();
    element.scrollIntoView?.({ block: "center" });
    pending.current = null;
  }, [requests, active]);

  return useCallback(
    (tab: TabId, elementId: string) => {
      pending.current = elementId;
      select(tab);
      setRequests((n) => n + 1);
    },
    [select],
  );
}
