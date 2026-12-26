const review = {
  type: 'review',
  checked: '2026-12-26',
  published: null,
  start: null,
  end: null,
};
const delhi = [
  {
    ...review,
    url: 'https://delhishelterboard.in/occupancy-report/index-ag2.php',
    note: 'District register · revised capacity column. Building listed on first floor.',
  },
];
const chd = [
  {
    ...review,
    url: 'https://chdpr.gov.in/press/4020',
    published: '2026-01-04',
    note: 'Winter inspection · temporary night shelters. The city reported blankets, drinking water and toilets across the programme. Site supplies today are unknown.',
  },
];
export default [
  {
    id: 'DUSIB-4',
    owner: 'delhi',
    name: 'Sarai Pipal Thala, first floor, Adarsh Nagar',
    hi: 'आदर्श नगर, सराय पीपल थला, पहली मंज़िल',
    district: 'North Delhi',
    capacity: 80,
    history: delhi,
  },
  {
    id: 'DUSIB-26',
    owner: 'delhi',
    name: 'Community Center Hanuman Mandir, Yamuna Bazar, first floor (women)',
    hi: 'यमुना बाज़ार, हनुमान मंदिर सामुदायिक केंद्र, पहली मंज़िल (महिलाएँ)',
    district: 'Central Delhi',
    capacity: 84,
    history: delhi,
  },
  {
    id: 'CHD-17',
    owner: 'chd',
    name: 'Inter-State Bus Terminus, Sector 17',
    hi: 'सेक्टर 17, अंतरराज्यीय बस अड्डा',
    district: 'Chandigarh',
    capacity: null,
    history: chd,
  },
  {
    id: 'CHD-32',
    owner: 'chd',
    name: 'Government Medical College and Hospital, Sector 32',
    hi: 'सेक्टर 32, सरकारी मेडिकल कॉलेज और अस्पताल',
    district: 'Chandigarh',
    capacity: null,
    history: chd,
  },
];
