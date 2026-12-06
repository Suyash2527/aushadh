import { isValidIsoDate } from "../dates";
import type { Batch, StockRecord } from "../schemas";

/** Row-level CSV parsing or validation error. */
export interface CsvRowError {
  row: number;
  message: string;
}

/** Parsed stock batches grouped by facility and medicine from inventory CSV. */
export type ParsedStockBatches = Pick<StockRecord, "facilityId" | "medicineId" | "batches">;

/** Result of parsing an inventory CSV without throwing on malformed input. */
export interface CsvParseResult {
  records: ParsedStockBatches[];
  errors: CsvRowError[];
}

const REQUIRED_COLUMNS = [
  "facility_id",
  "medicine_id",
  "batch_id",
  "qty",
  "expiry_date",
] as const;

type ColumnIndexMap = Record<(typeof REQUIRED_COLUMNS)[number], number>;

/** Split a single CSV line handling double-quoted fields. */
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      fields.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  fields.push(current.trim());
  return fields;
}

/** Read trimmed cell text or empty string when out of range. */
function readCell(cells: readonly string[], index: number): string {
  return cells[index] ?? "";
}

/** Build column index lookup from the header row. */
function parseHeader(headerLine: string): ColumnIndexMap | string {
  const columns = splitCsvLine(headerLine).map((col) => col.toLowerCase());
  const facilityIdx = columns.indexOf("facility_id");
  const medicineIdx = columns.indexOf("medicine_id");
  const batchIdx = columns.indexOf("batch_id");
  const qtyIdx = columns.indexOf("qty");
  const expiryIdx = columns.indexOf("expiry_date");
  const missing = REQUIRED_COLUMNS.find((_, idx) =>
    [facilityIdx, medicineIdx, batchIdx, qtyIdx, expiryIdx][idx] === -1,
  );
  if (missing !== undefined) {
    return `Missing required column: ${missing}`;
  }
  return {
    facility_id: facilityIdx,
    medicine_id: medicineIdx,
    batch_id: batchIdx,
    qty: qtyIdx,
    expiry_date: expiryIdx,
  };
}

/** Validate and extract one CSV data row into batch metadata. */
function parseDataRow(
  line: string,
  row: number,
  indices: ColumnIndexMap,
): { facilityId: string; medicineId: string; batch: Batch } | CsvRowError {
  const cells = splitCsvLine(line);
  const facilityId = readCell(cells, indices.facility_id);
  const medicineId = readCell(cells, indices.medicine_id);
  const batchId = readCell(cells, indices.batch_id);
  const qtyText = readCell(cells, indices.qty);
  const expiryDate = readCell(cells, indices.expiry_date);
  if (!facilityId || !medicineId || !batchId) {
    return { row, message: "facility_id, medicine_id, and batch_id are required" };
  }
  const qty = Number(qtyText);
  if (!qtyText || !Number.isFinite(qty) || qty < 0) {
    return { row, message: `Invalid non-negative qty: "${qtyText}"` };
  }
  if (!isValidIsoDate(expiryDate)) {
    return { row, message: `Invalid ISO expiry_date: "${expiryDate}"` };
  }
  return { facilityId, medicineId, batch: { batchId, qty, expiryDate } };
}

/** Parse inventory CSV text into grouped StockRecord batches without throwing. */
export function parseInventoryCsv(csvText: string): CsvParseResult {
  const lines = csvText.split(/\r?\n/);
  const firstNonEmptyIdx = lines.findIndex((line) => line.trim().length > 0);
  if (firstNonEmptyIdx === -1) {
    return { records: [], errors: [{ row: 1, message: "Empty CSV input" }] };
  }
  const headerResult = parseHeader(lines[firstNonEmptyIdx] ?? "");
  if (typeof headerResult === "string") {
    return { records: [], errors: [{ row: firstNonEmptyIdx + 1, message: headerResult }] };
  }
  const grouped = new Map<string, ParsedStockBatches>();
  const errors: CsvRowError[] = [];
  for (let idx = firstNonEmptyIdx + 1; idx < lines.length; idx += 1) {
    const line = lines[idx] ?? "";
    if (line.trim().length === 0) continue;
    const parsed = parseDataRow(line, idx + 1, headerResult);
    if ("message" in parsed) {
      errors.push(parsed);
      continue;
    }
    const key = `${parsed.facilityId}\0${parsed.medicineId}`;
    const existing = grouped.get(key) ?? {
      facilityId: parsed.facilityId,
      medicineId: parsed.medicineId,
      batches: [],
    };
    existing.batches.push(parsed.batch);
    grouped.set(key, existing);
  }
  return { records: [...grouped.values()], errors };
}
