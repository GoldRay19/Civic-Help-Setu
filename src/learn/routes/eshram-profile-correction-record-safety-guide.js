export default [
  {
    path: 'eshram-profile-correction-record-safety-guide',
    title: 'Unorganised-Worker eShram Profile Correction and Record-Safety Guide',
    summary:
      'Compare official e-Shram correction channels and profile mismatch categories, run a non-OTP / non-ID self-check checklist, avoid duplicating State gig-worker welfare-board registrations, review benefit caveats, and access official e-Shram support and grievance channels.',
    load: () => import('../../features/eshramProfileCorrectionGuide/EShramCorrectionGuide.jsx'),
  },
];
