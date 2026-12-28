# Local Government Office Queue and Token Information Board (#1109)

## Purpose
Help residents prepare for a visit to a local government office by searching offices and service counters, checking source-backed visitor information and preparing an offline checklist.

## Current data status
The repository contains one explicitly fictional demonstration office. It has no real address, office hours, appointment URL, live queue feed or verified accessibility claims. Do not treat it as a real government listing. Production records must be populated from the responsible authority and include an attributable official source and verification date.

## Office and counter data
The directory schema supports:
- Office ID, name, locality, district and address.
- Service counter names, instructions, token requirement, appointment requirement and authority-published document checklist.
- Office hours, lunch closure, holiday notices and official appointment URLs.
- Accessibility fields for step-free entrance, accessible toilet, seating, help desk, accessible parking and hearing support.
- Source type, official source URL and last verification date.
- Optional authority-provided queue feed metadata.

Missing or incomplete values remain “Not verified” or “Confirm with office”. The application does not invent opening hours, token requirements, appointment links, holiday closures or access features.

## Static information versus live queue feed
Static office guidance is kept separate from an authority-provided live feed. A numeric waiting time or token position is displayed only when:
- The feed is explicitly marked as an authority-live feed.
- The feed is connected and has an official HTTPS source.
- Its timestamp is no more than five minutes old and is not in the future.
- The feed actually supplies a valid waiting-minute or token-position value.

Missing values remain unavailable; they are never converted to zero. Stale, unverified or disconnected feeds suppress numeric values. A live feed does not reserve a token or guarantee service.

## Search
Search covers office name, locality, district and service counter. Filters support district and a specific service. The data model can be extended with approved office records; no invented live data is seeded.

## Offline visit checklist
A visitor can prepare a service-specific checklist with steps to:
- Confirm office hours, lunch closure and holiday notices.
- Confirm whether a token is required and when it is issued.
- Confirm appointment requirements and use only official appointment links.
- Check document requirements against the authority's current service page.
- Confirm accessibility and visitor facilities before travelling.
- Retain official contact information and plan travel time.

The checklist is stored in browser local storage and can be printed or copied. It does not reserve an appointment or token.

## Privacy and security
- The checklist is stored locally in the current browser.
- No citizen identity, phone number, application number or token ID is collected.
- Office sources and queue feeds must be read-only, authority-controlled and HTTPS.
- Production feed adapters must authenticate the authority source, validate timestamps, apply rate limits and fail closed when the feed is unavailable.
- Browser-local storage is not a secure shared municipal record system.

## Accessibility
The directory shows visitor access fields only when an authority has supplied a verified value. Unknown is not displayed as absent or present. The UI is keyboard-operable, responsive and provides a printable text checklist.

## Tests
`npx vitest run src/features/nsoc26-1109-office-queue-board`
