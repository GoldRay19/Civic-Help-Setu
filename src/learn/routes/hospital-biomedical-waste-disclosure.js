export default [
  {
    path: 'hospital-biomedical-waste-disclosure',
    title: 'Government Hospital Biomedical Waste Disclosure Index',
    summary: 'Search published authorizations, inspection records and corrective notices with dated source links and evidence exports.',
    load: () => import('../../features/hospitalBiomedicalWasteDisclosure/HospitalBiomedicalWasteDisclosure.jsx'),
  },
];
