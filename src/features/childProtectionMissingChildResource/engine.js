/**
 * Pure, deterministic routing, freshness-auditing, checklist, export,
 * and local-only admin validation engine (#7290).
 */

import {
  DOCUMENT_CHECKLIST,
  ELIGIBILITY_RULES,
  GUIDE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  isOfficialIndianGovUrl,
  findDisallowedKeys,
  sanitizeOfficialUrl,
  stripDisallowedAndRedact,
} from './privacy.js';
import {
  STALE_THRESHOLD_DAYS,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateRoutingInput,
  validateSourceDraft,
} from './schema.js';

/**
 * Computes effective transparency status for an official source record.
 * Automatically promotes 'verified' records older than 180 days to 'stale'.
 */
export function resolveEffectiveStatus(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source) return 'missing';
  const explicit = source.dataStatus || 'missing';
  if (explicit !== 'verified') return explicit;
  if (!isValidIsoDate(source.lastVerifiedDate)) return 'stale';
  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays > STALE_THRESHOLD_DAYS) return 'stale';
  return 'verified';
}

/**
 * Enriches sources with computed effectiveStatus, ageDays, and sanitized URL.
 */
export function getEnrichedSources(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  return sources.map((source) => {
    const effectiveStatus = resolveEffectiveStatus(source, referenceDate);
    const ageDays = isValidIsoDate(source.lastVerifiedDate)
      ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate)
      : null;
    const safeUrl = source.url ? sanitizeOfficialUrl(source.url) : '';
    return {
      ...source,
      effectiveStatus,
      ageDays,
      safeUrl,
      urlRejected: Boolean(source.url && !safeUrl),
    };
  });
}

/**
 * Summarizes source health counts for the Administrator Maintenance panel.
 */
export function auditSourceFreshness(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  const enriched = getEnrichedSources(sources, referenceDate);
  const counts = {
    total: enriched.length,
    verified: 0,
    stale: 0,
    conflicting: 0,
    expired: 0,
    unavailable: 0,
    missing: 0,
    autoPromotedStale: 0,
    rejectedUrls: 0,
  };
  for (const s of enriched) {
    if (Object.prototype.hasOwnProperty.call(counts, s.effectiveStatus)) {
      counts[s.effectiveStatus] += 1;
    }
    if (s.dataStatus === 'verified' && s.effectiveStatus === 'stale') {
      counts.autoPromotedStale += 1;
    }
    if (s.urlRejected) {
      counts.rejectedUrls += 1;
    }
  }
  return { counts, sources: enriched, referenceDate };
}

/**
 * Filters enriched sources by query string, status, and category.
 */
