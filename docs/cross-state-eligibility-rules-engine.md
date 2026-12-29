# Cross-State Civic Service Eligibility Rules & Jurisdiction Engine (#7339)

A reusable, source-grounded rules and jurisdiction-routing architecture for Civic Help Setu workspaces, exposed at:

- Route: `/learn/cross-state-civic-service-eligibility-rules-engine`
- Public module entry: `src/features/crossStateEligibilityRulesEngine/index.js`

This feature reuses the repository's existing core primitives instead of duplicating them:

- `validateRuleSet`, `evaluate`, `detectConflicts`, `FORBIDDEN_FIELDS`, and `SENSITIVE_FIELDS` from `src/services/versionedEligibilityPolicyService.js`
- `normalizeJurisdiction` and `validateJurisdiction` from `src/services/jurisdictionService.js`
- `INDIAN_STATES_AND_UTS` from `src/data/jurisdictions.js`

## Architecture

### Specificity Layer Order (lowest → highest precedence)

1. `national` (1) — Central / All-India baseline guidelines and statutes
2. `state` (2) — State / Union Territory schedules, portals, and nodal authorities
3. `district` (3) — District implementation committees, DLSA, or field offices
4. `municipality` (4) — Urban Local Body / Municipal Corporation desks
5. `applicant_category` (5) — Category-specific checklists and follow-up overlays (e.g., PwD, woman applicant, senior citizen, economically weaker household, traditional artisan)

Higher-specificity active layers override broader baseline values for `fee`, `deadline`, `authority`, and `portal`, while recording every override in `evaluation.overrides`. When two active layers at **equal precedence** disagree, or an official source explicitly carries conflicting wording, the engine marks the field `conflicting` and preserves **all** competing claims.

### Temporal & Freshness Semantics

- Effective windows use half-open intervals `[effectiveFrom, effectiveTo)`:
  - `asOfDate < effectiveFrom` → `not_yet_effective` (excluded)
  - `asOfDate >= effectiveTo` → `expired` (excluded)
- Source verification freshness defaults to `staleThresholdDays: 180`:
  - `ageDays <= 180` → `verified`
  - `ageDays > 180` → `stale` (explicitly surfaced with age in days)
- All date comparisons use an explicit `asOfDate` parameter (never hidden clock calls).

### Handling Missing, Conflicting, Expired, and Unavailable Information

| Status | Meaning | Behaviour |
|---|---|---|
| `verified` | HTTPS `.gov.in`/`.nic.in`/`.sansad.in` source verified within 180 days | Displayed with source link, jurisdiction, and `lastVerifiedAt` date |
| `stale` | Verified source older than 180 days | Still traceable, flagged `[STALE]` for re-verification |
| `expired` | Past `effectiveTo` on checked date | Excluded from active evaluation; shown transparently in excluded layers |
| `not_yet_effective` | Starts after checked date | Excluded from active evaluation; shown transparently in excluded layers |
| `conflicting` | Competing official sources or equal-precedence layers disagree | Neither claim is silently chosen; all competing claims are listed |
| `missing` | Value not published in cited official notice | `value: null`; never invents a fee or deadline |
| `unavailable` | Schedule not locally indexed | `value: null`; directs user to official portal |

## Reusing in Other Civic Workspaces

```js
import {
  createWorkspaceEngine,
  CrossStateEligibilityEngine,
} from './features/crossStateEligibilityRulesEngine/index.js';

const engine = createWorkspaceEngine(myWorkspaceCatalog);
const catalogCheck = engine.validate();
const result = engine.evaluate({
  serviceId: 'my-service',
  jurisdiction: { state: 'Maharashtra', district: 'Pune', municipality: 'Pune Municipal Corporation (PMC)' },
  applicantCategory: 'senior_citizen',
  applicantInput: { age: 65 },
  asOfDate: '2026-12-28',
});
```

You can also embed `<CrossStateEligibilityEngine catalog={myWorkspaceCatalog} />` directly in any React page.

## Key Assumptions

1. **Independent informational scope:** Civic Help Setu is not affiliated with any government agency. Every result sets `advisoryOnly: true` and `requiresHumanDecision: true`.
2. **No live portal integration:** Every result sets `liveIntegration: false`. Live quotas, open registration windows, and application statuses must always be checked on official portals.
3. **No invented government values:** Where state/municipal fee schedules or statutory day counts have not been extracted from a primary notified schedule, the catalog stores `value: null` with status `missing` or `unavailable`.
4. **Data minimization:** Forbidden national-ID and biometric fields are rejected by `validateRuleLayer` and `validateApplicantInput`. Sensitive text patterns (Aadhaar-like, PAN, phone, email, IFSC, UPI, OTP/password) trigger live warnings and are redacted from copied summaries.
5. **Unverified sample timestamps:** The Karnataka Seva Sindhu entry carries an older `lastVerifiedAt` (`2026-04-10`) solely to demonstrate real stale-source detection; the archived Maharashtra notice (`effectiveTo: 2025-12-31`) demonstrates date-bounded exclusion.

## Update & Verification Process

1. **Add or update a source** in `src/features/crossStateEligibilityRulesEngine/catalog.js` using an HTTPS `.gov.in`, `.nic.in`, or `.sansad.in` URL, administering authority, jurisdiction scope, `locator`, and `lastVerifiedAt` (`YYYY-MM-DD`).
2. **Add or update a rule layer** referencing the source IDs in `sourceId`, `criterionSources`, and every `fee`/`deadline`/`authority`/`portal`/`evidenceChecklist` item.
3. **Preserve conflicts and gaps:** If two official documents disagree, set `status: 'conflicting'` with `competingClaims`. If a fee/deadline is not confirmed in an official notice, set `value: null` and `status: 'missing'` or `'unavailable'`.
4. **Run validation and tests:**
   - `npx vitest run src/features/crossStateEligibilityRulesEngine/`
   - `npx vitest run src/learn/LearnRoutes.test.jsx`
   - `npm run lint:security`
   - `npm run build`
5. **Review cycle:** Re-verify sources approaching the 180-day freshness threshold and update `lastVerifiedAt` only after checking the primary official portal/notification.
