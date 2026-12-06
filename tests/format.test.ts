import { describe, expect, it } from "vitest";
import { formatDate, formatDays, formatInr } from "../src/lib/format";

describe("format", () => {
  it("formats INR amounts with en-IN grouping", () => {
    expect(formatInr(123456)).toBe("₹1,23,456");
    expect(formatInr(1234.5)).toBe("₹1,234.5");
    expect(formatInr(Number.NaN)).toBe("₹0");
  });

  it("formats ISO dates and day durations cleanly", () => {
    expect(formatDate("2026-12-06")).toContain("2026");
    expect(formatDate("2026-12-06")).toContain("06");
    expect(formatDays(1)).toBe("1 day");
    expect(formatDays(4.24)).toBe("4.2 days");
    expect(formatDays(Infinity)).toBe("No usage");
  });
});
