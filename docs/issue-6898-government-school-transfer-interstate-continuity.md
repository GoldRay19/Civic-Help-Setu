# Government School Transfer and Inter-State Student Record Continuity

Issue: #6898 / #6918 (hardening)  
Route: `/learn/government-school-transfer-interstate-continuity`  
Scope: **Information and navigation aid only** — Civic Help Setu is not a government authority, does not process or approve transfers, does not issue legal determinations, is not an emergency dispatch system, and does not guarantee admission, seat availability, or eligibility.

## Architecture & File Map

The feature is fully self-contained and auto-discovered by `src/learn/LearnRoutes.jsx`, so no shared core files (`src/App.jsx`, `api/`, `package.json`) are modified:

| File | Responsibility |
| --- | --- |
| `src/learn/routes/government-school-transfer-interstate-continuity.js` | Route registration under `/learn/government-school-transfer-interstate-continuity`. |
| `src/features/govtSchoolTransferContinuity/schemas.js` | Authority tiers, freshness statuses, 180-day threshold, ISO date & HTTPS allowlist validation, and workflow input validation. |
| `src/features/govtSchoolTransferContinuity/privacy.js` | Sensitive-data detection/redaction (never echoing secrets), allowlisted local-only correction-report projection, and redacted packet builder. |
| `src/features/govtSchoolTransferContinuity/catalog.js` | Official-source catalog across Central, State/UT, District/Block, and Local-Body tiers, state profiles (plus transparent unmapped fallback), options, and status explanations. |
| `src/features/govtSchoolTransferContinuity/workflowEngine.js` | Pure deterministic resolver for the 4-tier authority chain, tailored documents, process stages, status advisory, safe escalations, data-quality alerts, and source filtering. |
| `src/features/govtSchoolTransferContinuity/storage.js` | Session-only default state, opt-in `localStorage` persistence with disk-level PII scrubbing, corrupt-payload recovery, and quota fallback. |
| `src/features/govtSchoolTransferContinuity/WorkflowPanels.jsx` | Reusable accessible UI panels (`WorkspaceErrorBoundary`, `FreshnessBadge`, `SourceMetaInline`, authority matrix, process/status/escalation, document checklist, source registry, packet & correction drafts). |
| `src/features/govtSchoolTransferContinuity/GovtSchoolTransferContinuity.jsx` | Main workspace with keyboard-navigable tabs, validation, loading, empty, offline, and error states. |
| `src/features/govtSchoolTransferContinuity/workspace.css` | Responsive, theme-aware CSS with 44px touch targets, focus indicators, reduced-motion, and print styles. |

## Client-Side Data Flow

No personal data or form draft is transmitted to any backend server.

```mermaid
flowchart TD
    A["Resident selects non-sensitive scenario (scope, origin/destination State/UT, management, grade stage, TC status)"] --> B["schemas.js validateWorkflowInput()"]
    B --> C["workflowEngine.js evaluateTransferWorkflow()"]
    C --> D["4-Tier Authority Chain + Documents + Stages + Escalations + Alerts"]
    D --> E["Point-of-use SourceMetaInline (authority, geography, version, last-verified, freshness badge, HTTPS link)"]
    A --> F["Optional reminder note / Correction draft"]
    F --> G["privacy.js scanForSensitiveData() & allowlist projection"]
    G -->|Blocked PII| H["Field alert without echoing sensitive value"]
    G -->|Public-safe| I["Redacted packet preview (.txt/copy/print) & Local Draft Only"]
    D --> J["storage.js: Session memory (default) OR opt-in localStorage (redacted)"]
```

### Privacy Safeguards

- **Session-only by default:** No data is written to `localStorage` unless the user explicitly enables *"Remember non-sensitive draft on this device"*.
- **Zero backend upload:** There are no API calls or public submission endpoints.
- **No secret echoing:** When `scanForSensitiveData()` flags Aadhaar/12-digit IDs, APAAR/PEN/roll numbers, phone numbers, emails, PAN, IFSC, bank accounts, voter IDs, passports, DOB phrases, or OTP/passwords, validation messages report only the category label — never the entered value.
- **Disk-level redaction & export scrubbing:** Both `saveWorkspaceState()` (opt-in `localStorage`) and `buildSafePacketText()` redact blocking sensitive patterns before writing or exporting; `storage.js` also re-sanitizes `correctionDrafts` (including `.gov.in` / `.nic.in` / `.edu.in` / `.ac.in` URL checks and redaction) on both save and load.
- **Student-name & phone coverage:** `scanForSensitiveData()` blocks labelled minor/student names and dashed/dotted/0-prefixed Indian phone formats while requiring digits in labelled student/PEN IDs to prevent false positives on ordinary prose (such as `"the pen is broken"`).
- **Local-only correction drafts:** `buildPublicSafeCorrectionReport()` applies a strict allowlist of fields, rejects non-official URLs outside `.gov.in` / `.nic.in` / `.edu.in` / `.ac.in`, stamps `visibility: 'local_draft_only'` and `published: false`, surfaces non-blocking date review warnings on saved draft cards, and drops any unexpected keys.
- **Accessible focus & feedback handoff:** Clicking **Flag issue** gives every button a unique accessible name and moves focus to the correction source selector; clearing the session also resets draft form inputs; packet and correction actions report status inline within their respective cards; and warning hints use theme-aware `.gstc-warn-text` contrast for light and dark modes.

