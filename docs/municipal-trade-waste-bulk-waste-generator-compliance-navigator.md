# Municipal Trade Waste and Bulk Waste Generator Compliance Navigator (#7314)

## Overview
A responsive, accessible, jurisdiction-aware civic workflow under `/learn/municipal-trade-waste-bulk-waste-generator-compliance-navigator` for navigating **Bulk Waste Generator (BWG)** duties, **trade-waste compliance**, **four-stream segregation records**, **authorised collection & processing**, **fee/penalty source verification**, and **municipal inspections** in India.

It distinguishes between the **national framework** — *Solid Waste Management Rules, 2026* (S.O. 388(E), notified 27 January 2026, effective 1 April 2026, superseding *SWM Rules, 2016*) — and **local municipal corporation by-laws**.

## Scope & Safeguards
- **Independent informational platform**: Civic Help Setu is not affiliated with MoEFCC, CPCB, any State Pollution Control Board (SPCB/PCC), or any Urban Local Body (ULB).
- **No live integration claims**: Point-in-time reference metadata only; does not verify live portal registration, payments, compliance status, or issue certificates/annual returns.
- **No fabricated fees or penalties**: Rupee amounts for municipal user charges, spot fines, and environmental compensation are intentionally omitted whenever an active gazetted local schedule could not be verified directly.
- **Privacy & data minimization**: File uploads are disabled. Input validation and redaction reject/strip Aadhaar, PAN, GSTIN, phone numbers, email addresses, bank/UPI details, secrets, trade-licence/notice numbers, and personal names. Local logs remain strictly in browser `localStorage` (with in-memory fallback for restricted/SSR environments).

## Key Capabilities
1. **City Routing & Applicability (`routing`)**: 14 city/ULB profiles (including an explicit unmapped municipality fallback) and 8 generator/trade-waste categories with cross-stream alerts (e.g., Bio-Medical Waste Rules for healthcare). Deterministic self-check against national BWG thresholds (`≥100 kg/day` waste, `≥20,000 m²` floor area, or `≥40,000 L/day` water consumption) with strict validation for invalid/partial/missing inputs.
2. **National vs. Local Rules (`rules`)**: Side-by-side comparison of legacy *SWM Rules, 2016*, *SWM Rules, 2026* (four streams, EBWGR, 30 June annual return, Polluter Pays environmental compensation), and local municipal distinctions.
3. **Segregation & Evidence (`segregation`)**: Four-stream source segregation reference (Wet, Dry, Sanitary, Special-Care) and a 10-item browser-local evidence & inspection readiness checklist linked to official sources.
4. **Local Log & Inspections (`register`)**: Local-only segregation weight and inspection-status register with illustrative sample loader, validation, formula-safe CSV export preview, and one-click clear.
5. **Sources & Escalation (`sources`)**: Searchable/filterable official source register with freshness status badges (`verified`, `aging`, `stale`, `incomplete`, `conflicting`, `unavailable`), 4-step escalation ladder, and sanitized local draft review note.

## Assumptions & Data Quality Taxonomy
- `verified`: Reviewed within 90 days of the reference date (point-in-time, not live status).
- `aging`: 91–180 days since last verification; re-check latest circulars.
- `stale`: Over 180 days since last verification (e.g., KMC/WBPCB entries intentionally flagged).
- `incomplete`: Official portal verified, but detailed local fee/penalty schedule could not be verified directly (e.g., AMC Ahmedabad).
- `conflicting`: Overlapping thresholds or zone splits require explicit confirmation (e.g., BBMP apartment unit counts; Jaipur Heritage vs. Greater split).
- `unavailable`: Unmapped ULB; `sourceUrl` is `null` with an explicit `unavailableReason` so fake links or fees are never invented.
- Notice: Reference date defaults to `2026-12-29`; catalog review cadence is 90 days.

## Source Update & Maintenance Process
1. Re-verify national notifications on `https://moef.gov.in/`, `https://pib.gov.in/`, and `https://swmp.cpcb.gov.in/` every 90 days (and ahead of the 30 June annual return cycle).
2. Re-verify each city's active SWM bye-laws, user-charge circular, and authorised recycler list directly on its official HTTPS municipal/SPCB portal.
3. Update `src/features/municipalTradeBulkWasteComplianceNavigator/catalog.js` with exact `lastVerifiedDate` (`YYYY-MM-DD`), `ruleVersion`, and `declaredStatus`.
4. Never set `declaredStatus: 'verified'` without checking the official HTTPS source; use `incomplete`, `conflicting`, `stale`, or `unavailable` with plain-language notes.
5. Run the unit, privacy/schema, component, and SSR test suites after every catalog change.

## Files Added
- `docs/municipal-trade-waste-bulk-waste-generator-compliance-navigator.md`
- `src/learn/routes/municipal-trade-waste-bulk-waste-generator-compliance-navigator.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/schema.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/privacy.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/storage.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/translations.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/catalog.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/engine.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/workspace.css`
- `src/features/municipalTradeBulkWasteComplianceNavigator/NavigatorPanels.jsx`
- `src/features/municipalTradeBulkWasteComplianceNavigator/MunicipalTradeBulkWasteComplianceNavigator.jsx`
- `src/features/municipalTradeBulkWasteComplianceNavigator/engine.test.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/privacyAndSchema.test.js`
- `src/features/municipalTradeBulkWasteComplianceNavigator/MunicipalTradeBulkWasteComplianceNavigator.test.jsx`
- `src/features/municipalTradeBulkWasteComplianceNavigator/MunicipalTradeBulkWasteComplianceNavigator.ssr.test.jsx`