export function filterSources(sources, { query = '', status = 'all', category = 'all' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return sources.filter((s) => {
    if (status !== 'all' && s.effectiveStatus !== status) return false;
    if (category !== 'all' && s.category !== category) return false;
    if (!q) return true;
    return [s.title, s.authority, s.jurisdiction, s.summary, s.helpline, s.sourceType]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });
}

/**
 * Core jurisdiction-aware, safety-first routing engine.
 */
export function buildChildProtectionPlan(input, referenceDate = GUIDE_META.referenceDate) {
  const stateIds = STATE_PROFILES.map((s) => s.id);
  const validation = validateRoutingInput(input, stateIds);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors };
  }

  const enrichedSources = getEnrichedSources(OFFICIAL_SOURCES, referenceDate);
  const sourceById = new Map(enrichedSources.map((s) => [s.id, s]));
  const stateProfile = STATE_PROFILES.find((s) => s.id === input.stateId) || STATE_PROFILES.at(-1);

  const immediateHelplines = [
    { number: '112', label: 'ERSS Police / Ambulance / Rescue', note: 'Call first for immediate physical danger or missing child emergency.' },
    { number: '1098', label: 'Child Helpline (Mission Vatsalya)', note: '24×7 toll-free child protection intake linked with DCPU and CWC.' },
  ];

  const primaryActions = [];
  let priorityBand = 'URGENT';
  let headline = 'Contact official child protection channels immediately';

  if (input.urgency === 'immediate_danger') {
    priorityBand = 'IMMEDIATE_EMERGENCY';
    headline = 'Immediate Danger: Call 112 and 1098 right now';
    primaryActions.push({
      step: 1,
      title: 'Dial 112 / 1098 immediately',
      detail: 'Share only the approximate area and urgent safety need with the official operator. Do not wait to fill out any web form.',
      channel: '112 / 1098',
      sourceId: 'src-erss-112',
    });
  }

  switch (input.situation) {
    case 'missing_child_urgent':
      priorityBand = 'IMMEDIATE_EMERGENCY';
      headline = 'Missing Child: Mandatory immediate FIR + 112 / 1098';
      primaryActions.push(
        {
          step: primaryActions.length + 1,
          title: 'Lodge an immediate FIR (zero waiting period)',
          detail: 'Under Supreme Court directives (Bachpan Bachao Andolan v. Union of India), police must register an FIR immediately for every missing child. Ask for a free FIR copy and IO contact.',
          channel: 'Nearest Police Station / SJPU / 112',
          sourceId: 'src-sc-bba-fir',
        },
        {
          step: primaryActions.length + 2,
          title: 'Request Mission Vatsalya / TrackChild & CCTNS upload',
          detail: 'Ask the Investigating Officer to enter the FIR on TrackChild (integrated under Mission Vatsalya). Hand a recent uncropped photo ONLY to the IO — never post it publicly.',
          channel: 'Mission Vatsalya Portal',
          sourceId: 'src-mission-vatsalya',
        },
        {
          step: primaryActions.length + 3,
          title: 'Coordinate with Childline 1098 & DCPU/CWC',
          detail: 'Note the 1098 reference number for coordinated follow-up with district child protection authorities.',
          channel: '1098',
          sourceId: 'src-childline-1098',
        }
      );
      break;

    case 'found_or_unaccompanied_child':
      primaryActions.push(
        {
          step: primaryActions.length + 1,
          title: 'Keep the child in a safe, visible public place and call 1098 / 112',
          detail: 'Do not move the child to a private location or take/post photos on social media. Wait for authorised Childline, police, or CWC personnel.',
          channel: '1098 / 112',
          sourceId: 'src-childline-1098',
        },
        {
          step: primaryActions.length + 2,
          title: 'Ensure formal production before the CWC',
          detail: 'Authorised officers must document the rescue and place the child under Child Welfare Committee (CWC) protection for safe restoration via GHAR / Mission Vatsalya.',
          channel: 'CWC / SJPU / Mission Vatsalya',
          sourceId: 'src-mission-vatsalya',
        }
      );
      break;

    case 'railway_station_or_train':
      immediateHelplines.push({
        number: '139',
        label: 'Indian Railways Helpline (RPF / GRP Rescue)',
        note: 'For unaccompanied, lost, or vulnerable children on trains or stations.',
      });
      primaryActions.push(
        {
          step: primaryActions.length + 1,
          title: 'Call 139 (RailMadad) or alert RPF/GRP on board',
          detail: 'Share train number, coach/berth, or platform number ONLY with the official 139 operator or uniformed RPF/GRP staff.',
          channel: '139 / RailMadad',
          sourceId: 'src-railway-139',
        },
        {
          step: primaryActions.length + 2,
          title: 'Follow up with 1098 for CWC handover',
          detail: 'Confirm the rescued child is handed to Childline / CWC at the designated station rather than released informally.',
          channel: '1098',
          sourceId: 'src-childline-1098',
        }
      );
      break;

    case 'online_child_safety_csam':
      immediateHelplines.push({
        number: '1930',
        label: 'Cyber Crime Helpline (I4C / MHA)',
        note: 'Report online exploitation, grooming, or cyber threats.',
      });
      primaryActions.push(
        {
          step: primaryActions.length + 1,
          title: 'Report on National Cyber Crime Reporting Portal (cybercrime.gov.in)',
          detail: 'Use the Women & Child Related Crimes section. Do NOT download, forward, or upload suspected CSAM anywhere else.',
          channel: 'cybercrime.gov.in / 1930',
          sourceId: 'src-cybercrime-1930',
        },
        {
          step: primaryActions.length + 2,
          title: 'Use NCPCR POCSO e-Box if sexual abuse/harassment is involved',
          detail: 'Statutory confidential reporting mechanism through NCPCR. Dial 112 / 1098 first if there is immediate physical risk.',
          channel: 'ncpcr.gov.in',
          sourceId: 'src-ncpcr-ebaalnidan',
        }
      );
      break;

    case 'immediate_safety_or_abuse':
      primaryActions.push(
        {
          step: primaryActions.length + 1,
          title: 'Move to immediate safety and call 112 / 1098',
          detail: 'Do not confront an alleged perpetrator if unsafe. Seek trained emergency response immediately.',
          channel: '112 / 1098',
          sourceId: 'src-erss-112',
        },
        {
          step: primaryActions.length + 2,
          title: 'Avoid repeated questioning of the child',
          detail: 'Let trained SJPU, CWC, or Childline officers conduct child-friendly interviews and medical/care referrals.',
          channel: 'SJPU / CWC / NCPCR',
          sourceId: 'src-ncpcr-ebaalnidan',
        }
      );
      break;

    case 'fir_refusal_or_escalation':
      primaryActions.push(
        {
          step: primaryActions.length + 1,
          title: 'Cite mandatory FIR directive & escalate in writing',
          detail: 'If a station refuses to file a missing-child FIR or insists on a waiting period, escalate immediately to the SP/DCP, Special Juvenile Police Unit (SJPU), and CWC.',
          channel: 'SP/DCP / SJPU / 112',
          sourceId: 'src-sc-bba-fir',
        },
        {
          step: primaryActions.length + 2,
          title: 'Request free legal aid via NALSA 15100 & file NCPCR grievance',
          detail: 'Children qualify for free legal aid under Section 12(c) of the Legal Services Authorities Act, 1987. You can also log rights violations on e-BaalNidan.',
          channel: '15100 / ncpcr.gov.in',
          sourceId: 'src-nalsa-15100',
        }
      );
      break;

    case 'cwc_dcpu_care_guidance':
    default:
      priorityBand = input.urgency === 'immediate_danger' ? 'IMMEDIATE_EMERGENCY' : 'GUIDED_SUPPORT';
      headline = 'District CWC, DCPU & Free Legal Aid Pathway';
      primaryActions.push(
        {
          step: primaryActions.length + 1,
          title: 'Verify active district CWC / DCPU details via 1098',
          detail: stateProfile.localNote,
          channel: '1098 / State WCD',
          sourceId: stateProfile.sourceIds[0],
        },
        {
          step: primaryActions.length + 2,
          title: 'Request free legal aid if needed (NALSA 15100)',
          detail: 'DLSA/SLSA panel advocates provide free guidance and representation for children.',
          channel: '15100',
          sourceId: 'src-nalsa-15100',
        }
      );
      break;
  }

  const matchedSources = Array.from(
    new Set([
      ...stateProfile.sourceIds,
      ...primaryActions.map((a) => a.sourceId),
      'src-jj-act-sec74',
      'src-nalsa-15100',
      'src-live-cwc-feed',
    ])
  )
    .map((id) => sourceById.get(id))
    .filter(Boolean);

  const checklist = DOCUMENT_CHECKLIST.filter(
    (item) => item.requiredFor.includes(input.situation)
  );

  const roleNote = getRoleGuidance(input.reporterRole);

  const rules = ELIGIBILITY_RULES.map((rule) => ({
    ...rule,
    source: sourceById.get(rule.sourceId) || null,
  }));

  const transparencyFlags = matchedSources
    .filter((s) => s.effectiveStatus !== 'verified')
    .map((s) => ({
      id: s.id,
      title: s.title,
      status: s.effectiveStatus,
      caveat: s.caveat,
    }));

  return {
    ok: true,
    generatedOn: referenceDate,
    priorityBand,
    headline,
    stateProfile,
    immediateHelplines,
    primaryActions: primaryActions.map((action) => ({
      ...action,
      source: sourceById.get(action.sourceId) || null,
    })),
    checklist,
    matchedSources,
    rules,
    roleNote,
    transparencyFlags,
    section74Reminder:
      'Section 74, JJ Act 2015: Never disclose or upload a minor’s name, photograph, school, or address publicly.',
  };
}

