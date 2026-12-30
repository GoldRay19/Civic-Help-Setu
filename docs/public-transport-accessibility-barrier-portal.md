# Public Transport Accessibility Audit and Barrier Resolution Portal (#6897, #6917)

Route: `/learn/public-transport-accessibility-barrier-portal`

## Scope and Non-Government Disclaimer

This module is an **information and navigation aid only**. Civic Help Setu does not operate transport services, receive or forward official grievances, approve accessibility retrofits, make legal determinations, dispatch emergency responders, or guarantee eligibility or outcomes.

For immediate life-safety hazards or injuries at a transit site, residents are instructed to call **112** or contact on-site station/police staff directly.

> This feature is registered via `src/learn/routes/public-transport-accessibility-barrier-portal.js` so `src/learn/LearnRoutes.jsx` discovers it automatically without modifying shared router files or earlier `#6857` assets.

## File Layout

| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-transport-accessibility-barrier-portal.js` | Lazy-loaded route definition discovered by `LearnRoutes.jsx`. |
| `src/features/publicTransportAccessibilityBarrierPortal/schema.js` | Constants, enums, storage key, 180-day freshness threshold, scope disclaimer, and default state factories. |
| `src/features/publicTransportAccessibilityBarrierPortal/catalog.js` | Verified Central/State/District/Local-Body sources, state profiles (Maharashtra, Karnataka, NCT of Delhi, Tamil Nadu, Kerala, plus an explicit incomplete fallback), process stages, document checklists, and conflict/staleness/incomplete/unavailable scenarios. |
| `src/features/publicTransportAccessibilityBarrierPortal/privacy.js` | Reuse of `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, transit-specific PII/ID redaction, HTTPS-only URL checks, query/fragment stripping, CSV formula-injection neutralization, and public-safe projection builder. |
| `src/features/publicTransportAccessibilityBarrierPortal/engine.js` | Pure domain logic for freshness scoring, 4-tier jurisdiction resolution, reliability alerts, tailored checklists, field-level draft validation, private vs redacted public exports, CSV generation, and correction-report formatting. |
| `src/features/publicTransportAccessibilityBarrierPortal/storage.js` | Offline-first `localStorage` persistence with schema guard, enum/tab/stage/checklist validation, pre-save sanitization, corrupt-JSON recovery, and in-memory fallback when browser storage is blocked or full. |
| `src/features/publicTransportAccessibilityBarrierPortal/PublicTransportAccessibilityBarrierPortal.jsx` | Main accessible workspace shell with roving-tabindex tabs, live-region announcements, offline/online listeners, loading/error/recovery states, and clear-session action. |
| `src/features/publicTransportAccessibilityBarrierPortal/WorkspacePanels.jsx` | Guided decision wizard, process stage accordion, document checklist, 4-tier authority cards, local draft form & export preview, source registry filter/search, and correction-report builder. |
| `src/features/publicTransportAccessibilityBarrierPortal/workspace.css` | Scoped responsive styles (`.ptabp-*`) using repo theme variables, dark/light contrast support, focus rings, `prefers-reduced-motion`, and print styles. |
| `engine.test.js`, `privacy.test.js`, `*.test.jsx`, `*.ssr.test.jsx` | Unit, edge-case, privacy, interactive UI, keyboard/AT, offline/loading/empty/error, and SSR tests. |

## Data Flow

All processing stays client-side in the user's browser; there are no backend writes, telemetry uploads, or automatic submissions to government portals.

```mermaid
flowchart LR
  User["Resident input (decisions, checklist, drafts)"] --> Engine["engine.js (pure routing, validation, freshness)"]
  Catalog["catalog.js (static verified + flagged source metadata)"] --> Engine
  User --> Privacy["privacy.js (redactBarrierText, safeHttpsUrl, public projection)"]
  Privacy --> Storage["storage.js (localStorage or memory fallback)"]
  Storage --> UI["Workspace UI (Workflow, Authorities, Drafts, Sources)"]
  Engine --> UI
  UI -->|"Manual copy / download"| Export["Private packet, redacted preview, CSV, or correction report"]
  UI -->|"User-initiated external link"| Official["Official .gov.in / .nic.in portals"]
```

### Privacy & Public-Exposure Safeguards

- Draft records are stamped `dataKind: 'local_draft_only'` and `publicSubmission: false`.
- Before saving to `localStorage` or rendering previews, `privacy.js` strips HTML/script tags, control characters, Aadhaar/PAN/voter/passport numbers, phone numbers, emails, OTPs, vehicle plates (including BH-series), dates of birth, IFSC/UPI handles, bank accounts, UDID/disability card IDs, PNR/ticket references, complaint/RTI references, house/flat numbers, and GPS coordinates.
- `buildExportSummary()` sanitizes draft inputs before generating either `public_redacted` or `private_local` packets so malformed dates or personal identifiers cannot leak into exported text.
- **Public-safe redacted preview** defaults to active and downgrades exact observation dates to `YYYY-MM`, omits private checklists, replaces redacted markers with `[detail removed]`, and explicitly labels output `NOT PUBLISHED AUTOMATICALLY`.
- Dynamic links pass through `safeHttpsUrl` (HTTPS only, no embedded credentials, no `javascript:`/`data:` schemes). Shareable/exported URLs strip query strings and hash fragments via `stripUrlForSharing`.
- CSV downloads neutralize OWASP formula-injection prefixes (`=`, `+`, `-`, `@`, tab, CR).

