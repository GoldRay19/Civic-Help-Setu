# Sanitation worker safety and support navigator

## Purpose
Provide a public preparation guide for concerns about unsafe sanitation response conditions, unavailable protective support, delayed wages or emergency relief, and worker welfare referrals.

## Safety and privacy
Do not enter drains, sewers, waste pits or hazardous work zones; do not attempt rescue or equipment operation. Use emergency services directly for immediate danger. Do not publish worker names, personal contact details, identity documents, photographs of identifiable people or medical records.

## Authority ownership
Municipal service delivery, employment obligations and occupational safety may belong to different authorities. Confirm the municipal department or ward responsible for service delivery, the relevant labour office for wage and contractor issues, and the competent occupational safety authority for workplace hazards. Worker welfare board eligibility and procedures must be confirmed from current official rules.

## Reporting workflow
1. Record only an approximate public worksite area and date.
2. Select the concern category without naming an individual worker.
3. Avoid collecting personal, medical or employment identifiers.
4. Confirm the employer and competent authority rather than inferring from uniforms or contractor branding.
5. Use the published authority channel independently; retain any acknowledgement privately.
6. Separate safety, wage and welfare issues where they have different legal owners.

## Source and update process
Every official notice should have an issuing authority, jurisdiction, HTTPS source and last-checked date. HTTPS alone does not establish source ownership. A production directory requires an identified source steward, scheduled review, correction history and a way to mark records stale or unavailable.

## Limitations
The feature is a client-side preparation workspace only. It does not investigate complaints, provide hazardous-work instructions, verify employer identity, submit cases, guarantee welfare eligibility or retain an official status history. Production use requires secure backend services, authenticated roles, privacy/retention review and authority-approved source data.

## Specialist worker safety and support workflow

The specialist tab separates workplace safety support, wage/relief concerns and municipal service issues. It provides a structured, non-identifying preparation record and authority-category hints. It does not replace a labour inspector, occupational safety authority, union representative, employer grievance process or emergency service.

### Privacy-first reporting fields

The form asks only for a broad service area, concern category, public service, observation date, authority category and a short non-identifying summary. It must not request or publish:
- worker names or employee identifiers;
- phone numbers, personal email addresses or home addresses;
- Aadhaar, bank account, wage account or other identity credentials;
- medical records or sensitive case details;
- photographs that expose a worker or bystander without consent.

If a worker chooses to use an official channel, that channel may have its own identity requirements. The resident should review the authority's privacy notice and submit only what is necessary there. This preparation page itself is not the receiving authority.

### Issue categories and routing boundaries

| Concern | Possible authority category | Verification needed |
|---|---|---|
| Protective support unavailable | Municipal sanitation department / occupational safety authority | Confirm who is responsible for the worksite and protective support |
| Unsafe emergency assignment | Occupational safety authority / municipal department | Use official workplace safety reporting instructions |
| Wage or relief delay | Labour department / contract authority | Confirm employer type and applicable grievance jurisdiction |
| Municipal service grievance | Municipal sanitation department / district administration | Confirm ward and public service ownership |

The categories are routing hints only. They are not a legal determination and do not identify a named officer or guarantee an outcome. The user must confirm the competent office through a current official directory.

### Safety boundary

The interface must not instruct a worker or resident to enter a sewer, drain, tank, confined space, waste pile or hazardous work zone. It does not teach handling of chemicals, biomedical waste or protective equipment. When an immediate danger exists, move away and use the locally applicable emergency service or published workplace emergency procedure.

### Local status model

- **Draft:** information is being prepared.
- **Prepared:** a non-identifying note has been generated.
- **Authority review:** a local record is marked for follow-up; this is not proof that an authority received it.
- **Support referral:** the user has identified a possible official support route.
- **Follow-up:** the user is keeping a local reminder.
- **Closed:** the local note is closed, not an official case outcome.
- **Unverified:** the source or route has not been checked.

A local status must never be presented as a government case status.

### Source freshness and maintenance

Each public process link should identify the publishing authority and last-checked date. An HTTPS URL is only a transport-format check; it does not prove that the website is authoritative. Old links must be marked stale, and a missing source must remain unavailable rather than being replaced with an invented contact number.

Maintainers should document the competent State/UT or municipal data owner, review cadence, source correction procedure and who may edit public information. Staff-only details and worker submissions must not be exposed in the public directory.

### Test coverage

Tests cover sensitive-data rejection, hazardous instruction rejection, strict date and HTTPS validation, required-field handling, support-route categories, duplicate detection, stale/unverified classification, constrained local status transitions, local-reference disclaimers and spreadsheet-safe export.

### Production limitations

This front-end workspace does not provide authenticated worker case intake, labour department integration, wage adjudication, emergency dispatch, secure evidence upload, server-side persistence or identity verification. Those capabilities require explicit data-owner approval, role-based backend controls, retention rules, a privacy impact assessment and a safe referral process.

## Detailed support preparation procedure

A resident or worker can use the page to organise a question before contacting the competent authority. The workflow should remain neutral and must not pressure a person to disclose their identity in a public-facing form.

### Step 1 — Choose the concern category

