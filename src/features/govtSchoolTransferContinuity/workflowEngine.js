/**
 * @file workflowEngine.js
 * @description Deterministic jurisdiction-aware workflow engine resolving Central,
 * State/UT, District/Block, and Local-Body pathways, tailored document checklists,
 * process stages, escalation matrices, and data-quality alerts (#6898).
 */

import {
  BOARD_TRANSITION_OPTIONS,
  CONTINUITY_FLAG_OPTIONS,
  GRADE_STAGE_OPTIONS,
  LOCAL_BODY_TYPE_OPTIONS,
  OFFICIAL_SOURCE_RECORDS,
  SCHOOL_MANAGEMENT_OPTIONS,
  TC_STATUS_OPTIONS,
  TRANSFER_SCOPE_OPTIONS,
  getStateProfile,
} from './catalog.js';
import {
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_META,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUSES,
  computeFreshnessStatus,
  validateWorkflowInput,
} from './schemas.js';

function findOptionLabel(options, id, fallback = 'Not selected') {
  return options.find((opt) => opt.id === id)?.label || fallback;
}

export function enrichSourceRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record) return null;
  return {
    ...record,
    freshness: computeFreshnessStatus(record, referenceDate),
  };
}

function getSourceMap(sourceRecords, referenceDate) {
  const map = new Map();
  for (const record of sourceRecords) {
    if (record && record.id) {
      map.set(record.id, enrichSourceRecord(record, referenceDate));
    }
  }
  return map;
}

function pickSource(sourceMap, id) {
  return sourceMap.get(id) || null;
}

