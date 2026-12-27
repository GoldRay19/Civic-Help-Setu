# Electoral roll case navigator

At /voter-roll-assistant or /electoral-assistant, choose an existing task and open the case navigator. The worksheet uses recommendElectoralForm and splits Form 7 into proposed inclusion, existing entry and self-removal. Anyone responding to a notice should check with the issuing ERO. The first three checks measure personal preparation only. The existing reference tracker operates separately.

## Maintenance

Review the exact Election Commission PDFs and portal in src/features/electoralNavigator/sources.js every 30 days and after changes. Check the purpose, evidence text, office and jurisdiction. Do not infer effective dates from download dates. Unknown publication and effective dates remain null and are flagged. Verification covers the linked content only. Offline warnings reflect browser connectivity. Broken external links require editorial review.

Only repository maintainers should merge public changes. There is no browser write API for this catalogue. Append a sequential version with reviewer, reason in note, UTC checked timestamp and status. Keep earlier versions for audit through Git. Set unavailable, conflicting, superseded, incomplete or unverified as appropriate. These flags and stale checks withhold source summaries. Update exact URL allowlists in model.js after verifying redirects. Add local rules under separate scopes and test jurisdiction isolation. Bump the draft prefix when changing task order or action vocabulary.

## Privacy and testing

Only preset events, dates, path and checks are saved on request. Browser storage is scoped by account or shared guest, purpose and source versions. It is not encrypted. Avoid shared devices and clear each saved draft after use. Printing includes the personal timeline. Do not attach resident records to issues.

Run Vitest with --globals --environment jsdom against src/features/electoralNavigator, src/pages/VoterRollAssistantWorkspace.test.jsx and src/services/voterRollAssistantService.test.js. At 360px and desktop widths, open with Enter, tab to the PDF, check a task and save. Change Form 7 purpose and confirm no draft crosses paths. Resume the original purpose and check print preview includes the portal and excludes the reference tracker. Simulate a failed module load and retry after reconnecting.
