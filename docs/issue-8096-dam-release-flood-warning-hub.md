# Dam Release & Downstream Flood Warning Public Information Hub (`#8096`)

- **Issue:** `#8096` (`[NSOC26][level3][feature] Dam release and downstream flood warning public information hub`)
- **Route:** `/learn/dam-release-flood-warning-hub` (auto-discovered by `src/learn/LearnRoutes.jsx`)
- **Feature directory:** `src/features/damReleaseFloodWarningHub/`
- **Route file:** [`src/learn/routes/dam-release-flood-warning-hub.js`](../src/learn/routes/dam-release-flood-warning-hub.js)

No pre-existing application shell files (`src/App.jsx`, `src/components/Navbar.jsx`, etc.) were modified.

## Purpose & Non-Goals

This hub organises links to officially published dam-release portals, downstream flood advisory channels, standard national control-room contact formats, notice expiry/revision tracking, and multilingual plain-language evacuation guidance (`en`, `hi`, `bn`, `ta`).

It is **not** a forecasting engine, hydrology service, warning authority, or emergency dispatch system. All warnings, gate-release decisions, and evacuation orders come solely from competent authorities (District Magistrate / DDMA, SDMA, CWC, and NDMA SACHET).

## Source Ownership & Default Zero-Fabrication Behavior

- **Default official view:** Shows zero fabricated live dam-release records. Because this static client-side site has no live government API feed connected, the notices panel displays an honest empty / unavailable-live-feed state and directs citizens to verified official portals and emergency helpline formats (`112`, `1070`, `1077` — explicitly marked to confirm local availability).
- **Authoritative portal directory (`sources.js`):** Every non-null `sourceUrl` uses credential-free HTTPS on an allowlisted government/regulator domain (`ALLOWED_OFFICIAL_HOSTS` in `privacy.js`) already referenced in this repository. Each entry records `jurisdiction`, `authority`, `sourceStatus` (`available`, `partial`, `unavailable`), and `lastVerifiedDate`.
- **District honesty policy:** District-specific phone numbers, officer names, shelter addresses, and timelines are not invented. States without a verified HTTPS portal in this repository (e.g., Madhya Pradesh) are marked `unavailable` with `sourceUrl: null`.
- **Illustrative scenario mode (demo/testing only):** Clearly labeled fixture records (`isIllustrative: true`) are hidden behind an explicit button (**Load illustrative scenarios (demo only)**) and display a persistent warning banner. They exercise active/revised/superseded/withdrawn/expired lifecycles, stale releases, inter-state basin overlaps, duplicate dam names (`DAM-MH-KRI-01` vs `DAM-KA-KRI-02`), contradictory notices (flagging conflict without choosing a winner), unavailable sources, public-release gating, and sensitive-detail redaction.

## Freshness, Expiry & Conflict Rules

Defined in `schema.js` and evaluated in `noticeEngine.js`:

| Category | Aging threshold | Stale threshold |
|---|---|---|
| `dam_release_notice` | 1 day | 2 days |
| `downstream_flood_advisory` | 1 day | 3 days |
| `evacuation_guidance` | 2 days | 7 days |
| `official_portal` | 30 days | 90 days |

- **Expired notices:** `expiresAt < referenceDate` (or status `expired`) are never treated as current guidance.
- **Withdrawn & superseded notices:** Retained visibly with `withdrawalReason` or `supersededByNoticeId` and traceable via `buildRevisionChain()`.
- **Contradictory notices:** Active/revised notices sharing either the same `damId` or an overlapping downstream district while disagreeing on `evacuationRequired`, `alertLevel`, or (for the same dam) `releaseStatus` trigger a prominent conflict warning advising direct verification with `1077` / `112` / NDMA SACHET. No automatic winner is picked.

## Privacy, Offline Storage & Operational Security

Implemented in `privacy.js` and `storage.js`, reusing `src/utils/safeContent.js` and `src/utils/dataMinimization.js`:

- **Public-release gate:** Excludes any record unless `publicReleaseApproved === true`, `approvalStatus === 'approved_for_public_release'`, and `restricted !== true`.
- **Infrastructure & PII redaction:** Strips SCADA/PLC/RTU/telemetry credentials, structural defect/seepage coordinates, breach/failure thresholds, internal inspection codes, security blind spots, Aadhaar/VID, PAN, emails, personal mobile numbers, UPI IDs, IFSC codes, vehicle plates, labeled names, HTML tags, and control characters.
- **Helpline allowlist:** Allows only 3–6 digit national codes (`112`, `1070`, `1077`) or `1800` toll-free format for `tel:` links.
- **Offline cache (`chs_dam_release_flood_hub_v1`):** Memory-only until the user clicks **Save offline snapshot to this device**. Stores only minimized, redacted public metadata and non-sensitive selections. Recovers cleanly from missing storage, blocked storage, corrupted JSON, schema mismatches, and `QuotaExceededError`. Supports plain-text download and `@media print` summary cards.
- **Local correction drafts:** The **Report Outdated Info** panel generates a local-only draft (`isPublicView: false`) with automatic PII/infrastructure redaction and allowlisted HTTPS validation; nothing is sent to a server.

## Maintainer Update Process

1. Verify target portal URLs directly over HTTPS and confirm issuing authority ownership.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `sourceStatus`, and `scopeNote` in `src/features/damReleaseFloodWarningHub/sources.js` (set `sourceUrl: null` and `sourceStatus: 'unavailable'` whenever HTTPS or availability cannot be confirmed).
3. Add new hosts to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official domain ownership.
4. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted snapshot shape changes) in `schema.js`.
5. Run all verification commands below.

## Limitations

- No live CWC, NDMA SACHET, or state reservoir API feed is integrated; citizens must check official portals directly for active releases.
- Online/offline detection reflects browser `navigator.onLine` status and cannot verify whether an upstream government portal is reachable.
- Standard `1070` / `1077` short codes vary in local availability and routing; always verify on the relevant state or district `.nic.in` portal.
- Static translations cover `en`, `hi`, `bn`, and `ta`; official linked government orders may only be published in English or the regional state language.

## Verification Commands

```bash
npx vitest run src/features/damReleaseFloodWarningHub src/learn/LearnRoutes.test.jsx
npx eslint src/features/damReleaseFloodWarningHub src/learn/routes/dam-release-flood-warning-hub.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/damReleaseFloodWarningHub src/learn/routes/dam-release-flood-warning-hub.js
npm run build
```
