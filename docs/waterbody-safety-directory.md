# Public Waterbody Recreation Safety Notice & Seasonal Access Restriction Directory (#4903)

## 1. Existing Codebase Audit & Domain Boundaries
Before implementing Issue `#4903`, existing water-related workspaces in Civic Help Setu were audited:
- `src/pages/WaterbodyRestorationWorkspace.jsx` (`#1442`) tracks restoration work plans and engineering milestones (inlet cleanup, desilting, water testing, boundary protection).
- `src/components/wetlands/WetlandReview.jsx` (`#3845`) handles wetland inventory boundary comparisons and source review queues.
- `src/pages/PublicFerryDisruptionBoardPage.jsx` tracks commuter ferry transit disruptions rather than multi-authority lakefront, bathing, boating, angling, or ghat recreation restrictions.
- `src/pages/WaterQualityRegister.jsx` (`#754`) and `src/pages/WaterNoticesPage.jsx` (`#3838`) cover municipal drinking-water supply and tanker schedules.

**Conclusion:** Issue `#4903` introduces a dedicated multi-authority **Public Waterbody Recreation Safety Notice & Seasonal Access Restriction Directory** at `/waterbody-safety-directory` (with aliases `/waterbody-recreation-notices` and `/waterbody-access-restrictions`) and serverless API `/api/waterbody-safety-directory`, without modifying unrelated water modules.

## 2. Core Requirements & Guarantees
1. **Multi-Authority Site & Activity Mapping:**
   - Maps each public waterbody to its **jurisdiction**, **managing authorities** (municipal, irrigation/dam, forest/wildlife, tourism/boating, disaster management, water police), and **recreation activity types** (`bathing_swimming`, `boating_kayaking`, `lakefront_walking`, `fishing_recreation`, `ghat_ritual_access`, `water_sports`).
2. **Official Closure, Warning, Seasonal & Reopening Notices:**
   - Every notice carries `issuer` (authority name, department, jurisdiction), `effectivePeriod` (`effectiveFrom` and `effectiveUntil` or seasonal window), `issuedAt`, `lastVerifiedAt`, `noticeType` (`closure`, `warning`, `seasonal_restriction`, `reopening`, `advisory`), `severity`, `affectedActivities`, and `source` (`title`, `referenceNumber`, HTTPS `sourceUrl`).
3. **Supersession Detection & Preserved History:**
   - `detectSupersededNotices()` deterministically detects when a newer verified notice explicitly (`supersedesNoticeId`) or contextually (newer reopening, updated closure/warning on overlapping activities from a competent authority) supersedes an earlier notice.
   - Superseded notices are **never deleted or overwritten**; they remain preserved in chronological `noticeHistory` with `supersededBy`, `supersededAt`, and `supersededReason`.
   - Safety override guard: a local park/promenade reopening cannot silently supersede an active `immediate_danger` notice issued by a dam or disaster-management authority unless issued/revoked by that competent authority.
4. **Staleness Flagging (Never Silently Current):**
   - `evaluateNoticeFreshness()` marks notices as `expired_stale` (past `effectiveUntil`), `verification_stale` (exceeded `stalenessWindowDays` since `lastVerifiedAt`), or `unverified_source` (missing official source/date provenance).
   - If an activity has no fresh active notice and only stale/expired notices, its computed status becomes `unconfirmed_stale` (`Stale / Unconfirmed — Verify with authority`) and is **never** silently presented as `open` or `current`.
5. **Immediate Danger Emergency Guidance:**
   - Any active `immediate_danger` notice (e.g., spillway/dam discharge, flash flood, severe undertow, cyclone surge, toxic/electrocution hazard) triggers a prominent `role="alert"` Immediate Danger banner instructing users not to enter the water and linking directly to `112`, `1070`/`1078`, and verified site water-rescue/dam control-room contacts.
6. **Verified Accessibility, Facilities & Emergency Contacts:**
   - Accessibility attributes, public facilities, and local emergency contacts are displayed strictly with verification provenance (`verified_available`, `seasonal_only`, `not_available`, or `unverified`).
7. **Moderated Community Observations (Non-Official):**
   - Citizen observations are clearly marked `official: false` (`origin: 'community_observation'`) with a prominent non-official status notice, never alter official status automatically, pass strict zero-PII & sensitive-location validation, and require human moderator/admin review (`awaiting_verification` -> `approved` / `needs_correction` / `rejected` / `retired`) with hash-chained audit logging.
8. **Sensitive Ecological & Restricted Location Protection:**
   - Waterbodies flagged `ecologically_sensitive` or `restricted_security_zone` enforce `coordinatesRedacted: true` (`geoPrecision: 'zone_only'`), strip exact GPS/pin fields in public projections, and reject public submissions containing decimal lat/lng coordinates or micro-location nesting/spillway coordinates.

## 3. Permissions, Privacy & Storage
- **Public Visitor:** Browse sites, filter by jurisdiction/authority/activity, inspect activity restriction matrices, view superseded history and stale flags, submit PII-free official notice flags or community observations (queued `awaiting_verification`), and download non-PII safety briefs.
- **Signed-In Citizen:** Save consent-gated personal site watchlists and non-identifying visit checklists (`chs_waterbody_safety_directory_v1` locally, actor-isolated `wbsd-<sha256>` on server) and submit appeals.
- **Reviewer / Admin (`publicMetadata` + `PERMISSIONS['waterbodySafetyDirectory.review' | 'waterbodySafetyDirectory.audit']`):** Moderate official notice leads, source updates, and community observations; view hash-chained audit logs.
- **Migration & Rollback:** `migrateWaterbodySafetyState()` upgrades `chs-waterbody-safety/v0` -> `v1` and `rollbackWaterbodySafetyState()` safely restores `v0` snapshots without dropping watchlist or checklist state.
