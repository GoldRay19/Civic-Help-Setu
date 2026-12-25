// Curated transcription from the linked PDF pages. Page numbers are viewer pages.
const root = 'https://www.trai.gov.in/sites/default/files/2024-09/';
export const paper = root + 'CP_ICT_20122017.pdf';
export const register = 'https://www.trai.gov.in/consultation-paper-making-ict-accessible-persons-disabilities';
export const versions = [
  { kind: 'Original paper', date: '2017-12-20', url: paper + '#page=2', comments: '2018-01-22', replies: '2018-02-05', channel: 'advisorit@trai.gov.in' },
  { kind: 'Extension', date: '2018-01-19', url: root + 'Press_Release_No.09_19012018.pdf#page=1', comments: '2018-02-12', replies: '2018-02-26', channel: 'advisorit@trai.gov.in' },
];
export const questions = [
  { id: 'Q9', title: 'Accessibility standards', page: 46, groups: 'Service providers and device makers',
    excerpt: 'Should international accessibility standards be adopted',
    explanation: 'Should India use international standards for accessible telecom and broadcasting equipment and services? Suggest how providers and manufacturers could implement them.' },
  { id: 'Q12', title: 'Emergency access', page: 46, groups: 'People with disabilities and telecom providers',
    excerpt: 'emergency services are made more accessible for PwDs',
    explanation: 'How could emergency services work better for people with disabilities? Should the government require telecom providers to make those changes?' },
  { id: 'Q16', title: 'Awareness campaigns', page: 47, groups: 'People using accessibility tools and campaign funders',
    excerpt: 'awareness about use of ICT accessibility tools',
    explanation: 'How can campaigns explain accessible technology? Consider corporate social responsibility funding or other options.' },
];
export const annexures = [];

export function changes(rows) {
  return rows.slice(1).map((row, i) => ({
    row, previous: rows[i],
    fields: ['comments', 'replies', 'channel'].filter(key => rows[i][key] !== row[key]),
  }));
}

export function checks(draft) {
  const issues = [];
  if (!draft.evidence.trim()) issues.push('Add an evidence reference or explain the basis of your view.');
  if (draft.evidence.trim() && !draft.description.trim()) issues.push('Describe the evidence in words for readers who cannot access it.');
  if (/\b[A-Z]{3,}\b/.test(draft.comment)) issues.push('Check that acronyms are explained on first use.');
  if (draft.comment.split(/[.!?]/).some(sentence => sentence.trim().split(/\s+/).length > 30)) issues.push('Consider splitting sentences longer than 30 words.');
  return issues;
}

export function revision(history, draft, now = new Date()) {
  const question = questions.find(q => q.id === draft.id);
  if (!question || !draft.author.trim() || !draft.comment.trim()) throw Error('Enter a contributor alias and a comment.');
  return [...history, {
    number: history.length + 1, saved: now.toISOString(), question: question.id,
    source: paper + '#page=' + question.page, author: draft.author.trim(), comment: draft.comment.trim(),
    evidence: draft.evidence.trim(), description: draft.description.trim(),
  }];
}
