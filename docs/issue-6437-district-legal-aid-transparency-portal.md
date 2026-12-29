# District Legal Aid Eligibility, Application and Case-Assignment Transparency Portal (`#6437`)

- **Issue:** `#6437` — `[NSOC26][level3][feature] District Legal Aid Eligibility, Application and Case-Assignment Transparency Portal`
- **Route:** `/learn/district-legal-aid-transparency-portal` (auto-discovered via [`src/learn/routes/district-legal-aid-transparency-portal.js`](../src/learn/routes/district-legal-aid-transparency-portal.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/districtLegalAidTransparencyPortal/`](../src/features/districtLegalAidTransparencyPortal/)
- **Schema Version:** `2026.1` (forward-migrates `0.9.0` without inventing missing URLs or dates)

## Scope & Guarantees

This portal gives citizens a responsive, accessible, plain-language workflow to:
- Identify the appropriate **TLSC / Legal Aid Clinic**, **DLSA / LADCS**, **SLSA / HCLSC**, or **NALSA / SCLSC** authority across **state, district, department/court forum, and service variations** — including arbitrary custom State/UT and District names without hard-coding one locality.
- Review **Section 12 statutory eligibility categories** under the Legal Services Authorities Act, 1987 as informational context only, plus applicable **required declarations** and **offline document checklists**.
- Compare **official application channels** (LSAMS, DLSA Front Office, TLSC/Clinic, Prison Legal Aid Clinic, DoJ/Tele-Law reference, and NALSA helpline `15100` notice).
- Follow **7 public process milestones** from enquiry and stamped acknowledgement through scrutiny, panel advocate / LADCS assignment, court-status verification (`eCourts Services`), and lawyer replacement or escalation — with privacy-masked local follow-up notes.
- Prepare **unsent, PII-scrubbed checklists** for reporting **unexplained delays**, **inaccessible physical or language services**, **refusals without written receipts**, **unofficial fee demands**, **unresponsive counsel**, or **broken/stale official links**.
- Audit **official source health** (`[VERIFIED PORTAL]`, `[INCOMPLETE]`, `[REVIEW DUE]`, `[STALE]` when >120 days old, `[CONFLICT]`, `[UNAVAILABLE]`, `[MISSING SOURCE]`).

### Explicit Non-Submission & Non-Verification Boundaries

- Civic Help Setu is an **independent informational platform**, not affiliated with NALSA, any SLSA, DLSA, court, or government agency.
- **No external submission:** every draft enforces `submitsExternally: false` and `isLegalComplaint: false`.
- **No eligibility verification or legal determination:** every eligibility view enforces `verifiesEligibility: false` and `isLegalDetermination: false`.
- **No live LSAMS or court feed:** every milestone and sample enforces `liveStatusAvailable: false`.
- **Zero fabricated real-world rules or contacts:** no state-specific income ceilings, office hours, advocate names, street addresses, SLA day counts, personal phone numbers, or emails are invented.

## Relation to Existing Legal Aid Routes

Existing legal-aid learning routes remain untouched:
- `/learn/public-legal-aid-eligibility-lawyer-assignment-tracker` (`#6946`)
- `/learn/district-legal-aid-intake-workspace` (`#5449`)
- `/learn/legal-aid-eligibility-document-checklist`
- `/learn/dlsa-panel-mediation-directory`
- `/learn/prison-legal-aid-navigator`

## Official Government Sources Referenced

All source URLs pass strict HTTPS `.gov.in` / `.nic.in` host validation (no embedded credentials, no spoofed suffixes, query/fragment stripped):

| Authority | Jurisdiction | Official URL | Last Verified | Status Example |
| --- | --- | --- | --- | --- |
| NALSA (Home, Legal Aid, LSAMS, FAQs, Directory) | All India (Central) | `https://nalsa.gov.in/` | `2026-12-28` | Healthy |
| India Code — Legal Services Authorities Act, 1987 | All India (Central) | `https://www.indiacode.nic.in/` | `2026-12-28` | Healthy |
| LSAMS NIC Grievance Mirror | All India (Central) | `https://scourtapp.nic.in/lsams/grievance` | `2026-12-20` | `[CONFLICT]` (dual endpoint) |
| Department of Justice (Access to Justice) | All India (Central) | `https://doj.gov.in/` | `2026-12-20` | Healthy |
| eCourts Services v6 & District Courts Directory | All India (District/High Courts) | `https://services.ecourts.gov.in/ecourtindia_v6/` | `2026-12-28` | Healthy |
| MSLSA / Mirror / Pune District Court | Maharashtra | `https://legalservices.maharashtra.gov.in/` | `2026-12-22` | Mirror `[CONFLICT]` |
| KSLSA / Mirror | Karnataka | `https://kslsa.kar.nic.in/` | `2026-12-18` | Healthy |
| TNSLSA | Tamil Nadu | `https://www.tnlegalservices.tn.gov.in/` | `2026-12-10` | `[INCOMPLETE]` |
| KeLSA Clinics | Kerala | `https://kerala.nalsa.gov.in/clinics/` | `2026-12-12` | Healthy |
| WBSLSA | West Bengal | `https://wbslsa.bangla.gov.in/` | `2026-09-12` | `[REVIEW DUE]` |
| UPSLSA / Lucknow District Court | Uttar Pradesh | `https://upslsa.up.nic.in/` | `2026-11-15` | `[UNAVAILABLE]` deep link |
| DSLSA Mirror / High Court of Delhi | NCT of Delhi | `https://delhi.nalsa.gov.in/directory/` | `2026-04-15` | `[STALE]` (>120 days) |
| National Portal of India (States & UTs) | All India (Custom Fallback) | `https://www.india.gov.in/official-website-states-and-union-territories` | `2026-12-10` | Healthy |
| CPGRAMS / RTI Online / NHRC / ERSS 112 | All India | `https://pgportal.gov.in/`, `https://rtionline.gov.in/`, `https://nhrc.nic.in/`, `https://112.gov.in/` | `2026-12-08`–`28` | Healthy |

## Source-Health Precedence Rules

1. `missing_provenance` — invalid/non-official URL, missing jurisdiction, or invalid ISO verification date.
2. `conflicting` — multiple official endpoints or mirrors disagree.
3. `unavailable` — upstream endpoint or deep link marked unavailable/withdrawn.
4. `stale` — `lastVerifiedDate` older than 120 days relative to reference date.
5. `due_soon` — 91–120 days old or future verification date clock skew.
6. `incomplete` — official portal verified, but granular district/taluk schedules or state thresholds are not cached locally.
7. `healthy` — verified within 90 days against an official HTTPS `.gov.in` / `.nic.in` domain.

## Sample Data & Privacy Policy

- **Zero real personal information:** `SYNTHETIC_TRANSPARENCY_SAMPLES` uses `isSyntheticExample: true`, `dataKind: 'illustrative_sample'`, fictional demo labels (`Sample ... (Demo)`), and zero personal names, emails, phones, addresses, or IDs (asserted automatically in `privacy.test.js`). Demo rows can be hidden with one toggle.
- **Privacy-conscious input handling (`privacy.js`):** detects and scrubs Aadhaar/VID, PAN, phone, email, CNR, FIR, custody/UTP IDs, unmasked legal-aid reference numbers, OTP/password tokens, IFSC, UPI IDs, bank accounts, and labeled personal names. Converts user-entered references into masked local markers.
- **Uploads disabled:** disallowed file/attachment keys are detected and stripped recursively.
- **Consent-gated persistence (`storage.js`):** `localStorage` (`chs_district_legal_aid_transparency_v1`) receives **zero writes** until the user explicitly opts in; unchecking consent immediately deletes stored payloads.
- **Safe exports:** CSV exports neutralize formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) and retain verification dates, URLs, and disclaimers.

## Module Layout

| File | Responsibility |
| --- | --- |
| `catalog.js` | Official `.gov.in`/`.nic.in` sources, authority tiers, forums, service types, 9 jurisdiction profiles (including custom), Section 12 categories, application channels, declarations, documents, 7 process milestones, issue types, escalation ladder, synthetic `[DEMO SAMPLE]` rows, glossary. |
| `schemas.js` | ISO Gregorian date validation, strict HTTPS `.gov.in`/`.nic.in` allowlist, upload-key rejection, source/sample/report validators, `0.9.0` → `2026.1` migration. |
| `privacy.js` | Reuses `dataMinimization.js` and `safeContent.js`; adds legal-aid PII scrubbing, live sensitive-input detection, masked local reference formatting, upload-key stripping, URL query stripping, CSV formula neutralization, and fixture PII scanner. |
| `engine.js` | Source freshness precedence & audit, dynamic authority routing, tier-mismatch alerts, non-binding eligibility & checklist assembly, filtering, masked milestone notes, unsent report drafts, and TXT/CSV/JSON exports. |
| `storage.js` | Opt-in consent-gated `localStorage`, pre-save redaction, corrupt JSON recovery, delete/wipe, and in-memory fallback. |
| `PortalPanels.jsx` | Accessible, modular UI panels using non-color-only badges and `EmptyState`. |
| `DistrictLegalAidTransparencyPortal.jsx` | Main responsive tabbed workflow with skip link, roving-tabindex keyboard nav, error/retry fallback using `ErrorState`, consent controls, print, and exports. |
| `portal.css` | Mobile-first CSS, `:focus-visible`, `>=44px` touch targets, `prefers-reduced-motion`, `@media print`. |

## Verification Commands

```bash
npx vitest run src/features/districtLegalAidTransparencyPortal src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtLegalAidTransparencyPortal src/learn/routes/district-legal-aid-transparency-portal.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtLegalAidTransparencyPortal src/learn/routes/district-legal-aid-transparency-portal.js
npm run contracts:check
npm run build
```
