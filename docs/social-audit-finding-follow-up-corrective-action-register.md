# Social Audit Finding Follow-Up and Corrective Action Register (`#6952`)

## Route & Conflict-Free Registration
- **URL:** `/learn/social-audit-finding-follow-up-corrective-action-register`
- **Auto-discovered route file:** [`src/learn/routes/social-audit-finding-follow-up-corrective-action-register.js`](../src/learn/routes/social-audit-finding-follow-up-corrective-action-register.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. **Zero edits** are required to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale JSON files.
- **Related existing Civic Help Setu guides (cross-linked, not duplicated):**
  - `/learn/rti-application-transfer-first-appeal-checklist`
  - `/rti-request-design-studio`
  - `/grievance-department-routing`
  - `/learn/grievance-transfer-continuity-graph`
  - `/learn/ward-budget-detective`
  - `/learn/community-budget-assembly`
  - `/learn/school-midday-meal-tracker`
  - `/learn/social-security-grievance-ombudsperson`

## Scope & Non-Impersonation Policy
This workflow is strictly an **information and navigation aid**. It does **not**:
- publish official social audit reports or Action Taken Reports (ATRs),
- determine guilt, liability, legal rights, or official para closure,
- dispatch emergency services (urgent physical threats or retaliation direct users to `112`, local police, and DLSA free legal aid via `nalsa.gov.in`), or
- guarantee recovery, disciplinary action, or administrative outcomes.

## Module Structure
| File | Responsibility |
| --- | --- |
| `src/learn/routes/social-audit-finding-follow-up-corrective-action-register.js` | Conflict-free route registration auto-discovered by `LearnRoutes.jsx`. |
| `src/features/socialAuditFindingFollowUp/schema.js` | Governance tier enums (`central`, `state`, `district`, `local_body`), status/severity enums, freshness thresholds, and metadata/entry validators. |
| `src/features/socialAuditFindingFollowUp/privacy.js` | Allowlisted HTTPS-only official URL validator, PII/credential/job-card/GPS/party-name detection & redaction, masked finding reference validator, and CWE-1236 CSV neutralization. |
| `src/features/socialAuditFindingFollowUp/catalog.js` | 11 state SAU profiles, 18 official HTTPS sources with `lastVerifiedDate` and `ruleVersion`, 6 scheme domains, 5 finding categories, 7 ATR follow-up stages, 9 status explanations, document checklist, escalation ladder, cross-links, and 3 illustrative samples. |
| `src/features/socialAuditFindingFollowUp/engine.js` | Deterministic freshness evaluation, jurisdiction routing planner, source filtering, checklist selector, sanitized register CRUD/overdue/summary logic, non-transmitted correction draft builder, and JSON/CSV/TXT exports. |
| `src/features/socialAuditFindingFollowUp/storage.js` | Versioned browser `localStorage` (`chs.social_audit_follow_up_register.v1`) with corrupt-payload recovery and SSR/private-mode memory fallback. |
| `src/features/socialAuditFindingFollowUp/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy plus social-audit glossary. |
| `src/features/socialAuditFindingFollowUp/RegisterPanels.jsx` | Point-of-use `SourceMetadataCard`, pathway finder, document checklist & stages, local corrective action register & correction draft builder, and escalation/glossary panels. |
| `src/features/socialAuditFindingFollowUp/SocialAuditFollowUpRegister.jsx` | Main accessible guided workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, offline detection, compact/print toggle, and loading/empty/error/retry states. |
| `src/features/socialAuditFindingFollowUp/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

## Data Flow & Privacy Guarantees
```text
Resident inputs (jurisdiction choices, masked finding ref, factual notes)
        │
        ▼
Client-side validation & redaction (privacy.js + engine.js)
  • Rejects raw phone, Aadhaar-like 12-digit IDs, PAN, and long unmasked references
  • Redacts Aadhaar, PAN, email, UPI, phone, OTP/secrets, bank/IFSC, job-card IDs,
    5+ decimal GPS coordinates, and labeled private/witness/official names
  • Neutralizes CSV formula prefixes (=, +, -, @, \t, \r)
        │
        ▼
Browser localStorage only (storage.js — memory fallback if unavailable)
  • Key: chs.social_audit_follow_up_register.v1
  • Zero network requests, zero backend storage, zero telemetry payload
  • Strict provenance separation: `user_entered` (`officiallyConfirmed: false`) vs. `illustrative_sample`
```

All official links are validated against `ALLOWED_OFFICIAL_HOSTS` using `safeHttpsUrl()` (HTTPS-only, no credentials, no localhost, no IP literals, no URL shorteners).

## Source Maintenance Cadence
Every source entry in `catalog.js` includes:
- `authority` (issuing ministry, department, or Social Audit Unit)
- `sourceUrl` (allowlisted `https:` government URL)
- `lastVerifiedDate` (`YYYY-MM-DD` or `null` when pending review)
- `geography` (jurisdiction scope)
- `ruleVersion` (scheme/circular snapshot tag)
- `tier` (`central`, `state`, `district`, or `local_body`)
- `fallbackChannel` (offline/physical office inspection route)

Freshness thresholds evaluated by `evaluateSourceFreshness()`:
- **Verified:** `<= 90` days old
- **Aging:** `91–180` days old (caution banner shown)
- **Stale:** `> 180` days old (e.g., `src-up-sau-stale`)
- **Incomplete:** missing/pending `lastVerifiedDate` (e.g., `src-od-ossaat`)
- **Conflicting:** diverging status reports across portals/registers (e.g., `src-ka-rdpr-conflict`)
- **Unavailable:** portal feed intermittently unreachable (e.g., `src-rj-portal-unavail`)

Maintainers should re-verify every official link at least every **180 days**, update `lastVerifiedDate` and `ruleVersion`, keep offline fallbacks accurate, and preserve transparent caution flags rather than deleting incomplete or disputed entries.

## Correction Reporting Workflow
1. Open **Tab 4: Action Register & Corrections → Source Correction Report Draft**.
2. Choose the `sourceId`, issue type (`outdated_url`, `wrong_authority`, `rule_update`, `missing_district`, or `conflicting_info`), optional official `https://` `.gov.in`/`.nic.in` replacement URL, and a brief factual description.
3. Click **Prepare Redacted Correction Draft**. `scanSensitiveText()` and `redactSensitiveText()` strip PII and produce JSON with `transmitted: false`.
4. Review the redacted JSON and paste it manually into a GitHub issue referencing `#6952` and the `sourceId`.
5. Maintainers verify against an official `.gov.in` / `.nic.in` portal, update `catalog.js`, bump `CATALOG_RULE_VERSION` when appropriate, and re-run the checks below.

## Verification
```bash
npx vitest run src/features/socialAuditFindingFollowUp src/learn/LearnRoutes.test.jsx
npx eslint src/features/socialAuditFindingFollowUp src/learn/routes/social-audit-finding-follow-up-corrective-action-register.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/socialAuditFindingFollowUp src/learn/routes/social-audit-finding-follow-up-corrective-action-register.js
npm run build
```
