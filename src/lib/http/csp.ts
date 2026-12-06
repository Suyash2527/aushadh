/** Options for building the page Content-Security-Policy. */
export interface CspOptions {
  nonce: string;
  isDevelopment: boolean;
}

/**
 * Builds a strict per-request CSP. Scripts run only with this request's nonce, so injected
 * markup cannot execute. Inline style attributes stay allowed because components pass
 * computed CSS custom properties (bar widths, stagger delays) through `style`.
 */
export function buildContentSecurityPolicy({ nonce, isDevelopment }: CspOptions): string {
  // React needs eval only in development, for readable server error stacks.
  const devEval = isDevelopment ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devEval}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

/** Creates an unpredictable nonce, unique to one request. */
export function createNonce(): string {
  return btoa(crypto.randomUUID());
}
