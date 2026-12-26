/**
 * Illustrative reference dataset for Public Government Hostel Allocation,
 * Waitlist Movement and Appeal Transparency Explorer (#5510).
 *
 * All external portal URLs point to real HTTPS government/statutory portals.
 * Sample notice IDs, seat category counts, and waitlist rounds are clearly labeled
 * illustrative reference records covering:
 * - Multiple hostel types (Social Welfare, Tribal, University, Working Women, Accessible/PwD)
 * - Revised merit lists (initial vs corrigendum/revised notice)
 * - Waitlist publication gaps (published, partial_gap, not_published, suspended_pending_revision, unavailable)
 * - Academic-year rollover (2025-26 archived/rolled over vs 2026-27 transition & active)
 * - Changed eligibility rules across cycles/circulars
 *
 * Zero personal applicant names, roll numbers, contact details, or rank predictions exist here.
 */

import {
  LIVE_VACANCY_STATUSES,
  ROLLOVER_STATUSES,
  SCHEMA_VERSION,
  WAITLIST_DISCLOSURE_STATUSES,
} from './models.js';

export const DATASET_META = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  referenceDate: '2026-12-26',
  staleAfterDays: 60,
  isIllustrativeReference: true,
  notice:
    'Portal links reference official HTTPS government/statutory websites. Notice numbers, category tables, and waitlist snapshots are illustrative reference records for transparency modeling; always confirm live admission orders with the competent hostel authority.',
});

