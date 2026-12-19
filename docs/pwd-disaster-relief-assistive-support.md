# Disaster Relief & Assistive-Device Support Guide for Persons with Disabilities (#3744)

A source-grounded, jurisdiction-aware emergency preparedness and post-disaster assistance guide for persons with disabilities (PwDs). It verifies state disaster authority provisions for evacuation support, relief access, lost-document replacement, and essential assistive-device repair or replacement, alongside an optional device-local preparedness checklist, accessible alert preferences, and verified official relief contacts.

## Routes & Key Files

- **Routes:** `/pwd-disaster-support`, `/services/pwd-disaster-support` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Structured Data:** `src/data/pwdDisasterSupportData.js`
- **Domain Service & Integrations:** `src/services/pwdDisasterSupportService.js`
- **Consent-Gated Local Storage:** `src/services/pwdDisasterSupportStorage.js` (allowlisted as `chs_pwd_disaster_support_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Accessible Page & Styles:** `src/pages/PwdDisasterSupportPage.jsx`, `src/pages/PwdDisasterSupportPage.css`
- **Tests:**
  - `src/services/pwdDisasterSupportService.test.js`
  - `src/services/pwdDisasterSupportStorage.test.js`
  - `src/pages/PwdDisasterSupportPage.test.jsx`

## Integration With Existing Civic Help Setu Components

Rather than duplicating parallel workflows, `pwdDisasterSupportService.js` and `PwdDisasterSupportPage.jsx` reuse and link existing Civic Help Setu capabilities:

- **Jurisdiction Validation:** Imports `INDIAN_STATES_AND_UTS` (`src/data/jurisdictions.js`) and `matchesJurisdiction()` / `validateJurisdiction()` (`src/services/jurisdictionService.js`).
- **Lost-Document Disaster Exemptions:** Integrates `evaluateLostDocumentPrerequisites()` and `SUPPORTED_DOCUMENTS_CATALOG` (`src/services/lostDocumentRecoveryNavigatorService.js`) using `LOSS_REASON.FLOOD_NATURAL_CALAMITY`, plus links to `/udid-journey-navigator`.
- **ADIP Assistive-Device Rules & Cycle Checks:** Integrates `ADIP_PROCESS_RECORDS`, `ROUTES`, and `evaluateSchemePeriod()` (`src/services/issue2486AdipProcessService.js`) plus `MOTORISED_RULE` (`src/services/issue2555MobilityDevicesService.js`) to transparently flag the 15th Finance Commission period ending `2026-03-31` and paused/unavailable sub-routes.
- **Official Helplines & Relief Camps:** Imports `getOfflineBoardEssentials()` (`src/services/disasterReliefBoardService.js`) and links directly to `/disaster-relief-board`, `/relief-readiness`, `/accessible-routes`, and `/offline-emergency-card`.
- **Accessibility & Multilingual Contexts:** Connects directly to `AccessibilityContext` (high contrast, scalable text, speech synthesis) and `LanguageContext` (plain-language mode, `hi`/`bn`/`ta` fallback with `UntranslatedBadge` and `FALLBACK_NOTE`).

---

## 1. Data Schema (`src/data/pwdDisasterSupportData.js`)

### `PWD_DISASTER_RULES`

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique lowercase slug. |
| `category` | `'evacuation_support' \| 'relief_access' \| 'lost_document_replacement' \| 'assistive_device_replacement'` | Assistance pillar. |
| `title` | `string` | Plain rule heading. |
| `summary` | `string` | Detailed official summary. |
| `plainLanguage` | `string` | Jargon-free explanation shown when Plain Language mode is active. |
| `status` | `'active' \| 'expired' \| 'paused' \| 'unavailable' \| 'unverified'` | Transparent verification status. |
| `issuingAuthority` | `string` | Responsible statutory or disaster authority. |
| `officialSourceUrl` | `string` | Validated `https://` official government URL (`safeHttpUrl` checked). |
| `publicationDate` | `string \| null` | `YYYY-MM-DD` date printed on the source, or `null` if unprinted. |
| `effectiveDate` | `string \| null` | `YYYY-MM-DD` effective date, or `null` if unprinted. |
| `dateBasis` | `string` | Explanation of publication/effective dates or period limits. |
| `jurisdiction` | `{ level, states, districts, localBody }` | Uses `jurisdictionService.js` hierarchy. |
| `lastVerifiedAt` | `string` | `YYYY-MM-DD` date last checked against an official source. |
| `expiresAt` | `string \| null` | Optional `YYYY-MM-DD` stated end date (e.g., `2026-03-31` for 2022–26 norms). |
| `supportedNeeds` | `string[]` | Coarse functional access needs (`PWD_SUPPORT_NEEDS` IDs). |
| `translations` | `object` (optional) | Reviewed translations keyed by locale (`hi`, `bn`, `ta`). |

### `PWD_STATE_PROVISIONS`

Materializes all 36 States and Union Territories in `INDIAN_STATES_AND_UTS`. Each record carries `id`, `stateName`, `jurisdiction`, `status`, `issuingAuthority`, `officialSourceUrl`, `publicationDate`, `effectiveDate`, `lastVerifiedAt`, and four explicit pillar summaries (`evacuationProvision`, `reliefAccessProvision`, `lostDocumentProvision`, `assistiveDeviceProvision`). States without verified SDMA circulars default to `status: 'unverified'`.

### `PWD_OFFICIAL_CONTACTS` & `PWD_PREPAREDNESS_CHECKLIST_ITEMS`

- `PWD_OFFICIAL_CONTACTS`: Public institutional helplines (`112`, `1070`, `1077`, `108`, `14567`, ALIMCO `1800 180 5129`, TN SCD `044-28444940`) with `issuingAuthority`, `officialSourceUrl`, `jurisdiction`, `status`, and `lastVerifiedAt`.
- `PWD_PREPAREDNESS_CHECKLIST_ITEMS`: Non-identifying preparedness tasks (`prep_waterproof_docs`, `prep_device_spares`, `prep_device_label`, `prep_communication_card`, `prep_accessible_shelter`, `prep_medication_non_public`).

---

## 2. Source-Verification & Staleness Rules

1. **No Invented Facts:** Never invent grant rupee amounts, replacement turnaround deadlines, or local contact numbers. Where an official source is login-gated (`adip.depwd.gov.in`) or omits turnaround timelines, mark it `unavailable` or `unverified`.
2. **Explicit Lifecycle Labels:** `getEffectiveRuleState()` distinguishes all five statuses: `active`, `expired`, `paused`, `unavailable`, and `unverified` (auto-transitioning `active` rules past `expiresAt` to `expired`).
3. **180-Day Staleness Threshold (`STALE_SOURCE_MAX_AGE_DAYS = 180`):** Active rules whose `lastVerifiedAt` is older than 180 days are labeled `needs_reverification` (`canShowVerifiedDetails: false`) with a clear warning banner.
4. **Provenance Guard:** `validateRuleProvenance()` runs in automated tests across every entry in `PWD_DISASTER_RULES`, `PWD_STATE_PROVISIONS`, and `PWD_OFFICIAL_CONTACTS`.

---

## 3. Privacy & Data Minimization Boundaries

- **No Home Locations or Medical Details Publicly:** `hasSensitiveOrMedicalData()` rejects Aadhaar, PAN, UDID numbers, phone numbers, email addresses, home street/sector/house numbers, 6-digit PIN codes, GPS coordinates, and medical diagnoses/prescriptions across search queries, shareable URLs, analytics events, and local storage notes.
- **Consent-Gated Local Storage (`chs_pwd_disaster_support_v1`):**
  - Registered in `STORAGE_INVENTORY_ALLOWLIST` (`src/services/sensitiveStorageGuardService.js`) with `consentRequired: true`.
  - Checklist ticks and alert preferences stay strictly in memory until the user opts in or clicks **Save locally**.
  - Provides **Export JSON** (`exportPwdPreparednessJson`, redacting unsafe text) and **Delete all local data** (`deletePwdPreparednessData`) as well as instant purge on consent withdrawal (`setPwdStorageConsent(false)`).
- **Share URL & Analytics Isolation:** `parseSafeFilterParams()`, `buildSafeShareUrl()`, and `buildSafeAnalyticsEvent()` allowlist only validated coarse filter keys (`category`, `state`, `status`, `need`, non-PII `q`, `locale`), omitting private checklists, alert preferences, notes, home locations, and medical information.

---

## 4. How Maintainers Add or Update a State / UT Jurisdiction

1. Verify current SDMA, Relief Commissioner, or State Disability Commissioner circulars on an official `.gov.in` or `.nic.in` portal (including publication date, effective period, evacuation transport protocol, relief norms, and assistive-device replacement/repair offices).
2. Pick the canonical state name from `INDIAN_STATES_AND_UTS` (`src/data/jurisdictions.js`).
3. Add or update the entry in `VERIFIED_STATE_OVERRIDES` (and optionally add detailed rule cards in `PWD_DISASTER_RULES` and helplines in `PWD_OFFICIAL_CONTACTS`) inside `src/data/pwdDisasterSupportData.js`.
4. Set `status` accurately (`active` only when current and confirmed; otherwise `expired`, `paused`, `unavailable`, or `unverified`), record `publicationDate` / `effectiveDate` (or `null` with `dateBasis`), and set `lastVerifiedAt` to today's `YYYY-MM-DD` date.
5. Run provenance and UI tests:
   ```bash
   npx vitest run \
     src/services/pwdDisasterSupportService.test.js \
     src/services/pwdDisasterSupportStorage.test.js \
     src/pages/PwdDisasterSupportPage.test.jsx
   ```

---

## 5. Automated & Manual Verification

### Automated Test & Quality Commands

```bash
npx vitest run \
  src/services/pwdDisasterSupportService.test.js \
  src/services/pwdDisasterSupportStorage.test.js \
  src/pages/PwdDisasterSupportPage.test.jsx \
  src/utils/diagnostics.test.js \
  src/utils/safeContent.test.jsx \
  src/utils/translationCoverage.test.js \
  src/services/sensitiveStorageGuardService.test.js \
  src/services/clearMyDataService.test.js \
  src/pages/Services.test.jsx \
  src/components/Navbar.test.jsx

npm run lint
npm run lint:security
npm run contracts:check
npm run build
```

### Manual Testing Checklist

1. **Mobile & Desktop Responsiveness:** Inspect `/pwd-disaster-support` at 375px and 1280px viewports; confirm zero horizontal scroll and 44px+ minimum touch targets on buttons, links, selects, and checkboxes.
2. **Keyboard & Screen Reader Navigation:** Tab through skip links, Accessibility Toolbar toggles, category `role="tab"` items (`ArrowLeft`/`ArrowRight`/`Home`/`End`), filters, and forms; verify visible `:focus-visible` outlines, `role="alert"` validation errors, and `aria-live="polite"` announcements.
3. **High Contrast, Scalable Text & Plain Language:** Toggle High Contrast, Text Size (`Extra Large (135%)`), Plain Language, and Read Summary Aloud; confirm badges, cards, and URLs remain legible without clipping.
4. **Transparency & Privacy Checks:** Filter to an unverified state (e.g., Kerala) and expired rule (ADIP 2022–26); verify labels and warnings appear cleanly. Attempt entering a home address (`House No 12, 226001`) or medical diagnosis in search/notes and confirm privacy blocking; test local consent opt-in, Export JSON, Copy safe share link, and Delete all local data.
5. **Offline & Translation Fallback:** Switch browser Network to Offline and switch language to `hi`, `bn`, or `ta` to verify offline resilience and clean English fallback notices.
