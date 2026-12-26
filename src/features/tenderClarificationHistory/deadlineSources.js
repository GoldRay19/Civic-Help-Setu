// Historical extracts only. Keep the printed document number separate from the tender reference.
const base = 'https://newmangaloreport.gov.in/sites/default/files/';
const common = {
  scope: 'nmpa',
  checked: '2026-12-26T05:23:14Z',
  status: 'verified',
};
const inspection = {
  ...common,
  reference: '20/114/2025-26/EE(M)III-TS(OTM)',
  subject: 'Berth 12 · Inspection of firefighting pipeline installation',
  enquiry: '2025-10-08',
};

export const notices = [
  {
    ...inspection,
    version: 1,
    issued: '2025-10-17',
    url: base + '2025-10/Corrigendum%201.pdf',
    previous: '2025-10-17 15:00',
    closing: '2025-10-24 15:00',
    opening: '2025-10-24 16:00',
    review: 'The previous closing time comes from this amendment. The original enquiry was not independently checked.',
  },
  {
    ...inspection,
    version: 2,
    issued: '2025-10-24',
    url: base + '2025-10/Corrigendum%202.pdf',
    previous: '2025-10-24 15:00',
    closing: '2025-10-28 15:00',
    opening: '2025-10-28 16:00',
    review: 'The previous deadline matches the first extension for the same enquiry and work.',
  },
  {
    ...common,
    reference: 'CME-07/2025-26',
    subject: 'Berth 10 · Pump house fire pipeline modification',
    enquiry: '2025-11-04',
    version: 1,
    issued: '2025-11-26',
    url: base + '2025-11/Corrigendum26112025%20%281%29.pdf',
    previous: '2025-11-25 15:00',
    closing: '2025-12-02 15:00',
    opening: '2025-12-03 16:00',
    status: 'conflicting',
    review: 'The heading repeats the Berth 12 document number. The subject and tender reference differ. The notice also postdates the earlier closing date. Confirm both with the authority.',
  },
];
