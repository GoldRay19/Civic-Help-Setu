const act = 'https://megscpwd.gov.in/reports/rpwd_act_2016.pdf';
const faq = 'https://ccpd.nic.in/faqs/';
const directory = 'https://ccpd.nic.in/list-of-states-uts-commissioners/';

function source(label, url, jurisdiction) {
  return { label, url, jurisdiction, checked: '2026-12-24' };
}

export const rights = source('Rights of Persons with Disabilities Act 2016, §20', act + '#page=9', 'India');
export const policy = source('RPwD Act, §§21 and 23', act + '#page=10', 'India');
export const commissioners = source('Chief Commissioner FAQs, Q2–3 and Q8', faq, 'India');
export const contexts = {
  unknown: {
    label: 'Unsure, mixed control or outsourced role',
    guidance: 'Ask a person to confirm who employs you and which policy applies before choosing a complaint route.',
  },
  central: {
    label: 'Central government establishment',
    guidance: 'For a disability rights concern under central jurisdiction, check the Chief Commissioner’s complaint guidance.',
    contact: source('Chief Commissioner for Persons with Disabilities', faq, 'Central'),
  },
  state: {
    label: 'State government or local authority',
    guidance: 'For the commissioner route, contact the relevant State Commissioner. The Chief Commissioner does not hear appeals against State Commissioner orders.',
    contact: source('State and UT commissioner directory', directory, 'State or local'),
  },
};

export const stages = [
  ['Request', 'Could we discuss a workplace barrier and consider'],
  ['Acknowledgement', 'Please confirm receipt and identify who will consider'],
  ['Interactive discussion', 'Could we discuss practical alternatives and how to try'],
  ['Decision', 'Please explain the decision, reasons and next steps concerning'],
  ['Review', 'Please tell me whether a review is available and reconsider'],
  ['Grievance', 'Please direct this unresolved concern to the appropriate officer and review the request for'],
];

export const evidence = ['Request copy', 'Receipt', 'Meeting record', 'Written response', 'Follow-up', 'No record available'];

export function chronology(entries) {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, stage, record }) => [date, stages[stage][0], evidence[record]].join(' — ')).join('\n');
}
