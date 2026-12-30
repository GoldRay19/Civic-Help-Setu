# Civic Guidance Content Freshness Indicator (`#1946` / `#1966`)

## Overview
`ContentFreshnessBadge` displays a deterministic freshness status label alongside the last-reviewed date on service detail pages (`src/pages/ServiceDetails.jsx`) without automatically updating review dates on page visits.

- Component: `src/components/services/ContentFreshnessBadge.jsx`
- Styles: `src/components/services/ContentFreshnessBadge.css`
- Evaluator & validation: `src/services/contentFreshnessBadgeService.js`

## Status Semantics
Evaluated by `evaluateContentFreshness(service, { now, policy })` using `DEFAULT_FRESHNESS_POLICY` (`freshMaxDays: 30`, `agingMaxDays: 90`):

| Status ID | Visible label | Condition | Meaning |
| --- | --- | --- | --- |
| `FRESH` | Recently reviewed | `0 <= ageDays <= freshMaxDays` | Reviewed within the configured freshness window. |
| `DUE_SOON` | Review due soon | `freshMaxDays < ageDays <= agingMaxDays` | Approaching the scheduled review threshold. (Omitted when `freshMaxDays === agingMaxDays`.) |
| `OVERDUE_REVIEW` | Review overdue | `ageDays > agingMaxDays` | Scheduled review window passed. Explicitly **does not** mean the guidance is confirmed inaccurate. |
| `CONFIRMED_INACCURATE` | Confirmed inaccuracy | `service.confirmedInaccurate === true` or `service.accuracyStatus === 'confirmed_inaccurate'` | Maintainers confirmed an inaccuracy in the record; still shows a valid past `lastReviewedDate` if present. |
| `MISSING_DATE` | Review date not recorded | No valid past review date (empty, invalid, or future-dated) | No reliable review date is available. `metadataIssue` distinguishes `missing_date`, `invalid_date`, and `future_date`. |
| `UNAVAILABLE` | Freshness status unavailable | Invalid explicit `now` clock (`invalid_clock`) or runtime evaluation error (`evaluation_failed`) | Evaluation could not complete; valid recorded dates remain visible when available and a **Retry** action is offered. |

## Validation, Empty, Invalid, and Failure States
- **`service` is `null` or `undefined`**: `ContentFreshnessBadge` renders nothing (`null`).
- **Missing or empty date fields**: Reports `MISSING_DATE` with `Not recorded` and never invents a date.
- **Invalid or impossible calendar dates**: `parseUtcDateOnly` accepts only `Date` objects, strict `YYYY-MM-DD` strings, and ISO-8601 datetime strings (max length 64). Impossible dates (such as `2026-02-30` or `2026-02-30T10:00:00Z`), out-of-range clock times/offsets, non-ISO text, and numeric strings are rejected.
- **Future-dated review metadata**: Rejected as evidence of past review. If no valid past date exists, status remains `MISSING_DATE` (preserving `#4247` compatibility) with `metadataIssue: 'future_date'`. If a valid past date exists alongside a future or invalid entry, the latest valid past date is displayed with a fixed warning notice (count only).
- **Confirmed inaccuracy with bad/future date**: Keeps `CONFIRMED_INACCURATE` while suppressing the invalid or future date (`lastReviewedDate: null`).
- **Invalid `policy` override**: Falls back to `DEFAULT_FRESHNESS_POLICY` (`30` / `90` days) with `usedFallbackPolicy: true` and a fixed warning notice.
- **Invalid explicit `now` clock**: Returns `UNAVAILABLE` (`metadataIssue: 'invalid_clock'`, `evaluationError: true`) while preserving any valid recorded review date.
- **Runtime failure (e.g., throwing getter)**: Caught inside `evaluateContentFreshness`, logged via `logDiagnostic` (`src/utils/diagnostics.js`), and surfaced as `UNAVAILABLE` (`role="alert"`) without exposing exception messages.
- **Recovery**: Clicking **Retry** calls optional `onRetry`, re-evaluates safely, and announces subsequent failures with an attempt count (`attempt 2`, etc.) while keeping focus on **Retry**. Once recovered, focus moves to the status indicator (`tabIndex={-1}`).

