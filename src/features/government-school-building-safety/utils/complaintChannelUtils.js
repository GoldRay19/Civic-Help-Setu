/**
 * @file complaintChannelUtils.js
 * @description Authority routing, multi-tier escalation mapping, appealable
 * automated classification, and audit lifecycle transitions for Government School
 * Building Safety (#4290).
 */

import {
  INSPECTION_DIMENSIONS,
  AUDIT_STATUSES,
  AUDIT_STATUS_LABELS,
  ALLOWED_STATUS_TRANSITIONS,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';
import { COMPLAINT_CHANNELS } from '../data/governmentSchoolBuildingSources.js';

/**
 * Maps an inspection dimension to its primary verified complaint/grievance channel.
 */
export function getComplaintChannelForDimension(dimensionId) {
  const channelMap = {
    classrooms: {
      id: 'CH-STATE-ED',
      tier: 'Tier 2 • Block / District & State Education Infrastructure',
      jurisdictionLevel: 'state',
      name: {
        standard: 'BEO / DEO & State Education Infrastructure Wing',
        plain: 'Education Officer & School Building Wing',
      },
      whenToUse: {
        standard:
          'Structural roof leaks, wall cracks, missing boundary wall, or unusable classrooms requiring civil works sanction.',
        plain:
          'Use when classrooms have leaking roofs, cracked walls, broken floors, or unsafe boundaries.',
      },
      requiredEvidence: {
        standard:
          'Observation checklist, facility-only photos (zero students), room count, and earlier SMC register date.',
        plain:
          'Note how many rooms are affected, attach facility-only photos (no children), and add your SMC register date.',
      },
      expectedResponseWindow: 'Verify locally per State Education / Samagra Shiksha repair schedule',
      jurisdiction: 'state',
      portalUrl: 'https://samagra.education.gov.in/',
    },
    sanitation: {
      id: 'CH-DISTRICT-WASH',
      tier: 'Tier 2 • SMC / Panchayat / ULB & District Sanitation',
      jurisdictionLevel: 'district',
      name: {
        standard: 'SMC, Gram Panchayat / ULB & District Sanitation Office',
        plain: 'School Committee, Local Body & District Sanitation Office',
      },
      whenToUse: {
        standard:
          'Locked or non-functional boys/girls toilets, missing doors/latches, broken water supply, or absent handwashing stations.',
        plain:
          'Use when boys or girls toilets are unusable, lack doors or water, or handwashing taps do not work.',
      },
      requiredEvidence: {
        standard:
          'Working vs. total toilet count, facility-only photo (zero students), and SMC maintenance request date.',
        plain:
          'Count working vs. broken toilets, share facility-only photos (no children), and record when you informed the SMC.',
      },
      expectedResponseWindow: 'Check local SMC Composite Grant / ULB or Panchayat maintenance schedule',
      jurisdiction: 'district',
      portalUrl: 'https://samagra.education.gov.in/',
    },
    drinkingWater: {
      id: 'CH-JJM-PHED',
      tier: 'Tier 2 • Jal Jeevan Mission / PHED / Water Board',
      jurisdictionLevel: 'district',
      name: {
        standard: 'Jal Jeevan Mission / Public Health Engineering Dept (PHED) / Municipal Water Board',
        plain: 'Local Water Supply Department (PHED / Water Board)',
      },
      whenToUse: {
        standard:
          'Dry taps, suspected water contamination, overdue tank cleaning, or damaged school plumbing.',
        plain:
          'Use when drinking water taps are dry, water looks unsafe, or tanks and pipes need repair.',
      },
      requiredEvidence: {
        standard:
          'Working vs. dry tap count, FTK water-test log status, and tank cleaning notice date.',
        plain:
          'Note how many taps work, check if water testing was logged, and describe any tank or drainage issues.',
      },
      expectedResponseWindow: 'Verify locally per State PHED / Water Board priority schedule',
      jurisdiction: 'district',
      portalUrl: 'https://jaljeevanmission.gov.in/',
    },
    electricalSafety: {
      id: 'CH-STATE-ELECTRICAL',
      tier: 'Tier 2 • PWD Electrical Wing / State Electrical Inspectorate',
      jurisdictionLevel: 'district',
      name: {
        standard: 'District PWD Electrical Wing / State Electrical Inspectorate',
        plain: 'District PWD Electrical Wing / Safety Inspector',
      },
      whenToUse: {
        standard:
          'Exposed or hanging live wiring, missing MCB/ELCB protection, or damp switchboards posing shock risk.',
        plain:
          'Use for bare wires, missing breaker boxes, or wet switchboards near water points.',
      },
      requiredEvidence: {
        standard:
          'Exact classroom/corridor location, facility-only photo (no students), and immediate safety observation.',
        plain:
          'Mark the exact room or corridor and share a facility-only photo without any children.',
      },
      expectedResponseWindow: 'Urgent safety triage via District DEO / PWD Electrical Wing',
      jurisdiction: 'district',
      portalUrl: 'https://ndma.gov.in/',
    },
    fireExits: {
      id: 'CH-DISTRICT-DMA',
      tier: 'Tier 2 • District Disaster Management & Fire Services',
      jurisdictionLevel: 'district',
      name: {
        standard: 'District Disaster Management Authority (DDMA) / State Fire Services',
        plain: 'District Disaster Safety & Fire Services',
      },
      whenToUse: {
        standard:
          'Blocked or locked evacuation exits, missing staircase railings, or unserviced/missing fire extinguishers.',
        plain:
          'Use when exit doors are locked/blocked or fire extinguishers are missing or expired.',
      },
      requiredEvidence: {
        standard:
          'Exit blockage count, extinguisher tag date, and facility-only corridor photo (no students).',
        plain:
          'Count blocked exits, check extinguisher tag dates, and note missing evacuation route signs.',
      },
      expectedResponseWindow: 'Check State Fire Services / DDMA safety compliance norms',
      jurisdiction: 'district',
      portalUrl: 'https://ndma.gov.in/',
    },
    ramps: {
      id: 'CH-STATE-RPWD',
      tier: 'Tier 2 • State RPwD / Inclusive Education Wing',
      jurisdictionLevel: 'state',
      name: {
        standard: 'District / State Inclusive Education & RPwD Act Authority',
        plain: 'Disability Accessibility & Inclusive Education Authority',
      },
      whenToUse: {
        standard:
          'Missing wheelchair ramps, steep slopes without handrails, narrow doors, or lack of accessible toilets.',
        plain:
          'Use when ramps are missing or steep, handrails are absent, or toilets are not wheelchair accessible.',
      },
      requiredEvidence: {
        standard:
          'Measured ramp presence/slope note, handrail check, door-width observation, and facility photo.',
        plain:
          'Record whether a ramp and double handrails exist and measure or note doorway barriers.',
      },
      expectedResponseWindow: 'Verify against State Samagra Inclusive Education & RPwD timelines',
      jurisdiction: 'state',
      portalUrl: 'https://disabilityaffairs.gov.in/',
    },
    repairFollowUp: {
      id: 'CH-BEO-DEO',
      tier: 'Tier 2 • Block Education Officer / DEO',
      jurisdictionLevel: 'district',
      name: {
        standard: 'Block Education Officer (BEO) / District Education Officer (DEO)',
        plain: 'Block or District Education Officer (BEO / DEO)',
      },
      whenToUse: {
        standard:
          'Unresolved SMC items, stalled work orders, or conflicting inspection/completion claims.',
      plain:
          'Use when school-level repair requests have no written update or work has stalled.',
      },
      requiredEvidence: {
        standard:
          'UDISE+ code, SMC entry date, acknowledgement reference, and reviewed checklist summary.',
        plain:
          'Share your UDISE+ code, prior SMC date, and reviewed checklist summary.',
      },
      expectedResponseWindow: 'Check State Education Citizen Charter / Grievance Portal',
      jurisdiction: 'district',
      portalUrl: 'https://samagra.education.gov.in/',
    },
  };

  return channelMap[dimensionId] || COMPLAINT_CHANNELS['CH-SMC'] || {
    id: 'CH-INSTITUTIONAL',
    tier: 'Tier 1 • Institutional / School Management Committee',
    jurisdictionLevel: 'institutional',
    name: {
      standard: 'School Management Committee (SMC)',
      plain: 'School Management Committee (SMC)',
    },
    whenToUse: {
      standard: 'Initial school-level facility maintenance recording.',
      plain: 'Start with the school management committee.',
    },
    requiredEvidence: {
      standard: 'Dated facility observation without personal details.',
      plain: 'Dated facility notes without personal details.',
    },
    expectedResponseWindow: 'Check school SMC review schedule',
    jurisdiction: 'institutional',
    portalUrl: 'https://samagra.education.gov.in/',
  };
}

export function getAvailableChannelsForAudit(auditRecord) {
  if (!auditRecord) return [];

  const dimensions = auditRecord.inspectionDimensions || {};
  const channels = [];

  for (const dim of INSPECTION_DIMENSIONS) {
    if (dimensions[dim] !== undefined && dimensions[dim] !== null) {
      channels.push(getComplaintChannelForDimension(dim));
    }
  }

  return channels.filter(
    (channel, index, self) => self.findIndex((c) => c.id === channel.id) === index
  );
}

export function getEscalationPathForObservation(dimensionId, severity = 'advisory') {
  const channel = getComplaintChannelForDimension(dimensionId);

  const escalation = {
    primaryAuthority: channel.jurisdiction,
    tier: channel.tier,
    portalUrl: channel.portalUrl,
  };

  if (severity === 'critical') {
    escalation.immediateAction = true;
    escalation.fallbackChannels = [
      getComplaintChannelForDimension('fireExits'),
      getComplaintChannelForDimension('electricalSafety'),
    ];
  } else if (severity === 'moderate') {
    escalation.fallbackChannels = [getComplaintChannelForDimension('repairFollowUp')];
  }

  return escalation;
}

/**
 * Generates an indicative, user-appealable automated routing/severity classification
 * from checklist readiness scores, keeping automated output explicitly contestable.
 */
export function classifyObservationWithAppealMetadata({
  dimensionId,
  readinessScore,
  flaggedCount = 0,
  schoolType = 'government',
} = {}) {
  const channel = getComplaintChannelForDimension(dimensionId);
  const score = Number.isFinite(Number(readinessScore)) ? Number(readinessScore) : 50;

  let suggestedSeverity = 'advisory';
  let suggestedTier = schoolType === 'kv_nvs' ? 'central' : 'institutional';
  let rationale = 'Score indicates routine maintenance follow-up at SMC level.';

  if (score <= 35 || flaggedCount >= 2) {
    suggestedSeverity = 'critical';
    suggestedTier = schoolType === 'kv_nvs' ? 'central' : channel.jurisdictionLevel || 'district';
    rationale = `Low readiness (${score}/100) or multiple gaps suggest urgent ${suggestedTier}-level escalation.`;
  } else if (score <= 70 || flaggedCount === 1) {
    suggestedSeverity = 'moderate';
    suggestedTier = channel.jurisdictionLevel || 'district';
    rationale = `Moderate readiness (${score}/100) maps indicatively to ${channel.tier}.`;
  }

  return {
    indicativeOnly: true,
    appealable: true,
    dimensionId,
    suggestedSeverity,
    suggestedTier,
    recommendedChannelId: channel.id,
    recommendedChannelName: channel.name.standard,
    rationale,
    appealNote:
      'Automated classification is indicative only. You may appeal or override this classification if local authority responsibilities or urgency differ.',
  };
}

export function validateAuditStatusTransition(currentStatus, targetStatus) {
  if (!currentStatus || !targetStatus) {
    return {
      valid: false,
      error: 'Both currentStatus and targetStatus are required.',
    };
  }

  if (currentStatus === targetStatus) {
    return {
      valid: false,
      error: `Audit is already in status "${AUDIT_STATUS_LABELS[currentStatus] || currentStatus}".`,
    };
  }

  if (
    currentStatus === AUDIT_STATUSES.ACKNOWLEDGED &&
    targetStatus === AUDIT_STATUSES.RESOLVED
  ) {
    return {
      valid: false,
      error:
        'A report cannot be marked resolved solely because it was acknowledged. A verified site inspection or interim safety measure must be documented first.',
    };
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(targetStatus)) {
    return {
      valid: false,
      error: `Illegal state transition from "${AUDIT_STATUS_LABELS[currentStatus] || currentStatus}" to "${AUDIT_STATUS_LABELS[targetStatus] || targetStatus}".`,
    };
  }

  return { valid: true };
}

export function getStatusTransitionDescription(currentStatus, targetStatus) {
  const transition = validateAuditStatusTransition(currentStatus, targetStatus);
  if (!transition.valid) {
    return `Invalid transition: ${transition.error}`;
  }

  const transitions = {
    [AUDIT_STATUSES.REPORTED]: 'Submitted audit report',
    [AUDIT_STATUSES.ACKNOWLEDGED]: 'Acknowledged by authority',
    [AUDIT_STATUSES.INSPECTION_SCHEDULED]: 'Field inspection scheduled',
    [AUDIT_STATUSES.INSPECTED]: 'Site inspection completed',
    [AUDIT_STATUSES.INTERIM_MEASURE_IMPLEMENTED]: 'Interim safety measure implemented',
    [AUDIT_STATUSES.RESOLVED]: 'Permanently resolved',
    [AUDIT_STATUSES.TRANSFERRED]: 'Jurisdiction transferred',
  };

  const fromDesc = transitions[currentStatus] || `status: ${currentStatus}`;
  const toDesc = transitions[targetStatus] || `status: ${targetStatus}`;
  return `${fromDesc} → ${toDesc}`;
}

export function canAuditBeResolved(auditRecord) {
  if (!auditRecord || !auditRecord.status) return false;

  const validTransitions = [
    AUDIT_STATUSES.INSPECTED,
    AUDIT_STATUSES.INTERIM_MEASURE_IMPLEMENTED,
  ];
  if (!validTransitions.includes(auditRecord.status)) return false;

  const dimensions = auditRecord.inspectionDimensions || {};
  const hasData = Object.values(dimensions).some(
    (v) => v !== null && v !== undefined
  );
  if (!hasData) return false;

  const source = auditRecord.sourceProvenance || {};
  if (source.isVerifiedOfficial !== true) return false;

  return true;
}

export default {
  getComplaintChannelForDimension,
  getAvailableChannelsForAudit,
  getEscalationPathForObservation,
  classifyObservationWithAppealMetadata,
  validateAuditStatusTransition,
  getStatusTransitionDescription,
  canAuditBeResolved,
};
