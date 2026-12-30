# Land Record Mutation, Inheritance and Appeal Workflow Navigator (`#6913`)

## Scope & Non-Goals

This standalone feature implements Issue **#6913** strictly as an **information and navigation aid**:

- **Route:** `/learn/land-record-mutation-inheritance-appeal-navigator-6913`
- **Auto-discovered route entry:** [`src/learn/routes/land-record-mutation-inheritance-appeal-navigator-6913.js`](../src/learn/routes/land-record-mutation-inheritance-appeal-navigator-6913.js)
- **Feature directory:** `src/features/landRecordMutationInheritanceAppeal6913/`
- **CSS namespace:** `.lrm6913-*`
- **Local storage key:** `chs_lrm6913_v1` (opt-in only)

It is **not** a government portal, filing system, legal determination, title guarantee, emergency dispatch system, or guarantee of outcome. Land revenue mutation entries (`Ferfar`, `Dakhil-Kharij`, `Namantaran`, `Patta`, `Pokkuvaravu`, `Intkal`, `Khatian`) record fiscal/revenue entries only and do not by themselves establish conclusive legal title.

## Files Added

- `src/learn/routes/land-record-mutation-inheritance-appeal-navigator-6913.js`
- `src/features/landRecordMutationInheritanceAppeal6913/schema.js`
- `src/features/landRecordMutationInheritanceAppeal6913/privacy.js`
- `src/features/landRecordMutationInheritanceAppeal6913/catalog.js`
- `src/features/landRecordMutationInheritanceAppeal6913/engine.js`
- `src/features/landRecordMutationInheritanceAppeal6913/storage.js`
- `src/features/landRecordMutationInheritanceAppeal6913/translations.js`
- `src/features/landRecordMutationInheritanceAppeal6913/navigator.css`
- `src/features/landRecordMutationInheritanceAppeal6913/NavigatorPanels.jsx`
- `src/features/landRecordMutationInheritanceAppeal6913/LandRecordMutationNavigator6913.jsx`
- `src/features/landRecordMutationInheritanceAppeal6913/engineAndPrivacy.test.js`
- `src/features/landRecordMutationInheritanceAppeal6913/LandRecordMutationNavigator6913.test.jsx`
- `src/features/landRecordMutationInheritanceAppeal6913/LandRecordMutationNavigator6913.ssr.test.jsx`
- `docs/issue-6913-land-record-mutation-inheritance-appeal-navigator.md`

## Data Flow & Privacy Safeguards

1. **Client-side execution only:** Jurisdiction routing, freshness scoring, document tailoring, exports, and correction-draft formatting all execute locally in the browser with zero server calls or external telemetry.
2. **Consent-gated persistence (`chs_lrm6913_v1`):**
   - `consentToStoreLocally` defaults to `false`; all session data stays in memory only.
   - `localStorage` is written only after explicit opt-in inside **Privacy & Local Notes**.
   - Disabling consent or selecting **Clear all local data** deletes `chs_lrm6913_v1` immediately.
   - Corrupt JSON, schema-version mismatches (`SCHEMA_VERSION !== '1.0.0'`), `SecurityError`, `QuotaExceededError`, and SSR environments recover cleanly with a visible notice.
3. **Minimization & automatic redaction (`privacy.js`):**
   - Detects and redacts OTP/PIN/passwords, emails, UPI IDs, PAN, IFSC codes, 12-digit Aadhaar-like numbers, Indian phone numbers, bank account numbers, 11–18 digit IDs, and ASCII control characters.
   - Masks receipt/case references to the last 4 alphanumeric characters (`****7654`).
   - Preserves `YYYY-MM-DD` dates and short survey/khasra identifiers (e.g., `142/3`).
4. **Public-view isolation & safe exports:**
   - `projectPublicSource()` drops any object marked `isPublicView: false`, `citizenSubmitted: true`, `isPrivate: true`, or holding a non-allowlisted URL before display or export.
   - Every CSV cell passes through `escapeCsvCell()` to neutralize spreadsheet formula injection (CWE-1236).
   - Every clickable external link is checked for credential-free HTTPS on an exact allowlisted `.gov.in` / `.nic.in` host (`ALLOWED_OFFICIAL_HOSTS`) and rendered with `rel="noopener noreferrer"`.

## Source Maintenance Procedure

1. Verify the active HTTPS endpoint and official government ownership before adding or changing any entry in `catalog.js`.
2. Add new verified hostnames to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
3. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `verificationStatus`. Leave `publicationDate` as `null` unless the exact primary gazette/circular PDF date is confirmed.
4. Preserve portal migrations, dual domains, partial scopes, and missing local feeds explicitly as `conflicting`, `outdated`, `partial`, `unavailable`, or `out_of_scope` with a plain-language `conflictOrGapNote`.
5. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if local storage structure changes) and run the verification suite below.

## Correction Reporting Workflow

1. Open **Sources & Freshness** and click **Report issue** on the relevant record (or open **Report Correction** directly).
2. Choose the affected source and category (`outdated_information`, `incorrect_requirement`, `broken_link`, `missing_information`, `conflicting_portal`, or `other`).
3. Enter a non-personal description (≥15 chars) and optional allowlisted HTTPS `.gov.in` / `.nic.in` link.
4. Any sensitive pattern detected is automatically redacted. Copy the sanitized Markdown draft and paste it into [`.github/ISSUE_TEMPLATE/incorrect_information.md`](../.github/ISSUE_TEMPLATE/incorrect_information.md). Drafts are never auto-submitted.

## Verification Commands

```bash
npx vitest run src/features/landRecordMutationInheritanceAppeal6913/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/landRecordMutationInheritanceAppeal6913 src/learn/routes/land-record-mutation-inheritance-appeal-navigator-6913.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/landRecordMutationInheritanceAppeal6913 src/learn/routes/land-record-mutation-inheritance-appeal-navigator-6913.js
npm run build
```
