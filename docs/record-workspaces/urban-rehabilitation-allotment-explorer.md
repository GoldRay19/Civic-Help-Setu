# Urban rehabilitation and resettlement: allotment draw, eligibility and appeal record explorer (#3191)

Route: `/learn/workspaces/urban-rehabilitation-allotment-explorer`. Definition: `src/data/recordWorkspaces/urban-rehabilitation-allotment-explorer.js`. Tests: `src/data/recordWorkspaceTests/urban-rehabilitation-allotment-explorer.test.jsx`.

## Purpose and scope
Families affected by notified urban rehabilitation and resettlement projects often have to navigate baseline eligibility surveys, draft and revised beneficiary rolls, computerized allotment draws, relocation schedules, and correction/appeal deadlines. Generic housing scheme discovery (such as PMAY-U or regular municipal housing lotteries) does not cover project-specific rehabilitation notifications, site-level cut-off rules, or statutory appeals.

This workspace provides a project-specific public record explorer and private household notebook that:
1. Indexes official project notifications, corrigenda, eligibility criteria, cut-off dates, anonymized list versions, and draw outcomes.
2. Explains correction/objection deadlines, statutory appeal windows, and competent authorities without predicting outcomes.
3. Compares draft and final anonymized records side by side while suppressing personal identifiers.
4. Lets a household maintain a private on-device checklist of its own receipt and token reference numbers (excluded from exported packets).
5. Clearly separates project-specific R&R notifications from general housing entitlements.

## Records
- **Project notification & eligibility rule (`projectNotification`)**: `projectKey`, project title, implementing authority, `competentAuthority`, `ruleScope` (`project_specific_rr`, `state_slum_policy`, `general_housing_scheme`), `noticeKind`, `versionLabel`, `notificationRef`, `notificationDate`, `eligibilityCutoffDate`, `eligibilityCriteriaSummary`, `objectionDeadline`, `submissionChannel`, `drawScheduledOn`, `relocationDate`, `sourceUrl`, and online `checkedOn` date. Supports side-by-side comparison.
- **Anonymized list & draw record (`anonymizedListEntry`)**: `projectKey`, `anonymizedId` (preserving split-household suffixes such as `/A`), `listStage` (`draft_survey`, `draft_v1`, `draft_revised`, `final_notified`, `draw_outcome`, `relocation_order`), `listVersion`, `listPublishedOn`, `eligibilityStatus`, `ineligibilityOrNote`, `drawRound`, `drawHeldOn`, `drawOutcome`, `allottedUnitCode`, `relocationScheduledOn`, `sourceDocRef`, `checkedOn`, and `privateNote` (excluded from packets). Supports side-by-side comparison.
- **Correction, objection or appeal record (`appealGrievanceRecord`)**: `projectKey`, `anonymizedId`, `filingKind`, `competentAuthority`, `submissionMode`, `filedOn`, `acknowledgementRef`, `hearingOn`, `orderStatus`, `orderRef`, `orderOn`, `appealWindowClosesOn`, `factualGrounds`, and `privateNote` (excluded from packets). Supports side-by-side comparison.
- **Private household reference checklist (`householdRefChecklist`)**: `projectKey`, non-identifying `householdAlias`, `linkedAnonymizedId`, private reference fields (`surveyTokenRef`, `objectionDiaryRef`, `drawSlipRef`, `relocationPassRef`, `appealDocketRef`, and `privateNote` — all marked `private: true` so they stay on the household's view and are omitted from exported packets), and readiness checkboxes.

## What it works out
- **List-version changes & draft vs. final comparison**: orders list entries chronologically by `listPublishedOn` and stage order, highlights eligibility or draw changes across versions (flagging downgrades from eligible to ineligible/omitted), refuses to guess order when publication dates are missing or conflict on the same day, flags allotted draws with ineligible status or relocation schedules with withheld outcomes, and generates privacy-redacted draft-vs-final comparisons (`compareDraftAndFinalRecords`).
- **Duplicate anonymized IDs**: normalizes list prefixes (`Anon. ID`, `Survey No.`, `Token`) while keeping split suffixes (`/A`, `/1`) intact; flags duplicate anonymized IDs within the same list version and stage, parent vs. split-household ambiguity (`W14-0108` vs `W14-0108/A`), double-allotted unit codes across distinct IDs in the same round, and cross-project anonymized ID collisions.
- **Privacy redaction & suppression**: blocks Verhoeff-valid Aadhaar, PAN, phone, email, and IFSC at field parsing (`buildRecord`); detects and redacts non-Verhoeff 12-digit numbers, Ration/BPL/Voter IDs, `Shri`/`Smt.`/`S/o`/`Beneficiary Name` hints, and India GPS coordinates (`detectPersonalIdentityExposure`, `redactPersonalIdentifiers`); and keeps all `private: true` reference numbers and notes out of comparisons and exported packets.
- **Deadline calculations & competent authorities**: resolves corrigenda (`resolveProjectNoticeVersions`), checks `evaluateDeadline` boundaries (`due_today` = 0 days, `closing_soon` <= 5 days, `passed` < 0 days), detects inverted notice/draw/relocation/hearing/order dates, checks objection filing timeliness against the active deadline, tracks elapsed grievance days against `DEFAULT_GRIEVANCE_SLA_DAYS` (30 days), and evaluates post-rejection statutory appeal windows.
- **Source provenance & project vs. general separation**: keeps official published sources (`projectGazette`, `authorityPortal`, `siteNoticeBoard`, `officeReceipt`, `rtiReply`) distinct from `secondaryCopy` and `own` notes, flags cross-source discrepancies side by side, flags missing official references or orphan links, checks 180-day online freshness (`FRESH_DAYS`), and separates `general_housing_scheme` entries from project-specific R&R notifications.

## Privacy & local-only behaviour
- Persistence is `device` (browser `localStorage`, **off by default**), with one-click `Erase everything on this page` and `Leave this page quickly` (`quickExit: true`).
- Optional photos of public notice boards or anonymized draw sheets have hidden EXIF/GPS metadata stripped in memory and are never saved; PDFs are refused.
- All records in `ws.example` and tests are synthetic fixtures (`URP-W14-PH1`, `ANON-W14-0108`, `PRIV-SURV-8841`).

## Sources (checked 2026-12-28)
- Ministry of Housing and Urban Affairs (`https://mohua.gov.in/`): urban housing schemes (including PMAY-U) and slum redevelopment policy frameworks.
- India Code (`https://indiacode.gov.in/`): RFCTLARR Act, 2013 and State Slum Areas / Urban Development Acts.
- Local Government Directory (`https://lgdirectory.gov.in/`): official ULB and ward directory.
- CPGRAMS (`https://pgportal.gov.in/`): central public grievance portal.
- National Legal Services Authority (`https://nalsa.gov.in/`): free legal aid through State and District Legal Services Authorities (helpline 15100).

## Limits
This explorer organizes published notifications, anonymized list versions, and private household checklists entered on the device. It does not parse PDFs, verify individual cut-off eligibility, or submit objections or appeals to any authority portal, and has not been reviewed by a qualified practitioner.
