# District Public Health Disease Surveillance Alert Provenance and Response Closure Tracker

## Scope
A public-information tracker for district public health disease surveillance alert provenance and response closure. It is not a diagnostic tool, patient registry, outbreak prediction system or live surveillance feed. Blank seed entries are workflow prompts only.

## Files
- `src/components/civic-workbenches/PublicHealthAlertResponseTracker.jsx`: searchable public notice tracker, provenance detail, reviewer controls, local event history, draft recovery, CSV export and print view.
- `src/components/civic-workbenches/public-health-alert-response-tracker.css`: responsive and print styles scoped to this workspace.
- `src/data/civic-workbenches/public-health-alert-response-tracker.js`: 84 blank alert and response prompts with source requirements and risk notes.
- `src/components/civic-workbenches/__tests__/PublicHealthAlertResponseTracker.test.jsx`: rendering, filtering and role-gated controls.

## Source and case-definition governance
Every public alert must link to the issuing authority, preserve the publication date, stated geography, event definition and version, and record the last-verified date. Do not compare figures across incompatible case definitions. Do not convert unverified reports into confirmed alerts.

## Response closure
Keep advisory publication, response action and official closure as separate lifecycle events. A response is not closed unless the responsible authority publishes a closure or correction notice. Retain superseded sources for provenance.

## Privacy and operations
Never collect patient names, addresses, diagnoses or personal identifiers. Re-check time-sensitive public notices frequently and mark stale or conflicting information. Run focused tests and the repository build before merge.