## Accessibility & Responsive Behavior
- Each instance generates unique IDs via `useId()` so `aria-describedby` always points to an actual explanation element (avoiding duplicate IDs or dangling references).
- A keyboard-operable **Details** button (`aria-expanded`, `aria-controls`) opens an inline `role="region"` panel explaining the status, recorded date, relative age, metadata field name, configured thresholds, validation notices, and the manual-review rule. Pressing `Escape` closes the panel and returns focus to the toggle button.
- Status meaning never relies on color alone: each state uses a distinct text label and border style (solid, dashed, or dotted).
- Dedicated CSS in `ContentFreshnessBadge.css` covers default dark theme, `[data-theme="light"]`, `html[data-high-contrast="true"]`, `@media (forced-colors: active)`, `@media (prefers-contrast: more)`, `@media (prefers-reduced-motion: reduce)`, and narrow viewports down to `<= 380px`.

## Configuration
Optional props on `<ContentFreshnessBadge service={service} policy={policy} now={now} onRetry={onRetry} />`:
- `policy.freshMaxDays`: integer in `0..MAX_FRESHNESS_THRESHOLD_DAYS` (default `30`).
- `policy.agingMaxDays`: integer in `freshMaxDays..MAX_FRESHNESS_THRESHOLD_DAYS` (default `90`).
- `MAX_FRESHNESS_THRESHOLD_DAYS`: `3650` (10 years).
- Partial overrides (for example `{ freshMaxDays: 14 }`) merge with defaults and are validated together.

## Data Handling & Privacy
- Purely read-only: never mutates `service` or `policy`, never writes to `localStorage`, and makes no network requests.
- Date candidate precedence on ties: `lastReviewedAt` > `reviewDate` > `lastVerified` > `officialSources[].lastVerified`. When dates differ, the latest valid date on or before `now` is used.
- Only canonical `YYYY-MM-DD` strings and static enum field names (for example `officialSources[].lastVerified`) are ever displayed. Raw invalid field values, URLs, reviewer names, and exception text are never echoed into the DOM or `aria-label`.
- Unexpected evaluation errors are passed to `logDiagnostic('Failed to evaluate content freshness', err)`, which outputs only the fixed label in production.

## Timezone & Boundary Handling
`parseUtcDateOnly` normalizes `YYYY-MM-DD` strings, ISO-8601 timestamps (with explicit `Z` or `±HH:MM` offsets), and `Date` objects to UTC midnight (`Date.UTC`) so day-count boundaries are deterministic across client timezones. Bare ISO datetimes without a timezone designator are interpreted as UTC.

## How Maintainers Update Review Metadata
1. Verify the service against its official government source(s).
2. Update `officialSources[].lastVerified` (or `lastReviewedAt` / `reviewDate`) in `src/data/services.js` using ISO `YYYY-MM-DD` format.
3. If an inaccuracy is confirmed before a fix is published, set `confirmedInaccurate: true` (or `accuracyStatus: 'confirmed_inaccurate'`) on the service record until corrected and re-verified.
4. Never auto-bump review dates on page loads or automated builds without a maintainer verification check.

## Limitations
- Reflects manually recorded metadata only; it does not automatically detect changes on external government portals.
- Invalid and future-dated records share the `MISSING_DATE` status ID for backward compatibility with `#4247`; the specific reason is provided via `metadataIssue` and the explanation/details UI.
- Only checks the configured date fields (`lastReviewedAt`, `reviewDate`, `lastVerified`, `officialSources[].lastVerified`); other custom timestamp fields are ignored.
- Because `ServiceCard.jsx` uses a separate formatter (`src/utils/serviceReviewDate.js`), freshness status badges currently appear on service detail pages only.

## Tests
```bash
npx vitest run src/services/contentFreshnessBadgeService.test.js src/components/services/ContentFreshnessBadge.test.jsx
```
