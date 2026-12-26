// Pure domain logic for district road safety audit follow-up checklists (#5460).
// Explicitly distinguishes:
//   1. official_public        — published authority records / notices / replies
//   2. community_observation  — unverified resident observations (never official findings)
//   3. private_note           — local-only user notes excluded from default exports
import { inspectStringForPII } from '../../services/piiLeakageGuardService.js';
import { JURISDICTIONS, AUTHORITIES, validDate, today } from './catalog.js';

export const CHANNELS = {
  official_public: 'Official public record',
  community_observation: 'Community observation (unverified)',
  private_note: 'Private user note (local only)',
};

export const NOTICE_TYPES = [
  'Audit Publication',
  'Administrative Circular',
  'Tender / Award Notice',
  'Corrigendum / Revision',
  'Post-Work Review Notice',
  'Official Reply / Status Update',
];

export const DOCUMENT_DEPENDENCIES = [
  'Published audit report title or reference (if available)',
  'Road / junction public landmark or chainage',
  'Confirmed responsible authority portal URL',
  'Tender or work-order reference (if published)',
  'Prior enquiry acknowledgement label (non-sensitive)',
  'Neutral summary of observed road condition (no plates/faces)',
];

export const MILESTONE_KINDS = [
  { id: 'audit_noted', label: 'Audit recommendation noted', channel: 'official_public' },
  { id: 'notice_checked', label: 'Published notice or tender checked', channel: 'official_public' },
  { id: 'enquiry_prepared', label: 'Enquiry checklist prepared', channel: 'private_note' },
  { id: 'enquiry_submitted', label: 'Enquiry submitted (self-reported)', channel: 'private_note' },
  { id: 'ack_recorded', label: 'Acknowledgement reference recorded', channel: 'official_public' },
  { id: 'official_reply', label: 'Official response noted', channel: 'official_public' },
  { id: 'work_update_published', label: 'Published corrective-work update noted', channel: 'official_public' },
  { id: 'post_review_published', label: 'Published post-work review noted', channel: 'official_public' },
  { id: 'community_obs', label: 'Community observation logged (unverified)', channel: 'community_observation' },
];

export const MILESTONE_MAP = Object.fromEntries(MILESTONE_KINDS.map((m) => [m.id, m]));

