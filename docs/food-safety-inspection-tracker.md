# Public Food Safety Inspection Notice and Compliance Response Tracker · #5461

## Overview

Modular civic transparency and process-guidance feature mounted at `/learn/food-safety-inspection-tracker` (auto-discovered via `src/learn/routes/food-safety-inspection-tracker.js`) and linked from `src/pages/FoodSafetyWorkspace.jsx`.

It helps residents:
- Browse verified official food safety portals organized by jurisdiction, responsible authority, category, date, and current published status.
- Distinguish **Official Public Records**, **Community Observations (Unverified — NOT official findings)**, and **Private User Notes (Local Only)**.
- Review document dependencies, process milestones, acknowledgement references, follow-up actions, and status history.
- Identify stale or unverified sources via explicit freshness warnings.
- Prepare printable/exportable (Markdown and JSON) local checklists with privacy redaction checks.
- Flag directory corrections using fixed reason categories without sending personal data.

## Authoritative Sources & Freshness Policy

Publication and effective dates are intentionally set to `null` (`"Not published / verify on source"`) rather than guessed. No fees, deadlines, eligibility rules, contacts, or outcomes are invented.

| ID | Jurisdiction | Authority | Official URL | Freshness Window |
| :--- | :--- | :--- | :--- | :--- |
| `in-foscos-compliance` | National (IN) | FSSAI | `https://foscos.fssai.gov.in/` | 45 days |
| `in-food-safety-connect` | National (IN) | FSSAI | `https://foscos.fssai.gov.in/consumergrievance/` | 30 days |
| `in-hygiene-rating` | National (IN) | FSSAI | `https://hygiene.fssai.gov.in/` | 45 days |
| `in-food-recall` | National (IN) | FSSAI | `https://foscos.fssai.gov.in/food-recall` | 30 days |
| `in-fssai-regulatory` | National (IN) | FSSAI | `https://www.fssai.gov.in/` | 60 days |
| `mh-fda-portal` | Maharashtra (MH) | FDA Maharashtra | `https://fda.maharashtra.gov.in/` | 60 days |
| `mh-fda-complaints` | Maharashtra (MH) | FDA Maharashtra | `https://complaints.mahafda.in/` | 30 days |
| `tn-fsda-portal` | Tamil Nadu (TN) | Tamil Nadu FSDA | `https://foodsafety.tn.gov.in/` | 45 days |
| `dl-dfs-portal` | Delhi (DL) | Dept. of Food Safety, GNCTD | `https://foodsafety.delhi.gov.in/` | 45 days |

All URLs are validated strictly against an HTTPS allowlist with no embedded credentials (`isValidOfficialUrl`). Records older than `maxAgeDays` (or missing `lastVerifiedDate`) display an explicit **Stale-source warning**.

## API & Source Review Workflow

Endpoint: `GET` / `POST /api/food-safety-inspection-tracker` (`api/_lib/handlers/food-safety-inspection-tracker.js`)

- Bypassed from shared response caching and replay storage in `api/[...path].js`.
- `GET`: returns current moderation state (`state`, `revision`, `reason`) for each catalog source, or `503` when Firestore is unavailable.
- `POST` (`action: "report"`): accepts only fixed correction reason categories (`CORRECTION_REASONS`), rejects extra keys, enforces per-client rate limiting (12 requests/minute per instance), and deduplicates against open `pending`/`revise` reviews (`409`).
- `POST` (`approve` / `revise` / `reject` / `retire`): requires a verified Clerk admin via `defaultVerifyApprovalActor` scoped to `*` or the matching source jurisdiction (`401`/`403` otherwise), and records an immutable audit event in `foodInspectionSourceReviews/{id}/events/{revision}`.

## Privacy & Safety Guarantees

- Private notes, checklist toggles, document dependencies, acknowledgement references, and local unverified community observations are stored strictly in browser `localStorage` (`chs_food_inspection_tracker_v1`).
- Sensitive-input guards warn on and block exports/imports/observations containing password/passcode assignments, OTPs, Aadhaar-like 12-digit numbers, PAN patterns, card-like numbers, phone numbers, or email addresses.
- Restoring JSON drafts enforces a 32 KiB size limit, schema version checking, and always resets imported `verified` and `officialFinding` flags to `false`.

## Manual Verification Steps

1. Open `/food-safety-workspace` and click **Inspection Notice Tracker** to reach `/learn/food-safety-inspection-tracker`.
2. Test search and each filter (Jurisdiction, Authority, Category, Published status, Sort order, Stale only) and verify the empty state and **Reset Filters** action.
3. Navigate tabs with keyboard arrow keys (`ArrowLeft`/`ArrowRight`/`Home`/`End`) and confirm visible focus outlines.
4. Prepare a checklist entry, toggle documents/milestones, add a follow-up action, log a status update, test **Print Checklist**, **Export Markdown**, and **Export JSON**.
5. Enter an Aadhaar-like number or OTP into private notes and confirm the privacy alert disables export buttons.
6. Add a local unverified community observation and confirm it stays clearly labeled **Unverified** and **NOT an official finding**.
7. Test loading, `503` unavailable-source, and `500` error states; verify the official catalog and private checklist remain usable offline.
