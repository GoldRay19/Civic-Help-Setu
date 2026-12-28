// Only the English excerpts are published text. Both draft languages are editorial.
function circular(year, number) {
  return {
    id: 'Acad-' + number + '/' + year,
    authority: 'Central Board of Secondary Education',
    jurisdiction: 'India · CBSE-affiliated schools only',
    jurisdictionLevel: 'central',
    geography: 'India (CBSE-affiliated schools only)',
    ruleVersion: 'Acad-' + number + '/' + year,
    title: 'International Day of Yoga ' + year,
    published: year + '-06-14',
    checked: '2026-12-26T06:31:08Z',
    url:
      'https://cbseacademic.nic.in/web_material/Circulars/' +
      year +
      '/' +
      number +
      '_Circular_' +
      year +
      '.pdf',
    version: 1,
    status: 'verified',
    reason:
      'Initial alignment of page 1 and the workshop suggestion. Archived event. Only English excerpts checked.',
    clauses: [
      {
        id: 'audience',
        source: 'Heads of Schools affiliated to CBSE',
        term: 'affiliated',
        hi: 'सीबीएसई से संबद्ध विद्यालयों के प्रमुख',
        mr: 'सीबीएसईशी संलग्न शाळांचे प्रमुख',
      },
      {
        id: 'subject',
        source: 'International Day of Yoga ' + year,
        term: 'Yoga',
        hi: 'अंतरराष्ट्रीय योग दिवस ' + year,
        mr: 'आंतरराष्ट्रीय योग दिन ' + year,
      },
      {
        id: 'workshop',
        source: 'Organize Yoga Workshops and Seminars',
        term: 'Workshops',
        hi: 'योग शिविर और संगोष्ठियाँ आयोजित करें',
        mr: 'योग कार्यशाळा आणि परिसंवाद आयोजित करा',
      },
    ],
  };
}
export const records = [circular('2025', '34'), circular('2024', '46')];
