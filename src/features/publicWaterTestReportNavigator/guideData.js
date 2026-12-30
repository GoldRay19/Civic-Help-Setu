/**
 * @file guideData.js
 * @description Structured pathways, checklists, plain-language report field
 * meanings, suspected-vs-verified rules, and draft builder for Issue #8353.
 */

export const PATHWAYS = Object.freeze({
  request_test: Object.freeze({
    id: 'request_test',
    label: 'Request a Water-Quality Test',
    shortLabel: 'Request a test',
    purpose: 'Use this pathway when you want a public drinking-water source sampled or tested.',
    whereToSubmit: Object.freeze([
      Object.freeze({
        title: 'Local municipal water office / ward engineer',
        detail:
          'First stop for piped public taps, community standposts, overhead tanks, or public tankers served by a city water board or municipal corporation.',
      }),
      Object.freeze({
        title: 'District or block PHED / Gram Panchayat water desk',
        detail:
          'Use for rural piped schemes (JJM), public handpumps, and shared village standposts. Locate nearby labs through JJM-WQMIS.',
      }),
      Object.freeze({
        title: 'Government or NABL-accredited testing laboratory',
        detail:
          'If you need independent confirmation (or a private sample test), confirm active accreditation and drinking-water scope on NABL before paying or collecting water.',
      }),
    ]),
    steps: Object.freeze([
      'Confirm which local authority manages the supply point (municipal water board, ULB ward office, or rural PHED / Gram Panchayat).',
      'Gather the location and source checklist details below before calling, visiting, or filing online.',
      'Ask whether the authority will collect the sample itself or give you lab-issued bottles (sterile for bacteria; clean/preserved for chemicals or metals).',
      'Confirm exact fee (if any), submission hours, and expected report date in writing before dropping off a sample.',
      'Keep your complaint number or sample intake receipt privately so you can follow up until a dated written report is issued.',
    ]),
    followUpChecklist: Object.freeze([
      Object.freeze({ id: 'test-fu-receipt', text: 'Record the complaint reference or sample intake receipt number privately.' }),
      Object.freeze({ id: 'test-fu-date', text: 'Note the expected sample-collection or report-issue date given by the office.' }),
      Object.freeze({ id: 'test-fu-type', text: 'Confirm which parameters were requested (microbial vs chemical/metal panel).' }),
      Object.freeze({ id: 'test-fu-copy', text: 'Ask how you will receive the signed laboratory report (portal, SMS link, email, or counter copy).' }),
      Object.freeze({ id: 'test-fu-retest', text: 'If contamination is confirmed after repair, ask for a follow-up retest report.' }),
    ]),
    importantReminder:
      'Field Test Kits (FTKs) and home strips are preliminary screening only. Use a certified laboratory report to confirm drinking-water safety or contamination.',
  }),
  access_report: Object.freeze({
    id: 'access_report',
    label: 'Obtain an Existing Test Report',
    shortLabel: 'Get an existing report',
    purpose: 'Use this pathway when you want a copy of a drinking-water test report that may already exist.',
    whereToSubmit: Object.freeze([
      Object.freeze({
        title: 'Official public report portals',
        detail:
          'Check JJM-WQMIS (national portal, strongest rural coverage) and your local water board website (for example, DJB daily quality reports in Delhi).',
      }),
      Object.freeze({
        title: 'Local water-supply office / district testing lab',
        detail:
          'Ask the ward water engineer, utility customer desk, or district PHED laboratory for the latest dated report covering your specific supply point or zone.',
      }),
      Object.freeze({
        title: 'Written records / transparency request',
        detail:
          'If routine reports are not posted publicly or your informal request receives no response, submit a written request asking for dated sampling records for your ward or source.',
      }),
    ]),
    steps: Object.freeze([
      'Search official public portals first using your state, district, ward/block, and approximate date range.',
      'Check whether the listed record matches your actual supply point and sample date — city-wide summaries do not prove results for a single tap.',
      'If no matching report is online, request a copy from the local water office or testing lab using the location checklist below.',
      'Read the key report fields (sample date, source point, parameter, unit, test limit, and lab accreditation) using the plain-language glossary below.',
      'Keep note of any missing dates, qualifiers (such as "BDL" or "Pending"), or differences between two reports and ask the lab to clarify in writing.',
    ]),
    followUpChecklist: Object.freeze([
      Object.freeze({ id: 'rep-fu-scope', text: 'Verify the report matches your supply point/zone, not just a city average.' }),
      Object.freeze({ id: 'rep-fu-dates', text: 'Compare sample collection date, test date, and report posting date separately.' }),
      Object.freeze({ id: 'rep-fu-lab', text: 'Check laboratory name, signature/report ID, and accreditation scope.' }),
      Object.freeze({ id: 'rep-fu-units', text: 'Compare numbers only when the parameter name, unit, and sample type match.' }),
      Object.freeze({ id: 'rep-fu-missing', text: 'If no copy is provided, record the date requested and escalate in writing if needed.' }),
    ]),
    importantReminder:
      'An older report or an aggregate city summary cannot establish whether today’s tap water is safe. Always check sample date and exact sampling location.',
  }),
});

