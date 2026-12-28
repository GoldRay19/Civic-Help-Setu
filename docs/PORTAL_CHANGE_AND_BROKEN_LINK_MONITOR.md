# Government Portal Change Detection and Broken-Link Monitor

> **Issue**: [#1428](https://github.com/GoldRay19/Civic-Help-Setu/issues/1428)
> **Branch**: `feat/portal-change-broken-link-monitor-1428`
> **Extends**: `linkHealthService.js` and `LinkHealthPanel.jsx`

---

## 1. Architecture Overview

| Component | Role |
|-----------|------|
| `src/services/portalChangeMonitorService.js` | Source ownership metadata, noise-tolerant content fingerprinting (`normalizePortalContent` + `computeContentFingerprint`), HTTP/redirect status checks, human review queue, PII-free audit log |
| `api/_lib/handlers/portal-change-monitor.js` | Serverless REST API (`/api/portal-change-monitor`, `/check`, `/review`, `/audit-log`) with rate limiting & role-based access control |
| `src/pages/PortalChangeMonitorWorkspace.jsx` | Accessible UI (`/portal-monitor`, `/broken-link-monitor`) |

---

## 2. Meaningful Change Detection & Access Controls

- `normalizePortalContent()` strips ISO timestamps, clock times, and extra whitespace before hashing so routine dynamic renders do not trigger false alerts.
- Broken links (`4xx`/`5xx`), redirects, and meaningful fingerprint changes enter the `PENDING_REVIEW` queue for `admin` / `reviewer` / `municipal_officer` approval (`401`/`403` otherwise).

---

## 3. Configuration, Monitoring & Rollback

- **Configuration**: Uses `CLERK_SECRET_KEY` for privileged `/check`, `/review`, and `/audit-log` endpoints.
- **Monitoring**: Track `BROKEN_LINK`, `REDIRECTED`, `CONTENT_CHANGED`, and `PENDING_REVIEW` queue depth.
- **Rollback**: Remove `"portal-change-monitor"` from `api/[...path].js` and `/portal-monitor` from `src/App.jsx`.

## 4. Destination evidence and local follow-up (#6142)

Open **Review destination** on `/broken-link-monitor` or `/portal-monitor`.
The page uses the two approved entries in DEFAULT_MONITORED_PORTALS. Legacy
stored checks may be simulated. They are separated from current source evidence.
No background checks, government filings or automatic URL replacements occur.

### Editorial sources

- [Delhi directory](https://delhi.gov.in/node/7473) and
  [Revenue Department listing](https://revenue.delhi.gov.in/revenue/find-sub-division-district)
  give different e-District hosts. The [e-District footer](https://edistrict.delhi.gov.in/)
  identifies the content owner. Keep both addresses visible until the offices
  clarify their roles. A different domain does not prove ownership transferred.
- [CPGRAMS](https://pgportal.gov.in/) distinguishes DARPG content ownership
  from NIC hosting. Its national scope is separate from Delhi.
- Source dates are the posting or update dates shown by the cited pages.
  Verification timestamps concern the citations only. They cannot establish
  continuous availability, certificate validity or a change of ownership.

Maintainers append chronological evidence versions in
`src/features/destinationReview/evidence.js`. Keep source ID and jurisdiction,
increment the version, and supply issuer, citation, listed destination,
effective date, UTC check time, status and a review note explaining the change.
Update approved hosts in model.js only after independently confirming the
authority. Recheck within 90 days and on reported changes. Preserve old entries,
mark uncertain records unverified or unavailable and review conflicts explicitly.
Git review records authors, dates and reasons for public amendments.

### Checks, privacy and limits

The existing links.check permission gates single browser requests. They omit
credentials and referrers and stop at redirects. HTTP 410 suggests retirement,
404 means missing, and access restrictions or browser failures remain unverified.
Browser fetch cannot reliably isolate TLS failures. Record an observed certificate
warning manually and stop without bypassing it. Confirm ownership separately.

Drafts contain only an issue code and boolean checks in session storage.
Local flags use the existing browser queue (200 entries) and audit log
(500 events). They can be seen by other users of that browser. No personal
identifiers, target URLs from redirects or free-text reports are needed.
Queue decisions are local annotations, never public source edits. The resident
flow does not post to the server API or notify a remote reviewer. Use a
reviewed repository change for corrections to published data.

### Verification and rollback

Run the destinationReview, PortalChangeMonitorWorkspace, portalChangeMonitorService,
linkHealthService, LinkHealthPanel and portal-change-monitor API tests.
Tab through both sources. Verify that the Delhi mismatch appears, the second
identical pending flag is rejected and a resident cannot approve. Save and restore,
check offline behaviour and print a single source at phone and desktop widths.
Check that the printout excludes other reviews. Reverting the feature commit
requires no data migration. Existing queue fields remain compatible.

## 5. Civic guide maintenance (#6965)

On /portal-monitor choose **Review destination**. The two bundled portal histories
cover Delhi e-District and national CPGRAMS. District and local choices explain
how to confirm coverage. They do not establish that a particular office accepts
applications. Office and stage selections stay in component memory. No files,
location details, receipt numbers or additional network checks are needed.

The guide compares consecutive validated entries in
src/features/destinationReview/evidence.js. Changes in listed destination,
citing authority, verification status or rule version require human review.
A single snapshot cannot establish stability. Checked dates describe the
citation review. At 90 days the evidence is stale. No comparison proves that
the live page changed or that jurisdiction transferred.

For corrections, use the project's Incorrect Information issue template with
the public citation, service, jurisdiction, snapshot version and discrepancy.
Exclude personal records. Flag for local review only updates this browser.
Maintainers should verify the issuing office and current notice, compare the
affected instructions and document list, append the next dated snapshot,
and rerun DestinationReview.test.jsx. Use ruleVersion only for a published
rule identifier, never the snapshot number. Preserve unresolved differences
and update the guide through a reviewed PR. Do not adopt a redirect automatically.
