# Eligibility rule history

Open **Eligibility comparison workspace** at `/eligibility-compare` and choose **Compare PM-KISAN rules**. The existing picker compares services and applicant answers. The new section uses only public historical excerpts and the existing computeServiceRuleDiff utility. It does not read applicant answers or determine eligibility.

## Archive and review

- The [original guidelines](https://pmkisan.gov.in/Documents/OPERATIONAL%20GUIDELINES.pdf) supply the scheme start and land conditions. The [revised FAQ](https://pmkisan.gov.in/Documents/RevisedFAQ.pdf?v=1) distinguishes launch from commencement and explains the change in questions 2 and 5–7. These are historical summaries of selected conditions. Recheck the official portal before acting.
- Report a correction through a repository issue with the version ID, clause ID and public link only. Maintainers verify the government document, effective date and amendments, then publish through reviewed commits. Git records reviewer changes and timestamps. There is no public write API or automatic link checker.
- Append a snapshot in versions.js with a unique versionId, source title, HTTPS document URL, effective date (YYYY-MM-DD), UTC checked timestamp to seconds, status, reviewer note and rules. Preserve the original authority, scope and prior snapshots. Use the same ruleId across versions for the same condition. Keep titles stable and change the plain-language value when meaning changes. The selector compares adjacent versions.
- Review every 90 days and on new notices. Set verified only after checking the original. Use unavailable, conflicting, incomplete, unverified or superseded as needed. Retain the last known source URL. Equal dates trigger a conflict warning. Invalid entries block loading until corrected. Record rechecks in Git without changing effective dates. Never update a shared check timestamp unless all associated documents were checked.
- The allowlist currently covers only national PM-KISAN sources. Add separate scope validation, links, guidance and tests before introducing another jurisdiction. Never merge different authorities into one history.
- Only checklist booleans persist in session storage for a version pair. Clear reviews on shared devices. Change the key prefix when changing task semantics. No new dependencies or database migration. Revert the integration commit to remove this panel.

## Verification

Run Vitest for src/components/schemeRuleDiff, EligibilityCompareWorkspacePage, serviceRuleDiffService and eligibilityWorkspaceService. With keyboard only, open the viewer, tab through both sources, check a step and reload. Reopen to confirm recovery. Verify that clearing resets progress, offline mode warns about links, and printing includes source URLs and excludes the surrounding applicant workspace. Check mobile width and the existing service picker independently.
