import { describe, expect, it } from 'vitest';
import {
  addRtiDays, buildRecordRequest, formatRtiSummary, planRtiTimeline,
  restoreRtiSession, serializeRtiSession, suggestRtiAuthority, validProofSuffix, validRtiDate,
  RTI_PLANNER_SOURCES,
} from './rtiDeadlinePlanner';

describe('RTI deadline planner', () => {
  const verifiedPlan = (input) =>
    planRtiTimeline({ ruleVerified: true, triggerVerified: true, ...input });

  it('validates dates and uses calendar days across month and leap boundaries', () => {
    expect(validRtiDate('2025-02-29')).toBe(false);
    expect(addRtiDays('2024-02-28', 2)).toBe('2024-03-01');
    expect(addRtiDays('2026-01-31', 30)).toBe('2026-03-02');
    expect(addRtiDays('bad', 1)).toBeNull();
  });

  it('routes central, state and local subjects without guessing an unknown jurisdiction', () => {
    expect(suggestRtiAuthority({ scope: 'central', subject: 'roads' }).source).toBe('central');
    expect(suggestRtiAuthority({ scope: 'local', state: 'Delhi', subject: 'roads' }).label).toContain('municipal');
    expect(suggestRtiAuthority({ scope: 'state', state: 'Delhi', subject: 'roads' }).label).toContain('state public works');
    expect(suggestRtiAuthority({ scope: 'state', state: 'unknown', subject: 'roads' })).toBeNull();
    expect(suggestRtiAuthority({ scope: 'central', subject: 'constructor' })).toBeNull();
  });

  it('handles no reply and partial replies with distinct appeal triggers', () => {
    const pending = verifiedPlan({ received: '2026-01-01' });
    expect(pending.responseDue).toBe('2026-01-31');
    expect(pending.firstAppealBy).toBe('2026-03-02');
    const partial = verifiedPlan({ received: '2026-01-01', outcome: 'partial', reply: '2026-02-02' });
    expect(partial.firstAppealBy).toBe('2026-03-04');
    expect(verifiedPlan({ received: '2026-01-01', outcome: 'full', reply: '2026-01-10' }).firstAppealBy).toBeNull();
  });

  it('requires transfer receipt and excludes a recorded fee interval', () => {
    const transfer = { received: '2026-01-01', transfer: '2026-01-04' };
    expect(verifiedPlan(transfer).responseDue).toBeNull();
    expect(verifiedPlan({ ...transfer, transferredReceived: '2026-01-08' }).responseDue).toBe('2026-02-07');
    const fee = { received: '2026-01-01', feeSent: '2026-01-10' };
    expect(verifiedPlan(fee).responseDue).toBeNull();
    expect(verifiedPlan({ ...fee, feePaid: '2026-01-15' }).responseDue).toBe('2026-02-05');
    expect(verifiedPlan({ ...fee, feePaid: '2026-01-09' }).ok).toBe(false);
  });

  it('keeps special cases and appeal extensions explicit', () => {
    expect(verifiedPlan({ received: '2026-01-01', life: true }).responseDue).toBeNull();
    expect(verifiedPlan({ received: '2026-01-01', thirdParty: true }).responseDue).toBe('2026-02-10');
    expect(verifiedPlan({ received: '2026-01-01', viaAssistant: true }).responseDue).toBe('2026-02-05');
    expect(verifiedPlan({ received: '2026-01-01', thirdParty: true, viaAssistant: true }).responseDue).toBeNull();
    const appeal = verifiedPlan({ received: '2026-01-01', appeal: '2026-02-10',
      appealReceived: '2026-02-10', extended: true });
    expect(appeal.firstDecisionEstimate).toBe('2026-03-12');
    expect(appeal.extendedEstimate).toBe('2026-03-27');
    expect(appeal.secondAppealBy).toBe('2026-06-25');
    expect(verifiedPlan({ received: '2026-01-01', appeal: '2026-02-10' }).firstDecisionEstimate).toBeNull();
    expect(verifiedPlan({ received: '2026-01-01', appeal: '2026-02-10', appealReceived: '2026-02-09' }).ok).toBe(false);
    expect(verifiedPlan({ received: '2026-01-01', outcome: 'partial' }).ok).toBe(false);
    expect(verifiedPlan({ received: '2026-01-01', decision: '2026-02-01' }).ok).toBe(false);
  });

  it('creates focused drafts and exports only an explicitly supplied short proof suffix', () => {
    expect(buildRecordRequest({ subject: 'roads', recordRef: 'Ward 4 work', period: 'April 2025' })).toContain('approved work order');
    expect(buildRecordRequest({ subject: 'roads', recordRef: '', period: '2025' })).toBeNull();
    expect(validProofSuffix('12345678')).toBe(false);
    expect(validProofSuffix('AB12')).toBe(true);
    const summary = formatRtiSummary({ plan: verifiedPlan({ received: '2026-01-01' }), recorded: { received: '2026-01-01' } });
    expect(summary).toContain('Receipt: 2026-01-01');
    expect(summary).toContain('Masked payment reference suffix: None');
    expect(summary).toContain('https://upload.indiacode.nic.in/');
    expect(summary).toContain(RTI_PLANNER_SOURCES.act.lastVerifiedAt);
    expect(summary).toContain(RTI_PLANNER_SOURCES.act.jurisdiction);
  });

  it('saves only consented structured fields and rejects invalid session data', () => {
    const saved = serializeRtiSession({ received: '2026-01-01', scope: 'central', subject: 'roads',
      proof: 'AB12', recordRef: 'private text', draft: 'private draft' }, [0, 99]);
    expect(saved.fields.recordRef).toBeUndefined();
    expect(saved.fields.draft).toBeUndefined();
    expect(saved.checks).toEqual([0]);
    expect(restoreRtiSession(JSON.stringify(saved))).toEqual(saved);
    expect(restoreRtiSession('{bad')).toBeNull();
    expect(serializeRtiSession({ proof: '123456' })).toBeNull();
  });

  it('withholds all date ranges until the rule and triggering event are verified', () => {
    const input = { received: '2026-01-01' };
    expect(planRtiTimeline(input)).toMatchObject({
      ok: true,
      awaitingVerification: true,
      responseDue: null,
      firstAppealBy: null,
      transferEstimate: null,
    });
    expect(planRtiTimeline({ ...input, ruleVerified: true }).awaitingVerification).toBe(true);
    expect(verifiedPlan(input).responseDue).toBe('2026-01-31');
  });
});
