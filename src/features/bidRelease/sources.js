function source(area, title, authority, url, step) {
  return {
    area,
    title,
    authority,
    url,
    step,
    checked: '2026-12-28',
    status: 'verified',
  };
}
export default [
  source(
    'central',
    'Award record',
    'Central Public Procurement Portal',
    'https://eprocure.gov.in/eprocure/app?page=ResultOfTenders&service=page',
    'Match the organisation and tender ID in Results of Tenders. An award alone does not establish repayment.',
  ),
  source(
    'central',
    'Goods manual · 2024 edition, page 160',
    'Department of Expenditure',
    'https://doe.gov.in/files/circulars_document/Manual_Goods_2024.pdf#page=160',
    'Only where applicable, the manual calls for unsuccessful bidders’ security to be returned promptly after final bid validity expires, no later than 30 days after award. For first-stage rejection in two-packet or two-stage tendering it describes 30 days from the first-stage result. For a winner check receipt of performance security. Confirm current amendments and applicability before using these periods.',
  ),
  source(
    'central',
    'Clarifications',
    'Central Public Procurement Portal',
    'https://eprocure.gov.in/eprocure/app?page=FrontEndContactUs&service=page',
    'Contact the Tender Inviting Authority for tender questions and the help desk for technical issues.',
  ),
  source(
    'ekm',
    'Results and amendments',
    'Kerala eProcurement',
    'https://etenders.kerala.gov.in/nicgep/app?page=SiteMap&service=page',
    'Check Corrigendum and Results of Tenders. Confirm the applicable release period in the Kerala bid documents.',
  ),
  source(
    'ekm',
    'Division directory',
    'Kerala Public Works Department',
    'https://www.pwd.kerala.gov.in/IMF_website/rti/view_telephn_directory.php?Page=6',
    'Use Roads Division Ernakulam only if it matches the tender issuer. Confirm the designated officer before sending a representation.',
  ),
  source(
    'pune',
    'Tender and award search',
    'Maharashtra eProcurement',
    'https://mahatenders.gov.in/nicgep/app',
    'Check the tender documents and Results of Tenders. Use the latest Maharashtra tender conditions for release timing.',
  ),
  source(
    'pune',
    'District department',
    'Pune District Administration',
    'https://pune.gov.in/en/public-works-department-pwd/',
    'Check the Public Works Department (PWD) listing against the issuing division. Follow the contact route printed in the tender.',
  ),
];
