# Child Welfare Service Referral Directory Governance System (`#7503`)

## Route & Conflict-Free Registration
- **URL:** `/learn/child-welfare-service-referral-directory-governance-system`
- **Auto-discovered route file:** [`src/learn/routes/child-welfare-service-referral-directory-governance-system.js`](../src/learn/routes/child-welfare-service-referral-directory-governance-system.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. **Zero edits** are required to `src/App.jsx`, `src/components/Navbar.jsx`, or shared locale files.
- **Related Civic Help Setu workflows (cross-linked, not duplicated):**
  - `/learn/child-care-institution-safeguarding-portal` — Child Care Institution Safeguarding Portal
  - `/learn/child-sponsorship-educational-continuity-navigator` — Child Sponsorship & Educational Continuity Navigator
  - `/learn/anganwadi-service-access-nutrition-grievance-guide` — Anganwadi Service Access & Nutrition Guide
  - `/learn/social-audit-finding-follow-up-corrective-action-register` — Social Audit Finding Follow-Up Register

## Scope & Informational-Only Boundary
This feature is strictly an **informational referral-directory governance workspace**. It clearly distinguishes informational guidance from official government actions and does **not**:
- submit complaints, FIRs, missing-child reports, or statutory applications,
- issue Child Welfare Committee (CWC) orders, adoption approvals, or legal determinations, or
- request, accept, or retain passwords, OTPs, API keys, Aadhaar/PAN, child names, photographs, school details, or sensitive case records.

For immediate child safety emergencies, the workspace prominently routes users to **1098 (Childline, 24×7 toll-free under Mission Vatsalya)** and **112 (National Emergency Response Support System)**.

## Architecture Notes

### Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/child-welfare-service-referral-directory-governance-system.js` | Conflict-free auto-discovered route definition. |
| `src/features/childWelfareReferralGovernance/schema.js` | Workflow stage enums, 6 RBAC role definitions, transition matrix, review gates, jurisdiction tiers & bounds, uncertainty/ambiguity enums, and structural validators. |
| `src/features/childWelfareReferralGovernance/privacy.js` | Section 74 JJ Act minor-identity risk detector, spoof-resistant HTTPS `.gov.in`/`.nic.in` allowlist validator, credential-prompt blocker, PII/case-ref redactor, masked handle validator, and CWE-1236 CSV neutralization. |
| `src/features/childWelfareReferralGovernance/catalog.js` | Jurisdiction-specific configuration profiles (`emergency_routing`, `national`, `state`, `district`), statutory authority relationships (1098/112, CWC, DCPU, SJPU, CARA, NCPCR/SCPCR, NALSA), RACI matrix, cross-links, and 8 illustrative seed records spanning every uncertainty state and lifecycle stage. |
| `src/features/childWelfareReferralGovernance/engine.js` | Source freshness evaluator, uncertainty derivation, separation-of-duties (SoD) checker, publish readiness analyzer, role-guarded transition engine, ambiguity hold/resolution workflow, immutable version diff builder, non-destructive rollback draft creator, local correction draft generator, filtering, KPIs, and safe JSON/CSV/TXT exports. |
| `src/features/childWelfareReferralGovernance/storage.js` | Versioned `localStorage` (`chs.child_welfare_referral_governance.v1`) with strict schema re-validation, corrupt-payload recovery, optional **Session-Only Mode**, and SSR/private-mode memory fallback. |
| `src/features/childWelfareReferralGovernance/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/childWelfareReferralGovernance/GovernancePanels.jsx` | Accessible panels for Directory & Queue, Review & Ambiguity, Versions & Audit, Roles & Policy, and New Record & Privacy Intake. |
| `src/features/childWelfareReferralGovernance/ChildWelfareReferralGovernance.jsx` | Main workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, role-perspective switcher, session-only toggle, offline banner, loading/error/retry states, compact print toggle, and live announcements. |
| `src/features/childWelfareReferralGovernance/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

### Workflow State Machine
```mermaid
flowchart LR
  draft["Draft"] --> in_source_review["Source Verification"]
  in_source_review --> in_safeguarding_review["Safeguarding & Jurisdiction Review"]
  in_safeguarding_review --> in_accessibility_legal_review["A11y & Legal Disclaimer Review"]
  in_accessibility_legal_review --> ready_for_publish["Ready for Publish"]
  ready_for_publish --> published["Published (Informational)"]
  in_source_review --> ambiguity_hold["Ambiguity Hold"]
  in_safeguarding_review --> ambiguity_hold
  in_accessibility_legal_review --> ambiguity_hold
  ready_for_publish --> ambiguity_hold
  ambiguity_hold --> in_source_review
  ambiguity_hold --> in_safeguarding_review
  in_source_review --> changes_requested["Changes Requested"]
  in_safeguarding_review --> changes_requested
  in_accessibility_legal_review --> changes_requested
  ready_for_publish --> changes_requested
  changes_requested --> draft
  changes_requested --> in_source_review
  published --> suspended_stale["Suspended (Stale/Disputed)"]
  published --> draft
  published --> superseded["Superseded (Archived)"]
  suspended_stale --> in_source_review
  suspended_stale --> superseded
```

### Roles, Authority Relationships & Separation of Duties
Six masked-handle governance roles enforce independent verification (`CW-ROLE-00` format — never real names or emails):
1. **Directory Drafter (`CW-DFT-01`)** — drafts referral metadata and submits for source verification.
2. **Directory Custodian (`CW-CST-02`)** — maintains jurisdiction ownership, resubmits after change requests, and creates rollback drafts.
3. **Official Source Verifier (`CW-SRC-03`)** — approves the `source` gate after checking `.gov.in`/`.nic.in` links and dates.
4. **Child Safeguarding Reviewer (`CW-SFG-04`)** — approves the `safeguarding` gate after verifying Section 74 JJ Act compliance, 1098/112 routing, and CWC/DCPU/SJPU scope.
5. **A11y & Legal Disclaimer Reviewer (`CW-LEG-05`)** — approves the `accessibilityLegal` gate for plain language, bilingual coverage, offline fallback, and informational boundary.
6. **Publishing Approver (`CW-PUB-06`)** — publishes ready records, accepts non-blocking ambiguities with public disclaimers, suspends stale records, archives superseded entries, and configures jurisdiction policies.

**Separation of Duties (SoD):** A drafter handle cannot approve any review gate on its own record, and the same masked handle cannot approve multiple distinct gates on the same record.

### Privacy-by-Design Safeguards (Section 74 JJ Act, 2015)
- Zero backend transmission (`transmitted: false` on exports and correction drafts).
- Optional **Session-Only Mode** keeps edits purely in memory with no `localStorage` persistence.
- `detectMinorIdentityRisk()` blocks child names, minor photo requests, school details, and FIR/POCSO/CWC case references in drafts, review notes, and ambiguity flags.
- `containsCredentialRequestPrompt()` blocks text asking users to enter passwords, OTPs, PINs, or API keys.
- `redactSensitiveText()` automatically scrubs Aadhaar-like numbers, PAN, IFSC, emails, UPI handles, phone numbers, GPS coordinates, secrets, and labeled personal names.
- `exportAuditLogAsCsv()` applies CWE-1236 formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Configuration Guidance

### Jurisdiction Profiles
| Tier | Default Cadence | Min Distinct Reviewers | Emergency Check | Offline Fallback |
| --- | ---: | ---: | :---: | :---: |
| `emergency_routing` (1098 / 112) | 30 days | 3 | Required | Required |
| `national` (MWCD / CARA / NCPCR / NALSA) | 90 days | 3 | Required | Required |
| `state` (State WCD / SCPCR / Police) | 90 days | 3 | Required | Required |
| `district` (CWC / DCPU / SJPU) | 60 days | 2 | Required | Required |

- Cadence bounds: **14–365 days** (`POLICY_BOUNDS`).
- Quorum bounds: **2–4 distinct masked reviewer handles**.
- Freshness thresholds:
  - **Verified Fresh:** `<= 90` days old with published, effective, and verified dates present
  - **Aging:** `91–180` days old (warning)
  - **Stale:** `> 180` days old (publication blocker)
  - **Dates Incomplete / Conflicting / Unavailable:** explicit uncertainty badges blocking publish

### Official Source Allowlist (`privacy.js`)
Only HTTPS URLs matching `ALLOWED_OFFICIAL_HOSTS` (or their subdomains) are accepted. Lookalike suffix domains (e.g., `wcd.gov.in.evil.example`), `http://`, embedded credentials, IP literals, `localhost`, and URL shorteners are rejected.

## Manual Verification Steps
1. Open `/learn/child-welfare-service-referral-directory-governance-system` and confirm the single `<h1>`, prominent **Informational Guidance Only** notice, **1098 / 112** emergency banner, KPI strip, official HTTPS links, source dates, and uncertainty badges (`Verified Fresh`, `Aging`, `Stale`, `Dates Incomplete`, `Conflicting Sources`, `Source Unavailable`).
2. Test keyboard navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`) across all five tabs and verify visible `:focus-visible` outlines.
3. Open **Directory & Queue** and filter by stage (`ambiguity_hold`), tier (`district`), and uncertainty (`conflicting` / `stale`).
4. Open **Review & Ambiguity**:
   - Confirm role-disabled buttons when acting as **Directory Drafter**.
   - Switch to **Official Source Verifier** with a drafter handle (`CW-DFT-01`) on `CW-NAT-NCPC` and confirm separation-of-duties blocks self-approval.
   - Raise a blocking ambiguity flag on `CW-NAT-CARA` with auto-hold checked and confirm transition to `ambiguity_hold`.
   - Switch to **Publishing Approver** and verify **Accept w/ Public Disclaimer** updates the record disclaimer.
5. Open **Versions & Audit**, compare `v1` vs `v3` on `CW-NAT-1098`, create a **Non-Destructive Rollback Draft**, and confirm prior history remains intact while gates reset to `pending`. Inspect **JSON**, **CSV**, and **TXT** export previews (`transmitted: false`).
6. Open **Roles & Policy**, inspect the statutory authority relationships (CWC, DCPU, SJPU, CARA, NCPCR/SCPCR, NALSA) and RACI table. As **Publishing Approver**, try entering cadence `5` days to verify validation error feedback.
7. Open **New Record & Privacy**:
   - Try saving an `http://` link, a spoofed domain (`https://wcd.gov.in.evil.example/`), text containing `enter your OTP`, and text containing `child name: Aarav` to verify hard blocking.
   - Generate a **Local Source Correction Report Draft** and confirm `transmitted: false`.
8. Toggle **हिन्दी**, **Session-Only Mode**, and **Compact Print View** to verify accessible responsive behavior.

## Automated Verification Commands
```bash
npx vitest run src/features/childWelfareReferralGovernance src/learn/LearnRoutes.test.jsx
npx eslint src/features/childWelfareReferralGovernance src/learn/routes/child-welfare-service-referral-directory-governance-system.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/childWelfareReferralGovernance src/learn/routes/child-welfare-service-referral-directory-governance-system.js
npm run build
```
