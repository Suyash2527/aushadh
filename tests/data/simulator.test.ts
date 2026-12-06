import { describe, expect, it } from "vitest";
import { mulberry32, simulateNetwork } from "../../src/lib/data/simulator";
import { AppError } from "../../src/lib/errors";

describe("simulator", () => {
  it("is deterministic per seed for mulberry32 and full network generation", () => {
    const rngA = mulberry32(42);
    const rngB = mulberry32(42);
    const seqA = Array.from({ length: 10 }, () => rngA());
    const seqB = Array.from({ length: 10 }, () => rngB());
    expect(seqA).toEqual(seqB);

    const net1 = simulateNetwork({ facilityCount: 4, medicineCount: 5, usageDays: 28, seed: 99 });
    const net2 = simulateNetwork({ facilityCount: 4, medicineCount: 5, usageDays: 28, seed: 99 });
    const net3 = simulateNetwork({ facilityCount: 4, medicineCount: 5, usageDays: 28, seed: 100 });
    expect(net1).toEqual(net2);
    expect(net1.stock).not.toEqual(net3.stock);
    expect(net1.facilities).toHaveLength(4);
    expect(net1.medicines).toHaveLength(5);
    expect(net1.stock).toHaveLength(20);
  });

  it("throws AppError when dimensions exceed bounds", () => {
    expect(() => simulateNetwork({ facilityCount: 0, medicineCount: 2 })).toThrow(AppError);
    expect(() => simulateNetwork({ facilityCount: 2, medicineCount: 201 })).toThrow(AppError);
    expect(() => simulateNetwork({ facilityCount: 2, medicineCount: 2, usageDays: 5 })).toThrow(
      AppError,
    );
  });
});
