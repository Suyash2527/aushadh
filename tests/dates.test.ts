import { describe, expect, it } from "vitest";
import { addIsoDays, diffIsoDays, isValidIsoDate, parseIsoDateMs } from "../src/lib/dates";
import { AppError } from "../src/lib/errors";

describe("dates", () => {
  it("validates real calendar ISO dates and rejects invalid ones", () => {
    expect(isValidIsoDate("2026-12-01")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("01-12-2026")).toBe(false);
  });

  it("computes UTC epoch ms and differences accurately", () => {
    expect(parseIsoDateMs("2026-12-01")).toBe(Date.UTC(2026, 11, 1));
    expect(diffIsoDays("2026-12-01", "2026-12-16")).toBe(15);
    expect(diffIsoDays("2026-12-10", "2026-12-05")).toBe(-5);
    expect(addIsoDays("2026-12-01", 31)).toBe("2027-01-01");
  });

  it("throws AppError on invalid ISO date input", () => {
    expect(() => parseIsoDateMs("2026-02-30")).toThrow(AppError);
  });
});
