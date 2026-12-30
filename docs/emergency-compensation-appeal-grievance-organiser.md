# Emergency Compensation Appeal and Delayed Relief Grievance Organiser (`#8060`)

## Route & Conflict-Free Architecture

- **Route:** `/learn/emergency-compensation-appeal-grievance-organiser`
- **Auto-discovered registry file:** [`src/learn/routes/emergency-compensation-appeal-grievance-organiser.js`](../src/learn/routes/emergency-compensation-appeal-grievance-organiser.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` and listed on the `/learn` index page.
  - Zero edits to shared shell files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), keeping this PR conflict-free.
- **Reused Civic Help Setu components & helpers:**
  - `src/components/common/StandardPageHeader.jsx` (header, breadcrumbs, responsive typography)
  - `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState`)
  - `src/utils/dataMinimization.js` (`minimizeForExternal`, `redactPersonalData`, `redactSecrets`, `stripUrlForSharing`)
  - `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`)
- **Cross-links to sibling tools (zero duplication):**
  - `/learn/district-disaster-relief-status-hub`
  - `/learn/disaster-compensation-bank-rejection-navigator`
  - `/learn/disaster-relief-household-damage-claim-guide`
  - `/learn/state-disaster-compensation-rule-engine`
  - `/learn/disaster-compensation-orders`
  - `/disaster-relief-compensation-guide`

## Module Structure

| File | Responsibility |
| --- | --- |
| `src/learn/routes/emergency-compensation-appeal-grievance-organiser.js` | Conflict-free lazy route registration loaded by `LearnRoutes.jsx`. |
| `src/features/emergencyCompensationAppealOrganiser/catalog.js` | Verified official HTTPS sources, 5 relief/insurance schemes, 9 state/UT profiles (including All-India fallback, conflicting UP/Odisha notes, stale Delhi entry, unavailable legacy ASDMA reference, incomplete Maharashtra profile), issue types, adaptive evidence checklist, cross-links, and glossary. |
| `src/features/emergencyCompensationAppealOrganiser/privacy.js` | Sensitive identifier blocking/redaction, masked reference validation, strict official HTTPS URL validation, prototype-pollution key check, and CSV formula-injection neutralization. |
| `src/features/emergencyCompensationAppealOrganiser/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/emergencyCompensationAppealOrganiser/storage.js` | Privacy-by-default opt-in persistence (`chs_emergency_compensation_appeal_organiser_v1`) with zero writes before explicit consent, pre-save redaction, corrupt-JSON recovery, purge, and memory fallback. |
| `src/features/emergencyCompensationAppealOrganiser/engine.js` | Pure domain logic for strict ISO calendar date validation, 180-day freshness health promotion, authority/appeal routing, deadline variation & conflict evaluation, missing-reference & duplicate/chronology tracking checks, catalog integrity validator, and `.txt`/`.json`/`.csv` summary builders. |
| `src/features/emergencyCompensationAppealOrganiser/OrganiserPanels.jsx` | Modular accessible panels (`AppealPathwayPanel`, `EvidenceChecklistPanel`, `ReferenceTrackerPanel`, `SummaryExportPanel`, `SourcesRegistryPanel`, `GlossaryPanel`). |
| `src/features/emergencyCompensationAppealOrganiser/EmergencyCompensationAppealOrganiser.jsx` | Responsive, keyboard-accessible workspace with ARIA tablist arrow/Home/End navigation, low-bandwidth compact mode (auto-detected on offline/Save-Data/2G-3G), Hindi toggle, and loading/empty/error/stale-data/unavailable-source states. |
| `src/features/emergencyCompensationAppealOrganiser/workspace.css` | Theme-aware CSS reusing repo design tokens, non-color-only badges, ≥44px touch targets, `:focus-visible`, `prefers-reduced-motion`, low-bandwidth mode overrides, and `@media print`. |

## Privacy & Non-Adjudication Safeguards

- **Not a legal determination or payout promise:** Enforces `ALLOW_LEGAL_DETERMINATION = false`, `ALLOW_ELIGIBILITY_DECISION = false`, and `ALLOW_PAYOUT_PROMISE = false` across engine output and downloadable exports.
- **No government impersonation or fabricated data:** Zero invented phone numbers, emails, office hours, payout amounts, or uniform statutory day limits.
- **Channel separation:** Clearly separates Government Relief (`SDRF/NDRF`, dwelling damage, crop-loss input subsidy, state relief funds) from Insurance (`PMFBY` → insurer → `DGRC` → `SLGRC` / `IRDAI` / `RBI CMS`).
- **Sensitive identifiers kept out of default storage:**
  - Browser `localStorage` receives **zero writes** until the user explicitly enables the opt-in toggle.
  - Even when opted in, Aadhaar, PAN, EPIC, Passport, phone, email, UPI, IFSC, bank accounts, OTP/PINs, GPS pairs, and unmasked claim/policy numbers are rejected or automatically redacted before saving or exporting.
  - User-entered reference log entries carry `origin: 'user_entered'` and `officiallyConfirmed: false`.
- **User-controlled exports:** `.txt`, `.json`, and formula-safe `.csv` summaries are generated locally inside the browser, require explicit review confirmation before downloading, and include disclaimers plus official source URLs, jurisdictions, last-verified dates, and health statuses.

## Official Sources Registry (Snapshot `2026-12-30`)

Portal URLs were cross-checked against existing Civic Help Setu disaster registries on `2026-12-30` (`.gov.in`, `.nic.in`, `cms.rbi.org.in`, `www.osdma.org`). No live HTTP uptime checks are performed by this client-side tool.

| Source | URL | Jurisdiction | Last Verified | Status |
| --- | --- | --- | --- | --- |
| MHA Disaster Management Division | `https://ndmindia.mha.gov.in/` | All India (Central) | `2026-12-30` | `[VERIFIED]` |
| NDMA | `https://ndma.gov.in/` | All India (Central) | `2026-12-30` | `[VERIFIED]` |
| India Code | `https://www.indiacode.nic.in/` | All India (Central) | `2026-12-30` | `[VERIFIED]` |
| India.gov.in States & UTs Directory | `https://www.india.gov.in/official-website-states-and-union-territories` | All India (State/UT Directory) | `2026-12-30` | `[VERIFIED]` |
| CPGRAMS | `https://pgportal.gov.in/` | All India | `2026-12-30` | `[VERIFIED]` |
| PMFBY Official Portal | `https://pmfby.gov.in/` | All India (Crop Insurance) | `2026-12-30` | `[VERIFIED]` |
| IRDAI | `https://irdai.gov.in/` | All India (Insurance Regulation) | `2026-12-30` | `[VERIFIED]` |
| RBI CMS | `https://cms.rbi.org.in/` | All India (Banks/Payment Entities) | `2026-12-30` | `[VERIFIED]` |
| PFMS | `https://pfms.nic.in/` | All India | `2026-12-30` | `[VERIFIED]` |
| DBT Bharat | `https://dbtbharat.gov.in/` | All India | `2026-12-30` | `[VERIFIED]` |
| RTI Online | `https://rtionline.gov.in/` | All India (Central Authorities) | `2026-12-30` | `[VERIFIED]` |
| NALSA | `https://nalsa.gov.in/` | All India (Free Legal Aid) | `2026-12-30` | `[VERIFIED]` |
| UP Relief Commissioner (`.gov.in`) | `https://rahat.up.gov.in/` | Uttar Pradesh (`UP`) | `2026-12-30` | `[CONFLICT]` |
| UP Rahat Portal (`.nic.in`) | `https://rahat.up.nic.in/` | Uttar Pradesh (`UP`) | `2026-12-30` | `[CONFLICT]` |
| UP Jansunwai | `https://jansunwai.up.nic.in/` | Uttar Pradesh (`UP`) | `2026-12-30` | `[VERIFIED]` |
| Odisha Revenue & Disaster Mgmt. | `https://revenue.odisha.gov.in/` | Odisha (`OD`) | `2026-12-30` | `[CONFLICT]` |
| OSDMA | `https://www.osdma.org/` | Odisha (`OD`) | `2026-12-30` | `[VERIFIED]` |
| Odisha Jana Sunani | `https://janasunani.odisha.gov.in/` | Odisha (`OD`) | `2026-12-30` | `[VERIFIED]` |
| Government of Odisha | `https://odisha.gov.in/` | Odisha (`OD`) | `2026-12-30` | `[VERIFIED]` |
| KSDMA Kerala | `https://sdma.kerala.gov.in/` | Kerala (`KL`) | `2026-12-30` | `[VERIFIED]` |
| ASDMA Assam (active) | `https://asdma.assam.gov.in/` | Assam (`AS`) | `2026-12-30` | `[VERIFIED]` |
| ASDMA Legacy Reference | `https://asdma.gov.in/` | Assam (`AS`) | `2026-05-01` | `[UNAVAILABLE]` |
| Government of Maharashtra | `https://maharashtra.gov.in/` | Maharashtra (`MH`) | `2026-12-30` | `[INCOMPLETE]` |
| NCT of Delhi Disaster Mgmt. | `https://delhi.gov.in/disaster-management` | NCT of Delhi (`DL`) | `2026-04-15` | `[STALE]` (>180 days) |
| West Bengal Disaster Mgmt. | `https://wbdmd.gov.in/` | West Bengal (`WB`) | `2026-12-30` | `[VERIFIED]` |

## Source Ownership & Update Process

- **Source ownership:** Civic Help Setu maintainers and domain contributors reviewing `src/features/emergencyCompensationAppealOrganiser/catalog.js` own catalog accuracy. Underlying statutory orders, appeal rules, and grievance portals remain owned exclusively by the respective Central/State/UT government authorities and statutory bodies listed above.
- **Verification cadence:** Re-verify every source entry at least every **180 days** (`STALE_AFTER_DAYS` in `catalog.js`). Entries older than 180 days automatically promote to `[STALE]` without needing manual code edits.
- **Update procedure:**
  1. Edit `src/features/emergencyCompensationAppealOrganiser/catalog.js` via pull request.
  2. Confirm the URL uses HTTPS on an allowlisted official domain with no query string, fragment, or embedded credentials.
  3. Update `lastVerifiedAt` (`YYYY-MM-DD`) and `status` (`verified`, `conflicting`, `unavailable`, or `incomplete`).
  4. Never silently delete stale, unavailable, or conflicting entries — keep them visibly flagged so residents see uncertainty rather than silent gaps.
  5. Do not add phone numbers, emails, office hours, payout amounts, or uniform national filing deadlines unless backed by a currently cited official circular.
  6. Run the verification commands below before merging; `validateCatalogIntegrity()` enforces valid URLs, valid dates, resolvable foreign keys, and absence of hard-coded phone/email strings.

## Limitations

- **No live integrations:** Does not query PFMS, DBT, PMFBY, CPGRAMS, or State Relief portals, and cannot confirm whether a portal is currently reachable or an order was amended after `lastVerifiedAt`.
- **Static baseline snapshot:** Rules, deadlines, and formats vary per disaster event notification, State/UT Government Order, and PMFBY season guideline revision.
- **No legal advice or filing:** Does not decide eligibility, calculate compensation, draft legally binding pleadings, file appeals, or predict outcomes.
- **No document/file uploads:** Residents must keep physical/digital evidence and identity records outside this tool.
- **Partial state coverage:** Only selected State/UT portals are profiled individually; other States/UTs automatically fall back to the All-India baseline and the India.gov.in State/UT portal directory.

## Verification Commands

```bash
npx vitest run src/features/emergencyCompensationAppealOrganiser src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyCompensationAppealOrganiser src/learn/routes/emergency-compensation-appeal-grievance-organiser.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyCompensationAppealOrganiser src/learn/routes/emergency-compensation-appeal-grievance-organiser.js
npm run build
```
