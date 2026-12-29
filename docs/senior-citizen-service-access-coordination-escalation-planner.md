# Senior Citizen Service Access Coordination & Escalation Planner (`#7502`)

## Route & Conflict-Free Registration
- **URL:** `/learn/senior-citizen-service-access-coordination-escalation-planner`
- **Auto-discovered route file:** [`src/learn/routes/senior-citizen-service-access-coordination-escalation-planner.js`](../src/learn/routes/senior-citizen-service-access-coordination-escalation-planner.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. **Zero edits** are required to `src/App.jsx`, `src/components/Navbar.jsx`, or shared locale files.
- **Related Civic Help Setu workflows (cross-linked, not duplicated):**
  - `/learn/senior-citizen-helpline-escalation-guide` — Senior Citizen Helpline Service Scope & Escalation Guide
  - `/learn/senior-citizen-pension-application-status-guide` — Senior Citizen Pension Application Status Guide
  - `/learn/senior-citizen-pension-life-certificate-channel-finder` — Life Certificate Channel Finder
  - `/learn/senior-hospital-registration-assistance` — Senior Citizen Hospital Registration Assistance
  - `/learn/government-old-age-home-admission-inspection` — Government Old Age Home Admission & Inspection Guide
  - `/learn/family-maintenance-application-route-explainer` — Family Maintenance Application Route Explainer

## Scope & Informational-Only Boundary
This feature is strictly an **informational service-access coordination and escalation governance workspace**. It clearly distinguishes informational guidance from official government actions and does **not**:
- file pension claims, Maintenance Tribunal petitions, legal-aid applications, or grievances,
- decide statutory eligibility, issue tribunal orders, or replace legal representation, or
- request, accept, or retain passwords, OTPs, PINs/MPINs, Aadhaar/PAN, bank account numbers, medical diagnoses, residential addresses, or beneficiary names.

For immediate safety or distress, the workspace prominently routes users to **Elderline 14567 (toll-free, daily 8 AM – 8 PM IST)**, **112 (24×7 National Emergency Response Support System)**, and **108 / 102 (Public Ambulance Services)**.

## Architecture Notes

### Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/senior-citizen-service-access-coordination-escalation-planner.js` | Conflict-free auto-discovered route definition. |
| `src/features/seniorCitizenServiceAccessPlanner/schema.js` | Workflow stage enums, 6 RBAC role definitions, transition matrix, review gates, jurisdiction tiers & bounds, service domains, uncertainty/ambiguity enums, and structural validators. |
| `src/features/seniorCitizenServiceAccessPlanner/privacy.js` | Spoof-resistant HTTPS `.gov.in`/`.nic.in` allowlist validator, credential-prompt blocker, senior-citizen PII/medical/financial case redactor, masked handle validator, and CWE-1236 CSV neutralization. |
| `src/features/seniorCitizenServiceAccessPlanner/catalog.js` | Emergency contacts, jurisdiction-specific configuration profiles (`emergency_helpline`, `national`, `state`, `district_tribunal`), statutory authority hierarchy (Senior Citizens Act, 2007 & allied schemes), RACI matrix, cross-links, and 8 seed records spanning every stage & uncertainty state. |
| `src/features/seniorCitizenServiceAccessPlanner/engine.js` | Source freshness evaluator, uncertainty derivation, non-binding escalation timeline estimator, separation-of-duties (SoD) checker, publish readiness analyzer, role-guarded transition engine, ambiguity hold/resolution workflow, immutable version diffing, non-destructive rollback draft creator, local correction draft generator, filtering, KPIs, and safe JSON/CSV/TXT exports. |
| `src/features/seniorCitizenServiceAccessPlanner/storage.js` | Versioned `localStorage` (`chs.senior_citizen_service_access_planner.v1`) with strict schema re-validation, corrupt-payload recovery, optional **Session-Only Mode**, and SSR/private-mode memory fallback. |
| `src/features/seniorCitizenServiceAccessPlanner/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/seniorCitizenServiceAccessPlanner/PlannerPanels.jsx` | Accessible responsive panels for Service & Escalation Queue, Review & Ambiguity, Versions & Audit, Roles & Policy, and New Plan & Privacy. |
| `src/features/seniorCitizenServiceAccessPlanner/SeniorCitizenServiceAccessPlanner.jsx` | Main workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, role-perspective switcher, larger-text accessibility toggle, session-only toggle, offline banner, loading/error/retry states, compact print toggle, and live announcements. |
| `src/features/seniorCitizenServiceAccessPlanner/workspace.css` | Mobile-first responsive CSS with ≥44px touch targets, high-contrast `:focus-visible`, large-text mode, `prefers-reduced-motion`, and `@media print`. |

### Workflow State Machine
```mermaid
flowchart LR
  draft["Draft"] --> in_source_review["Source Verification"]
  in_source_review --> in_escalation_review["Escalation & Jurisdiction Review"]
  in_escalation_review --> in_accessibility_legal_review["A11y & Disclaimer Review"]
  in_accessibility_legal_review --> ready_for_publish["Ready for Publish"]
  ready_for_publish --> published["Published (Informational)"]
  ready_for_publish --> ambiguity_hold["Ambiguity Hold"]
  published --> ambiguity_hold
  published --> suspended_stale["Suspended (Stale)"]
  published --> archived["Archived (Superseded)"]
  ambiguity_hold --> in_source_review
  suspended_stale --> in_source_review
  ambiguity_hold --> archived
  suspended_stale --> archived
```

### Roles & Separation of Duties
Six distinct role perspectives govern lifecycle decisions:
1. **Citizen / Caregiver (Read-Only):** Views published pathways, official links, source dates, and uncertainty states; creates local-only correction drafts (`transmitted: false`).
2. **Service Coordination Drafter:** Creates drafts and proposes escalation ladders; cannot approve its own records.
3. **Official Source Verifier:** Approves `source_verification` gate after checking HTTPS `.gov.in`/`.nic.in` links and publication/effective/verified dates.
4. **Jurisdiction & Escalation Reviewer:** Approves `escalation_authority` gate verifying statutory authority ordering (e.g., Conciliation Officer → SDO Maintenance Tribunal → DM Appellate Tribunal).
5. **Accessibility & Legal Disclaimer Reviewer:** Approves `accessibility_disclaimer` gate auditing plain-language clarity, phone/walk-in fallbacks, and informational disclaimers.
6. **Publishing & Governance Approver:** Publishes ready pathways after distinct-reviewer quorum is met, accepts non-blocking ambiguities with explicit public disclaimers, suspends stale records, archives superseded entries, and updates jurisdiction policies.

**Separation of Duties (SoD):** A drafter handle cannot approve any gate on its own record, and the same masked handle cannot approve multiple distinct gates on the same record.

### Privacy-by-Design Safeguards
- Zero backend transmission (`transmitted: false` on exports and correction drafts).
- Optional **Session-Only Mode** keeps edits purely in memory with zero `localStorage` writes.
- `validateOfficialSourceUrl()` enforces HTTPS allowlisted `.gov.in`/`.nic.in` domains and rejects lookalikes (e.g., `nsap.nic.in.evil.example`), `http://`, embedded credentials, IP literals, `localhost`, and URL shorteners.
- `containsCredentialRequestPrompt()` and `detectSensitiveCaseDetails()` hard-block OTP/password/MPIN prompts, ID/medical document uploads, beneficiary names, Aadhaar/PAN/IFSC/bank account numbers, tribunal/PPO/FIR/MRN references, and residential addresses.
- `redactSensitiveText()` scrubs PII before saving notes or generating local exports.
- `exportAuditLogAsCsv()` applies CWE-1236 formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Configuration Guidance

### Jurisdiction Profiles
| Tier | Default Cadence | Min Distinct Reviewers | Default Window | Emergency Check | Offline Fallback |
| --- | ---: | ---: | ---: | :---: | :---: |
| `emergency_helpline` (14567 / 112) | 30 days | 3 | 1 day | Required | Required |
| `national` (NSAP / Jeevan Pramaan / NALSA / CPGRAMS) | 90 days | 3 | 30 days | Required | Required |
| `state` (State Social Welfare / Health) | 90 days | 3 | 30 days | Required | Required |
| `district_tribunal` (SDO / DM Tribunal) | 60 days | 2 | 45 days | Required | Required |

- Cadence bounds: **14–365 days** (`POLICY_BOUNDS`).
- Quorum bounds: **2–4 distinct masked reviewer handles**.
- Escalation window bounds: **1–180 days**.
- Freshness thresholds: **Verified Fresh** (`<= 90d`), **Aging** (`91–180d`), **Stale** (`> 180d`, blocks publish), plus **Dates Incomplete**, **Conflicting Sources**, and **Source Unavailable**.

## Manual Verification Steps
1. Open `/learn/senior-citizen-service-access-coordination-escalation-planner` and confirm the single `<h1>`, **Informational Guidance Only** notice, **14567 / 112 / 108** emergency banner, KPI strip, official HTTPS links, published/effective/verified dates, and uncertainty badges.
2. Test keyboard navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`) across all five tabs and verify visible `:focus-visible` outlines.
3. In **Service & Escalation Queue**, filter by stage (`ambiguity_hold`), tier (`district_tribunal`), and uncertainty (`stale` / `conflicting_sources`), then change the **Reference start date** in the escalation timeline estimator and verify estimated dates update with the non-binding notice.
4. In **Review & Ambiguity**:
   - Confirm self-approval is blocked when entering drafter handle `SC-DFT-01` as **Escalation Reviewer** on `SC-NAT-LEGAL`.
   - Raise a blocking ambiguity flag with auto-hold checked and confirm transition to `ambiguity_hold`.
   - Switch to **Publishing Approver** and test **Accept w/ Public Disclaimer**.
5. In **Versions & Audit**, compare `v1` vs `v3` on `SC-EMG-14567`, click **Create Non-Destructive Rollback Draft from v1**, and confirm previous snapshots remain intact while gates reset to `pending`. Inspect **JSON**, **CSV**, and **TXT** export previews (`transmitted: false`).
6. In **Roles & Policy**, inspect statutory authority relationships, RACI matrix, and related guides. As **Publishing Approver**, enter cadence `5` and confirm inline validation error feedback.
7. In **New Plan & Privacy**, enter `https://nsap.nic.in.evil.example/` and text containing `enter your OTP` to confirm hard blocking, then generate a **Local Source Correction Report Draft** (`transmitted: false`).
8. Toggle **हिन्दी**, **Larger Text**, **Session-Only Mode**, and **Compact Print View** to verify accessible responsive behavior.

## Automated Verification Commands
```bash
npx vitest run src/features/seniorCitizenServiceAccessPlanner src/learn/LearnRoutes.test.jsx
npx eslint src/features/seniorCitizenServiceAccessPlanner src/learn/routes/senior-citizen-service-access-coordination-escalation-planner.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/seniorCitizenServiceAccessPlanner src/learn/routes/senior-citizen-service-access-coordination-escalation-planner.js
npm run build
```
