# Disability Grievance Redressal Officer & State Commissioner Contact Navigator (#3748)

A source-grounded, jurisdiction-aware directory and neutral complaint summary builder covering designated Grievance Redressal Officers (GROs), District-Level Committees on Disability, State Commissioners for Persons with Disabilities (SCPDs), and the Chief Commissioner for Persons with Disabilities (CCPD) under the Rights of Persons with Disabilities (RPwD) Act, 2016 and RPwD Rules, 2017.

- **Routes:** `/disability-grievance-navigator` and `/services/disability-grievance-navigator` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Page & Styles:** `src/pages/DisabilityGrievanceNavigatorPage.jsx`, `src/pages/DisabilityGrievanceNavigatorPage.css`
- **Structured Data:** `src/data/disabilityGrievanceNavigatorData.js`
- **Domain Rules & Summary Builder:** `src/services/disabilityGrievanceNavigatorService.js`
- **Consent-Gated Browser Storage:** `src/services/disabilityGrievanceNavigatorStorage.js` (allowlisted as `chs_disability_grievance_navigator_v1` in `src/services/sensitiveStorageGuardService.js`)

---

## 1. Data Schema

All office records live in `DISABILITY_GRIEVANCE_OFFICES` (`src/data/disabilityGrievanceNavigatorData.js`). UI components do not hardcode grievance rules.

### Office Record Fields

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique lowercase hyphenated slug (`^[a-z0-9-]{1,100}$`). |
| `title` | `string` | Official office or statutory channel title. |
| `officeCategory` | `'grievance_redressal_officer' \| 'district_committee' \| 'state_commissioner' \| 'chief_commissioner' \| 'central_grievance_portal'` | Office tier within the RPwD / public grievance framework. |
| `respondentScopes` | `string[]` | Establishment tiers handled (`central_government`, `state_government`, `private_establishment`, `unspecified`). |
| `complaintDomains` | `string[]` | Applicable complaint areas (`employment_discrimination`, `built_environment_accessibility`, `education_inclusion`, `reasonable_accommodation_services`, `equal_opportunity_policy`). |
| `status` | `'active' \| 'expired' \| 'paused' \| 'unavailable' \| 'awaiting_verification'` | Transparent lifecycle status. |
| `jurisdiction` | `{ level, states, districts, localBody }` | Uses Civic Help Setu's `jurisdictionService.js` structure (`national`, `state`, `district`, or `local`). |
| `issuingAuthority` | `string` | Issuing legislature, ministry, or statutory commissionerate. |
| `officialSourceUrl` | `string` | Verified `https://` official government URL (`safeHttpUrl` checked). |
| `submissionPortalUrl` | `string \| null` | Verified complaint portal URL, or `null` when unavailable/unverified. |
| `publicationDate` | `string \| null` | `YYYY-MM-DD` publication date on the source, or `null` if unprinted. |
| `effectiveDate` | `string \| null` | `YYYY-MM-DD` effective date, or `null` if unknown. |
| `lastVerifiedAt` | `string` | `YYYY-MM-DD` date when a maintainer last checked the official source. |
| `statutoryBasis` | `string` | Statutory section/rule reference (e.g., `RPwD Act, 2016 (Section 23) & RPwD Rules, 2017 (Rule 10)`). |
| `plainLanguageOverview` | `string` | Plain-language explanation without legal jargon or outcome promises. |
| `translations` | `object` (optional) | Reviewed translations keyed by locale code (`hi`, `bn`, `ta`). |
| `contactDetails` | `{ officeAddress, helplineOrPhone, email, contactVerificationNote }` | Published office address/helpline when verified, otherwise `null` with explicit verification instructions. |
| `feeInfo` | `{ summary: string \| null, isFree: boolean \| null }` | Verified filing fee status, or `null` when unconfirmed. |
| `rules` | `{ receivableComplaints, jurisdictionRule, submissionMethod, requiredMaterial, followUp }` | Provenance-backed rule entries (shape below). |

### Factual Rule Provenance Shape (`rules.*`)

Every rule (`receivableComplaints`, `jurisdictionRule`, `submissionMethod`, `requiredMaterial`, `followUp`) stores:

- `summary`: Verified rule summary, or `null` when unavailable/awaiting verification.
- `plainLanguage`: Plain-language summary.
- `issuingAuthority`: Responsible statutory body or ministry.
- `officialSourceUrl`: Official `https://` URL supporting that rule.
- `publicationDate`: `YYYY-MM-DD` or `null`.
- `effectiveDate`: `YYYY-MM-DD` or `null`.
- `jurisdiction`: `{ level, states, districts, localBody }`.
- `lastVerifiedAt`: `YYYY-MM-DD`.
- `status`: `'active' | 'expired' | 'paused' | 'unavailable' | 'awaiting_verification'`.

---

## 2. Source Verification & Staleness Process

