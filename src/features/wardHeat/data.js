const source = {
  checked: '2026-12-26',
  published: null,
  start: null,
  end: null,
  state: 'published',
};
export default [
  {
    id: 'ddma',
    region: 'delhi',
    ward: 'NCT-wide',
    kind: 'Plan',
    history: [
      {
        ...source,
        title: 'Delhi heat wave action plan · 2023 document, p. 51',
        url: 'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/nidm-heat_wave_action_plan_05.07.2023_1.pdf#page=51',
        summary: [
          'During heat alerts, the plan calls for cooling spaces and extra drinking water. It does not identify an open centre here.',
          'गर्मी की चेतावनी पर योजना में ठंडी जगहों और अतिरिक्त पेयजल का प्रावधान है। इससे किसी केंद्र के खुले होने की पुष्टि नहीं होती।',
        ],
      },
      {
        ...source,
        state: 'conflict',
        survey:
          'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/hap_delhi_21.4.25_3.pdf#page=75',
        phase:
          'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/hap_delhi_21.4.25_3.pdf#page=53',
        title: 'Delhi heat plan · 2025, p. 47',
        url: 'https://ddma.delhi.gov.in/sites/default/files/ddma/generic_multiple_files/hap_delhi_21.4.25_1.pdf#page=47',
        summary: [
          'Before the heat season, agencies should identify shelters for alerts, plan shaded bus stops with cool roofs and arrange drinking water at identified sites and workplaces.',
          'गर्मी से पहले एजेंसियों को चेतावनी के लिए आश्रय चुनने, ठंडी छत वाले बस स्टॉप की योजना बनाने और चुने हुए स्थानों व कार्यस्थलों पर पानी की व्यवस्था करने को कहा गया है।',
        ],
      },
    ],
  },
  {
    id: 'jal',
    region: 'od',
    ward: 'Every municipal ward',
    kind: 'Plan',
    history: [
      {
        ...source,
        title: 'Heat Wave Management Action Plan 2023 · p. 20',
        url: 'https://dhenkanal.odisha.gov.in/sites/default/files/2023-06/2023041943.pdf#page=20',
        summary: [
          'The plan calls for a drinking water kiosk (Jal Chhatra) at a strategic point in each ward and regular ward meetings on heat. Individual kiosk locations and operation are unconfirmed.',
          'योजना में हर वार्ड में उपयुक्त स्थान पर जल छत्र और गर्मी पर नियमित वार्ड बैठकें प्रस्तावित हैं। जल छत्र का स्थान और चालू होना अपुष्ट है।',
        ],
      },
    ],
  },
  {
    id: 'tawi',
    region: 'jammu',
    ward: 'Ward unspecified',
    kind: 'Cooling station',
    history: [
      {
        ...source,
        title: 'Tawi Riverfront · Net Zero Cooling Station',
        url: 'https://jmc.jk.gov.in/newsdetail.aspx?id=716',
        designated: true,
        hours: null,
        access: null,
        water: null,
        summary: [
          'Jammu Municipal Corporation announced a solar-powered cooling room for visitors at the Tawi Riverfront. Check with the corporation before travelling.',
          'जम्मू नगर निगम ने तवी रिवरफ्रंट पर आगंतुकों के लिए सौर ऊर्जा से चलने वाले शीतल कक्ष की सूचना दी। जाने से पहले नगर निगम से पुष्टि करें।',
        ],
      },
    ],
  },
];
