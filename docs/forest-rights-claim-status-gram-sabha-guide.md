# Forest Rights Claim Status and Gram Sabha Documentation Guide (`#7319`)

An independent, jurisdiction-aware, accessible, offline-first civic workflow helping residents understand **Individual (IFR — Form A)**, **Community (CFR — Form B)**, **Community Forest Resource (CFRR — Form C)**, and **PVTG Habitat Rights (Rule 12B)** claim stages, **Gram Sabha records**, **Rule 13 evidence preparation**, **state implementation differences**, and **rejection review & appeal mechanisms** under the Forest Rights Act, 2006.

## Scope & Safeguards

- **Independent informational platform only.** Civic Help Setu is **not** affiliated with the Ministry of Tribal Affairs (MoTA), any State Tribal Department, Forest Department, SDLC, DLC, or Gram Sabha.
- **No live claim status integration.** This tool never implies live status lookup, does not file claims, does not issue legal advice, and cannot guarantee any outcome.
- **Data minimization & safety.** No `<input type="file">` exists anywhere in the workflow. Local notes are privacy-guarded and redacted for Aadhaar, PAN, Voter ID, phone numbers, emails, bank/IFSC/UPI numbers, GPS/DMS coordinates, compartment/beat/khasra/survey numbers, claimant name cues, and sacred-grove descriptors before saving or exporting.

## Zero-Conflict File Map

- **Route**: `/learn/forest-rights-claim-status-gram-sabha-guide` (auto-discovered via `src/learn/LearnRoutes.jsx` — zero edits to `src/App.jsx` or shared registries).
- **Existing related tools** (untouched, linked from header):
  - `/learn/forest-rights-claim-status-navigator` (`#6954`)
  - `/learn/forest-rights-hearing-workspace` (`#6205`)

| File | Responsibility |
| --- | --- |
| `src/learn/routes/forest-rights-claim-status-gram-sabha-guide.js` | Auto-discovered Learn route entry |
| `src/features/forestRightsClaimGuide/schema.js` | Enums, strict HTTPS `.gov.in` / `.nic.in` allowlist, ISO date parser, source/selection/appeal/correction validators |
| `src/features/forestRightsClaimGuide/privacy.js` | Sensitive data detection & redaction (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), reference masking, CSV formula neutralization |
| `src/features/forestRightsClaimGuide/storage.js` | SSR-safe, privacy-guarded `localStorage` persistence with in-memory fallback and explicit clear |
| `src/features/forestRightsClaimGuide/catalog.js` | Separated official source registry, state profiles, claim stages, Gram Sabha records, Rule 13 evidence, rejection guides, escalation channels, and fictional demo scenarios |
| `src/features/forestRightsClaimGuide/engine.js` | Pure routing, freshness evaluation, checklist branching, 60-day appeal-window estimation, and redacted plain-text / CSV / correction-draft builders |
| `src/features/forestRightsClaimGuide/translations.js` | English (`en`), Hindi (`hi` draft), and Marathi (`mr` draft) UI labels with explicit human-review metadata |
| `src/features/forestRightsClaimGuide/GuidePanels.jsx` | Modular accessible panels with point-of-use provenance badges and source filters |
| `src/features/forestRightsClaimGuide/ForestRightsClaimGuide.jsx` | Main workspace with keyboard ARIA tabs, offline detection, loading/empty/error/ready states, clear local data, and print button |
| `src/features/forestRightsClaimGuide/workspace.css` | Responsive mobile-first, focus-visible, reduced-motion, and `@media print` styling |

## Assumptions & Data Transparency

1. **Statutory baseline**: National stages, ₹0 statutory filing fee, Rule 4(2) quorum (50% adult members, ≥1/3 women), Rule 12A safeguards, Rule 13 multi-evidence standard, and Section 6(2)/6(4) 60-day petition windows reflect FRA 2006 and Forest Rights Amendment Rules 2012 (`G.S.R. 669(E)`).
2. **State variations**: State portal URLs and local circular verification dates are only shown where recorded in `AUTHORITATIVE_SOURCES`. Where a circular date is unverified or a portal is unavailable, the UI explicitly displays `Not verified`, `Incomplete Metadata`, `Conflicting Practice Reported`, `Expired`, `Outdated`, `Superseded`, or `Unavailable` — never fabricated values.
3. **Appeal window estimates**: The 60-day estimator adds 60 calendar days to the user-entered receipt date as an indicative guide only. Exact communication dates, holidays, and condonation rules must be confirmed directly with the SDLC, DLC, or DLSA.
4. **Translation status**: Hindi and Marathi UI labels are marked as unreviewed summary drafts; official Gazette wording governs.

## Source Update & Maintenance Process

1. Verify every changed rule, portal URL, or circular directly on an official `.gov.in` or `.nic.in` domain.
2. Add new official hostnames to `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only after verification.
3. Keep superseded records intact in `catalog.js` by setting `dataQuality: 'superseded'` and `supersededBy: '<replacement-id>'`.
4. Update `lastVerifiedDate` (`YYYY-MM-DD`) **only** for records verified during that review cycle; leave unverified state dates as `null`.
5. Run the test suite, security lint, and production build before opening a PR:

```bash
npx vitest run src/features/forestRightsClaimGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/forestRightsClaimGuide src/learn/routes/forest-rights-claim-status-gram-sabha-guide.js
npm run lint:security
npm run build
```