export const LOCATION_CHECKLIST = Object.freeze([
  Object.freeze({ id: 'loc-ward', text: 'Ward number, zone, block, or Gram Panchayat name' }),
  Object.freeze({ id: 'loc-locality', text: 'Locality, colony, village, street name, and nearest landmark' }),
  Object.freeze({ id: 'loc-source', text: 'Public tap, standpost, handpump, tanker drop, overhead tank, or household tap fed by public line' }),
  Object.freeze({ id: 'loc-direct', text: 'Whether water was drawn directly from the supply line or from a storage tank/sump' }),
  Object.freeze({ id: 'loc-datetime', text: 'Date and time of supply or observation (plus whether supply was just restored)' }),
  Object.freeze({ id: 'loc-scope', text: 'Whether the concern appears at one tap or multiple neighbouring taps/households (general count only)' }),
  Object.freeze({ id: 'loc-prior', text: 'Any earlier report ID, notice date, or complaint ticket number (keep personal IDs private)' }),
]);

export const REPORT_FIELDS_GLOSSARY = Object.freeze([
  Object.freeze({
    field: 'Sample ID / Lab Report Number',
    meaning: 'Unique code identifying the specific water bottle tested and linking it to the lab’s record book.',
    watchFor: 'Ask the lab if a printout lacks a report ID, date, or authorised signatory.',
  }),
  Object.freeze({
    field: 'Sampling Point & Source Type',
    meaning: 'Exact place where water was collected (e.g., distribution line tap, overhead tank, standpost, handpump).',
    watchFor: 'A treatment-plant or reservoir result may differ from what arrives at your street tap.',
  }),
  Object.freeze({
    field: 'Collection Date vs Report Date',
    meaning: 'Collection date is when water entered the bottle; report date is when results were finalized or posted.',
    watchFor: 'Long delays between collection and testing can change readings such as chlorine, turbidity, or bacteria.',
  }),
  Object.freeze({
    field: 'Parameter & Method',
    meaning: 'What the lab measured (such as pH, turbidity, TDS, nitrate, fluoride, iron, arsenic, or coliform bacteria) and the standard test method used.',
    watchFor: 'Only parameters actually listed were tested; "pass" on pH/TDS does not mean bacteria or metals were checked.',
  }),
  Object.freeze({
    field: 'Result Value & Unit',
    meaning: 'The measured amount and its measurement unit (e.g., mg/L, NTU, pH units, or presence/absence per 100 mL).',
    watchFor: 'Never compare numbers across different units or between Nitrate (NO3) and Nitrate-Nitrogen (NO3-N).',
  }),
  Object.freeze({
    field: 'Acceptable / Permissible Limit',
    meaning: 'Reference threshold used in the report (commonly BIS IS 10500:2012 in India for drinking water).',
    watchFor: 'Verify current amendments directly on standards.bis.gov.in; some parameters allow "No relaxation" above the acceptable limit.',
  }),
  Object.freeze({
    field: 'Qualifiers (BDL / ND / Pending)',
    meaning: '"BDL" (Below Detection Limit) or "ND" (Not Detected) means not measurable by that method — not necessarily zero. "Pending" means incomplete.',
    watchFor: 'Ask the lab for the detection limit and method used before treating ND/BDL as conclusive.',
  }),
]);

export const SUSPECTED_VS_VERIFIED = Object.freeze([
  Object.freeze({
    aspect: 'Source of information',
    suspected: 'Resident observation (colour, cloudiness, odour, taste, visible leak, or reported illness).',
    verified: 'Dated laboratory test report issued by a government or accredited lab with report ID.',
  }),
  Object.freeze({
    aspect: 'What it establishes',
    suspected: 'A reason to request inspection, sampling, and lab testing — NOT a confirmed contaminant.',
    verified: 'Measured result for the specific parameter, sample point, date, and test method listed.',
  }),
  Object.freeze({
    aspect: 'How to describe it',
    suspected: 'Use careful wording: "Suspected concern (unverified): muddy appearance observed at street tap."',
    verified: 'Cite exact report ID, sample date, parameter, unit, measured value, and issuing lab.',
  }),
  Object.freeze({
    aspect: 'Safety disclaimer',
    suspected: 'Do not declare water safe or contaminated based on appearance, smell, or rumours alone.',
    verified: 'Do not treat one old test or one parameter as proof for all future days or untested chemicals.',
  }),
]);

