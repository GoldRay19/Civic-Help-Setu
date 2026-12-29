# Government School Transfer and Inter-State Student Record Continuity

Issues: `#6858` (baseline catalog entry), `#6878` (comprehensive jurisdiction-aware workflow)
Route: `/learn/school-transfer-interstate-continuity`

## Objective & Scope Boundary

This module provides a guided, jurisdiction-aware civic workflow for **Government School Transfer and Inter-State Student Record Continuity** across India.

Civic Help Setu is an **information and navigation aid only**. It is not a government service, admission portal, legal determination, emergency dispatch system, or guarantee of transfer approval, eligibility, or outcome.

## Module Architecture

| File | Responsibility |
| --- | --- |
| `src/features/schoolTransferInterstateContinuity/catalog.js` | Verified central/state/UT/district/local-body authority matrix, school systems (`state_govt`, `local_body`, `kvs`, `nvs`, `govt_aided`), class bands, process stages, status explanations, checklists, source metadata, conflict/gap register, and storage disclosure. |
| `src/features/schoolTransferInterstateContinuity/privacy.js` | HTTPS-only URL sanitizer, sensitive pattern detection/redaction (Aadhaar, PAN, passport, IFSC, bank account, email, phone, OTP/password/PIN, DOB, roll/admission no., UDISE+ PEN, APAAR ID, minor names), public-safe field allowlist, and storage policy flags. |
| `src/features/schoolTransferInterstateContinuity/engine.js` | Deterministic source freshness evaluator, jurisdiction/decision-point resolver, source filter, form validator, redacted text/JSON packet builders, and redacted public incorrect-info report builder. |
| `src/features/schoolTransferInterstateContinuity/SchoolTransferInterstateContinuity.jsx` | Accessible, responsive tabbed workflow supporting standalone and embedded modes, keyboard navigation, ARIA live announcements, validation, loading, empty, offline, and error states. |
| `src/features/schoolTransferInterstateContinuity/Workspace.jsx` | Thin route wrapper. |
| `src/features/schoolTransferInterstateContinuity/workspace.css` | Scoped high-contrast responsive stylesheet with reduced-motion and print rules. |
| `src/learn/routes/school-transfer-interstate-continuity.js` | Auto-discovered `/learn/school-transfer-interstate-continuity` route registration. |
| `src/data/international-support/issue-6858-school-transfer-interstate-continuity.js` | Backward-compatible `#6858` journey bridge embedding `<Workspace embedded />` and reusing the authoritative catalog and PII redactor. |

## Authority & Jurisdiction Matrix

Rules are never applied universally across jurisdictions:

| Level | Authorities Covered | Transfer / Continuity Scope |
| --- | --- | --- |
| **Local / Field** | School Head / Principal, SMC, CRC / BRC, Municipal Education Office / Gram Panchayat | Written withdrawal/TC request intake, stamped acknowledgement, local registers, UDISE+ Transfer-Out and State EMIS release. |
| **District** | BEO / DEO / DIOS, District Collector / DM, DCPU | RTE Act Sec. 5(3) enforcement (Classes 1–8), stuck release requests, demographic mismatch fixes, inter-state countersignature checks, CWSN/IEP handovers. |
| **State / UT** | State Directorate of School Education, SCERT, State EMIS Cell (SARAL/SATS/TN EMIS/Prerna/ShalaDarpan/Edudel), State Board, SCPCR | State transfer circulars, Common Pool/EMIS SOPs, board migration/equivalence, language rules, statutory appeals. |
| **National** | MoE (DSEL), UDISE+/APAAR, DigiLocker, CBSE, CISCE, NIOS, COBSE, KVS, NVS, NCPCR, CPGRAMS | National statutes (RTE Act 2009), PEN & APAAR registries, autonomous campus charters (KVS 3–7 working days; restricted NVS transfers), national grievance routing. |

Covered individual state/UT profiles: NCT of Delhi, Maharashtra, Karnataka, Tamil Nadu, Uttar Pradesh, Rajasthan, and West Bengal — plus an explicit **`other_state` fallback profile** that warns users when state-specific circulars are not yet individually catalogued instead of generalizing another state’s rules.

## Data Flow & Privacy Safeguards

