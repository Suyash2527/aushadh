import { NextResponse } from "next/server";
import { parseInventoryCsv } from "@/lib/data/csv";
import { AppError } from "@/lib/errors";
import {
  MAX_CSV_BODY_BYTES,
  enforceRateLimit,
  errorResponse,
  readBoundedText,
} from "@/lib/http/request";

/** Parse an uploaded inventory CSV (text/csv, max 256 KB) into StockRecord batches. */
export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request);
  if (limited !== null) return limited;
  try {
    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
    if (!contentType.includes("text/csv") && !contentType.includes("text/plain")) {
      throw new AppError("VALIDATION_ERROR", "Content-Type must be text/csv");
    }
    const csvText = await readBoundedText(request, MAX_CSV_BODY_BYTES);
    return NextResponse.json(parseInventoryCsv(csvText));
  } catch (error) {
    return errorResponse(error);
  }
}
