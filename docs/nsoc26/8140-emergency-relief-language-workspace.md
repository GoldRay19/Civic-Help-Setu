# Emergency relief grievance language assistance workspace

## Purpose
This workspace helps a resident prepare a non-sensitive summary of a relief-form difficulty, record the form's issuing authority and revision date, check for officially published language assistance, and organise a chronology before using the responsible authority's own channel.

## What the interface does
- Validates required jurisdiction, relief category, preferred language and plain-language issue description.
- Validates optional form metadata and accepts only HTTPS URLs without embedded credentials.
- Marks missing, invalid, future or old publication dates for authority re-check; a URL or date is not proof of official ownership.
- Provides grouped source, language, document and grievance readiness checklists.
- Supports a short event chronology, local note preview, copy and text download.
- Keeps all entered values in React page state; no API call, persistence or grievance submission is implemented.

## Language-access boundaries
The tool does not perform machine translation, certify translations, interpret legal terms, establish eligibility or replace an authorised interpreter. Residents should compare any assisted explanation with the current form issued by the competent department. If multiple versions are available, ask the issuing authority which one is accepted.

## Source ownership and maintenance
1. The State/UT or district department responsible for the specific relief programme owns the form and its instructions.
2. The catalogue maintainer should add only links that can be confirmed on an official government domain or through a documented authority directory.
3. Record the form title, issuing department, publication/revision date and last-reviewed date in any future server-backed dataset.
4. Re-check a link after a department site migration, form revision, scheme notification or reported broken link.
5. A future production integration must include a named source steward, review interval, correction history and an unavailable-source state. Do not silently replace an official link with a third-party mirror.

## Privacy and security
- Do not enter Aadhaar numbers, bank account information, IFSC, OTPs, passwords, PINs, patient data or full identity documents.
- Avoid names and contact details in the chronology. Describe only the issue needed to prepare a question for the authority.
- The app does not transmit or persist entries. Downloaded notes are under the resident's control and should be reviewed before sharing.
- Clipboard and download actions are initiated only by the resident.

## Routing guidance
Use the department responsible for the specific State/UT or district relief programme. CPGRAMS is a Central Government grievance channel and should not be presented as a universal route for State or local matters. Confirm the competent office and current grievance process from the relevant official portal.

## Limitations and future production requirements
This is a client-side preparation tool, not an official grievance service. It has no authenticated accounts, server-side case storage, translation provider, official directory feed, submission endpoint, receipt verification or status API. A production service would require authority-approved source data, accessibility testing with users, security review, retention policy, consent and audit controls before collecting any case information.
