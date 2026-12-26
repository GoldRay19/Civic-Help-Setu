# Municipal Streetlight Outage Cluster & Repair Commitment Monitoring Map (#5463)

Route: `/learn/streetlight-outage-cluster-map` (auto-registered via `src/learn/routes/streetlight-outage-cluster-map.js`)

## Overview

Provides an accessible, privacy-safe workflow for public information discovery, jurisdiction-specific rule comparison, cluster status monitoring, and follow-up preparation around municipal streetlight outages and repair commitments.

## Architecture & Files

- `src/features/streetlightOutageClusterMap/catalog.js` — Verified official national portal metadata (`mohua.gov.in`, `powermin.gov.in`, `pgportal.gov.in`, `rtionline.gov.in`), versioned jurisdiction profiles (`v1.0` vs `v2.0`), responsible authorities, workflow stages, document categories, follow-up milestones, illustrative cluster samples, checklist groups, and correction reasons.
- `src/features/streetlightOutageClusterMap/privacy.js` — Blocks passwords, OTPs, PINs/tokens, Aadhaar/PAN/passport-like identifiers, card/bank numbers, UPI/IFSC codes, emails, phone numbers, and exact doorstep GPS coordinates; validates `https:` official URLs; provides ~100m coordinate rounding.
- `src/features/streetlightOutageClusterMap/clusterEngine.js` — Pure functions for source freshness & conflict detection (`fresh`, `aging`, `stale`, `conflicting`, `unavailable`, `unverified`), version diffing, workflow stage transition checks, observation clustering (keeping `verified: false`), search/filter matching, correction draft creation, and checklist export formatting.
- `src/features/streetlightOutageClusterMap/ClusterMapWorkspace.jsx` — Responsive, keyboard- and screen-reader-accessible React workspace with loading, empty, error, and unavailable-source states, schematic corridor map + accessible table view, strict separation of Official Disclosures / Unverified Resident Observations / Private Notes, correction/reporting path, status history timeline, and printable/exportable checklists.
- `src/features/streetlightOutageClusterMap/clusterMap.css` — Scoped high-contrast responsive styles and `@media print` support.
- `src/features/streetlightOutageClusterMap/clusterEngine.test.js` — Unit tests for core transitions, freshness/conflict logic, rule versioning, clustering, privacy checks, and export output.
- `src/features/streetlightOutageClusterMap/ClusterMapWorkspace.test.jsx` — Integration and SSR tests covering required UI states, accessibility landmarks, trust-layer separation, map/table views, observation privacy validation, corrections, and checklist export.
- `src/learn/routes/streetlight-outage-cluster-map.js` — Zero-conflict route definition loaded automatically by `src/learn/LearnRoutes.jsx`.

## Privacy & Reliability Commitments

- Does not request or accept passwords, OTPs, full identity numbers, financial credentials, phone numbers, emails, or exact doorstep GPS coordinates.
- Never fabricates contacts, fees, statutory deadlines, eligibility, or outcomes.
- Clearly marks illustrative cluster records and unverified resident observations so they are never presented as official findings.
- Directs users to the competent municipal authority or verified official portal for all decisions and formal submissions.

## Verification

Run:

```bash
npx vitest run src/features/streetlightOutageClusterMap src/learn/LearnRoutes.test.jsx
npx eslint src/features/streetlightOutageClusterMap src/learn/routes/streetlight-outage-cluster-map.js
```