1. **Official sources only:** Verify rules and portal URLs against `.gov.in` or `.nic.in` sources (`ccdisabilities.nic.in`, `ccpdcourt.gov.in`, `depwd.gov.in`, `pgportal.gov.in`, `indiacode.nic.in`, or official State Commissioner / Social Justice portals).
2. **Never invent missing details:** Keep `publicationDate: null` / `effectiveDate: null` when dates are unprinted on the source. Keep `submissionPortalUrl: null`, `summary: null`, or `contactDetails.helplineOrPhone: null` whenever an item has not been verified from a current official notice, and set `status` to `'unavailable'`, `'paused'`, or `'awaiting_verification'`.
3. **Never promise legal outcomes:** `evaluateOfficeChannelEligibility`, `recommendGrievancePathway`, and `buildNeutralComplaintSummary` attach `NON_GUARANTEE_DISCLAIMER` and never claim admission, relief, or binding timelines beyond published statutory notices.
4. **180-day staleness threshold (`STALE_SOURCE_MAX_AGE_DAYS = 180`):**
   - `isSourceStale(lastVerifiedAt, referenceDate)` marks records older than 180 days as stale.
   - `getEffectiveOfficeState()` sets `canShowVerifiedDetails: false`, displays a **"Needs re-verification"** banner, and withholds un-rechecked follow-up deadline guidance.
   - To refresh a stale entry, re-verify the live official website, update changed `rules.*` / `contactDetails` fields, and set `lastVerifiedAt` to today's `YYYY-MM-DD` date.

---

## 3. Privacy Controls & Workflow Integration

- **PII & credential screening:** `hasSensitivePersonalData()` blocks Aadhaar, PAN, UDID numbers, phone numbers, email addresses, IFSC/bank details, OTPs, passwords, and case numbers across search inputs, shareable URLs, neutral summary drafts, and private notes.
- **URL isolation:** `buildSafeGrievanceShareUrl()` serializes only allowlisted coarse filter keys (`office`, `domain`, `scope`, `state`, `status`, and non-PII `q`). Private notes and summary builder drafts are never placed in URLs or analytics.
- **Consent-gated browser storage (`chs_disability_grievance_navigator_v1`):** Requires explicit opt-in consent before writing to `localStorage` via `safeStorageWrite()`, and supports per-note delete, summary draft clear, JSON export, and full consent-withdrawal purge.
- **Existing workflow integration:** Cross-links directly to `/accessibility-tracker`, `/accessibility-audit-workspace`, `/udid-journey-navigator`, and `/legal-services-authority` instead of duplicating timeline vaults or legal-aid guides.

---

## 4. How Maintainers Add Another Jurisdiction (State / UT)

1. **Confirm canonical State/UT name:** Choose the exact string from `INDIAN_STATES_AND_UTS` in `src/data/jurisdictions.js`.
2. **Verify an official State source:** Locate the State Commissioner for Persons with Disabilities portal (`https://...gov.in` or `...nic.in`) or check the States/UTs directory on `https://www.ccdisabilities.nic.in/`.
3. **Add a record in `src/data/disabilityGrievanceNavigatorData.js`:**
   - Set `officeCategory: 'state_commissioner'`, `jurisdiction: stateJurisdiction('<State Name>')`.
   - Set `status` truthfully (`'active'` only when official portal, receivable complaints, submission method, and required material are confirmed; otherwise `'awaiting_verification'`, `'paused'`, or `'unavailable'`).
   - Leave unconfirmed phone/email/deadline fields as `null`.
4. **Run provenance and filter tests:**
   ```bash
   npx vitest run \
     src/services/disabilityGrievanceNavigatorService.test.js \
     src/services/disabilityGrievanceNavigatorStorage.test.js \
     src/pages/DisabilityGrievanceNavigatorPage.test.jsx
   ```

---

## 5. Automated & Manual Testing

### Automated Tests

```bash
npx vitest run \
  src/services/disabilityGrievanceNavigatorService.test.js \
  src/services/disabilityGrievanceNavigatorStorage.test.js \
  src/pages/DisabilityGrievanceNavigatorPage.test.jsx \
  src/utils/translationCoverage.test.js \
  src/pages/Services.test.jsx
```

### Manual Verification Steps

1. **Mobile & desktop layout:** Open `/disability-grievance-navigator` at 375px and 1280px viewports; verify cards, filters, and neutral summary builder fields stack cleanly with 44px minimum touch targets and zero horizontal overflow.
2. **Keyboard & screen-reader checks:** Tab through skip links, office tier tabs (`aria-pressed`), filter selects, card actions (`aria-expanded`), and form fields; confirm `:focus-visible` outlines, `role="alert"` on missing State/UT in the channel finder or PII input, and `role="status"` announcements.
3. **High contrast & scalable text:** Enable High Contrast and XLarge text from the Accessibility Toolbar and verify badges, provenance tables, and URLs wrap cleanly (`overflow-wrap: anywhere`) without overlapping.
4. **Neutral complaint summary builder:** Select an office via *"Draft neutral summary"*, fill a subject and factual summary, verify the generated text includes `NON_GUARANTEE_DISCLAIMER`, test PII blocking (`user@example.com` or `9876543210`), and download `.md`.
5. **Privacy & offline checks:** Enable local storage consent, save a private follow-up note, export JSON, copy a safe filter link (verifying notes/drafts are omitted), delete all local data, and verify offline mode renders cached records cleanly.
6. **Language fallback:** Switch to `hi`, `bn`, or `ta` and confirm interface fallback notices and English record fallback labels render cleanly.
