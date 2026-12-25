export default [
  {
    path: 'public-hospital-medical-record-guide',
    title: 'Public hospital medical record copy request & delay escalation guide',
    summary:
      'Privacy-first guide to request discharge summaries, investigation reports, prescriptions, and billing records from public health facilities, verify authorization without assuming authority, track missing pages and follow-ups, and prepare redacted request outlines.',
    load: () =>
      import('../../features/publicHospitalMedicalRecordGuide/MedicalRecordCopyGuide.jsx'),
  },
];
