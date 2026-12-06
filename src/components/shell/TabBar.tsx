"use client";

import { type KeyboardEvent, useRef } from "react";
import { TAB_IDS, type TabId } from "@/hooks/useHashTab";
import styles from "./shell.module.css";

/** A tab's count, its visible number and the word that completes it for screen readers. */
export interface TabBadge {
  count: number;
  word: string;
}

const LABEL: Record<TabId, string> = {
  overview: "Overview",
  expiry: "Expiry",
  transfers: "Transfers",
  orders: "Orders",
  ask: "Ask",
};

/** Where each arrow key moves, as an offset or an absolute index (Home / End). */
function nextIndex(key: string, current: number): number | null {
  const last = TAB_IDS.length - 1;
  if (key === "ArrowRight") return current === last ? 0 : current + 1;
  if (key === "ArrowLeft") return current === 0 ? last : current - 1;
  if (key === "Home") return 0;
  if (key === "End") return last;
  return null;
}

/** Id of the tab button, which its panel uses as its label. */
export function tabButtonId(tab: TabId): string {
  return `tab-${tab}`;
}

/** Id of a tab's panel; it differs from the hash so changing tab never scrolls the page. */
export function tabPanelId(tab: TabId): string {
  return `panel-${tab}`;
}

/** One tab: its label and, when there is one, a count whose word only screen readers hear. */
function Tab(props: {
  tab: TabId;
  selected: boolean;
  badge: TabBadge | undefined;
  register: (el: HTMLButtonElement | null) => void;
  onSelect: (tab: TabId) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}) {
  const { tab, badge } = props;
  return (
    <button
      ref={props.register}
      type="button"
      role="tab"
      id={tabButtonId(tab)}
      aria-selected={props.selected}
      aria-controls={tabPanelId(tab)}
      tabIndex={props.selected ? 0 : -1}
      className={styles.tab}
      onClick={() => props.onSelect(tab)}
      onKeyDown={props.onKeyDown}
    >
      {LABEL[tab]}
      {/* The space keeps the accessible name "Transfers 5 proposed", not "Transfers5". */}
      {badge !== undefined && " "}
      {badge !== undefined && (
        <span className={styles.badge}>
          {badge.count}
          <span className="visually-hidden"> {badge.word}</span>
        </span>
      )}
    </button>
  );
}

/** Tab list with count badges; arrows, Home and End move and select (automatic activation). */
export function TabBar(props: {
  active: TabId;
  badges: Partial<Record<TabId, TabBadge>>;
  onSelect: (tab: TabId) => void;
}) {
  const buttons = useRef(new Map<TabId, HTMLButtonElement>());
  const onKeyDown = (event: KeyboardEvent) => {
    const index = nextIndex(event.key, TAB_IDS.indexOf(props.active));
    const tab = index === null ? undefined : TAB_IDS[index];
    if (tab === undefined) return;
    event.preventDefault();
    props.onSelect(tab);
    buttons.current.get(tab)?.focus();
  };

  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label="Ledger" className={`${styles.page} ${styles.tabList}`}>
        {TAB_IDS.map((tab) => (
          <Tab
            key={tab}
            tab={tab}
            selected={tab === props.active}
            badge={props.badges[tab]}
            register={(el) =>
              void (el === null ? buttons.current.delete(tab) : buttons.current.set(tab, el))
            }
            onSelect={props.onSelect}
            onKeyDown={onKeyDown}
          />
        ))}
      </div>
    </div>
  );
}