function buildAuthorityChain({ input, originProfile, destinationProfile, sourceMap, referenceDate }) {
  const isInterState = input.transferScope === 'inter_state';

  let centralSource = pickSource(sourceMap, 'central-udise-plus');
  let centralName = 'Ministry of Education (DSEL) / UDISE+';
  let centralRole =
    'National student progression tracking (UDISE+), DigiLocker Rule 9A framework, and Samagra Shiksha continuity policy.';

  if (input.schoolManagement === 'kvs') {
    centralSource = pickSource(sourceMap, 'central-kvs');
    centralName = 'Kendriya Vidyalaya Sangathan (KVS) & CBSE';
    centralRole =
      'Central autonomous school network governing KV-to-KV station transfers, admission priority rules, and CBSE affiliation records.';
  } else if (input.schoolManagement === 'nvs') {
    centralSource = pickSource(sourceMap, 'central-nvs-unavailable');
    centralName = 'Navodaya Vidyalaya Samiti (NVS)';
    centralRole =
      'Residential central school system with separate transfer and migration procedures — verify directly with JNV Principal / Regional Office.';
  } else if (input.schoolManagement === 'open_school') {
    centralSource = pickSource(sourceMap, 'central-nios');
    centralName = 'National Institute of Open Schooling (NIOS)';
    centralRole =
      'Open-schooling bridge pathways, credit transfer rules, and dual exam-cycle enrolments.';
  } else if (input.gradeStage === 'elementary_1_8') {
    centralSource = pickSource(sourceMap, 'central-rte-sec5');
    centralName = 'Ministry of Education (DSEL) — RTE Act 2009 Sec. 5(3)';
    centralRole =
      'Statutory elementary-education right (Classes I–VIII) against delaying or denying admission solely for lack of a Transfer Certificate.';
  }

  const originStateSource = pickSource(sourceMap, originProfile.primarySourceId);
  const destStateSource = isInterState
    ? pickSource(sourceMap, destinationProfile.primarySourceId)
    : originStateSource;

  const stateRole = isInterState
    ? `Separate authorities apply: Origin (${originProfile.state}: ${originProfile.departmentName}) releases records; Destination (${destinationProfile.state}: ${destinationProfile.departmentName}) governs incoming equivalence, language bridge, and enrolment.`
    : `${originProfile.departmentName} governs state circulars, academic calendar, EMIS transfer release, and board equivalence.`;

  const deoSource = pickSource(sourceMap, 'district-deo-office');
  const brcSource = pickSource(sourceMap, 'district-brc-block');
  const districtSource = input.gradeStage === 'elementary_1_8' ? brcSource : deoSource;

  const localBodyInfo = LOCAL_BODY_TYPE_OPTIONS.find((item) => item.id === input.localBodyType);
  let localBodySource = pickSource(sourceMap, 'local-smc-notice');
  let localBodyName = 'School Head-Teacher & School Management Committee (SMC)';
  let localBodyRole =
    'Frontline intake of written TC request, dated acknowledgement, attendance/record verification, and catchment-seat information.';

  if (input.schoolManagement === 'local_body') {
    if (input.localBodyType === 'zilla_parishad_panchayat') {
      localBodySource = pickSource(sourceMap, 'local-zp-panchayat');
      localBodyName = localBodyInfo?.label || 'Zilla Parishad / Panchayat Samiti';
      localBodyRole =
        'Rural local-body school governance coordinating attendance registers, meal/textbook records, and BEO handoff.';
    } else if (input.localBodyType === 'municipal_corp' || input.localBodyType === 'municipality_town') {
      localBodySource = pickSource(sourceMap, 'local-municipal-edu');
      localBodyName = localBodyInfo?.label || 'Municipal Education Department';
      localBodyRole =
        'Urban local-body education wing managing ward-level catchment mapping, primary/middle transfers, and separate municipal notices.';
    } else {
      localBodySource = pickSource(sourceMap, 'local-municipal-edu');
      localBodyName = localBodyInfo?.label || 'Cantonment / Autonomous Local Body';
      localBodyRole =
        'Confirm distinct local-body bylaws and whether State/DEO countersignature is required for outbound records.';
    }
  }

  return [
    {
      level: AUTHORITY_LEVELS.CENTRAL,
      levelLabel: AUTHORITY_LEVEL_META[AUTHORITY_LEVELS.CENTRAL].label,
      authorityName: centralName,
      roleSummary: centralRole,
      primarySource: centralSource,
      freshness: centralSource?.freshness || computeFreshnessStatus(null, referenceDate),
      applicableGeography: centralSource?.applicableGeography || 'All India',
    },
    {
      level: AUTHORITY_LEVELS.STATE,
      levelLabel: AUTHORITY_LEVEL_META[AUTHORITY_LEVELS.STATE].label,
      authorityName: isInterState
        ? `${originProfile.state} → ${destinationProfile.state}`
        : originProfile.departmentName,
      roleSummary: stateRole,
      primarySource: destStateSource,
      secondarySource: isInterState ? originStateSource : null,
      originProfile,
      destinationProfile: isInterState ? destinationProfile : null,
      freshness: destStateSource?.freshness || computeFreshnessStatus(null, referenceDate),
      applicableGeography: isInterState
        ? `${originProfile.state} (origin) and ${destinationProfile.state} (destination)`
        : originProfile.state,
    },
    {
      level: AUTHORITY_LEVELS.DISTRICT,
      levelLabel: AUTHORITY_LEVEL_META[AUTHORITY_LEVELS.DISTRICT].label,
      authorityName: isInterState
        ? 'Origin & Destination DEO / BEO Offices'
        : input.transferScope === 'inter_district'
          ? 'Sending & Receiving DEO / BEO Offices'
          : 'District Education Officer (DEO) & BEO / BRC',
      roleSummary: isInterState
        ? 'Coordinate countersignature (if required by State rules), board nodal checks, and unresolved release delays across both districts.'
        : 'Seat-placement guidance, cluster/block EMIS release bottlenecks, and formal written escalation above the school head.',
      primarySource: districtSource,
      secondarySource: districtSource === brcSource ? deoSource : brcSource,
      freshness: districtSource?.freshness || computeFreshnessStatus(null, referenceDate),
      applicableGeography: isInterState
        ? `Origin district (${originProfile.state}) & destination district (${destinationProfile.state})`
        : `${originProfile.state} — local district/block`,
    },
    {
      level: AUTHORITY_LEVELS.LOCAL_BODY,
      levelLabel: AUTHORITY_LEVEL_META[AUTHORITY_LEVELS.LOCAL_BODY].label,
      authorityName: localBodyName,
      roleSummary: localBodyRole,
      primarySource: localBodySource,
      freshness: localBodySource?.freshness || computeFreshnessStatus(null, referenceDate),
      applicableGeography:
        input.schoolManagement === 'local_body'
          ? `Local body boundary (${localBodyInfo?.label || 'verify locally'})`
          : 'Individual school & catchment zone',
    },
  ];
}

