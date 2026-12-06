import { NextResponse } from "next/server";
import type { z } from "zod";
import { AppError } from "../errors";
import { checkRateLimit, extractClientIp } from "./rate-limit";

/** Maximum JSON request body size in bytes (1 MB: fits the largest simulated network, about 0.5 MB). */
const MAX_JSON_BODY_BYTES = 1024 * 1024;
/** Maximum CSV import request body size in bytes (256 KB, assumption: batch inventory upload). */
export const MAX_CSV_BODY_BYTES = 256 * 1024;

const STATUS_BY_CODE: Record<AppError["code"], number> = {
  VALIDATION_ERROR: 400,
  INVALID_DATE: 400,
  REASON_REQUIRED: 400,
  ILLEGAL_TRANSITION: 409,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

/** Build a safe JSON error response from an AppError or unknown error without leaking internals. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: STATUS_BY_CODE[error.code] },
    );
  }
  // Unexpected failures are logged server-side (Cloud Run captures stderr); the client gets no detail.
  console.error("Unhandled API error", error);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
    { status: 500 },
  );
}

/** Enforce sliding-window per-IP rate limiting (30/min) and return 429 response if exceeded. */
export function enforceRateLimit(request: Request): NextResponse | null {
  const limit = checkRateLimit(extractClientIp(request));
  if (limit.allowed) return null;
  return NextResponse.json(
    { error: { code: "RATE_LIMITED", message: "Too many requests; retry later" } },
    { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
  );
}

/** Read raw request text enforcing a strict UTF-8 byte ceiling (throws AppError 413 if exceeded). */
export async function readBoundedText(request: Request, maxBytes: number): Promise<string> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new AppError("PAYLOAD_TOO_LARGE", `Request body exceeds ${maxBytes} bytes`);
  }
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new AppError("PAYLOAD_TOO_LARGE", `Request body exceeds ${maxBytes} bytes`);
  }
  return text;
}

/** Parse and validate a bounded JSON request body with a Zod schema. */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  maxBytes = MAX_JSON_BODY_BYTES,
): Promise<T> {
  const rawText = await readBoundedText(request, maxBytes);
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new AppError("VALIDATION_ERROR", "Malformed JSON request body");
  }
  const validated = schema.safeParse(parsed);
  if (!validated.success)
    throw new AppError("VALIDATION_ERROR", "Request payload failed validation");
  return validated.data;
}
