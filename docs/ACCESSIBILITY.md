# Accessibility

The target is WCAG 2.2 AA. A district pharmacist may work on an old phone, in bright light, with a keyboard or with a screen reader, so nothing important depends on colour, a mouse or animation.

## Checked automatically

`vitest-axe` runs inside the component tests and fails the build on any violation. It covers the full dashboard, every tab, the transfer cards (proposed, approved and rejected) and the CSV import (`tests/components`).

## Structure

- `lang="en"` on the document, one `h1`, and headings in order within each tab.
- Landmarks: a skip link to `#main`, then `header`, `main`, and labelled regions.
- Every table has a caption and header cells; the network diagram is an SVG with `role="img"` and a text alternative, and the same transfers are listed in a table beneath it.
- The daily-usage sparkline has a visually hidden list of the values it draws.

## Keyboard

- Tabs follow the WAI-ARIA tabs pattern: arrow keys, Home and End move between tabs; the selected tab is the one tab stop; `aria-selected` and `aria-controls` link each tab to its panel.
- The tab is kept in the URL hash, so the browser Back button and shared links open the same tab.
- "Act now" buttons open the right tab and move focus to the item they refer to.
- The detail drawer opened from a stock cell is a modal dialog: focus moves into it, Tab stays inside it, Escape closes it and focus returns to the cell that opened it.
- All controls show a visible `:focus-visible` ring.

## Screen readers

- Loading states set `aria-busy`; results and errors are announced through `aria-live` regions and `role="alert"`.
- Form errors set `aria-invalid` and are tied to their field with `aria-describedby` (for example, a negative budget or a rejection without a reason).
- Each stock cell has an `aria-label` that reads the facility, medicine, days left, risk level and stockout probability as one sentence.
- Decorative icons are `aria-hidden`.

## Visual

- Risk is never shown by colour alone: every cell also says "Critical", "Warning" or "OK" in text.
- Every text colour token meets 4.5:1 against the backgrounds it is used on, in both the light and the dark theme (the dark theme follows `prefers-color-scheme`). The lowest pair is 5.1:1 (warning text on white); body text is 15.6:1 in light and 14.8:1 in dark. jsdom cannot measure rendered colour, so axe's contrast rule is off in tests and the pairs are checked against `src/app/tokens.css` instead.
- Buttons and tabs have a minimum 44 px touch target (`--target`).
- Layout reflows to 375 px wide without horizontal scrolling; wide tables scroll inside their own container.
- `prefers-reduced-motion: reduce` turns off smooth scrolling and transitions.
- Text sizes use `rem`, so browser zoom and font-size settings apply.
