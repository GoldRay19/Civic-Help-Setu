# Streetlight Energy Audit and Repair Contract Disclosure Explorer · #6230

## Route & Module Structure

- Auto-discovered Learn route: `/learn/streetlight-energy-audit-explorer`
- Route registry entry: `src/learn/routes/streetlight-energy-audit-explorer.js`
- Feature module: `src/features/streetlightEnergyAudit/`
  - `catalog.js` — Verified official portal references, host allowlist, illustrative starter project records, and correction history.
  - `privacy.js` — PII, private household information, high-precision GPS, and unsafe infrastructure detail detector/redactor plus HTTPS official-host validator.
  - `storage.js` — Local-only draft storage with automatic in-memory fallback when `localStorage` is unavailable.
  - `auditEngine.js` — Pure domain functions for date-boundary freshness checks, contract phase states, duplicate street disambiguation, overlapping contractor detection, strict estimated-vs-measured separation, aggregate complaint source gating, ward-to-department routing, comparison view, accessible summaries, and report draft validation.
  - `StreetlightEnergyAuditExplorer.jsx` — Responsive, keyboard-navigable, print-ready React workspace with explicit `loading`, `empty`, `stale`, `unavailable`, and `error` states.
  - `workspace.css` — Mobile-first styles (360px+), visible focus outlines, 44px minimum touch targets, and `@media print` ward summary rules.

No shared core files (`src/App.jsx`, `src/components/Navbar.jsx`, locale bundles, or backend APIs) are modified.

## Data Provenance

1. **Official portal references (`OFFICIAL_REFERENCES`)**: Limited strictly to official HTTPS hosts already verified in this repository:
   - Greater Chennai Corporation (`www.chennaicorporation.gov.in`, `erp.chennaicorporation.gov.in`)
   - Brihanmumbai Municipal Corporation (`www.mcgm.gov.in`, `portal.mcgm.gov.in`)
2. **Project disclosure records (`PROJECT_DISCLOSURES`)**: Starter energy audit figures, pole counts, contractors, and contract periods are explicitly tagged `dataOrigin: 'demonstration'`. They exercise stale flags, missing report attachments, duplicate street names, overlapping contractor jurisdictions, amended/superseded records, and unit mismatches without fabricating government filings, rules, or legal outcomes.
3. **Aggregate complaint counts**: Strictly hidden unless `hasOfficialPublicSource === true`, backed by an HTTPS allowlisted host for the matching local body, freshly verified within 30 days, and containing valid non-negative integer counts.

## Editorial Review Responsibilities & Maintenance Cadence

- **Service standards / SLA references**: Re-verify every **30 days** against the primary official circular or FAQ.
- **Official portal & complaint tracking URLs**: Re-verify every **45 days** for link validity, host accuracy, and jurisdiction alignment.
- **Project-level audit & contract disclosures**: Re-verify every **60 days**. When an audit or contract is updated, keep the prior entry with `recordStatus: 'superseded'` and `supersededById`, increment `revision`, and append an event to `CORRECTION_HISTORY`.
- **When replacing demo records with real municipal disclosures**:
  1. Confirm the primary official URL uses HTTPS and matches `ALLOWED_OFFICIAL_HOSTS[localBodyId]`.
  2. Set `publicationDate`, `effectiveDate`, and `lastVerifiedDate` in strict `YYYY-MM-DD` UTC format (`null` if unavailable — never guess).
  3. Keep `estimatedSavings` and `measuredConsumption` strictly separated with explicit units (e.g., `kWh/year`, `MWh/month`).
  4. Never copy resident names, phone numbers, flat/house numbers, precise GPS coordinates, or electrical panel/lock security details into public records.
  5. Record reviewer role, date, and reason for every update in `CORRECTION_HISTORY` and Git history.

## Privacy & Safety Guarantees

- Report drafts are stored **locally on the user's device** (or session memory if storage is blocked) and are never sent to any government or third-party server.
- `validatePublicReportDraft` and `scanPublicReportText` block emails, phone numbers, Aadhaar/PAN identifiers, credentials, household/flat numbers, high-precision GPS coordinates, and unsafe infrastructure access details (locks, keys, pins, transformer access).
- Overlapping contractor jurisdictions and unverified ward mappings explicitly disable automatic routing and instruct the user to confirm pole ownership directly with the municipal office.

## Testing & Verification

Run:

```bash
npx vitest run src/features/streetlightEnergyAudit/ src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/streetlightEnergyAudit/ src/learn/routes/streetlight-energy-audit-explorer.js
npm run build
```

When verifying manually:
1. Check mobile layout at 360px width for horizontal overflow.
2. Navigate tabs using keyboard (`Tab`, `ArrowRight`, `ArrowLeft`, `Home`, `End`).
3. Verify print preview on Tab 4 hides controls and renders the clean ward summary table and text summary.
