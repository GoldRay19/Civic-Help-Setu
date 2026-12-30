# Groundwater Extraction Permission and Borewell Compliance Guide (#6896)

Route: `/learn/groundwater-borewell-compliance-guide`

> **Scope & non-affiliation:** Civic Help Setu is an independent information and navigation aid only. It does **not** issue groundwater NOCs, register borewells, determine legality or domestic exemptions, dispatch emergencies, or guarantee any eligibility or outcome. Always verify active rules and notices on the linked official `.gov.in` / `.nic.in` portals. For immediate open or collapsing borewell hazards, call **112**.

## Architecture and Files

Registered via the self-contained Learn route registry (`src/learn/LearnRoutes.jsx`) so **zero existing shared files** (`App.jsx`, `Navbar.jsx`, `package.json`, `api/`, `firebase/`) are modified:

- `src/learn/routes/groundwater-borewell-compliance-guide.js` — route registration.
- `src/features/groundwaterBorewellComplianceGuide/schema.js` — constants, HTTPS `.gov.in`/`.nic.in` URL allow-list (`isOfficialAuthorityUrl`), strict calendar date parsing, freshness classification (`verified` / `aging` / `stale` / `expired` / `unverified`), and 16 KB JSON draft schema validation with automatic checklist/stage reset when `sourceRuleVersion` changes.
- `src/features/groundwaterBorewellComplianceGuide/privacy.js` — data-minimization guards, sensitive-pattern detector (Aadhaar, PAN, IFSC, phone, email, JWT/API key/OTP/password, exact GPS coordinates, 8+ digit numeric IDs, house/survey/plot hints, HTML/script markup), plain-text summary builder (omitting private label & notes), JSON draft serializer, and sanitized correction-report preview builder.
- `src/features/groundwaterBorewellComplianceGuide/catalog.js` — grounded Central, State, District, and Local-Body source registry, states/districts catalog, process stages, document checklist groups, status explanations, and safe escalation paths.
- `src/features/groundwaterBorewellComplianceGuide/engine.js` — pure multi-tier jurisdiction router, URL/freshness enricher, conflict/incomplete/unavailable/outdated alert engine, dynamic checklist selector, and registry/status filters.
- `src/features/groundwaterBorewellComplianceGuide/storage.js` — opt-in local-only browser storage (`chs_groundwater_borewell_guide_v1`) with read/write sanitization, automatic session-memory fallback when storage is disabled or blocked, and one-click clearing.
- `src/features/groundwaterBorewellComplianceGuide/translations.js` — English and Hindi UI copy.
- `src/features/groundwaterBorewellComplianceGuide/GuidePanels.jsx` — accessible UI panels and point-of-use `SourceMetaStrip`.
- `src/features/groundwaterBorewellComplianceGuide/GroundwaterBorewellComplianceGuide.jsx` — main workspace with keyboard-navigable tabs, offline detection, loading/error/empty/validation states, and live screen-reader announcements.
- `src/features/groundwaterBorewellComplianceGuide/workspace.css` — responsive dark/light theme styles, 44px touch targets, reduced-motion, and print styles.

## Data Flow & Privacy Safeguards

```text
User selections / optional private notes / correction draft
  │
  ▼
privacy.js (control-char strip + sensitive-data blocker)
  │  └─ rejects Aadhaar, PAN, phone, email, IFSC, OTP/JWT/API keys,
  │     coordinates, 8+ digit IDs, house/survey hints, HTML/script tags
  ▼
engine.js (pure, offline-capable, read-only against catalog.js)
  │  ├─ Validates every URL via HTTPS .gov.in / .nic.in allow-list
  │  ├─ Computes freshness relative to referenceDate
  │  └─ Surfaces incomplete, conflicting, unavailable, and outdated notices
  ▼
storage.js (opt-in local-only persistence)
  │  ├─ Default: React session memory only (nothing written to browser storage)
  │  ├─ Opt-in: localStorage key `chs_groundwater_borewell_guide_v1` (sanitized on read & write)
  │  └─ Zero network POSTs, zero backend uploads, zero public submission feeds
  ▼
Optional user exports
  ├─ Safe summary (.txt): omits private label and free-text notes
  ├─ Private draft (.json): schema-versioned, unencrypted local file (16 KB import cap)
  └─ Correction draft (.txt): sanitized, private-local-draft-only preview
```

