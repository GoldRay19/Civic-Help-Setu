# Agricultural crop-loss tracker (#3785)

Open `/learn/workspaces/agricultural-crop-loss-tracker` from the record workspace index. The tracker complements the detailed PMFBY evidence workspace (#3166) with separate insurance, disaster-relief and state-compensation routes.

## Workflow and privacy

Enter a crop, affected area and event date when known. Select the routes to investigate and record each public notice's reference and publication date. Add notification, inspection, submission, appeal-preparation or response events for each route. Use Record notice version to retain each public notice revision. Adding a timeline event also records its current notice version when the reference and date are known. An event retains its state, season, year, source and notice reference at the time of entry. Changes to the current context are flagged for review. A selected route never establishes eligibility or automatic combination of assistance.

Evidence is an inventory of records held by the user. There are no document uploads or coordinate fields. Notes stay in memory unless the user explicitly saves a draft on the device. Private notes are excluded from text reports and printouts unless the user opts in. A user-editable follow-up letter is included for review. Saved browser data and downloaded files are unencrypted and may be visible on shared devices. Erase saved entries on shared devices and manage downloaded files separately.

The blank offline HTML worksheet contains no case data. It can be opened without a connection and supports local draft-file save and resume, report export and printing. Draft files contain entered notes. The main app works without network requests after loading, but a fresh offline app load depends on browser caching. Official links need a connection.

## Sources and limits

Source metadata lives in `src/data/cropLossSources.js`. The PMFBY official document index lists the 2023 guidelines. The Rajasthan relief department lists the 2022–26 SDRF/NDRF norms and the 2023 revision. That period is historical. Maharashtra's relief department and Jharkhand's crop-relief portal provide state reference pages. Their publication dates are not listed. All were checked on 2026-07-30. Other states are routed to official confirmation. These pages are starting points, and no current crop/state/season notice has been verified for an individual case.

No payment, deadline, eligibility or appeal outcome is calculated. The current scheme notice, insurer and responsible state or district office determine the applicable process. The 90-day source-review reminder is an editorial setting. A source index review does not verify the underlying season notice.

## Maintenance and QA

The agriculture content maintainer should check official links and current notices before each season and after amendments. Preserve prior source IDs when adding revisions and update checked dates only after reviewing the linked source. Add state-specific sources only when the authority and scope are confirmed. Have a domain reviewer check wording and translations before publication.

Run the crop tracker, workspace definition and existing insurance tests. Check the tracker at narrow and desktop widths, switch all four languages, add overlapping routes and events, change the season and notice, and inspect the warning. Download the blank worksheet and open it offline. Confirm private notes are omitted from reports by default, that draft files contain only the intended case data, and that saved browser data can be erased. Verify keyboard navigation, screen-reader labels and printing manually.
