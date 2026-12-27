function reference(scope, page, title, summary, note) {
  return {
    id: 'mea-' + scope,
    scope,
    versions: [
      {
        version: 1,
        authority: 'Ministry of External Affairs · Passport Seva',
        title,
        url: 'https://www.passportindia.gov.in/psp/' + page,
        published: null,
        effective: null,
        checked: '2026-12-27T11:51:15Z',
        status: 'verified',
        summary,
        reviewer: 'Editorial review',
        note,
      },
    ],
  };
}
export default [
  reference(
    'police',
    'faqPoliceVerification',
    'Police verification FAQ',
    'Pre-verification means a check before passport issue. Post-verification means a check after issue. If the report says adverse, contact the Passport Office for the reason. After clarification, re-verification may be requested if needed.',
    'No local revisit timetable is confirmed here.',
  ),
  reference(
    'booking',
    'FaqFeePayment',
    'Appointment and payment FAQ',
    'Passport Seva describes rescheduling or cancelling a passport centre appointment. Check the portal for options on your application.',
    'Applies only to centre appointments.',
  ),
  reference(
    'help',
    'RegisterFeedbackGrievance',
    'Register feedback or a grievance',
    'For unresolved service issues, open the official grievance instructions and choose a listed channel. Keep any acknowledgement privately.',
    'A grievance receipt alone does not establish a change in verification status.',
  ),
];