function buildDocuments({ input, originProfile, destinationProfile, sourceMap, referenceDate }) {
  const isInterState = input.transferScope === 'inter_state';
  const isBoardStage = input.gradeStage !== 'elementary_1_8';
  const flags = new Set(Array.isArray(input.continuityFlags) ? input.continuityFlags : []);

  const makeDoc = (doc) => {
    const src = pickSource(sourceMap, doc.sourceId);
    return {
      ...doc,
      source: src,
      freshness: src?.freshness || computeFreshnessStatus(null, referenceDate),
      applicableGeography: doc.applicableGeography || src?.applicableGeography || 'Confirm locally',
    };
  };

  const docs = [
    makeDoc({
      id: 'doc-written-tc-request',
      title: 'Written TC / Leaving Certificate Request & Dated Acknowledgement',
      requirementLevel: 'required',
      issuingAuthority: 'Parent / Guardian → Current School Head-Teacher',
      sourceId:
        input.gradeStage === 'elementary_1_8' ? 'central-rte-sec5' : 'local-smc-notice',
      whyNeeded:
        'Creates a verifiable request date in case issuance is delayed, withheld, or needed to request provisional admission.',
      privacyTip: 'Keep the stamped copy offline; never upload child identity numbers to public sites.',
    }),
    makeDoc({
      id: 'doc-tc-original',
      title:
        input.tcStatus === 'lost_duplicate'
          ? 'Duplicate Transfer Certificate / School Leaving Certificate'
          : 'Original Transfer Certificate (TC) / School Leaving Certificate',
      requirementLevel:
        input.gradeStage === 'elementary_1_8' && input.tcStatus !== 'available'
          ? 'conditional'
          : 'required',
      issuingAuthority: 'Previous School Head-Teacher (countersignature if State requires)',
      sourceId: isInterState ? 'central-udise-tc-conflict' : 'central-udise-plus',
      whyNeeded:
        input.gradeStage === 'elementary_1_8'
          ? 'Standard admission record; however, lack of a TC alone cannot bar admission in covered Classes I–VIII under RTE Sec. 5(3).'
          : 'Core enrolment record confirming grade completed, promotion status, and leaving date.',
      privacyTip: 'Ask for a signed receipt before handing over any original certificate.',
    }),
    makeDoc({
      id: 'doc-udise-release-confirmation',
      title: 'Digital Progression / UDISE+ (or State EMIS) Release Confirmation',
      requirementLevel: 'recommended',
      issuingAuthority: 'Current School Admin / Receiving School Admin',
      sourceId: 'central-udise-plus',
      whyNeeded:
        'Prevents duplicate-enrolment blocks when the new school tries to import the student profile on UDISE+ or the State EMIS portal.',
      privacyTip: 'Share PEN/APAAR identifiers only directly with authorised school staff — never in this app.',
    }),
    makeDoc({
      id: 'doc-progress-card',
      title: 'Previous Class Progress Card / Report Sheet (or DigiLocker Issued Copy)',
      requirementLevel: isBoardStage ? 'required' : 'recommended',
      issuingAuthority: 'Previous School / Concerned Education Board',
      sourceId: 'central-digilocker-rule9a',
      whyNeeded:
        'Helps the receiving school confirm grade placement, attendance, medium of instruction, and subject continuity.',
      privacyTip: 'Issuer-pushed DigiLocker documents carry Rule 9A parity; plain photo scans may not.',
    }),
    makeDoc({
      id: 'doc-age-residence-proof',
      title: 'Residence / Age Proof (Only as Published by Target Authority)',
      requirementLevel: 'verify_locally',
      issuingAuthority: 'Local Civic Authority / Issuing Department',
      sourceId: input.schoolManagement === 'local_body' ? 'local-municipal-edu' : 'district-deo-office',
      whyNeeded:
        'Used for catchment verification or age-appropriate placement where published State/local rules ask for it.',
      privacyTip: 'Confirm minimum accepted documents first; do not submit unnecessary identity scans.',
    }),
  ];

  if (
    isInterState ||
    input.boardTransition === 'inter_board_state_to_state' ||
    input.boardTransition === 'state_to_central' ||
    input.boardTransition === 'central_to_state'
  ) {
    docs.push(
      makeDoc({
        id: 'doc-countersign-migration',
        title: isBoardStage
          ? 'Board Migration Certificate & Eligibility / Subject Equivalence Note'
          : 'DEO Countersignature Inquiry (Only If Required by Receiving State)',
        requirementLevel: 'conditional',
        issuingAuthority: isBoardStage
          ? 'Outgoing Education Board / Receiving State Board'
          : `DEO — ${originProfile.state} / ${destinationProfile.state}`,
        sourceId:
          originProfile.state === 'Maharashtra' || destinationProfile.state === 'Maharashtra'
            ? 'state-mh-countersign-conflict'
            : input.schoolManagement === 'kvs' || input.boardTransition === 'state_to_central'
              ? 'central-cbse-byelaws'
              : destinationProfile.primarySourceId,
        whyNeeded:
          'Confirms cross-state or cross-board validity, language transitions, and stream/subject mapping before final registration.',
        privacyTip: 'Ask the receiving school for a written checklist specifying whether countersignature is actually mandatory.',
      }),
    );
  }

  if (input.schoolManagement === 'kvs') {
    docs.push(
      makeDoc({
        id: 'doc-kvs-transfer-packet',
        title: 'KVS Station Transfer / Service Certificate Evidence (if applicable)',
        requirementLevel: 'conditional',
        issuingAuthority: 'Parent Employing Office / Kendriya Vidyalaya',
        sourceId: 'central-kvs',
        whyNeeded: 'Confirm latest KVS admission & transfer priority rules published on kvs.gov.in.',
        privacyTip: 'Do not enter employment IDs or personal contact records in this browser tool.',
      }),
    );
  }

  if (input.schoolManagement === 'nvs') {
    docs.push(
      makeDoc({
        id: 'doc-nvs-local-confirm',
        title: 'NVS Regional Office Written Transfer Checklist',
        requirementLevel: 'verify_locally',
        issuingAuthority: 'Navodaya Vidyalaya Samiti Regional Office',
        sourceId: 'central-nvs-unavailable',
        whyNeeded: 'Direct NVS circular is unavailable in this catalog; obtain current requirements from the JNV Principal.',
        privacyTip: 'Confirm seat availability and hostel clearance rules directly.',
      }),
    );
  }

  if (input.schoolManagement === 'open_school' || input.boardTransition === 'open_school_bridge') {
    docs.push(
      makeDoc({
        id: 'doc-nios-credit-transfer',
        title: 'Open-Schooling Admission Block & Credit Transfer Checklist',
        requirementLevel: 'conditional',
        issuingAuthority: 'NIOS / State Open School',
        sourceId: 'central-nios',
        whyNeeded: 'Checks whether prior completed subjects transfer cleanly across dual exam cycles.',
        privacyTip: 'Verify receiving-board recognition if returning to regular schooling later.',
      }),
    );
  }

  if (input.tcStatus === 'lost_duplicate') {
    docs.push(
      makeDoc({
        id: 'doc-duplicate-tc-bundle',
        title: 'Duplicate TC Application & Written Loss Declaration (Confirm Local Format)',
        requirementLevel: 'conditional',
        issuingAuthority: 'Original Issuing School / District Board Office',
        sourceId: destinationProfile.boardSourceId || 'district-deo-office',
        whyNeeded: 'Replaces a lost or damaged original certificate using the office-prescribed duplicate procedure.',
        privacyTip: 'Never share FIR/affidavit copies on public forums; check exact fee and timeline only on official counters.',
      }),
    );
  }

  if (flags.has('cwsn_inclusive')) {
    docs.push(
      makeDoc({
        id: 'doc-cwsn-continuity',
        title: 'Inclusive Education / Accommodation Summary (Private Handover Only)',
        requirementLevel: 'recommended',
        issuingAuthority: 'Current School Special Educator / District Inclusive Desk',
        sourceId: 'central-samagra-shiksha',
        whyNeeded:
          'Helps the receiving school arrange classroom accessibility, exam accommodations, or therapy continuity without delay.',
        privacyTip: 'Carry medical/disability records strictly offline to the authorised desk only.',
      }),
    );
  }

  if (flags.has('migrant_household')) {
    docs.push(
      makeDoc({
        id: 'doc-migrant-continuity',
        title: 'Temporary / Seasonal Relocation Note for Continuous Enrolment',
        requirementLevel: 'recommended',
        issuingAuthority: 'Parent / Receiving BRC or SMC',
        sourceId: 'central-samagra-shiksha',
        whyNeeded:
          'Documents mid-year family movement so the school/BRC can assess bridge or seasonal-hostel continuity options.',
        privacyTip: 'Share only general relocation period and destination block — never employer credentials.',
      }),
    );
  }

  if (flags.has('benefits_continuity')) {
    docs.push(
      makeDoc({
        id: 'doc-benefits-reverify',
        title: 'Scholarship, Textbook/Uniform, MDM & Hostel Re-Verification Note',
        requirementLevel: 'verify_locally',
        issuingAuthority: 'Receiving School / Block Office / State Portal',
        sourceId: destinationProfile.primarySourceId,
        whyNeeded:
          'Welfare entitlements do not always transfer automatically across schools or States; check new cut-off dates.',
        privacyTip: 'Never enter bank account or IFSC numbers in this tool.',
      }),
    );
  }

  if (flags.has('record_mismatch')) {
    docs.push(
      makeDoc({
        id: 'doc-record-correction-bundle',
        title: 'Consistent Supporting Proof for Name / Spelling / DOB Alignment',
        requirementLevel: 'conditional',
        issuingAuthority: 'Issuing School / Concerned Board / Civil Registrar',
        sourceId: isBoardStage ? 'central-cbse-byelaws' : 'district-deo-office',
        whyNeeded:
          'Flag mismatches before board registration or final leaving-certificate issuance to prevent downstream delays.',
        privacyTip: 'Verify exact amendment rules and fees directly on the board/department portal.',
      }),
    );
  }

  if (flags.has('mid_session_move')) {
    docs.push(
      makeDoc({
        id: 'doc-mid-session-assessment',
        title: 'Mid-Session Attendance & Internal Assessment Summary',
        requirementLevel: 'recommended',
        issuingAuthority: 'Previous School',
        sourceId: 'central-udise-plus',
        whyNeeded:
          'Helps the receiving school reconcile attendance requirements and formative/internal assessments mid-year.',
        privacyTip: 'Request sealed or stamped summary directly from the class teacher / Head-Teacher.',
      }),
    );
  }

  return docs;
}

