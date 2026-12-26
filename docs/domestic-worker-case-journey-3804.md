# Domestic Worker Welfare and Wage Rights Navigator (#3804)

## Audience and purpose

Domestic workers and trusted helpers can organise work and payment evidence, prepare neutral questions for an official office, and keep a private chronology of their own follow-up. The feature is informational. It does not decide board coverage, legal status, wage entitlement, a complaint's merits, or an outcome, and it does not submit an application or complaint.

## Journey and permissions

1. Open the domestic-worker directory and choose a broad location of work.
2. Review the selected directory source and the dated state references, if a state record is indexed.
3. Add only locally useful dates, evidence categories, preparation checklist selections, and short user-entered timeline events.
4. Review the generated plain-text summary and explicitly choose to download it. A JSON draft can be downloaded and restored for save/resume.
5. Report a broken, outdated, conflicting, or incorrectly scoped source by selecting a fixed category. The report contains the source ID, category, and revision only. An authorised administrator can make a versioned review decision through the existing domestic-worker source review API; its audit records retain the decision history.

The user can clear and close the plan at any time. No account is required to browse or prepare a local draft. Admin review actions use the repository's existing authenticated role and jurisdiction checks on the server. Review reports are rate-limited and duplicate submissions are rejected by revision checks.

## Data model and workflow states

`wageNotifications.js` stores versioned source records with a stable ID, central/state/local scope, country/state/district applicability, record type, issuing authority, canonical official URL, publication date, effective date when stated, last verification date, review interval, applicability caveat, and reviewer-facing note. It intentionally stores no wage amount. The central e-Shram entry is a portal reference only; state records are not used to infer local district procedures.

Source review states and transitions reuse the domestic-worker support API: `approved`, `pending`, `revise`, `rejected`, and `retired`. Corrections are public, fixed-category reports. Administrative decisions require a verified role and matching jurisdiction and are written to an audit event. User plan records use JSON schema version 2; the plan can restore existing version-1 drafts. Events are labelled user-entered and never presented as authority-confirmed activity.

## Source provenance and limits

The Delhi Labour Commissioner index lists an order dated 15 April 2025 effective from 1 April 2025. That index covers scheduled employments and does not establish domestic-worker coverage or an individual rate. The Maharashtra Labour Department page records the state board's establishment on 12 August 2011; it does not establish current registration steps, individual eligibility, fees, benefits, or deadlines. Both source records were checked on 25 December 2026. The records become visibly stale after their configured review interval (30 days for the wage-order index and 90 days for board history).

No domestic-worker rate, fee, benefit, eligibility rule, appeal deadline, or statutory timeline is inferred. Missing state guidance is shown as unavailable. Central resources, state notices, and district procedures are described separately; the district field is user-entered only and does not trigger an unverified office match. Official source titles remain in their original published wording. Interface labels have English, Hindi, Bengali, and Tamil text with English fallback.

Official references:

- Delhi Labour Department, [Current Minimum Wage Rate](https://labour.delhi.gov.in/labour/current-minimum-wage-rate).
- Maharashtra Labour Department, [Development Commissioner of Unorganized Labour](https://labour.maharashtra.gov.in/en/node/1195).
- Ministry of Labour and Employment, [e-Shram portal](https://eshram.gov.in/).
- Each rendered directory resource continues to include its own authority, source URL, publication/verification date, and jurisdiction using the existing catalogue citation model.

## Privacy and security

Plan details remain in React component memory until the user chooses a download. The feature does not write plans to local storage, server storage, URLs, logs, analytics, or notifications. Restored JSON is size-limited and validated locally. Optional image previews accept a constrained PNG, redraw it to strip metadata, and are excluded from exports; visible content can still identify a person, so users are warned. Downloaded files are readable by anyone who can access the file. The UI warns against entering names, addresses, identity numbers, bank details, passwords, OTPs, medical information, or unnecessary allegations.

Correction submissions contain no private case notes or district input. The API applies role/jurisdiction checks to admin decisions, fixed report categories, rate limiting, safe revision transitions, and an audit trail.

## Maintenance and manual QA

- Recheck each official URL, authority, notice date, effective date, applicability caveat, and review date before changing a record. Keep unknown fields `null` or clearly labelled; do not estimate them.
- Add new state source data only after primary-source review. Include the issuing authority, jurisdiction, canonical URL, publication/effective dates, last-verified date, freshness interval, and explicit applicability state.
- Test no source for an unsupported state, stale and invalid verification dates, conflicting correction reports, source retirement, unavailable review service, duplicate report, malformed JSON, and future timeline dates.
- On phone and desktop, use keyboard-only navigation and a screen reader to check form labels, status announcements, focus movement, source link text, and overflow at 200% zoom.
- Verify print preview contains source links and dates but omits controls and the optional image preview. Check that close/reset clears visible notes and that review requests contain no private plan content.
