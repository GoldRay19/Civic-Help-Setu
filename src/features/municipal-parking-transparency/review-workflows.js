export const REVIEW_STAGES = Object.freeze([
  { id: 'identify', title: 'Identify the parking site', purpose: 'Pin down the exact public parking location and the responsible local body.', outputs: ['Location description', 'Ward or zone if published', 'Date and time observed'] },
  { id: 'contract', title: 'Find the governing contract', purpose: 'Locate the tender, award, signed agreement and amendments that apply to this site.', outputs: ['Tender reference', 'Award or agreement reference', 'Contract period', 'Amendment list'] },
  { id: 'fee-order', title: 'Confirm the current fee order', purpose: 'Match the displayed amount to a dated, currently applicable public fee schedule.', outputs: ['Order number', 'Effective date', 'Vehicle class', 'Time band'] },
  { id: 'operator', title: 'Confirm operator authority', purpose: 'Check whether the operator and site are covered by the published award or concession.', outputs: ['Operator legal name', 'Site coverage', 'Delegated collection scope'] },
  { id: 'compare', title: 'Compare like-for-like charges', purpose: 'Compare equivalent fees only after category, duration and date have been checked.', outputs: ['Published amount', 'Observed amount', 'Comparison assumptions'] },
  { id: 'ask', title: 'Request clarification', purpose: 'Send a factual question to the department responsible for the parking site.', outputs: ['Question list', 'Evidence references', 'Submission receipt'] },
  { id: 'follow-up', title: 'Track the response', purpose: 'Record the authority response and any revised public record.', outputs: ['Response date', 'Officer or department', 'Document link', 'Outstanding questions'] },
  { id: 'close', title: 'Close or escalate', purpose: 'Close when the record is clear or route unresolved issues through the published channel.', outputs: ['Resolution summary', 'Further route', 'Review date'] },
]);