function buildStages({ input, originProfile, destinationProfile, sourceMap, referenceDate }) {
  const isInterState = input.transferScope === 'inter_state';
  const isElementary = input.gradeStage === 'elementary_1_8';

  const makeStage = (stage) => {
    const src = pickSource(sourceMap, stage.sourceId);
    return {
      ...stage,
      source: src,
      freshness: src?.freshness || computeFreshnessStatus(null, referenceDate),
    };
  };

  return [
    makeStage({
      id: 'stage-1-jurisdiction',
      stepNumber: 1,
      title: 'Confirm Authority Ownership & Active Circulars',
      authorityName: `${originProfile.departmentName}${isInterState ? ` & ${destinationProfile.departmentName}` : ''}`,
      sourceId: destinationProfile.primarySourceId,
      entryCheck: 'Identify whether sending and receiving schools are State, Municipal, ZP/Panchayat, Aided, KVS, NVS, or Open School.',
      exitEvidence: 'Written note of which office oversees admission, academic calendar, and transfer circulars.',
      statusLabel: 'Pre-Request',
    }),
    makeStage({
      id: 'stage-2-written-request',
      stepNumber: 2,
      title: 'Submit Written Request & Obtain Dated Receipt',
      authorityName: 'Current School Head-Teacher / SMC Desk',
      sourceId: isElementary ? 'central-rte-sec5' : 'local-smc-notice',
      entryCheck: 'Submit a concise written request for TC / Leaving Certificate and digital profile release.',
      exitEvidence: 'Stamped/signed acknowledgement showing the submission date and reference number (if issued).',
      statusLabel: 'TC Requested / Pending Release',
    }),
    makeStage({
      id: 'stage-3-tc-and-emis',
      stepNumber: 3,
      title: 'Collect Certificate & Confirm Digital Record Release',
      authorityName: 'Current School Admin (UDISE+ / State EMIS)',
      sourceId: 'central-udise-tc-conflict',
      entryCheck: 'Check spelling, grade completed, promotion status, and confirm student record release status inside the official system.',
      exitEvidence: 'Issued TC/LC (or duplicate status) plus confirmation that online progression release is complete.',
      statusLabel: 'Issued / Pending Import',
    }),
    makeStage({
      id: 'stage-4-cross-jurisdiction',
      stepNumber: 4,
      title: isInterState
        ? 'Check Countersignature, Migration & Language Equivalence'
        : 'Confirm District Placement & Subject Continuity',
      authorityName: isInterState
        ? `Origin & Destination DEO / Board Nodal Desk`
        : 'Receiving School & BEO / DEO Desk',
      sourceId:
        isInterState && (originProfile.state === 'Maharashtra' || destinationProfile.state === 'Maharashtra')
          ? 'state-mh-countersign-conflict'
          : isInterState
            ? 'district-deo-office'
            : 'district-brc-block',
      entryCheck: isInterState
        ? 'Ask the destination school in writing whether DEO countersignature, migration certificate, or DigiLocker copy is required.'
        : 'Verify seat capacity, subject combination, and local catchment guidance.',
      exitEvidence: 'Written confirmation of accepted document set and any pending equivalence/bridge action.',
      statusLabel: isElementary ? 'Provisional / Bridge Eligible' : 'Board Check Pending',
    }),
    makeStage({
      id: 'stage-5-enrolment',
      stepNumber: 5,
      title: 'Complete Enrolment & Reconcile Support Records',
      authorityName: 'Receiving School Admin & Local Body / BRC',
      sourceId: isElementary ? 'central-samagra-shiksha' : 'central-digilocker-rule9a',
      entryCheck: 'Confirm student record import, admission entry, and separate follow-up for CWSN/scholarship/MDM/hostel continuity.',
      exitEvidence: 'Written enrolment confirmation stored privately offline (never shared publicly).',
      statusLabel: 'Completed / Reconciled',
    }),
  ];
}

