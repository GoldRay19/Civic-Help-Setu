# Heritage repair records

Open /public-notice-archive → Explore heritage records. The existing visitor access navigator and condition timeline serve different purposes. This section connects proposed work with listing, committee review, consultation and complaint records. It uses the archive's offline state, date parser, LanguageContext fallback, card and button styles and safeHttpUrl. No new dependency or backend is required.

## Source review

The municipal scope is New Delhi Municipal Council only. Check the 2009 notification and Annexure A against later lists before relying on a listing. The 2005 consultation is closed historical context. HCC meeting 147 illustrates a specific evidence request and meeting 155 separates advice from municipal permission. The committee submission page links an annexure whose contents were unavailable for independent verification. Recheck that attachment before adding any required documents. Confirm the complaint channel on the NDMC services portal. Keep the June and September 2025 National Monuments Authority memoranda together. Confirm any newer instructions and the geographic boundary before describing a filing channel.

The archive maintainer should review links every 90 days and when amendments are reported. Check the issuer, host, jurisdiction, relevant page, dates, later versions and plain-language summary with another reviewer. Document the reason for corrections in the reviewer note and commit. The reviewer label describes an editorial role. Git review and commit history provide attribution. Only repository changes can publish records. The browser has no publication endpoint.

## Configuration

Add an approved jurisdiction and host in model.js. Add a unique id, scope, title and nonempty versions array in sources.js. Append full snapshots in order from version 1. Include an HTTPS url, checked UTC timestamp to seconds, reviewer, summary, note, status and published and effective dates (YYYY-MM-DD or null if unknown). Meeting dates are not assumed publication dates. Use verified, historical, incomplete, unverified, unavailable, conflicting or superseded. Keep the source URL on withdrawal. Unavailable versions have no active link. Versions may share a URL within one record. A different record may not claim the same document. Refresh the checked timestamp only after verification. The UI loads a bundled catalogue and does not monitor third-party outages.

## Privacy and checks

The optional chs:heritage-repair:v1 local draft holds task booleans and dated event categories until cleared. Never save identifiers or files. Preserve task order or version the key. Users should clear shared-device drafts. The print action includes all citations and chronology, excluding unrelated archive content. There is no submission or permission decision.

Run Vitest on src/features/heritageRepair, src/features/noticeCalendar, src/pages/PublicNoticeArchiveWorkspace.test.jsx and src/services/publicNoticeArchiveService.test.js. At 360px and desktop width use Enter to open, Tab through the authority filter and links, choose National and verify both versions. Save a check and date, remove the event, resume and verify restoration. Preview print, then clear. Test denied storage, offline mode, a rejecting loader and retry. Expect an explicit warning and no invented records.
