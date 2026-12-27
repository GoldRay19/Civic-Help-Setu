# Public Water Utility Contamination Incident Notification and Household Service Restoration Tracker

## Purpose and safety boundary
A source-first public information tracker for public water utility contamination incident notification and service restoration tracking. It does not test water, determine contamination, issue health advice or certify household service restoration. Seed rows are blank prompts, not live alerts.

## Files
- `src/components/civic-workbenches/WaterContaminationRestorationTracker.jsx`: searchable tracker, source and scope detail, review lifecycle, local event notes, draft recovery, CSV export and print view.
- `src/components/civic-workbenches/water-contamination-restoration-tracker.css`: responsive, keyboard-visible and print styles.
- `src/data/civic-workbenches/water-contamination-restoration-tracker.js`: 84 blank prompts with evidence requirements and risk notes.
- `src/components/civic-workbenches/__tests__/WaterContaminationRestorationTracker.test.jsx`: safety notice, search and role-gating tests.

## Source and freshness policy
Each advisory must identify the issuing authority, utility, service zone, publication timestamp, source URL and last-verified date. Re-check time-sensitive advisories frequently. A verified entry requires a valid public URL and verification date. Do not infer affected households or service restoration from missing data.

## Public safety and privacy
Residents must follow the latest instructions from the responsible water utility and public-health authority. This tool is not a substitute for official emergency guidance. Do not collect household addresses, utility account numbers, health details or other personal identifiers.

## Maintenance
Preserve correction and withdrawal history. Keep sampling reports separate from authority-issued safety advisories. Run focused tests and repository build before merge.