export const CONTAMINATION_REPORTING_STEPS = Object.freeze([
  'Report suspected contamination as an unverified concern — describe visible or sensory facts (date, time, colour, odour, nearby pipe leak) without naming a specific chemical or pathogen as confirmed.',
  'Include location details from the checklist so utility staff can inspect and collect a valid sample from the right public supply point.',
  'Avoid drinking water that looks/smells abnormal while awaiting official guidance. Important: boiling can address microbes, but boiling does NOT remove heavy metals, arsenic, lead, nitrate, fluoride, or chemical solvents (it can concentrate them).',
  'If multiple households report diarrhoea, vomiting, jaundice, or fever, contact your local PHC, District Health Officer/CMO, or emergency health services (108 / 112) immediately — do not wait for a routine lab report.',
  'Ask for a complaint reference privately and keep notes of follow-up actions, any official boil-water or do-not-drink notice, and post-repair test reports.',
  'Do not include Aadhaar numbers, phone numbers, medical records, or exact home door numbers when copying notes for public sharing.',
]);

export const SOURCE_TYPE_OPTIONS = Object.freeze([
  Object.freeze({ id: 'public-tap', label: 'Public street tap / standpost' }),
  Object.freeze({ id: 'household-public-line', label: 'Household tap fed by public pipeline' }),
  Object.freeze({ id: 'handpump-borewell', label: 'Public handpump / borewell' }),
  Object.freeze({ id: 'municipal-tanker', label: 'Municipal or relief water tanker' }),
  Object.freeze({ id: 'overhead-tank', label: 'Community / building storage tank' }),
  Object.freeze({ id: 'other-public', label: 'Other public supply point' }),
]);

export function buildSummaryDraft({
  pathwayId,
  authorityLabel,
  ward,
  locality,
  sourceTypeLabel,
  observedDate,
  observationNote,
  existingReportRef,
  locationChecks = [],
  followUpChecks = [],
}) {
  const isReport = pathwayId === 'access_report';
  const heading = isReport
    ? 'REQUEST FOR EXISTING PUBLIC DRINKING-WATER TEST REPORT'
    : 'REQUEST FOR PUBLIC DRINKING-WATER QUALITY TESTING';

  const lines = [
    heading,
    'Prepared locally with Civic Help Setu (not submitted automatically).',
    '',
    `Authority / Area: ${authorityLabel || 'Confirm local water-supply authority'}`,
    `Ward / Block / GP: ${ward.trim() || '[Add ward / block / Gram Panchayat]'}`,
    `Locality / Landmark: ${locality.trim() || '[Add locality and public landmark]'}`,
    `Supply Point Type: ${sourceTypeLabel || '[Add supply point type]'}`,
    `Date of supply / concern: ${observedDate || '[Add date]'}`,
  ];

  if (isReport) {
    lines.push(
      `Existing report / notice reference: ${existingReportRef.trim() || '[None yet — requesting latest dated report]'}`,
      '',
      'Request:',
      'Please share a copy of the latest available drinking-water laboratory test report(s) for the supply point above, including sample collection date, report date, parameters tested, units, test method, and issuing laboratory name.',
    );
  } else {
    lines.push(
      '',
      'Status label: SUSPECTED CONCERN — UNVERIFIED (no confirmed laboratory finding claimed).',
      `Observed details: ${observationNote.trim() || '[Describe colour, odour, leak, or reason for requesting a test without stating unverified contaminants as confirmed]'}`,
      '',
      'Request:',
      'Please inspect this public supply point, confirm whether a water-quality sample test can be scheduled, share applicable fees or bottle-collection instructions, and advise how I can receive the signed laboratory report.',
    );
  }

  lines.push(
    '',
    `Checklist items confirmed: ${locationChecks.length} of ${LOCATION_CHECKLIST.length} location details; ${followUpChecks.length} of ${(isReport ? PATHWAYS.access_report : PATHWAYS.request_test).followUpChecklist.length} follow-up steps.`,
    'Privacy reminder: Remove personal ID numbers, phone numbers, or medical details before sharing publicly.',
  );

  return lines.join('\n');
}
