const checked = '2026-12-28';
function source(id, state, title, url, summary) {
  return {
    id,
    state,
    title,
    url,
    summary,
    checked,
    authority:
      state === 'Delhi'
        ? 'Registrar of Cooperative Societies, Delhi'
        : 'Department of Cooperation, Kerala',
    status: 'reviewed',
  };
}
export default [
  source(
    'camis',
    'Kerala',
    'Co-operative Audit Monitoring & Information System (CAMIS)',
    'https://camis.kerala.gov.in/',
    'Look up the society’s basic details and compare the audit year. CAMIS also shows completed and pending counts by area. An area total cannot confirm an individual audit.',
  ),
  source(
    'district',
    'Kerala',
    'District offices · directory PDF, pages 10–12',
    'https://cooperation.kerala.gov.in/wp-content/uploads/2022/08/coop-directory.pdf#page=10',
    'Find your registered district in the Joint Registrar (General) list. For audit queries check the Joint Director of Co-operative Audit section. This is an older directory. Reconfirm all contact details.',
  ),
  source(
    'registrar',
    'Kerala',
    'State Registrar contact office',
    'https://cooperation.kerala.gov.in/contact-us/',
    'Ask the Registrar’s office to confirm the district, current complaint channel and responsible audit office before sending documents.',
  ),
  source(
    'societies',
    'Delhi',
    'Society types and complaint handling',
    'https://rcs.delhi.gov.in/rcs/about-us',
    'The Registrar covers housing and thrift and credit societies. The relevant branch examines complaints. Some disputes may be directed to arbitration, a separate dispute process.',
  ),
  source(
    'notices',
    'Delhi',
    'Delhi public notice archive',
    'https://rcs.delhi.gov.in/rcs/public-notice',
    'Search for the registered society and audit notices. Match the exact year and registration number. Archived lists do not confirm present status.',
  ),
  source(
    'audit',
    'Delhi',
    'Audit and annual meeting records',
    'https://rcs.delhi.gov.in/rcs/audit',
    'The audit report is presented for consideration at the annual general body meeting. Compare the report year with the meeting papers.',
  ),
  source(
    'meeting',
    'Delhi',
    'Management of cooperative societies · annual general meeting',
    'https://rcs.delhi.gov.in/rcs/management-cooperative-societies',
    'Use the annual general meeting section to compare the statement of accounts and the matters placed before members.',
  ),
  source(
    'office',
    'Delhi',
    'Delhi Registrar contact directory',
    'https://rcs.delhi.gov.in/rcs/contact-us',
    'Confirm which branch handles the society’s registered area and type. Ask for the latest filing instructions and how to obtain an acknowledgement.',
  ),
];
