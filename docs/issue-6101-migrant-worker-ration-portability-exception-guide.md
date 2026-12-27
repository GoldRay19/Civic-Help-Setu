# Migrant Worker Ration Portability Exception Resolution Guide (#6101)

## Overview & Reuse Decision

Before implementation, existing ration and portability modules were audited:

- `/one-nation-one-ration-card-portability` (`src/pages/OneNationOneRationCardPortabilityWorkspace.jsx`) — already registered in `src/App.jsx` and discoverable in `src/components/Navbar.jsx`, previously providing only a lightweight static form/checklist.
- `/ration-portability-troubleshooter` (`src/pages/RationPortabilityTroubleshooter.jsx`) — Issue #4738 checklist page.
- `/migrant-welfare-portability` (`src/pages/MigrantWelfarePortabilityPage.jsx`) — broad cross-scheme relocation workspace (ration, social security, BOCW boards).
- `/pds-epos-case-builder` (`src/features/pdsEposCase/PdsEposCaseBuilderWorkspace.jsx`) — general PDS ePoS/weighment/overcharge case builder.
- `/nfsa-ration-workspace` (`src/pages/NfsaRationWorkspace.jsx`) — NFSA quota auditor and DGRO petition drafter.

To avoid duplicate pages or route sprawl, this feature **extends** `src/pages/OneNationOneRationCardPortabilityWorkspace.jsx` by mounting a self-contained module at `src/features/rationPortabilityException/`.

## Files Added / Modified

- **Modified (minimal):**
  - `src/pages/OneNationOneRationCardPortabilityWorkspace.jsx` — mounts `<RationPortabilityExceptionGuide />`.
  - `src/services/sensitiveStorageGuardService.js` — registers consent-gated `chs_ration_portability_exception_v1` in `STORAGE_INVENTORY_ALLOWLIST`.
- **Added:**
  - `src/features/rationPortabilityException/catalog.js` — failure categories, FPS escalation ladder, official helplines, terminology glossary, multilingual-ready UI copy (`en`, `hi`, `bn`, `ta`), required/optional evidence items, and versioned public source records.
  - `src/features/rationPortabilityException/privacy.js` — reuses `safeHttpUrl` and `sanitizePlainText` from `src/utils/safeContent.js` for official URL validation, sensitive-data detection, and redaction.
  - `src/features/rationPortabilityException/engine.js` — validation, freshness/expiry/superseded/conflicting/incomplete/unavailable flagging, duplicate detection, strict jurisdiction separation, role-gated review using `resolveRole` from `src/services/roleService.js`, auditable amendment history, user-entered chronology, and printable summary builder.
  - `src/features/rationPortabilityException/storage.js` — consent-gated localStorage draft recovery with leak-guard integration and corrupt-JSON recovery.
  - `src/features/rationPortabilityException/RationPortabilityExceptionGuide.jsx` — accessible responsive UI with keyboard tabs, plain-language mode, low-bandwidth mode, offline/loading/empty/error/retry states, printable/TXT/JSON export, and role-gated maintainer audit view.
  - `src/features/rationPortabilityException/exceptionGuide.css` — theme-aware, high-contrast, reduced-motion, mobile responsive, and print styles.
  - Unit, integration, and SSR tests: `engine.test.js`, `RationPortabilityExceptionGuide.test.jsx`, `RationPortabilityExceptionGuide.ssr.test.jsx`.

## Sources & Freshness Policy

No new npm dependencies were added. Authoritative portals cited:

- `https://nfsa.gov.in/` (DFPD National Food Security Portal)
- `https://dfpd.gov.in/` (DFPD statutory orders archive)
- `https://impds.nic.in/` (IM-PDS ONORC portability platform)
- `https://nfsa.gov.in/portal/online_grievance_portal.aspx` (State grievance portal directory)
- `https://nfsa.gov.in/portal/toll_free_no.aspx` (Toll-free helpline directory; `1967` intentionally marked `conflicting` due to operator/State routing variance)
- `https://pgportal.gov.in/` (CPGRAMS central escalation)
- `https://mahafood.gov.in/`, `https://fcs.up.gov.in/`, `https://www.tnpds.gov.in/` (State examples)

Exact gazette `publicationDate` and `effectiveDate` values are intentionally left `null` where unverified from primary PDF archives. Individual district DGRO and municipal vigilance contacts are marked `unavailable` rather than hardcoded.

Freshness windows:

- High-volatility portals (IM-PDS, Annavitran, ePoS advisories): **30 days**
- State grievance portals & CPGRAMS: **60 days**
- Helplines, district, municipal, FPS agency notes: **90 days**
- Statutory framework portals: **180 days**

## Privacy & Security Guardrails

- Never collects passwords, OTPs, full Aadhaar numbers, full ration card numbers, bank account details, IFSC codes, UPI IDs, PAN, phone numbers, email addresses, or document uploads.
- Sensitive values are flagged in real time, redacted before adding to chronology/review logs or exports, and blocked from local draft persistence.
- Draft persistence is strictly opt-in (`consentRequired: true`) and clearable with one click.
- Public-record review controls require Clerk `publicMetadata.role === 'admin'` via `resolveRole`; email addresses and display names are never trusted.
- Note: Client-side review decisions update in-memory state only; persistent public-record publishing must be performed via a maintainer-reviewed backend/repository change.

## Rollback

Revert the feature commit or remove the `<RationPortabilityExceptionGuide />` mount from `src/pages/OneNationOneRationCardPortabilityWorkspace.jsx`. All existing pages and routes remain unaffected.
