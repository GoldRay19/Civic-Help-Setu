# Public grievance SLA prediction and escalation simulator (#2767)

## Purpose and non-negotiable separation
The feature has two separate outputs:
1. **Official SLA status** — calculated only from a currently checked, user-attested published policy and the recorded receipt timestamp.
2. **Predicted breach risk** — an advisory workload estimate from aggregate operational features.

The predicted risk must never modify the official due date, queue order, statutory appointment priority, eligibility, service access or penalty. An overdue official deadline is determined by the policy engine, not by the model. A high predicted risk is not proof that a grievance will breach its deadline.

## Architecture
- `slaApiAdapter.js`: HTTPS API boundary, short-lived bearer-token provider, idempotency header, no cookie credentials, typed retryable / terminal errors.
- `slaPolicyEngine.js`: policy provenance, effective-date checks, business-day calculation and deterministic deadline classification.
- `slaPredictionModel.js`: transparent heuristic model card, feature explanation, uncertainty band, Brier evaluation and Ed25519 manifest verification.
- `slaReviewWorkflow.js`: human review state machine, correction / appeal, retention request and audit events.
- `slaNotificationOutbox.js`: idempotency, bounded retry and manual fallback primitives.
- `slaRiskService.js`: shared validation, scoring, provenance, exports and evaluation helpers.
- `GrievanceSlaRiskSimulator.jsx`: responsive Learn dashboard and session-only demonstration workflow.

The API adapter is not connected to a production endpoint. No live grievance or applicant data is fetched or sent.

## Policy source and official deadline
A policy record requires:
- Non-identifying policy ID, issuing authority and jurisdiction.
- Service category and official HTTPS source URL.
- Publication date, effective date range and last checked date.
- Published SLA duration, calendar basis and policy version.
- A manual user attestation that the current official source was checked.

A browser attestation is not cryptographic government verification. The deadline engine suppresses calculation unless the policy is attested, effective on the receipt date and checked within the previous 90 days. Production deployment must independently verify official source content, authority identity, signatures / document integrity where available, and jurisdiction applicability.

Business-day calculation excludes weekends and accepts an explicit official holiday list. If the authority's rules use local holidays, closures, deemed receipt rules, paused clocks or special exceptions, those rules must be represented explicitly by a verified policy adapter. Do not assume a national holiday calendar is complete for every authority.

## Aggregate input schema
Each operational record uses:
- A non-identifying civic asset / office ID.
- Service category and receipt / observation timestamps.
- Remaining official SLA hours from the policy system.
- Aggregate queue age, pending cohort count and staffed service units.
- Published daily service capacity.
- Historical breach rate and a bounded workload trend.
- Aggregate source ID, source timestamp and quality state.

The schema rejects complainant name, phone, token number, application ID, grievance text and identity number fields. Do not add personal contact details, biometric data, free-text case descriptions or per-applicant waiting histories to the prediction pipeline.

## Risk model and limitations
The current model is an explainable logistic heuristic with versioned default weights. It uses:
- Backlog relative to published daily capacity.
- Pending workload relative to staffed service units.
- Time remaining before the official SLA deadline.
- Aggregate queue age.
- Recent workload trend.
- Historical breach rate for the service type.

It is not trained on production records and is not a validated machine-learning model. Default weights are illustrative and must be replaced only after approved training, calibration, bias review and independent evaluation. The uncertainty band is a sample-count / source-quality heuristic, not a statistical confidence interval.

## Evaluation
The service supports Brier score, threshold accuracy and comparison against a base-rate Brier baseline. Evaluation requires independent, correctly labelled historical outcomes. Report:
- Sample count and time period.
- Service category, jurisdiction and ward coverage.
- Brier score and baseline score.
- Calibration by probability bucket.
- False-positive and false-negative rates.
- Performance by ward / service group and data freshness.
- Confidence intervals and missing-data rates.

Do not claim operational predictive accuracy until the model outperforms a simple baseline on a representative held-out dataset and receives human governance approval.

## Human review, correction and appeal
The review state machine supports pending → in-review → corrected / appealed / closed, and corrected → appealed / closed. A review officer must provide a reason. Users retain a human correction / appeal route when source data, policy interpretation or model inputs are disputed.

Risk scores do not automatically escalate a case or notify an applicant. A reviewer must confirm the official deadline and source context before any lawful administrative action. The system does not replace a statutory grievance officer or the official escalation channel.

## Notification outbox and reliability
The outbox uses an idempotency key scoped to policy, record and action. Duplicate submissions return the existing item. Retry delays are exponential and bounded; after the retry limit, the item enters a failed state and the manual runbook applies. The current implementation only stores outbox entries in page memory; it does not send email, SMS or push notifications.

A production worker must use a durable queue, idempotent downstream provider requests, dead-letter handling, retry budgets, delivery receipts and a manual fallback. Never store personal phone numbers or email addresses in the public prediction record.

## Model integrity and signing
The model verification helper supports Ed25519 verification of a JSON manifest using a trusted raw public key and signature. Production deployment must pin public keys in a protected registry, track key versions, support rotation and revocation, protect private signing keys in a managed key service and log verification results. A valid signature proves the manifest was signed by the corresponding key; it does not prove the model is fair, accurate or appropriate.

## Threat model
| Threat | Mitigation / residual risk |
|---|---|
| Stale or fabricated SLA policy | Effective-date and 90-day recheck gate; production source verification required. |
| Manipulated aggregate counts | Authenticated source adapter, reconciliation, source-quality labels and audit. |
| Risk score used to penalise a citizen | Explicit advisory-only UI, no automatic action, reviewer / appeal workflow. |
| Personal data leaked into model input | Schema rejects common personal fields; production API must enforce allowlisted fields and payload scanning. |
| Reviewer privilege abuse | Least-privilege roles, separation of duties, server-side authorization and immutable audit required. |
| Duplicate notifications | Idempotency key and bounded retry; production provider must honor the key. |
| Model tampering | Ed25519 manifest verification, key rotation and protected signing infrastructure. |
| Outage / stale feed | Suppress risk estimate, keep verified official due date, manual fallback. |
| Unequal prediction quality across wards | Per-jurisdiction evaluation, calibration and fairness monitoring before operational release. |

## Retention and deletion
The prototype holds records in page memory and clears them on reload or the clear-session action. The documented planning target is 30 days, not an implemented production retention guarantee. Production data controllers must define lawful purpose, minimum retention, deletion approvals, backups / replicas, processor deletion, audit evidence and user correction rights. The UI retention role is not a substitute for server-side access control.

## Operating runbook
1. Confirm the source feed and policy source are current.
2. If the aggregate feed is unavailable, stale, future-dated or inconsistent, stop showing predicted risk.
3. Keep the official policy deadline visible only if the policy record is verified and effective.
4. Do not infer a deadline or escalate solely from the model.
5. Use the responsible office's manual review, correction and acknowledgement process.
6. Record the outage window and reconcile aggregate data after recovery.
7. Re-run evaluation after source schema, policy, model weights or staffing rules change.

## Access control and deployment
Reviewer and data-retention actions are UI-gated in this browser prototype. Production must enforce roles on the server, validate every transition, prevent self-approval where policy requires separation of duties, and use tamper-resistant audit storage. Use short-lived tokens, TLS, rate limiting, payload limits, idempotency, request tracing and least-privilege service accounts.

## Navigation and tests
Explore → Learn → Public grievance SLA risk prediction and escalation simulator.

Run:
`npx vitest run src/features/nsoc26-2767-sla-simulator`
