// Scope is conditional on the asset being maintained by the named authority.
export const areas = {
  mumbai: {
    label: 'Mumbai · municipal street lighting', level: 'Local body',
    authority: 'Brihanmumbai Municipal Corporation',
    scope: 'BMC-maintained street light poles within Mumbai',
    sources: [{
      title: 'BMC Sankalan FAQ, street light questions 1–4',
      url: 'https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=160',
      version: 'FAQ printed page 159, edition undated', checked: '2026-12-29',
      note: 'The FAQ gives 24 hours after a complaint for street light pole repairs. Confirm the pole and current target with the ward electrical office.',
      hours: 24,
    }, {
      title: 'Central Complaint Registration System',
      url: 'https://dm.mcgm.gov.in/central-complaint-registration-system',
      version: 'Complaint system FAQ, undated', checked: '2026-12-29',
      note: 'Register a civic complaint through the municipal system or 1916. Ask the ward electrical office about follow-up.',
    }],
  },
  chennai: {
    label: 'Chennai · municipal street lighting', level: 'Local body',
    authority: 'Greater Chennai Corporation',
    scope: 'Streetlights maintained by GCC within corporation limits',
    sources: [{
      title: 'GCC streetlight inspection press release',
      url: 'https://chennaicorporation.gov.in/news/news_20261214_2.pdf#page=2',
      version: 'Press release 800, 14 December 2026', checked: '2026-12-29',
      note: 'The release describes zone inspections and a specific 48-hour rectification instruction. It does not establish a standing complaint SLA. Report through 1913 or Namma Chennai.',
    }, {
      title: 'GCC public grievance system',
      url: 'https://erp.chennaicorporation.gov.in/pgr/',
      version: 'Portal guidance, undated', checked: '2026-12-29',
      note: 'Use the complaint number to check status with GCC.',
    }],
  },
  panchayat: {
    label: 'Kuzhuppilly · Kerala panchayat', level: 'District / local',
    authority: 'Kuzhuppilly Grama Panchayat',
    scope: 'Panchayat services in Kuzhuppilly, Kerala',
    sources: [{
      title: 'Panchayat grievance redressal mechanisms',
      url: 'https://kuzhuppillypanchayat.lsgkerala.gov.in/en/node/55',
      version: 'Grievance page, undated', checked: '2026-12-29',
      note: 'The panchayat directs streetlight complaints to K-SMART or the panchayat and ward members. Ask the office which maintenance arrangement applies. No repair target verified here.',
    }],
  },
  delhi: {
    label: 'Delhi · licensee-maintained streetlights', level: 'State / regulated utility',
    authority: 'Delhi electricity distribution licensee for the asset',
    scope: 'Only streetlights maintained by a Delhi licensee',
    sources: [{
      title: 'Delhi Power Department Citizen Charter',
      url: 'https://power.delhi.gov.in/power/citizen-charter',
      version: 'Citizen Charter, service 12, edition unspecified', checked: '2026-12-29',
      note: 'The charter lists 72 hours for licensee-maintained streetlights. Confirm the licensee and current rules. The department describes the consumer grievance forum and Ombudsman route.',
      hours: 72,
    }],
  },
  national: {
    label: 'India · national programme or unclear owner', level: 'Central guidance',
    authority: 'Local asset owner to be confirmed',
    scope: 'Programme context only',
    sources: [{
      title: 'Ministry of Power street lighting programme reply',
      url: 'https://www.powermin.gov.in/static/uploads/2025/08/fe2f59534e1fb05c31fc23e8afd67836.pdf#page=15',
      version: 'Lok Sabha question 5537, 6 April 2023', checked: '2026-12-29',
      note: 'The programme uses agreements with local bodies. Ask the local body who maintains the asset. No national repair target is assumed.',
    }],
  },
};