function buildEscalations({ input, originProfile, destinationProfile, sourceMap, referenceDate }) {
  const isCentralSystem =
    input.schoolManagement === 'kvs' ||
    input.schoolManagement === 'nvs' ||
    input.schoolManagement === 'open_school';
  const isElementary = input.gradeStage === 'elementary_1_8';

  const makeStep = (step) => {
    const src = pickSource(sourceMap, step.sourceId);
    return {
      ...step,
      source: src,
      freshness: src?.freshness || computeFreshnessStatus(null, referenceDate),
    };
  };

  const steps = [
    makeStep({
      tier: 1,
      levelLabel: 'Step 1 · School Level',
      authorityName: 'Head-Teacher / Principal & School Management Committee (SMC)',
      whenToUse: 'TC request unanswered, informal refusal, or record spelling correction needed.',
      action: 'Submit a polite dated written follow-up and request any refusal or pending condition in writing.',
      sourceId: 'local-smc-notice',
    }),
    makeStep({
      tier: 2,
      levelLabel: 'Step 2 · Local Body / Block',
      authorityName:
        input.schoolManagement === 'local_body' &&
        (input.localBodyType === 'municipal_corp' || input.localBodyType === 'municipality_town')
          ? 'Municipal Education Wing & BEO'
          : 'Block Education Officer (BEO / BRC) / Zilla Parishad Education Desk',
      whenToUse: 'School-level follow-up stalls, UDISE+/EMIS release is stuck, or no seat guidance is given.',
      action: 'Carry your dated acknowledgement copy and request written direction or cluster placement information.',
      sourceId:
        input.schoolManagement === 'local_body' &&
        (input.localBodyType === 'municipal_corp' || input.localBodyType === 'municipality_town')
          ? 'local-municipal-edu'
          : 'district-brc-block',
    }),
    makeStep({
      tier: 3,
      levelLabel: 'Step 3 · District Level',
      authorityName: 'District Education Officer (DEO) / DIOS / BSA',
      whenToUse: 'Inter-district/inter-state countersignature bottleneck, delayed TC, or unresolved block response.',
      action: 'File a written representation attaching non-sensitive acknowledgement dates; request a diary/receipt number.',
      sourceId: 'district-deo-office',
    }),
  ];

  if (isCentralSystem) {
    steps.push(
      makeStep({
        tier: 4,
        levelLabel: 'Step 4 · Central Authority / CPGRAMS / RTI',
        authorityName:
          input.schoolManagement === 'kvs'
            ? 'KVS Regional Office / CPGRAMS'
            : input.schoolManagement === 'nvs'
              ? 'NVS Regional Office / CPGRAMS'
              : 'NIOS Regional Centre / CPGRAMS',
        whenToUse: 'Central-system school transfer remains unresolved after written escalation to the Principal/Regional Office.',
        action: 'File on CPGRAMS (pgportal.gov.in) or seek active policy copies through Central RTI Online (rtionline.gov.in).',
        sourceId: 'central-cpgrams',
      }),
    );
  } else {
    steps.push(
      makeStep({
        tier: 4,
        levelLabel: 'Step 4 · State Department / State RTI',
        authorityName: `${originProfile.state}${destinationProfile && destinationProfile.state !== originProfile.state ? ` / ${destinationProfile.state}` : ''} Education Department`,
        whenToUse: 'District office does not resolve the complaint or you need the operative circular copy.',
        action: 'Use the State grievance portal or State RTI channel (CPGRAMS generally covers central bodies, not State-board schools).',
        sourceId: originProfile.rtiSourceId || originProfile.primarySourceId,
      }),
    );
  }

  if (isElementary) {
    steps.push(
      makeStep({
        tier: 5,
        levelLabel: 'Step 5 · Child Rights Oversight (Classes I–VIII)',
        authorityName: 'NCPCR e-Baal Nidan / Concerned State Commission (SCPCR)',
        whenToUse:
          'Elementary school (Classes I–VIII) denies or delays admission specifically for lack of a Transfer Certificate despite written proof.',
        action:
          'Document the written refusal date and school details (keep child personal identifiers private). Not for immediate physical emergencies.',
        sourceId: 'central-ncpcr',
      }),
    );
  }

  return steps;
}

