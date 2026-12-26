# Civil Aviation Noise Monitoring Report & Community Query Navigator (`#6226`)

## Route & Architecture
- **Auto-discovered route:** `/learn/civil-aviation-noise-monitoring-navigator`
  - Registry file: [`src/learn/routes/civil-aviation-noise-monitoring-navigator.js`](../src/learn/routes/civil-aviation-noise-monitoring-navigator.js) (loaded automatically by `src/learn/LearnRoutes.jsx`, avoiding edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or shared locale files).
- **Feature directory:** [`src/features/civilAviationNoiseMonitoring/`](../src/features/civilAviationNoiseMonitoring/)
  - `catalog.js` — Authoritative regulatory citations, statutory thresholds, official portals, escalation channels, query checklist, and clearly labeled illustrative demonstration monitoring records.
  - `translations.js` — Multilingual UI copy and noise metric glossary (`en`, `hi`, `bn`, `ta`).
  - `noiseEngine.js` — Pure validation, freshness/staleness, filtering, cross-period comparison, chart text alternative, jurisdiction threshold, notice sorting, and PII redaction engine.
  - `storage.js` — Offline-first browser storage with safe in-memory fallback for checklist progress and local query drafts only.
  - `CivilAviationNoiseNavigator.jsx` — Accessible, responsive React workspace.
  - `noiseNavigator.css` — Responsive mobile-first styles with reduced-motion and high-contrast focus outlines.

## Data Provenance & Transparency
Every record explicitly separates **authoritative official references** from **illustrative demonstration records**:

### Authoritative Regulatory References (`dataKind: 'official_reference'`)
| Reference | Authority | Source URL | Publication / Effective Date | Last Verified |
| --- | --- | --- | --- | --- |
| MoEFCC Airport Noise Standards — G.S.R. 568(E) | MoEFCC | `https://cpcb.gov.in` | 2018-06-18 | 2026-12-26 |
| DGCA CAR Section 10, Series A, Part I | DGCA | `https://www.dgca.gov.in` | 2014-01-01 | 2026-12-26 |
| Ministry of Civil Aviation Portal | MoCA | `https://www.civilaviation.gov.in` | 2026-01-01 | 2026-12-26 |
| Airports Authority of India & AIP India | AAI | `https://www.aai.aero` | 2026-01-01 | 2026-12-26 |
| AERA Consultations Portal | AERA | `https://aera.gov.in` | 2026-01-01 | 2026-12-26 |
| CPCB Ambient Noise Standards (Noise Pollution Rules, 2000) | CPCB | `https://cpcb.gov.in` | 2000-02-14 | 2026-12-26 |

### Escalation Channels (No Invented Contacts or SLAs)
1. Airport Operator Environment / Aircraft Noise Desk (`https://www.aai.aero` or airport-specific operator portal)
2. AirSewa — Ministry of Civil Aviation (`https://airsewa.gov.in`)
3. DGCA / Concerned State Pollution Control Board (`https://www.dgca.gov.in`)
4. CPGRAMS (`https://pgportal.gov.in`)

### Illustrative Demonstration Records (`dataKind: 'illustrative_demo'`)
Numeric station readings, modeled contour areas, and anonymized community concern counts in `MONITORING_REPORTS` and `NOTICE_CHANGES` are **illustrative demonstration records** designed to exercise:
- Revised & superseded datasets (`DEL-2026-Q2-v1` → `DEL-2026-Q2-v2`)
- Incomplete reports / missing night windows (`DEL-2026-Q2-v1` `NMT-DEMO-3`)
- Relocated / changed monitoring stations (`DEL-2026-Q3-v1` `NMT-DEMO-2`)
- Stale verification warnings (>180 days threshold: `BLR-2026-Q1-v1`)
- Unavailable upstream sources (`DEMO-REGIONAL-UNAVAILABLE`)

They are **never** presented as live, certified, or legally conclusive readings.

## Privacy & Non-Compliance Safeguards
- **No personal or confidential data in public-facing records:** Community concern summaries contain only anonymized area labels and aggregate counts.
- **Automatic PII redaction:** Draft query previews automatically scan and redact emails, 10-digit phone numbers, 12-digit ID numbers, PAN-like identifiers, and flat/house numbers.
- **Local-only drafts:** Checklist state and notes stay in the user's browser storage (or memory fallback) and are never transmitted to any server.
- **Non-compliance disclaimer:** Displayed prominently on the workspace, chart alternatives, comparison outputs, and exported query drafts. A single measurement or peak `Lmax` does not prove regulatory non-compliance.

## Editorial Review & Maintenance Procedures
1. **Quarterly review cadence (minimum every 180 days):**
   - Check each official portal URL for HTTP reachability and current deep-link accuracy.
   - Verify whether MoEFCC, DGCA, CPCB, or AAI have amended G.S.R. 568(E), CAR Section 10, or AIP India procedures.
   - Update `lastVerifiedDate` ONLY after actually inspecting the live source; do not bulk-bump timestamps without verification.
2. **Superseding or amending a report record:**
   - Never silently overwrite historical data. Keep the old record with `revisionStatus: 'superseded'` and `supersededById: '<new-id>'`, and add the replacement with `revisionStatus: 'revised'` and `supersedesId: '<old-id>'`.
   - Record any station relocation, rename, or calibration outage in both `measuredStations[].status` and `NOTICE_CHANGES`.
3. **Adding real published airport reports:**
   - Set `dataKind: 'official_reference'` only when values are transcribed verbatim from a verified official report page, including exact `officialSourceUrl`, `sourcePageRef`, `publicationDate`, `effectiveDate`, and `lastVerifiedDate`.
   - Ensure `isSafeHttpUrl(url)` passes and avoid adding phone numbers, personal emails, or promised response SLAs unless explicitly published and maintained.
4. **Multilingual terminology updates:**
   - Keep `en`, `hi`, `bn`, and `ta` entries in `NOISE_METRIC_GLOSSARY` synchronized so every technical term includes an explanation and caveat in all supported languages.

## Verification Commands
```bash
npx vitest run src/features/civilAviationNoiseMonitoring src/learn/LearnRoutes.test.jsx
npx eslint src/features/civilAviationNoiseMonitoring src/learn/routes/civil-aviation-noise-monitoring-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/civilAviationNoiseMonitoring src/learn/routes/civil-aviation-noise-monitoring-navigator.js
```
