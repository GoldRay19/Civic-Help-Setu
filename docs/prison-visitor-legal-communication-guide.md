# Prison Visitor Procedure & Legal Communication Information Guide (#7808)

Route: `/learn/prison-visitor-legal-communication-guide` (auto-discovered via `src/learn/routes/prison-visitor-legal-communication-guide.js`; no changes required in `src/App.jsx`).

## Scope

Jurisdiction-aware public reference guide covering:
1. Official prison visitor procedures (state-specific portals separated from national baseline frameworks)
2. Permitted identity documents (without collecting or storing ID numbers)
3. Appointment channels (e-Mulakat / state portal verification; explicitly non-approving)
4. Accessibility arrangements (advance direct confirmation with concerned authorities)
5. Legal communication routes (NALSA Section 12(g) free legal aid, helpline 15100, PLAC/DLSA confirmation, CPGRAMS vs. RTI Online, NHRC)

## Safety & Non-Approval Guarantees

- **No visit approval implication**: Submitting a registration request on an official portal never implies approval. Validation rejects approval-implying fields (`visitApproved`, `bookingApproved`, `approvalConfirmed`, `slotGuaranteed`) and phrases (`"your visit is approved"`, `"guaranteed entry"`, `"booking confirmed"`).
- **No restricted facility details**: Validation rejects and strips restricted fields (`barrack`, `cellNumber`, `wardLocation`, `guardRoster`, `shiftRoster`, `escortSchedule`, `movementSchedule`, `securityProtocol`, `headcount`, prisoner/case/ID fields) and flags sensitive text in the local non-persisted preparation check.
- **Public official sources only**: `isOfficialPublicUrl` accepts only `https://` URLs on `.gov.in`, `.nic.in`, or explicitly allowlisted official SLSA domains (`dslsa.org`).

## Update Dates, Outdated Links & Direct Confirmation

Every record carries `publishedDate`, `effectiveDate`, `lastVerifiedDate`, `lastLinkCheckedDate`, `linkStatus`, and `confirmationStatus`.
- **Freshness window**: `STALE_AFTER_DAYS = 90`.
- **Link review window**: `LINK_MAX_AGE_DAYS = 90`. Links marked `outdated`, `redirected`, carrying `supersededBy` or `httpStatus >= 400`, failing official-domain checks, or exceeding 90 days since `lastLinkCheckedDate` are flagged automatically.
- **Direct confirmation escalation**: Records requiring local verification carry `confirmationStatus: 'direct-confirmation-required'`. General published records automatically escalate to `direct-confirmation-required` if the record is stale or its link is flagged.

## Verified Public Sources

Reuses strictly the official portals already documented in `docs/prison-legal-aid-navigator.md` and `src/data/legalAidDirectoryData.js`:
- `https://eprisons.nic.in` (`IN-UNION`)
- `https://eprisons.nic.in/NPIP/public/MyVisitRegistration.aspx` (`IN-UNION`)
- `https://www.mha.gov.in` (`IN-UNION`)
- `https://nalsa.gov.in/` (`IN-UNION`)
- `https://tiharprisons.delhi.gov.in/` (`IN-DL`)
- `https://dslsa.org` (`IN-DL`, verified `2026-03-05` — intentionally flagged as stale/outdated-check until re-verified)
- `https://mahaprisons.gov.in/` (`IN-MH`)
- `https://legalservices.maharashtra.gov.in` (`IN-MH`, verified `2026-02-28` — intentionally flagged)
- `https://prisons.tn.gov.in` (`IN-TN`)
- `https://wbcorrectionalservices.gov.in` (`IN-WB`)
- `https://kslsa.kar.nic.in` (`IN-KA`, verified `2026-03-01` — intentionally flagged; no Karnataka Prisons portal verified in this catalog yet)
- `https://pgportal.gov.in` (`IN-UNION`)
- `https://rtionline.gov.in` (`IN-UNION`)
- `https://nhrc.nic.in` (`IN-UNION`)

## Verification Commands

```bash
npx vitest run src/features/prisonVisitorLegalCommunicationGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/prisonVisitorLegalCommunicationGuide src/learn/routes/prison-visitor-legal-communication-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/prisonVisitorLegalCommunicationGuide src/learn/routes/prison-visitor-legal-communication-guide.js
npm run build
```