function buildStatusAdvisory(input) {
  if (input.tcStatus === 'withheld' && input.gradeStage === 'elementary_1_8') {
    return {
      tone: 'danger',
      title: 'Withheld TC — Elementary (Classes I–VIII) Statutory Context',
      body: 'Under RTE Act 2009 Section 5(3), covered elementary schools cannot delay or deny admission solely because a TC is delayed or withheld. Obtain written refusal details and contact the BEO/DEO or NCPCR/SCPCR if unresolved. This is informational guidance, not legal advice.',
    };
  }
  if (input.tcStatus === 'withheld') {
    return {
      tone: 'warn',
      title: 'Withheld TC — Secondary / Senior Secondary Context',
      body: 'RTE Section 5(3) applies strictly to Classes I–VIII. For Classes IX–XII, request the exact written reason for withholding and cite applicable State/board bye-laws when approaching the DEO, board regional office, or State grievance desk.',
    };
  }
  if (input.tcStatus === 'delayed') {
    return {
      tone: 'warn',
      title: 'Delayed TC — Preserve Dated Proof',
      body: 'Follow up in writing referencing your original acknowledgement date, check whether UDISE+/State EMIS release is pending, and escalate sequentially via SMC → BEO → DEO.',
    };
  }
  if (input.tcStatus === 'lost_duplicate') {
    return {
      tone: 'info',
      title: 'Lost or Damaged TC — Duplicate Process',
      body: 'Do not rely on informal photocopies alone. Confirm the issuing school or board office’s published duplicate-certificate requirements and any fee directly at the official counter.',
    };
  }
  if (input.tcStatus === 'available') {
    return {
      tone: 'ok',
      title: 'TC Available — Check Digital Release & Countersignature',
      body: 'Even with a physical TC in hand, ask the receiving school to verify digital progression release (UDISE+/EMIS) and confirm in writing whether countersignature or board migration applies.',
    };
  }
  return {
    tone: 'info',
    title: 'Pre-Request Stage — Start With a Written Acknowledgement',
    body: 'Before withdrawing the student, verify receiving-school seat availability and submit a dated written TC request at the current school.',
  };
}

