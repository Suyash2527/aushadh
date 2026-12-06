# Code quality

## Structure

The code is split by responsibility so that the decisions that matter most (forecast, expiry, transfers, orders) can be read and tested without the web framework.

| Layer | Folder | Rule |
| --- | --- | --- |
| Domain logic | `src/lib/forecast`, `expiry`, `redistribution`, `procurement`, `workflow`, `analysis` | Pure functions. No React, no Next.js, no network, no clock (the "as of" date is passed in). |
| Data in | `src/lib/data` | Brief example, seeded simulator, CSV parser. Everything is validated with zod schemas in `src/lib/schemas.ts`. |
| AI | `src/lib/ai` | Prompt building, Gemini client, grounding, injection guard, deterministic fallback. Never computes a number itself. |
| HTTP | `src/lib/http`, `src/app/api` | Body size limits, rate limiting, caching, CSP. Each route is a thin wrapper: rate limit → parse → call `lib` → respond. |
| UI | `src/components`, `src/hooks` | One folder per tab. Hooks hold client state; components render it. Labels and number formatting live in one place each. |

`analyzeNetwork` (`src/lib/analysis/network.ts`) is the single entry point that runs forecast → expiry → redistribution → procurement in order. Every API route and the UI use its result, so the numbers on screen, in the brief and in the order list always agree.

## Rules enforced by tooling

These run on every `npm run verify` and fail the build when broken.

**TypeScript** (`tsconfig.json`): `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.

**ESLint** (`eslint.config.mjs`): ESLint's recommended rules, `typescript-eslint` recommended, and `eslint-plugin-react-hooks` (Rules of Hooks, dependency arrays, and the React Compiler checks: no ref access during render, no synchronous `setState` inside effects). On top of those, all as errors:

| Rule | Limit |
| --- | --- |
| `complexity` | 10 per function |
| `max-lines-per-function` | 50 (test files exempt: a `describe` block groups many small cases) |
| `max-lines` | 150 per file |
| `max-depth` | 3 |
| `max-params` | 4 (more inputs are passed as one typed object) |
| `no-explicit-any`, `no-non-null-assertion` | banned |
| `eqeqeq` | always |
| `no-console` | only `console.error` |

**Prettier** (`.prettierrc.json`): one format across `src` and `tests`, 100-character lines.

**CI** (`.github/workflows/ci.yml`): every push runs `npm audit`, typecheck, lint, format check, tests with coverage thresholds, and a production build.

## Conventions

- **Named constants with a source.** Every tuning number lives in `src/lib/constants.ts` with a comment saying whether it is a standard (z-scores from Silver, Pyke & Thomas; erf approximation from Abramowitz & Stegun 7.1.26) or a stated assumption.
- **Errors are typed.** `AppError` carries a code (`VALIDATION_ERROR`, `PAYLOAD_TOO_LARGE`, `RATE_LIMITED`, ...) that maps to one HTTP status in `errorResponse`.
- **Units are whole.** Stock is counted in strips, vials or sachets. `src/lib/units.ts` rounds usable stock down and expiring stock up, and absorbs floating-point noise from the day-by-day simulation.
- **Doc comments on every export** say what the function does and, where it matters, why.
- **Naming.** Components are PascalCase files; utilities and hooks are kebab-case or `useX`. Test files mirror the source tree.

## Measured state

| Check | Result |
| --- | --- |
| TypeScript, ESLint (including React hooks rules), Prettier | 0 errors, 0 warnings |
| Tests | 114 passing in 33 files |
| Coverage (lib, hooks, components) | 97.4% statements, 85.5% branches, 97.9% functions, 98.5% lines |
| Unused exports or files (knip) | none |
| Duplicated code (jscpd, ≥ 6 lines) | 0.18%, one shared CSS block |
| `TODO`, `any`, `@ts-ignore`, `eslint-disable` in source | none |
| `npm audit` | 0 vulnerabilities |