function getRoleGuidance(role) {
  switch (role) {
    case 'child_seeking_help':
      return 'You are not in trouble. Call 1098 (free, confidential) or 112 right now, or speak to a trusted teacher, doctor, or uniformed police/RPF officer.';
    case 'bystander_or_citizen':
      return 'You can report a concern to 1098 confidentially. Do not post photos or videos of the child online or handle the situation alone if unsafe.';
    case 'school_or_community_worker':
      return 'Follow your statutory reporting duty under JJ Act / POCSO without delay. Keep all records strictly confidential inside authorised channels only.';
    case 'relative_or_friend':
      return 'Support the family in filing an immediate FIR (no waiting period) and discourage sharing personal phone numbers or child photos on social media.';
    case 'parent_or_guardian':
    default:
      return 'Keep one safe callback number for the Investigating Officer only, insist on a free FIR copy, and ask police to sync details to TrackChild / Mission Vatsalya.';
  }
}

/**
 * Computes checklist completion summary (purely boolean flags, zero text).
 */
export function computeChecklistProgress(checklistItems = [], checkedMap = {}) {
  const total = checklistItems.length;
  const completed = checklistItems.reduce(
    (sum, item) => sum + (checkedMap && checkedMap[item.id] ? 1 : 0),
    0
  );
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent };
}

