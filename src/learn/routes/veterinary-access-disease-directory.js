export default [
  {
    path: 'veterinary-access-disease-directory',
    title: 'Veterinary Hospital Access & Livestock Disease Reporting Directory',
    summary:
      'Verified directory of government veterinary facilities, 1962 mobile veterinary services, livestock disease reporting channels, and public vaccination information with strict availability confirmation, district filters, overlapping-jurisdiction alerts, multilingual terminology, and offline contacts.',
    load: () =>
      import(
        '../../features/veterinaryAccessDiseaseDirectory/VeterinaryAccessDiseaseDirectory.jsx'
      ),
  },
];