const SECRET_OR_SENSITIVE_RE =
  /\b(password|passcode|otp|one[\s-]*time[\s-]*password|aadhaar|aadhar|pan\s*(no|number)|voter\s*id|epic\s*(no|number)|passport\s*(no|number)|driving\s*licen[cs]e|dl\s*(no|number)|bank\s*account|ifsc|cvv|victim\s*(name|details?)|deceased\s*(name|person)|patient\s*(name|id)|uhid|fir\s*(no|number|#)|mlc\s*(no|number|#)|pmr\s*(no|number))\b/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const LONG_DIGIT_RUN_RE = /\b\d[\d\s-]{8,}\d\b/;
const VEHICLE_PLATE_RE = /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/;
const SAFE_ACK_REF_RE = /^[A-Za-z0-9/_-]{2,40}$/;

export function checkSensitiveText(text) {
  if (typeof text !== 'string') return { clean: false, issues: ['invalid_type'] };
  if (!text.trim()) return { clean: true, issues: [] };
  const issues = new Set();

  if (SECRET_OR_SENSITIVE_RE.test(text)) issues.add('sensitive_term');
  if (EMAIL_RE.test(text)) issues.add('email_address');
  if (LONG_DIGIT_RUN_RE.test(text)) issues.add('long_number');
  if (VEHICLE_PLATE_RE.test(text)) issues.add('vehicle_plate');

  const piiResult = inspectStringForPII(text);
  if (!piiResult.clean) {
    issues.add('pii_detected');
  }

  return { clean: issues.size === 0, issues: [...issues] };
}

export function cleanUserText(text, maxLength = 600) {
  if (typeof text !== 'string') return false;
  if (text.length > maxLength) return false;
  return checkSensitiveText(text).clean;
}

export function validateAckRef(ref) {
  if (ref === '') return { valid: true, reason: null };
  if (typeof ref !== 'string') return { valid: false, reason: 'Acknowledgement reference must be text.' };
  const trimmed = ref.trim();
  if (!trimmed) return { valid: true, reason: null };
  if (trimmed.length > 40 || !SAFE_ACK_REF_RE.test(trimmed)) {
    return {
      valid: false,
      reason: 'Use only a short non-sensitive reference label (letters, digits, /, -, _ up to 40 chars). Do not enter Aadhaar, phone numbers, OTPs, or emails.',
    };
  }
  const digitCount = (trimmed.match(/\d/g) || []).length;
  if (digitCount >= 10) {
    return {
      valid: false,
      reason: 'Avoid entering 10+ digit numbers (such as phone, Aadhaar, or full identity numbers). Use a shortened or masked tracking label.',
    };
  }
  if (SECRET_OR_SENSITIVE_RE.test(trimmed)) {
    return {
      valid: false,
      reason: 'Remove sensitive words such as OTP, password, Aadhaar, or FIR from the reference label.',
    };
  }
  return { valid: true, reason: null };
}

export function createEmptyDraft(jurisdiction = 'IN-NAT', referenceDate = today()) {
  return {
    version: 1,
    jurisdiction,
    authorityId: jurisdiction === 'MH' ? 'mh_transport' : jurisdiction === 'TN' ? 'tn_transport' : 'morth',
    corridorLabel: '',
    noticeType: NOTICE_TYPES[0],
    ackRef: '',
    checkedDependencies: [],
    milestones: [
      {
        id: 'ms-1',
        date: referenceDate,
        kindId: 'audit_noted',
        note: '',
      },
    ],
    privateNote: '',
  };
}

export function orderMilestones(milestones) {
  const rank = Object.fromEntries(MILESTONE_KINDS.map((m, idx) => [m.id, idx]));
  return [...milestones].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const ra = rank[a.kindId] ?? 99;
    const rb = rank[b.kindId] ?? 99;
    if (ra !== rb) return ra - rb;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

export function validateMilestones(milestones, referenceDate = today()) {
  if (!Array.isArray(milestones)) return 'Milestones must be a list.';
  if (milestones.length === 0) return 'Add at least one milestone or observation entry.';
  if (milestones.length > 100) return 'Limit timelines to 100 entries per draft.';

  const seen = new Set();
  for (const item of milestones) {
    if (!item || typeof item !== 'object') return 'Each milestone entry must be valid.';
    if (!validDate(item.date)) return 'Use a valid YYYY-MM-DD date for every timeline entry.';
    if (item.date > referenceDate) return 'Future dates are not accepted in timeline entries.';
    if (!Object.hasOwn(MILESTONE_MAP, item.kindId)) return 'Select a valid milestone type.';
    if (!cleanUserText(item.note || '', 300)) {
      return 'Remove personal identifiers, phone numbers, emails, vehicle plates, OTPs, or passwords from milestone notes (max 300 chars).';
    }
    const key = `${item.date}|${item.kindId}|${(item.note || '').trim().toLowerCase()}`;
    if (seen.has(key)) return 'Duplicate milestone entry found. Edit or remove the duplicate.';
    seen.add(key);
  }
  return null;
}

export function buildStatusHistory(milestones) {
  return orderMilestones(milestones).map((item) => {
    const meta = MILESTONE_MAP[item.kindId] || {
      label: item.kindId,
      channel: 'private_note',
    };
    return {
      id: item.id,
      date: item.date,
      kindId: item.kindId,
      label: meta.label,
      channel: meta.channel,
      channelLabel: CHANNELS[meta.channel],
      note: (item.note || '').trim(),
    };
  });
}

export function computeFollowUp(draft, referenceDate = today()) {
  const history = buildStatusHistory(draft.milestones || []);
  const officialEntries = history.filter((h) => h.channel === 'official_public');
  const communityEntries = history.filter((h) => h.channel === 'community_observation');
  const privateEntries = history.filter((h) => h.channel === 'private_note');

  const missingDependencies = DOCUMENT_DEPENDENCIES.filter(
    (dep) => !(draft.checkedDependencies || []).includes(dep),
  );
  const hasAck =
    Boolean((draft.ackRef || '').trim()) ||
    history.some((h) => h.kindId === 'ack_recorded');
  const latestOfficial = officialEntries.at(-1) || null;
  const latestCommunity = communityEntries.at(-1) || null;
  const hasPostReview = history.some((h) => h.kindId === 'post_review_published');
  const hasWorkUpdate = history.some((h) => h.kindId === 'work_update_published');

  const actions = [];
  if (missingDependencies.length > 0) {
    actions.push(
      `Review remaining document dependencies (${missingDependencies.length} unchecked) before preparing an enquiry.`,
    );
  }
  if (!hasAck) {
    actions.push(
      'If you submit an enquiry through an official portal, record only a short non-sensitive acknowledgement label for tracking.',
    );
  } else {
    actions.push(
      'Use your recorded acknowledgement label directly on the official authority portal to check status. Civic Help Setu cannot retrieve agency responses.',
    );
  }
  if (hasWorkUpdate && !hasPostReview) {
    actions.push(
      'A corrective-work update is logged without a published post-work review. Confirm with the responsible authority whether post-work verification is published.',
    );
  }
  if (latestCommunity && latestOfficial && latestCommunity.date > latestOfficial.date) {
    actions.push(
      'An unverified community observation is dated after the latest recorded official update. Keep both separated and ask the responsible authority for clarification.',
    );
  } else if (latestCommunity && !latestOfficial) {
    actions.push(
      'Only unverified community observations are logged. Confirm whether any published official audit or notice exists for this location.',
    );
  }
  if (latestCommunity && latestOfficial && latestCommunity.date === latestOfficial.date) {
    actions.push(
      'Official record and community observation share the same date. Check original notices before drawing conclusions.',
    );
  }
  if (!actions.length) {
    actions.push(
      'Keep checking the responsible authority portal directly for updated notices and published post-work reviews.',
    );
  }

  return {
    referenceDate,
    history,
    counts: {
      official: officialEntries.length,
      community: communityEntries.length,
      privateEntries: privateEntries.length,
      hasPrivateNote: Boolean((draft.privateNote || '').trim()),
    },
    missingDependencies,
    readiness: missingDependencies.length === 0 ? 'ready_to_review' : 'incomplete',
    hasAck,
    latestOfficial,
    latestCommunity,
    actions,
  };
}

export function validateDraft(draft, referenceDate = today()) {
  if (!draft || draft.version !== 1) return 'Invalid checklist format.';
  if (!Object.hasOwn(JURISDICTIONS, draft.jurisdiction)) return 'Select a supported jurisdiction.';
  if (!Object.hasOwn(AUTHORITIES, draft.authorityId)) return 'Select a responsible authority.';
  if (!NOTICE_TYPES.includes(draft.noticeType)) return 'Select a valid notice type.';
  if (!cleanUserText(draft.corridorLabel || '', 120)) {
    return 'Corridor or junction label must avoid personal identifiers, emails, phone numbers, or plates (max 120 chars).';
  }
  const ackCheck = validateAckRef(draft.ackRef || '');
  if (!ackCheck.valid) return ackCheck.reason;
  if (
    !Array.isArray(draft.checkedDependencies) ||
    draft.checkedDependencies.some((d) => !DOCUMENT_DEPENDENCIES.includes(d))
  ) {
    return 'Document dependency checklist contains an invalid item.';
  }
  const msError = validateMilestones(draft.milestones, referenceDate);
  if (msError) return msError;
  if (!cleanUserText(draft.privateNote || '', 600)) {
    return 'Remove personal identifiers, phone numbers, emails, vehicle plates, OTPs, or passwords from private notes (max 600 chars).';
  }
  return null;
}

export function recoverDraft(rawData, expectedJurisdiction, referenceDate = today()) {
  if (!rawData || typeof rawData !== 'object') {
    throw new Error('Checklist file must be a valid JSON object.');
  }
  const candidate = {
    version: rawData.version,
    jurisdiction: rawData.jurisdiction,
    authorityId: rawData.authorityId,
    corridorLabel: rawData.corridorLabel || '',
    noticeType: rawData.noticeType,
    ackRef: rawData.ackRef || '',
    checkedDependencies: Array.isArray(rawData.checkedDependencies)
      ? [...new Set(rawData.checkedDependencies)]
      : [],
    milestones: rawData.milestones,
    privateNote: rawData.privateNote || '',
  };
  if (expectedJurisdiction && candidate.jurisdiction !== expectedJurisdiction) {
    throw new Error('Saved checklist belongs to a different jurisdiction.');
  }
  const err = validateDraft(candidate, referenceDate);
  if (err) throw new Error(err);
  return candidate;
}

export function buildTextSummary(
  draft,
  citations = [],
  { includePrivateNotes = false, referenceDate = today() } = {},
) {
  const plan = computeFollowUp(draft, referenceDate);
  const official = plan.history.filter((h) => h.channel === 'official_public');
  const community = plan.history.filter((h) => h.channel === 'community_observation');

  const lines = [
    'DISTRICT ROAD SAFETY AUDIT & CORRECTIVE WORK FOLLOW-UP CHECKLIST',
    'Notice: Unofficial resident preparation sheet. Nothing was filed by Civic Help Setu.',
    `Prepared on: ${referenceDate}`,
    `Jurisdiction: ${JURISDICTIONS[draft.jurisdiction] || draft.jurisdiction}`,
    `Responsible authority: ${AUTHORITIES[draft.authorityId] || draft.authorityId}`,
    `Location / corridor label: ${draft.corridorLabel.trim() || '(not entered)'}`,
    `Notice category: ${draft.noticeType}`,
    `Acknowledgement label: ${draft.ackRef.trim() || '(none recorded)'}`,
    '',
    'DOCUMENT DEPENDENCIES CHECKED',
    ...DOCUMENT_DEPENDENCIES.map((dep) => {
      const mark = (draft.checkedDependencies || []).includes(dep) ? '[x]' : '[ ]';
      return `${mark} ${dep}`;
    }),
    '',
    'SECTION 1 — OFFICIAL PUBLIC RECORDS & MILESTONES',
    ...(official.length
      ? official.map((h) => `- ${h.date} · ${h.label}${h.note ? ` · ${h.note}` : ''}`)
      : ['- (None recorded)']),
    '',
    'SECTION 2 — COMMUNITY OBSERVATIONS (UNVERIFIED · NOT OFFICIAL FINDINGS)',
    ...(community.length
      ? community.map((h) => `- ${h.date} · ${h.label}${h.note ? ` · ${h.note}` : ''}`)
      : ['- (None recorded)']),
    '',
    'SUGGESTED FOLLOW-UP ACTIONS',
    ...plan.actions.map((a) => `- ${a}`),
    '',
    'AUTHORITATIVE SOURCE REFERENCES',
    ...(citations.length ? citations.map((c) => `- ${c}`) : ['- (No verified references loaded)']),
  ];

  if (includePrivateNotes && (draft.privateNote || '').trim()) {
    lines.push(
      '',
      'SECTION 3 — PRIVATE USER NOTE (LOCAL ONLY · DO NOT PUBLISH)',
      draft.privateNote.trim(),
    );
  }

  return lines.join('\n');
}

export function buildJsonExport(
  draft,
  citations = [],
  { includePrivateNotes = false, referenceDate = today() } = {},
) {
  const payload = {
    version: draft.version,
    exportedAt: referenceDate,
    jurisdiction: draft.jurisdiction,
    authorityId: draft.authorityId,
    corridorLabel: draft.corridorLabel,
    noticeType: draft.noticeType,
    ackRef: draft.ackRef,
    checkedDependencies: [...(draft.checkedDependencies || [])],
    milestones: orderMilestones(draft.milestones || []).filter(
      (m) => includePrivateNotes || MILESTONE_MAP[m.kindId]?.channel !== 'private_note',
    ),
    officialCitations: citations,
    ...(includePrivateNotes ? { privateNote: draft.privateNote || '' } : {}),
  };
  return JSON.stringify(payload, null, 2);
}
