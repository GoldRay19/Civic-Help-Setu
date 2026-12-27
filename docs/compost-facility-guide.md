# Public Composting Facility Input Rules & Output Quality Guide

This module (`src/features/compostGuide/`) adds a facility-specific composting disclosure guide directly inside the existing Solid Waste & NGT Workspace (`src/pages/SolidWasteAuditWorkspace.jsx`, served at `/solid-waste-workspace`, `/bulk-waste-audit`, and `/ngt-compensation`).

It is independent civic guidance — not a government authority. It never claims live opening status, public drop-off acceptance, fresh batch quality, fees, deadlines, or complaint submission.

## Files

- `src/features/compostGuide/model.js` — Source schema validation (`review`), duplicate/origin/date/pH checks, staleness/conflict/supersession flagging, jurisdiction separation (`selectRecords`), and personal draft/timeline validation (`timeline`, `restore`).
- `src/features/compostGuide/sources.js` — Versioned official references with issuing authority, source URL, publication/effective dates, last-checked UTC timestamp, reviewer metadata, and plain-language notes.
- `src/features/compostGuide/CompostGuide.jsx` — Interactive guided workflow: facility picker, source & provenance cards (with scannable documented input categories, historical operating status, and plant-specific vs. municipal-only sample scope), checklist progress, personal unverified timeline, device-only draft save/resume/clear, print view, and offline/loading/empty/retry states.
- `src/features/compostGuide/guide.css` — Scoped responsive, high-contrast, keyboard-focus, and print styles.
- `src/features/compostGuide/CompostGuide.test.jsx` — Unit and integration tests covering validation, duplicates, staleness, conflicts, supersession, account/facility draft isolation, recovery, printing, and sample scope boundaries.

## Source & Governance Tiers

Records keep municipal, UT/agency, and state sources explicitly separated:

| Facility | Scope | Tier | Issuing Authority | Host Allowlist |
|---|---|---|---|---|
| Dadumajra (Chandigarh) | `chInput` | Municipal | Municipal Corporation Chandigarh (2025–26 budget, p. 74) | `mcchandigarh.gov.in` |
| Dadumajra (Chandigarh) | `chTest` | UT / NGT filing | Chandigarh Administration (OA 606/2018 affidavit, Annexure D, p. 28; plant-specific sample) | `www.greentribunal.gov.in` |
| Dadumajra (Chandigarh) | `chComplaint` | UT committee | Chandigarh Pollution Control Committee | `cpcc.chd.gov.in` |
| Vageesa Nagar (Chidambaram, TN) | `tnInput` | Municipal | Chidambaram Municipality (SWM processing table) | `www.tnurbantree.tn.gov.in` |
| Vageesa Nagar (Chidambaram, TN) | `tnTest` | State / Lab report | TN MAWS Dept. / Annamalai University lab report (OA 606/2018, p. 194; municipality-level only) | `www.greentribunal.gov.in` |
| Vageesa Nagar (Chidambaram, TN) | `tnComplaint` | State board | Tamil Nadu Pollution Control Board | `www.tnpcb.gov.in` |

## Freshness & Flag Policy

`review(rows, now)` validates every version and attaches review flags:

- `stale`: `checked` timestamp is 30 days or older (`>= 30 * 86400000` ms).
- `superseded`: any version prior to the latest entry in `versions`.
- `conflicting`: timestamp or publication date goes backwards across versions, lies in the future, or a sample date follows the publication/check date.
- `dates incomplete`: `published` or `effective` date is `null`.
- Non-`verified` status (`incomplete`, `superseded`, `conflicting`, `unavailable`, `unverified`) is surfaced directly as a flag.

When any flag other than `dates incomplete` is present, the UI withholds the summary, documented input category, historical operating status, and sample readings and directs the resident to verify with the issuing authority.

## Privacy & Local Storage

- Personal checklists and timelines are kept strictly client-side under `compost:v1:<JSON([userId, facilityId])>` only when the user clicks **Save on device**.
- No passwords, OTPs, identity numbers, bank details, or free-text personal documents are requested or stored.
- `restore()` validates `key`, checklist length/types, and timeline entries (`<= 30`, valid ISO dates, allowed facility-specific actions, no duplicates) and strips any injected public fields.
- Drafts are scoped by account ID and facility ID and can be cleared at any time.

## Updating Sources

1. Append a new version object (`version: previous + 1`) to the relevant record's `versions` array in `src/features/compostGuide/sources.js` instead of overwriting prior versions.
2. Keep the source URL on the exact HTTPS host allowlisted in `model.js` (and ensure sample PDFs match the jurisdiction path check).
3. Update `checked` to the real UTC ISO verification timestamp (`YYYY-MM-DDTHH:MM:SSZ`), leaving unknown `published` or `effective` dates as `null`.
4. Do not state unverified live status, public drop-off eligibility, or item-by-item rules unless directly stated in the cited official record.
5. Run tests and lint checks:
   ```sh
   npx vitest run src/features/compostGuide/CompostGuide.test.jsx src/pages/SolidWasteAuditWorkspace.test.jsx
   npx eslint src/features/compostGuide/ src/pages/SolidWasteAuditWorkspace.jsx
   ```
