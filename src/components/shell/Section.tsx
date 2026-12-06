import type { ReactNode } from "react";
import styles from "./shell.module.css";

/** Tab section: title and a one-line description above full-width content. */
export function Section({
  name,
  title,
  lead,
  children,
}: {
  /** Used for the heading id only; the section has no id so a matching hash never scrolls. */
  name: string;
  title: string;
  lead: string;
  children: ReactNode;
}) {
  const headingId = `${name}-title`;
  return (
    <section aria-labelledby={headingId} className={styles.section}>
      <header className={styles.sectionHead}>
        <h2 id={headingId} className={styles.sectionTitle}>
          {title}
        </h2>
        <p className={styles.sectionLead}>{lead}</p>
      </header>
      {children}
    </section>
  );
}
