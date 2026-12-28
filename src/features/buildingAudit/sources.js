function source(title, url) {
  return { title, url, checked: '2026-12-28', status: 'verified' };
}
export const reporting = [
  source(
    'India · Department of Empowerment of Persons with Disabilities · Sugamya Bharat',
    'https://sugamyabharat.gov.in/Login/Index',
  ),
  source(
    'India · Sugamya Bharat complaint and status FAQ',
    'https://divyangjan.depwd.gov.in/upload/uploadfiles/files/20210712%20FAQs%20for%20Sugamya%20Bharat%20App.pdf#page=2',
  ),
];
export const buildings = [
  {
    id: 'upsc',
    area: 'Delhi · New Delhi',
    name: 'Union Public Service Commission (UPSC) buildings',
    period: 'December 2009',
    kind: 'Published access audit',
    findings: {
      entrance: 'Steep ramp and gaps in handrail provision.',
      toilet: 'The audit rated toilets in both buildings inaccessible.',
      lift: 'One accessible lift in the new building and no lift in the old building.',
      signage: 'External directions were difficult to read.',
      counter:
        'The report recommends lowering the canteen counter. Public service counter access remains unconfirmed.',
    },
    action: 'Recommendations only',
    detail:
      'Improve handrails and toilet fittings and add lift access to the old building library. No completion evidence is indexed here.',
    report: source(
      'Ministry of Housing and Urban Affairs · UPSC audit, executive summary',
      'https://www.mohua.gov.in/upload/uploadfiles/files/UPSC.pdf#page=2',
    ),
    contact: source(
      'UPSC · Dholpur House helpdesk',
      'https://www.upsc.gov.in/contact-us/',
    ),
  },
  {
    id: 'panaji',
    area: 'Goa · North Goa',
    name: 'Government Polytechnic Panaji',
    period: '2024–25',
    kind: 'Economic survey · project disclosure',
    findings: {},
    action: 'Cluster work reported complete',
    detail:
      'Annexure 37 lists the polytechnic in retrofit cluster 3 among completed projects. No individual feature inspection or later audit is established by that listing.',
    report: source(
      'Goa government · Economic Survey, Annexure 37',
      'https://static.goavidhansabha.gov.in/goalpub/docs/papers_laid/economic-survey-24-25pdf.pdf#page=252',
    ),
    contact: source(
      'Government Polytechnic Panaji · contact office',
      'https://gpp.goa.gov.in/?page_id=1011',
    ),
  },
  {
    id: 'pwd',
    area: 'Daman and Diu · historical territory, district unspecified',
    name: 'Public Works Department (PWD) office',
    period: '31 August 2018',
    kind: 'Accessible India progress report',
    findings: {},
    action: 'Move planned · outcome unknown',
    detail:
      'The report describes a first-floor office where retrofitting was considered infeasible. It proposes relocation. Confirm the building and district with the PWD before relying on this record.',
    report: source(
      'Daman and Diu · monthly progress report to NITI Aayog',
      'https://cdnbbsr.s3waas.gov.in/s371e09b16e21f7b6919bbfc43f6a5b2f0/uploads/2023/01/2023011669-2.pdf',
    ),
    contact: source(
      'Dadra and Nagar Haveli and Daman and Diu · directory, Secretary PWD',
      'https://ddd.gov.in/directory/',
    ),
  },
];
