# Problem alignment

The challenge asks for an AI-powered medicine supply intelligence platform for public health facilities. This table maps each requirement to what Aushadh does and where to see it.

| Requirement in the brief | How Aushadh meets it | Code | Test | In the app |
| --- | --- | --- | --- | --- |
| **Predict stockouts** before they happen | Daily usage → moving average + trend → days of stock left and the probability of running out before resupply arrives; each line tiered critical, warning or OK by lead time | `src/lib/forecast/` | `forecast/*.test.ts` | Overview → Stock by facility |
| **Expiry intelligence** | Day-by-day first-expiry-first-out simulation finds the units that will expire before use; each batch gets an action: transfer, use first, or return to supplier | `src/lib/expiry/` | `expiry/*.test.ts` | Expiry tab |
| **Smart redistribution** between facilities | Facilities short of a medicine are matched with facilities that hold surplus or soon-expiring stock; donors keep a safety floor; the cheapest valid route is chosen; several donors can fill one need | `src/lib/redistribution/match.ts` | `redistribution/match.test.ts`, `network-invariants.test.ts` | Transfers tab, Overview → Network map |
| …respecting **expiry constraints** | A batch is moved only if it arrives at least 24 hours before it expires; batches that would expire unused are sent first | `src/lib/redistribution/constraints.ts` | `constraints.test.ts` | Transfer card shows batch and transit time |
| …respecting **transport constraints** | Only existing routes are used; cold-chain medicines only on cold-chain routes; route capacity respected; transit cost and time come from the route | `src/lib/redistribution/constraints.ts` | `constraints.test.ts`, `scenario.test.ts` | Network map marks cold-chain routes |
| **Procurement planning** | Safety stock by VEN class, reorder point, order-up-to level, order-by date, pack rounding; approved transfers count as stock on the way; budget allocated vital first with any shortfall shown | `src/lib/procurement/` | `procurement/*.test.ts`, `analysis/network.test.ts` | Orders tab |
| **AI decision intelligence** | Gemini writes a situation brief (causes, affected lines, actions), answers questions about the network, and explains what-if scenarios (demand change, route closed, lead time change); all numbers are checked against the analysis | `src/lib/ai/`, `src/lib/analysis/scenario-change.ts` | `ai/*.test.ts` | Ask tab |
| **Transfer proposals for authorised personnel** | Every transfer starts as proposed; a person approves (or rejects with a reason), then marks it dispatched; every decision is logged; an approved transfer prints as a signed transfer order | `src/lib/workflow/approvals.ts`, `src/components/transfers/` | `workflow/approvals.test.ts`, `components/transfers.test.tsx` | Transfers tab → Approve / Reject / Audit log / Print |

## The brief's example

The default data is the example in the brief. Facilities A, B, C are District Hospital A, CHC B and PHC C. Medicines X, Y, Z are Amoxicillin 500mg, Insulin Glargine and ORS Sachet. Starting stock is as given: A has X 5, Y 80, Z 20; B has X 100, Y 10, Z 15; C has X 20, Y 15, Z 120.

| Statement in the brief | Result |
| --- | --- |
| Facility A will run out of Medicine X in about 4 days | 4.2 days left, critical, 100% stockout risk |
| Part of Facility B's Medicine X will expire | 28 strips of batch B-X-1 will expire unused |
| Propose a transfer | CHC B → District Hospital A, 12 strips of batch B-X-1, 4 h, ₹400; A goes from 4.2 to 14.2 days, and those 12 strips no longer expire |
| Respect constraints | Insulin Glargine is never proposed for the PHC C route without cold chain |

`tests/data/scenario.test.ts` and `tests/redistribution/network-invariants.test.ts` check these results on every run, and `tests/components/dashboard.test.tsx` checks them through the interface: approving the B → A transfer raises A's days left on screen.

## Beyond the example

- **Simulated district networks** (up to 30 facilities × 60 medicines, seeded so results repeat) show that the method holds beyond three facilities; 40 random networks are checked for constraint violations in the tests.
- **CSV import** loads real stock: rows are validated, errors are reported by row number, and valid rows are merged.
- **"Act now"** lists the three most urgent steps at the top of the overview, each opening the right tab at the right item.

## What it does not do

Aushadh plans supply. It does not give clinical or prescribing advice, and the AI cannot move stock: only a person can approve a transfer.
