# Driving licence test slot and RTO process guide (#3153)

## Data model

The workspace uses the shared record-workspace schema in `src/services/recordWorkspaceService.js`.

- `journey` distinguishes learner knowledge tests, permanent licence skill tests, renewal and additional-class/endorsement services.
- Each user-entered `event` stores the broad journey, status, status date, optional appointment date, selected State/UT, vehicle class and optional RTO name.
- A source record stores issuing authority, canonical URL, date checked and what the source supports. Publication, effective and expiry dates are `null` where the page does not state them.
- Date and status checks are pure functions in `src/data/recordWorkspaces/dl-test-slot-rescheduling.js`.
- The user-entered chronology is not an official portal record and does not confirm a booking, payment, test result or RTO decision.

## Source review

Sources were checked on **2026-12-24**.

| Source | Use | Date details and limits |
| --- | --- | --- |
| [Sarathi Parivahan](https://sarathi.parivahan.gov.in/sarathiservice/) | State selection and current application, appointment, payment, status and grievance menus | The portal does not publish effective or expiry dates for menu availability. Recheck the selected State/RTO screen. |
| [Sarathi payment help](https://sarathi.parivahan.gov.in/paymentscov/HELP.htm) | Application, additional and retest payment menus, payment-status verification and receipt instructions | No publication, effective or expiry date appears on the page. No fixed amount or universal refund rule is copied into this guide. |
| [Parivahan appointment FAQ mirror](https://staging.parivahan.nic.in/parivahan/en/faq/appointment-of-slot-for-driver-license?page=1) | Appointment and missed learner-test guidance, including State variation | The page is on a staging host and has no displayed effective date. It is corroborating guidance only. Verify the current live Sarathi process with the selected State/RTO. |

The product does not infer a fee amount, refund, reschedule count, deadline, required test vehicle or document list. The live Sarathi page, acknowledgement and responsible RTO control those details. The current fee screen should be checked for the selected State, service and vehicle class.

## Privacy and limitations

- No licence number, application number, date of birth, OTP, payment reference, credential or identity-document upload field is provided.
- Saving is off by default. The shared workspace stores selected records in this browser only after the user opts in, and provides an erase control.
- Exports contain only broad status labels, dates and the official sources. They should still be reviewed before sharing.
- Entries are user-reported. The workspace does not contact an office, make or change an appointment, submit a grievance or establish a refund entitlement.
- State-by-State document review, independent transport-law review and testing with disabled users remain maintenance work.

## Test coverage

`npx vitest run src/data/recordWorkspaceTests/dl-test-slot-rescheduling.test.jsx` covers registration, source dates, learner/permanent/renewal/endorsement routing, unknown State and class, learner versus skill-test failure, payment states, 90-day source freshness, appointment date boundaries, status transitions, privacy and accessible controls.

## Manual QA

1. Open `/learn/workspaces/dl-test-slot-rescheduling` on desktop and a narrow mobile viewport.
2. Use only the keyboard to choose each service and issue. Confirm the route and source links are announced and focus remains visible.
3. Select a learner test, permanent skill test, renewal and endorsement. Confirm the displayed guide does not treat them as one service.
4. Record an appointment date in the past, today and the future. Confirm the messages use the local date and do not infer attendance or a test outcome.
5. Record pending, failed and confirmed payment statuses. Confirm the guide points to Verify Pay Status and does not supply an amount or guarantee a refund.
6. Save locally, reload, and erase the entries. Inspect the packet to confirm it includes only broad status and date fields plus citations.
7. Disconnect the network after loading. Confirm the page and printable text packet remain usable; external official links need connectivity.
8. Check at 200% zoom and with a screen reader. The generic record-workspace controls use labels, fieldsets, status announcements and keyboard-operable buttons.

