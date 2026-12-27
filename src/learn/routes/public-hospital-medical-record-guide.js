export default [
  {
    path: 'public-hospital-medical-record-guide',
    title: 'Public hospital medical record copy request & delay escalation guide',
    summary:
      'Privacy-first request checklist and local tracker for hospital record copies, partial pages, representative scenarios, and follow-ups. National source scope is dated; facility procedures and authority are marked for local confirmation.',
    load: () =>
      import('../../features/publicHospitalMedicalRecordGuide/MedicalRecordCopyGuide.jsx'),
  },
];
