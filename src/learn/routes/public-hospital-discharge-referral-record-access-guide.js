export default [
  {
    path: 'public-hospital-discharge-referral-record-access-guide',
    title: 'Public Hospital Patient Discharge Summary, Referral & Record Access Guide',
    summary:
      'Patient-facing, privacy-first guide to obtaining discharge summaries, investigation reports, referral notes, and demographic error corrections from public hospitals—with authorized channels, expected document fields, grievance options, and dated official sources.',
    load: () =>
      import('../../features/publicHospitalDischargeRecordAccess/PublicHospitalDischargeRecordAccessGuide.jsx'),
  },
];
