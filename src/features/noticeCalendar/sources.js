// Use only dates printed in the cited instruments. Times are local wall-clock values.
const checked = '2026-12-26T06:09:45Z';
const port = 'https://newmangaloreport.gov.in/sites/default/files/2025-10/';

export const notices = [
  {
    scope: 'nmpa', reference: '20/114/2025-26/EE(M)III-TS(OTM)',
    title: 'Berth 12 pipeline inspection · bid submission',
    versions: [
      {
        version: 1, issued: '2025-10-17', checked, status: 'verified',
        source: 'Corrigendum 1 · page 1', url: port + 'Corrigendum%201.pdf',
        previous: '2025-10-17 15:00', deadline: '2025-10-24 15:00',
        opening: '2025-10-24 16:00', rule: null,
        note: 'The enquiry is dated 8 October. The previous closing time is quoted in this corrigendum.',
      },
      {
        version: 2, issued: '2025-10-24', checked, status: 'verified',
        source: 'Corrigendum 2 · page 1', url: port + 'Corrigendum%202.pdf',
        previous: '2025-10-24 15:00', deadline: '2025-10-28 15:00',
        opening: '2025-10-28 16:00', rule: null,
        note: 'The earlier date matches corrigendum 1. Technical opening is a separate event.',
      },
    ],
  },
  {
    scope: 'jssh', reference: 'F.1(1401)/JSSH/Estt./Regular SR/2026/9733',
    title: 'Senior resident recruitment · application receipt',
    versions: [{
      version: 1, issued: null, effective: '2026-12-08', checked, status: 'incomplete',
      source: 'Recruitment notice · clause 9 and schedule',
      url: 'https://health.delhi.gov.in/sites/default/files/Health/circulars-orders/wjsshs_19.pdf',
      deadline: '2026-12-08 16:00', rule: 'hospital-receipt',
      note: 'The issue year is unclear in the scan. The schedule and clause 9 agree on the receipt date. Confirm any declared holiday directly.',
    }],
  },
  {
    scope: 'ayush', reference: 'Y-18011/5/2025-EP-III',
    title: 'NCISM member recruitment · application receipt',
    versions: [{
      version: 1, issued: '2026-02-28', checked, status: 'incomplete',
      source: 'Ministry notification · paragraph 2',
      url: 'https://ayush.gov.in/resources/pdf/careers/Advertisement_for_various_posts_of_NCISM-2026-English_hindi.pdf',
      deadline: null, rule: 'central-delhi',
      note: 'The Employment News publication date is unconfirmed. Do not count from the notification date.',
    }],
  },
];
