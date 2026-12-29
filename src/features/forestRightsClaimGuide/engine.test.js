import { describe, expect, it } from 'vitest';
import {
  buildChecklistCsv,
  buildCorrectionReportText,
  buildEvidenceChecklist,
  buildPlainTextSummary,
  buildRecordChecklist,
  calculateAppealWindow,
  evaluateSourceFreshness,
  getSourceById,
  getUiStateDescriptor,
  resolveClaimRoute,
} from './engine.js';
import { clearLocalState, loadLocalState, saveLocalState, STORAGE_KEY } from './storage.js';

describe('engine branching, jurisdiction variations & failure cases (#7319)', () => {
  it('routes state profiles accurately and surfaces conflicting/expired/unavailable alerts', () => {
    const mhRoute = resolveClaimRoute(
      {
        stateId: 'maharashtra',
        claimType: 'cfrr',
        claimantCategory: 'fdst',
        stage: 'preparing',
        rejectionReason: 'not_stated',
      },
      '2026-12-29'
    );
    expect(mhRoute.hasConflictWarning).toBe(true);
    expect(mhRoute.formLabel).toContain('Form C');
    expect(mhRoute.qualityAlerts.some((a) => a.status === 'conflicting')).toBe(true);

    const tgRoute = resolveClaimRoute(
      {
        stateId: 'telangana',
        claimType: 'ifr',
        claimantCategory: 'fdst',
        stage: 'gram_sabha_filed',
        rejectionReason: 'not_stated',
      },
      '2026-12-29'
    );
    expect(tgRoute.qualityAlerts.some((a) => a.status === 'expired')).toBe(true);

    const unknownRoute = resolveClaimRoute(
      {
        stateId: 'not_in_catalog',
        claimType: 'ifr',
        claimantCategory: 'otfd',
        stage: 'unknown',
        rejectionReason: 'not_stated',
      },
      '2026-12-29'
    );
    expect(unknownRoute.stateProfile.id).toBe('other_ut');
    expect(unknownRoute.qualityAlerts.some((a) => a.status === 'unavailable')).toBe(true);
  });

  it('evaluates source freshness across complete, superseded, outdated, and missing states', () => {
    const act = getSourceById('src-central-fra-act-2006');
    expect(evaluateSourceFreshness(act, '2026-12-29').status).toBe('fresh');
    expect(evaluateSourceFreshness(act, '2028-06-01').status).toBe('outdated');

    const baseRules = getSourceById('src-central-fra-rules-2007');
    expect(evaluateSourceFreshness(baseRules, '2026-12-29').status).toBe('superseded');

    expect(evaluateSourceFreshness(null, '2026-12-29').status).toBe('unavailable');
  });

  it('branches Gram Sabha records and Rule 13 evidence by claim type and claimant category', () => {
    const ifrRecords = buildRecordChecklist('ifr', ['rec-meeting-notice']);
    const habitatRecords = buildRecordChecklist('habitat', []);
    expect(ifrRecords.completedCount).toBe(1);
    expect(ifrRecords.items.some((i) => i.id === 'rec-pvtg-consultation')).toBe(false);
    expect(habitatRecords.items.some((i) => i.id === 'rec-pvtg-consultation')).toBe(true);

    const cfrrRecords = buildRecordChecklist('cfrr', []);
    expect(cfrrRecords.items.some((i) => i.id === 'rec-cfrr-committee')).toBe(true);

    const otfdEvidence = buildEvidenceChecklist('ifr', 'otfd', ['ev-rule13-elders']);
    expect(otfdEvidence.items.some((i) => i.id === 'ev-rule13-genealogy')).toBe(true);
    expect(otfdEvidence.rule13MinMet).toBe(false);

    const metEvidence = buildEvidenceChecklist('ifr', 'fdst', [
      'ev-rule13-elders',
      'ev-rule13-physical',
    ]);
    expect(metEvidence.rule13MinMet).toBe(true);
  });

  it('calculates 60-day statutory petition windows and flags urgent/elapsed/invalid states', () => {
    const open = calculateAppealWindow(
      { stage: 'rejected_sdlc', receiptDate: '2026-12-01' },
      '2026-12-29'
    );
    expect(open.ok).toBe(true);
    expect(open.deadlineIso).toBe('2027-01-30');
    expect(open.status).toBe('open');
    expect(open.caveat).toContain('cannot guarantee');

    const urgent = calculateAppealWindow(
      { stage: 'rejected_sdlc', receiptDate: '2026-11-05' },
      '2026-12-29'
    );
    expect(urgent.status).toBe('urgent');

    const elapsed = calculateAppealWindow(
      { stage: 'rejected_dlc', receiptDate: '2026-09-01' },
      '2026-12-29'
    );
    expect(elapsed.status).toBe('elapsed');
    expect(elapsed.statutoryBasis).toContain('does not create an appellate tribunal');

    const bad = calculateAppealWindow(
      { stage: 'preparing', receiptDate: '2026-12-01' },
      '2026-12-29'
    );
    expect(bad.ok).toBe(false);
  });

  it('exports privacy-redacted plain-text summary, formula-safe CSV, and correction draft', () => {
    const selection = {
      stateId: 'odisha',
      claimType: 'ifr',
      claimantCategory: 'otfd',
      stage: 'rejected_sdlc',
      rejectionReason: 'otfd_75yr_dispute',
    };
    const route = resolveClaimRoute(selection, '2026-12-29');
    const records = buildRecordChecklist('ifr', ['rec-gs-resolution']);
    const evidence = buildEvidenceChecklist('ifr', 'otfd', ['ev-rule13-elders', 'ev-rule13-genealogy']);
    const appeal = calculateAppealWindow({ stage: 'rejected_sdlc', receiptDate: '2026-12-01' }, '2026-12-29');

    const summary = buildPlainTextSummary({
      selection,
      route,
      recordChecklist: records,
      evidenceChecklist: evidence,
      appealWindow: appeal,
      maskedRefInput: 'GS-2026-7788',
      personalNotes: 'Call 9876543210 about Compartment B-12',
      referenceIso: '2026-12-29',
    });
    expect(summary).toContain('********7788');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('B-12');
    expect(summary).toContain('₹0');

    const csv = buildChecklistCsv(records, evidence, route);
    expect(csv).toContain('"Gram Sabha Record"');
    expect(csv).toContain('"Rule 13 Evidence"');

    const corr = buildCorrectionReportText(
      {
        sourceId: 'src-state-odisha-stsc',
        category: 'broken_link',
        suggestedUrl: 'https://stsc.odisha.gov.in',
        description: 'Contact page moved; contact 9876543210',
      },
      '2026-12-29'
    );
    expect(corr).not.toContain('9876543210');
    expect(corr).toContain('NOT uploaded automatically');
  });

  it('handles storage failures, corrupt JSON, and explicit clear safely', () => {
    const brokenStorage = {
      getItem: () => '{bad json',
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    const loaded = loadLocalState(brokenStorage);
    expect(loaded.mode).toBe('memory');
    expect(loaded.warning).toBeTruthy();

    const saved = saveLocalState(
      { stateId: 'odisha', personalNotes: 'Aadhaar 1234 5678 9012' },
      brokenStorage
    );
    expect(saved.saved).toBe(true);
    expect(saved.mode).toBe('memory');
    expect(saved.warning).toContain('memory');

    const cleared = clearLocalState(brokenStorage);
    expect(cleared.cleared).toBe(false);
    expect(cleared.warning).toBeTruthy();

    const mem = new Map();
    const okStorage = {
      getItem: (k) => mem.get(k) || null,
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k),
    };
    saveLocalState({ stateId: 'kerala', personalNotes: 'phone 9876543210' }, okStorage);
    expect(mem.get(STORAGE_KEY)).not.toContain('9876543210');
    expect(loadLocalState(okStorage).state.stateId).toBe('kerala');
    expect(clearLocalState(okStorage).cleared).toBe(true);
  });

  it('provides descriptors for loading, empty, and error UI states', () => {
    expect(getUiStateDescriptor('loading').title).toContain('Loading');
    expect(getUiStateDescriptor('empty').title).toContain('No matching');
    expect(getUiStateDescriptor('error').title).toContain('Could not display');
    expect(getUiStateDescriptor('ready')).toBeNull();
  });
});