function collectDataQualityAlerts({ authorityChain, documents, stages, originProfile, destinationProfile, input }) {
  const seen = new Set();
  const alerts = [];

  const pushAlert = (key, severity, title, detail, sourceId = null) => {
    if (seen.has(key)) return;
    seen.add(key);
    alerts.push({ id: key, severity, title, detail, sourceId });
  };

  if (!originProfile.mapped) {
    pushAlert(
      `unmapped-origin-${originProfile.state}`,
      'warn',
      `State-specific circular not yet indexed: ${originProfile.state}`,
      'Verify latest transfer circulars and EMIS portal directly through services.india.gov.in and your District Education Officer.',
      'state-other-ut-gap',
    );
  }
  if (destinationProfile && !destinationProfile.mapped) {
    pushAlert(
      `unmapped-dest-${destinationProfile.state}`,
      'warn',
      `Destination state circular not yet indexed: ${destinationProfile.state}`,
      'Verify incoming equivalence, language bridge, and admission deadlines directly with the destination State department/DEO.',
      'state-other-ut-gap',
    );
  }

  const allSources = [
    ...authorityChain.flatMap((t) => [t.primarySource, t.secondarySource]),
    ...documents.map((d) => d.source),
    ...stages.map((s) => s.source),
  ].filter(Boolean);

  for (const src of allSources) {
    const f = src.freshness;
    if (f.id === FRESHNESS_STATUSES.CONFLICTING) {
      pushAlert(`conflict-${src.id}`, 'danger', `Conflicting guidance: ${src.title}`, f.summary, src.id);
    } else if (f.id === FRESHNESS_STATUSES.STALE) {
      pushAlert(`stale-${src.id}`, 'warn', `Outdated source: ${src.title}`, f.summary, src.id);
    } else if (f.id === FRESHNESS_STATUSES.UNAVAILABLE) {
      pushAlert(`unavail-${src.id}`, 'info', `Direct source unavailable: ${src.title}`, f.summary, src.id);
    } else if (f.id === FRESHNESS_STATUSES.INCOMPLETE) {
      pushAlert(`incomp-${src.id}`, 'warn', `Incomplete metadata: ${src.title}`, f.summary, src.id);
    }
  }

  if (input.transferScope === 'inter_state' && input.gradeStage === 'elementary_1_8') {
    pushAlert(
      'scope-boundary-note',
      'info',
      'Separate origin and destination rules apply',
      'Central RTE Section 5(3) protects elementary transfer rights, while State calendars, local-body rules, and EMIS portals remain separate.',
      'central-rte-sec5',
    );
  }

  return alerts;
}