## Jurisdiction & Authority Tier Model

1. **Central / National (`central`)** — RTE Act 2009 Sec. 5(3) (Classes I–VIII only), DSEL, UDISE+, DigiLocker Rule 9A, Samagra Shiksha, CBSE, KVS, NVS (flagged `unavailable` until primary circular URL is verified), NIOS, CPGRAMS (central authorities only), Central RTI Online, NCPCR e-Baal Nidan, and National Services Portal.
2. **State / UT (`state`)** — Mapped portals for Delhi, Maharashtra (with explicit countersignature conflict notice), Tamil Nadu, Karnataka, Rajasthan, Uttar Pradesh (`stale`), West Bengal (`stale`), and Bihar (`incomplete`). All remaining States/UTs from `INDIAN_STATES_AND_UTS` fall back transparently to `state-other-ut-gap` (`incomplete`). Inter-state scenarios display Origin and Destination profiles side-by-side.
3. **District / Block (`district`)** — DEO / DIOS / BSA (`incomplete` — local office timings/forms vary) and BEO / BRC (`unavailable` — no unified national URL).
4. **Local Body & School Level (`local_body`)** — Municipal Corporation/Council Education Wings (`unavailable`), Zilla Parishad / Panchayat Samiti (`unavailable`), and School Management Committee / Head-Teacher (`incomplete`).

## Source Metadata Schema & Maintenance Playbook

Every record in `OFFICIAL_SOURCE_RECORDS` carries:
- `id`, `title`, `issuingAuthority`, `authorityLevel`
- `applicableGeography`, `ruleVersion`, `states`
- `status`: `verified` | `stale` | `conflicting` | `incomplete` | `unavailable` | `superseded`
- `sourceUrl` (validated `https://` official domain or `null` when unavailable)
- `lastVerified` (`YYYY-MM-DD` real calendar date or `null`)
- `summary`, `caveat`, and `amendmentHistory`

### Freshness Threshold & Status Rules

- **Verified:** Valid HTTPS link, valid `lastVerified` date within **180 days** of the reference date (`2026-12-30`).
- **Outdated / Stale:** `lastVerified` older than **180 days** (automatically promoted by `computeFreshnessStatus()` even if a record was originally tagged `verified`).
- **Conflicting Notices:** Official guidance disagrees with local practice; displays `conflictSummary` at point of use.
- **Incomplete Metadata:** Missing circular pin, missing `lastVerified` date, future-dated entry, or unindexed State/UT fallback.
- **Source Unavailable:** `sourceUrl: null` or no unified online source (directs residents to confirm locally).
- **Superseded Version:** Retained in history and linked to `supersededBy` so amendments remain auditable.

### How Maintainers Update Sources

1. **Review cadence:** Re-check `verified` portal records every 90–180 days; prioritize `stale`, `conflicting`, and `incomplete` entries ahead of academic session transitions (March–June).
2. **Never fabricate facts:** Do not invent URLs, circular numbers, fees, phone numbers, or SLA days. Use `sourceUrl: null` and `status: 'unavailable'` or `'incomplete'` when a primary source cannot be confirmed.
3. **Preserve version history:** When replacing a citation or notice, keep the older rule as `status: 'superseded'` (with `supersededBy`) or record the change in `amendmentHistory` with date, version, and reason.
4. **Adding a State/UT profile:** Add the verified source entry in `OFFICIAL_SOURCE_RECORDS`, add the State entry to `STATE_PROFILES`, and run the test suite to verify schema, URL safety, and workflow resolution.

## Correction Reporting Process

Residents and contributors who spot outdated circulars, moved links, conflicting local practices, or accessibility barriers can:
1. Click **Flag issue** beside any source record (or open tab **5. Packet & Corrections**).
2. Select the issue category, enter **general geography only** (e.g., district/municipal area), describe the discrepancy without student names or IDs, and optionally attach an updated `https://` official URL (`.gov.in`, `.nic.in`, `.edu.in`, or `.ac.in`).
3. Validate and save the draft locally. The draft is **never published automatically** — maintainers review public GitHub issues/PRs containing strictly non-personal official source references.

## Verification Commands

```bash
npx vitest run src/features/govtSchoolTransferContinuity/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/govtSchoolTransferContinuity/ src/learn/routes/government-school-transfer-interstate-continuity.js
npm run lint:security
npm run contracts:check
npm run build
```
