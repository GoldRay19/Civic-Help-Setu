# Student scholarship application status and missing-document guide

Issue: #7860

Route: `/learn/student-scholarship-application-status-missing-document-guide`

## Objective

Provide students with a plain-language, accessible, responsive workspace to:

- Understand scholarship application stages (including pending verification, defective/suspect data, sanction/payment pending, rejection, and unknown/incomplete status).
- Identify commonly requested vs conditional supporting documents and track missing or needs-correction items.
- View state-specific official portal configurations, source URLs, last-verified dates, freshness states (`current`, `stale`, `unverified`, `unavailable`), and deadline notices without inventing unverified dates or fees.
- Follow an ordered official correction and grievance ladder and prepare a local, PII-redacted clarification draft.

## State-Specific Official Source Matrix

| Code | Jurisdiction | Official Portal URL | Last Verified | Status / Handling |
|---|---|---|---|---|
| `CENTRAL` | Central / All India | https://scholarships.gov.in/ | 2026-12-30 | Verified; live academic-year deadlines must be checked on portal |
| `MH` | State of Maharashtra | https://mahadbt.maharashtra.gov.in/ | 2026-12-30 | Verified; includes redeem-step reminder and redirect check |
| `KA` | State of Karnataka | https://ssp.postmatric.karnataka.gov.in/ | 2026-12-30 | Verified; includes e-Attestation and SATS/UUCMS reminder |
| `UP` | State of Uttar Pradesh | https://scholarship.up.gov.in/ | 2026-04-10 | Intentionally flagged `stale` (>180 days) to prompt live re-verification |
| `BR` | State of Bihar | https://pmsonline.bihar.gov.in/ | 2026-12-30 | Verified URL; academic-year schedule flagged `unavailable` offline |
| `OD` | State of Odisha | https://scholarship.odisha.gov.in/ | 2026-11-20 | Verified; department-specific timelines must be confirmed live |
| `WB` | State of West Bengal (SC/ST/OBC OASIS) | https://oasis.gov.in/ | 2026-12-30 | Verified for OASIS only; other WB schemes use separate portals |
| `TG` | State of Telangana | https://telanganaepass.cgg.gov.in/ | Not verified (`null`) | Flagged `unverified` — confirm all details live |
| `OTHER` | Other State / UT | https://www.myscheme.gov.in/ | 2026-12-30 | General fallback directing users to NSP / myScheme |

Additional Central references included in the module:

- PFMS: https://pfms.nic.in/ (last verified 2026-12-30)
- DBT Bharat: https://dbtbharat.gov.in/ (last verified 2026-12-30)
- UIDAI myAadhaar Bank Seeding Status: https://myaadhaar.uidai.gov.in/bank-seeding-status (last verified 2026-12-29)
- CPGRAMS: https://pgportal.gov.in/ (last verified 2026-12-30)
- RBI CMS (bank/DBT payment failures only): https://cms.rbi.org.in/ (last verified 2026-12-29)
- Automated live status feed: explicitly marked `unavailable` (no public unauthenticated API exists)

## Privacy, Safety & Accessibility

- Non-official disclaimer clearly states Civic Help Setu cannot submit applications, read live status, or guarantee approval or payment dates.
- Zero collection of Aadhaar, bank account numbers, IFSC, PAN, passwords, OTPs, full names, emails, or uploaded documents; sensitive-pattern detection warns users and redacts local drafts/exports.
- Optional persistence uses `sessionStorage` only and degrades cleanly when storage is blocked or corrupted.
- Responsive mobile-first layout, >=44px interactive targets, `:focus-visible` outlines, `prefers-reduced-motion` support, live `aria-live="polite"` status region, and keyboard-accessible tabs (`ArrowLeft`, `ArrowRight`, `Home`, `End`).

## Automated Tests

- `src/features/student-scholarship-application-status-missing-document-guide/engine.test.js`
- `src/features/student-scholarship-application-status-missing-document-guide/StudentScholarshipStatusGuide.test.jsx`
- `src/features/student-scholarship-application-status-missing-document-guide/StudentScholarshipStatusGuide.ssr.test.jsx`
- `src/learn/LearnRoutes.test.jsx` (route registry integration check)
