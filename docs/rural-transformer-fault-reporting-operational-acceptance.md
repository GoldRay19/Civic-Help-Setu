# Rural transformer fault reporting: operational acceptance and maintenance checklist

This supplemental checklist defines how reviewers should assess the rural transformer fault reporting feature in realistic user journeys. The feature topic is electrical danger, safe-distance observation, DISCOM identification, outage reporting, acknowledgement and grievance escalation. Each control is intended to prevent a misleading, unsafe, or overconfident result.

## A. Intake and user intent

1. [ ] Identify the user's actual question before selecting a workflow.
2. [ ] Distinguish an information request from an application, grievance, complaint, or emergency.
3. [ ] Ask only for fields that are necessary to route or prepare the request.
4. [ ] Allow optional fields to remain blank when they are not needed for the next step.
5. [ ] Explain why a required field is needed in plain language.
6. [ ] Use a neutral description of the issue and avoid assigning blame.
7. [ ] Mark unknown facts as unknown instead of inferring them.
8. [ ] Do not make a user repeat information already entered in the current session.
9. [ ] Provide an accessible route for users who cannot use the online process.
10. [ ] Keep the workflow usable on narrow mobile screens and with keyboard navigation.

## B. Jurisdiction and authority verification

11. [ ] Confirm state or Union Territory before presenting a state-specific authority.
12. [ ] Confirm district or service area before naming a local office.
13. [ ] Check whether a local body, district office, state department, utility, or statutory body owns the process.
14. [ ] Do not infer jurisdiction from the nearest office or a similar place name.
15. [ ] Prefer a current official department directory or published notice.
16. [ ] Record the exact source title and the date it was checked.
17. [ ] Separate the issuing authority from an implementing or forwarding office.
18. [ ] Check whether the source applies to the user's location and relevant date.
19. [ ] Flag conflicting official instructions for human confirmation.
20. [ ] Do not fabricate helpline numbers, email addresses, fees, deadlines, or office addresses.

## C. Evidence and data quality

21. [ ] Separate first-hand observations from statements made by another person.
22. [ ] Record event date separately from publication and retrieval dates.
23. [ ] Use a public landmark or administrative description where practical.
24. [ ] Do not request unnecessary identity, bank, account, or credential information.
25. [ ] Do not publish full acknowledgement or customer reference numbers.
26. [ ] Remove personal identifiers from example records and test fixtures.
27. [ ] Check units, category names, and terminology against the source.
28. [ ] Preserve the original wording of an official notice when a paraphrase could change meaning.
29. [ ] Mark missing information as unavailable rather than substituting an estimate.
30. [ ] Mark old information as stale or requiring review rather than presenting it as current.

## D. Safety and risk controls

31. [ ] Identify immediate danger before asking the user to complete routine fields.
32. [ ] Provide a clear stop instruction when approaching the site or asset could be dangerous.
33. [ ] Never ask a user to touch, open, repair, climb, enter, or operate hazardous equipment or infrastructure.
34. [ ] Do not encourage trespass or confrontation to collect evidence.
35. [ ] Do not ask for a photograph if taking it would require unsafe proximity.
36. [ ] Direct urgent threats to the appropriate local emergency authority.
37. [ ] Explain that routine grievance escalation is not a substitute for emergency response.
38. [ ] Keep safety language visible and not hidden behind a collapsed help panel.
39. [ ] Use plain, direct wording for critical warnings.
40. [ ] Do not imply that a report submitted through this guide automatically dispatches assistance.

## E. Request preparation and follow-up

41. [ ] Use a descriptive subject line.
42. [ ] Include only the administrative area needed to route the request.
43. [ ] Describe the observed issue without speculation.
44. [ ] State the requested clarification or action explicitly.
45. [ ] List supporting documents only when the official process requires them.
46. [ ] Check the current official submission channel before directing the user.
47. [ ] Explain that a locally prepared draft has not been sent.
48. [ ] Encourage the user to retain the acknowledgement privately.
49. [ ] Record the date and office shown on the acknowledgement.
50. [ ] Follow the published escalation hierarchy for unresolved routine matters.

## F. Interface and accessibility checks

51. [ ] Every input has a persistent visible label.
52. [ ] Required fields are identified in text, not colour alone.
53. [ ] Validation errors explain how to correct the field.
54. [ ] Status updates are announced through an appropriate live region.
55. [ ] Keyboard focus remains visible on every interactive element.
56. [ ] Buttons have clear action labels and do not rely on icons alone.
57. [ ] Long URLs wrap and remain readable on mobile.
58. [ ] Empty states explain how to broaden or clear a search.
59. [ ] Progress indicators include a text alternative.
60. [ ] Download and copy actions report success or failure accurately.

## G. Regression and release checks

61. [ ] Run the feature's unit tests after changing guide data.
62. [ ] Run the relevant component tests after changing labels or interaction logic.
63. [ ] Check that every workflow field name is unique.
64. [ ] Check that checklist identifiers are stable and unique.
65. [ ] Check that scenario titles and step titles are unique.
66. [ ] Check that all source hints are non-empty and clearly described.
67. [ ] Check that no test fixture contains a real person's details.
68. [ ] Check that synthetic examples are labelled as synthetic.
69. [ ] Check that the page does not claim live status when it uses static data.
70. [ ] Check that the page does not claim successful submission when it only prepares a draft.
71. [ ] Check the feature route and navigation entry in the host application.
72. [ ] Check that the feature remains reachable at desktop and mobile breakpoints.

## H. Review decision

A reviewer should record one of three outcomes:

- **Ready for content review:** the interface and data structure are complete, but official source details still need a domain review.
- **Needs correction:** a source, label, jurisdiction assumption, safety instruction, or workflow field is incomplete or misleading.
- **Ready for release review:** automated tests pass, accessibility checks are complete, navigation is confirmed, and content has been checked against current official material.

A passing automated test only verifies the assertions encoded in the test suite. It does not independently verify a government source, confirm legal compliance, or prove that a service is available. Re-run this checklist whenever a relevant authority changes its process or publishes a replacement notice.
