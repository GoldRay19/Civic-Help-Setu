# Government Service Portal Outage & Offline Application Alternatives (`#7308`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/portal-outage-offline-alternatives`
  - Registry file: [`src/learn/routes/portal-outage-offline-alternatives.js`](../src/learn/routes/portal-outage-offline-alternatives.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving `src/App.jsx`, `Navbar.jsx`, and other shared files untouched).
- **Complements (without modifying):** `/portal-outage-directory` (`#6135` — portal outage advisory board).
- **Feature directory:** [`src/features/portalOutageOfflineAlternatives/`](../src/features/portalOutageOfflineAlternatives/)
  - `schema.js` — Strict enums, ISO calendar date validators (`isValidIsoDate`), expiry ordering checks, and record/routing/follow-up/correction validators requiring official source URL, jurisdiction, `lastVerifiedDate`, and `expiryDate` before marking an entry `verified`.
  - `privacy.js` — PII/credential detection & redaction (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), official HTTPS government domain checks (reusing `isValidOfficialUrl` from `src/services/civicServiceOutageDirectoryService.js`), and OWASP CSV formula-injection neutralization.
  - `catalog.js` — Source-attributed directory of official offline counters, assisted service centres (CSC, e-Sevai, Grama One/Karnataka One/Bengaluru One, e-Mitra, BSK, Jan Seva Kendra), helpdesk routes, written/postal procedures, state profiles, evidence checklist, follow-up escalation ladder, and transparent edge-case examples (`expired`, `conflicting`, `unavailable`, `missing`, `superseded`).
  - `engine.js` — Pure logic for freshness/expiry evaluation, jurisdiction-aware routing, duplicate/conflict detection, sanitized JSON/CSV export, printable summary text, local note & follow-up creation, and role-gated administrator publish/amendment flows (reusing `accessControl.js` permission `availabilityNotices.manage`).
  - `storage.js` — Offline-first `localStorage` persistence with pre-save redaction, corrupt-JSON recovery, and SSR/Node fallback.
  - `translations.js` — Bilingual UI strings (`en`, `hi` with English fallback) and plain-language glossary.
  - `WorkspacePanels.jsx` — Accessible UI panels for Route Finder, Verified Directory, Document Checklist & Notes, Follow-Up Steps & Escalation Ladder, Administrator Maintenance & Sanitized Gap Reporter, and Glossary.
  - `PortalOutageOfflineAlternatives.jsx` — Responsive, keyboard-navigable workspace reusing `StandardPageHeader`, `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), `useOptionalAuth`, and `fillTextPrintWindow`.
  - `workspace.css` — Mobile-first, high-contrast styles with `:focus-visible`, 44px minimum touch targets, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Reused Existing Modules (Unmodified)
- `src/services/civicServiceOutageDirectoryService.js` (`isValidOfficialUrl`, `OUTAGE_SERVICE_DISCLAIMER`, `INCIDENT_TIER`, `INCIDENT_STATUS`)
- `src/services/serviceAvailabilityNoticeService.js` (`NOTICE_TIME_ZONE_LABEL`)
- `src/services/accessControl.js` (`can`, `requirePermission`, `actorLabel` — permission `availabilityNotices.manage`)
- `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`)
- `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`, `safeTelHref`)
- `src/utils/printHtml.js` (`fillTextPrintWindow`, `PETITION_PRINT_BODY_STYLE`)
- `src/components/common/StandardPageHeader.jsx`, `src/components/common/AsyncStatePanel.jsx`, `src/context/AuthContext.jsx` (`useOptionalAuth`)

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with any government authority, does not guarantee outcomes, and never submits applications on a user's behalf.
2. **No live portal status integration:** This tool does not ping, probe, or monitor government portals. `lastVerifiedDate` records when a human reviewer last verified the official source link, never live uptime.
3. **No invented fees, deadlines, phone numbers, or addresses:** Local fees, processing timelines, office street addresses, and helpline numbers are not hardcoded or fabricated; records explicitly direct users to confirm current schedules at the linked `.gov.in` / `.nic.in` source.
4. **Transparent edge-case records:** Four entries in `catalog.js` carry `dataKind: 'illustrative_edge_case'` (`alt-edge-mh-expired`, `alt-edge-up-conflict-a`, `alt-edge-up-conflict-b`, `alt-edge-mcd-unavailable`, `alt-edge-pmc-missing`) plus one `superseded` history entry (`alt-agency-uidai-ask-v1`) so citizens and reviewers can see how expired, conflicting, unavailable, missing, and superseded states are handled openly.
5. **Client-side maintenance scope:** Browser `localStorage` persistence and `accessControl.js` checks protect against accidental UI-only mutations and demo workflows. Shared multi-user production data maintenance requires backend/Firestore enforcement.
6. **Privacy & data minimization:** Notes, follow-up summaries, exports, and audit logs redact credentials, OTPs, Aadhaar/PAN-like numbers, bank accounts, IFSC codes, application reference IDs, emails, and mobile numbers automatically.

## Update & Maintenance Procedures
1. **Quarterly review cycle (90 days):** Open the **Admin Maintenance** tab to review entries listed under *Entries requiring maintainer attention* (`expired`, `expiring_soon`, `stale`, `conflicting`, `missing`, `unavailable`).
2. **Official domains only:** Only HTTPS URLs on `.gov.in`, `.nic.in`, `.gov`, `.tnega.org`, or `.org.in` pass verification checks for `verified` entries.
3. **Mandatory expiry dates:** Every published `verified` entry must specify both `lastVerifiedDate` and a strictly later `expiryDate` (`YYYY-MM-DD`).
4. **Preserve version lineage:** Never overwrite published entries in place. Use **Re-verify & amend existing record** with a clear `amendmentReason`; the prior version is kept as `superseded` with `supersededById`.
5. **Citizens & contributors:** Non-admin visitors can use the sanitized correction-draft builder on the **Admin Maintenance** tab to prepare a privacy-safe markdown report for issue submission.
6. **Verify before merging:** Run unit tests, component tests, SSR test, ESLint, security lint, and production build after any catalog or rule change.

## Official Sources Reviewed (`2026-12-29`)
- National Government Services Portal: `https://services.india.gov.in/`
- Common Service Centres (CSC): `https://csc.gov.in/`
- UIDAI & Appointment Portal: `https://uidai.gov.in/`, `https://appointments.uidai.gov.in/`
- Parivahan Sewa (MoRTH): `https://parivahan.gov.in/`
- Passport Seva (MEA): `https://passportindia.gov.in/`
- CPGRAMS (DARPG): `https://pgportal.gov.in/`
- RTI Online & India Code: `https://rtionline.gov.in/`, `https://www.indiacode.nic.in/`
- State/Municipal Portals: Aaple Sarkar (`aaplesarkar.mahaonline.gov.in`), UP e-District (`edistrict.up.gov.in`), Tamil Nadu e-Sevai (`tnesevai.tn.gov.in`), Delhi e-District (`edistrict.delhigovt.nic.in`), Seva Sindhu (`sevasindhu.karnataka.gov.in`), e-Mitra (`emitra.rajasthan.gov.in`), WB e-District (`edistrict.wb.gov.in`), Digital Gujarat (`digitalgujarat.gov.in`), MCD (`mcdonline.nic.in`), PMC (`pmc.gov.in`).

## Verification Commands
```bash
npx vitest run src/features/portalOutageOfflineAlternatives src/learn/LearnRoutes.test.jsx
npx eslint src/features/portalOutageOfflineAlternatives src/learn/routes/portal-outage-offline-alternatives.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/portalOutageOfflineAlternatives src/learn/routes/portal-outage-offline-alternatives.js
npm run build
```
