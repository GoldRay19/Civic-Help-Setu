# LPG Distributor Delivery Exception & Subsidy Status Troubleshooting Guide

Issue: #6126

## Purpose and Scope

This feature helps domestic LPG consumers distinguish between four distinct issue types without specialist terminology:

1. **Delivery exceptions** (delayed refill, unexpected "delivered" alert, seal/weight concern, extra delivery fee demand)
2. **Booking issues** (blocked booking, cooldown message, channel mismatch, unexplained cancellation)
3. **Account validation & e-KYC** (biometric e-KYC pending/failed, revised bank/mobile KYC, household checks)
4. **Subsidy status (PAHAL / PMUY)** (missing bank credit, Aadhaar-bank seeding, NPCI mapper linkage, conflicting published refill caps)

Civic Help Setu is an **independent civic-information platform**. This guide never impersonates a government authority or oil marketing company, does not access live accounts, does not submit applications or complaints, and does not guarantee outcomes.

## Relationship to Existing Repository Pages

To avoid duplication:

- **Connection transfer, surrender, and security-deposit refund:** handled by the existing guide at `/lpg-connection-transfer-surrender` (`src/pages/LPGConnectionTransferGuidePage.jsx`, Issue #4776). This feature links to it directly.
- **PMUY scheme facts and verified source provenance:** reused from `src/data/issue2488PmujLpgData.js` (Issue #2488, verified `2026-12-07`).
- **Gas-leak emergency safety framing:** follows `docs/lpg-service-complaint-navigator.md` (#3165) by placing 1906 / 112 gas-leak actions before any interactive troubleshooting fields.

## Routes & Module Structure

- Primary route: `/lpg-delivery-subsidy-guide` (alias: `/lpg-subsidy-troubleshooting`)
- Module directory: `src/features/lpgDeliverySubsidyGuide/`
  - `catalog.js` — source-attributed records, jurisdiction layers, troubleshooting journeys, glossary, multilingual-ready `GUIDE_COPY`, and clearly labelled synthetic test fixtures.
  - `privacy.js` — sensitive-data detection/redaction, HTTPS URL validation, and privacy-safe printable summary builder.
  - `engine.js` — validation, freshness/expiry evaluation, duplicate detection, jurisdiction filtering/grouping, role-gated reviewer audit updates, amendment history tracking, journey progress, and chronology note creation.
  - `storage.js` — offline-first local draft persistence with redaction-before-save and in-memory fallback.
  - `workspace.css` — responsive, high-contrast, low-bandwidth styling with `@media print` rules.
  - `LPGDeliverySubsidyGuide.jsx` — accessible UI reusing `StandardPageHeader` and `AsyncStateContainer`.

No new runtime dependencies were added.

## Source Provenance & Freshness Policy

Every public record models:

- `issuingAuthority`
- `jurisdiction` (`national`, `state`, `district`, `municipal`, `agency`)
- `sourceUrl` (strictly `https://` or empty when unavailable)
- `publicationDate` / `effectiveDate` (and `dateBasis` when unprinted)
- `lastVerifiedAt` and `nextReviewDate`
- `verificationStatus` (`verified`, `pending_review`, `unverified`, `stale`, `superseded`, `conflicting`, `incomplete`, `unavailable`)
- `guidanceKind` (`verified_source` vs `general_guidance`)
- `version`, `reviewerNotes`, `conflictNote`, and `amendmentHistory`

### Verified Sources Referenced (from repo dataset verified 2026-12-07)

| Source | Authority | URL | Status |
| --- | --- | --- | --- |
| PMUY Portal (footer helplines: 1906, 14428, 14438) | MoPNG / PMUY | `https://www.pmuy.gov.in/` | `pending_review` |
| PMUY FAQ (Q17, Q22, Q33: `1800 266 6696`, Q34: Aadhaar/NPCI check, Help: `1800 233 3555`) | MoPNG / PMUY | `https://www.pmuy.gov.in/faq.html` | `pending_review` |
| PMUY e-KYC page (self face-based e-KYC via official OMC app + Aadhaar FaceRD) | MoPNG / PMUY | `https://www.pmuy.gov.in/e-kyc.html` | `pending_review` |
| PIB Release (8 Aug 2025, PRID 2154117 — FY 2025-26: 9 refills) | PIB / Union Cabinet | `https://www.pib.gov.in/PressReleasePage.aspx?PRID=2154117&reg=48&lang=2` | `superseded` |
| PIB Release (7 Jun 2026, PRID 2269944 — first 4 refills/year) | PIB / MoPNG | `https://www.pib.gov.in/PressReleasePage.aspx?PRID=2269944&reg=48&lang=1` | `conflicting` |

### Explicitly Unpopulated / Unavailable Layers

- PAHAL / DBTL portal page, IOCL (Indane), BPCL (Bharatgas), and HPCL (HP Gas) agency form pages were not audited during the 2026-12-07 verification pass and are flagged `unavailable`.
- State/UT, district, and municipal rules are kept separate and flagged `incomplete` or `unavailable` until official local circulars are verified.

## Privacy & Data Minimization

Never request, store, log, or commit passwords, OTPs, DAC delivery codes, full Aadhaar/PAN numbers, 17-digit LPG IDs, bank account numbers, IFSC codes, UPI IDs, personal mobile numbers, or personal emails.

`privacy.js` automatically detects and redacts those patterns in user-entered chronology notes, reviewer notes, local draft saves, and printable/copyable summaries while preserving published official helplines (`1906`, `112`, `14428`, `14438`, `1800 233 3555`, `1800 266 6696`).

## Maintainer Review Procedure

1. Open the canonical official `https://` source page directly.
2. Confirm issuing authority, jurisdiction level, publication/effective date, and whether an earlier record is superseded or conflicting.
3. Update `catalog.js` with a fresh `lastVerifiedAt`, `nextReviewDate` (default review window: 90 days), and append an entry to `amendmentHistory` instead of overwriting prior history.
4. Keep `general_guidance` items clearly distinct from `verified_source` records.
5. Run the unit, integration, SSR, lint, security lint, and build checks below before submitting changes.

## Verification Commands

```bash
npx vitest run src/features/lpgDeliverySubsidyGuide
npm run lint:security
npx eslint src/features/lpgDeliverySubsidyGuide src/components/RouteMetadata.jsx
npm run build
```
