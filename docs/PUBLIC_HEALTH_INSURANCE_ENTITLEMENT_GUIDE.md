# Accessible Public Health Insurance and Government Treatment Entitlement Guide (#3745)

A source-grounded, jurisdiction-aware guide to public health coverage and treatment entitlements that may apply to persons with disabilities in India. It explicitly distinguishes **disability certification** (UDID / RPwD Disability Certificate) from **health-insurance eligibility** and avoids implying that having a disability automatically qualifies anyone for insurance cover.

- **Routes:** `/public-health-insurance-guide` and `/services/public-health-insurance-guide`
- **Page & Styles:** `src/pages/PublicHealthEntitlementGuidePage.jsx`, `src/pages/PublicHealthEntitlementGuidePage.css`
- **Structured Data:** `src/data/publicHealthEntitlementData.js`
- **Domain Rules & Privacy Helpers:** `src/services/publicHealthEntitlementService.js`
- **Consent-Gated Local Storage:** `src/services/publicHealthEntitlementStorage.js` (registered in `src/services/sensitiveStorageGuardService.js` under `chs_public_health_entitlement_notes_v1`)

---

## 1. Integration with Existing Civic Help Setu Workflows

Rather than duplicating existing workflows, this guide acts as the unified disability-focused public health coverage entrypoint and links directly to existing specialized guides:

- **Niramaya Health Insurance (National Trust):** `/niramaya-guide`
- **Ayushman Bharat PM-JAY Card & e-KYC:** `/services/ayushman-bharat-card`
- **UDID & Disability Certificate Application / Appeals:** `/udid-journey-navigator`
- **RBSK / DEIC & ADIP Early Intervention Centres:** `/early-intervention-directory`
- **Related Support Directories:** `/caregiver-benefits`, `/women-disability-support`, `/health-services`

---

## 2. Data Schema

All scheme summaries, rules, state implementation records, and grievance escalation paths live in `src/data/publicHealthEntitlementData.js`.

### Rule & State Record Schema (`PUBLIC_HEALTH_SCHEME_RULES`, `STATE_IMPLEMENTATION_RECORDS`, `PUBLIC_HEALTH_SCHEMES`)

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique lowercase hyphenated identifier. |
| `status` | `'active' \| 'expired' \| 'paused' \| 'unavailable' \| 'awaiting_verification'` | Transparent lifecycle state. |
| `issuingAuthority` | `string` | Statutory body, NHA/SHA, MoHFW division, or State department. |
| `officialSourceUrl` | `string` | Verified `https://` official portal URL (`safeHttpUrl` validated). |
| `grievanceUrl` / `secondarySourceUrl` | `string \| null` | Optional verified `https://` grievance or state pharmacy corporation portal URL. |
| `publicationDate` | `string \| null` | `YYYY-MM-DD` date printed on source, or `null` if unprinted. |
| `effectiveDate` | `string \| null` | `YYYY-MM-DD` effective date, or `null` if unprinted. |
| `jurisdiction` | `{ level, states, districts, localBody }` | Follows Civic Help Setu's `jurisdictionService.js` hierarchy. |
| `lastVerifiedAt` | `string` | `YYYY-MM-DD` date when a maintainer last checked the official source. |
| `translations` | `object` (optional) | Reviewed translations keyed by locale (`hi`, `bn`, `ta`) with English fallback. |

---

## 3. Source Verification & Staleness Policy

1. **Official sources only:** Verify rules against `.gov.in` / `.nic.in` portals (`pmjay.gov.in`, `beneficiary.nha.gov.in`, `grievance.pmjay.gov.in`, `thenationaltrust.gov.in`, `swavlambancard.gov.in`, `disabilityaffairs.gov.in`, `nhm.gov.in`, `esic.gov.in`, `cghs.gov.in`, `rarediseases.mohfw.gov.in`, `ccdisabilities.nic.in`, `pgportal.gov.in`, and official State Health Agency portals) or officially appointed scheme TPAs linked directly from the statutory authority.
2. **No invented facts or guarantees:** Never invent amounts, deadlines, local contacts, or claim outcomes. Unpublished dates remain `null` and render as `Not printed on source`. Every pathway evaluation attaches `NON_AUTOMATIC_ELIGIBILITY_NOTICE` and `NON_GUARANTEE_DISCLAIMER`.
3. **180-day staleness threshold (`STALE_SOURCE_MAX_AGE_DAYS = 180`):**
   - `isSourceStale(lastVerifiedAt, referenceDate)` returns `true` when `lastVerifiedAt` is invalid/missing or older than 180 days.
   - `getEffectiveRuleState()` transitions stale `active` records to `awaiting_reverification` (`canShowVerifiedDetails: false`) with an explicit re-verification notice.
