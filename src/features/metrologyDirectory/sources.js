// A source check covers the published page, never live availability.
const checked = '2026-12-28';
function source(state, kind, title, url, summary, extra = {}) {
  return {
    state,
    kind,
    title,
    url,
    summary,
    checked,
    authority: state + ' Department of Legal Metrology',
    status: 'reviewed',
    ...extra,
  };
}
const goa = (...args) => source('Goa', ...args);
const kerala = (...args) => source('Kerala', ...args);
export default [
  goa(
    'office',
    'Inspector in Panaji',
    'https://clm.goa.gov.in/contact-us/',
    'For Panaji, look up the Inspector and the Assistant Controller, Central Zone. Confirm the inspector for your locality before travelling.',
    { district: 'North Goa' },
  ),
  goa(
    'office',
    'Inspectors in Margao',
    'https://clm.goa.gov.in/contact-us/',
    'For Margao, check the Margao I and II inspector entries. Ask the South Zone office which area covers your premises.',
    { district: 'South Goa' },
  ),
  goa(
    'verify',
    'Verification and stamping procedure',
    'https://clm.goa.gov.in/service/verification-stamping/',
    'For re-verification, take the previous certificate or invoice and valid ID. Model approval copy is optional. Taxi and auto fare meters also need the vehicle registration book. Use the online instructions for fuel dispensing units. For other instruments consult the Inspector or Assistant Controller.',
  ),
  goa(
    'validity',
    'Certificate periods · FAQ 4',
    'https://clm.goa.gov.in/faqs/',
    'The FAQ lists one year for electronic scales and weighbridges, two years for counter and beam scales and five years for storage tanks. Match the exact device and confirm its next due date with the Inspector.',
  ),
  goa(
    'fee',
    'Verification and stamping fee notification · PDF',
    'https://clm.goa.gov.in/wp-content/uploads/2022/09/Notification-Revision-of-Fees.pdf',
    'Find the verification and stamping table for your instrument. Check amendments with the office before paying. Repairer licence fees are separate.',
  ),
  goa(
    'repair',
    'Repairer licensing service',
    'https://clm.goa.gov.in/service/manufacturer-dealer-repairer-license/',
    'The department publishes licence and renewal procedures for repairers. Ask the local Inspector to check a provider’s current licence against the instrument category.',
  ),
  goa(
    'complaint',
    'Complaints and grievances',
    'https://clm.goa.gov.in/contact-us/',
    'Contact the Legal Metrology officer for the area. Written grievances can be addressed to the Controller of Legal Metrology using the department contact page.',
  ),
  kerala(
    'office',
    'Sulthan Bathery Inspector and Wayanad district office',
    'https://lmd.kerala.gov.in/contact/',
    'Look up the Sulthan Bathery Inspector at Meenangadi or the Deputy Controller (General) in Kalpetta. Confirm the correct local circle.',
    { district: 'Wayanad' },
  ),
  kerala(
    'office',
    'District Legal Metrology office',
    'https://lmd.kerala.gov.in/contact/',
    'Find the Ernakulam entry in the department directory. Ask the district office to confirm the Inspector responsible for your locality.',
    { district: 'Ernakulam' },
  ),
  kerala(
    'verify',
    'Verification and certificate guide',
    'https://lmd.kerala.gov.in/lmoms/',
    'The Legal Metrology Online Management System (LMOMS) covers first verification and repeat checks. Select original verification or re-verification. Prepare establishment and instrument details. Choose camp or on-site service, check the fee, and retain the acknowledgement. Download the certificate after completion.',
  ),
  kerala(
    'fee',
    'Citizens’ Charter · fee tables from page 38',
    'https://lmd.kerala.gov.in/wp-content/uploads/2022/01/Citizens-Charter.pdf#page=38',
    'Use the table as a reference only. Confirm the current fee for the instrument and location in LMOMS or with the Inspector.',
  ),
  kerala(
    'repair',
    'Repair licence and renewal information',
    'https://lmd.kerala.gov.in/lmoms/',
    'LMOMS handles repairer licensing. Ask the district Inspector to confirm the provider, permitted instruments and licence expiry.',
  ),
  kerala(
    'schedule',
    'Camp booking and slot instructions',
    'https://lmd.kerala.gov.in/lmoms/',
    'LMOMS supports advance date and time selection for camp verification. Check the current booking screen and confirm the venue before travelling.',
  ),
  kerala(
    'portal',
    'Open LMOMS',
    'https://lmoms.kerala.gov.in/',
    'Check application status using the acknowledgement QR code. Enter application details only on the official site.',
  ),
  kerala(
    'camp',
    'Poothadi re-verification and stamping camp',
    'https://www.prd.kerala.gov.in/ml/node/359311',
    'Poothadi panchayat office grounds, Kenichira. For instruments in the Poothadi panchayat area. Original notice in Malayalam.',
    {
      district: 'Wayanad',
      authority:
        'Kerala Information and Public Relations Department · Sulthan Bathery Legal Metrology Inspector',
      published: '2026-09-16',
      date: '2026-09-19',
      time: '10:00',
    },
  ),
  kerala(
    'complaint',
    'Register a measurement complaint',
    'https://lmd.kerala.gov.in/register-your-complaints/',
    'Use the department complaint channel. Keep the acknowledgement and ask the district Deputy Controller listed in the contact directory about unresolved concerns.',
  ),
];
