# State Disability Certificate Renewal, Reassessment and Inter-State Portability Navigator (`#6436`)

## Route & Conflict-Free Registration
- **URL:** `/learn/state-disability-certificate-renewal-portability-navigator`
- **Auto-discovered route file:** [`src/learn/routes/state-disability-certificate-renewal-portability-navigator.js`](../src/learn/routes/state-disability-certificate-renewal-portability-navigator.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` (zero edits to `src/App.jsx`, `src/components/Navbar.jsx`, or shared files).
- **Read-only cross-links to existing Civic Help Setu disability/UDID tools:**
  - `/udid-journey-navigator`
  - `/learn/disability-certificate-renewal-reminder-planner`
  - `/learn/district-disability-certificate-camp-access`
  - `/learn/disability-certification-camp-directory`
  - `/disability-grievance-navigator`

## Scope & Files Added
| File | Responsibility |
| --- | --- |
| `src/learn/routes/state-disability-certificate-renewal-portability-navigator.js` | Conflict-free route registration entry. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/catalog.js` | Official government source catalog, multi-state jurisdiction profiles + National fallback, 5 service tracks, reassessment triggers, document variants, accessible appointment prep items, 8 status milestones, L1–L5 escalation ladder, and non-PII synthetic sample cases. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/schemas.js` | Boundary validators and draft normalizers for sources, jurisdictions, tracks, documents, escalation steps, milestone diary entries, and user draft state. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/privacy.js` | Detection/redaction for Aadhaar, PAN, full UDID card numbers, phone, email, bank/card numbers, IFSC, UPI, OTP/password, ICD codes, and clinical/medical keywords; HTTPS/official-domain URL guard; CSV formula neutralization; log redaction helper. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/engine.js` | Source freshness evaluator (>180 days stale threshold plus unavailable/conflicting/unverified/superseded flags), 9-month renewal window estimator, advisory track recommender, dynamic document & accessibility checklist resolvers, origin+destination portability authority resolver, milestone tracker, source filtering, and segregated JSON/TXT/CSV exports. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/storage.js` | Versioned draft storage defaulting to **Session-Only ON** (no `localStorage` writes until opted in), corrupt-payload recovery, pre-write sanitization, and SSR/private-mode memory fallback. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/NavigatorPanels.jsx` | Modular accessible panels for all six tabs. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/StateDisabilityCertificatePortabilityNavigator.jsx` | Main navigator shell with skip link, single `<h1>`, non-submission & privacy notices, keyboard-navigable WAI-ARIA `tablist`, polite live region, offline indicator, simplified/low-bandwidth toggle, print action, and privacy alerts. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/navigator.css` | Theme-aware (dark & light), mobile-responsive CSS with `44px` touch targets, `3px` focus outlines, reduced-motion, low-bandwidth mode, and print styles. |
| `src/features/stateDisabilityCertificatePortabilityNavigator/*.test.{js,jsx}` | Schema, privacy, engine, storage, UI/accessibility/edge-case, and SSR route-discovery tests. |
| `docs/issue-6436-state-disability-certificate-renewal-portability-navigator.md` | Feature documentation, source register, privacy boundaries, synthetic sample data statement, and verification commands. |

## Official Sources & Freshness Register (`2026-12-29`)
| Source / Authority | Official URL | Jurisdiction | Snapshot Status | Last Verified |
| --- | --- | --- | --- | --- |
| Unique Disability ID (UDID) / Swavlamban Portal | `https://www.swavlambancard.gov.in/` | National (All States & UTs) | `current` | `2026-12-29` |
| DEPwD (MoSJE) | `https://depwd.gov.in/` | National (All States & UTs) | `current` | `2026-12-29` |
| DEPwD Companion Portal | `https://disabilityaffairs.gov.in/` | National (All States & UTs) | `current` | `2026-12-29` |
| e-Gazette of India (`S.O. 6289(E)` dated `2026-11-19`, superseding `S.O. 1338(E)`) | `https://egazette.gov.in/` | National (All States & UTs) | `current` | `2026-12-29` |
| Office of the CCPD | `https://ccdisabilities.nic.in/` | National (phone `011-20892364` / `011-20892275`, `ccpd@nic.in`) | `current` | `2026-12-29` |
| CCPD Online Case Management Portal | `https://ccpdcourt.gov.in/` | National | `current` | `2026-12-29` |
| CPGRAMS (DARPG) | `https://pgportal.gov.in/` | National & Participating States/UTs | `current` | `2026-12-29` |
| myScheme Portal | `https://www.myscheme.gov.in/` | National & States/UTs | `current` | `2026-12-29` |
| Maharashtra Divyang Empowerment Dept. | `https://divyang.maharashtra.gov.in/` | State of Maharashtra | `current` | `2026-12-29` |
| Tamil Nadu Commissionerate for Welfare of the Differently Abled | `https://www.scd.tn.gov.in/` | State of Tamil Nadu | `current` | `2026-12-29` |
| Delhi Dept. of Social Welfare | `https://socialwelfare.delhi.gov.in/` | NCT of Delhi | `current` | `2026-12-29` |
| Delhi State Commissioner for PwD | `https://discomm.delhi.gov.in/` | NCT of Delhi | `current` | `2026-12-29` |
| Kerala State Commissionerate for PwD | `https://www.scpwd.kerala.gov.in/` | State of Kerala | `current` | `2026-12-29` |
| Odisha SSEPD | `https://ssepd.gov.in/` | State of Odisha | `conflicting` | `2026-11-20` |
| Karnataka DWDSC | `https://dwdsc.karnataka.gov.in/` | State of Karnataka | `stale` (>180 days) | `2026-04-12` |
| Uttar Pradesh Divyangjan Sashaktikaran Vibhag | `https://divyangjanup.gov.in/` | State of Uttar Pradesh | `unavailable` | `2026-08-18` |
| District Camp Schedule & Specialist Board Roster | `https://www.swavlambancard.gov.in/` | District-level | `unverified` | `null` |

## Privacy, Non-Goals & Synthetic Sample Data
- **No submission, status check, diagnosis, or eligibility claims:** Prominent disclaimers appear in the header, advisory routing section, renewal window card, milestone tracker, and every exported summary.
- **No sensitive medical records stored:** Default **Session-Only: ON** keeps data strictly in memory. Even if a citizen opts into browser `localStorage`, PII and clinical markers (Aadhaar, PAN, full UDID card numbers, phone, email, bank/IFSC/UPI, OTP/password, ICD codes, diagnosis/prescription text) are automatically detected and redacted before persisting or exporting.
- **Synthetic sample cases (zero real personal data):** `SAMPLE-MH-REN-101`, `SAMPLE-DL-PORT-204`, `SAMPLE-TN-REASSESS-308`, and `SAMPLE-UP-UNAVAIL-412` use invented aliases and synthetic district placeholders (`Example ... District (Synthetic)`).
- **Segregated exports:** JSON, TXT, and CSV exports explicitly separate `official_source_references` from `user_entered_local_notes`. CSV cells neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Accessibility
- Skip link (`#dc-nav-main`), single `<h1>`, landmark navigation, explicit `<label>`/`<fieldset>` associations.
- WAI-ARIA `tablist` with roving tabindex and `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation.
- Polite `aria-live="polite"` status announcements, text + glyph badges (never color alone), `44px` minimum touch targets, `3px` high-contrast focus outlines, responsive mobile scrolling tablist, simplified/low-bandwidth mode, `prefers-reduced-motion`, dark/light theme compatibility, and print styles.

## Verification Commands
```bash
npx vitest run src/features/stateDisabilityCertificatePortabilityNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateDisabilityCertificatePortabilityNavigator src/learn/routes/state-disability-certificate-renewal-portability-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateDisabilityCertificatePortabilityNavigator src/learn/routes/state-disability-certificate-renewal-portability-navigator.js
npm run build
```
