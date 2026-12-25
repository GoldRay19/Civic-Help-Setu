export const law = {
  title: 'Rights of Persons with Disabilities Act, 2016',
  authority: 'Ministry of Law and Justice',
  jurisdiction: 'India',
  published: '2016-12-28',
  checked: '2026-12-24',
  url: 'https://divyangjan.depwd.gov.in/upload/uploadfiles/files/RPWD%20ACT%202016.pdf',
};

export const pathways = {
  'Central government': 'Ask your department’s establishment section for the central service rules that cover your post and the name of its grievance officer.',
  'State government': 'Ask your department for the applicable state service rules, its grievance officer and the district committee contact.',
  'Municipal or district body': 'Ask the local body to identify the appointing authority and confirm which local or state rules and grievance officer cover your post.',
  'Public undertaking or autonomous body': 'Ask the organisation to confirm its legal status, controlling government and staff regulations before relying on a government route.',
  'Contract worker or unsure': 'Ask the contracting agency and host office who employs you and who controls the workplace. Have a qualified adviser check coverage before choosing a grievance route.',
};

export const stages = {
  Request: 'Please consider [adjustment] to address [barrier] when I perform [task]. Please tell me how to discuss alternatives.',
  Acknowledgement: 'Please confirm receipt of my request dated [date], the contact handling it and the next step.',
  Discussion: 'Could we discuss [barrier], possible alternatives and a way to test whether the adjustment works?',
  Decision: 'Please share the decision, reasons and any implementation arrangements for [request].',
  Review: 'The barrier affecting [task] remains. Could you reconsider [adjustment] or explain the available review process?',
  Grievance: 'I would like to raise an unresolved workplace barrier affecting [task]. Please confirm the appropriate grievance route and how to provide relevant evidence securely.',
};

export function draft(stage, format, review) {
  const text = review
    ? 'Please review [unclear or conflicting policy clauses] and confirm the applicable employer, rule, responsible officer and next step in writing.'
    : stages[stage];
  return [text, 'Please communicate with me using ' + format + '.', 'Thank you.'].join('\n\n');
}

export const evidence = ['Request copy', 'Receipt', 'Meeting note', 'Written response', 'Policy extract', 'Follow-up note'];

export function addEvent(events, entry, today) {
  const { date, stage, record } = entry;
  const time = Date.parse(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(time) ||
      new Date(time).toISOString().slice(0, 10) !== date || date > today ||
      !Object.hasOwn(stages, stage) || !evidence.includes(record)) {
    throw new Error('Choose a valid past or current date, stage and evidence type.');
  }
  if (events.some(item => item.date === date && item.stage === stage && item.record === record)) {
    throw new Error('That event is already listed.');
  }
  return [...events, { date, stage, record }].sort((a, b) => a.date.localeCompare(b.date));
}

export function chronology(events) {
  return ['Private chronology • user recorded, unverified',
    ...events.map(({ date, stage, record }) => [date, stage, record].join(' | ')),
  ].join('\n');
}
