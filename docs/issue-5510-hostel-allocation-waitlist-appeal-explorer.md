# Public Government Hostel Allocation, Waitlist Movement and Appeal Transparency Explorer

Issue: `#5510`  
Route: `/learn/hostel-allocation-waitlist-appeal-explorer` (auto-discovered via `src/learn/routes/hostel-allocation-waitlist-appeal-explorer.js`)  
Feature directory: `src/features/hostelAllocationExplorer/`

## Purpose & Strict Non-Prediction Boundaries

This explorer helps students, working trainees, and civic researchers inspect publicly documented government hostel application, allocation, waiting-list, and appeal processes across multiple hostel types and administering authorities.

**Strict safeguards:**
- **Never estimates another applicant's rank or predicts selection:** `assertNoRankOrSelectionPrediction` blocks predictive keys and phrases across data models, comparison outputs, and local state.
- **Distinguishes published seat totals from live vacancy information:** `publishedSeatSummary` and `liveVacancyDisclosure` are modeled and rendered separately; static prospectus seat totals and round snapshots are never represented as real-time bed vacancies.
- **Compares official data only when available:** Waitlist publication gaps, unpublished rounds, suspended revisions, and pending rollover cycles are surfaced explicitly without interpolation.
- **Displays full provenance metadata:** Every record exposes `sourceAuthority` (with HTTPS portal link), `academicYear`, `effectiveDate`, and `verificationTimestamp`.
- **Protects applicant identities & sensitive eligibility documents:** Zero peer-applicant records are included or collected; user milestones and clarification notes stay device-local (`localStorage`) with automatic PII redaction (`redactSensitiveText`).
- **Mobile accessibility & low-bandwidth ready:** Semantic ARIA tabs with keyboard arrow support, responsive mobile table-card fallback, 44px touch targets, reduced-motion compliance, and a toggleable Low-Bandwidth Text Mode plus `< 4 KB` plain-text offline brief export.

> **Illustrative Reference Data Notice:** Portal links point to official HTTPS government and statutory portals (`sjsa.maharashtra.gov.in`, `mahadbt.maharashtra.gov.in`, `stsc.odisha.gov.in`, `www.ugc.gov.in`, `wcd.gov.in`, `depwd.gov.in`, `socialjustice.gov.in`). Sample notice numbers, category counts, and waitlist round figures are illustrative reference records.

## Architecture & Module Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/hostel-allocation-waitlist-appeal-explorer.js` | Zero-conflict auto-discovered Learn route definition |
| `src/features/hostelAllocationExplorer/models.js` | Domain enums, source metadata validator, non-prediction guard, published-vs-live guard, and freshness logic |
| `src/features/hostelAllocationExplorer/privacy.js` | Sensitive eligibility document guidance, PII redaction, peer-applicant checks, CSV formula neutralization, and plain-text memo builder |
| `src/features/hostelAllocationExplorer/dataset.js` | Multi-hostel-type dataset covering revised merit lists, waitlist publication gaps, academic-year rollover, and changed eligibility rules |
| `src/features/hostelAllocationExplorer/explorerEngine.js` | Multi-facet filtering, official-only seat/waitlist comparison, merit revision diff, eligibility rule diff, rollover assessment, and clarification checklist generator |
| `src/features/hostelAllocationExplorer/storage.js` | SSR-safe `localStorage` persistence under `civicbridge_hostel_allocation_explorer_v1` |
| `src/features/hostelAllocationExplorer/HostelAllocationExplorer.jsx` | Accessible, low-bandwidth-aware tabbed explorer workspace |
| `src/features/hostelAllocationExplorer/explorer.css` | Mobile-first responsive CSS using repository theme variables |

## Verification

```bash
npx vitest run src/features/hostelAllocationExplorer src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/hostelAllocationExplorer src/learn/routes/hostel-allocation-waitlist-appeal-explorer.js
npm run build
```
