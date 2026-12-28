function source(title, url, summary) {
  return { title, url, summary, checked: '2026-12-28', status: 'verified' };
}
export const national = [
  source(
    'Ministry of Women and Child Development · Saksham Anganwadi and Poshan 2.0',
    'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2292323&lang=1&reg=3',
    'Supplementary nutrition covers children aged six months to six years, pregnant women and breastfeeding mothers. Support includes take-home rations, morning snacks and cooked meals. Confirm which form applies locally.',
  ),
  source(
    'Government of India · early learning',
    'https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=158179&lang=2&reg=48',
    'Preschool learning covers ages three to six. Ask about play, songs and storytelling sessions and the weekly activity plan.',
  ),
  source(
    'National Health Mission · Village Health and Nutrition Day',
    'https://nhm.gov.in/index1.php/rtis/index1.php?lang=1&level=1&lid=228&sublinkid=152',
    'Village guidance calls for a monthly health and nutrition day at the Anganwadi centre, preferably on a Wednesday. The local date may differ.',
  ),
];
export const districts = [
  {
    id: 'lucknow',
    area: 'Uttar Pradesh',
    name: 'Lucknow',
    local: [
      source(
        'UP Child Development and Nutrition Department',
        'https://balvikasup.gov.in/',
        'Check state notices and confirm the project office for your block. No current Lucknow centre timetable is verified here.',
      ),
      source(
        'Lucknow district · District Magistrate',
        'https://lucknow.nic.in/dm-contact/',
        'If the responsible local office is unclear, ask the district administration for a referral.',
      ),
    ],
    channels: [
      source(
        'Uttar Pradesh · Jansunwai',
        'https://www.jansunwai.up.nic.in/?language=en_US',
        'Use Register Grievance for an unresolved service gap and Track Grievance for follow-up.',
      ),
    ],
  },
  {
    id: 'khordha',
    area: 'Odisha',
    name: 'Khordha',
    local: [
      source(
        'Odisha Women and Child Development · historical weekly menu',
        'https://wcd.odisha.gov.in/sites/default/files/2021-06/doc20180807_184559%20%281%29.pdf#page=47',
        'The archived Odisha schedule lists weekly morning snacks and cooked meals for preschool children aged three to six. Verify the latest menu at the centre.',
      ),
      source(
        'Khordha district · directory',
        'https://khordha.odisha.gov.in/en/directory/contact-directory',
        'Look for DSWO (District Social Welfare Officer) for district-level follow-up.',
      ),
    ],
    channels: [
      source(
        'Odisha · Jana Sunani',
        'https://janasunani.odisha.gov.in/grievance-details',
        'Use the state portal for grievance registration.',
      ),
      source(
        'Odisha · complaint status',
        'https://janasunani.odisha.gov.in/complaint-status',
        'Use the official status page for follow-up.',
      ),
    ],
  },
];
