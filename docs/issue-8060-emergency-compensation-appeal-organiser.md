# Emergency Compensation Appeal and Delayed Relief Grievance Organiser (`#8060`)

## Route & Conflict-Free Architecture

- **Route:** `/learn/emergency-compensation-appeal-organiser`
- **Auto-discovered registry file:** [`src/learn/routes/emergency-compensation-appeal-organiser.js`](../src/learn/routes/emergency-compensation-appeal-organiser.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` and listed on the `/learn` index.
  - Zero edits to shared shell files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`).
- **Reused Civic Help Setu components and utilities:**
  - `src/components/common/StandardPageHeader.jsx`
  - `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState`)
  - `src/utils/dataMinimization.js` (`minimizeForExternal`, `redactPersonalData`, `redactSecrets`, `stripUrlForSharing`)
  - `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`)
- **Cross-links to existing verified routes:**
  - `/learn/district-disaster-relief-status-hub`
  - `/learn/disaster-compensation-bank-rejection-navigator`
  - `/learn/disaster-relief-household-damage-claim-guide`
  - `/learn/state-disaster-compensation-rule-engine`
  - `/learn/disaster-compensation-orders`
  - `/disaster-relief-compensation`

## Files Added

| File | Responsibility |
| --- | --- |
| `src/learn/routes/emergency-compensation-appeal-organiser.js` | Lazy auto-discovered route entry for `/learn/emergency-compensation-appeal-organiser`. |
| `src/features/emergencyCompensationAppeal/catalog.js` | Verified official HTTPS sources, 5 relief/insurance/payment schemes, 8 state/UT profiles (including All-India fallback, UP/Odisha conflicts, stale Delhi entry, unavailable legacy ASDMA host, incomplete Maharashtra profile), CPGRAMS 21-vs-30-day conflict metadata, RTI reference timelines, evidence checklist, cross-links, and glossary. |
| `src/features/emergencyCompensationAppeal/privacy.js` | Sensitive identifier blocking/redaction, masked reference validation, prototype-pollution/disallowed key stripping, official HTTPS URL allowlisting, and CWE-1236 CSV formula-injection neutralization. |
| `src/features/emergencyCompensationAppeal/storage.js` | Privacy-by-default opt-in `localStorage` persistence (`chs_emergency_compensation_appeal_v1`) with zero writes before explicit consent, pre-save redaction, corrupt-JSON recovery, purge, and in-memory fallback. |
| `src/features/emergencyCompensationAppeal/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/emergencyCompensationAppeal/engine.js` | Strict ISO date math, 180-day freshness health promotion, pathway resolution, deadline variation & conflict evaluation, missing-reference & duplicate/chronology tracking checks, catalog integrity validator, and `.txt`/`.json`/`.csv` summary builders. |
| `src/features/emergencyCompensationAppeal/OrganiserPanels.jsx` | Modular accessible UI panels (`PathwayPanel`, `EvidencePanel`, `TrackerPanel`, `ExportPanel`, `SourcesPanel`, `GlossaryPanel`). |
| `src/features/emergencyCompensationAppeal/EmergencyCompensationAppealOrganiser.jsx` | Responsive, keyboard-accessible workspace with ARIA tablist navigation, low-bandwidth compact mode, Hindi toggle, and loading/empty/error/stale-data/unavailable-source states. |
| `src/features/emergencyCompensationAppeal/workspace.css` | Theme-aware CSS reusing `src/index.css` variables, non-color-only badges, >=44px touch targets, `:focus-visible`, `prefers-reduced-motion`, low-bandwidth mode styles, and `@media print`. |
| `src/features/emergencyCompensationAppeal/*.test.{js,jsx}` | Unit, privacy/storage, UI, and SSR test suites. |

## Privacy & Non-Adjudication Safeguards

- Enforces `ALLOW_LEGAL_DETERMINATION = false`, `ALLOW_ELIGIBILITY_DECISION = false`, and `ALLOW_PAYOUT_PROMISE = false` in engine output and every export.
- Zero invented phone numbers, emails, office hours, payout amounts, or uniform national filing deadlines (`validateCatalogIntegrity()` asserts zero phone/email strings inside the catalog).
- Zero writes to `localStorage` unless the user explicitly enables the opt-in consent checkbox.
- Blocks/redacts Aadhaar, PAN, EPIC, Passport, phone, email, UPI handles, IFSC codes, bank account numbers, OTP/PINs, secrets, GPS coordinates, and raw claim/policy/PFMS/FIR identifiers.
- Zero file uploads; users keep physical/digital evidence offline and export client-side `.txt`, `.json`, or formula-safe `.csv` summaries.

## Source Ownership & Update Process

- **Source ownership:** Civic Help Setu maintainers and domain contributors reviewing `src/features/emergencyCompensationAppeal/catalog.js` own catalog accuracy. Underlying Government Orders, statutes, and portals are owned solely by the respective Central/State/UT authorities and statutory bodies.
- **Verification cadence:** Re-verify every source entry at least every **180 days** (`STALE_AFTER_DAYS` in `catalog.js`). Entries older than 180 days automatically promote to `[STALE]` without code edits.
- **Update procedure:**
  1. Edit `src/features/emergencyCompensationAppeal/catalog.js` via pull request.
  2. Confirm every URL uses `https://` on an allowlisted official domain (`.gov.in`, `.nic.in`, `cms.rbi.org.in`, `www.osdma.org`, `india.gov.in`) with no query strings, fragments, or embedded credentials.
  3. Update `lastVerifiedAt` (`YYYY-MM-DD`) and `status` (`verified`, `conflicting`, `unavailable`, or `incomplete`).
  4. Never silently delete stale, unavailable, or conflicting entries — keep uncertainty visibly surfaced.
  5. Run the verification commands below before merging.

## Limitations

- **No live portal integration:** Does not query PFMS, DBT, PMFBY, CPGRAMS, or State Relief portals and cannot verify real-time uptime or post-verification order amendments.
- **Snapshot-based timelines:** SDRF/NDRF relief rules and objection windows vary by disaster event notification, State/UT Government Order, and PMFBY season guidelines.
- **No legal advice or official submission:** Does not determine eligibility, calculate compensation amounts, file grievances, or guarantee payment.
- **No file uploads:** Physical and digital evidence must remain outside this tool.
- **Partial state profiles:** Unlisted States/UTs fall back transparently to the All-India baseline and the India.gov.in State/UT portal directory.

## Verification Commands

```bash
npx vitest run src/features/emergencyCompensationAppeal src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyCompensationAppeal src/learn/routes/emergency-compensation-appeal-organiser.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyCompensationAppeal src/learn/routes/emergency-compensation-appeal-organiser.js
npm run build
```