/**
 * Builds a strictly redacted, non-identifying JSON export object.
 * Never exports child details, free-text narratives, or disallowed keys.
 */
export function buildRedactedExportSummary(plan, checkedMap = {}) {
  if (!plan || !plan.ok) {
    return null;
  }
  const progress = computeChecklistProgress(plan.checklist, checkedMap);
  const payload = {
    tool: 'Civic Help Setu — Child Protection & Missing Child Reporting Resource (#7290)',
    disclaimer:
      'Independent informational platform — NOT a government agency, FIR, complaint, or official record. Do NOT enter or publish minor-identifying data (Section 74, JJ Act 2015).',
    ruleVersion: GUIDE_META.ruleVersion,
    generatedOn: plan.generatedOn,
    jurisdiction: plan.stateProfile.label,
    priorityBand: plan.priorityBand,
    immediateHelplines: plan.immediateHelplines.map((h) => h.number),
    checklistProgress: progress,
    checkedItemIds: plan.checklist.filter((item) => checkedMap[item.id]).map((item) => item.id),
    officialSourcesReferenced: plan.matchedSources.map((s) => ({
      id: s.id,
      title: s.title,
      status: s.effectiveStatus,
      lastVerifiedDate: s.lastVerifiedDate || null,
      officialUrl: s.safeUrl || null,
    })),
  };
  return stripDisallowedAndRedact(payload);
}

/**
 * Validates and sanitizes a local-only Admin JSON source record draft.
 * Rejects disallowed sensitive keys and non-official URLs; never mutates live data.
 */
export function validateAdminDraftJson(rawJsonText) {
  if (typeof rawJsonText !== 'string' || !rawJsonText.trim()) {
    return {
      ok: false,
      errors: ['Paste a JSON source record object to validate.'],
      sanitized: null,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch (err) {
    return {
      ok: false,
      errors: [`Invalid JSON syntax: ${err.message}`],
      sanitized: null,
    };
  }

  const disallowedFound = findDisallowedKeys(parsed);
  if (disallowedFound.length > 0) {
    return {
      ok: false,
      errors: [
        `Sensitive / child-identifying keys are prohibited in source records: ${disallowedFound.join(', ')}.`,
      ],
      sanitized: null,
    };
  }

  const schemaResult = validateSourceDraft(parsed, {
    isOfficialUrl: isOfficialIndianGovUrl,
  });

  if (!schemaResult.ok) {
    return {
      ok: false,
      errors: schemaResult.errors,
      sanitized: null,
    };
  }

  const sanitized = stripDisallowedAndRedact({
    id: parsed.id.trim(),
    title: parsed.title.trim(),
    authority: parsed.authority.trim(),
    jurisdiction: parsed.jurisdiction.trim(),
    category: parsed.category,
    url: parsed.url ? sanitizeOfficialUrl(parsed.url) : '',
    helpline: parsed.helpline ? parsed.helpline.trim() : '',
    feeNote: typeof parsed.feeNote === 'string' ? parsed.feeNote.trim() : 'Not specified',
    effectiveDate: parsed.effectiveDate || '',
    lastVerifiedDate: parsed.lastVerifiedDate || '',
    dataStatus: parsed.dataStatus,
    sourceType: typeof parsed.sourceType === 'string' ? parsed.sourceType.trim() : 'Official Source',
    summary: parsed.summary.trim(),
    caveat: typeof parsed.caveat === 'string' ? parsed.caveat.trim() : '',
  });

  return {
    ok: true,
    errors: [],
    sanitized,
    effectiveStatus: resolveEffectiveStatus(sanitized),
  };
}
