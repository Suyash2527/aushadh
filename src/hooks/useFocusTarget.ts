"use client";

import { useCallback, useEffect, useState } from "react";
import type { TabId } from "./useHashTab";

/**
 * Open a tab and move focus to one item in it. The item sits in a hidden panel until the tab
 * change renders, so focus waits until the element is visible, then clears the request.
 */
export function useFocusTarget(
  active: TabId,
  select: (tab: TabId) => void,
): (tab: TabId, elementId: string) => void {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (target === null) return;
    const element = document.getElementById(target);
    if (element === null || element.closest("[hidden]") !== null) return;
    element.focus();
    element.scrollIntoView?.({ block: "center" });
    setTarget(null);
  }, [target, active]);

  return useCallback(
    (tab: TabId, elementId: string) => {
      select(tab);
      setTarget(elementId);
    },
    [select],
  );
}
