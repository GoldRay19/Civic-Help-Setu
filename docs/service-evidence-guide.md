# Checking service guidance (#6966)

ServiceDetails passes the published service into ServiceEvidenceGuide. The guide reads existing unresolved conflicts by service ID and browser connectivity. The location answer and stage live in React memory and reset on service changes. No address, ID, file, tracking number, new storage or background request is needed. Opening a link leaves the site without a referrer. Offline mode requires an already loaded page.

## Maintaining the catalogue

Review the issuing office's public notice before updating src/data/services.js. Record department, jurisdiction level, states, districts and localBody where applicable. National coverage does not establish local eligibility. Check documents and steps against the same geography. Record ruleVersion only from a published rule. Keep guide lastVerified separate from each officialSources entry's name, url, verified and lastVerified (YYYY-MM-DD UTC). Set available to false for withdrawn links. Review domain exceptions in serviceEvidence.js before adding new hosts.

Recent means 0–30 days, review due 31–90 and outdated over 90. Higher confidence requires a named, verified recent source and accepted HTTPS URL. Missing or invalid dates never inherit the guide date. Unresolved conflicts override confidence. This is a catalogue assessment, not a live availability check or decision on eligibility.

## Corrections

Report the service name, geography, public URL and discrepancy to the civic support desk or the project's Incorrect Information issue template. Omit personal details and scans. Maintainers should compare notices, flag unresolved claims in the source conflict queue, and update verification dates only after review.

Run the ServiceEvidenceGuide and ServiceDetails Vitest suites. Check narrow and desktop widths, keyboard focus, status announcements, and offline recovery on a loaded page.
