# Student Internship Stipend Delay & Grievance Evidence Tracker (#6095)

## Purpose
Provides an independent, privacy-first, jurisdiction-separated workspace for students to record:
- non-sensitive internship terms,
- stipend milestones (expected vs. user-recorded received amounts),
- required vs. optional acknowledgement evidence and a dated chronology,
- verified public grievance starting points with freshness and amendment history,
- local draft recovery, printable summary, and redacted `.txt` / `.csv` exports.

## Discoverability & Routing
- Auto-registered route: [`src/learn/routes/internship-stipend-evidence-tracker.js`](../src/learn/routes/internship-stipend-evidence-tracker.js) → `/learn/internship-stipend-evidence-tracker`.
- Cross-linked from the existing Services workspace [`src/pages/InternshipStipendFollowupWorkspace.jsx`](../src/pages/InternshipStipendFollowupWorkspace.jsx) (`/internship-stipend-followup`) so it extends rather than duplicates existing guidance pages.
- No edits to `src/App.jsx` or `src/components/Navbar.jsx` were required.

## Module Layout (`src/features/internshipStipendTracker/`)
| File | Responsibility |
| --- | --- |
| `catalog.js` | Jurisdictions, engagement tracks, workflow steps, evidence checklist, and initial versioned official source catalog. |
| `privacy.js` | Reuses `inspectStringForPII`, `safeHttpUrl`, and `sanitizePlainText`; blocks/redacts credentials, bank details, and personal identifiers; enforces `.gov.in` / `.nic.in` / `.ac.in` HTTPS source URLs; escapes CSV formulas. |
| `trackerEngine.js` | Validation, duplicate detection, freshness/staleness evaluation, jurisdiction isolation, permission checks, versioned amendment & audit logging, ledger summary, chronology, and redacted exports. |
| `storage.js` | SSR-safe `localStorage` persistence with corrupted-draft fallback and memory backup. |
| `locales.js` | Multilingual-ready copy (`en` and `hi`) and plain-language glossary. |
| `tracker.css` | Mobile-first, accessible, high-contrast, print-friendly scoped styles. |
| `InternshipStipendTracker.jsx` | Guided 5-step React workspace with Student/Citizen vs. simulated local Source Reviewer modes. |

## Verified Source Records & Maintenance
All official URLs in `catalog.js` are HTTPS links from authoritative Indian public/academic domains already vetted in this repository (UGC e-Samadhaan, Ministry of Labour & Employment, India Code, NALSA, Apprenticeship India / NAPS, NATS, CPGRAMS, and state portals for Maharashtra, Karnataka, Tamil Nadu, Uttar Pradesh, and Delhi).

- Each record tracks `issuingAuthority`, `jurisdiction`, `engagementTracks`, `sourceUrl`, `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `maxAgeDays` (default 90 days), `verificationStatus`, `version`, and `amendmentHistory`.
- Records past `maxAgeDays` are automatically flagged `stale` without deleting or silently overwriting prior information.
- `conflicting`, `incomplete`, `unavailable`, `unverified`, and `superseded` records display explicit review warnings and preserve history.
- Unknown publication/effective dates are kept `null` rather than fabricated.

## Privacy & Non-Impersonation Boundaries
- Does **not** request or store passwords, OTPs, full Aadhaar/PAN/identity numbers, bank credentials, full account numbers, IFSC codes, or uploaded documents.
- Synthetic test strings only are used in tests and documentation.
- User-entered milestones, notes, and ledger totals are explicitly labelled **User-entered — not official status** and never presented as official case status, legal advice, or entitlement decisions.
- Reviewer mode is a local demonstration only; it does not write to a backend or submit complaints to any authority.

## Running Verification
```bash
npx vitest run src/features/internshipStipendTracker src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```
