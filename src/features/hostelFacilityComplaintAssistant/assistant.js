/**
 * @file assistant.js
 * @description Pure lookup and privacy-safe draft builder for the Government
 * Hostel Essential-Facility Complaint and Inspection Request Assistant (#8354).
 *
 * Reuses redactSensitiveText and detectSensitiveCategories from the existing
 * publicHostelSafetyComplaintEscalation privacy helper.
 */

import {
  redactSensitiveText,
  detectSensitiveCategories,
} from '../publicHostelSafetyComplaintEscalation/privacy.js';
import {
  CONCERN_CATEGORIES,
  HOSTEL_ADMIN_TYPES,
  STATE_ESCALATION_CHANNELS,
  OFFICIAL_SOURCES,
} from './catalog.js';

export function getGuidance({ categoryId, hostelTypeId, stateId } = {}) {
  const category =
    CONCERN_CATEGORIES.find((item) => item.id === categoryId) || CONCERN_CATEGORIES[0];
  const hostelType =
    HOSTEL_ADMIN_TYPES.find((item) => item.id === hostelTypeId) || HOSTEL_ADMIN_TYPES[0];
  const stateChannel =
    STATE_ESCALATION_CHANNELS.find((item) => item.id === stateId) || STATE_ESCALATION_CHANNELS[0];

  const sourceIds = Array.from(
    new Set([...category.sourceIds, ...hostelType.sourceIds, 'india-states'])
  );
  const sources = OFFICIAL_SOURCES.filter((src) => sourceIds.includes(src.id));

  return {
    category,
    hostelType,
    stateChannel,
    sources,
  };
}

export function isSafeHttpsUrl(value) {
  try {
    const parsed = new URL(String(value || ''));
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function buildSafeDraft({
  category,
  hostelType,
  stateChannel,
  requestType = 'Repair request',
  sharedArea = '',
  observedDate = '',
  summary = '',
  checkedIds = [],
}) {
  const detectedArea = detectSensitiveCategories(sharedArea);
  const detectedSummary = detectSensitiveCategories(summary);
  const redactedCategories = Array.from(new Set([...detectedArea, ...detectedSummary]));

  const cleanArea = redactSensitiveText(sharedArea, { max: 160 }) || 'Shared hostel area (not specified)';
  const cleanSummary =
    redactSensitiveText(summary, { max: 600 }) || 'Describe the factual defect and impact without naming residents.';
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(observedDate) ? observedDate : 'Not specified';

  const checkedLines = category.checklist.map(
    (item) => `${checkedIds.includes(item.id) ? '[x]' : '[ ]'} ${item.label}`
  );

  const lines = [
    `Subject: ${requestType} — ${category.label} (Government Student Hostel)`,
    `Date observed: ${cleanDate}`,
    `State / UT: ${stateChannel.name}`,
    `Hostel administration type: ${hostelType.label}`,
    `General location (non-identifying): ${cleanArea}`,
    '',
    'Factual description:',
    cleanSummary,
    '',
    'Requested action:',
    `1. Kindly inspect the affected area (${category.inspectionFocus}).`,
    '2. Provide a dated written acknowledgement / diary or ticket reference.',
    '3. Share the assigned maintenance wing and expected timeline for resolution.',
    '',
    'Reporting checklist prepared:',
    ...checkedLines,
    '',
    'Escalation channel guide:',
    `- First contact: ${hostelType.firstContact.role}`,
    `- Next escalation: ${hostelType.nextEscalation.role}`,
    `- District / department escalation: ${stateChannel.districtDesk} / ${stateChannel.portalName} (${stateChannel.portalUrl})`,
    '',
    'Privacy note: Avoid attaching student names, roll numbers, room/bed numbers, Aadhaar, phone numbers, or private medical records unless formally requested inside a confidential official channel.',
    'Prepared locally — this note has NOT been submitted to any government authority.',
  ];

  return {
    draft: lines.join('\n'),
    redactedCategories,
  };
}
