# State Bus Pass Eligibility and Renewal Rules Engine (`#7286`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/state-bus-pass-eligibility-rules-engine`
  - Registry file: [`src/learn/routes/state-bus-pass-eligibility-rules-engine.js`](../src/learn/routes/state-bus-pass-eligibility-rules-engine.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, so shared files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/stateBusPassEligibilityRulesEngine/`](../src/features/stateBusPassEligibilityRulesEngine/)
  - `schema.js` — Strict schema constants, calendar-accurate ISO date validation (`YYYY-MM-DD`, leap-year safe), and input validators for eligibility checks, official sources, correction drafts, and gap reports.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus bus-pass-specific redaction (pass/smart-card/UDID/SADAREM/ticket/docket refs, OTPs, vehicle plates, IFSC, UPI, bank accounts, addresses), HTTPS-only URL checks, and CSV formula-injection neutralization.
  - `catalog.js` — Versioned eligibility rules (`RULE_VERSION_HISTORY` + `ELIGIBILITY_RULES`), 13 state/municipal SRTC profiles + fallback (`MSRTC`, `BEST`, `DTC`, `BMTC`, `KSRTC-KA`, `MTC/TNSTC`, `UPSRTC`, `GSRTC`, `TGSRTC`, `APSRTC`, `RSRTC`, `HRTC`, `KSRTC-KL`, `OTHER-SRTC`), document variants, operator exceptions, rejection/correction catalog, 5-tier escalation tiers, and verified official sources (`OFFICIAL_SOURCES`).
  - `engine.js` — Pure deterministic rules engine evaluating jurisdiction/operator matching, Railway/Metro non-conflation, service-class exclusions, category branching, source freshness (`verified` / `stale` >120 days / `conflicting` / `expired` / `missing_fields` / `unavailable`), renewal timeline countdown, version history comparisons, 5-tier escalation routing, and privacy-redacted text/CSV exports.
  - `storage.js` — Offline-first `localStorage` persistence with automatic pre-save sanitization and safe in-memory fallback when storage is unavailable or blocked.
  - `translations.js` — Bilingual UI strings (`en`, `hi`) and plain-language civic transit glossary.
  - `NavigatorPanels.jsx` — Accessible UI panels for rule verdict & trace, document variants, renewal planner, rejection & correction drafts, rule version history & official source register, gap reporting, and glossary.
  - `StateBusPassEligibilityRulesEngine.jsx` — Main responsive, keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, icon+text non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Scope & Safeguards
- **Informational only:** Civic Help Setu is NOT affiliated with any SRTC, municipal transport undertaking, or government ministry.
- **No submission / no guarantee:** This tool never submits applications, renewals, or grievances on a citizen's behalf and never guarantees eligibility, fee waivers, or refund outcomes.
- **No sensitive personal data collected:** Free-text draft fields warn on sensitive patterns and automatically redact Aadhaar/PAN, phone numbers, emails, OTPs, UPI/IFSC, bank accounts, and pass/UDID reference numbers before saving locally or exporting.
- **Rail / Metro separation:** State road-transport bus passes are kept strictly distinct from Indian Railways season tickets / Divyangjan Photo IDs and Metro rail cards.

## Assumptions & Limitations
1. **No invented fees, SLAs, or cutoffs:** Exact rupee tariffs, duplicate-card charges, depot SLA days, and operator senior age cutoffs that are not backed by a linked current official circular are explicitly marked `not_verified` or `missing_fields` (`null`) instead of estimated. Only MSRTC's verified `65+` / `75+ Amrit Varishtha Nagrik` slabs are evaluated numerically; other operators transparently ask users to confirm on the official portal.
2. **Stale, conflicting, missing, expired & unavailable records:**
   - **Stale:** `src-up-upsrtc-stale` carries `lastVerifiedDate: '2026-06-15'` (>120 days old relative to `2026-12-29`) and triggers a re-verification warning.
   - **Conflicting:** `src-gujarat-gsrtc-renewal-portal` (3-day online notice) and `src-gujarat-gsrtc-renewal-depot` (7-day depot note) are both retained and flagged `conflicting` instead of silently picking one.
   - **Missing fields:** `src-telangana-tgsrtc-missing` flags `duplicate_card_fee_schedule` and `ac_upgrade_tariff_table` explicitly.
   - **Expired & unavailable (illustrative edge cases):** `src-illustrative-expired-window` and `src-illustrative-unavailable-portal` carry `dataKind: 'illustrative_edge_case'` to demonstrate transparent expired/unavailable UI states without inventing replacement URLs.
3. **Static reference catalog:** No live SRTC API or scraping is performed; offline use reads the bundled catalog only.

## Data-Update & Maintenance Process
1. Review operator portal links, eligibility rules, and concession circulars every **90–120 days** (update `lastVerifiedDate`, `validUntil`, `dataStatus`, and `RULES_ENGINE_META.lastCatalogReviewDate` in `catalog.js`).
2. When a policy changes materially, add a new version entry to `RULE_VERSION_HISTORY` and link the previous entry via `supersededBy` instead of overwriting history silently.
3. If an official URL moves, conflicts, or goes offline, mark `dataStatus` as `stale`, `conflicting`, or `unavailable` (blanking dead URLs if unreachable) instead of guessing replacement links.
4. Maintainers can review sanitized gap-report drafts generated from Tab 6 (*Report Data Gap*) against official circulars before committing updates.
5. Re-run tests, lint, security lint, and production build after every catalog or rule update.

## Official Sources Reviewed (`2026-12-29`)
All URLs are drawn from existing verified repository references (`src/data/busPassNavigatorData.js`, `src/services/issue3364StateBusPassDirectoryService.js`):
- National: `https://parivahan.gov.in/`, `https://www.swavlambancard.gov.in/`, `https://pgportal.gov.in/`, `https://consumerhelpline.gov.in/`, `https://edaakhil.nic.in/`, `https://services.india.gov.in/`, `https://indianrailways.gov.in/`
- State / Municipal: `https://dtcpass.delhi.gov.in/`, `https://pgms.delhi.gov.in/`, `https://mybmtc.karnataka.gov.in/`, `https://ksrtc.in/`, `https://sevasindhu.karnataka.gov.in/`, `https://msrtc.maharashtra.gov.in/`, `https://www.bestundertaking.com/`, `https://grievances.maharashtra.gov.in/`, `https://mtcbus.tn.gov.in/`, `https://www.tnesevai.tn.gov.in/`, `https://upsrtc.up.gov.in/` (flagged stale), `https://pass.gsrtc.in/` & `https://www.gsrtc.in/` (flagged conflicting), `https://tgsrtcpass.cgg.gov.in/` (flagged missing fields), `https://buspassonline.apsrtconline.in/`, `https://rsrtcrfidsystem.co.in/`, `https://buspassonline.hrtchp.com/`, `https://concessionksrtc.com/`.

## Verification Commands
```bash
npx vitest run src/features/stateBusPassEligibilityRulesEngine src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateBusPassEligibilityRulesEngine src/learn/routes/state-bus-pass-eligibility-rules-engine.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateBusPassEligibilityRulesEngine src/learn/routes/state-bus-pass-eligibility-rules-engine.js
npm run build
```