Choose the closest broad category: protective support unavailable, unsafe emergency assignment, wage/relief delay or public sanitation service grievance. If the issue does not fit, use the official authority's own process rather than inventing a category.

### Step 2 — Record only a broad service area

Use a district, municipality, ward or broad service area. Do not record a worker's home, exact work roster, private phone, employee number or precise location if that could identify a worker or expose them to retaliation.

### Step 3 — Write a neutral observation

Describe the public service or process issue without naming a worker or making an unverified legal conclusion. For example, a neutral note can state that a protective support arrangement was not visible in the public service context. It should not speculate about an individual worker's medical status, employment contract or alleged misconduct.

### Step 4 — Confirm the receiving authority

The authority may differ by employer, contract, municipality, district and State/UT. A labour department may handle wage or employment matters; an occupational safety authority may handle workplace safety; a municipal department may own the public sanitation service. These are categories only. Confirm the exact office and its current process through an official directory.

### Step 5 — Review privacy before exporting

Before sharing a note, inspect it for worker names, mobile numbers, Aadhaar numbers, employee IDs, wage account details, medical information and home addresses. Remove details that are not necessary for the receiving authority's official form.

### Step 6 — Use the authority's own channel

The local reference generated by the workspace is a preparation identifier. It is not a complaint number, submission receipt or guarantee of referral. If the authority provides an acknowledgement, retain it privately and use that official reference for follow-up.

## Referral and safeguarding considerations

- Do not publish a worker's name or the identity of a person who raised a concern.
- Do not create a public map of work locations that could expose individual workers.
- Do not ask for photographs if taking them would require entering a hazardous area.
- Do not advise a worker to refuse, perform or modify a task based on this guide; refer to official safety procedures and competent authorities.
- Do not collect medical details or infer a person's health condition.
- Do not promise wage recovery, compensation, protective equipment or a particular response timeline.
- If the concern involves an immediate threat, leave the reporting form and use the locally applicable emergency process.

## Data retention and audit design for a future backend

A production system should separate public directory metadata from restricted complaint submissions. Public pages should contain only verified authority process links, broad jurisdiction descriptions and source dates. Restricted submissions require an explicit purpose, consent, access controls, retention schedule, deletion process and audit log.

Recommended controls include:
1. role-based access to restricted reports;
2. server-side validation and rate limiting;
3. encrypted transport and storage;
4. separate access logs for sensitive evidence;
5. no public exposure of reporter identity;
6. documented retention and deletion periods;
7. a correction process for inaccurate public information;
8. periodic review of the competent authority and source link;
9. incident response for accidental disclosure;
10. a privacy review before enabling attachments.

## Acceptance criteria traceability

| Requirement | Evidence in this PR |
|---|---|
| Route safety concerns to labour/municipal/occupational authority categories | Authority hints and workflow fields |
| Protect worker identities | Sensitive-data checks and no identity fields |
| Provide non-hazardous reporting preparation | Safety boundary and neutral draft |
| Support source-backed process information | HTTPS URL and last-checked validation |
| Handle stale or missing sources | Unverified/stale classifications |
| Detect repeated local submissions | Duplicate matching on service area/category/date |
| Distinguish local status from official case outcome | Local-only references and status disclaimer |
| Keep the experience low-bandwidth | No map, polling or large media dependency |
| Test validation and privacy rules | Domain engine and integration test suites |

## Reviewer checklist

- Confirm that no form label asks for worker identity or private contact details.
- Confirm that the page does not tell a person to enter a sewer, tank, drain or hazardous work zone.
- Confirm that authority categories are not represented as confirmed local contacts.
- Confirm that a local status cannot be mistaken for an official authority outcome.
- Confirm that no sample record is described as a real complaint or live service.
- Confirm that the documentation explains the limits of the client-side prototype.

## Additional governance and escalation checks

A local support note should never be used to identify an individual worker publicly. A worker may face retaliation if a report exposes their name, roster, employer relationship, medical status or exact work location. The platform therefore keeps its public record to broad service-area information and non-identifying issue categories.

### Before referring a concern

- Confirm whether the matter is about workplace safety, wage/relief delay or a municipal service.
- Check whether the authority category is responsible for the worker's employer or the public service.
- Confirm the authority's current process from its official source.
- Explain that the user may need a separate protected channel for a formal complaint.
- Avoid promising anonymity unless the receiving authority's process explicitly provides it.
- Do not ask the user to upload identity or medical documents to this page.

### Source correction and withdrawal

When an authority changes a process or contact route, the maintainer should record the replacement source, date checked and reason for correction. A stale route should remain labelled stale until reviewed. A withdrawn process must not be shown as a current reporting option.

### Review questions

1. Does the source belong to the competent public authority?
2. Does the source apply to the selected State/UT and district?
3. Does the summary avoid worker identity and medical information?
4. Does the route distinguish labour matters from municipal service ownership?
5. Does the page avoid hazardous work instructions?
6. Is the local reference clearly distinguished from an official receipt?
7. Is the source freshness state visible?
8. Is there a documented process for correcting outdated guidance?

A production implementation should require an approved source owner, a privacy officer, a security review and a documented referral relationship before it accepts any protected worker submission.
