function source(title, url) {
  return { title, url, checked: '2026-12-28', status: 'verified' };
}
const complaints = source(
  'Chief Commissioner for Persons with Disabilities · complaint jurisdiction and documents',
  'https://ccpd.nic.in/learn-how-to-register-a-complaint/',
);
export default [
  {
    id: 'islrtc',
    area: 'India · Central government',
    name: 'Indian Sign Language Research and Training Centre (ISLRTC)',
    availability:
      'The centre lists Indian Sign Language video relay at 8929667579, Monday to Friday, 9 am to 5 pm. Relay helps you communicate remotely with a hearing person. Confirm the connection method before use. These hours do not reserve an interpreter at your appointment.',
    contact:
      'Check the video relay listing and contact options on the centre’s website. Ask the office hosting your appointment separately about in-person support.',
    escalation:
      'For a complaint concerning a central government body, check the Chief Commissioner’s Rule 38 instructions. The complaint page asks for a disability certificate and supporting documents. Use the official complaint portal to file or track a case.',
    sources: [
      source('ISLRTC · Video Relay Service', 'https://islrtc.nic.in/'),
      source(
        'Ministry of Social Justice and Empowerment · relay announcement, 1 February 2025',
        'https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2098822&lang=2&reg=48',
      ),
      complaints,
      source(
        'Chief Commissioner · complaint portal',
        'https://ccpdcourt.gov.in/',
      ),
    ],
  },
  {
    id: 'chennai',
    area: 'Tamil Nadu · Chennai',
    name: 'District Differently Abled Welfare Office',
    contact:
      'Use the district office email listed on the Chennai district page to request arrangements for a visit there.',
    escalation:
      'For a state office concern, use the Tamil Nadu directory to contact the State Commissioner for Persons with Disabilities. Ask for the complaint procedure and a written acknowledgement.',
    sources: [
      source(
        'Chennai district · welfare office contacts',
        'https://chennai.nic.in/district-differntly-able-welfare-office/',
      ),
      source(
        'Tamil Nadu · Commissionerate contacts',
        'https://www.scd.tn.gov.in/contactus.php',
      ),
      complaints,
    ],
  },
  {
    id: 'ernakulam',
    area: 'Kerala · Ernakulam',
    name: 'District Social Justice Office, Kakkanad',
    contact:
      'Use the email in the district Social Justice office profile for a visit there.',
    escalation:
      'For a state office concern, consult the Kerala State Commissionerate for Persons with Disabilities. The Kerala public grievance page also links to the state complaint route.',
    sources: [
      source(
        'Kerala Social Justice Department · Ernakulam office',
        'https://www.sjd.kerala.gov.in/officeprofile.php?keyid=MTg5',
      ),
      source(
        'Kerala · State Commissionerate contacts',
        'https://hpwc.kerala.gov.in/state-commissionerate-for-persons-with-disabilities/',
      ),
      source(
        'Kerala General Administration · state grievances',
        'https://gad.kerala.gov.in/en/petitions-cm',
      ),
      complaints,
    ],
  },
];
