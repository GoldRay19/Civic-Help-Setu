# Anganwadi service follow-up (#6463)

Open /anganwadi-calendar and choose Check services and report options. Coverage includes Lucknow and Khordha. National guidance describes service groups and the village health and nutrition day pattern. Odisha's menu is archival. The existing Lucknow demonstration calendar generates example dates. None of these sources confirms current opening hours, ration dates or a particular centre's stock.

## Fictional example

Select Lucknow, Cooked meal or snack, Service missed and 2026-01-01. Add an update. Expect the date and service in the suggested report. A duplicate is rejected. Choose Khordha to see the Odisha route and a separate empty log. Return to Lucknow to remove the event.

The new log uses fixed categories and dates in memory until navigation away. No documents, child details or complaint identifiers are needed. External portals handle submission and tracking. The existing community status form is separate.

## Maintenance

Review each government page before 90 UTC days elapse. Check programme changes, local notices, district contacts and grievance routes. Update checked per source, splitting shared dates if needed. Mark broken links unavailable and uncertain information unverified. Source checks are editorial. Add district-specific HTTPS hosts in model.js before expanding coverage.

Run npx vitest run src/features/anganwadiFollowUp/AnganwadiFollowUp.test.jsx src/pages/AnganwadiCalendarWorkspace.test.jsx src/services/anganwadiCalendarService.test.js. Verify keyboard navigation, status messages and wrapping at 360px.
