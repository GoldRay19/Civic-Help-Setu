import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  COMPENSATION_CHANNELS,
  SOURCE_RECORDS,
  getApplicableSources,
  getSourceFreshness,
  getSupersededOrderReferences,
  indexSources,
} from './catalog';
import {
  ALLOW_COMPENSATION_CALCULATION,
  buildRedactedSummary,
  checkRevisedSchemeOrder,
  createBlankDraft,
  detectJointApplicantIssues,
  detectSurveyMismatches,
  evaluateDraft,
  generateChecklist,
  getGrievanceAndAppealPlan,
  inspectSensitiveText,
  validateDraft,
} from './engine';
import {
  STORAGE_KEY,
  clearDraftStore,
  loadDraftStore,
  parseImportedDraft,
  saveDraftStore,
} from './storage';

const AS_OF = '2026-12-25';

describe('Disaster relief authority catalog', () => {
  it('validates all official sources with authority, jurisdiction, effectiveDate, and lastVerified', () => {
    const indexed = indexSources(SOURCE_RECORDS);
    expect(indexed.length).toBe(SOURCE_RECORDS.length);
    for (const src of indexed) {
      expect(src.authority.length).toBeGreaterThan(3);
      expect(src.jurisdiction.length).toBeGreaterThan(3);
      expect(src.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.url.startsWith('https://')).toBe(true);
      expect(src.effectiveDate <= src.lastVerified).toBe(true);
    }
  });

  it('rejects insecure URLs, invalid dates, and conflicting duplicates', () => {
    const base = SOURCE_RECORDS[0];
    expect(() => indexSources([{ ...base, url: 'http://ndma.gov.in/' }])).toThrow();
    expect(() => indexSources([{ ...base, effectiveDate: '2026-12-30', lastVerified: '2026-12-20' }])).toThrow();
    expect(() => indexSources([base, { ...base, authority: 'Tampered' }])).toThrow();
  });

  it('reports verified vs stale vs unverified source freshness', () => {
    const src = SOURCE_RECORDS.find((s) => s.id === 'up-rahat-commissioner');
    expect(getSourceFreshness(src, '2026-12-25').code).toBe('verified');
    expect(getSourceFreshness(src, '2027-04-01').code).toBe('stale');
    expect(getSourceFreshness(src, '2026-01-01').code).toBe('unverified');
  });

  it('clearly separates government relief from private insurance channels', () => {
    const gov = COMPENSATION_CHANNELS.filter((c) => c.category === 'government');
    const insurance = COMPENSATION_CHANNELS.filter((c) => c.category === 'insurance');
    expect(gov.map((c) => c.id)).toEqual(['immediate_relief', 'ex_gratia']);
    expect(insurance.map((c) => c.id)).toEqual(['insurance']);
    expect(insurance[0].keyDistinction).toMatch(/Separate from government relief/i);
  });

  it('tracks superseded scheme orders for revision checks', () => {
    const superseded = getSupersededOrderReferences();
    expect(superseded.some((item) => item.oldOrderRef === 'UP-RAHAT-ORDER-2024-R1')).toBe(true);
    expect(superseded.some((item) => item.oldOrderRef === 'PMFBY-OG-2020-V1')).toBe(true);
  });
});

describe('Incident pathways (flood, fire, storm, crop_damage, dwelling_damage)', () => {
  it.each([
    ['flood', 'UP-PRAYAGRAJ', 'flood_depth_context'],
    ['fire', 'DL-CENTRAL', 'fire_incident_report'],
    ['storm', 'OD-PURI', 'weather_alert_note'],
    ['crop_damage', 'MH-KOLHAPUR', 'land_holding_record'],
    ['dwelling_damage', 'UP-GORAKHPUR', 'dwelling_ownership_or_rent'],
  ])('generates pathway-specific checklist and source guidance for %s in %s', (pathway, districtId, expectedDocId) => {
    const draft = createBlankDraft({ districtId, pathway, channelType: 'ex_gratia' });
    const evaluation = evaluateDraft(draft, SOURCE_RECORDS, AS_OF);

    expect(evaluation.allowsCompensationCalculation).toBe(false);
    expect(ALLOW_COMPENSATION_CALCULATION).toBe(false);
    expect(evaluation.checklist.some((d) => d.id === expectedDocId)).toBe(true);
    expect(evaluation.missingDocuments.length).toBeGreaterThan(0);
    expect(evaluation.applicableSources.length).toBeGreaterThan(0);
    expect(evaluation.grievancePlan.isInsurance).toBe(false);
  });

  it('switches crop damage under insurance channel to private/PMFBY checklist and IRDAI grievance route', () => {
    const draft = createBlankDraft({
      districtId: 'MH-PUNE',
      pathway: 'crop_damage',
      channelType: 'insurance',
    });
    const checklist = generateChecklist(draft);
    const grievance = getGrievanceAndAppealPlan(draft);

    expect(checklist.some((d) => d.id === 'insurance_policy_copy')).toBe(true);
    expect(checklist.some((d) => d.id === 'crop_loss_intimation')).toBe(true);
    expect(grievance.isInsurance).toBe(true);
    expect(grievance.distinctionWarning).toMatch(/NOT a government ex-gratia/i);
    expect(grievance.steps.join(' ')).toMatch(/IRDAI|Ombudsman/i);
  });

  it('filters applicable sources to the chosen district and national frameworks', () => {
    const upSources = getApplicableSources('UP-PRAYAGRAJ', 'flood');
    expect(upSources.some((s) => s.id === 'up-rahat-commissioner')).toBe(true);
    expect(upSources.some((s) => s.id === 'od-src-relief')).toBe(false);
  });

  it('does not calculate or promise compensation amounts in summaries', () => {
    const draft = createBlankDraft({ districtId: 'OD-PURI', pathway: 'storm' });
    const evaluation = evaluateDraft(draft, SOURCE_RECORDS, AS_OF);
    const text = buildRedactedSummary(draft, evaluation, AS_OF);
    expect(text).toMatch(/Does NOT calculate or promise compensation/i);
    expect(text).not.toMatch(/₹\s?\d|Rs\.?\s?\d|payout:\s*\d/i);
  });
});

