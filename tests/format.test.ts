import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDays,
  formatDaysNumber,
  formatInr,
  formatPercent,
  formatQuantity,
  formatSigned,
  formatUnits,
} from "../src/lib/format";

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
    expect(formatDays(null)).toBe("No usage");
  });

  it("pluralises whole quantities with their dispensing unit", () => {
    expect(formatQuantity(12, "strip")).toBe("12 strips");
    expect(formatQuantity(1, "vial")).toBe("1 vial");
    expect(formatQuantity(26, "sachets")).toBe("26 sachets");
    expect(formatQuantity(12000, "strip")).toBe("12,000 strips");
  });

  it("formats unit counts, slopes, percentages and bare day figures", () => {
    expect(formatUnits(123456.78)).toBe("1,23,456.8");
    expect(formatSigned(0.0042)).toBe("+0.0042");
    expect(formatSigned(-1.25)).toBe("−1.3");
    expect(formatPercent(0.981)).toBe("98%");
    expect(formatDaysNumber(33.94)).toBe("33.9");
    expect(formatDaysNumber(null)).toBe("–");
  });
});
