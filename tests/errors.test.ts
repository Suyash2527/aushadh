import { describe, expect, it } from "vitest";
import { AppError } from "../src/lib/errors";

describe("AppError", () => {
  it("stores code, message, and optional details", () => {
    const err = new AppError("VALIDATION_ERROR", "Bad input", { field: "qty" });
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("AppError");
    expect(err.code).toBe("VALIDATION_ERROR");
    expect(err.message).toBe("Bad input");
    expect(err.details).toEqual({ field: "qty" });
  });

  it("omits details when not provided", () => {
    const err = new AppError("NOT_FOUND", "Missing");
    expect(err.details).toBeUndefined();
  });
});