- **In-memory only**: All route selections, checklist ticks, form notes, and report drafts remain solely inside React component memory (`useState`).
- **Zero server transmission**: No workflow input, student note, or checklist state is sent to any backend or third-party API.
- **No browser persistence**: No `localStorage`, `sessionStorage`, cookies, or tracking beacons are created.
- **Public view isolation**: This module has no public submission feed. `stripToPublicSummary()` applies an explicit allowlist of non-PII jurisdiction context keys (`originStateId`, `destinationStateId`, `schoolSystem`, `localBodyType`, `classBand`, `transferMode`, `sourceId`, `reportedStatus`, `issueCategory`).
- **Automatic redaction**: `redactSensitiveText()` redacts Aadhaar, PAN, passport, IFSC, bank account, email, phone, OTP/password/PIN, DOB, roll/admission numbers, labeled UDISE+ PEN / APAAR IDs, and minor-name markers across generated `.txt` packets, `.json` downloads, `#6858` preparation summaries, and incorrect-information report drafts.
- **URL safety**: `sanitizeOfficialUrl()` accepts only valid `https://` URLs with no embedded credentials; unsafe or missing links are rendered as unavailable with office-verification guidance.
- **Clearing data**: Clicking **Reset session data** or reloading the page immediately wipes all inputs.

## Source Freshness, Incomplete Info & Conflict Handling

Every source displays its issuing authority, applicable geography, rule/notice version, `lastVerified` date, freshness badge, and clickable HTTPS link (or explicit unavailable fallback) right at the point of use.

| Status | Rule / Meaning |
| --- | --- |
| `active` | Verified within the last **90 days** against an official portal or statutory text. |
| `stale` | Verified **91–365 days** ago — re-verify current academic-session circulars before acting. |
| `expired` | Verified **> 365 days** ago or explicitly marked superseded (e.g., historical 2024–25 academic-session calendar). |
| `conflicting` | Conflicting guidance exists between statutory/central framing and local practice (e.g., APAAR voluntary consent vs. local precondition, RTE Sec. 5(3) vs. pending-dues withholding, diverging Class 9–12 board deadlines). |
| `unverified` | Missing/invalid/future verification date or uncatalogued state/UT coverage (`other_state`). |
| `unavailable` | No canonical public HTTPS URL exists (e.g., ward/municipal/panchayat physical notice boards). |

## Source Maintenance Cadence

1. Re-verify **central portals & statutes** (MoE, DSEL RTE, India Code, UDISE+, APAAR, DigiLocker, KVS, NVS, CBSE, CISCE, NIOS, COBSE, NCPCR, CPGRAMS) every **90 days**.
2. Re-verify **state/UT EMIS and board circulars** before each academic session (March–June) and update `lastVerified`, `ruleVersion`, and `explicitStatus` in `src/features/schoolTransferInterstateContinuity/catalog.js`.
3. Never delete conflict notices silently — downgrade superseded session notices to `explicitStatus: 'expired'` or replace with the verified current-session notice and date.
4. Keep every linked URL strictly `https://` and verified against official government domains (`.gov.in`, `.nic.in`, `.edu.in`, `cisce.org`, `cobse.org.in`, `nios.ac.in`, `mahahsscboard.in`).

## Reporting Incorrect or Outdated Information

Users can open **Tab 6 ("Data Flow & Report Error")** inside the workspace to draft a **public-safe, auto-redacted** correction report containing only the source ID, issue category, optional HTTPS replacement URL, and redacted description, then submit it at [GitHub Issues](https://github.com/GoldRay19/Civic-Help-Setu/issues/new). Never submit student names, Aadhaar, PEN, APAAR, dates of birth, phone numbers, roll numbers, or school documents in public issues.

## Accessibility & Verification

- Single `<h1>` in standalone route mode (`<h2>` and `<section>` when embedded inside `/international-support`), skip link, ARIA `tablist`/`tabpanel` with `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation, live status announcements (`role="status"`), `role="alert"` error summaries with focus management, `aria-invalid`/`aria-describedby` form errors, print styles, reduced-motion support, and responsive layouts down to mobile widths.
- Explicit states implemented and tested: **loading**, **empty**, **offline**, **validation**, and **error/recovery**.
- Automated tests:
  - `src/features/schoolTransferInterstateContinuity/engineAndPrivacy.test.js`
  - `src/features/schoolTransferInterstateContinuity/SchoolTransferInterstateContinuity.test.jsx`
  - `src/features/schoolTransferInterstateContinuity/SchoolTransferInterstateContinuity.ssr.test.jsx`
  - `src/data/international-support/issue-6858-school-transfer-interstate-continuity.test.jsx`