export const PARKING_REVIEW_SCENARIOS = Object.freeze([
  { id: 'fee-board-mismatch', title: 'Fee board differs from published schedule', category: 'fee', urgency: 'normal', trigger: 'A dated board appears to show an amount different from a public fee order.', firstCheck: 'Confirm both documents apply to the same location, vehicle class, duration and effective date.', evidence: ['Photograph of board with date and location context', 'Copy or link to fee order', 'Receipt with payment identifiers redacted'], ask: ['Which fee schedule currently applies at this site?', 'Does the schedule include a separate time band or vehicle category?', 'When did the revised amount take effect?'], avoid: 'Do not conclude that a difference proves unlawful collection.' },
  { id: 'expired-contract', title: 'Published contract appears to have expired', category: 'contract', urgency: 'normal', trigger: 'The end date in a public contract has passed.', firstCheck: 'Search for a documented extension, renewal, retender or transition arrangement.', evidence: ['Original contract period', 'Extension or renewal notice if located', 'Current site notice'], ask: ['Has the agreement been extended or replaced?', 'Please provide the current award reference and term.', 'Which authority is responsible during any transition?'], avoid: 'Do not assume the operator has no authority solely because one document is old.' },
  { id: 'operator-unclear', title: 'Operator identity is not displayed clearly', category: 'operator', urgency: 'normal', trigger: 'The sign or receipt does not identify the collecting entity clearly.', firstCheck: 'Look for the operator name in the award notice, contract schedule or municipal disclosure.', evidence: ['Signage image', 'Receipt with personal details hidden', 'Public award record'], ask: ['What is the legal name of the authorised operator?', 'Which contract clause covers this location?', 'Who handles fee disputes and refunds?'], avoid: 'Do not publish personal details of attendants or frontline staff.' },
  { id: 'receipt-not-issued', title: 'Receipt or payment record not provided', category: 'receipt', urgency: 'normal', trigger: 'A user reports that a receipt was not provided for a payment.', firstCheck: 'Check the authority rules for accepted payment methods and receipt formats.', evidence: ['Date and amount', 'Payment channel reference with sensitive digits masked', 'Signage describing receipt process'], ask: ['What receipt is required for this payment type?', 'How can a missing receipt be obtained?', 'Which office handles reconciliation?'], avoid: 'Never enter card numbers, UPI PINs, OTPs or full bank details.' },
  { id: 'penalty-unclear', title: 'Penalty or towing fee is unclear', category: 'penalty', urgency: 'high', trigger: 'A penalty, clamping or towing amount is displayed without an identifiable order.', firstCheck: 'Identify the competent authority and the dated order authorising the charge.', evidence: ['Notice or receipt', 'Location and time', 'Published order if available'], ask: ['Which order authorises this charge?', 'What review or appeal route is available?', 'Where is the current schedule published?'], avoid: 'Do not obstruct a tow operation or confront staff; use official assistance channels.' },
  { id: 'accessibility-bay', title: 'Accessible parking bay is unavailable or misused', category: 'accessibility', urgency: 'high', trigger: 'An accessible parking bay is blocked, missing or lacks a usable access aisle.', firstCheck: 'Record the physical access barrier and check the local authority accessibility complaint route.', evidence: ['Wide-angle location photograph where safe', 'Date and time', 'Description of the access impact'], ask: ['Who maintains accessible parking at this site?', 'What is the response route for blocked access?', 'What interim access arrangement is available?'], avoid: 'Do not photograph identifiable people or disclose disability information.' },
  { id: 'signage-missing', title: 'Fee signage is missing or unreadable', category: 'signage', urgency: 'normal', trigger: 'The fee schedule is absent, obscured or unreadable at the point of entry.', firstCheck: 'Check whether the local parking rules specify display or notice requirements.', evidence: ['Entrance and payment-area photographs', 'Date and time', 'Any available public schedule'], ask: ['Where is the current schedule displayed?', 'Can the authority provide a readable copy?', 'Who is responsible for maintaining the sign?'], avoid: 'Do not infer a legal breach without checking the applicable local rule.' },
  { id: 'location-boundary', title: 'Parking zone boundary is ambiguous', category: 'site', urgency: 'normal', trigger: 'The fee notice or contract does not clearly identify the covered parking area.', firstCheck: 'Compare the site map, tender schedule, ward description and physical signage.', evidence: ['Location map or coordinates kept non-sensitive', 'Signage at entry and exit', 'Relevant contract schedule'], ask: ['What boundary defines this parking zone?', 'Does the contract include the adjoining road or only the marked lot?', 'Can the authority provide the site plan?'], avoid: 'Do not publish private residential location data.' },
  { id: 'multiple-fee-boards', title: 'Two fee boards show different amounts', category: 'fee', urgency: 'normal', trigger: 'Different signs at one site show conflicting amounts.', firstCheck: 'Record the position and date of each sign and check which notice is newer and applicable.', evidence: ['Photographs of each board', 'Position of each board', 'Effective dates and order references'], ask: ['Which sign is current?', 'When was the superseded sign removed?', 'Can the current schedule be confirmed in writing?'], avoid: 'Do not select the lower or higher amount as authoritative without verification.' },
  { id: 'contract-scope', title: 'Contract scope does not clearly include the site', category: 'contract', urgency: 'normal', trigger: 'The award lists a broad zone but does not identify the observed lot or street.', firstCheck: 'Review annexures, maps and site schedules before drawing conclusions.', evidence: ['Award notice', 'Site annexure or map', 'Photographs showing the site boundary'], ask: ['Is this exact site included in the awarded scope?', 'Can the site annexure or map be shared?', 'Which department confirms site coverage?'], avoid: 'Do not treat a nearby listed site as proof of coverage.' },
  { id: 'digital-payment', title: 'Digital payment channel is not clearly identified', category: 'payment', urgency: 'normal', trigger: 'A QR code or payment handle is displayed without clear authority attribution.', firstCheck: 'Check whether the payment method is listed by the municipal authority or its named operator.', evidence: ['Public-facing QR display without scanning or sharing personal data', 'Official payment instructions', 'Receipt with sensitive details masked'], ask: ['Which payment provider and merchant identity are authorised?', 'How can a payment be verified?', 'What is the official refund or dispute channel?'], avoid: 'Never share OTPs, PINs, card data or full transaction credentials.' },
  { id: 'concession-claim', title: 'A concession or exemption is not explained', category: 'concession', urgency: 'normal', trigger: 'A user cannot determine whether a published concession applies.', firstCheck: 'Locate the dated policy and eligibility criteria from the issuing authority.', evidence: ['Published concession policy', 'Relevant fee category', 'Non-identifying description of the question'], ask: ['Which categories qualify?', 'What proof is accepted and how is it protected?', 'Is there an alternative process if proof cannot be shown on site?'], avoid: 'Do not collect or store sensitive eligibility documents in this tool.' },
  { id: 'rate-period', title: 'Hourly or daily period is ambiguous', category: 'fee', urgency: 'normal', trigger: 'The fee board does not explain when a billing period starts or ends.', firstCheck: 'Check the schedule for grace periods, rounding, overnight and maximum daily rules.', evidence: ['Fee board', 'Entry and exit times', 'Receipt with personal details removed'], ask: ['How is a partial hour calculated?', 'Is there a daily cap?', 'How are overnight periods handled?'], avoid: 'Do not compare amounts without matching the parking duration.' },
  { id: 'refund-route', title: 'Refund or overpayment route is unclear', category: 'refund', urgency: 'normal', trigger: 'A user needs to query a duplicate or incorrect parking payment.', firstCheck: 'Identify the payment recipient and official refund policy.', evidence: ['Receipt or transaction record with sensitive values masked', 'Date and amount', 'Authority policy'], ask: ['Which entity processes refunds?', 'What evidence is required?', 'What is the expected acknowledgement process?'], avoid: 'Do not promise a refund or enter complete financial credentials.' },
  { id: 'contract-amendment', title: 'Contract amendment may change the fee', category: 'contract', urgency: 'normal', trigger: 'A later amendment or addendum may alter price or service scope.', firstCheck: 'Check amendment date, approval authority and the clause it changes.', evidence: ['Original contract', 'Amendment reference', 'Updated fee order'], ask: ['Is the amendment approved and in force?', 'Which fee schedule does it replace?', 'Can the consolidated current terms be provided?'], avoid: 'Do not rely on an unsigned draft as an operative amendment.' },
  { id: 'maintenance-quality', title: 'Parking service quality is below the stated contract standard', category: 'service', urgency: 'normal', trigger: 'Lighting, markings, drainage, access or basic maintenance appears deficient.', firstCheck: 'Find the service specification and identify the party responsible for maintenance.', evidence: ['Dated site observations', 'Relevant public service standard', 'Prior complaint reference if any'], ask: ['Which party is responsible for this maintenance item?', 'What service standard applies?', 'What is the inspection and rectification route?'], avoid: 'Do not enter restricted areas to gather evidence.' },
  { id: 'safety-hazard', title: 'Parking layout presents a safety hazard', category: 'safety', urgency: 'high', trigger: 'Blocked pedestrian path, unsafe vehicle movement or a visible hazard is reported.', firstCheck: 'Prioritise immediate safety and use the official local hazard reporting channel.', evidence: ['Safe-distance observation', 'Date and exact public location', 'Description of hazard'], ask: ['Who is responsible for immediate mitigation?', 'What temporary control is planned?', 'How can the resolution be tracked?'], avoid: 'Do not enter traffic lanes or attempt to direct vehicles yourself.' },
  { id: 'tender-disclosure', title: 'Tender or award record is difficult to locate', category: 'disclosure', urgency: 'low', trigger: 'A public parking contract is referenced but the tender or award record is not accessible.', firstCheck: "Search the local body's procurement portal and public notice archive.", evidence: ['Public reference or notice number', 'Portal search date', 'Links to related public notices'], ask: ['Where is the tender and award record published?', 'Can the contract and annexures be inspected?', 'Is there a records request procedure?'], avoid: 'Do not assume non-disclosure solely from one unsuccessful search.' },
  { id: 'revenue-share', title: 'Revenue-share or minimum-guarantee terms are unclear', category: 'finance', urgency: 'low', trigger: 'A public contract refers to concession payments or revenue sharing without accessible schedules.', firstCheck: 'Identify which financial terms are public and whether exemptions may apply.', evidence: ['Contract clause reference', 'Tender summary', 'Published council resolution'], ask: ['Which financial terms are public?', 'Can the fee-setting or revenue-share method be explained?', 'What parts, if any, are lawfully withheld and on what basis?'], avoid: 'Do not infer corruption from an incomplete financial disclosure.' },
  { id: 'contract-transition', title: 'Site is between operators or contracts', category: 'contract', urgency: 'normal', trigger: 'A public notice indicates a contract transition or interim arrangement.', firstCheck: 'Find the effective transition date and the authority responsible during the gap.', evidence: ['Transition notice', 'Old and new award references', 'Current fee notice'], ask: ['Who is authorised to operate during the transition?', 'Which fee schedule applies?', 'When will updated signage be installed?'], avoid: 'Do not assume a service gap without confirmation.' },
]);

