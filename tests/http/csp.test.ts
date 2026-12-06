import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, createNonce } from "../../src/lib/http/csp";

describe("content security policy", () => {
  it("allows scripts only with this request's nonce in production", () => {
    const csp = buildContentSecurityPolicy({ nonce: "abc123", isDevelopment: false });
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  it("adds eval only in development", () => {
    const csp = buildContentSecurityPolicy({ nonce: "n", isDevelopment: true });
    expect(csp).toContain("'unsafe-eval'");
  });

  it("creates a different nonce for every request", () => {
    expect(createNonce()).not.toBe(createNonce());
  });
});
