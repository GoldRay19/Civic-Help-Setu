# Forest Rights Act Community Claim Evidence and Gram Sabha Resolution Workspace (#3782)

A privacy-conscious educational and local preparation workspace for Individual Forest Rights (IFR — Form A), Community Rights (CR — Form B), and Community Forest Resource Rights (CFR — Form C) under the Forest Rights Act, 2006 and FRA Rules, 2007/2012.

## Routes & Key Files

- **Routes**: `/forest-rights-workspace`, `/fra-claim-workspace`, `/gram-sabha-resolution-workspace` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Domain Data & State-Language Hooks**: `src/data/forestRightsWorkspaceData.js`
- **Service, RBAC, Redaction & Offline Export**: `src/services/forestRightsWorkspaceService.js`
- **Consent-Gated Local Storage**: `src/services/forestRightsWorkspaceStorage.js` (allowlisted as `chs_fra_claim_workspace_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Workspace UI & Styles**: `src/pages/ForestRightsWorkspacePage.jsx`, `src/pages/ForestRightsWorkspacePage.css`
- **Tests**:
  - `src/services/forestRightsWorkspaceService.test.js`
  - `src/services/forestRightsWorkspaceStorage.test.js`
  - `src/pages/ForestRightsWorkspacePage.test.jsx`

## Core Guardrails & Capabilities

1. **Educational Guidance vs. Official Claim Submission**
   - Explicitly separates local educational preparation from official MoTA, State Nodal Department, Gram Sabha, SDLC, or DLC claim submission and never infers statutory eligibility.
2. **Privacy by Default (Non-Publication)**
   - Claimant names, map references/coordinates, and community evidence notes default to `PRIVATE_LOCAL` with `published: false` and `claimantNamesRedacted`, `mapsRedacted`, and `communityEvidenceRedacted` all set to `true`.
   - `validateNoCredentialsOrSensitivePII()` rejects Aadhaar, PAN, Passport, Voter ID, phone numbers, email addresses, IFSC codes, OTPs, passwords, and JWT/bearer tokens.
3. **Role-Based Access Control (RBAC) & Consent**
   - Enforces deny-by-default permissions across `PUBLIC_VISITOR`, `COMMUNITY_MEMBER`, `FRC_SECRETARY`, `GRAM_SABHA_COORDINATOR`, and `REVIEWER_ADMIN`.
   - Local storage requires explicit user opt-in consent and purges actor data upon revocation.
4. **Evidence Checklists, Templates, Manual Tracker & Offline Export**
   - Distinct checklists for IFR, CR, and CFR with `EMPTY`, `INCOMPLETE_EVIDENCE`, and `PREPARATION_COMPLETE` state evaluation.
   - Community-approved Gram Sabha minutes and resolution templates (FRC constitution, Form A/B approval, CFR/CFRMC Section 5 resolution, hearing minutes).
   - Manual tracking of objections, hearing dates, and document submissions.
   - Offline Markdown/JSON export with automatic redaction and source-linked FRA terminology glossary.
   - State-language content hooks, multilingual UI (`en`, `hi`, `bn`, `ta`), plain-language mode, low-bandwidth mode, and keyboard-accessible tabs.

## Verification

```bash
npx vitest run src/services/forestRightsWorkspaceService.test.js src/services/forestRightsWorkspaceStorage.test.js src/pages/ForestRightsWorkspacePage.test.jsx src/utils/routeDiagnosticsMonitor.test.js
npm run lint
npm run lint:security
npm run contracts:check
npm run build
```
