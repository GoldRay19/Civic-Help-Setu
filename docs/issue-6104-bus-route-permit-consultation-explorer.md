# Public Bus Route Permit Change and Passenger Consultation Notice Explorer (`#6104`)

## Route & Discovery
- Auto-discovered via `LearnRoutes` at `/learn/bus-route-permit-consultation-explorer`
- Route definition: `src/learn/routes/bus-route-permit-consultation-explorer.js`
- Feature directory: `src/features/busRoutePermitConsultationExplorer/`
- Zero edits to shared navigation/router files (`src/App.jsx`, `Navbar`, etc.).

## Distinction From Existing Bus & Transport Features
| Existing Module | Focus | Difference from `#6104` |
|---|---|---|
| `src/features/5549-bus-route-diversion-alternate-stop/` | Temporary operational diversions & alternate stops | Does not model route permit notices, consultation windows, amendments, or authority responses. |
| `src/pages/BusRouteDiversionGuide.jsx` | Static diversion enquiry checklist | No structured record explorer, freshness flags, version diffs, or duplicate detection. |
| `src/data/international-support/issue-5157-bus-route-change-consultation-tracker.js` | Static form/checklist | No validated catalog, multi-tier jurisdiction separation, amendment history, reviewer notes, or audit trail. |
| `src/services/issue3365InterStateBusPermitService.js` | Inter-state operator complaints & Vahan lookup guidance | Service-only complaint reference; no route permit consultation explorer UI. |
| `src/features/transportDepotMaintenanceTracker/` | Depot asset maintenance contracts & work notices | Covers depot infrastructure rather than route permit proposals and passenger consultations. |

## Architecture & Module Layout
- `schemas.js` — Validated data model, 5 separated jurisdiction tiers (`national`, `state`, `district`, `municipal`, `agency`), HTTPS `.gov.in` / `.nic.in` official URL validator, freshness/health evaluator (`fresh`, `review_soon`, `stale` > 90 days, `superseded`, `conflicting`, `incomplete`, `unavailable`, `expired_window`), version diffing, and duplicate signatures.
- `privacy.js` — Sensitive data detection and redaction (Aadhaar-like IDs, PAN, email, phone, IFSC, UPI, OTP/password, bank account patterns), HTML stripping via `src/utils/safeContent.js`, and role permission checks (`resident`, `reviewer`, `editor`).
- `i18n.js` — Multilingual-ready copy (`en` English, `hi` Hindi), plain-language glossary of official transport terms, guided citizen journey steps, and required-vs-optional evidence checklist.
- `catalog.js` — Curated, PII-free reference and illustrative records covering all 5 jurisdiction tiers, a v1.0.0 → v1.1.0 amendment/corrigendum pair, conflicting notice, stale notice, incomplete record, unavailable source, expired consultation window, and authority response summary.
- `explorerEngine.js` — Filtering, KPIs, amendment history builder, duplicate detection, role-gated draft submission / reviewer note / status update workflows with immutable audit log entries, redacted plain-text preparation summary generator, and formula-safe CSV / JSON exports.
- `storage.js` — Resilient `localStorage` + in-memory fallback persistence for workspace state and citizen draft recovery (redacting sensitive values on save).
- `BusRoutePermitConsultationExplorer.jsx` & `explorer.css` — Accessible, responsive, high-contrast UI (dark + light themes) with keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live` announcements, loading/empty/offline/error/retry states, and XSS-safe print summary via React portal (no `dangerouslySetInnerHTML`, `innerHTML`, or `document.write`).

## Source & Maintenance Policy
- **Primary official entry points**:
  - Ministry of Road Transport and Highways (MoRTH): `https://morth.nic.in/`
  - Parivahan Sewa Portal: `https://parivahan.gov.in/`
  - Vahan Citizen Portal: `https://vahan.parivahan.gov.in/`
  - National Portal of India — States & UTs: `https://www.india.gov.in/official-website-states-and-union-territories`
  - India Code: `https://indiacode.nic.in/`
- **Freshness threshold**: Records older than 90 days since `lastVerifiedAt` are automatically flagged `stale` (warning starts after 60 days).
- **Non-fabrication rule**: Sample corridor records are explicitly badged `Illustrative Example (Not Live)`. Blank dates render as `Not published`. Civic Help Setu never claims live status, fees, approvals, or official decisions.
- **No external dependencies added.**

## Verification Commands
```bash
npx vitest run src/features/busRoutePermitConsultationExplorer/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/busRoutePermitConsultationExplorer/ src/learn/routes/bus-route-permit-consultation-explorer.js
npm run lint:security
npm run build
```
