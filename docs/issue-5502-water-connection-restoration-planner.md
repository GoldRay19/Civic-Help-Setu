# Public Water Connection Application Rejection and Road Restoration Follow-up Planner (#5502)

## Existing route and scope

Issue `#5502` extends the existing `water-connection-restoration-planner` learning route
(`/learn/water-connection-restoration-planner`, introduced for `#5482`) without adding a
duplicate route or modifying shared application routing files.

Residents and helpers can organize a delayed, deficient, or rejected new water connection
application separately from road excavation, post-work road reinstatement, and water service
activation. Each case records:

- Application milestones and document deficiency requests
- Site inspection notes and post-work road surface defects
- Official fee receipts, private contractor quotations, and unverified payment demands
- Written rejection notices (including verbal or blank rejections lacking a written order)
- Multiple municipal/utility departments, multiple contractors, and handoff records
- Sorted follow-up chronology, dynamic evidence checklist, and plain-text dossier export

## Non-inference and fee-separation guarantees

- **No feasibility or approval claims**: `analyzeCase` always enforces
  `technicalFeasibilityInferred: false` and `approvalGuaranteed: false`. Even when every
  document and official fee receipt is marked verified, the workspace never concludes that a
  connection is technically feasible or will be approved.
- **Strict four-track isolation**: `connection_eligibility`, `excavation`, `reinstatement`,
  and `service_activation` maintain separate statuses, milestones, documents, flags, and
  escalation routes. Open permit or road-completion records on `reinstatement` never raise a
  false `incomplete_application` flag under `connection_eligibility`.
- **Contradiction detection**: Marking `reinstatement` completed while post-work road damage is
  still recorded raises a high-priority reinspection flag.
- **Strict fee category separation**: `official_fee`, `contractor_quotation`, and
  `unverified_demand` totals are never summed together (`totalsAreSeparate: true`). Misclassified
  verification statuses and competing/revised official schedule versions are flagged separately.

## Local rules, official routes, and source verification dates

- Every curated jurisdiction (`General India`, `Mumbai · BMC`, `Chennai · CMWSSB & GCC`,
  `Bengaluru · BWSSB & BBMP`, and `Delhi · DJB`) links exclusively to verified `.gov.in` /
  `.nic.in` HTTPS URLs already verified in this repository and lists explicit `sourceType`,
  `publishedDate` (or unavailable), `effectiveDate` (or verify locally), and `lastVerified`
  dates.
- Real jurisdictions never fabricate official fee schedule circular numbers or effective dates.
  Users may optionally record a current circular tag from their utility portal (labelled
  unverified) or add local HTTPS source notes (URLs have credentials, query parameters, and
  fragments stripped via `sanitizeSourceUrl`).
- `evaluateSourceFreshness` rejects malformed calendar dates (such as `2026-02-31`), flags
  future verification dates, and marks records older than 90 days as stale for re-checking.

## Privacy and default redaction

- Household identifiers (`householdRef`, `applicationRef`, `consumerRef`, door/flat/house/plot
  numbers) and payment details (UPI IDs, UTR/receipt references, IFSC codes, cards, account
  numbers, Aadhaar, PAN, phone, email, OTP/PIN/password phrases) are redacted by default in the
  UI, chronology, and exported dossiers.
- Local browser persistence (`saveCaseLocally`) stores only a redacted snapshot and blocks raw
  hard secrets; `normalizeLoadedCase` safely recovers partial or malformed local snapshots.

## Tests and verification

Automated coverage (`src/features/waterConnectionRestorationPlanner/`) includes:

- Incomplete applications and quick document prompt tracking
- Missing written rejection reasons, rejected tracks without notices, and uncited written orders
- Road damage after work isolated strictly to `reinstatement` plus completion contradictions
- Multiple departments and contractors with disputed/incomplete/missing handoffs and same-actor
  handoff prevention
- Revised fee schedules, non-blended totals, fee classification warnings, and unverified demands
- Default redaction, HTTPS source sanitization, malformed date checks, WAI-ARIA tab keyboard
  navigation, SSR smoke rendering, and learn-route uniqueness
