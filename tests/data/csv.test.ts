import { describe, expect, it } from "vitest";
import { parseInventoryCsv } from "../../src/lib/data/csv";

describe("parseInventoryCsv", () => {
  it("groups valid CSV rows into StockRecord batches regardless of column order", () => {
    const csv = [
      "batch_id,facility_id,medicine_id,qty,expiry_date",
      'B1,FAC_A,"MED_X",15,2027-01-10',
      "B2,FAC_A,MED_X,25,2027-02-15",
      "B3,FAC_B,MED_Y,10,2027-03-01",
    ].join("\r\n");

    const result = parseInventoryCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.records).toHaveLength(2);
    expect(result.records[0]).toEqual({
      facilityId: "FAC_A",
      medicineId: "MED_X",
      batches: [
        { batchId: "B1", qty: 15, expiryDate: "2027-01-10" },
        { batchId: "B2", qty: 25, expiryDate: "2027-02-15" },
      ],
    });
  });

  it("reports row numbers on bad data without throwing", () => {
    const csv = [
      "facility_id,medicine_id,batch_id,qty,expiry_date",
      "FAC_A,MED_X,B1,10,2027-01-10",
      "FAC_A,,B2,10,2027-01-10",
      "FAC_A,MED_X,B3,-5,2027-01-10",
      "FAC_A,MED_X,B4,12,2027-02-30",
    ].join("\n");

    const result = parseInventoryCsv(csv);
    expect(result.records).toHaveLength(1);
    expect(result.errors).toHaveLength(3);
    expect(result.errors.map((e) => e.row)).toEqual([3, 4, 5]);
  });

  it("handles empty CSV and missing header columns gracefully", () => {
    expect(parseInventoryCsv("   \n  ").errors[0]?.row).toBe(1);
    const missing = parseInventoryCsv("facility_id,medicine_id,qty\nFAC_A,MED_X,5");
    expect(missing.records).toEqual([]);
    expect(missing.errors[0]).toEqual({ row: 1, message: "Missing required column: batch_id" });
  });
});
