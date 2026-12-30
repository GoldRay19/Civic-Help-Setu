# Disability Certificate Renewal & Document Readiness Planner (`#7859`)

## Route & Conflict-Free Integration
- **URL:** `/learn/disability-certificate-renewal-document-readiness-planner`
- **Auto-discovered route file:** [`src/learn/routes/disability-certificate-renewal-document-readiness-planner.js`](../src/learn/routes/disability-certificate-renewal-document-readiness-planner.js)
- Zero edits to shared files (`src/App.jsx`, `src/pages/Services.jsx`, `package.json`, or existing disability modules).

## Files Added
| File | Purpose |
| --- | --- |
| `src/learn/routes/disability-certificate-renewal-document-readiness-planner.js` | Conflict-free route registration discovered by `src/learn/LearnRoutes.jsx`. |
| `src/features/disabilityCertificateRenewalReadinessPlanner/data.js` | Official government source catalog, 5 renewal/correction pathways, plain-language eligibility notes, record checklist items, Medical Board appointment preparation steps, authority questions, and jurisdiction profiles with explicit degraded-state labels. |
| `src/features/disabilityCertificateRenewalReadinessPlanner/guards.js` | Sensitive-data detection and redaction (Aadhaar, UDID, PAN, phone, email, IFSC, UPI, OTP/password/bank cues, ICD codes, clinical/diagnosis cues), HTTPS-only URL guard, `.gov.in`/`.nic.in` host check, and source-metadata validator. |
| `src/features/disabilityCertificateRenewalReadinessPlanner/plannerEngine.js` | Source freshness evaluator (>180 days outdated threshold plus `conflicting`, `unavailable`, `unverified`), pathway/jurisdiction resolvers, readiness calculations, non-guaranteed 9-month renewal calendar prompt, fault-tolerant draft storage helpers, and segregated `.txt`/`.json` export builders. |
| `src/features/disabilityCertificateRenewalReadinessPlanner/PlannerPanels.jsx` | Accessible panels for Pathway, Records, Appointment Prep, Official Channels (with local URL/date checker), and Summary & Safeguards. |
| `src/features/disabilityCertificateRenewalReadinessPlanner/DisabilityCertificateRenewalReadinessPlanner.jsx` | Main accessible shell with skip link, single `<h1>`, safeguard banners, offline indicator, WAI-ARIA `tablist` with keyboard arrow/Home/End navigation, polite `aria-live` announcements, session-only default storage toggle, inline reset confirmation, print, and downloads. |
| `src/features/disabilityCertificateRenewalReadinessPlanner/planner.css` | Theme-aware (`:root` / `[data-theme="light"]`), mobile-responsive CSS with `44px` minimum targets, `3px` focus outlines, non-color-only freshness badges, `prefers-reduced-motion`, and `@media print`. |
| `src/features/disabilityCertificateRenewalReadinessPlanner/*.test.{js,jsx}` | Unit, validation, privacy, failure-state, UI/keyboard/accessibility, and SSR route-discovery tests. |

## Authoritative Sources & Freshness Register (`2026-12-30`)
| Source | Official URL | Jurisdiction | Status | Last Verified |
| --- | --- | --- | --- | --- |
| Swavlamban — UDID Portal | `https://www.swavlambancard.gov.in/` | National | `verified` | `2026-12-30` |
| DEPwD (MoSJE) | `https://depwd.gov.in/` | National | `verified` | `2026-12-30` |
| e-Gazette of India (`S.O. 6289(E)` dated `2026-11-19`, superseding `S.O. 1338(E)`) | `https://egazette.gov.in/` | National | `verified` | `2026-12-30` |
| CCPD | `https://www.ccdisabilities.nic.in/` | National | `verified` | `2026-12-30` |
| CCPD Case Management Portal | `https://ccpdcourt.gov.in/` | National | `verified` | `2026-12-30` |
| CPGRAMS (DARPG) | `https://pgportal.gov.in/` | National & Participating States/UTs | `verified` | `2026-12-30` |
| Maharashtra Divyang Sahayak Portal | `https://divyangsahayak.maharashtra.gov.in/` | Maharashtra | `verified` | `2026-12-30` |
| Tamil Nadu Commissionerate for Welfare of the Differently Abled | `https://www.scd.tn.gov.in/` | Tamil Nadu | `verified` | `2026-12-30` |
| Delhi Dept. of Social Welfare | `https://socialwelfare.delhi.gov.in/` | NCT of Delhi | `verified` | `2026-12-30` |
| Kerala State Commissionerate for PwD | `https://scpwd.kerala.gov.in/` | Kerala | `verified` | `2026-12-30` |
| Odisha SSEPD | `https://ssepd.gov.in/` | Odisha | `conflicting` | `2026-12-30` |
| Karnataka Directorate for Welfare of Disabled & Senior Citizens | `https://dwdsc.karnataka.gov.in/` | Karnataka | `outdated` (>180 days; routing may vary) | `2026-04-12` |
| UP Divyangjan Sashaktikaran Vibhag | `https://divyangjanup.gov.in/` | Uttar Pradesh | `unavailable` (sub-details not verified) | `2026-08-18` |
| District Medical Board Roster & Camp Schedule | `https://www.swavlambancard.gov.in/` | District / Local | `unverified` | `null` |

## Safeguards & Privacy Boundaries
- **Not a medical determination:** Clearly disclosed in the hero, pathway guidance, summary tab, and every downloaded `.txt`/`.json` export. No diagnosis, percentage calculation, or approval guarantee is made.
- **No sensitive data collection:** Session-only mode is ON by default (zero `localStorage` writes unless opted in). Optional notes automatically detect and redact sensitive identifiers and clinical cues before saving or exporting. Expiry date is kept strictly for the local 9-month calendar prompt and omitted from exports.
- **Degraded data transparency:** `outdated`, `conflicting`, `unavailable`, and `unverified` sources/jurisdictions fall back to verified national guidance with visible caveats without inventing fees, dates, or office rosters.

## Verification Commands
```bash
npx vitest run src/features/disabilityCertificateRenewalReadinessPlanner src/learn/LearnRoutes.test.jsx
npx eslint src/features/disabilityCertificateRenewalReadinessPlanner src/learn/routes/disability-certificate-renewal-document-readiness-planner.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disabilityCertificateRenewalReadinessPlanner src/learn/routes/disability-certificate-renewal-document-readiness-planner.js
npm run build
```
