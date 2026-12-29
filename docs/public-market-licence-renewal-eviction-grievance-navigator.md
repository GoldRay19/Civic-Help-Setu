# Public Market Licence Renewal and Eviction Grievance Navigator (#7333)

## Scope & Safeguards

This feature adds a standalone, self-contained learning and navigation workflow at:

- Route: `/learn/public-market-licence-renewal-eviction-grievance-navigator`
- Feature folder: `src/features/publicMarketLicenceEvictionNavigator/`
- Route entry: `src/learn/routes/public-market-licence-renewal-eviction-grievance-navigator.js`

No shared core files (`App.jsx`, global routers, or unrelated features) are modified. `src/learn/LearnRoutes.jsx` auto-discovers the new route file.

Civic Help Setu is an **independent informational platform**. This navigator:
- Does **not** imply government affiliation.
- Does **not** guarantee licence renewal, fee waiver, or eviction stay outcomes.
- Does **not** connect to any live municipal, court, or payment API (`isLiveStatus: false`).
- Does **not** invent rupee fee amounts, penalty rates, or unverified ward deadlines.
- Does **not** upload files or collect sensitive personal data. All optional local saves require explicit consent and automatically redact sensitive identifiers.

## Architecture

| File | Responsibility |
| --- | --- |
| `catalog.js` | Official-source-linked catalog of jurisdictions, market types, issue types, notice types, checklist items, escalation steps, glossary terms, and correction issue types. |
| `privacy.js` | Reuses shared `dataMinimization.js` and `safeContent.js`; adds redaction for stall/licence/allotment/notice/receipt references, names, OTP/PIN, bank/UPI/IFSC/CNR, and strips disallowed upload keys. |
| `schema.js` | Strict validators for ISO dates, HTTPS `.gov.in` / `.nic.in` URLs, source records, notice dates, fee inputs, and local correction notes. |
| `storage.js` | Consent-gated `localStorage` persistence with automatic pre-save redaction and in-memory fallback. |
| `engine.js` | Pure deterministic logic for jurisdiction routing, freshness ageing, document checklists, notice timeline checks, user-input fee comparisons, escalation ladders, source filtering, privacy validation, and redacted `.txt` / `.json` export. |
| `translations.js` | Plain-language English (`en`) and Hindi (`hi`) copy. |
| `workspace.css` | Mobile-first responsive styles scoped under `.pmn-*` with WCAG-friendly focus outlines and 44px minimum touch targets. |
| `NavigatorPanels.jsx` | Accessible panels for Provenance, Evidence Checklist, Notice Timeline, Fee & Allotment, Escalation Ladder, Official Source Register, Local Correction Report, and Plain Glossary. |
| `PublicMarketLicenceEvictionNavigator.jsx` | Main workspace with keyboard-navigable tabs, explicit `loading` / `empty` / `error` / `ready` states, validation, consent-gated local save, and redacted export. |

## Assumptions & Data Boundaries

1. **No live API integration:** Renewal statuses, ledger postings, and eviction order updates cannot be checked live inside this tool.
2. **No hardcoded municipal fees:** Stall licence fees, tehbazari/ground rent, mutation charges, and penalty rates vary by city, zone, market category, and annual circular. The fee tool strictly compares user-entered amounts without substituting estimated defaults.
3. **Market-specific statutory separation:** Covered municipal retail stalls, APMC regulated mandis, Street Vendors Act 2014 vending zones, Central Public Premises Act 1971 properties, and redevelopment markets follow different authorities and appeal channels.
4. **Honest freshness states:** Every source carries `freshnessState` (`verified`, `outdated`, `conflicting`, `incomplete`, or `unavailable`) and `lastVerifiedAt` (ISO `YYYY-MM-DD`). Sources older than `180` days automatically transition to `outdated` in `evaluateSourceFreshness()`.
5. **Fallback safety:** Invalid jurisdiction, market type, issue type, or notice type IDs fall back safely to baseline values and emit an explicit warning in `fallbackFlags`.

## Official Source Verification & Update Process

1. Review `OFFICIAL_SOURCES` in `catalog.js` periodically (recommended at least every 90–180 days).
2. Confirm each `sourceUrl`:
   - Uses `https://`
   - Ends in `.gov.in` or `.nic.in`
   - Resolves to the intended official authority portal or statutory repository
3. Update `lastVerifiedAt` (ISO `YYYY-MM-DD`) and set `freshnessState` accurately:
   - `verified`: Confirmed active and aligned with cited baseline.
   - `outdated`: Last verified more than 180 days ago or known superseded circular.
   - `conflicting`: Competing circulars or dual-authority overlap exists.
   - `incomplete`: Portal exists, but zone-level fees/deadlines are not centrally indexed.
   - `unavailable`: Local ULB bylaws are not indexed in this guide.
4. Run `privacyAndSchema.test.js` to enforce URL, ISO date, and required-field invariants automatically.
5. Contributors or citizens can prepare a sanitized discrepancy note via the in-page **Flag Outdated Rule** tab and submit it manually as a repository issue (never include personal data).

## Verification

Targeted verification covers:
- Unit tests (`engine.test.js`): jurisdiction & market branching, fallback handling, freshness ageing, notice timeline edge cases, fee comparison edge cases (zero baseline, missing circular, invalid input), source filtering, and redacted exports.
- Schema & privacy tests (`privacyAndSchema.test.js`): catalog source integrity, official HTTPS domain checks, ISO date checks, PII & stall/notice reference redaction, disallowed upload stripping, correction report validation, and consent-gated storage fallback.
- Component UI tests (`PublicMarketLicenceEvictionNavigator.test.jsx`): keyboard tab navigation, jurisdiction/market switching, checklist toggling, notice/fee validation errors, loading/empty/error states, consent-gated save/clear, and correction validation.
- SSR safety test (`PublicMarketLicenceEvictionNavigator.ssr.test.jsx`): clean server render without browser APIs, single `<h1>`, disclaimer, provenance, and async states.
- Lint (`eslint`), security lint (`npm run lint:security`), and production build (`npm run build`).
