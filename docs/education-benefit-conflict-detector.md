# Student Public Education Benefit Eligibility Rule Conflict Detector (#4598)

## Purpose
This workspace compares exact published clauses for two public education benefits. It is a source-lineage and policy-review aid, not an eligibility engine, legal opinion, fraud detector or government application.

## Critical decision safeguards
- The detector never declares a student or family fraudulent.
- A potential conflict is not an automatic ineligibility finding, recovery liability or proof of misrepresentation.
- The absence of a clause is reported as **not addressed in this catalogue**. Silence is never interpreted as permission or prohibition.
- Only a human-reviewed or authority-confirmed clause within its effective dates can contribute to a comparison.
- Draft, stale, unclear and superseded records remain visible as review context and do not become operative policy.
- A human must validate the exact source, jurisdiction, clause, effective dates and scope before relying on an interpretation.
- If multiple reviewed clauses point in different directions, the current interface gives express prohibition precedence and surfaces all matching clauses. The user must resolve the apparent inconsistency with the scheme authority; this is not a legal conclusion.

## Catalogue record fields
Every record includes exact scheme names, clause classification, scope, quoted clause, human interpretation, source title and URL, jurisdiction, page / paragraph reference, effective dates, reviewer role, verification date, confidence state, notes, catalogue version and an append-only lineage list.

The bundled records are intentionally illustrative placeholders. They contain no asserted scheme restrictions, have no source URL, and remain in draft state. They cannot affect a comparison.

## Supported classifications
- Combination expressly permitted.
- Combination expressly prohibited.
- Non-stacking / choose one benefit.
- Conditional combination.
- Official wording unclear.
- Combination not addressed by the cited source.

The last two classifications must not be collapsed into a prohibition. A clause that restricts one expense head or one time period must not be broadened to other costs or periods.

## Human validation workflow
1. Identify the exact scheme names and responsible authority.
2. Locate the current official guideline, notification, circular or sanction condition.
3. Record the issuing authority, jurisdiction, URL, page / clause and effective period.
4. Copy the relevant text exactly; do not paraphrase the quotation.
5. Interpret only the scope supported by the words in the source.
6. Have a reviewer validate the interpretation against the complete guideline and amendments.
7. Mark the record human-reviewed only after the source and interpretation have been checked.
8. Use authority-confirmed only when a written response from the responsible authority exists.
9. Re-check records after a new academic year, amendment, corrigendum or superseding notice.
10. If a correction is raised, the record returns to draft until reviewed again.

## Comparison dimensions
The user may select same student, same academic year, same expense head, different expense heads, same institution, different funding sources and renewal period. These are prompts for the review; they do not alter the statutory meaning of a clause.

## Official discovery starting points
- National Scholarship Portal: https://scholarships.gov.in/
- Ministry of Education: https://www.education.gov.in/
- University Grants Commission: https://www.ugc.gov.in/
- AICTE: https://www.aicte-india.org/
- India Code: https://www.indiacode.nic.in/
- MyGov: https://www.mygov.in/

These are discovery starting points, not a substitute for the exact scheme guideline. A portal listing or general FAQ does not prove that a combination is permitted or prohibited.

## Authority clarification checklist
The tool prepares questions about whether both exact schemes may be received together, whether the rule distinguishes tuition / hostel / maintenance / travel costs, which current clause applies, how fresh applications and renewals differ, whether a circular addresses silence or ambiguity, and what correction / appeal route exists.

## Privacy and storage
- Only scheme titles, policy clauses, jurisdiction, source metadata and non-identifying reviewer notes are stored.
- The interface warns against entering student names, Aadhaar, PAN, phone numbers, email addresses, application IDs or document images.
- A basic pattern check rejects common identity-number and contact formats in reviewer notes. It is a safety net, not a guarantee of anonymisation.
- Workspace records are saved in browser localStorage. They are not transmitted to the scheme authority.
- Export files contain only the user's catalogue records. Store exports securely and do not add beneficiary data.

## Limitations and follow-up
The current catalogue is user-maintained and does not fetch policy changes automatically. Source freshness is based on the last human verification date. The user must re-open the official source and check amendments before acting. If a guideline is silent or unclear, seek a written response from the scheme authority and retain the reference privately.

## Navigation
Open **Learn → Student Public Education Benefit Eligibility Rule Conflict Detector** or visit `/learn/education-benefit-conflict-detector`.

## Tests
Run:
```bash
npx vitest run src/features/nsoc26-4598-education-benefit-conflict-detector
```
