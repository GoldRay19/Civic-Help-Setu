# Land Records Mutation and Revenue Appeal Workflow (#7275)

## Overview
An independent, responsive, WCAG-accessible civic-information workflow at `/learn/land-records-mutation-revenue-appeal-workflow` that guides citizens through land mutation (*Dakhil-Kharij / Ferfar / MR Mutation / Patta Transfer / Namantaran / Namantran / VF-6 Nondh*) after **inheritance**, **sale/registered transfer**, **partition**, or **Will / Civil Court decree**.

Key stages:
1. **Setup & Scope** — Select state/UT (`UP`, `MH`, `KA`, `TN`, `MP`, `RJ`, `GJ`, or explicit `OTHER` fallback), mutation trigger, and dispute posture; displays immediate mutation vs. title adjudication boundary guidance.
2. **Records & Hierarchy** — State-specific terminology, allowlisted official HTTPS record-retrieval portals (with jurisdiction and `lastVerifiedDate`), authority hierarchy table, and national statutory/judicial sources.
3. **Document Dependencies** — Prerequisite-aware document checklist showing `Ready`, `Actionable`, and `Blocked` states, plus transparent fee disclosures (never inventing flat district/service fees).
4. **Objection & Timeline** — Statutory notice/objection windows, disposal targets, appeal deadlines, optional illustrative date calculator (only for verified numeric day counts; `missing`/`unavailable`/`conflicting` entries disclose transparently), and local checkpoint tracker.
5. **Hearing Prep** — Trigger- and posture-tailored hearing checklist covering factual chronology, notice audit, original vs. copy handling, and speaking-order requests.
6. **Appeals & Title Route** — Statutory appeal/revision routes by state plus Supreme Court precedents confirming that mutation serves fiscal purposes only and does not confer legal title.
7. **Local Notes & Export** — Local-only, auto-redacted notes (`localStorage` with SSR/private-mode memory fallback) and safe TXT/JSON/CSV preview/download with formula-injection neutralization.

## Non-Duplication & Zero-Conflict Layout
Companion modules reviewed before implementation:
- `/learn/land-record-mutation-audit-workspace` (`#4285`)
- `/learn/land-survey-boundary-notice-workspace` (`#5492`)
- `/learn/public-land-encroachment-record-lookup` (`#6953`)
- `src/data/international-support/issue-6853-land-record-mutation-appeal-navigator.js` (`#6853`)

This feature adds **15 standalone files** under:
- `src/learn/routes/land-records-mutation-revenue-appeal-workflow.js`
- `src/features/landRecordsMutationRevenueAppealWorkflow/`
- `docs/land-records-mutation-revenue-appeal-workflow.md`

**Zero edits** are made to `src/App.jsx` or any shared registry.

## Scope, Safeguards & Privacy
- **No government affiliation or filing**: Does not connect to live Bhulekh/RCMS/Bhoomi/AnyRoR APIs, submit applications on a citizen's behalf, adjudicate title, or guarantee outcomes.
- **No invented values**: District-varying fees and unverified limitation windows are explicitly flagged `missing`, `conflicting`, or `unavailable`.
- **Automatic redaction before save/export**: Strips HTML/script markup and redacts Aadhaar-like numbers, PAN, phones, emails, UPI handles, IFSC codes, bank account numbers, OTP/secrets, labeled personal names, parcel/deed/case reference IDs, and 4+ decimal GPS coordinates.
- **Allowlisted HTTPS sources only**: `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` strictly enforces official government/judicial domains with query/fragment stripping.
- **Freshness thresholds** (relative to `CATALOG_REFERENCE_DATE = 2026-12-29`):
  - `<= 90 days`: `verified`
  - `91–180 days`: `aging`
  - `181–365 days`: `stale`
  - `> 365 days`: `expired`
  - Future verification dates or diverging notice/category rules: `conflicting`
  - Invalid/unallowlisted URLs or missing single source: `missing`
  - Unlisted jurisdictions: `unavailable`

## Key Official Statutory & Judicial Sources Included
- **National**: Department of Land Resources (`dolr.gov.in`), DILRMP (`dilrmp.gov.in`), India Code (`indiacode.nic.in`), eCourts (`ecourts.gov.in`), Supreme Court of India (`sci.gov.in`).
- **Mutation vs. Title Precedents**: *Balwant Singh v. Daulat Singh* (1997) 7 SCC 137; *Suraj Bhan v. Financial Commissioner* (2007) 6 SCC 186; *Jitendra Singh v. State of Madhya Pradesh* (2021) SCC OnLine SC 802.
- **State Frameworks**: UP Revenue Code 2006 (Sec. 33–35, 210 & Rule 34(7)), MLRC 1966 (Sec. 149–150, 247, 250–251), KLRA 1964 (Sec. 128–129, 136), TN Patta Pass Book Act 1983 & Rules 1987 (Sec. 10, 12–13, Rule 14), MPLRC 1959 (Sec. 44, 47, 109–110), Rajasthan Land Revenue Act 1956 (Sec. 75, 78, 133, 135), Gujarat Land Revenue Code 1879 & Rules 1972 (Sec. 135C–135D, 203, 211, Rule 108).

## Assumptions & Data-Update Process
1. Open each official HTTPS source listed in `catalog.js` and confirm its hostname matches `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
2. Re-verify statutory limitation windows, rules amendments (for example Gujarat Sec. 135D category-specific notice windows), and official portal URLs.
3. Update `displayValue`, `valueDays` (set to `null` if no uniform statutory day count applies), `catalogStatus`, and `lastVerifiedDate` (`YYYY-MM-DD`).
4. Never replace a `missing`, `conflicting`, or `unavailable` field with an unverified guess.
5. Run tests, lint, security lint, and production build before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/landRecordsMutationRevenueAppealWorkflow src/learn/LearnRoutes.test.jsx
npx eslint src/features/landRecordsMutationRevenueAppealWorkflow src/learn/routes/land-records-mutation-revenue-appeal-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/landRecordsMutationRevenueAppealWorkflow src/learn/routes/land-records-mutation-revenue-appeal-workflow.js
npm run build
```
