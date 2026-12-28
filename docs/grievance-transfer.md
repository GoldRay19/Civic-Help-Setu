# Grievance transfer and reopening guide (#6466)

Open /public-grievance-appeal-escalation-deadline and select Analyze grievance history. Choose the original portal. CPGRAMS coverage is for central ministries and departments only. State routes cover Tamil Nadu and Uttar Pradesh.

## Fictional walkthrough

Choose Tamil Nadu. Record a transfer to Revenue on 2026-01-05 with District changed. Add a disposal on 2026-01-08 with Reply lacks details. Expect the helpline route and a reminder about the one-time appeal. Repeat the entry to check duplicate rejection. Remove the disposal to see the district check again. Clear before changing cases.

The analyzer uses only dates and fixed categories. It sorts observations chronologically and uses the latest for preparation advice. Office categories cannot identify a particular office. The page keeps one temporary log per portal in memory, separate from the planner export. No background status checks, reference collection or filing occur.

## Maintenance

Check each linked portal and its FAQ before 90 UTC days elapse. Check transfer policy, feedback criteria, deadlines and contact routes separately. Record checked dates per reviewed source, splitting shared dates when necessary. Mark unavailable or unverified links accordingly. Any such source pauses the associated route. Link health is editorially reviewed. Add allowed domains in model.js for new portals.

Run npx vitest run --environment jsdom --globals src/features/grievanceTransfer/TransferAnalyzer.test.jsx src/pages/PublicGrievanceAppealWorkspace.test.jsx. Test focus from portal to date, status announcements and long URLs at 360px.
