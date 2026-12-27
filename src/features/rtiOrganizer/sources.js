function source(
  scope,
  authority,
  title,
  url,
  summary,
  note,
  status = 'verified',
) {
  return {
    id: 'rti-' + scope,
    scope,
    versions: [
      {
        version: 1,
        authority,
        title,
        url,
        summary,
        note,
        status,
        reviewer: 'Editorial review',
        published: null,
        effective: null,
        checked: '2026-12-27T11:40:00Z',
      },
    ],
  };
}
export default [
  source(
    'kerala',
    'Institute of Management in Government, Kerala',
    'RTI handbook',
    'https://rti.img.kerala.gov.in/rti/pdf/RTIe-Handbook_eng.pdf',
    'PIO means Public Information Officer. Check who received the request and ask for a copy of any transfer record.',
    'Training reference only. Confirm current state rules with the receiving office.',
  ),
  source(
    'timing',
    'Department of Empowerment of Persons with Disabilities',
    'RTI questions and answers',
    'https://depwd.gov.in/en/faqs/',
    'The department cites a ₹10 application fee under GSR 603(E) dated 31 July 2012. Ordinary response period is 30 days from receipt. For no reply count 30 days from expiry for the first appeal. For a disputed answer count 30 days from receiving the decision.',
    'FAQ updated 12 March 2026. Department contacts apply only to its own requests.',
  ),
  source(
    'portal',
    'Department of Personnel and Training',
    'RTI Online FAQ',
    'https://rtionline.gov.in/faq.php',
    'Keep payment proof or the below poverty line certificate for an exemption. Check View Status for additional fees. For an original online request use Submit First Appeal with the registration reference privately on the portal. No first appeal fee on this portal.',
    'Online filing guidance excludes paper applications.',
  ),
  source(
    'act',
    'Parliament of India · India Code',
    'Right to Information Act 2005 · sections 6, 7 and 19',
    'https://www.indiacode.nic.in/bitstream/123456789/18971/1/rti_act%2C_2005_%28amended%29-english_version_22_pages.pdf',
    'Check transfer, cost and appeal provisions.',
    'Direct PDF may redirect. Search India Code for the Act and check sections 6 (transfer), 7 (fees and response) and 19 (appeals).',
    'unavailable',
  ),
];
