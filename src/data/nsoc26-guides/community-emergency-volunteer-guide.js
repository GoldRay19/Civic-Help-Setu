export default {
  id: 'community-emergency-volunteer-guide',
  title: 'Community Emergency Volunteer Registration and Credential Verification Guide',
  summary:
    'Plain-language guidance to find recognised government or authorised relief volunteer programmes, verify credentials safely, review role boundaries and safeguarding rules, and prepare documents privately without exposing personal data.',
  focus:
    'Official registration routes, identity verification, safeguarding, role boundaries, expired/unverified claim checks, and privacy-safe preparation.',
  jurisdictionNote:
    'Emergency volunteer onboarding, eligibility, police or identity verification, training batches, and deployment rules vary by State/UT, district DDMA, and branch. Civic Help Setu does not register volunteers or maintain public volunteer rosters.',
  pageComponent: 'CommunityEmergencyVolunteerGuide',
  steps: [
    {
      title: 'Confirm the organisation is recognised and active',
      detail: 'Start from verified HTTPS official portals such as aapdamitra.ndma.gov.in, civildefencevolunteers.gov.in, citizen.indianredcross.org, mybharat.gov.in, or nss.gov.in.',
    },
    {
      title: 'Check role boundaries and safeguarding rules',
      detail: 'Confirm the tasking authority, supervision chain, non-clinical limits, and vulnerable-person protections before agreeing to any role.',
    },
    {
      title: 'Prepare required documents privately offline',
      detail: 'Keep government ID proofs and emergency contacts offline until you are submitting directly through the verified official portal or authorised desk.',
    },
    {
      title: 'Avoid unverified groups, expired badges, and chat requests',
      detail: 'Never send Aadhaar photos, OTPs, or unofficial fees through messaging apps, and do not rely on expired or informal certificates.',
    },
  ],
  checklist: [
    { id: 'cevg-1', label: 'Confirmed the official HTTPS portal domain and notice date' },
    { id: 'cevg-2', label: 'Verified whether any prior training certificate is still valid and non-expired' },
    { id: 'cevg-3', label: 'Confirmed supervised role boundaries and non-clinical limits' },
    { id: 'cevg-4', label: 'Kept personal IDs and emergency contacts offline and out of chat apps' },
    { id: 'cevg-5', label: 'Checked accessibility and reasonable accommodation options with the authority' },
  ],
  scenarios: [
    {
      title: 'A social-media group claims to issue official responder badges',
      response: 'Treat the claim as unverified until confirmed on an official .gov.in, .nic.in, or indianredcross.org notice. Never pay unofficial fees or share OTPs.',
    },
    {
      title: 'A volunteer holds an expired preparedness certificate',
      response: 'Do not present an expired certificate as active responder authorisation. Contact the issuing authority or DDMA to ask about refresher batches.',
    },
    {
      title: 'A local authority notice link is offline or unavailable',
      response: 'Do not assume onboarding is open or closed. Re-check directly with your district office or State Disaster Management Authority portal.',
    },
  ],
  sourceHints: [
    'NDMA Aapda Mitra & Yuva Aapda Mitra: https://aapdamitra.ndma.gov.in/',
    'Civil Defence Volunteers (MHA): https://civildefencevolunteers.gov.in/',
    'Indian Red Cross Society Citizen & Volunteer Portal: https://citizen.indianredcross.org/',
    'MY Bharat: https://mybharat.gov.in/',
    'National Service Scheme (NSS): https://nss.gov.in/',
  ],
};
