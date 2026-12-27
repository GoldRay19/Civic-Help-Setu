import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  EDITORIAL_GUIDES_BY_INSTITUTION,
  REPRODUCTION_ATTRIBUTION_GUIDE,
  SHARED_EDITORIAL_DISCLAIMERS,
} from './editorialGuides.js';
import {
  APPLICATION_STAGES,
  DEFAULT_AS_OF_DATE,
  REPRODUCTION_USE_TYPES,
  VERIFICATION_STATUSES,
  assertNoRestrictedLocationDisclosure,
  evaluateDateFreshness,
  flagContactAndLinkIssues,
  isValidAcknowledgementRef,
  neutralizeCsvCell,
  parseIsoDate,
  redactSensitiveText,
  validateSourceRecord,
} from './schemas.js';
import { INSTITUTION_PROFILES, SOURCE_RECORDS } from './sourceRecords.js';

export const METADATA_ERROR_CATEGORIES = Object.freeze([
  { id: 'incorrect_title_or_date', label: 'Incorrect title, artist, or period/date' },
  { id: 'wrong_accession_id', label: 'Wrong or mismatched accession / call number' },
  { id: 'broken_catalogue_link', label: 'Broken digital catalogue link or missing image' },
  { id: 'attribution_credit_error', label: 'Incorrect rights or attribution credit line' },
  { id: 'accessibility_metadata_gap', label: 'Missing alt-text, transcript, or language tag' },
  { id: 'other_public_error', label: 'Other error in public catalogue metadata' },
]);

/**
 * Joins authoritative source records and separate editorial guides onto each institution
 * while preserving explicit source/editorial separation and computing validation flags.
 */