## Jurisdiction Variations

The workflow models all four administrative tiers:

1. **Local Body / Operator**: Municipal corporation/ULB engineering desks, bus depot managers, metro station desks, gram panchayat/block offices, contracted private operators, or Railway Station Masters.
2. **District / Divisional**: District Collector/DM, District Disability Nodal Officer, Regional Transport Authority (RTA/RTO), or Divisional Railway Manager (DRM) for Indian Railways.
3. **State / UT**: State Commissionerate for Persons with Disabilities (Maharashtra, Karnataka, Delhi GNCTD, Tamil Nadu, Kerala) and state transport/grievance portals, plus an explicit incomplete fallback for unindexed States/UTs.
4. **Central / National**: DEPwD (RPwD Rules & HG-2021), MoRTH (AIS-052 / AIS-153), Sugamya Bharat campaign, CCPD, RailMadad, CPGRAMS, and Central RTI Online.

## Source Maintenance & Freshness Lifecycle

Every source entry in `catalog.js` records:

- `issuingAuthority`
- `sourceUrl` (empty string if unavailable — never fabricated)
- `lastVerifiedDate` (`YYYY-MM-DD`)
- `applicableGeography`
- `ruleVersion`
- `declaredStatus` and `verificationNote`

`computeFreshnessState()` evaluates each entry against a 180-day threshold (`STALE_AFTER_DAYS = 180`) into five explicit states:

| Status | Trigger | User-facing behavior |
| --- | --- | --- |
| `verified` | Valid HTTPS URL, complete metadata, verified within 180 days, no conflict | Green `Verified` badge with verification age. |
| `outdated` | Verified >180 days ago or malformed date | Amber `Outdated` badge and stale-source warning banner. |
| `conflicting` | Contradictory notice/version declared (e.g., HG-2016 vs HG-2021) | Orange `Conflicting` badge recommending Gazette cross-check. |
| `incomplete` | Missing authority/geography fields, future date, or unindexed State/District URL | Slate `Incomplete` badge directing residents to official directories. |
| `unavailable` | No valid HTTPS official URL recorded | Slate `Unavailable` badge; link suppressed rather than guessing. |

### Maintenance Checklist for Contributors

1. Re-verify source URLs directly on official `.gov.in`, `.nic.in`, or statutory operator domains.
2. Update `lastVerifiedDate`, `ruleVersion`, `declaredStatus`, and `verificationNote` together in `catalog.js`.
3. Never delete historical conflict context without recording the superseding Gazette notification/version.
4. If a portal link breaks or changes without an official replacement, set `sourceUrl: ''` and `declaredStatus: 'unavailable'`.
5. Run the feature tests, `src/learn/LearnRoutes.test.jsx`, `eslint`, `npm run lint:security`, and `npm run build` before opening a PR.

## Correction Reporting

Residents or contributors who notice an outdated date, broken link, missing district/state detail, or conflicting rule notice can use **Sources & Corrections → Report an outdated, broken, or conflicting source**:

1. Select the source entry and issue type (`outdated`, `conflicting`, `incomplete`, or `unavailable`).
2. Add factual details (no personal info — free text is auto-scrubbed with `sanitizeCorrectionNote`).
3. Copy the prepared report text and open the repository's GitHub Issue form (`https://github.com/GoldRay19/Civic-Help-Setu/issues/new`).

This workflow never automatically submits issues or contacts government agencies.

## Hardening Notes (#6917)

- Persisted `activeTab`, `activeStageId`, answer enums, and `checkedDocumentIds` are validated and deduplicated on load/save so stale or tampered `localStorage` cannot leave an empty tabpanel or phantom checklist count.
- `city_bus_fleet` in Kerala routes the frontline operator card to `src_state_kl_rtc` with its transparent `outdated` warning instead of falling back to an unrelated `unavailable` municipal shelter record.
- Selecting `rural_block` with `metro_rapid_transit` raises an explicit boundary-check alert advising residents to confirm urban metro parcel vs rural feeder ownership.
- Redaction covers BH-series registration plates (`22 BH 1234 AA`) and date-of-birth patterns (`DOB: DD/MM/YYYY`), and `buildExportSummary()` sanitizes `observedDate` in private packets too.
- Mandatory privacy confirmation checkboxes expose `aria-describedby` links to their inline error text for assistive technologies, and `handleSaveDraft` re-validates drafts before persistence.
- `handleResetSession()` cancels any pending source-refresh timer, restores `referenceDate`, and updates `storageBackend` safely via `clearPortalState()`.