4. **Transparent non-active labels:**
   - `expired` (e.g. legacy RSBY / pre-2018 SCHIS cards subsumed into AB-PMJAY)
   - `paused` (e.g. district ADIP assessment camp registration windows between notified schedules)
   - `unavailable` (e.g. live hospital bed vacancy, therapy slots, and daily pharmacy counter stock)
   - `awaiting_verification` (e.g. unverified state convergence riders, Delhi/Odisha add-on updates, or States/UTs not yet audited)

---

## 4. How Maintainers Add a New State or Union Territory

1. Choose the canonical state/UT name from `INDIAN_STATES_AND_UTS` in `src/data/jurisdictions.js`.
2. Inspect the State Health Agency (SHA) portal listed on `https://pmjay.gov.in/state-health-agencies`, the State Social Welfare / Differently Abled Department portal, and the State Free Medicines Corporation portal.
3. Add a record to `STATE_IMPLEMENTATION_RECORDS` in `src/data/publicHealthEntitlementData.js`:
   - Set `jurisdiction: { level: 'state', states: ['<Canonical State Name>'], districts: [], localBody: '' }`.
   - Record `issuingAuthority`, `officialSourceUrl`, `secondarySourceUrl` (or `null`), `publicationDate` (or `null`), `effectiveDate` (or `null`), and `lastVerifiedAt`.
   - Set `status: 'active'` only when confirmed against current official sources; use `'awaiting_verification'` for pending or changing state orders.
   - Explicitly describe eligibility differences from national AB-PMJAY, out-of-state portability limits, and the state grievance route.
4. Run provenance and unit tests:
   ```bash
   npx vitest run src/services/publicHealthEntitlementService.test.js
   ```
   `validateRuleProvenance()` automatically validates every record in `PUBLIC_HEALTH_SCHEMES`, `PUBLIC_HEALTH_SCHEME_RULES`, `STATE_IMPLEMENTATION_RECORDS`, and `GRIEVANCE_ROUTES`.

---

## 5. Privacy & Local Storage Boundaries

- **Data minimization:** No Aadhaar, full UDID card numbers, ABHA IDs, PAN, phone numbers, email addresses, bank/IFSC details, or medical diagnosis uploads are requested or accepted.
- **Share URL & analytics isolation:** `buildSafeShareUrl()` allowlists only `scheme`, `category`, `state`, `status`, and non-PII `q`. Private notes, checklist ticks, certification status, and household context are excluded and reported in the UI feedback.
- **Consent-gated storage (`chs_public_health_entitlement_notes_v1`):** Registered in `STORAGE_INVENTORY_ALLOWLIST` (`consentRequired: true`), persisted solely via `safeStorageWrite()`, protected by `hasSensitivePersonalData()`, and paired with JSON export, immediate delete-all, and consent-withdrawal purge controls.

---

## 6. Automated & Manual Verification

### Automated Test Commands

```bash
npx vitest run \
  src/services/publicHealthEntitlementService.test.js \
  src/services/publicHealthEntitlementStorage.test.js \
  src/pages/PublicHealthEntitlementGuidePage.test.jsx \
  src/services/sensitiveStorageGuardService.test.js \
  src/utils/translationCoverage.test.js
```

### Manual Test Checklist

1. **Mobile & Desktop Layout:** Verify `/public-health-insurance-guide` at `375px` and `1280px` widths; confirm single-column stacking on mobile, scrollable comparison tables, `>=44px` touch targets, and zero horizontal page overflow.
2. **Keyboard & Screen Reader:** Tab through skip navigation links, display/reading toolbar buttons, pathway checker form, filter controls, checklist items, and local notes; confirm visible `:focus-visible` outlines, `<th scope="col">` table semantics, `role="alert"` on validation/PII errors, and `role="status"` announcements.
3. **High Contrast & Scalable Text:** Toggle **High Contrast** (`data-high-contrast="true"`) and cycle **Text Size** (`Normal` -> `Large` -> `Extra Large`, `data-font-scale`); verify readable borders, contrast, and clean wrapping without clipped labels.
4. **Plain Language & Translation Fallback:** Toggle **Plain Language** mode and switch site language to Hindi/Bengali/Tamil; verify plain summaries update and fallback notices display clearly.
5. **Offline, Service-Unavailable & Privacy:** Disable network / simulate offline mode to confirm guide & local notes remain accessible; test JSON export, safe share URL omission notice, and `Delete all local data` / consent withdrawal purge.
