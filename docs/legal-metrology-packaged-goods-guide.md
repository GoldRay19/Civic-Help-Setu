# Legal Metrology Packaged Goods Overcharge & Short-Weight Evidence Guide (`#6123`)

## Overview
- **Issue**: `#6123` — `[NSOC26][level3][feature] Legal Metrology Packaged Goods Overcharge and Short-Weight Evidence Guide`
- **Routes**: `/packaged-goods-evidence-guide` and `/legal-metrology-packaged-goods`
- **Platform boundary**: Civic Help Setu is an independent civic-information platform. It is **not** a government authority, cannot issue legal determinations or inspection memos, and does not guarantee refunds, penalties, or complaint outcomes.
- **Zero duplication / Reuse**: Extends the existing statutory engine in [`src/services/issue3323PackagedCommodityMrpLabelGuideService.js`](../src/services/issue3323PackagedCommodityMrpLabelGuideService.js) directly rather than duplicating MRP/USP rules, Rule 26 exemptions, State Controller entries, or photo/receipt checklists. Distinct from the Weighbridge Calibration workspace (`/weighbridge-calibration-guide`), which covers weighbridges and counter scales.

## Architecture & Modules
| File | Responsibility |
| --- | --- |
| [`src/data/packagedGoodsEvidenceData.js`](../src/data/packagedGoodsEvidenceData.js) | Schema-versioned catalog (`packaged-goods-evidence/v1`), 5-tier jurisdiction levels (`national`, `state`, `district`, `municipal`, `agency`), provenance records with amendment history and status flags, guided journey steps, and plain-language glossary. |
| [`src/services/packagedGoodsEvidenceService.js`](../src/services/packagedGoodsEvidenceService.js) | Validation, duplicate detection (URL + title + jurisdiction fingerprint via `stripUrlForSharing`), freshness & flag assessment, user-vs-official chronology builder, credential/OTP/PII redaction, RBAC-gated review queue & auditable change log, and printable plain-text summary builder. |
| [`src/services/packagedGoodsEvidenceStorage.js`](../src/services/packagedGoodsEvidenceStorage.js) | Consent-gated local draft recovery under allowlisted key `chs_packaged_goods_evidence_v1`, inspected via `inspectStorageWrite`. |
| [`src/pages/PackagedGoodsEvidenceWorkspace.jsx`](../src/pages/PackagedGoodsEvidenceWorkspace.jsx) | Responsive, keyboard-accessible, low-bandwidth 5-step workspace with loading, empty, offline, error, and retry states, plus `@media print` styling. |
| [`src/pages/PackagedGoodsEvidenceWorkspace.css`](../src/pages/PackagedGoodsEvidenceWorkspace.css) | Design-token styles with readable contrast, mobile layout, reduced-motion handling, and print rules. |
| [`src/data/__fixtures__/packagedGoodsFixtures.js`](../src/data/__fixtures__/packagedGoodsFixtures.js) | Synthetic-only test fixtures (zero real personal data or credentials). |

## Source Provenance & Freshness Rules
Every public record tracks:
- `issuingAuthority`
- `jurisdictionLevel` (`national` | `state` | `district` | `municipal` | `agency`) & `jurisdiction`
- `sourceUrl` (validated HTTPS `.gov.in` or `.nic.in`)
- `publicationDate` / `effectiveDate` (`null` when unspecified — never fabricated)
- `lastVerified` (ISO `YYYY-MM-DD`)
- `verificationStatus` (`verified` | `stale` | `superseded` | `conflicting` | `incomplete` | `unavailable`)
- `versionHistory` & `supersedesId` / `supersededById` amendment links
- `reviewerNotes`

Reused official sources from `#3323` (`lastVerified: 2026-12-18`):
- National Consumer Helpline (NCH / INGRAM): `https://consumerhelpline.gov.in` (`1915` / `1800-11-4000`)
- Department of Consumer Affairs (Legal Metrology Division): `https://consumeraffairs.gov.in`
- e-Maap National Unified Legal Metrology Portal: `https://emaap.gov.in`
- e-Jagriti / e-Daakhil (Consumer Commissions): `https://e-jagriti.gov.in` / `https://edaakhil.nic.in`
- CPGRAMS: `https://pgportal.gov.in`
- NPPA Pharma Jan Samadhan (DPCO 2013 medicines exemption): `https://nppaipdms.gov.in` (`1800-111-255`)
- State Legal Metrology portals: Maharashtra (`https://www.vaidhmapan.maharashtra.gov.in`), Delhi (`https://weightnmeasures.delhi.gov.in`), Kerala (`https://lmd.kerala.gov.in`), Telangana (`https://tglm.cgg.gov.in` — flagged `conflicting` pending intake confirmation).

### Re-verification thresholds
- `<= 90 days`: `fresh`
- `91–180 days`: `aging` (re-check soon)
- `> 180 days`: `stale` (flagged for review)
- Future-dated timestamps or missing `lastVerified` dates are flagged explicitly.

## Privacy & Permissions
- **Data minimization**: Never requests passwords, OTPs, full identity numbers, bank credentials, or raw file uploads. Redacts sensitive values (`minimizeForExternal`, `sanitizeReportText`, plus OTP/password/IFSC/CVV patterns) before storing or rendering summaries.
- **Storage guard**: `chs_packaged_goods_evidence_v1` is registered in `STORAGE_INVENTORY_ALLOWLIST` with `consentRequired: true`.
- **RBAC**: `packagedGoodsGuide.review` and `packagedGoodsGuide.audit` are restricted to `['admin']` in `src/services/accessControl.js` and enforced in the service layer via `requirePermission`. Residents can submit unverified review flags only.
- **New dependencies**: None.

## Maintenance Checklist
1. Re-verify `.gov.in` / `.nic.in` links and `lastVerified` dates every 90 days against DoCA and e-Maap notifications.
2. When a rule amendment takes effect, keep the prior entry and link `supersedesId` / `supersededById` instead of deleting historical provenance.
3. Resolve `conflicting`, `incomplete`, and `unavailable` entries only with a dated primary source and reviewer note.
4. Keep `en`, `hi`, `bn`, and `ta` locale keys under `nav.packagedGoodsGuide` and `packagedGoodsGuide` aligned.

## Verification Commands
```bash
npx vitest run src/services/packagedGoodsEvidenceService.test.js src/services/packagedGoodsEvidenceStorage.test.js src/pages/PackagedGoodsEvidenceWorkspace.test.jsx src/services/accessControl.test.js src/services/issue3323PackagedCommodityMrpLabelGuideService.test.js
npx eslint src/data/packagedGoodsEvidenceData.js src/data/__fixtures__/packagedGoodsFixtures.js src/services/packagedGoodsEvidenceService.js src/services/packagedGoodsEvidenceService.test.js src/services/packagedGoodsEvidenceStorage.js src/services/packagedGoodsEvidenceStorage.test.js src/pages/PackagedGoodsEvidenceWorkspace.jsx src/pages/PackagedGoodsEvidenceWorkspace.test.jsx src/App.jsx src/pages/Services.jsx src/components/Navbar.jsx src/components/RouteMetadata.jsx src/services/accessControl.js src/services/accessControl.test.js src/services/sensitiveStorageGuardService.js src/utils/diagnostics.js
npm run lint:security
npm run contracts:check
npm run build
```
