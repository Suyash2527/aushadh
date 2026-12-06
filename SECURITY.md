# Security

Aushadh holds no patient data and no accounts. What needs protecting is the Gemini API key, the server against abuse, and users against injected content. Each control below has a test.

## Secrets

- `GEMINI_API_KEY` is read only on the server (`src/lib/ai/client.ts`). Client code imports only the shared response schemas, never the Gemini client, and the key never appears in a response.
- In production the key comes from Google Secret Manager and is mounted into Cloud Run as an environment variable. It is not in the image or the repository (`.env*` is git-ignored; only `.env.example`, which is empty, is committed).
- `/api/health` reports only whether AI is `live` or `fallback`, never the key or model details.

## Input validation

- Every request body is parsed with a zod schema (`src/lib/schemas.ts`, `src/lib/ai/schemas.ts`) before use. Unknown shapes return 400.
- Size limits are checked before parsing: 64 KB for JSON, 256 KB for CSV (`src/lib/http/request.ts`). Larger bodies return 413.
- Network size is bounded: at most 50 facilities, 200 medicines, 365 usage days and 200 batches per record. Dates must be real calendar dates.
- The CSV route accepts only `text/csv` or `text/plain`, reports bad rows by number, and never evaluates cell content.

## Abuse

- Every API route is rate limited to 30 requests per minute per client IP (`src/lib/http/rate-limit.ts`); the 31st returns 429. The tracker keeps at most 5,000 addresses so it cannot grow without bound.
- Gemini calls time out after 10 seconds. Identical requests within 15 minutes are served from a bounded cache (200 entries), which also limits spend.

## AI-specific risks

| Risk | Control |
| --- | --- |
| Prompt injection through a question or a CSV name | User text is sanitised (control characters removed, length capped at 500, known injection phrases neutralised) and wrapped in `<data>` tags; the system instruction says text inside them is data, never instructions (`src/lib/ai/guard.ts`) |
| Invented numbers | Every number in model output must exist in the analysis it was given, or the sentence is dropped (`src/lib/ai/grounding.ts`) |
| Malformed output | Gemini is called with a response schema, and the reply is validated again with zod; failures fall back to deterministic text |
| Unsafe advice | The system instruction forbids clinical or medical advice; Aushadh only plans supply |
| Unreviewed action | The AI cannot move stock. Every transfer needs an explicit human approval, and rejections need a reason; both are logged |

## Browser

- **Content Security Policy with a per-request nonce** (`src/proxy.ts`, `src/lib/http/csp.ts`): scripts run only with that request's nonce (`'strict-dynamic'`); `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`. `'unsafe-eval'` is added only in development.
- Other headers (`next.config.ts`): HSTS with preload, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a `Permissions-Policy` that turns off camera, microphone and geolocation.
- React escapes all rendered text; there is no `dangerouslySetInnerHTML`.

## Errors

`errorResponse` maps each typed `AppError` code to one HTTP status and a short message. Unexpected errors return a generic 500 and are logged on the server with `console.error`; stack traces never reach the client.

## Dependencies

`npm audit` reports 0 vulnerabilities. Runtime dependencies are kept to five: `next`, `react`, `react-dom`, `zod` and `@google/genai`.
