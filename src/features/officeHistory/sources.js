function source(title, url, date = null) {
  return { title, url, date, checked: '2026-12-28', status: 'verified' };
}
export default [
  {
    state: 'Tamil Nadu',
    previous: 'Kancheepuram',
    district: 'Chengalpattu',
    history: [
      source(
        'Tamil Nadu Revenue and Disaster Management Department · Gazette 423, district split effective',
        'https://stationeryprinting.tn.gov.in/extraordinary/2019/423_Ex_II_1.pdf#page=1',
        '2019-11-12',
      ),
      source(
        'Chengalpattu district administration · formation date in district history',
        'https://chengalpattu.nic.in/about-district/',
        '2019-11-29',
      ),
    ],
    fallback: source(
      'District Collector · Chengalpattu contact directory',
      'https://chengalpattu.nic.in/contact-directory/',
    ),
    offices: [
      {
        place: 'Tambaram',
        service: 'Revenue',
        ...source(
          'Tahsildar, Tambaram · taluk (tehsil) office',
          'https://chengalpattu.nic.in/directory/tahsildartambaram/',
        ),
        tip: 'For land record questions, confirm the revenue village, survey area and which office keeps older records.',
      },
      {
        place: 'Tambaram',
        service: 'Municipal',
        ...source(
          'Tambaram City Municipal Corporation · zone contacts',
          'https://www.tnurbantree.tn.gov.in/tambaram/contact-us-2/',
        ),
        tip: 'For ward services, ask the corporation to confirm the ward and zone for the locality. A district change alone cannot establish a ward.',
      },
      {
        place: 'Thiruporur',
        service: 'Rural development',
        ...source(
          'Block Development Office, Thiruporur',
          'https://chengalpattu.nic.in/directory/block-development-officethiruporur/',
        ),
        tip: 'For rural works, confirm the village council (panchayat) and block with this office before following up.',
      },
    ],
  },
  {
    state: 'Maharashtra',
    previous: 'Thane',
    district: 'Palghar',
    history: [
      source(
        'Palghar district administration · formation from Thane, district history only',
        'https://palghar.gov.in/en/about-district/',
        '2014-08-01',
      ),
    ],
    fallback: source(
      'Collector Office Palghar · district telephone directory',
      'https://palghar.gov.in/en/important-telephone-numbers/',
    ),
    offices: [
      {
        place: 'Vasai',
        service: 'Revenue',
        ...source(
          'Vasai Tehsil · Palghar district administration',
          'https://palghar.gov.in/en/vasai-tehsil/',
        ),
        tip: 'For land record enquiries, confirm the village and file year with the tehsil (local revenue office). Ask for the original notification if legal dates matter.',
      },
      {
        place: 'Vasai',
        service: 'District administration',
        ...source(
          'Sub-Divisional Officer, Vasai',
          'https://palghar.gov.in/en/sdo-vasai/',
        ),
        tip: 'Ask the subdivision to identify the record holder when an earlier district name appears on correspondence.',
      },
    ],
  },
];
