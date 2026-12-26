const base = 'https://mhada.gov.in/sites/default/files/';
function source(title, url, date = null) {
  return {
    title,
    url,
    date,
    publication: null,
    effective: null,
    checked: '2026-12-26T14:17:34Z',
  };
}
const sources = {
  worli: source(
    'MHADA · 39/3223922 (PDF)',
    base +
      'PR-MHADA_to_hand_over_827_Rehab_Flats_in_Worli_BDD_Chawl_Redevelopment_Project_to_Eligible_Residents_from_May_21-dtd-27-05-2026.pdf',
    '2026-05-20',
  ),
  naigaon: source(
    'MHADA · BDD redevelopment at Naigaon',
    'https://www.mhada.gov.in/en/node/2367',
  ),
  board: source(
    'MHADA · Mumbai Board',
    'https://mhada.gov.in/en/contacts/mumbai-board',
  ),
  meeting: source(
    'MHADA · 18th Lokshahi Din (PDF)',
    base +
      'PR-MHADAs_18th_Lokshahi_Din_Rescheduled_to_June_9-dtd-09-06-2026.pdf',
    '2026-06-05',
  ),
};
const authority = 'MHADA · Mumbai Housing and Area Development Board';
const common = {
  authority,
  contact: 'board',
  jurisdiction: 'Mumbai, Maharashtra',
  version: 1,
};
const projects = [
  {
    ...common,
    id: 'worli',
    name: ['Worli BDD', 'वरळी बीडीडी'],
    reference: '39/3223922',
    source: 'worli',
    category: [
      'The announcement concerns eligible Worli residents. Its project overview mentions residential and non-residential occupants. Check individual eligibility with the Board.',
      'ही सूचना वरळीतील पात्र रहिवाशांसाठी आहे. प्रकल्पाच्या माहितीत निवासी व अनिवासी गाळेधारकांचा उल्लेख आहे. वैयक्तिक पात्रता मंडळाकडे तपासा.',
    ],
    gap: [
      'Detailed collection timetable referenced at the site office. A dated copy is unavailable here.',
      'वितरणाचे सविस्तर वेळापत्रक प्रकल्प कार्यालयात तपासा. दिनांकित प्रत येथे उपलब्ध नाही.',
    ],
    phases: [
      {
        id: 'de',
        label: ['Wings D and E', 'डी व ई विभाग'],
        events: [
          {
            stage: 'possession',
            date: '2025-08-14',
            summary: [
              'MHADA reports an earlier handover of 556 flats. This confirms no individual case.',
              'म्हाडाने ५५६ सदनिकांच्या ताबा वितरणाची नोंद केली आहे. वैयक्तिक ताबा यावरून ठरत नाही.',
            ],
          },
        ],
      },
      {
        id: 'fgh',
        label: ['Wings F, G and H', 'एफ, जी व एच विभाग'],
        events: [
          {
            stage: 'allotment',
            date: '2026-05-21',
            summary: [
              'The Board announced letter distribution for 827 eligible residents, starting with F, then G and H.',
              'मंडळाने ८२७ पात्र रहिवाशांसाठी एफ, जी व एच या क्रमाने पत्रवाटप जाहीर केले.',
            ],
          },
          {
            stage: 'possession',
            date: null,
            summary: [
              'The notice describes collecting the letter before taking possession. Completion is unconfirmed.',
              'ताब्यापूर्वी पत्र घेण्याची सूचना आहे. प्रत्यक्ष ताबा पूर्ण झाल्याची पुष्टी नाही.',
            ],
          },
        ],
      },
    ],
  },
  {
    ...common,
    id: 'naigaon',
    name: ['Naigaon BDD', 'नायगाव बीडीडी'],
    reference: 'BDD · 13A / 15A',
    source: 'naigaon',
    category: [
      'The project register describes a draw for eligible residents of 13A and 15A. The listing does not decide a household claim.',
      'प्रकल्प नोंदीत १३ए आणि १५ए मधील पात्र रहिवाशांच्या सोडतीचा उल्लेख आहे. यावरून वैयक्तिक पात्रता ठरत नाही.',
    ],
    gap: [
      'A correction is listed. Its relationship to this draw is unconfirmed. Resident annexures are excluded for privacy.',
      'शुद्धिपत्रक नोंदले आहे. या सोडतीशी त्याचा संबंध स्पष्ट नाही. गोपनीयतेसाठी रहिवासी याद्या वगळल्या आहेत.',
    ],
    phases: [
      {
        id: 'draw',
        label: ['13A / 15A', '१३ए / १५ए'],
        events: [
          {
            stage: 'allotment',
            date: '2026-04-27',
            summary: [
              'Lottery entry only. No possession date confirmed.',
              'फक्त सोडतीची नोंद. ताब्याची तारीख निश्चित नाही.',
            ],
          },
        ],
      },
    ],
  },
];
export default { sources, projects };
