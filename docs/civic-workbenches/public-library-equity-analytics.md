# District Public Library Digital Access, Collection Gap and Outreach Equity Analytics

## Purpose
A public-source analytics explorer for district public library digital access, collection gap and outreach equity. It does not collect visitor profiles or calculate individual access needs. Blank seed rows are prompts, not real library statistics.

## Files
- `src/components/civic-workbenches/PublicLibraryEquityAnalytics.jsx`: searchable and filterable explorer, provenance detail, reviewer controls, local event history, draft recovery, CSV export and print view.
- `src/components/civic-workbenches/public-library-equity-analytics.css`: responsive and print styles scoped to the feature.
- `src/data/civic-workbenches/public-library-equity-analytics.js`: 84 prompts for public branch, collection, access and outreach disclosures.
- `src/components/civic-workbenches/__tests__/PublicLibraryEquityAnalytics.test.jsx`: rendering, search and role-gating tests.

## Methodology
Record the branch coverage, reporting period, collection definition, format and language scope, accessibility facilities and source URL. Distinguish unavailable data from zero values. Do not combine branch and district metrics without documenting aggregation methods.

## Equity and privacy
Use published aggregate reports only. Do not infer disability, ethnicity, income, reading preferences or individual needs. Avoid small-cell disclosures that could identify a visitor or household.

## Refresh
Re-check branch directories, catalogue policies, digital access notices and outreach calendars at least twice a year or after a public update. Preserve source dates and methodology notes. Run focused tests and repository build before merge.
