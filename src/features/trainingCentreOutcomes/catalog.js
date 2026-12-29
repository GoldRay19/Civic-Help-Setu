// Source transcriptions. Page update dates are distinct from reporting periods.
export const authorities = [
  { id: 'delhi-iti-nand', name: 'Industrial Training Institute Nand Nagri', level: 'institution', state: 'Delhi', district: 'North East Delhi', locality: 'Nand Nagri', sourceHost: 'nniti.delhi.gov.in', jurisdictionSource: 'https://nniti.delhi.gov.in/nniti/welcome-industrial-training-institute-nand-nagri' },
  { id: 'delhi-iti-arab', name: 'ITI, Arab Ki Sarai, Nizamuddin', level: 'institution', state: 'Delhi', district: null, locality: 'Nizamuddin', sourceHost: 'itinizamuddin.delhi.gov.in', jurisdictionSource: 'https://itinizamuddin.delhi.gov.in/itinizamuddin/history-institute' },
];

export const documents = [
  { id: 'nand-placement', title: 'Placement', authorityId: 'delhi-iti-nand', url: 'https://nniti.delhi.gov.in/nniti/placement', publicationDate: null, pageUpdated: '2026-12-03', effectiveFrom: null, effectiveTo: null, retrievedAt: '2026-12-29T13:44:04Z', reviewedAt: '2026-12-29', version: 1 },
  { id: 'arab-placement', title: 'Placement', authorityId: 'delhi-iti-arab', url: 'https://itinizamuddin.delhi.gov.in/itinizamuddin/placement', publicationDate: null, pageUpdated: '2026-12-21', effectiveFrom: null, effectiveTo: null, retrievedAt: '2026-12-29T13:44:04Z', reviewedAt: '2026-12-29', version: 1 },
];

export const disclosures = [
  { id: 'nand-copa-2018', version: 1, authorityId: 'delhi-iti-nand', documentId: 'nand-placement', course: 'COPA', period: '2018-19', admitted: 52, completed: null, placed: 6, denominator: 41, denominatorLabel: 'Appeared in exam July 2019', reportedPercent: 14.63, methodology: 'Table lists exam appearances and placement; unique persons and follow-up window are not defined.', status: 'published' },
  { id: 'nand-copa-2019', version: 1, authorityId: 'delhi-iti-nand', documentId: 'nand-placement', course: 'COPA', period: '2019-20', admitted: null, completed: null, placed: 8, denominator: 31, denominatorLabel: 'Eligible for exam', reportedPercent: 25.81, methodology: 'One-year table lists exam eligibility and placement. Placement definition and follow-up window are not stated.', status: 'published' },
  { id: 'arab-electrician-2022', version: 1, authorityId: 'delhi-iti-arab', documentId: 'arab-placement', course: 'Electrician', period: '2022-23', admitted: 60, completed: null, placed: null, denominator: null, denominatorLabel: null, reportedPercent: 58, methodology: 'Enrolment and placement percentage are shown. The placement denominator and definition are not stated.', status: 'published' },
];
