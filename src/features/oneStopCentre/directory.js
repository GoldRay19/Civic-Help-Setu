// A district entry describes how to use a public directory. Never copy individual
// staff numbers, centre addresses or case information into the directory.
const haryanaDirectory = {
  title: 'One Stop Centre and district programme officer directory',
  authority: 'Haryana Women and Child Development Department',
  url: 'https://wcdhry.gov.in/whos-who/',
  verified: '2026-12-29',
};

export default [
  {
    state: 'Haryana',
    source: {
      title: 'One Stop Centre services in Haryana',
      authority: 'Haryana Women and Child Development Department',
      url: 'https://wcdhry.gov.in/schemes-for-women/onestop-centre/',
      verified: '2026-12-29',
    },
    guidance: 'Ask the Women and Child Development Department about the nearest centre and its referral partners.',
    districts: [
      { name: 'Ambala', source: haryanaDirectory },
      { name: 'Hisar', source: haryanaDirectory },
    ].map(district => ({
      ...district,
      guidance: 'In the state directory, find your district in the One Stop Centre table. Ask the centre administrator for a referral. If unreachable, look up the District Programme Officer in the same directory.',
    })),
  },
  {
    state: 'Tamil Nadu',
    source: {
      title: 'Women Helpline Scheme',
      authority: 'Tamil Nadu Social Welfare and Women Empowerment Department',
      url: 'https://www.tnsocialwelfare.tn.gov.in/en/state-resource-centre-for-women/women-helpline-scheme-181',
      verified: '2026-12-29',
    },
    guidance: 'Ask the state Women Helpline to connect you with a centre or another appropriate service in your district.',
    districts: [
      {
        name: 'Chengalpattu',
        source: {
          title: 'Social Welfare · Sakhi One Stop Centre',
          authority: 'Chengalpattu District Administration',
          url: 'https://chengalpattu.nic.in/departments/social-welfare/',
          verified: '2026-12-29',
        },
        guidance: 'The district lists more than one centre. Ask the District Social Welfare Office which location can provide your chosen service before travelling.',
      },
      {
        name: 'Tiruvallur',
        source: {
          title: 'Department of Social Welfare · Sakhi access routes',
          authority: 'Tiruvallur District Administration',
          url: 'https://tiruvallur.nic.in/department-of-social-welfare/',
          verified: '2026-12-29',
        },
        guidance: 'The district lists the District Social Welfare Officer and District Legal Services Authority as ways to approach the centre. Ask either office about an alternative referral if needed.',
      },
    ],
  },
  {
    state: 'West Bengal',
    source: {
      title: 'Emergency helpline numbers',
      authority: 'West Bengal Police',
      url: 'https://wbpolice.gov.in/wbp/Common/WBP_Emergency_Dial.aspx',
      verified: '2026-12-29',
    },
    guidance: 'For a non-police referral, check the Mission Shakti directory or ask the district social welfare office which services are available locally.',
    districts: [],
  },
];