export function buildInstitutionCatalog({
  institutions = INSTITUTION_PROFILES,
  sourceRecords = SOURCE_RECORDS,
  editorialGuides = EDITORIAL_GUIDES_BY_INSTITUTION,
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const safeInstitutions = Array.isArray(institutions) ? institutions : [];
  const safeRecords = Array.isArray(sourceRecords) ? sourceRecords : [];

  return safeInstitutions.map((institution) => {
    const records = safeRecords
      .filter((r) => r && r.institutionId === institution.id)
      .map((record) => {
        const validation = validateSourceRecord(record, asOfDate);
        const freshness = evaluateDateFreshness(record, asOfDate);
        const flags = flagContactAndLinkIssues(record);
        return {
          ...record,
          validation,
          freshness,
          flags,
        };
      });

    const activeRecords = records.filter(
      (r) => r.verificationStatus !== VERIFICATION_STATUSES.SUPERSEDED
    );
    const supersededRecords = records.filter(
      (r) => r.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED || Boolean(r.supersededBy)
    );
    const suspensionNotices = records.filter((r) => Boolean(r.suspensionNotice?.active));
    const flaggedIssues = records.flatMap((r) =>
      r.flags.map((flag) => ({
        ...flag,
        sourceRecordId: r.id,
        documentTitle: r.documentTitle,
      }))
    );

    const feeRecord =
      activeRecords.find((r) => r.feeDisclosure) ||
      records.find((r) => r.feeDisclosure) ||
      null;

    const hasStaleData = activeRecords.some(
      (r) => r.verificationStatus === VERIFICATION_STATUSES.STALE || r.freshness.isStale
    );
    const hasUnavailableSource = activeRecords.some(
      (r) => r.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE
    );
    const hasLinkOrContactFlag = flaggedIssues.some(
      (f) => f.severity === 'warning' || f.severity === 'error'
    );

    const primaryRecord =
      activeRecords.find((r) => r.recordType === 'access_policy') ||
      activeRecords[0] ||
      records[0] ||
      null;

    return {
      ...institution,
      sourceRecords: records,
      activeRecords,
      supersededRecords,
      suspensionNotices,
      flaggedIssues,
      feeDisclosure: feeRecord?.feeDisclosure || {
        status: 'refer_to_source',
        currency: 'INR',
        sourceDate: null,
        items: [],
        permittedPaymentChannels: [],
        note: 'Verify current fee schedules and permitted payment channels directly on the official institution website.',
      },
      primarySourceRecord: primaryRecord,
      editorialGuide: editorialGuides[institution.id] || null,
      statusSummary: {
        hasStaleData,
        hasUnavailableSource,
        hasSuspensionNotice: suspensionNotices.length > 0,
        hasSupersededHistory: supersededRecords.length > 0,
        hasLinkOrContactFlag,
        primaryFreshness: primaryRecord?.freshness || null,
      },
    };
  });
}

/**
 * Filters enriched institution catalog entries across user-selected facets.
 */
export function filterInstitutions(
  catalog,
  {
    query = '',
    jurisdictionLevel = 'all',
    collectionArea = 'all',
    issueFilter = 'all',
    accessTier = 'all',
  } = {}
) {
  if (!Array.isArray(catalog)) return [];
  const normalizedQuery = String(query || '').trim().toLowerCase();

  return catalog.filter((entry) => {
    if (jurisdictionLevel !== 'all' && entry.jurisdiction?.level !== jurisdictionLevel) {
      return false;
    }

    if (
      collectionArea !== 'all' &&
      !entry.collectionAreas?.some((area) =>
        area.toLowerCase().includes(String(collectionArea).toLowerCase())
      )
    ) {
      return false;
    }

    if (accessTier !== 'all' && !entry.accessTiersAvailable?.includes(accessTier)) {
      return false;
    }

    if (issueFilter === 'has_suspension' && !entry.statusSummary?.hasSuspensionNotice) {
      return false;
    }
    if (issueFilter === 'has_stale' && !entry.statusSummary?.hasStaleData) {
      return false;
    }
    if (
      issueFilter === 'has_link_or_contact_flag' &&
      !entry.statusSummary?.hasLinkOrContactFlag
    ) {
      return false;
    }
    if (issueFilter === 'has_superseded' && !entry.statusSummary?.hasSupersededHistory) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = [
        entry.name,
        entry.city,
        entry.state,
        entry.institutionType,
        entry.jurisdiction?.governingAuthority,
        ...(entry.collectionAreas || []),
        entry.editorialGuide?.publicCatalogueExplanation,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Lists unique simplified collection-area keywords for filter dropdowns.
 */
export function listCollectionAreaOptions(catalog) {
  const seen = new Set();
  for (const entry of catalog || []) {
    for (const area of entry.collectionAreas || []) {
      seen.add(area);
    }
  }
  return [...seen].sort((a, b) => a.localeCompare(b));
}

/**
 * Compares policies and access metadata across two institutions side by side.
 */
export function compareInstitutionPolicies(first, second) {
  if (!first || !second) {
    return { comparable: false, rows: [], differencesCount: 0 };
  }

  const rows = [
    {
      field: 'Jurisdiction level',
      firstValue: first.jurisdiction?.level === 'state' ? 'State Government' : 'Central Government',
      secondValue:
        second.jurisdiction?.level === 'state' ? 'State Government' : 'Central Government',
    },
    {
      field: 'Governing authority',
      firstValue: first.jurisdiction?.governingAuthority || 'Not recorded',
      secondValue: second.jurisdiction?.governingAuthority || 'Not recorded',
    },
    {
      field: 'Location (city / state)',
      firstValue: `${first.city}, ${first.state}`,
      secondValue: `${second.city}, ${second.state}`,
    },
    {
      field: 'Digital catalogue portal',
      firstValue: first.publicCatalogueLabel || first.digitalCatalogueUrl || 'Refer to official site',
      secondValue:
        second.publicCatalogueLabel || second.digitalCatalogueUrl || 'Refer to official site',
    },
    {
      field: 'Foreign researcher requirement',
      firstValue: first.foreignResearcherRequirement || 'Confirm on official portal',
      secondValue: second.foreignResearcherRequirement || 'Confirm on official portal',
    },
    {
      field: 'Active suspension / closure notice slot',
      firstValue: first.statusSummary?.hasSuspensionNotice
        ? 'Check flagged notice before travel'
        : 'No suspension notice flagged in this guide',
      secondValue: second.statusSummary?.hasSuspensionNotice
        ? 'Check flagged notice before travel'
        : 'No suspension notice flagged in this guide',
    },
    {
      field: 'Freshness status',
      firstValue: first.statusSummary?.primaryFreshness?.label || 'Unverified',
      secondValue: second.statusSummary?.primaryFreshness?.label || 'Unverified',
    },
    {
      field: 'Fee disclosure status',
      firstValue:
        first.feeDisclosure?.status === 'schedule_not_online'
          ? 'Not published online (request quotation)'
          : 'Refer to latest official notification',
      secondValue:
        second.feeDisclosure?.status === 'schedule_not_online'
          ? 'Not published online (request quotation)'
          : 'Refer to latest official notification',
    },
    {
      field: 'Superseded records tracked',
      firstValue: first.supersededRecords?.length
        ? `${first.supersededRecords.length} superseded record(s)`
        : 'None',
      secondValue: second.supersededRecords?.length
        ? `${second.supersededRecords.length} superseded record(s)`
        : 'None',
    },
  ].map((row) => ({
    ...row,
    differs: row.firstValue !== row.secondValue,
  }));

  return {
    comparable: true,
    firstInstitutionName: first.name,
    secondInstitutionName: second.name,
    rows,
    differencesCount: rows.filter((r) => r.differs).length,
  };
}

/**
 * Generates an actionable, institution-specific request checklist for research appointments
 * or image/document reproduction permissions.
 */
export function generateRequestChecklist({
  institution,
  requestType = 'research_appointment',
  intendedUse = REPRODUCTION_USE_TYPES.PERSONAL_RESEARCH,
  itemIdentifier = '',
  isForeignResearcher = false,
  needsAccessibleVisit = false,
} = {}) {
  if (!institution || !institution.id) {
    return {
      valid: false,
      error: 'Select a valid institution first.',
      items: [],
      disclaimer: SHARED_EDITORIAL_DISCLAIMERS.reproduction,
    };
  }

  const safeItemId = redactSensitiveText(itemIdentifier, { max: 120 });
  const attributionInfo =
    REPRODUCTION_ATTRIBUTION_GUIDE.find((g) => g.useType === intendedUse) ||
    REPRODUCTION_ATTRIBUTION_GUIDE[0];

  const items = [];
  const push = (id, label, category, detail) => {
    items.push({ id, label, category, detail });
  };

  push(
    'check-official-portal',
    `Confirm latest policy & working hours at ${institution.officialPortalUrl}`,
    'Source Verification',
    institution.statusSummary?.hasStaleData
      ? 'This guide entry is flagged stale — verify rules directly before submitting.'
      : 'Check for newly published circulars, holiday lists, or temporary closures.'
  );

  if (institution.statusSummary?.hasSuspensionNotice) {
    push(
      'verify-suspension-notice',
      'Check active suspension / conservation closure notice board before travel',
      'Suspension Check',
      'An illustrative suspension check slot is flagged on this institution profile. Confirm live gallery and study-room status.'
    );
  }

  if (institution.id === 'national-archives-india') {
    push(
      'nai-form-8',
      'Complete Form-8 registration under Public Records Rules, 1997 (Section 11)',
      'Required Form',
      'Check current submission requirements on nationalarchives.nic.in.'
    );
  } else {
    push(
      'written-request-letter',
      'Prepare signed written request letter / institutional introduction letter',
      'Required Form',
      'State purpose of study, sponsoring university or organisation (if affiliated), and preferred dates.'
    );
  }

  push(
    'item-identifier',
    safeItemId
      ? `List exact public catalogue / accession / file number: ${safeItemId}`
      : 'Record exact public catalogue / accession / file numbers from published finding aids',
    'Collection Scope',
    'Never guess unpublished inventory codes or request restricted vault locations.'
  );

  if (requestType === 'reproduction_permission') {
    push(
      'specify-use-category',
      `State intended reproduction use: ${attributionInfo.label}`,
      'Reproduction Rights',
      attributionInfo.approvalRequired
    );
    push(
      'verify-fee-channel',
      'Request written fee quotation & confirm permitted official payment channels',
      'Fees & Payment',
      institution.feeDisclosure?.note ||
        'Confirm notified fee amount directly from the official office before paying.'
    );
    push(
      'credit-line-signoff',
      'Confirm mandatory attribution credit line & copyright clearance terms',
      'Attribution',
      attributionInfo.copyrightNote
    );
  } else {
    push(
      'study-visit-rules',
      'Review reading-room materials & supervised object-handling rules',
      'Reading Room',
      'Bring approved writing materials (e.g. pencil/notebook/laptop as allowed) and photo ID required by the desk.'
    );
  }

  if (isForeignResearcher) {
    push(
      'foreign-researcher-clearance',
      'Prepare foreign researcher clearance documents',
      'Jurisdiction / Clearance',
      institution.foreignResearcherRequirement ||
        'Check embassy/diplomatic mission letter, passport, and visa rules on the official portal.'
    );
  }

  if (needsAccessibleVisit) {
    push(
      'accessibility-request',
      'Include accessible-format, mobility, or companion/interpreter request in advance letter',
      'Accessibility',
      'Ask about step-free routes, lift access, seating near task lighting, large-print/plain-text finding aids, and companion passes.'
    );
  }

  push(
    'retain-acknowledgement',
    'Keep the official submission acknowledgement reference (without sharing sensitive IDs publicly)',
    'Tracking',
    'Track your stage locally in the Acknowledgement Tracker tab once received.'
  );

  return {
    valid: true,
    institutionId: institution.id,
    institutionName: institution.name,
    officialPortalUrl: institution.officialPortalUrl,
    requestType,
    intendedUse: attributionInfo.useType,
    attributionTemplate: attributionInfo.attributionTemplate,
    itemIdentifier: safeItemId,
    items,
    disclaimer:
      requestType === 'reproduction_permission'
        ? SHARED_EDITORIAL_DISCLAIMERS.reproduction
        : SHARED_EDITORIAL_DISCLAIMERS.noFabricatedStatus,
  };
}

/**
 * Creates a validated, device-local acknowledgement tracker entry.
 * Stages are tracked strictly from user-entered acknowledgement references.
 */
export function createAcknowledgementEntry({
  institutionId,
  requestType = 'research_appointment',
  acknowledgementRef,
  submittedDate = DEFAULT_AS_OF_DATE,
  stage = 'submitted_ack_received',
  notes = '',
} = {}) {
  const refCheck = isValidAcknowledgementRef(acknowledgementRef);
  if (!refCheck.valid) {
    return { ok: false, error: refCheck.reason };
  }
  if (!institutionId || typeof institutionId !== 'string') {
    return { ok: false, error: 'Select the institution where you submitted the request.' };
  }
  const parsedDate = parseIsoDate(submittedDate);
  if (!parsedDate) {
    return { ok: false, error: 'Enter a valid submission date (YYYY-MM-DD).' };
  }
  const stageObj = APPLICATION_STAGES.find((s) => s.id === stage);
  if (!stageObj) {
    return { ok: false, error: 'Select a valid application stage.' };
  }

  const cleanNotes = redactSensitiveText(notes, { max: 500 });
  const nowIso = new Date().toISOString();

  return {
    ok: true,
    entry: {
      id: `ack-${Date.now()}-${refCheck.value.slice(0, 8)}`,
      institutionId,
      requestType:
        requestType === 'reproduction_permission' ? 'reproduction_permission' : 'research_appointment',
      acknowledgementRef: refCheck.value,
      submittedDate: submittedDate.trim(),
      stage: stageObj.id,
      notes: cleanNotes,
      trackingBasis: 'user_entered_only',
      serverVerified: false,
      updatedAt: nowIso,
    },
  };
}

export function updateAcknowledgementStage(entries, entryId, nextStage, updatedNotes) {
  const stageObj = APPLICATION_STAGES.find((s) => s.id === nextStage);
  if (!stageObj || !Array.isArray(entries)) return entries || [];
  return entries.map((entry) => {
    if (entry.id !== entryId) return entry;
    return {
      ...entry,
      stage: stageObj.id,
      notes:
        updatedNotes === undefined
          ? entry.notes
          : redactSensitiveText(updatedNotes, { max: 500 }),
      trackingBasis: 'user_entered_only',
      serverVerified: false,
      updatedAt: new Date().toISOString(),
    };
  });
}

/**
 * Validates and constructs a structured catalogue metadata error correction report draft.
 * Rejects restricted location details and strips personal identifiers.
 */
export function buildMetadataCorrectionReport({
  institutionId,
  catalogueItemId = '',
  errorCategory = '',
  publicPageUrl = '',
  observedText = '',
  proposedCorrection = '',
  sourceReference = '',
  reporterNote = '',
} = {}) {
  const errors = [];
  if (!institutionId || typeof institutionId !== 'string') {
    errors.push('Select the holding institution.');
  }
  const cleanItemId = redactSensitiveText(catalogueItemId, { max: 120 });
  if (!cleanItemId) {
    errors.push('Provide the public catalogue item or accession identifier.');
  }
  if (!METADATA_ERROR_CATEGORIES.some((c) => c.id === errorCategory)) {
    errors.push('Choose a metadata error category.');
  }
  const safePageUrl = publicPageUrl ? safeHttpUrl(publicPageUrl) : '';
  if (publicPageUrl && !safePageUrl) {
    errors.push('Public catalogue page URL must start with https:// or http:// (or leave blank).');
  }
  const cleanObserved = redactSensitiveText(observedText, { max: 600 });
  const cleanProposed = redactSensitiveText(proposedCorrection, { max: 600 });
  if (!cleanObserved) errors.push('Describe the error shown in the public catalogue.');
  if (!cleanProposed) errors.push('Provide the proposed factual correction.');

  const privacyCheck = assertNoRestrictedLocationDisclosure({
    catalogueItemId,
    observedText,
    proposedCorrection,
    sourceReference,
    reporterNote,
  });
  if (!privacyCheck.safe) {
    errors.push(
      'Remove restricted storage, vault, rack, or internal security references before creating this report.'
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors, report: null };
  }

  return {
    ok: true,
    errors: [],
    report: {
      id: `corr-${Date.now()}`,
      institutionId,
      catalogueItemId: cleanItemId,
      errorCategory,
      publicPageUrl: safePageUrl,
      observedText: cleanObserved,
      proposedCorrection: cleanProposed,
      sourceReference: redactSensitiveText(sourceReference, { max: 400 }),
      reporterNote: redactSensitiveText(reporterNote, { max: 300 }),
      status: 'draft_local_only',
      submittedToInstitution: false,
      createdAt: new Date().toISOString(),
    },
  };
}

/**
 * Generates a structured printable research visit preparation sheet object & plain text.
 */
export function buildPrintablePrepSheet({
  institution,
  checklist,
  acknowledgementEntries = [],
  checkedItems = {},
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  if (!institution) {
    return null;
  }

  const relevantAcks = acknowledgementEntries.filter((a) => a.institutionId === institution.id);
  const items = (checklist?.items || []).map((item) => ({
    ...item,
    completed: Boolean(checkedItems[`${institution.id}:${checklist.requestType}:${item.id}`]),
  }));

  const lines = [
    `RESEARCH VISIT PREPARATION SHEET — ${institution.name}`,
    `Generated locally on: ${asOfDate} (not a government booking confirmation)`,
    `Jurisdiction: ${institution.jurisdiction.governingAuthority} (${institution.jurisdiction.level.toUpperCase()})`,
    `Official portal: ${institution.officialPortalUrl}`,
    `Digital catalogue: ${institution.digitalCatalogueUrl}`,
    '',
    'CHECKLIST:',
    ...items.map((item) => `[${item.completed ? 'x' : ' '}] ${item.label} — ${item.detail}`),
    '',
    'USER-ENTERED ACKNOWLEDGEMENT REFERENCES (LOCAL ONLY):',
    ...(relevantAcks.length > 0
      ? relevantAcks.map(
          (a) =>
            `- ${a.acknowledgementRef} | ${a.requestType} | Submitted: ${a.submittedDate} | Stage: ${a.stage}`
        )
      : ['- None entered yet.']),
    '',
    'ATTRIBUTION TEMPLATE (if reproduction approved):',
    checklist?.attributionTemplate || 'Confirm credit line with the holding institution.',
    '',
    `NOTICE: ${SHARED_EDITORIAL_DISCLAIMERS.noFabricatedStatus}`,
    `PRIVACY: ${SHARED_EDITORIAL_DISCLAIMERS.privacyGuarantee}`,
  ];

  return {
    title: `Research Visit Preparation Sheet — ${institution.name}`,
    generatedDate: asOfDate,
    institutionName: institution.name,
    jurisdictionLabel: `${institution.jurisdiction.governingAuthority} (${institution.jurisdiction.region})`,
    officialPortalUrl: institution.officialPortalUrl,
    digitalCatalogueUrl: institution.digitalCatalogueUrl,
    requestType: checklist?.requestType || 'research_appointment',
    items,
    acknowledgements: relevantAcks,
    attributionTemplate: checklist?.attributionTemplate || '',
    hasStaleWarning: Boolean(institution.statusSummary?.hasStaleData),
    hasSuspensionWarning: Boolean(institution.statusSummary?.hasSuspensionNotice),
    plainText: lines.join('\n'),
  };
}

/**
 * Exports device-local acknowledgement entries as formula-neutralized CSV.
 */
export function exportAcknowledgementsCsv(entries = [], catalog = []) {
  const nameById = new Map((catalog || []).map((i) => [i.id, i.name]));
  const header = [
    'Acknowledgement Ref',
    'Institution',
    'Request Type',
    'Submitted Date',
    'Self-Reported Stage',
    'Tracking Basis',
    'Notes',
  ];
  const rows = (entries || []).map((entry) => [
    neutralizeCsvCell(entry.acknowledgementRef),
    neutralizeCsvCell(nameById.get(entry.institutionId) || entry.institutionId),
    neutralizeCsvCell(entry.requestType),
    neutralizeCsvCell(entry.submittedDate),
    neutralizeCsvCell(entry.stage),
    neutralizeCsvCell('user_entered_only (not server verified)'),
    neutralizeCsvCell(entry.notes || ''),
  ]);
  return [header.map(neutralizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Injectable async loader supporting ready, empty, error, stale, and unavailable states
 * with explicit recovery guidance.
 */
export async function loadNavigatorData({
  fetcher = null,
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  try {
    const payload = fetcher
      ? await fetcher()
      : {
          institutions: INSTITUTION_PROFILES,
          sourceRecords: SOURCE_RECORDS,
          editorialGuides: EDITORIAL_GUIDES_BY_INSTITUTION,
        };

    if (!payload || payload.unavailable) {
      return {
        status: 'unavailable',
        catalog: [],
        error: null,
        recoveryGuidance:
          'Authoritative source records are temporarily unavailable. Visit museumsofindia.gov.in or the holding museum website directly, then retry.',
      };
    }

    const catalog = buildInstitutionCatalog({
      institutions: payload.institutions,
      sourceRecords: payload.sourceRecords,
      editorialGuides: payload.editorialGuides,
      asOfDate,
    });

    if (catalog.length === 0) {
      return {
        status: 'empty',
        catalog: [],
        error: null,
        recoveryGuidance:
          'No museum institution profiles were returned. Reset filters or reload the default reference dataset.',
      };
    }

    const allStale = catalog.every((i) => i.statusSummary.hasStaleData);
    return {
      status: allStale ? 'stale' : 'ready',
      catalog,
      error: null,
      recoveryGuidance: allStale
        ? 'All loaded records are past the 180-day verification window. Verify rules directly on each official portal.'
        : null,
    };
  } catch (err) {
    return {
      status: 'error',
      catalog: [],
      error: err instanceof Error ? err.message : 'Source retrieval failed.',
      recoveryGuidance:
        'Could not load museum policy records. Check your connection or retry. You can still browse official portals directly at museumsofindia.gov.in.',
    };
  }
}
