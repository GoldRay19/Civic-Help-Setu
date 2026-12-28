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
    'Tender results',
    'Central Public Procurement Portal',
    'https://eprocure.gov.in/eprocure/app?page=ResultOfTenders&service=page',
    'Match the tender ID and organisation chain. Check the award of contract (AOC) for the issuing division.',
  ),
  source(
    'central',
    'Request missing records',
    'Department of Personnel and Training',
    'https://rtionline.gov.in/',
    'Choose the central public authority holding the file. Check the list of public authorities before filing. State requests belong with the relevant state.',
  ),
  source(
    'ekm',
    'Find a tender',
    'Kerala eProcurement',
    'https://etenders.kerala.gov.in/nicgep/app?page=SiteMap&service=page',
    'Open Results of Tenders and match the reference and issuing department.',
  ),
  source(
    'ekm',
    'Confirm the office',
    'Kerala Public Works Department',
    'https://www.pwd.kerala.gov.in/IMF_website/contacts/view.php?data=yjzQVgIxiobtjOKPZMzPxhq5PonFx2Xy07lMkPaaCEMlNJb5-GkU6b4_bJTLJ2c0Bo73iWiD04ttHBOoWb4VHxgU8Pea9_nDfp7jPX2h_H8',
    'Look up Roads Division Ernakulam. Ask the Executive Engineer’s office which division keeps the file.',
  ),
  source(
    'ekm',
    'Request missing records',
    'Government of Kerala',
    'https://rtiportal.kerala.gov.in/',
    'Check the portal for the relevant Public Works Department office. Use View Status for an existing online request.',
  ),
  source(
    'pune',
    'Find a tender',
    'Maharashtra eProcurement',
    'https://mahatenders.gov.in/nicgep/app',
    'Use Results of Tenders to check the award and division against the work reference.',
  ),
  source(
    'pune',
    'Confirm the office',
    'Pune District Administration',
    'https://pune.gov.in/en/public-works-department-pwd/',
    'Start with the district Public Works Department page. Confirm whether the road, building or bridge belongs to that department.',
  ),
  source(
    'pune',
    'Request missing records',
    'Government of Maharashtra',
    'https://rtionline.maharashtra.gov.in/index.php?lan=E',
    'Check Public Authorities Accessible Online for the state department holding the file. Use the portal’s status option for an existing request.',
  ),
];