export function evaluateTransferWorkflow(
  rawInput,
  { sourceRecords = OFFICIAL_SOURCE_RECORDS, referenceDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const input = {
    transferScope: 'inter_state',
    originState: 'Maharashtra',
    destinationState: 'Karnataka',
    schoolManagement: 'state_govt',
    localBodyType: 'municipal_corp',
    gradeStage: 'elementary_1_8',
    tcStatus: 'not_requested',
    boardTransition: 'inter_board_state_to_state',
    continuityFlags: [],
    ...(rawInput && typeof rawInput === 'object' ? rawInput : {}),
  };

  if (input.transferScope !== 'inter_state') {
    input.destinationState = input.originState;
  }

  const validation = validateWorkflowInput(input);
  const sourceMap = getSourceMap(sourceRecords, referenceDate);
  const originProfile = getStateProfile(input.originState);
  const destinationProfile =
    input.transferScope === 'inter_state' ? getStateProfile(input.destinationState) : null;

  const authorityChain = buildAuthorityChain({
    input,
    originProfile,
    destinationProfile,
    sourceMap,
    referenceDate,
  });
  const documents = buildDocuments({
    input,
    originProfile,
    destinationProfile: destinationProfile || originProfile,
    sourceMap,
    referenceDate,
  });
  const stages = buildStages({
    input,
    originProfile,
    destinationProfile: destinationProfile || originProfile,
    sourceMap,
    referenceDate,
  });
  const escalations = buildEscalations({
    input,
    originProfile,
    destinationProfile,
    sourceMap,
    referenceDate,
  });
  const statusAdvisory = buildStatusAdvisory(input);
  const dataQualityAlerts = collectDataQualityAlerts({
    authorityChain,
    documents,
    stages,
    originProfile,
    destinationProfile,
    input,
  });

  return {
    input,
    validation,
    referenceDate,
    scopeLabel: findOptionLabel(TRANSFER_SCOPE_OPTIONS, input.transferScope),
    managementLabel: findOptionLabel(SCHOOL_MANAGEMENT_OPTIONS, input.schoolManagement),
    localBodyLabel:
      input.schoolManagement === 'local_body'
        ? findOptionLabel(LOCAL_BODY_TYPE_OPTIONS, input.localBodyType)
        : null,
    stageLabel: findOptionLabel(GRADE_STAGE_OPTIONS, input.gradeStage),
    tcStatusLabel: findOptionLabel(TC_STATUS_OPTIONS, input.tcStatus),
    boardTransitionLabel: findOptionLabel(BOARD_TRANSITION_OPTIONS, input.boardTransition),
    activeFlags: (Array.isArray(input.continuityFlags) ? input.continuityFlags : []).map((flagId) => ({
      id: flagId,
      label: findOptionLabel(CONTINUITY_FLAG_OPTIONS, flagId, flagId),
    })),
    originProfile,
    destinationProfile,
    authorityChain,
    documents,
    stages,
    escalations,
    statusAdvisory,
    dataQualityAlerts,
  };
}

export function filterSourceRegistry(
  records = OFFICIAL_SOURCE_RECORDS,
  { query = '', authorityLevel = 'all', freshnessStatus = 'all', stateFilter = 'all' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const q = String(query || '').trim().toLowerCase();

  return records
    .map((rec) => enrichSourceRecord(rec, referenceDate))
    .filter((rec) => {
      if (!rec) return false;
      if (authorityLevel !== 'all' && rec.authorityLevel !== authorityLevel) return false;
      if (freshnessStatus !== 'all' && rec.freshness.id !== freshnessStatus) return false;
      if (stateFilter !== 'all') {
        const states = Array.isArray(rec.states) ? rec.states : [];
        const matchesState =
          states.includes('ALL') ||
          states.includes(stateFilter) ||
          (stateFilter === 'OTHER' && states.includes('OTHER'));
        if (!matchesState) return false;
      }
      if (q) {
        const haystack = [
          rec.title,
          rec.issuingAuthority,
          rec.applicableGeography,
          rec.ruleVersion,
          rec.summary,
          rec.caveat,
          ...(Array.isArray(rec.states) ? rec.states : []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}
