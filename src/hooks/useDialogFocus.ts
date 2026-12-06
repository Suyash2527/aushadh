"use client";

import { type RefObject, useEffect, useRef } from "react";

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keep Tab inside the dialog by wrapping from the last focusable element to the first. */
function trapTab(event: KeyboardEvent, root: HTMLElement): void {
  const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = items[0];
  const last = items[items.length - 1];
  if (first === undefined || last === undefined) return;
  const active = document.activeElement;
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Modal focus handling: focus inside on open, Escape closes, Tab is trapped, focus returns on close. */
export function useDialogFocus(
  rootRef: RefObject<HTMLElement | null>,
  onClose: () => void,
): RefObject<HTMLButtonElement | null> {
  const initialRef = useRef<HTMLButtonElement | null>(null);
  // The key handler is registered once; it reads the latest onClose through this ref.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    initialRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
      else if (event.key === "Tab" && rootRef.current !== null) trapTab(event, rootRef.current);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [rootRef]);

  return initialRef;
}
