# Public Distribution System Portability and Ration Entitlement Dispute Assistant (#6874)

## Scope & Non-Goals

This feature adds a standalone, jurisdiction-aware learning and navigation workspace at:

- **Route:** `/learn/pds-portability-ration-entitlement-dispute-assistant`
- **Auto-discovered route entry:** `src/learn/routes/pds-portability-ration-entitlement-dispute-assistant.js`

It is strictly an **information and navigation aid** — it is **not** a government service, legal determination, emergency dispatch system, live transaction checker, or guarantee of eligibility, ration delivery, Food Security Allowance payout, or grievance outcome. Existing routes (such as `/ration-entitlement-dispute` and `/one-nation-one-ration-card-portability`) are left untouched.

## Files Added

Only new, scoped files were added for this issue:

- `src/learn/routes/pds-portability-ration-entitlement-dispute-assistant.js`
- `src/features/pdsPortabilityRationDisputeAssistant/schema.js`
- `src/features/pdsPortabilityRationDisputeAssistant/catalog.js`
- `src/features/pdsPortabilityRationDisputeAssistant/privacy.js`
- `src/features/pdsPortabilityRationDisputeAssistant/engine.js`
- `src/features/pdsPortabilityRationDisputeAssistant/storage.js`
- `src/features/pdsPortabilityRationDisputeAssistant/translations.js`
- `src/features/pdsPortabilityRationDisputeAssistant/WorkspacePanels.jsx`
- `src/features/pdsPortabilityRationDisputeAssistant/PdsPortabilityRationDisputeAssistant.jsx`
- `src/features/pdsPortabilityRationDisputeAssistant/workspace.css`
- `src/features/pdsPortabilityRationDisputeAssistant/engineAndPrivacy.test.js`
- `src/features/pdsPortabilityRationDisputeAssistant/PdsPortabilityRationDisputeAssistant.test.jsx`
- `src/features/pdsPortabilityRationDisputeAssistant/PdsPortabilityRationDisputeAssistant.ssr.test.jsx`
- `docs/issue-6874-pds-portability-ration-entitlement-dispute-assistant.md`

## Data Flow & Privacy Safeguards

1. **Zero server transmission:** All interactions happen client-side. Nothing typed by the user is sent to Civic Help Setu servers or external APIs.
2. **Consent-gated local storage (`chs_pds_portability_dispute_assistant_v1`):**
   - By default, `consentToStoreLocally` is `false`; checklist state, private drafts, and correction notes remain strictly in page memory and clear on reload.
   - Browser `localStorage` is written **only** after the user explicitly opts in, and toggling opt-in off immediately deletes the saved `localStorage` key.
   - Corrupt JSON, outdated `schemaVersion`, and storage quota failures recover gracefully to an empty in-memory state.
3. **Automatic minimization & redaction (`privacy.js`):**
   - Real-time warning and pre-save/pre-export redaction for email addresses, UPI IDs, PAN, IFSC, OTP/PIN/passwords, 12-digit Aadhaar-like numbers, ration card IDs, bank account numbers, phone numbers, and ASCII control characters.
   - Official complaint references are masked to the last 4 alphanumeric characters (`****1234`).
   - CSV exports neutralize spreadsheet formula injection prefixes (`=`, `+`, `-`, `@`, leading whitespace/tab/CR) per CWE-1236.
4. **Public-view isolation:**
   - Every private draft is stamped and sanitized with `isPublicView: false`, `officiallyConfirmed: false`, and `submittedToGovernment: false`.
   - Every correction report draft is stamped with `submittedToServer: false` and `isPublicView: false`.
   - `projectPublicSourceRecord()` structurally drops any object carrying private flags so user submissions can never appear in the public source directory or workflow views.

## Jurisdiction Coverage & Source Maintenance

- **Multi-tier authority mapping:** Central (DFPD / NFSA / IM-PDS / CPGRAMS / RTI / NCH scope boundary), Home State/UT vs Destination State/UT (for inter-state ONORC portability), District / Rationing Zone (DGRO under NFSA Sec 15, State Food Commission appeals under Sec 16, Mumbai Controller of Rationing vs DSO), Local-Body (Vigilance Committees under Sec 29), and FPS Counter obligations.
- **Representative State/UT profiles:** Maharashtra (incl. Mumbai–Thane Controller of Rationing), Karnataka (Anna Bhagya + legacy `ahara.kar.nic.in` conflict note), Tamil Nadu (universal smart-card PDS distinct from central-only quotas), Uttar Pradesh, NCT of Delhi (Circle Offices + Smart PDS transition conflict note), Bihar, West Bengal (Khadya Sathi), Rajasthan (Sampark), Kerala (PG-CSD), Gujarat (PGRS), plus an explicit `OTHER` fallback pointing to the DFPD/NFSA State directory without applying another State’s rules.
- **Official-URL allowlist:** Every link is validated to be strictly `https://` on an explicitly allowlisted `.gov.in` or `.nic.in` host with no embedded credentials.
- **Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS`):**
  - Portability / e-PoS portals (`portability_portal`): aging > 20 days, outdated > 35 days
  - Grievance portals (`grievance_portal`): aging > 45 days, outdated > 90 days
  - Helpline notices (`helpline_notice`): aging > 60 days, outdated > 120 days
  - Statutory frameworks (`statutory_framework`): aging > 120 days, outdated > 180 days
  - Local directories (`local_directory`): aging > 30 days, outdated > 60 days
- **Honesty about uncertainty:** Gazette `publicationDate` values stay `null` where exact primary PDFs were not pinned. Incomplete (`partial`), conflicting (`conflicting`), outdated (`outdated`), unavailable (`unavailable` — e.g., DGRO district rosters & Vigilance Committee rosters), and out-of-scope (`out_of_scope` — NCH) entries are surfaced explicitly.

### How Maintainers Update Sources

1. Re-verify target URLs directly on `.gov.in` / `.nic.in` portals and confirm active HTTPS redirects.
2. Update `lastVerifiedDate` (ISO `YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only if verified from a primary gazette/circular PDF).
3. Record any portal migration or contradictory notice in `conflictOrGapNote` and set `verificationStatus` appropriately (`verified`, `partial`, `conflicting`, `outdated`, `unavailable`, or `out_of_scope`).
4. Update `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only for vetted official government domains.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted draft shape changes), then re-run unit, UI, SSR, lint, security lint, and build checks.

## How Users Report Incorrect Information

1. Open **Tab 2: Sources & Freshness**.
2. Use **Report incorrect or outdated information (local draft)** to select the `sourceId`, pick an issue category (`broken_or_moved_url`, `outdated_rule_or_notice`, `wrong_jurisdiction_authority`, `helpline_change`, `conflicting_official_circular`, or `accessibility_or_clarity`), and describe the discrepancy without personal IDs.
3. The draft is automatically redacted and saved locally (never silently transmitted). Copy the redacted note into a GitHub issue using the repository’s Incorrect Information template for maintainer verification.

## Verification Commands

```bash
npx vitest run src/features/pdsPortabilityRationDisputeAssistant/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/pdsPortabilityRationDisputeAssistant src/learn/routes/pds-portability-ration-entitlement-dispute-assistant.js
npm run lint:security
npm run build
```
