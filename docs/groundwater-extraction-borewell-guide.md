# Groundwater Extraction Permission and Borewell Compliance Guide (#6916)

Route: `/learn/groundwater-extraction-borewell-guide`

> **Scope & non-affiliation:** Civic Help Setu is an independent information and navigation aid only. It does **not** issue groundwater NOCs, register borewells, determine legality or domestic exemptions, dispatch emergencies, or guarantee any eligibility or outcome. Always verify active rules and notices on the linked official `.gov.in` / `.nic.in` portals. For immediate open, collapsing, or hazardous borewell risks, call **112**.

## Architecture and Files

Registered via the self-contained Learn route registry (`src/learn/LearnRoutes.jsx`) so **zero existing shared files** (`App.jsx`, `Navbar.jsx`, `package.json`, `api/`, `firebase/`) are modified:

- `src/learn/routes/groundwater-extraction-borewell-guide.js` — route registration.
- `src/features/groundwaterExtractionBorewellGuide/schema.js` — domain constants, strict HTTPS `.gov.in`/`.nic.in` allow-list (`isOfficialAuthorityUrl`), strict calendar date parsing (`parseIsoDate`), freshness classification (`verified` / `aging` / `stale` / `expired` / `unverified`), and 16 KB offline JSON draft validation with automatic checklist/stage reset when `sourceRuleVersion` changes.
- `src/features/groundwaterExtractionBorewellGuide/privacy.js` — data-minimization guards, sensitive-pattern detection (Aadhaar, PAN, IFSC, email, phone, JWT/API key/Bearer/OTP/password, GPS coordinates, 8+ digit IDs, house/flat/door/plot/survey/khata/khasra/gat hints, HTML/script markup), plain-text summary builder (intentionally omitting private label & notes), JSON draft serializer, and sanitized private-correction preview builder.
- `src/features/groundwaterExtractionBorewellGuide/catalog.js` — grounded Central, State, District, and Local-Body source registry, state/district catalog (KA, MH, UP, DL, PB, GA, TN, RJ, GJ, and `OTHER` fallback), decision options, 6 process stages, document checklist groups, 7 status explanations, and safe escalation paths.
- `src/features/groundwaterExtractionBorewellGuide/engine.js` — pure multi-tier jurisdiction router, URL/freshness enricher, transparency alerts (`incomplete`, `conflict`, `unavailable`, `outdated`, `safety`, `caution`), checklist selector, and registry/status filters.
- `src/features/groundwaterExtractionBorewellGuide/storage.js` — opt-in, local-only storage (`chs_groundwater_extraction_borewell_6916_v1`) with sanitization on both read and write, memory fallback when storage is unavailable or blocked, and one-click clearing.
- `src/features/groundwaterExtractionBorewellGuide/translations.js` — English and Hindi UI copy.
- `src/features/groundwaterExtractionBorewellGuide/GuidePanels.jsx` — accessible UI panels and point-of-use `SourceMetaStrip` displaying authority, official link (or explicit unavailable notice), last-verified date, geography, rule version, and freshness badge.
- `src/features/groundwaterExtractionBorewellGuide/GroundwaterExtractionBorewellGuide.jsx` — main workspace with skip link, single `<h1>`, keyboard-navigable tabs (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live screen-reader announcements, offline detection, and loading/error/empty/validation states.
- `src/features/groundwaterExtractionBorewellGuide/workspace.css` — responsive dark/light theme styles, 44px minimum touch targets, visible focus rings, reduced-motion, and print styles.

## Data Flow & Privacy Safeguards

```text
User selections / optional private notes / correction report draft
  │
  ▼
privacy.js (control-char stripping + sensitive-pattern blocking)
  │  └─ rejects Aadhaar, PAN, IFSC, phone, email, OTP/JWT/API keys/passwords,
  │     GPS coordinates, 8+ digit IDs, house/plot/survey hints, HTML/script tags
  ▼
engine.js (pure, offline-capable, read-only against catalog.js)
  │  ├─ Validates every URL via strict HTTPS .gov.in / .nic.in allow-list
  │  ├─ Computes freshness status relative to referenceDate
  │  └─ Surfaces incomplete, conflicting, unavailable, outdated, and safety alerts
  ▼
storage.js (opt-in local-only persistence)
  │  ├─ Default: React session memory only (nothing written to localStorage)
  │  ├─ Opt-in: localStorage key `chs_groundwater_extraction_borewell_6916_v1`
  │  ├─ Sanitizes all fields on read and write (drops poisoned values safely)
  │  └─ Zero network POSTs, zero backend uploads, zero public submission feeds
  ▼
Optional user exports
  ├─ Safe summary (.txt): omits private label and free-text notes
  ├─ Private draft (.json): schema-versioned local file (16 KB import cap)
  └─ Correction draft (.txt): sanitized, private-local-draft-only preview
```

## Source Maintenance

Owner: **Civic Help Setu Water & Environment Content Maintainers**

- **Cadence:** Review quarterly, and immediately when CGWA/CGWB or a State Authority issues amended notifications, zone reclassifications, or portal migrations.
- **Official domain policy:** Every non-null `url` in `catalog.js` MUST pass `isOfficialAuthorityUrl` (HTTPS only, no credentials, host ending in `.gov.in` or `.nic.in`). Unverified or non-digitized local rules MUST set `url: null` and `availability: 'unavailable'` with an explicit `dataGapNote` instead of inventing links.
- **Rule versioning:** Increment `CATALOG_METADATA.ruleVersion` whenever rules, authority assignments, URLs, or effective dates change. Importing an older offline JSON draft automatically resets checked checklist items and stage progress to `stage_jurisdiction_check` so residents re-verify against current rules.
- **Freshness thresholds:**
  - `verified`: `lastVerified` within 0–90 days of `referenceDate`
  - `aging`: 91–180 days since `lastVerified`
  - `stale`: >180 days since `lastVerified` (flagged openly — e.g. Rajasthan fallback record)
  - `expired`: `validTo` earlier than `referenceDate`
  - `unverified`: missing, malformed, or future `lastVerified` date
- **Conflicts & overlaps:** When a base notification and amendment coexist (e.g. CGWA `S.O. 3289(E)` and `S.O. 1509(E)`) or central/state authorities overlap (e.g. Maharashtra Bhu-Neer + GSDA), link both via `pairedSourceId`, set `hasConflict: true`, and display both records together rather than picking one silently.

## Correction Reporting

1. Open the **Escalation & Report** tab and scroll to **Draft a private source-correction report**.
2. Select the affected catalog record, choose a correction category (`outdated_rule`, `broken_official_url`, `conflicting_notice`, `missing_local_body`, `wrong_authority`, or `accessibility_issue`), and summarize only public-rule facts.
3. Confirm that no personal or sensitive identifiers are included. Sensitive patterns are rejected inline.
4. Civic Help Setu stores the sanitized draft **locally only** and never posts it publicly or sends it over the network.
5. Download the sanitized `.txt` preview and share it through the repository's public issue tracker after double-checking that it contains no personal details and cites the official `.gov.in`/`.nic.in` circular number or effective date.
6. Maintainers verify the cited official source independently before updating `catalog.js`, bumping `ruleVersion`, updating `lastVerified`, and running tests.

## Verification

```bash
npx vitest run src/features/groundwaterExtractionBorewellGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/groundwaterExtractionBorewellGuide src/learn/routes/groundwater-extraction-borewell-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/groundwaterExtractionBorewellGuide src/learn/routes/groundwater-extraction-borewell-guide.js
npm run build
```
