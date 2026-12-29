export default [
  {
    path: 'municipal-septage-treatment-directory',
    title: 'Municipal Septage Treatment Facility Service Area & Disposal Receipt Verification',
    summary:
      'Public directory guide for authorized septage treatment facilities (FSTPs/STPs), service areas, accepted waste categories, documented disposal procedures, receipt verification checks, operator reporting, and municipal escalation for suspected unsafe dumping.',
    load: () =>
      import('../../features/municipalSeptageDirectory/MunicipalSeptageDirectory.jsx'),
  },
];
