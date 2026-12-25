# Public Apprenticeship Employer Compliance & Training Quality Evidence Explorer (`#4904`)

## 1. Objective & Distinction from General Internship Discovery

Delivers an evidence explorer focused on **statutory apprenticeship programme records** (`Apprentices Act, 1961`, `Apprenticeship Rules, 1992`, **NAPS-2**, **NATS 2.0**, **DGT** designated trades, and **RDSDE / State Apprenticeship Adviser** channels), distinct from generic internship discovery.

- **Feature module**: `src/features/4904-apprenticeship-compliance-explorer/`
  - `apprenticeshipExplorerModel.js` — separates `employer`, `establishment`, `trade`, `trainingDuration`, `stipendDisclosure`, and `mentorDetails` as independent fields (`OPPORTUNITY_FIELD_KEYS`), attaches per-field `source` and `verificationStatus`, strictly blocks unverified `employer_claim` rows from being marked `isRegulatorConfirmed: true`, compares disclosed terms against statutory guidance (`compareTermsWithOfficialGuidance`), tracks programme notice & eligibility changes (`evaluateNoticeAndRuleChanges`), scans discrepancy text against PII and accusatory/defamatory wording (`scanSensitiveAndAccusatoryInput`), suppresses public aggregates below `5` (`buildDiscrepancySummary`), and builds printable offline evidence packets (`buildPrintableEvidencePacket`).
  - `__fixtures__/apprenticeshipFixtures.js` — official `.gov.in` / `.nic.in` portals (`apprenticeshipindia.gov.in`, `nats.education.gov.in`, `msde.gov.in`, `dgt.gov.in`, `ncvet.gov.in`, `indiacode.nic.in`), statutory minimum stipend and duration benchmarks, versioned notice & eligibility changes (`superseded`, `changed`, `stale`, `conflicting`), 5 illustrative opportunity snapshots covering compliant/unverified/gap/stale/conflicting states, and 8 pre-joining checklist items.
  - `apprenticeshipExplorerLocales.js` — multilingual UI labels (`en`, `hi`, `bn`, `ta`) and plain-language glossary; official statutory notices stay in English via `getServiceFallbackStatus`.
  - `apprenticeshipExplorerStorage.js` — memory-only by default; optional consent-gated local storage under `chs_apprenticeship_compliance_explorer_v1` (`safeStorageWrite`), plus sanitized `.json` draft export/import that resets checklist ticks if the opportunity revision or cited notice changes.
  - `ApprenticeshipComplianceExplorer.jsx` + `ApprenticeshipComplianceExplorer.css` — WAI-ARIA tabbed UI with keyboard navigation, low-bandwidth mode, plain-language toggle, and accessible status/alert regions.
- **Page & Routes**:
  - `src/pages/ApprenticeshipComplianceExplorerPage.jsx`
  - `/apprenticeship-compliance-explorer`, `/apprenticeship-evidence-explorer`, `/services/apprenticeship-compliance-explorer`
- **API & Admin Moderation Queue**:
  - `api/_lib/handlers/apprenticeship-compliance-reports.js` (`/api/apprenticeship-compliance-reports`)
  - `src/components/admin/ApprenticeshipComplianceReviewQueue.jsx` in `src/pages/Admin.jsx`

## 2. Explicit Non-Certification & Anti-Accusation Boundaries

- **Never certifies employer compliance**: `systemCertifiesCompliance: false` across model, UI, API, and printable summaries; certification/trust-score queries are actively refused (`detectComplianceCertificationPrompt`).
- **Unverified employer claims are never regulator-confirmed**: `normalizeOpportunityField` downgrades any `employer_claim` attempting to assert `registry_verified` or lacking an official `.gov.in`/`.nic.in` source.
- **Discrepancy reporting without publishing accusations**: `POST /api/apprenticeship-compliance-reports` accepts only neutral field-mismatch descriptions, rejects accusatory/defamatory terms (`fraud`, `scam`, etc.), named individuals, and PII, routes submissions to a Clerk admin-gated moderation queue, and public `GET` exposes only `< 5`-suppressed anonymized aggregates.

## 3. Verification Commands

```bash
npx vitest run \
  src/features/4904-apprenticeship-compliance-explorer/apprenticeshipExplorerModel.test.js \
  src/features/4904-apprenticeship-compliance-explorer/ApprenticeshipComplianceExplorer.test.jsx \
  src/pages/ApprenticeshipComplianceExplorerPage.test.jsx \
  api/_lib/handlers/apprenticeship-compliance-reports.test.js \
  tests/apprenticeship-compliance-regression.test.jsx
npm run lint:security
npm run contracts:check
npm run build
```

## 4. Manual Fallback

When offline or when `/api/apprenticeship-compliance-reports` is unavailable, applicants can use all embedded official scheme links, field comparisons, notice changelogs, pre-joining checklists, sanitized JSON exports, and printable offline evidence packets with `[FILL OFFLINE]` placeholders for verification directly on `https://apprenticeshipindia.gov.in/` or `https://nats.education.gov.in/`.
