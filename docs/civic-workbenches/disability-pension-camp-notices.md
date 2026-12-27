# Public District Disability Pension Camp Notice Directory

## Purpose
A citizen-facing directory and preparation workspace for locating district disability pension camp notices. It does not publish live camp dates, decide eligibility, accept applications or represent a government authority.

## Files
- `src/components/civic-workbenches/DisabilityPensionCampNotices.jsx`: searchable directory, filters, pagination, source review, local audit notes and exports.
- `src/components/civic-workbenches/disability-pension-camp-notices.css`: responsive and print styles scoped to this feature.
- `src/data/civic-workbenches/disability-pension-camp-notices.js`: jurisdiction-aware content prompts and blank seed records.
- `src/components/civic-workbenches/__tests__/DisabilityPensionCampNotices.test.jsx`: rendering, filtering and reviewer-state tests.

## Content verification
Every row begins as a preparation prompt with no source URL. Before describing a camp as current, an editor must identify the issuing district or State / UT authority, capture the exact official URL, publication date and last-verified date, and confirm that the notice has not been withdrawn or superseded. Never infer venue, schedule, eligibility or required documents from another jurisdiction.

## Refresh and review
Re-check time-sensitive notices at least every 30 days and immediately when an authority publishes a correction. Preserve conflicting source references, mark stale records, and route uncertain information for human review. Do not replace missing details with estimates.

## Privacy and limitations
Do not collect Aadhaar numbers, medical records, bank information, OTPs, passwords or other sensitive identifiers. Drafts and event notes are held in the current browser session only. Exports are citizen-prepared notes, not official records.

## Validation
Run the focused Vitest file and the repository build before merging. Confirm keyboard operation, screen-reader labels, mobile layout and the authority links for each published notice.
