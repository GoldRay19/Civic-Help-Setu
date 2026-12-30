export const EVIDENCE_TYPES = Object.freeze([
  { id: 'fee-board', label: 'Fee board or tariff display', purpose: 'Shows the amount presented to the public at the site.', minimum: ['Date observed', 'Public location', 'Vehicle category visible'], redact: ['Faces', 'Vehicle registration numbers', 'Personal phone numbers'] },
  { id: 'receipt', label: 'Parking receipt', purpose: 'Records the amount and payment context.', minimum: ['Date', 'Fee category', 'Amount', 'Issuer name if printed'], redact: ['Full card or bank details', 'UPI identifiers beyond what is needed', 'Phone number', 'QR codes tied to a personal account'] },
  { id: 'contract', label: 'Contract or tender document', purpose: 'Identifies the scope, term and operator obligations.', minimum: ['Document title', 'Tender or agreement reference', 'Relevant page or clause', 'Publication date'], redact: ['Personal signatures where unnecessary', 'Personal contact details'] },
  { id: 'fee-order', label: 'Fee order or municipal resolution', purpose: 'Identifies the approved schedule and effective date.', minimum: ['Order number', 'Issuing authority', 'Effective date', 'Fee category'], redact: ['Personal information in annexures'] },
  { id: 'site-map', label: 'Parking site map or boundary schedule', purpose: 'Confirms whether a particular lot or street is covered.', minimum: ['Map title', 'Revision date', 'Zone or lot identifier'], redact: ['Private residential details'] },
  { id: 'signage', label: 'Operator or authority signage', purpose: 'Helps identify the responsible entity and complaint route.', minimum: ['Visible entity name', 'Location', 'Date observed'], redact: ['Staff faces and personal badges unless essential'] },
  { id: 'correspondence', label: 'Authority correspondence', purpose: 'Tracks clarification requests and official responses.', minimum: ['Department', 'Reference number', 'Date', 'Response status'], redact: ['Personal email addresses', 'Phone numbers', 'Unrelated personal details'] },
  { id: 'accessibility', label: 'Accessibility or pedestrian access observation', purpose: 'Documents a public access barrier without recording personal health data.', minimum: ['Barrier description', 'Public location', 'Date', 'Impact on access'], redact: ['Identity or disability details of affected people'] },
  { id: 'maintenance', label: 'Maintenance or safety observation', purpose: 'Documents a visible service or safety issue.', minimum: ['Public location', 'Date', 'Observation', 'Relevant service standard if known'], redact: ['Faces', 'Vehicle registrations', 'Private property interiors'] },
  { id: 'payment-proof', label: 'Payment confirmation', purpose: 'Supports a fee or refund query.', minimum: ['Date', 'Amount', 'Transaction status'], redact: ['OTP', 'PIN', 'Full account number', 'Full transaction token', 'Card details'] },
]);

export const EVIDENCE_REVIEW_STEPS = Object.freeze([
  { id: 'origin', label: 'Record where the evidence came from', hint: 'Use an official publication, public sign or your own lawful observation.' },
  { id: 'date', label: 'Record when it was created or observed', hint: 'Separate the document publication date from the date you accessed it.' },
  { id: 'scope', label: 'Check that it applies to this parking location', hint: 'A contract for a nearby lot may not cover the site being reviewed.' },
  { id: 'version', label: 'Check whether a newer version exists', hint: 'Look for amendments, extensions, revised fee orders or superseding notices.' },
  { id: 'integrity', label: 'Keep an unaltered original where lawful', hint: 'If you annotate a copy, retain the source separately and label the annotation.' },
  { id: 'redaction', label: 'Remove unnecessary personal information', hint: 'Do not share full payment credentials, OTPs, PINs or identity documents.' },
  { id: 'claim', label: 'Separate observation from inference', hint: 'Describe what the record shows and list what remains unknown.' },
  { id: 'submission', label: 'Keep the official submission acknowledgement', hint: 'Record the department, date and reference number, not private credentials.' },
]);

export function reviewEvidenceItem(item, answers = {}) {
  const missing = item.minimum.filter((field) => !answers[field]);
  const redactionConfirmed = answers.redactionConfirmed === true;
  const sourceConfirmed = answers.sourceConfirmed === true;
  return {
    ready: missing.length === 0 && redactionConfirmed && sourceConfirmed,
    missing,
    redactionConfirmed,
    sourceConfirmed,
    message: missing.length
      ? `Still needed: ${missing.join(', ')}.`
      : !redactionConfirmed
        ? 'Confirm that unnecessary personal information has been removed.'
        : !sourceConfirmed
          ? 'Confirm the origin and applicability of the evidence.'
          : 'Evidence checklist completed; this does not independently authenticate the document.',
  };
}

export function createEvidenceIndex(entries = []) {
  return entries.map((entry, index) => ({
    reference: `E-${String(index + 1).padStart(3, '0')}`,
    type: entry.type || 'unspecified',
    title: String(entry.title || 'Untitled evidence').slice(0, 160),
    source: String(entry.source || '').slice(0, 500),
    observedOn: entry.observedOn || '',
    publishedOn: entry.publishedOn || '',
    applicability: entry.applicability || 'not checked',
    redacted: Boolean(entry.redacted),
    note: String(entry.note || '').slice(0, 500),
  }));
}

export function evidenceGaps(requiredTypes, entries) {
  const available = new Set(entries.map((entry) => entry.type));
  return requiredTypes.filter((type) => !available.has(type));
}

export function buildEvidenceSummary(entries = []) {
  if (!entries.length) return 'No evidence has been indexed yet.';
  return entries.map((entry, index) => {
    const date = entry.observedOn || entry.publishedOn || 'Date not recorded';
    return `${index + 1}. ${entry.title || entry.type} — ${date}; source: ${entry.source || 'not recorded'}; redaction: ${entry.redacted ? 'confirmed by user' : 'not confirmed'}.`;
  }).join('\n');
}