describe('Joint applicants pathway', () => {
  it('flags missing consent, share mismatch, duplicate individual ref, invalid count, and heirship gap', () => {
    const draft = createBlankDraft({
      districtId: 'DL-EAST',
      pathway: 'dwelling_damage',
      applicantMode: 'joint',
      jointApplicantCount: 1,
      jointConsentStatus: 'pending',
      ownershipShareStatus: 'mismatch',
      hasDuplicateIndividualRef: true,
      hasDeceasedCoOwner: true,
    });
    const issues = detectJointApplicantIssues(draft);
    const ids = issues.map((i) => i.id);

    expect(ids).toContain('joint-count-invalid');
    expect(ids).toContain('joint-consent-pending');
    expect(ids).toContain('joint-share-mismatch');
    expect(ids).toContain('joint-duplicate-risk');
    expect(ids).toContain('joint-heirship-gap');

    const checklist = generateChecklist(draft);
    expect(checklist.some((d) => d.id === 'joint_applicant_consent')).toBe(true);
    expect(checklist.some((d) => d.id === 'heirship_or_succession_note' && d.required)).toBe(true);
  });

  it('clears joint applicant issues when consent, count, shares, and heirship docs are resolved', () => {
    const draft = createBlankDraft({
      districtId: 'DL-EAST',
      pathway: 'dwelling_damage',
      applicantMode: 'joint',
      jointApplicantCount: 2,
      jointConsentStatus: 'all_confirmed',
      ownershipShareStatus: 'consistent',
      hasDuplicateIndividualRef: false,
      hasDeceasedCoOwner: true,
      documents: { heirship_or_succession_note: 'have' },
    });
    expect(detectJointApplicantIssues(draft)).toHaveLength(0);
  });
});

describe('Survey mismatch & inconsistent record detection', () => {
  it('detects category mismatch, severity mismatch, unit count mismatch, date conflicts, and missing proof', () => {
    const draft = createBlankDraft({
      districtId: 'UP-VARANASI',
      pathway: 'dwelling_damage',
      incidentDate: '2026-08-10',
      applicationDate: '2026-08-05',
      surveyDate: '2026-08-09',
      surveyStage: 'completed',
      surveyRef: '',
      surveyPathwayRecorded: 'flood',
      reportedSeverity: 'total',
      surveySeverity: 'minor',
      reportedUnitCount: 3,
      surveyUnitCount: '1',
      applicationStatus: 'closed_rejected',
      statusUpdates: [],
      documents: { survey_acknowledgement: 'inconsistent' },
    });

    const mismatches = detectSurveyMismatches(draft);
    const ids = mismatches.map((m) => m.id);
    expect(ids).toContain('survey-pathway-mismatch');
    expect(ids).toContain('survey-severity-mismatch');
    expect(ids).toContain('survey-unit-mismatch');
    expect(ids).toContain('date-app-before-incident');
    expect(ids).toContain('date-survey-before-incident');
    expect(ids).toContain('rejected-without-written-update');

    const evaluation = evaluateDraft(draft, SOURCE_RECORDS, AS_OF);
    expect(evaluation.inconsistentDocuments.map((d) => d.id)).toContain('survey_acknowledgement');
  });

  it('flags completed survey without date or ref, and correction notice with unconfirmed survey', () => {
    const draft = createBlankDraft({
      surveyStage: 'completed',
      surveyDate: '',
      surveyRef: '',
    });
    expect(detectSurveyMismatches(draft).map((m) => m.id)).toContain('survey-completed-no-proof');

    const draftWithNotice = createBlankDraft({
      surveyStage: 'not_requested',
      correctionNotices: [{ id: 'n1', date: '2026-10-01', dueDate: '2026-10-15', reference: 'NOT-1', summary: 'Missing photo log', resolved: false }],
    });
    expect(detectSurveyMismatches(draftWithNotice).map((m) => m.id)).toContain('deficiency-without-survey-status');
  });
});

