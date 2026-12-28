import { describe, it, expect } from 'vitest';
import {
  AUDIT_STATUSES,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';
import {
  getComplaintChannelForDimension,
  getAvailableChannelsForAudit,
  getEscalationPathForObservation,
  classifyObservationWithAppealMetadata,
  validateAuditStatusTransition,
  canAuditBeResolved,
} from '../utils/complaintChannelUtils.js';

describe('Government School Building Safety — Complaint Channels & Lifecycle Transitions', () => {
  it('maps dimensions to verified HTTPS complaint channels without placeholder URLs', () => {
    for (const dim of ['classrooms', 'sanitation', 'drinkingWater', 'electricalSafety', 'fireExits', 'ramps', 'repairFollowUp']) {
      const channel = getComplaintChannelForDimension(dim);
      expect(channel.id).toBeTruthy();
      expect(channel.portalUrl.startsWith('https://')).toBe(true);
      expect(channel.portalUrl).not.toContain(' ');
    }
  });

  it('collects unique channels only for assessed dimensions', () => {
    const emptyChannels = getAvailableChannelsForAudit({
      inspectionDimensions: { classrooms: null, sanitation: null },
    });
    expect(emptyChannels).toHaveLength(0);

    const channels = getAvailableChannelsForAudit({
      inspectionDimensions: { classrooms: 40, fireExits: 25, ramps: 60 },
    });
    expect(channels.length).toBe(3);
  });

  it('builds escalation paths and appealable indicative classifications', () => {
    const path = getEscalationPathForObservation('electricalSafety', 'critical');
    expect(path.immediateAction).toBe(true);
    expect(path.fallbackChannels.length).toBeGreaterThan(0);

    const classified = classifyObservationWithAppealMetadata({
      dimensionId: 'fireExits',
      readinessScore: 25,
      flaggedCount: 2,
      schoolType: 'government',
    });
    expect(classified.indicativeOnly).toBe(true);
    expect(classified.appealable).toBe(true);
    expect(classified.suggestedSeverity).toBe('critical');
    expect(classified.suggestedTier).toBe('district');
  });

  it('enforces audit status lifecycle and blocks ACKNOWLEDGED -> RESOLVED without inspection', () => {
    expect(validateAuditStatusTransition(AUDIT_STATUSES.REPORTED, AUDIT_STATUSES.ACKNOWLEDGED).valid).toBe(true);
    expect(validateAuditStatusTransition(AUDIT_STATUSES.REPORTED, AUDIT_STATUSES.RESOLVED).valid).toBe(false);

    const blocked = validateAuditStatusTransition(AUDIT_STATUSES.ACKNOWLEDGED, AUDIT_STATUSES.RESOLVED);
    expect(blocked.valid).toBe(false);
    expect(blocked.error).toContain('cannot be marked resolved solely because it was acknowledged');

    expect(
      canAuditBeResolved({
        status: AUDIT_STATUSES.INSPECTED,
        inspectionDimensions: { classrooms: 75 },
        sourceProvenance: { isVerifiedOfficial: true },
      })
    ).toBe(true);
    expect(
      canAuditBeResolved({
        status: AUDIT_STATUSES.REPORTED,
        inspectionDimensions: { classrooms: 75 },
        sourceProvenance: { isVerifiedOfficial: true },
      })
    ).toBe(false);
  });
});