export function getReviewScenario(id) {
  return PARKING_REVIEW_SCENARIOS.find((scenario) => scenario.id === id) || null;
}

export function findReviewScenarios(query, category = '') {
  const term = String(query || '').trim().toLowerCase();
  return PARKING_REVIEW_SCENARIOS.filter((scenario) => {
    const categoryMatch = !category || scenario.category === category;
    const searchable = [scenario.title, scenario.trigger, scenario.firstCheck, scenario.category].join(' ').toLowerCase();
    return categoryMatch && (!term || searchable.includes(term));
  });
}

export function buildScenarioChecklist(scenario) {
  if (!scenario) return [];
  return [
    { id: 'source', label: 'Identify the dated official source', detail: scenario.firstCheck },
    ...scenario.evidence.map((item, index) => ({ id: `evidence-${index}`, label: item, detail: 'Record the source and date; redact personal information.' })),
    ...scenario.ask.map((item, index) => ({ id: `question-${index}`, label: item, detail: 'Keep the question neutral and specific.' })),
    { id: 'safety', label: 'Apply the safety and privacy reminder', detail: scenario.avoid },
  ];
}

export function buildScenarioRequest(scenario, context = {}) {
  if (!scenario) return '';
  const clean = (value) => String(value || '').replace(/[<>]/g, '').trim().slice(0, 400);
  return [
    'Subject: Request for clarification regarding municipal parking services',
    '',
    `Location: ${clean(context.location) || '[Public parking location]'}`,
    `Municipality: ${clean(context.municipality) || '[Local body]'}`,
    `Observed on: ${clean(context.date) || '[Date]'}`,
    '',
    `Reason for request: ${scenario.title}`,
    scenario.trigger,
    '',
    'Checks already considered:',
    scenario.firstCheck,
    '',
    'Questions for the responsible authority:',
    ...scenario.ask.map((question, index) => `${index + 1}. ${question}`),
    '',
    `Evidence available: ${clean(context.evidence) || 'To be confirmed'}`,
    '',
    'Please identify the applicable public contract, current fee order or service standard and the official review route. I am requesting clarification and records, not alleging misconduct.',
    '',
    `Reminder: ${scenario.avoid}`,
    '',
    'Regards,',
    '[Sender to complete]',
  ].join('\n');
}
