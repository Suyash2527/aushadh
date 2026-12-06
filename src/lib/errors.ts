/** Canonical error codes emitted by domain modules. */
export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_DATE"
  | "ILLEGAL_TRANSITION"
  | "REASON_REQUIRED"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR";

/** Domain error with a machine-readable code and optional context. */
export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly details?: Record<string, unknown>;

  /** Construct an AppError with a code, message, and optional details. */
  public constructor(code: AppErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}