export const HOSTEL_RECORDS = Object.freeze([
  Object.freeze({
    id: 'mh-social-welfare-post-matric-2026',
    hostelName: 'Government Post-Matric Boys & Girls Hostel (Social Welfare Division)',
    hostelType: 'post_matric_social_welfare',
    state: 'Maharashtra',
    jurisdiction: 'State Social Welfare Department — Division Level',
    sourceAuthority: Object.freeze({
      name: 'Social Justice & Special Assistance Department, Government of Maharashtra',
      department: 'Directorate of Social Welfare (Hostel Wing)',
      level: 'State Department',
      portalUrl: 'https://sjsa.maharashtra.gov.in/',
      secondaryPortalUrl: 'https://mahadbt.maharashtra.gov.in/',
      officeContactNote: 'District Assistant Commissioner, Social Welfare Office / Hostel Warden Helpdesk',
    }),
    academicYear: '2026-27',
    effectiveDate: '2026-07-15',
    verificationTimestamp: '2026-12-20T10:30:00Z',
    officialDataAvailable: true,
    rolloverStatus: ROLLOVER_STATUSES.ACTIVE_CYCLE,
    priorAcademicYear: '2025-26',
    rolloverSummary: 'Rolled over smoothly from 2025-26 after revised renewal circular on 2026-07-15.',
    applicationWindow: Object.freeze({
      opensOn: '2026-07-20',
      closesOn: '2026-08-25',
      documentVerificationEndsOn: '2026-09-05',
      firstAllotmentNoticeDate: '2026-09-12',
      reportingDeadline: '2026-09-22',
      renewalWindowNote: 'Existing residents must submit academic promotion proof before new-entrant allotment.',
    }),
    eligibilityRules: Object.freeze({
      summary:
        'Domicile post-matric student enrolled in a recognized institution at least 5 km away from permanent residence, meeting category income ceiling and passing previous annual exam.',
      criteria: Object.freeze([
        'Enrolled in recognized full-time post-matric course (Class XI onward / diploma / degree).',
        'Permanent residence outside municipal limits / minimum distance threshold per state rule.',
        'Family annual income within notified state Social Welfare ceiling for the current cycle.',
        'Minimum 75% attendance and prior-year pass record for renewal applicants.',
      ]),
      hasRuleChanges: true,
      changedRules: Object.freeze([
        Object.freeze({
          criterion: 'Parental Annual Income Ceiling (Non-SC/Freeship Quota)',
          priorRule: 'Rs. 2,50,000 per annum (2025-26 circular)',
          currentRule: 'Rs. 3,00,000 per annum where notified for 2026-27 renewal & fresh intake',
          effectiveDate: '2026-07-15',
          noticeRef: 'SJSA/HOSTEL/2026-27/CR-42',
          impactNote: 'Verify whether your specific category slab requires an updated 2026-27 Tehsildar income certificate.',
        }),
        Object.freeze({
          criterion: 'Renewal Attendance Verification',
          priorRule: 'Self-declaration of attendance accepted at provisional renewal',
          currentRule: 'Principal-attested semester/annual attendance (>= 75%) required before seat retention',
          effectiveDate: '2026-07-15',
          noticeRef: 'SJSA/HOSTEL/2026-27/CR-42',
          impactNote: 'Renewal students missing college endorsement risk seat forfeiture during rollover.',
        }),
      ]),
    }),
    documentRequirements: Object.freeze([
      Object.freeze({
        name: 'College Admission / Bonafide Receipt',
        mandatory: true,
        sensitivity: 'moderate',
        safetyNote: 'Track status locally; do not upload PDF scans here.',
      }),
      Object.freeze({
        name: 'Valid Category / Caste Certificate (competent authority)',
        mandatory: true,
        sensitivity: 'high',
        safetyNote: 'Never paste certificate numbers or family lineage details in browser notes.',
      }),
      Object.freeze({
        name: 'Current Financial-Year Family Income Certificate',
        mandatory: true,
        sensitivity: 'high',
        safetyNote: 'Verify expiry against 2026-27 financial year; keep document strictly offline.',
      }),
      Object.freeze({
        name: 'Prior-Year Marksheet & Attendance Endorsement',
        mandatory: true,
        sensitivity: 'moderate',
        safetyNote: 'Never enter roll numbers or exam seat numbers into notes.',
      }),
    ]),
    publishedSeatSummary: Object.freeze({
      publishedTotalSeats: 240,
      publishedAllottedSeats: 218,
      basisNote: 'Sanctioned capacity per State Hostel Prospectus 2026-27 (not live bed occupancy).',
      categories: Object.freeze([
        Object.freeze({ category: 'SC', publishedSeats: 96, publishedAllotted: 90, waitlistCountPublished: 28 }),
        Object.freeze({ category: 'OBC / VJNT / SBC', publishedSeats: 60, publishedAllotted: 56, waitlistCountPublished: 19 }),
        Object.freeze({ category: 'EWS', publishedSeats: 24, publishedAllotted: 20, waitlistCountPublished: 9 }),
        Object.freeze({ category: 'ST', publishedSeats: 36, publishedAllotted: 30, waitlistCountPublished: 7 }),
        Object.freeze({ category: 'PwD (Horizontal 5% Pool)', publishedSeats: 12, publishedAllotted: 10, waitlistCountPublished: 3 }),
        Object.freeze({ category: 'Orphan / Special Priority', publishedSeats: 12, publishedAllotted: 12, waitlistCountPublished: 2 }),
      ]),
    }),
    liveVacancyDisclosure: Object.freeze({
      status: LIVE_VACANCY_STATUSES.NOT_AVAILABLE_LIVE,
      isRealTimeLiveFeed: false,
      snapshotVacantCount: null,
      snapshotAsOfDate: null,
      explanation:
        'Published total (240) and Round 1 revised allotment (218) come from official PDF notices. Actual vacant beds depend on unreported cancellations and hostel reporting registers.',
    }),
    allocationNotices: Object.freeze([
      Object.freeze({
        noticeId: 'SW-MH-2026-ML1',
        title: 'First Provisional Merit & Allotment List (2026-27)',
        noticeType: 'merit_list',
        effectiveDate: '2026-09-12',
        status: 'superseded',
        publishedSeatsCount: 214,
        summary: 'Initial Round 1 merit list prior to category-wise verification correction.',
      }),
      Object.freeze({
        noticeId: 'SW-MH-2026-ML1-REV1',
        title: 'Revised Merit & Allotment List — Corrigendum 1 (2026-27)',
        noticeType: 'revised_merit_list',
        supersedesNoticeId: 'SW-MH-2026-ML1',
        effectiveDate: '2026-09-18',
        status: 'active',
        publishedSeatsCount: 218,
        revisionDeltaNote: 'Added 4 seats verified under PwD/EWS backlog reconciliation and corrected 2 category mapping entries.',
        summary: 'Active Round 1 revised merit list issued by District Hostel Selection Committee.',
      }),
    ]),
    waitlistDisclosureStatus: WAITLIST_DISCLOSURE_STATUSES.PUBLISHED,
    waitlistGapNote: null,
    waitlistRounds: Object.freeze([
      Object.freeze({
        round: 'Waitlist Round 1',
        publishedDate: '2026-09-25',
        noticeRef: 'SW-MH-2026-WL1',
        publishedCandidatesCount: 68,
        seatsMovedNoticeCount: 14,
        note: 'Published only as aggregate category movement; individual rank predictions are excluded.',
      }),
    ]),
    appealRoutes: Object.freeze([
      Object.freeze({
        tier: 'Level 1 — Hostel Superintendent & Scrutiny Desk',
        authority: 'Warden / District Hostel Selection Committee',
        windowDays: 'Within 7 working days of merit list / revised list publication',
        channel: 'Written objection with application acknowledgement receipt (no peer records attached)',
        portalUrl: 'https://sjsa.maharashtra.gov.in/',
      }),
      Object.freeze({
        tier: 'Level 2 — District Appellate Officer',
        authority: 'Assistant Commissioner, Social Welfare (District)',
        windowDays: 'Within 15 days of Level 1 non-response or rejection note',
        channel: 'District Social Welfare Grievance Desk / State Grievance Portal',
        portalUrl: 'https://mahadbt.maharashtra.gov.in/',
      }),
    ]),
  }),

  Object.freeze({
    id: 'od-tribal-welfare-ashram-2026',
    hostelName: 'Tribal Development Post-Matric & Residential Hostel (Koraput Zone)',
    hostelType: 'tribal_welfare',
    state: 'Odisha',
    jurisdiction: 'State ST & SC Development Department — ITDA / District Welfare',
    sourceAuthority: Object.freeze({
      name: 'ST & SC Development, Minorities & Backward Classes Welfare Department, Odisha',
      department: 'Integrated Tribal Development Agency (ITDA) Hostel Cell',
      level: 'State & District (ITDA)',
      portalUrl: 'https://stsc.odisha.gov.in/',
      officeContactNote: 'Block / ITDA Project Administrator & District Welfare Officer (DWO)',
    }),
    academicYear: '2026-27',
    effectiveDate: '2026-07-01',
    verificationTimestamp: '2026-12-18T09:15:00Z',
    officialDataAvailable: true,
    rolloverStatus: ROLLOVER_STATUSES.ACTIVE_CYCLE,
    priorAcademicYear: '2025-26',
    rolloverSummary: 'Active 2026-27 cycle; Round 1 allotment published, Round 2 waitlist notice pending.',
    applicationWindow: Object.freeze({
      opensOn: '2026-07-05',
      closesOn: '2026-08-10',
      documentVerificationEndsOn: '2026-08-20',
      firstAllotmentNoticeDate: '2026-08-25',
      reportingDeadline: '2026-09-04',
      renewalWindowNote: 'Residential school/hostel continuation verified through head of institution.',
    }),
    eligibilityRules: Object.freeze({
      summary:
        'Scheduled Tribe / Scheduled Caste eligible students enrolled in recognized block/district institutions where commuting distance or residential scheme criteria apply.',
      criteria: Object.freeze([
        'Student belongs to eligible notified ST/SC category under state hostel scheme rules.',
        'Enrolled in recognized post-matric or residential feeder institution.',
        'Satisfies distance / residential priority norms notified by District Welfare Officer.',
      ]),
      hasRuleChanges: false,
      changedRules: Object.freeze([]),
    }),
    documentRequirements: Object.freeze([
      Object.freeze({
        name: 'Tribe / Caste Certificate verified by Revenue Authority',
        mandatory: true,
        sensitivity: 'high',
        safetyNote: 'Confirm issuance status offline; never type certificate IDs into notes.',
      }),
      Object.freeze({
        name: 'Institution Admission / Hostel Forwarding Letter',
        mandatory: true,
        sensitivity: 'moderate',
        safetyNote: 'Keep institution seal receipt safely with your acknowledgement.',
      }),
      Object.freeze({
        name: 'Parental Income / Scholarship Linkage Confirmation (if applicable)',
        mandatory: false,
        sensitivity: 'high',
        safetyNote: 'Do not enter bank passbook or Aadhaar-seeded account details.',
      }),
    ]),
    publishedSeatSummary: Object.freeze({
      publishedTotalSeats: 180,
      publishedAllottedSeats: 164,
      basisNote: 'Sanctioned capacity from DWO circular; 16 seats remain unallotted/unconfirmed in Round 1.',
      categories: Object.freeze([
        Object.freeze({ category: 'ST (Boys & Girls)', publishedSeats: 135, publishedAllotted: 124, waitlistCountPublished: null }),
        Object.freeze({ category: 'SC', publishedSeats: 35, publishedAllotted: 32, waitlistCountPublished: null }),
        Object.freeze({ category: 'PVTG / Special Priority', publishedSeats: 10, publishedAllotted: 8, waitlistCountPublished: null }),
      ]),
    }),
    liveVacancyDisclosure: Object.freeze({
      status: LIVE_VACANCY_STATUSES.OFFLINE_REGISTER_ONLY,
      isRealTimeLiveFeed: false,
      snapshotVacantCount: null,
      snapshotAsOfDate: null,
      explanation:
        'Unallotted seats from Round 1 (16) do not reflect live vacancies; hostel joinings and mid-term exits are tracked only in the ITDA / warden physical register.',
    }),
    allocationNotices: Object.freeze([
      Object.freeze({
        noticeId: 'OD-STSC-2026-R1',
        title: 'Round 1 Sanctioned Hostel Allotment Notice (2026-27)',
        noticeType: 'merit_list',
        effectiveDate: '2026-08-25',
        status: 'active',
        publishedSeatsCount: 164,
        summary: 'Published Round 1 allotment notice; subsequent waitlist movement circular not yet uploaded.',
      }),
    ]),
    waitlistDisclosureStatus: WAITLIST_DISCLOSURE_STATUSES.PARTIAL_GAP,
    waitlistGapNote:
      'Waitlist publication gap: Official Round 1 allotment was published on 2026-08-25, but category-wise waitlist counts and Round 2 movement orders have not been published online.',
    waitlistRounds: Object.freeze([]),
    appealRoutes: Object.freeze([
      Object.freeze({
        tier: 'Level 1 — Hostel Superintendent / Institution Head',
        authority: 'Hostel Superintendent & Principal Forwarding Desk',
        windowDays: 'Within 10 days of Round 1 notice',
        channel: 'Physical/official diary acknowledgement requesting waitlist publication status',
        portalUrl: 'https://stsc.odisha.gov.in/',
      }),
      Object.freeze({
        tier: 'Level 2 — District Welfare Officer (DWO) / ITDA Project Administrator',
        authority: 'District Welfare Officer / ITDA Office',
        windowDays: 'Within 15 days if no written clarification or Round 2 notice is issued',
        channel: 'Written clarification request / District Welfare Grievance Cell',
        portalUrl: 'https://stsc.odisha.gov.in/',
      }),
    ]),
  }),

  Object.freeze({
    id: 'ka-public-university-campus-2026',
    hostelName: 'State Public University Central Student Hostels (Bengaluru Campus)',
    hostelType: 'university_campus',
    state: 'Karnataka',
    jurisdiction: 'State Public University — Dean of Student Welfare (DSW)',
    sourceAuthority: Object.freeze({
      name: 'State Public University Hostel Allotment Committee / Dean of Student Welfare',
      department: 'University Student Welfare & UGC Grievance Redressal Cell',
      level: 'Institution / University',
      portalUrl: 'https://www.ugc.gov.in/',
      officeContactNote: 'Chief Warden Office & University Student Grievance Redressal Committee (SGRC)',
    }),
    academicYear: '2026-27',
    effectiveDate: '2026-08-01',
    verificationTimestamp: '2026-12-19T14:20:00Z',
    officialDataAvailable: true,
    rolloverStatus: ROLLOVER_STATUSES.ACTIVE_CYCLE,
    priorAcademicYear: '2025-26',
    rolloverSummary: 'Active 2026-27 semester allocation; revised merit list issued after PG admission reconciliation.',
    applicationWindow: Object.freeze({
      opensOn: '2026-08-01',
      closesOn: '2026-08-14',
      documentVerificationEndsOn: '2026-08-17',
      firstAllotmentNoticeDate: '2026-08-18',
      reportingDeadline: '2026-08-29',
      renewalWindowNote: 'Final-year extension requires clearance of prior mess/hostel dues.',
    }),
    eligibilityRules: Object.freeze({
      summary:
        'Full-time enrolled UG/PG/Research scholar residing outside metropolitan commuting zone, allotted strictly on published university distance + merit + statutory reservation roster.',
      criteria: Object.freeze([
        'Confirmed full-time university department admission for 2026-27.',
        'Residence outside university-notified commuting radius (verified via address proof).',
        'No pending prior-year hostel disciplinary hold or unpaid mess dues.',
      ]),
      hasRuleChanges: true,
      changedRules: Object.freeze([
        Object.freeze({
          criterion: 'Minimum Distance Radius for Local Candidates',
          priorRule: '25 km from university main campus (2025-26)',
          currentRule: '35 km from university main campus due to metro transit connectivity (2026-27)',
          effectiveDate: '2026-08-01',
          noticeRef: 'DSW/HOSTEL/2026-27/NOTICE-08',
          impactNote: 'Applicants between 25–35 km moved to non-priority / waitlist pool unless disability exemption applies.',
        }),
      ]),
    }),
    documentRequirements: Object.freeze([
      Object.freeze({
        name: 'University Fee Receipt / Admission Confirmation',
        mandatory: true,
        sensitivity: 'moderate',
        safetyNote: 'Use reference receipt locally without exposing enrolment numbers online.',
      }),
      Object.freeze({
        name: 'Domicile / Distance Proof & No-Dues Clearance (for seniors)',
        mandatory: true,
        sensitivity: 'high',
        safetyNote: 'Do not paste full street address or Aadhaar number into this explorer.',
      }),
      Object.freeze({
        name: 'Reservation / PwD Certificate (if claiming reserved category)',
        mandatory: false,
        sensitivity: 'critical',
        safetyNote: 'Protected record; verify only with university scrutiny desk.',
      }),
    ]),
    publishedSeatSummary: Object.freeze({
      publishedTotalSeats: 400,
      publishedAllottedSeats: 382,
      basisNote: 'Total sanctioned campus hostel beds (400). Snapshot notice showed 18 unconfirmed seats on 2026-08-18.',
      categories: Object.freeze([
        Object.freeze({ category: 'General Merit (Outstation)', publishedSeats: 190, publishedAllotted: 184, waitlistCountPublished: null }),
        Object.freeze({ category: 'SC / ST Statutory Pool', publishedSeats: 92, publishedAllotted: 86, waitlistCountPublished: null }),
        Object.freeze({ category: 'OBC / Category Pool', publishedSeats: 88, publishedAllotted: 84, waitlistCountPublished: null }),
        Object.freeze({ category: 'PwD / Research Priority', publishedSeats: 30, publishedAllotted: 28, waitlistCountPublished: null }),
      ]),
    }),
    liveVacancyDisclosure: Object.freeze({
      status: LIVE_VACANCY_STATUSES.SNAPSHOT_ONLY,
      isRealTimeLiveFeed: false,
      snapshotVacantCount: 18,
      snapshotAsOfDate: '2026-08-18',
      explanation:
        '18 seats shown on 2026-08-18 are a point-in-time snapshot from the Revised List notice, NOT live real-time vacancy. Check Chief Warden noticeboard for current check-ins.',
    }),
    allocationNotices: Object.freeze([
      Object.freeze({
        noticeId: 'UNIV-KA-2026-ML1',
        title: 'Initial University Hostel Allotment List (2026-27)',
        noticeType: 'merit_list',
        effectiveDate: '2026-08-18',
        status: 'superseded',
        publishedSeatsCount: 375,
        summary: 'Superseded after PG spot-round admissions and distance-rule correction.',
      }),
      Object.freeze({
        noticeId: 'UNIV-KA-2026-ML2',
        title: 'Revised University Hostel Allotment List — PG & Distance Correction',
        noticeType: 'revised_merit_list',
        supersedesNoticeId: 'UNIV-KA-2026-ML1',
        effectiveDate: '2026-08-24',
        status: 'active',
        publishedSeatsCount: 382,
        revisionDeltaNote: 'Added 7 seats from vacated final-year rooms and updated 35 km distance filter flags.',
        summary: 'Active revised allotment list; separate waiting list has not been published online.',
      }),
    ]),
    waitlistDisclosureStatus: WAITLIST_DISCLOSURE_STATUSES.NOT_PUBLISHED,
    waitlistGapNote:
      'Waitlist not published: University published only the revised allotment list (`UNIV-KA-2026-ML2`) and has not posted a public waitlist order or movement count.',
    waitlistRounds: Object.freeze([]),
    appealRoutes: Object.freeze([
      Object.freeze({
        tier: 'Level 1 — Chief Warden / Hostel Allotment Committee',
        authority: 'Dean of Student Welfare & Chief Warden',
        windowDays: 'Within 5 working days of revised merit list publication',
        channel: 'Written representation citing acknowledgement & distance/category rule notice',
        portalUrl: 'https://www.ugc.gov.in/',
      }),
      Object.freeze({
        tier: 'Level 2 — Student Grievance Redressal Committee (SGRC) & Ombudsperson',
        authority: 'University SGRC / Ombudsperson (UGC Regulations 2023)',
        windowDays: 'Within 15 days if hostel allotment grievance remains unresolved',
        channel: 'Formal university SGRC grievance docket',
        portalUrl: 'https://www.ugc.gov.in/',
      }),
    ]),
  }),

  Object.freeze({
    id: 'rj-sakhi-niwas-working-women-2026',
    hostelName: 'Sakhi Niwas — Government Working Women Hostel (Jaipur Urban Cluster)',
    hostelType: 'working_women',
    state: 'Rajasthan',
    jurisdiction: 'Ministry of Women & Child Development / State WCD Directorate',
    sourceAuthority: Object.freeze({
      name: 'Ministry of Women & Child Development (Mission Shakti — Sakhi Niwas)',
      department: 'State Directorate of Women & Child Development / District WCD Officer',
      level: 'Central Scheme / State Administered',
      portalUrl: 'https://wcd.gov.in/',
      officeContactNote: 'District Women Empowerment Officer / Hostel Management Committee',
    }),
    academicYear: '2026-27',
    effectiveDate: '2026-04-01',
    verificationTimestamp: '2026-12-15T11:00:00Z',
    officialDataAvailable: true,
    rolloverStatus: ROLLOVER_STATUSES.ROLLOVER_TRANSITION,
    priorAcademicYear: '2025-26',
    rolloverSummary:
      'Financial/annual rollover window (2025-26 to 2026-27): updated Mission Shakti salary eligibility & maximum stay tenure apply to renewals and new entrants.',
    applicationWindow: Object.freeze({
      opensOn: '2026-04-10',
      closesOn: '2026-05-30',
      documentVerificationEndsOn: '2026-06-10',
      firstAllotmentNoticeDate: '2026-06-18',
      reportingDeadline: '2026-06-30',
      renewalWindowNote: 'Rolling quarterly vacancy intake notified only on local hostel noticeboard / WCD list.',
    }),
    eligibilityRules: Object.freeze({
      summary:
        'Working women or women in formal job training whose family is outside the city, within the notified gross monthly income cap and statutory maximum stay period.',
      criteria: Object.freeze([
        'Single working woman, married woman working away from family, or trainee under recognized skill course.',
        'Gross monthly emoluments within Mission Shakti / state Sakhi Niwas ceiling.',
        'Maximum permissible cumulative stay tenure not exceeded (except permitted hardship extension).',
      ]),
      hasRuleChanges: true,
      changedRules: Object.freeze([
        Object.freeze({
          criterion: 'Gross Monthly Income Ceiling (Metropolitan / State Capital Cities)',
          priorRule: 'Rs. 50,000/month cap referenced in legacy city schedule (2025-26)',
          currentRule: 'Updated per Mission Shakti state slab; confirm exact city-tier limit in 2026-27 notice',
          effectiveDate: '2026-04-01',
          noticeRef: 'WCD/MS-SN/2026/ROLLOVER-04',
          impactNote: 'Applicants near the income boundary must confirm whether current-year gross pay slips apply.',
        }),
        Object.freeze({
          criterion: 'Maximum Stay Duration & Renewal Review',
          priorRule: 'Annual extension on employer letter',
          currentRule: 'Strict 3-year baseline cap with written committee review for exceptional extensions',
          effectiveDate: '2026-04-01',
          noticeRef: 'WCD/MS-SN/2026/ROLLOVER-04',
          impactNote: 'Residents completing 3 years trigger rollover reallocation seats for waitlisted trainees.',
        }),
      ]),
    }),
    documentRequirements: Object.freeze([
      Object.freeze({
        name: 'Employer Appointment / Skill Training Enrolment Letter',
        mandatory: true,
        sensitivity: 'moderate',
        safetyNote: 'Confirm employer verification privately; do not paste workplace manager phone numbers.',
      }),
      Object.freeze({
        name: 'Recent Salary Slip / Income Declaration',
        mandatory: true,
        sensitivity: 'high',
        safetyNote: 'Keep pay slips and bank statements strictly offline.',
      }),
      Object.freeze({
        name: 'Government Photo ID (for physical verification at hostel office)',
        mandatory: true,
        sensitivity: 'critical',
        safetyNote: 'Never enter Aadhaar, PAN, or passport numbers into this tool.',
      }),
    ]),
    publishedSeatSummary: Object.freeze({
      publishedTotalSeats: 100,
      publishedAllottedSeats: 92,
      basisNote: 'Published sanctioned beds under 2026-27 rollover schedule (including day-care-linked working mothers quota).',
      categories: Object.freeze([
        Object.freeze({ category: 'Salaried Working Women (Lower Income Tier)', publishedSeats: 60, publishedAllotted: 56, waitlistCountPublished: 11 }),
        Object.freeze({ category: 'Job / Skill Trainees', publishedSeats: 25, publishedAllotted: 22, waitlistCountPublished: 6 }),
        Object.freeze({ category: 'Women with Dependents / Single Parent Priority', publishedSeats: 15, publishedAllotted: 14, waitlistCountPublished: 4 }),
      ]),
    }),
    liveVacancyDisclosure: Object.freeze({
      status: LIVE_VACANCY_STATUSES.NOT_AVAILABLE_LIVE,
      isRealTimeLiveFeed: false,
      snapshotVacantCount: null,
      snapshotAsOfDate: null,
      explanation:
        'Published seat counts reflect the 2026-27 annual rollover baseline. Live bed availability changes daily as trainees complete placements; confirm with Hostel Management Committee.',
    }),
    allocationNotices: Object.freeze([
      Object.freeze({
        noticeId: 'SN-RJ-2026-ALLOT1',
        title: 'Annual Rollover & Fresh Intake Allotment List (2026-27)',
        noticeType: 'merit_list',
        effectiveDate: '2026-06-18',
        status: 'active',
        publishedSeatsCount: 92,
        summary: 'Published rollover + fresh intake allocation list.',
      }),
    ]),
    waitlistDisclosureStatus: WAITLIST_DISCLOSURE_STATUSES.PUBLISHED,
    waitlistGapNote: null,
    waitlistRounds: Object.freeze([
      Object.freeze({
        round: 'Rollover Waitlist Batch 1',
        publishedDate: '2026-07-02',
        noticeRef: 'SN-RJ-2026-WL1',
        publishedCandidatesCount: 21,
        seatsMovedNoticeCount: 5,
        note: 'Only batch movement total published; applicant privacy preserved.',
      }),
    ]),
    appealRoutes: Object.freeze([
      Object.freeze({
        tier: 'Level 1 — Hostel Management Committee',
        authority: 'Sakhi Niwas Management Committee / Warden',
        windowDays: 'Within 7 days of allotment or tenure-renewal decision',
        channel: 'Written appeal citing application date and official notice',
        portalUrl: 'https://wcd.gov.in/',
      }),
      Object.freeze({
        tier: 'Level 2 — District Women Empowerment Officer / State WCD',
        authority: 'District Officer, Women & Child Development',
        windowDays: 'Within 15 days of Level 1 escalation',
        channel: 'District WCD grievance channel',
        portalUrl: 'https://wcd.gov.in/',
      }),
    ]),
  }),

  Object.freeze({
    id: 'central-depwd-accessible-hostel-2026',
    hostelName: 'Government Accessible Hostel for Students & Trainees with Disabilities',
    hostelType: 'disability_accessible',
    state: 'National / State Nodal Network',
    jurisdiction: 'DEPwD & State Commissionerate for Persons with Disabilities',
    sourceAuthority: Object.freeze({
      name: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
      department: 'State Social Welfare / Disability Welfare Hostel Directorate',
      level: 'Central Policy / State Operated',
      portalUrl: 'https://depwd.gov.in/',
      secondaryPortalUrl: 'https://socialjustice.gov.in/',
      officeContactNote: 'District Disability Welfare Officer (DDWO) & Hostel Accessibility Nodal Officer',
    }),
    academicYear: '2026-27',
    effectiveDate: '2026-08-10',
    verificationTimestamp: '2026-12-22T08:45:00Z',
    officialDataAvailable: true,
    rolloverStatus: ROLLOVER_STATUSES.ACTIVE_CYCLE,
    priorAcademicYear: '2025-26',
    rolloverSummary: 'Active 2026-27 admission cycle; waitlist movement temporarily paused pending barrier-free room audit.',
    applicationWindow: Object.freeze({
      opensOn: '2026-08-10',
      closesOn: '2026-09-10',
      documentVerificationEndsOn: '2026-09-20',
      firstAllotmentNoticeDate: '2026-09-26',
      reportingDeadline: '2026-10-08',
      renewalWindowNote: 'Accessible ground-floor and caregiver-assisted room allocations prioritized during verification.',
    }),
    eligibilityRules: Object.freeze({
      summary:
        'Students/trainees with benchmark disability (>= 40%) enrolled in recognized educational or vocational institutions requiring accessible residential support.',
      criteria: Object.freeze([
        'Benchmark disability (>= 40%) certified by competent medical authority / UDID system.',
        'Enrolled in recognized post-matric, higher education, or skill training programme.',
        'Ground-floor / assistive room allocation matches documented mobility or sensory access needs.',
      ]),
      hasRuleChanges: false,
      changedRules: Object.freeze([]),
    }),
    documentRequirements: Object.freeze([
      Object.freeze({
        name: 'UDID Card / Benchmark Disability Certificate (verification at office only)',
        mandatory: true,
        sensitivity: 'critical',
        safetyNote: 'CRITICAL PRIVACY: Never enter UDID numbers or medical diagnosis text here.',
      }),
      Object.freeze({
        name: 'Institution Admission / Training Proof',
        mandatory: true,
        sensitivity: 'moderate',
        safetyNote: 'Track offline readiness only.',
      }),
    ]),
    publishedSeatSummary: Object.freeze({
      publishedTotalSeats: 120,
      publishedAllottedSeats: 102,
      basisNote: '120 sanctioned accessible beds; 18 beds under ramp/washroom accessibility audit before release.',
      categories: Object.freeze([
        Object.freeze({ category: 'Locomotor / Ground-Floor Accessible Pool', publishedSeats: 50, publishedAllotted: 44, waitlistCountPublished: null }),
        Object.freeze({ category: 'Visual / Hearing Impairment Support Pool', publishedSeats: 45, publishedAllotted: 38, waitlistCountPublished: null }),
        Object.freeze({ category: 'High-Support / Escort-Assisted Rooms', publishedSeats: 25, publishedAllotted: 20, waitlistCountPublished: null }),
      ]),
    }),
    liveVacancyDisclosure: Object.freeze({
      status: LIVE_VACANCY_STATUSES.NOT_AVAILABLE_LIVE,
      isRealTimeLiveFeed: false,
      snapshotVacantCount: null,
      snapshotAsOfDate: null,
      explanation:
        'Remaining 18 sanctioned seats are pending accessibility readiness verification; not available as live bookable vacancies.',
    }),
    allocationNotices: Object.freeze([
      Object.freeze({
        noticeId: 'DEPWD-HOSTEL-2026-R1',
        title: 'Accessible Hostel Round 1 Provisional List (2026-27)',
        noticeType: 'merit_list',
        effectiveDate: '2026-09-26',
        status: 'active',
        publishedSeatsCount: 102,
        summary: 'Round 1 allotment issued; waitlist paused pending accessibility repair sign-off.',
      }),
    ]),
    waitlistDisclosureStatus: WAITLIST_DISCLOSURE_STATUSES.SUSPENDED_PENDING_REVISION,
    waitlistGapNote:
      'Waitlist suspended pending revision: Waitlist release is paused until barrier-free washroom/ramp audit for the remaining 18 beds is signed off.',
    waitlistRounds: Object.freeze([]),
    appealRoutes: Object.freeze([
      Object.freeze({
        tier: 'Level 1 — District Disability Welfare Officer (DDWO)',
        authority: 'District Social Welfare / DDWO Accessibility Nodal Desk',
        windowDays: 'Within 7 working days of notice or accessibility room mismatch',
        channel: 'Accessible written/assisted grievance submission (do not attach medical scans publicly)',
        portalUrl: 'https://depwd.gov.in/',
      }),
      Object.freeze({
        tier: 'Level 2 — State Commissioner for Persons with Disabilities (RPwD Act)',
        authority: 'Office of the State Commissioner for PwDs',
        windowDays: 'Anytime when reasonable accommodation or accessible hostel allotment is denied',
        channel: 'Statutory RPwD Act complaint route',
        portalUrl: 'https://depwd.gov.in/',
      }),
    ]),
  }),

  Object.freeze({
    id: 'up-social-welfare-rollover-prior-2025',
    hostelName: 'State Social Welfare & Minority Post-Matric Hostel (2025-26 Archived / 2026-27 Rollover Pending)',
    hostelType: 'post_matric_social_welfare',
    state: 'Uttar Pradesh',
    jurisdiction: 'State Social Welfare / Backward & Minority Welfare Hostel Directorate',
    sourceAuthority: Object.freeze({
      name: 'Department of Social Welfare, Government of Uttar Pradesh',
      department: 'District Social Welfare Officer / State Hostel Cell',
      level: 'State Department',
      portalUrl: 'https://socialjustice.gov.in/',
      officeContactNote: 'District Social Welfare Office / Institution Hostel Nodal Officer',
    }),
    academicYear: '2025-26',
    effectiveDate: '2025-07-10',
    verificationTimestamp: '2025-11-15T10:00:00Z',
    officialDataAvailable: false,
    rolloverStatus: ROLLOVER_STATUSES.NEW_CYCLE_PENDING_NOTICE,
    priorAcademicYear: '2025-26',
    nextAcademicYear: '2026-27',
    rolloverSummary:
      'Academic-year rollover alert: 2025-26 cycle has ended and 2026-27 official seat matrix & eligibility notice are not yet published. Do not treat 2025-26 counts as active.',
    applicationWindow: Object.freeze({
      opensOn: '2025-07-15',
      closesOn: '2025-08-20',
      documentVerificationEndsOn: '2025-09-01',
      firstAllotmentNoticeDate: '2025-09-10',
      reportingDeadline: '2025-09-20',
      renewalWindowNote: '2025-26 window closed; await fresh 2026-27 notification before applying.',
    }),
    eligibilityRules: Object.freeze({
      summary:
        'Historical 2025-26 prospectus archived upon academic-year rollover; await 2026-27 circular for current income and renewal rules.',
      criteria: Object.freeze([
        '2025-26 archived reference only — confirm fresh 2026-27 circular with District Social Welfare Office.',
      ]),
      hasRuleChanges: false,
      changedRules: Object.freeze([]),
    }),
    documentRequirements: Object.freeze([
      Object.freeze({
        name: 'Updated 2026-27 Academic Admission & Category Proof (subject to new circular)',
        mandatory: true,
        sensitivity: 'high',
        safetyNote: 'Hold fresh certificate applications until the 2026-27 notification confirms validity dates.',
      }),
    ]),
    publishedSeatSummary: Object.freeze({
      publishedTotalSeats: 160,
      publishedAllottedSeats: null,
      basisNote: 'Historical 2025-26 sanctioned capacity (160). 2026-27 official allotment figures are unavailable.',
      categories: Object.freeze([]),
    }),
    liveVacancyDisclosure: Object.freeze({
      status: LIVE_VACANCY_STATUSES.NOT_AVAILABLE_LIVE,
      isRealTimeLiveFeed: false,
      snapshotVacantCount: null,
      snapshotAsOfDate: null,
      explanation:
        '2025-26 cycle rolled over; neither current-year published seat categories nor live vacancy numbers exist.',
    }),
    allocationNotices: Object.freeze([
      Object.freeze({
        noticeId: 'UP-SW-2025-ARCHIVE',
        title: '2025-26 Historical Sanctioned Intake Notice (Closed on Rollover)',
        noticeType: 'archived_notice',
        effectiveDate: '2025-07-10',
        status: 'archived',
        publishedSeatsCount: 160,
        summary: 'Archived notice retained solely for multi-year transparency.',
      }),
    ]),
    waitlistDisclosureStatus: WAITLIST_DISCLOSURE_STATUSES.UNAVAILABLE,
    waitlistGapNote:
      'Academic-year rollover gap: 2025-26 waitlist closed and 2026-27 official allocation/waitlist dataset is not yet published.',
    waitlistRounds: Object.freeze([]),
    appealRoutes: Object.freeze([
      Object.freeze({
        tier: 'Level 1 — District Social Welfare Office',
        authority: 'District Social Welfare Officer (DSWO)',
        windowDays: 'Prior to new-cycle window opening',
        channel: 'Enquire for expected 2026-27 hostel notification publication date',
        portalUrl: 'https://socialjustice.gov.in/',
      }),
    ]),
  }),
]);