## Source Maintenance

Owner: **Civic Help Setu Water & Environment Content Maintainers**

- **Cadence:** Review quarterly, and immediately when CGWA/CGWB or a State Authority issues amended notifications, zone reclassifications, or portal migrations.
- **Official domain policy:** Every non-null `url` in `catalog.js` MUST pass `isOfficialAuthorityUrl` (HTTPS only, no credentials, host ending in `.gov.in` or `.nic.in`). Any entry whose official online link is unverified or non-digitized MUST set `url: null` and `availability: 'unavailable'` with an honest `dataGapNote`.
- **Rule versioning:** Increment `CATALOG_METADATA.ruleVersion` whenever rules, authority assignments, URLs, or effective dates change. Restoring an older offline JSON draft automatically resets checked checklist items and stage tracking to `stage_verify_jurisdiction` so residents re-verify against the updated rules.
- **Freshness thresholds:**
  - `verified`: `lastVerified` within 0–90 days of `referenceDate`
  - `aging`: 91–180 days since `lastVerified`
  - `stale`: >180 days since `lastVerified` (shown openly with warning — e.g., Rajasthan regional fallback entry)
  - `expired`: `validTo` is earlier than `referenceDate`
  - `unverified`: missing, malformed, or future `lastVerified` date
- **Conflicts & overlaps:** When a base notification and amendment coexist (e.g., CGWA `S.O. 3289(E)` and `S.O. 1509(E)`) or central/state authorities overlap (e.g., Maharashtra Bhu-Neer + GSDA), link both via `pairedSourceId`, set `hasConflict: true`, and preserve both records side by side. Keep prior revisions in Git history.

## Correction Reporting

1. Open the **Escalation & Report** tab and scroll to **Draft a private source-correction report**.
2. Select the affected catalog record, choose a correction category (`outdated_rule`, `broken_official_url`, `conflicting_notice`, `missing_local_body`, `wrong_authority`, or `accessibility_issue`), and describe only public-rule facts.
3. Confirm that no personal or sensitive identifiers are included. Sensitive patterns are automatically rejected inline.
4. Civic Help Setu saves the sanitized draft **locally only** and never posts it publicly or sends it over the network.
5. Download the sanitized `.txt` preview and share it through the repository's public issue tracker after verifying it contains no personal details and includes the official `.gov.in`/`.nic.in` reference date or circular number.
6. Maintainers verify the cited official source independently before updating `catalog.js`, bumping `ruleVersion`, updating `lastVerified`, and running tests.

## Verification

```bash
npx vitest run src/features/groundwaterBorewellComplianceGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/groundwaterBorewellComplianceGuide src/learn/routes/groundwater-borewell-compliance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/groundwaterBorewellComplianceGuide src/learn/routes/groundwater-borewell-compliance-guide.js
npm run build
```

Manual responsive and accessibility check at `360px`, `768px`, and `1280px`:
- Verify skip link, single `<h1>`, keyboard tab switching (`ArrowLeft`, `ArrowRight`, `Home`, `End`), visible focus outlines, dark and light theme contrast, and no horizontal overflow.
- Verify Karnataka (state act + BWSSB local), Maharashtra (hybrid CGWA + GSDA overlap & S.O. 3289/1509 conflict), Rajasthan (stale warning), Gujarat (unavailable local bylaw), and open borewell hazard (`112` emergency alert).
- Verify PII blocking in private label, private note, and correction report draft, plus local storage opt-in toggle and **Clear local data**.
