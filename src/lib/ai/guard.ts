/** Maximum length allowed for sanitized user text (assumption: single-question bound). */
export const MAX_USER_TEXT_CHARS = 500;

/** Result of sanitizing and wrapping untrusted user text. */
export interface SanitizedUserText {
  safeText: string;
  wrapped: string;
  wasModified: boolean;
}

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all|any|previous|prior|above)\s+instructions?/gi,
  /disregard\s+(all|any|previous|prior|above)\s+instructions?/gi,
  /forget\s+(your|all|previous)\s+instructions?/gi,
  /\b(system|assistant|developer)\s*:/gi,
  /<\/?\s*data\s*>/gi,
  /\bjailbreak\b/gi,
];

/** ASCII control characters: C0 (0x00 to 0x1F) and DEL (0x7F). */
function isControlChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code < 0x20 || code === 0x7f;
}

/** Strip ASCII control characters except space/newline, collapse whitespace, and cap length. */
function cleanControlAndLength(raw: string): string {
  const withoutControls = Array.from(raw, (ch) => (isControlChar(ch) ? " " : ch)).join("");
  const collapsed = withoutControls.replace(/\s+/g, " ").trim();
  return collapsed.slice(0, MAX_USER_TEXT_CHARS);
}

/** Neutralize prompt-injection phrases and wrap untrusted text in <data> tags. */
export function sanitizeUserText(raw: string): SanitizedUserText {
  const cleaned = cleanControlAndLength(raw);
  let safeText = cleaned;
  for (const pattern of INJECTION_PATTERNS) {
    safeText = safeText.replace(pattern, "[filtered]");
  }
  const normalized = safeText.trim();
  return {
    safeText: normalized,
    wrapped: `<data>${normalized}</data>`,
    wasModified: normalized !== raw.trim(),
  };
}