describe('Revised scheme orders', () => {
  it('flags drafts citing a superseded order and includes updated checklist docs', () => {
    const draft = createBlankDraft({
      districtId: 'UP-PRAYAGRAJ',
      pathway: 'flood',
      channelType: 'ex_gratia',
      citedSchemeOrderRef: 'UP-RAHAT-ORDER-2024-R1',
    });
    const rev = checkRevisedSchemeOrder(draft, SOURCE_RECORDS, AS_OF);
    expect(rev.hasRevisionAlert).toBe(true);
    expect(rev.alerts[0].id).toBe('superseded-order');
    expect(rev.alerts[0].newOrderRef).toBe('UP-RAHAT-ORDER-2026-R2');

    const checklist = generateChecklist(draft);
    expect(checklist.some((d) => d.id === 'written_deficiency_reply' && d.sourceTagged)).toBe(true);
  });

  it('flags stale authority sources when verification date is outside review window', () => {
    const draft = createBlankDraft({
      districtId: 'OD-CUTTACK',
      pathway: 'storm',
      channelType: 'ex_gratia',
    });
    const rev = checkRevisedSchemeOrder(draft, SOURCE_RECORDS, '2027-06-01');
    expect(rev.alerts.some((a) => a.id === 'stale-authority-source')).toBe(true);
  });

  it('flags different order references without crashing', () => {
    const draft = createBlankDraft({
      districtId: 'MH-THANE',
      pathway: 'crop_damage',
      channelType: 'insurance',
      citedSchemeOrderRef: 'CUSTOM-OLD-2021',
    });
    const rev = checkRevisedSchemeOrder(draft, SOURCE_RECORDS, AS_OF);
    expect(rev.alerts.some((a) => a.id === 'different-order-ref')).toBe(true);
  });
});

describe('Privacy and sensitive-data guard', () => {
  it.each([
    'Account number 123456789012',
    'IFSC SBIN0001234',
    'Pay via name@okaxis',
    'OTP 482910',
    'Aadhaar 2345 6789 0123',
    'Contact me at user@gmail.com',
  ])('blocks sensitive string: %s', (input) => {
    expect(inspectSensitiveText(input).clean).toBe(false);
  });

  it('allows clean civic tracking references and notes', () => {
    expect(inspectSensitiveText('RELIEF-2026-0412').clean).toBe(true);
    expect(inspectSensitiveText('File moved to Tehsil office for spot inspection.').clean).toBe(true);
  });

  it('rejects drafts with future dates or sensitive content in logs', () => {
    const bad = createBlankDraft({
      incidentDate: '2027-01-01',
      statusUpdates: [{ id: '1', date: '2026-10-01', reference: 'REF-1', summary: 'Shared OTP 123456', writtenCopy: false }],
    });
    const errors = validateDraft(bad, AS_OF);
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Offline draft storage & JSON backup validation', () => {
  beforeEach(() => {
    const store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('persists, reloads, and clears only this hub storage key', () => {
    localStorage.setItem('unrelated-key', 'keep-me');
    const draft = createBlankDraft({ title: 'Flood follow-up', districtId: 'UP-PRAYAGRAJ' });
    expect(saveDraftStore([draft], draft.id).ok).toBe(true);

    const loaded = loadDraftStore();
    expect(loaded.drafts).toHaveLength(1);
    expect(loaded.drafts[0].title).toBe('Flood follow-up');

    clearDraftStore();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem('unrelated-key')).toBe('keep-me');
  });

  it('recovers gracefully from corrupt or outdated offline storage', () => {
    localStorage.setItem(STORAGE_KEY, '{not-json');
    expect(loadDraftStore().drafts).toEqual([]);
    expect(loadDraftStore().warning).toMatch(/Could not read/i);

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 99, drafts: [] }));
    expect(loadDraftStore().warning).toMatch(/outdated/i);
  });

  it('validates imported JSON backups and rejects unknown fields or sensitive data', () => {
    const valid = createBlankDraft({ title: 'Backup draft', pathway: 'fire' });
    const okResult = parseImportedDraft(JSON.stringify(valid));
    expect(okResult.ok).toBe(true);
    expect(okResult.draft.pathway).toBe('fire');

    expect(parseImportedDraft(JSON.stringify({ ...valid, bankAccount: '1234567890' })).ok).toBe(false);
    expect(parseImportedDraft(JSON.stringify({ ...valid, privateNotes: 'IFSC SBIN0001234' })).ok).toBe(false);
    expect(parseImportedDraft('not json').ok).toBe(false);
  });
});
