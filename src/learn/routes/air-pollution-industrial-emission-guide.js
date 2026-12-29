export default [
  {
    path: 'air-pollution-industrial-emission-guide',
    title: 'Air Pollution Industrial Emission Complaint and Monitoring Guide',
    summary:
      'State-aware guide to identify pollution regulator jurisdiction (CPCB, CAQM, SPCB/PCC, District RO, ULB), interpret public monitoring data and its limitations, distinguish observations from verified violations, prepare privacy-safe complaints, and follow outcomes with official source provenance.',
    load: () =>
      import(
        '../../features/airPollutionIndustrialEmissionGuide/AirPollutionIndustrialEmissionGuide.jsx'
      ),
  },
];
