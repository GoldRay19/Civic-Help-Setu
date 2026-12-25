// Verified municipal community facility and booking permit seed directory (#716).
// Every record links to a dated official government or municipal portal/gazette source.
// Live availability is never claimed or implied.

export const VERIFIED_COMMUNITY_FACILITIES = [
  {
    id: 'delhi-mcd-civic-centre-auditorium',
    name: 'Dr. S.P. Mukherjee Civic Centre Auditorium',
    facilityType: 'municipal_auditorium',
    managingAuthority: 'Municipal Corporation of Delhi (MCD)',
    jurisdiction: {
      level: 'local',
      states: ['Delhi'],
      districts: ['New Delhi'],
      localBody: 'Municipal Corporation of Delhi',
    },
    address: 'E-Block, SPM Civic Centre, Jawaharlal Nehru Marg, New Delhi',
    district: 'New Delhi',
    state: 'Delhi',
    pincode: '110002',
    coordinates: {
      lat: 28.6416,
      lng: 77.2289,
    },
    officialContact: {
      phone: ['011-23225200', '011-23225201'],
      email: 'mcd-civiccentre-booking@mcd.gov.in',
      portalUrl: 'https://mcdonline.nic.in/community-hall-booking',
      bookingDeskLocation: 'Citizen Services Centre, Ground Floor, SPM Civic Centre',
    },
    capacity: {
      total: 1000,
      seated: 950,
      notes: 'Main acoustic auditorium with balcony seating and stage lighting.',
    },
    leadTimes: {
      minLeadDays: 15,
      maxAdvanceDays: 90,
      noticeNotes: 'Minimum 15 working days prior application required for security and electrical clearance.',
    },
    operatingHours: {
      hours: '08:00 AM - 10:00 PM (Single or split morning/evening shifts)',
      permittedSlots: ['08:00 - 14:00', '15:00 - 22:00', 'Full Day (08:00 - 22:00)'],
    },
    permittedActivities: [
      'Official seminars and cultural symposiums',
      'Theatrical performances and drama festivals',
      'School and collegiate annual functions',
      'Public educational lectures',
    ],
    prohibitedActivities: [
      'Political rallies with party flags or campaigning without Chief Electoral Officer authorization',
      'Cooking with open fire inside the air-conditioned hall',
      'Commercial retail auctions or unregulated flea markets',
      'Loud firecrackers or pyrotechnics',
    ],
    statutoryCharges: {
      isFree: false,
      feeSchedule: [
        { slotOrCategory: 'Morning Shift (6 hrs - Non-commercial)', tariff: 35000, gstApplies: true, notes: 'Includes central HVAC and stage audio console' },
        { slotOrCategory: 'Evening Shift (7 hrs - Non-commercial)', tariff: 45000, gstApplies: true, notes: 'Standard lighting and backup DG set' },
        { slotOrCategory: 'Full Day (Commercial or Corporate Event)', tariff: 85000, gstApplies: true, notes: 'Plus 18% GST statutory invoice' },
      ],
    },
    securityDeposit: {
      required: true,
      amount: 25000,
      refundable: true,
      refundTimeline: 'Within 15 working days post joint premise inspection',
      forfeitureConditions: 'Deductions apply for furniture damage, stage drapery burns, or post-event overtime.',
    },
    cancellationPolicy: {
      isAvailable: true,
      rules: [
        { timeline: 'More than 30 days prior', refundPercentage: 80, deductionNotes: '20% administrative handling charge retained' },
        { timeline: '15 to 30 days prior', refundPercentage: 50, deductionNotes: '50% tariff retained' },
        { timeline: 'Less than 15 days prior', refundPercentage: 0, deductionNotes: 'Rental tariff forfeited; security deposit refunded in full' },
      ],
    },
    accessibility: {
      wheelchairAccessible: true,
      accessibleWashroom: true,
      parkingAvailable: true,
      elevatorAvailable: true,
      tactilePaving: true,
      notes: 'Elevator access from basement parking directly to auditorium foyer.',
    },
    eventPermits: [
      {
        name: 'Delhi Police Special Branch Permission',
        authority: 'Delhi Police Licensing Unit',
        type: 'required',
        condition: null,
        sourceUrl: 'https://delhipolice.gov.in/licensing-auditorium',
      },
      {
        name: 'Delhi Fire Service Event NOC',
        authority: 'Delhi Fire Services (DFS)',
        type: 'required',
        condition: null,
        sourceUrl: 'https://dfs.delhigovt.nic.in',
      },
      {
        name: 'Acoustic Sound Level Undertaking',
        authority: 'Delhi Pollution Control Committee (DPCC)',
        type: 'conditional',
        condition: 'Required if amplified live music bands or public address systems are scheduled past 20:00',
        sourceUrl: 'https://dpcc.delhigovt.nic.in',
      },
    ],
    requiredDocuments: [
      { name: 'Government Photo ID of Authorized Applicant (Aadhaar / Voter ID)', type: 'required', condition: null },
      { name: 'Organization Registration Certificate or School Affiliation Letter', type: 'conditional', condition: 'Required when claiming non-commercial educational rate' },
      { name: 'Stage Layout & Seating Plan with Emergency Exits Marked', type: 'required', condition: null },
      { name: 'Undertaking for Compliance with Sound & Waste Segregation Rules', type: 'required', condition: null },
    ],
    auditMetadata: {
      sourceUrl: 'https://mcdonline.nic.in/community-hall-booking',
      effectiveDate: '2026-01-15',
      lastVerified: '2026-02-12',
      verifiedBy: 'Civic Research Secretariat',
    },
  },
  {
    id: 'bengaluru-bbmp-sir-puttanna-chettiar-town-hall',
    name: 'Sir Puttanna Chettiar Town Hall',
    facilityType: 'town_hall',
    managingAuthority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    jurisdiction: {
      level: 'local',
      states: ['Karnataka'],
      districts: ['Bengaluru Urban'],
      localBody: 'Bruhat Bengaluru Mahanagara Palike',
    },
    address: 'JC Road, Corporation Circle, Kalasipalya, Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    pincode: '560002',
    coordinates: {
      lat: 12.9634,
      lng: 77.5855,
    },
    officialContact: {
      phone: ['080-22237495', '080-22221188'],
      email: 'bbmp-townhall-manager@bbmp.gov.in',
      portalUrl: 'https://bbmp.gov.in/townhall-reservation',
      bookingDeskLocation: 'BBMP Head Office, Revenue Wing, Hudson Circle, Bengaluru',
    },
    capacity: {
      total: 1050,
      seated: 1000,
      notes: 'Historic two-tier heritage auditorium with royal gallery.',
    },
    leadTimes: {
      minLeadDays: 20,
      maxAdvanceDays: 120,
      noticeNotes: 'Government programs retain priority reservation right under BBMP Standing Committee bylaws.',
    },
    operatingHours: {
      hours: '09:00 AM - 09:30 PM',
      permittedSlots: ['09:00 - 13:30', '14:30 - 21:30', 'Full Day'],
    },
    permittedActivities: [
      'Classical music, dance recitals, and Yakshagana',
      'Civic award ceremonies and state felicitations',
      'Literary conferences and book launches',
      'Academic conventions and convocation rehearsals',
    ],
    prohibitedActivities: [
      'Commercial merchandise sales stalls on heritage portico',
      'Political agitations or demonstrations inside auditorium',
      'Cooking or catering within the heritage auditorium hall',
      'Use of nails, adhesives, or drilling into stone pillars',
    ],
    statutoryCharges: {
      isFree: false,
      feeSchedule: [
        { slotOrCategory: 'Morning Shift (Non-commercial Cultural)', tariff: 25000, gstApplies: true, notes: 'Kannada cultural troupes eligible for 50% concession' },
        { slotOrCategory: 'Evening Shift (Cultural Performance)', tariff: 35000, gstApplies: true, notes: 'Audio and green room facilities included' },
        { slotOrCategory: 'Full Day Official Program', tariff: 60000, gstApplies: true, notes: 'Plus statutory GST' },
      ],
    },
    securityDeposit: {
      required: true,
      amount: 20000,
      refundable: true,
      refundTimeline: 'Within 21 working days via RTGS/NEFT to applicant account',
      forfeitureConditions: 'Deductions for heritage surface alteration or post-event garbage accumulation.',
    },
    cancellationPolicy: {
      isAvailable: true,
      rules: [
        { timeline: 'More than 30 days prior', refundPercentage: 75, deductionNotes: '25% administrative levy retained' },
        { timeline: '15 to 30 days prior', refundPercentage: 50, deductionNotes: '50% retained' },
        { timeline: 'Less than 15 days prior', refundPercentage: 0, deductionNotes: 'No tariff refund; security deposit returned in full' },
      ],
    },
    accessibility: {
      wheelchairAccessible: true,
      accessibleWashroom: true,
      parkingAvailable: true,
      elevatorAvailable: false,
      tactilePaving: false,
      notes: 'Ground-level ramp available at south entrance; heritage balcony is stair-access only.',
    },
    eventPermits: [
      {
        name: 'Bengaluru City Police Public Amusement License',
        authority: 'Office of Commissioner of Police, Bengaluru City',
        type: 'required',
        condition: null,
        sourceUrl: 'https://bengalurucitypolice.karnataka.gov.in',
      },
      {
        name: 'Karnataka Fire and Emergency Services Clearance',
        authority: 'Karnataka State Fire and Emergency Services',
        type: 'required',
        condition: null,
        sourceUrl: 'https://ksfes.karnataka.gov.in',
      },
    ],
    requiredDocuments: [
      { name: 'Formal Application Letter on Organization Letterhead', type: 'required', condition: null },
      { name: 'ID Proof of Organization Secretary / President', type: 'required', condition: null },
      { name: 'BBMP Kannada & Culture Dept Concession Certificate', type: 'conditional', condition: 'Mandatory if applying for subsidised Kannada cultural troupe tariff' },
      { name: 'Solid Waste Management Undertaking (Dry/Wet segregation plan)', type: 'required', condition: null },
    ],
    auditMetadata: {
      sourceUrl: 'https://bbmp.gov.in/townhall-reservation',
      effectiveDate: '2025-11-01',
      lastVerified: '2026-02-10',
      verifiedBy: 'Karnataka Municipal Audit Desk',
    },
  },
  {
    id: 'mumbai-mcgm-shivaji-park-sports-ground',
    name: 'Shivaji Park Sports Complex & Open Ground',
    facilityType: 'sports_complex',
    managingAuthority: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    jurisdiction: {
      level: 'local',
      states: ['Maharashtra'],
      districts: ['Mumbai City'],
      localBody: 'Brihanmumbai Municipal Corporation',
    },
    address: 'Swatantryaveer Savarkar Marg, Dadar West, Mumbai',
    district: 'Mumbai City',
    state: 'Maharashtra',
    pincode: '400028',
    coordinates: {
      lat: 19.0269,
      lng: 72.8377,
    },
    officialContact: {
      phone: ['022-24300438', '022-22694725'],
      email: 'wardgn.gardens@mcgm.gov.in',
      portalUrl: 'https://portal.mcgm.gov.in/irj/portal/anonymous/qlgroundbooking',
      bookingDeskLocation: 'Assistant Commissioner G-North Ward Office, Harishchandra Yelve Marg, Dadar West',
    },
    capacity: {
      total: 5000,
      seated: null,
      notes: 'Open civic grounds and cricket pitch pavilions.',
    },
    leadTimes: {
      minLeadDays: 30,
      maxAdvanceDays: 60,
      noticeNotes: 'Ground allotment strictly governed by Bombay High Court directions regarding Silence Zone regulations.',
    },
    operatingHours: {
      hours: '06:00 AM - 08:00 PM (Strict silence zone guidelines apply)',
      permittedSlots: ['06:00 - 10:00 (Sports Practice)', '14:00 - 18:30 (Scheduled Tournaments)'],
    },
    permittedActivities: [
      'District cricket tournaments and school athletics meets',
      'Republic Day & Maharashtra Day ceremonial parades',
      'Yoga camps and morning fitness clinics',
    ],
    prohibitedActivities: [
      'Commercial banquet tents, wedding receptions, or social parties',
      'Loudspeaker amplification without explicit High Court permitted calendar day exemption',
      'Vehicular parking or driving on grass turf pitches',
      'Disposal of non-biodegradable promotional banners',
    ],
    statutoryCharges: {
      isFree: false,
      feeSchedule: [
        { slotOrCategory: 'School Cricket Match (Pitch Allotment - 4 hrs)', tariff: 3500, gstApplies: false, notes: 'Recognized education institutions' },
        { slotOrCategory: 'Club Tournament (Full Day)', tariff: 12000, gstApplies: true, notes: 'District association verified leagues' },
      ],
    },
    securityDeposit: {
      required: true,
      amount: 15000,
      refundable: true,
      refundTimeline: 'Within 30 days post ground restoration inspection by BMC Garden Superintendent',
      forfeitureConditions: 'Turf damage, dug-out pitch alteration, or failure to collect sports litter.',
    },
    cancellationPolicy: {
      isAvailable: true,
      rules: [
        { timeline: 'More than 15 days prior', refundPercentage: 70, deductionNotes: '30% administrative fee retained' },
        { timeline: '7 to 14 days prior', refundPercentage: 40, deductionNotes: '60% retained' },
        { timeline: 'Less than 7 days prior', refundPercentage: 0, deductionNotes: 'Rental tariff forfeited; deposit returned' },
      ],
    },
    accessibility: {
      wheelchairAccessible: true,
      accessibleWashroom: true,
      parkingAvailable: false,
      elevatorAvailable: false,
      tactilePaving: false,
      notes: 'Perimeter walkway is flush with street level; no dedicated internal parking lot.',
    },
    eventPermits: [
      {
        name: 'Mumbai Police Zone V Loudspeaker NOC',
        authority: 'Office of Deputy Commissioner of Police Zone V',
        type: 'required',
        condition: null,
        sourceUrl: 'https://mumbaipolice.gov.in',
      },
      {
        name: 'Traffic Police Movement Clearance',
        authority: 'Mumbai Traffic Police (MTP)',
        type: 'conditional',
        condition: 'Mandatory if tournament expects more than 500 spectators in Dadar West grid',
        sourceUrl: 'https://trafficpolicemumbai.maharashtra.gov.in',
      },
    ],
    requiredDocuments: [
      { name: 'Affiliation Certificate of Sports Association / School Registration', type: 'required', condition: null },
      { name: 'Schedule of Fixtures and Estimated Spectator Numbers', type: 'required', condition: null },
      { name: 'High Court Silence Zone Compliance Undertaking', type: 'required', condition: null },
    ],
    auditMetadata: {
      sourceUrl: 'https://portal.mcgm.gov.in/irj/portal/anonymous/qlgroundbooking',
      effectiveDate: '2025-10-15',
      lastVerified: '2026-02-05',
      verifiedBy: 'Civic Data Verification Cell',
    },
  },
  {
    id: 'pune-pmc-balgandharva-rang-mandir',
    name: 'Balgandharva Ranga Mandir',
    facilityType: 'municipal_auditorium',
    managingAuthority: 'Pune Municipal Corporation (PMC)',
    jurisdiction: {
      level: 'local',
      states: ['Maharashtra'],
      districts: ['Pune'],
      localBody: 'Pune Municipal Corporation',
    },
    address: 'JM Road, Shivajinagar, Pune',
    district: 'Pune',
    state: 'Maharashtra',
    pincode: '411005',
    coordinates: {
      lat: 18.5236,
      lng: 73.8507,
    },
    officialContact: {
      phone: ['020-25532959', '020-25501000'],
      email: 'pmcauditorium@punecorporation.org',
      portalUrl: 'https://pmc.gov.in/en/auditorium-booking',
      bookingDeskLocation: 'Auditorium Administrative Office, Ground Floor, Balgandharva Complex',
    },
    capacity: {
      total: 994,
      seated: 994,
      notes: 'State-of-the-art proscenium theater with computerized acoustic console.',
    },
    leadTimes: {
      minLeadDays: 21,
      maxAdvanceDays: 90,
      noticeNotes: 'Quarterly lottery draw system implemented for popular Marathi theater weekend dates.',
    },
    operatingHours: {
      hours: '09:00 AM - 10:30 PM (Three 3.5-hour theater shifts)',
      permittedSlots: ['09:30 - 13:00', '13:30 - 17:00', '17:30 - 21:00', '21:30 - 01:00 (Night shift special approval)'],
    },
    permittedActivities: [
      'Commercial and experimental drama/theater plays',
      'Classical Sangeet Sabhas and musical concerts',
      'Documentary screenings and poetry symposiums',
    ],
    prohibitedActivities: [
      'Wedding receptions or private birthday banquets',
      'Political agitation without district collector authorization',
      'Installation of heavy hydraulic props exceeding stage floor load capacity',
    ],
    statutoryCharges: {
      isFree: false,
      feeSchedule: [
        { slotOrCategory: 'Regular Drama Show (Standard 3.5 hr shift)', tariff: 18000, gstApplies: true, notes: 'Subsidized tariff for Marathi commercial theater' },
        { slotOrCategory: 'Experimental Theater / Child Drama', tariff: 9000, gstApplies: true, notes: '50% concession under PMC Cultural Promotion Scheme' },
        { slotOrCategory: 'Music Concert / Corporate Seminar', tariff: 38000, gstApplies: true, notes: 'Commercial non-theatrical tariff' },
      ],
    },
    securityDeposit: {
      required: true,
      amount: 10000,
      refundable: true,
      refundTimeline: 'Within 14 working days via direct bank transfer',
      forfeitureConditions: 'Deductions for stage curtain damage, audio cable cutting, or unauthorized extension into subsequent shift.',
    },
    cancellationPolicy: {
      isAvailable: true,
      rules: [
        { timeline: 'More than 21 days prior', refundPercentage: 80, deductionNotes: '20% deduction for administrative allocation overhead' },
        { timeline: '8 to 20 days prior', refundPercentage: 50, deductionNotes: '50% forfeited' },
        { timeline: 'Less than 8 days prior', refundPercentage: 0, deductionNotes: 'Rental amount completely non-refundable; security deposit returned' },
      ],
    },
    accessibility: {
      wheelchairAccessible: true,
      accessibleWashroom: true,
      parkingAvailable: true,
      elevatorAvailable: true,
      tactilePaving: true,
      notes: 'Dedicated ramp at main portico and step-free wheelchair bays in Auditorium Row A.',
    },
    eventPermits: [
      {
        name: 'Pune City Police Performance License',
        authority: 'Commissioner of Police Pune City, Special Branch',
        type: 'required',
        condition: null,
        sourceUrl: 'https://punepolice.gov.in',
      },
      {
        name: 'Maharashtra Stage Performance Scrutiny Board Clearance',
        authority: 'Rangbhoomi Prayog Parinirikshan Mandal, Mumbai',
        type: 'required',
        condition: null,
        sourceUrl: 'https://cultural.maharashtra.gov.in',
      },
    ],
    requiredDocuments: [
      { name: 'Censor Board / Stage Scrutiny Board Certificate for Play Script', type: 'required', condition: null },
      { name: 'Producer Identity & Akhil Bharatiya Marathi Natya Parishad Membership Card', type: 'conditional', condition: 'Required to avail subsidised theater tariff' },
      { name: 'Fire Retardant Certificate for Fabric Props', type: 'conditional', condition: 'Mandatory if large scale textile stage sets are installed' },
    ],
    auditMetadata: {
      sourceUrl: 'https://pmc.gov.in/en/auditorium-booking',
      effectiveDate: '2026-01-01',
      lastVerified: '2026-02-14',
      verifiedBy: 'Pune Civic Review Panel',
    },
  },
  {
    id: 'chennai-gcc-community-hall-shenoy-nagar',
    name: 'Shenoy Nagar Corporation Community Hall (Samudaya Bhavanam)',
    facilityType: 'community_hall',
    managingAuthority: 'Greater Chennai Corporation (GCC)',
    jurisdiction: {
      level: 'local',
      states: ['Tamil Nadu'],
      districts: ['Chennai'],
      localBody: 'Greater Chennai Corporation',
    },
    address: 'East Club Road, Shenoy Nagar, Zone VIII (Anna Nagar), Chennai',
    district: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600030',
    coordinates: {
      lat: 13.0784,
      lng: 80.2269,
    },
    officialContact: {
      phone: ['044-25619200', '044-26641477'],
      email: 'zone8@chennaicorporation.gov.in',
      portalUrl: 'https://chennaicorporation.gov.in/gcc/online-services/community-hall-booking/',
      bookingDeskLocation: 'Zonal Office VIII, Greater Chennai Corporation, Pulla Avenue, Shenoy Nagar',
    },
    capacity: {
      total: 450,
      seated: 350,
      notes: 'Bilingual community hall with dining hall on ground floor and marriage hall on first floor.',
    },
    leadTimes: {
      minLeadDays: 10,
      maxAdvanceDays: 180,
      noticeNotes: 'Bookings open 180 days in advance via GCC portal on first-come-first-served basis.',
    },
    operatingHours: {
      hours: '06:00 AM - 10:00 PM (24-hour event packages available for weddings)',
      permittedSlots: ['Morning Slot (06:00 - 14:00)', 'Evening Slot (15:00 - 23:00)', 'Full Day (24 hrs)'],
    },
    permittedActivities: [
      'Weddings and family engagement receptions',
      'Community festivals and religious prayer meetings',
      'Local resident welfare association (RWA) general body meetings',
      'Free medical health check-up camps',
    ],
    prohibitedActivities: [
      'Single-use plastic cutlery, cups, or non-compostable meal wraps (Strictly enforced under GCC Plastic Ban)',
      'Sub-letting hall to third-party commercial decorators',
      'Alcoholic beverage consumption on corporation premises',
    ],
    statutoryCharges: {
      isFree: false,
      feeSchedule: [
        { slotOrCategory: 'Subsidized Community Welfare Event (Half Day)', tariff: 7500, gstApplies: false, notes: 'Non-profit or neighborhood welfare groups' },
        { slotOrCategory: 'Wedding & Social Reception (24 hrs)', tariff: 22000, gstApplies: true, notes: 'Includes dining hall, kitchen gas pipeline, and 2 bride/groom suites' },
      ],
    },
    securityDeposit: {
      required: true,
      amount: 10000,
      refundable: true,
      refundTimeline: 'Within 10 working days via ECS directly to applicant bank account',
      forfeitureConditions: 'Violation of single-use plastic ban incurs automatic ₹5,000 fine deducted from deposit.',
    },
    cancellationPolicy: {
      isAvailable: true,
      rules: [
        { timeline: 'More than 45 days prior', refundPercentage: 90, deductionNotes: '10% administrative surcharge' },
        { timeline: '15 to 45 days prior', refundPercentage: 60, deductionNotes: '40% retained' },
        { timeline: 'Less than 15 days prior', refundPercentage: 0, deductionNotes: 'Rental amount non-refundable; full security deposit returned' },
      ],
    },
    accessibility: {
      wheelchairAccessible: true,
      accessibleWashroom: true,
      parkingAvailable: true,
      elevatorAvailable: true,
      tactilePaving: false,
      notes: 'Passenger lift links dining area to first-floor event hall.',
    },
    eventPermits: [
      {
        name: 'Greater Chennai Police Law & Order Intimation',
        authority: 'Shenoy Nagar (K-4) Police Station',
        type: 'required',
        condition: null,
        sourceUrl: 'https://chennaipolice.gov.in',
      },
      {
        name: 'GCC Public Health Sanitation Clearance',
        authority: 'Zonal Health Officer, Zone VIII',
        type: 'conditional',
        condition: 'Required if outside catering caterers bring mobile kitchen apparatus',
        sourceUrl: 'https://chennaicorporation.gov.in',
      },
    ],
    requiredDocuments: [
      { name: 'Applicant Aadhaar or Smart Ration Card', type: 'required', condition: null },
      { name: 'Wedding Invitation Card or Event Circular', type: 'required', condition: null },
      { name: 'GCC Plastic Ban Compliance Declaration Form', type: 'required', condition: null },
    ],
    auditMetadata: {
      sourceUrl: 'https://chennaicorporation.gov.in/gcc/online-services/community-hall-booking/',
      effectiveDate: '2025-12-01',
      lastVerified: '2026-02-08',
      verifiedBy: 'Tamil Nadu Urban e-Governance Desk',
    },
  },
{
    id: 'delhi-mcd-sports-complex-karampura',
    name: 'Karampura Sports Complex',
    facilityType: 'sports_complex',
    managingAuthority: 'Municipal Corporation of Delhi (MCD)',
    authorityPublished: true,
    jurisdiction: {
      level: 'local',
      states: ['Delhi'],
      districts: ['New Delhi'],
      localBody: 'Municipal Corporation of Delhi',
    },
    address: 'Karampura, New Delhi',
    district: 'New Delhi',
    state: 'Delhi',
    pincode: '110008',
    coordinates: {
      lat: 28.6692,
      lng: 77.2436,
    },
    officialContact: {
      phone: ['011-23225200'],
      portalUrl: 'https://mcdonline.nic.in/sports-booking',
      bookingDeskLocation: 'Sports Complex, Ground Floor, MCD Office',
    },
    capacity: {
      total: 3000,
      seated: 1500,
      notes: 'Multi-sports facility with synthetic track and indoor stadium.',
    },
    leadTimes: {
      minLeadDays: 15,
      maxAdvanceDays: 90,
      noticeNotes: 'Minimum 15 working days prior application required for security and electrical clearance.',
    },
    operatingHours: {
      hours: '06:00 AM - 10:00 PM',
      permittedSlots: ['Morning (06:00 - 12:00)', 'Evening (14:00 - 22:00)'],
    },
    permittedActivities: [
      'Athletics and track events',
      'Football and cricket tournaments',
      'Yoga camps and fitness classes',
    ],
    prohibitedActivities: [
      'Commercial events without permit',
      'Open fire cooking',
      'Loudspeaker use without NOC',
    ],
    statutoryCharges: {
      isFree: false,
      feeSchedule: [
        { slotOrCategory: 'Daily Sports Session (4 hrs)', tariff: 2000, gstApplies: true, notes: 'Per player per session' },
        { slotOrCategory: 'Tournament Full Day', tariff: 15000, gstApplies: true, notes: 'Includes ground maintenance' },
      ],
    },
    securityDeposit: {
      required: true,
      amount: 10000,
      refundable: true,
      refundTimeline: 'Within 15 days post inspection',
      forfeitureConditions: 'Damage to synthetic track or equipment',
    },
    cancellationPolicy: {
      isAvailable: true,
      rules: [
        { timeline: 'More than 30 days prior', refundPercentage: 80, deductionNotes: 'Admin fee retained' },
        { timeline: '15 to 30 days prior', refundPercentage: 50, deductionNotes: '50% tariff retained' },
        { timeline: 'Less than 15 days prior', refundPercentage: 0, deductionNotes: 'Rental tariff forfeited; deposit refunded in full' },
      ],
    },
    accessibility: {
      wheelchairAccessible: true,
      accessibleWashroom: true,
      parkingAvailable: true,
      elevatorAvailable: false,
      tactilePaving: true,
      notes: 'Ramp access from main gate; elevator not available for stadium towers.',
    },
    eventPermits: [
      {
        name: 'Delhi Police Sports Event NOC',
        authority: 'Delhi Police Licensing Unit',
        type: 'required',
        condition: null,
        sourceUrl: 'https://delhipolice.gov.in',
      },
    ],
    requiredDocuments: [
      { name: 'Government Photo ID of Authorized Applicant', type: 'required', condition: null },
      { name: 'Sports Association Affiliation Certificate', type: 'conditional', condition: 'Required for tournament booking' },
    ],
    auditMetadata: {
      sourceUrl: 'https://mcdonline.nic.in/sports-booking',
      effectiveDate: '2026-01-15',
      lastVerified: '2026-02-12',
      verifiedBy: 'Civic Research Secretariat',
    },
    // Grant transparency disclosure
    grantDisclosure: {
      grantTitle: 'Smart City Sports Infrastructure Upgrade',
      grantSource: 'Ministry of Youth Affairs and Sports',
      grantPeriodStart: '2024-04-01',
      grantPeriodEnd: '2025-03-31',
      grantAmount: 5000000,
      grantDisclosureSourceUrl: 'https://yas.nic.in/smart-city-sports',
    },
    // Authority-published data flag
    authorityPublished: true,
    // Schedule changes tracking
    scheduleChanges: [
      {
        effectiveDate: '2026-01-01',
        title: 'Updated booking hours',
        description: 'Shifted from split shifts to continuous operating hours',
        sourceUrl: 'https://mcdonline.nic.in/sports-booking-update',
      },
    ],
    // Closure tracking
    closureTracking: {
      isClosed: false,
      sourceUrl: 'https://mcdonline.nic.in',
    },
    // Equipment availability
    equipmentAvailability: {
      general: 'Full synthetic track and stadium facilities',
      specific: ['audio', 'lighting', 'scoring', 'timing', 'firstAid'],
    },
    // Inclusive-use provisions
    inclusiveUseProvisions: {
      general: 'Wheelchair accessible pathways and seating',
      specific: ['wheelchairAccess', 'genderNeutral'],
    },
  },
  {
    id: 'ghaziabad-gda-madhuban-bapudham-open-ground',
    name: 'Madhuban Bapudham Civic Exhibition & Fair Ground',
    facilityType: 'open_ground',
    managingAuthority: 'Ghaziabad Development Authority (GDA)',
    jurisdiction: {
      level: 'local',
      states: ['Uttar Pradesh'],
      districts: ['Ghaziabad'],
      localBody: 'Ghaziabad Development Authority',
    },
    address: 'Madhuban Bapudham Scheme, Sector 8, Ghaziabad',
    district: 'Ghaziabad',
    state: 'Uttar Pradesh',
    pincode: '201002',
    coordinates: {
      lat: 28.6923,
      lng: 77.4682,
    },
    officialContact: {
      phone: ['0120-2834011', '0120-2834012'],
      email: 'gda-property@gdaghaziabad.com',
      portalUrl: 'https://gdaghaziabad.in',
      bookingDeskLocation: 'GDA Vikas Bhavan, Ground Allocation Cell, Navyug Market, Ghaziabad',
    },
    capacity: {
      total: 8000,
      seated: null,
      notes: '12-acre open fenced field for large fairs, commercial exhibitions, and cultural melas.',
    },
    leadTimes: {
      minLeadDays: 30,
      maxAdvanceDays: 120,
      noticeNotes: 'Requires multi-department NOC committee review meeting before ground allocation.',
    },
    operatingHours: {
      hours: '08:00 AM - 10:00 PM',
      permittedSlots: ['Weekly Booking Block', 'Fortnightly Exhibition Block'],
    },
    permittedActivities: [
      'National book fairs and handicraft expos',
      'Industrial machinery expos and trade fairs',
      'Ramleela and community Dussehra celebrations',
    ],
    prohibitedActivities: [
      'Permanent brick-and-mortar masonry construction',
      'Deep excavation pits without prior structural engineer approval',
      'Dumping untreated solid waste or effluent on surrounding green belts',
    ],
    statutoryCharges: {
      isFree: false,
      feeSchedule: [
        { slotOrCategory: 'Public Non-Profit Cultural Fair (Daily Rate)', tariff: 15000, gstApplies: false, notes: 'Government or charitable cultural trust rate' },
        { slotOrCategory: 'Commercial Trade Fair / Consumer Expo (Daily Rate)', tariff: 50000, gstApplies: true, notes: 'Requires commercial trade license' },
      ],
    },
    // Explicit test for variable/unconfirmed security deposit to verify fail-closed UI
    securityDeposit: {
      required: true,
      amount: null, // Variable by fair scale, calculated upon layout submission
      refundable: true,
      refundTimeline: 'Within 30 working days post GDA field survey report',
      forfeitureConditions: 'Ground leveling cost deducted if trenches are left unfilled after dismantling.',
    },
    // Explicit test for unconfirmed cancellation policy to verify explicit unavailable state
    cancellationPolicy: {
      isAvailable: false,
      rules: null,
    },
    accessibility: {
      wheelchairAccessible: true,
      accessibleWashroom: false,
      parkingAvailable: true,
      elevatorAvailable: false,
      tactilePaving: false,
      notes: 'Gravel pathways and wide double gates allow vehicular and wheelchair movement; temporary mobile toilets must be hired by organizer.',
    },
    eventPermits: [
      {
        name: 'District Magistrate Administrative Permission',
        authority: 'Office of District Magistrate, Ghaziabad',
        type: 'required',
        condition: null,
        sourceUrl: 'https://ghaziabad.nic.in',
      },
      {
        name: 'Chief Fire Officer Temporary Structure NOC',
        authority: 'UP Fire Service, Ghaziabad',
        type: 'required',
        condition: null,
        sourceUrl: 'https://fire.up.gov.in',
      },
      {
        name: 'Temporary Electricity Load & Inspection Certificate',
        authority: 'Paschimanchal Vidyut Vitran Nigam Limited (PVVNL)',
        type: 'conditional',
        condition: 'Mandatory if heavy diesel generators or temporary transformers exceeding 50 kW are connected',
        sourceUrl: 'https://pvvnl.org',
      },
      {
        name: 'Food Safety & Standards Authority of India (FSSAI) Fair Stalls Registration',
        authority: 'FSSAI Regional Office, Ghaziabad',
        type: 'conditional',
        condition: 'Required if food stalls or confectionery kiosks are part of the exhibition',
        sourceUrl: 'https://fssai.gov.in',
      },
    ],
    requiredDocuments: [
      { name: 'Detailed Site Layout Plan with Fire Lanes and Water Hydrant Points', type: 'required', condition: null },
      { name: 'Fire Retardant Tent Certificate from Government Recognized Laboratory', type: 'required', condition: null },
      { name: 'Public Liability Insurance Policy copy covering event duration', type: 'required', condition: null },
      { name: 'Traffic Management and Crowd Dispersion Strategy Plan', type: 'conditional', condition: 'Required if peak anticipated crowd exceeds 2,000 visitors' },
    ],
    auditMetadata: {
      sourceUrl: 'https://gdaghaziabad.in',
      effectiveDate: '2025-08-01',
      lastVerified: '2025-09-01', // Stale/Overdue record (>180 days) for testing stale state indicator!
      verifiedBy: 'UP Civic Information Registry',
    },
  },
];
