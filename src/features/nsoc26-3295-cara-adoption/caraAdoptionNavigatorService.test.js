import { describe, expect, it } from 'vitest';
import {
  ADOPTION_PATHWAYS,
  AGENCY_SAFEGUARDS,
  CARA_SOURCE_VERIFIED_AT,
  CHILD_PRIVACY_RULES,
  createProgressState,
  getAdoptionEligibilityNotice,
  getAdoptionPathway,
  getAdoptionPrivacyNotice,
  getAntiTraffickingNotice,
  getFollowUpChecklist,
  getNoMatchingNotice,
  getPostAdoptionFollowUpSchedule,
  getProgressSummary,
  getSourceFreshness,
  getSourcesForPathway,
  OFFICIAL_CARA_SOURCES,
  PAP_ELIGIBILITY_REFERENCES,
  POST_ADOPTION_SUPPORT_CHECKLIST,
  saveProgressNote,
  updateProgressStage,
  validateProgressNote,
} from './caraAdoptionNavigatorService';

describe('CARA pathway navigator data and sources', () => {
  it('provides distinct in-country, inter-country, relative and step-parent pathways', () => {
    expect(ADOPTION_PATHWAYS.map((item) => item.id)).toEqual([
      'in-country',
      'inter-country',
      'relative',
      'step-parent',
    ]);
    expect(getAdoptionPathway('relative').stages.length).toBeGreaterThan(4);
    expect(getAdoptionPathway('unknown')).toBeNull();
  });

  it('uses official CARA, CARINGS, India Code and ministry sources', () => {
    const urls = OFFICIAL_CARA_SOURCES.map((item) => item.url);
    expect(urls.some((url) => url.includes('cara.wcd.gov.in'))).toBe(true);
    expect(urls.some((url) => url.includes('carings.wcd.gov.in'))).toBe(true);
    expect(urls.some((url) => url.includes('indiacode.nic.in'))).toBe(true);
    expect(urls.every((url) => url.startsWith('https://'))).toBe(true);
    expect(CARA_SOURCE_VERIFIED_AT).toBe('2026-12-28');
    expect(PAP_ELIGIBILITY_REFERENCES.length).toBeGreaterThanOrEqual(2);
  });

  it('selects pathway-specific protocols and does not cross-mix relative and step-parent sources', () => {
    const interCountry = getSourcesForPathway('inter-country').map((item) => item.id);
    const stepParent = getSourcesForPathway('step-parent').map((item) => item.id);
    expect(interCountry).toContain('intercountry-oas-protocol');
    expect(interCountry).toContain('intercountry-relative-protocol');
    expect(stepParent).toContain('step-parent-protocol');
    expect(getSourcesForPathway('in-country').some((item) => item.id.includes('protocol'))).toBe(false);
  });

  it('marks source links current, stale or invalid by verification date', () => {
    const source = OFFICIAL_CARA_SOURCES[0];
    expect(getSourceFreshness(source).status).toBe('current');
    expect(getSourceFreshness({ ...source, verifiedAt: '2020-01-01' }).status).toBe('stale');
    expect(getSourceFreshness({ ...source, verifiedAt: 'not-a-date' }).status).toBe('invalid');
  });
});

describe('private preparation progress', () => {
  it('creates an in-memory progress record with no child profile fields', () => {
    const result = createProgressState('in-country', 'progress-1');
    expect(result.ok).toBe(true);
    expect(result.progress.retention).toBe('in-memory-only');
    expect(result.progress).not.toHaveProperty('childName');
    expect(result.progress).not.toHaveProperty('dateOfBirth');
  });

  it('updates checklist stages and calculates progress without storing child details', () => {
    let progress = createProgressState('in-country').progress;
    progress = updateProgressStage(progress, 0, true).progress;
    progress = updateProgressStage(progress, 1, true).progress;
    const summary = getProgressSummary(progress);
    expect(summary.completed).toBe(2);
    expect(summary.total).toBe(7);
    expect(summary.percent).toBe(29);
    expect(updateProgressStage(progress, 99, true).ok).toBe(false);
  });

  it('rejects identity, health and contact details in progress notes', () => {
    expect(validateProgressNote('Asked the authorised agency to confirm the next step.').ok).toBe(true);
    expect(validateProgressNote('Child name: sample child').ok).toBe(false);
    expect(validateProgressNote('DOB: 02/03/2020').ok).toBe(false);
    expect(validateProgressNote('Call 9876543210').ok).toBe(false);
    expect(validateProgressNote('x'.repeat(241)).ok).toBe(false);
  });

  it('stores a valid note only in the supplied in-memory progress object', () => {
    const progress = createProgressState('relative').progress;
    const result = saveProgressNote(progress, 0, 'Confirm the relative adoption document list.');
    expect(result.ok).toBe(true);
    expect(result.progress.stageNotes[0]).toContain('document list');
    expect(progress.stageNotes).toEqual({});
  });
});

describe('post-adoption follow-up planning', () => {
  it('creates resident-in-India reminders after 3 months and then half-yearly', () => {
    const result = getPostAdoptionFollowUpSchedule('in-country', 'resident-in-india', '2026-01-15');
    expect(result.ok).toBe(true);
    expect(result.milestones.map((item) => item.month)).toEqual([3, 9, 15, 21]);
    expect(result.milestones[0].dueDate).toBe('2026-04-15');
    expect(result.milestones[1].label).toContain('Half-yearly');
  });

  it('creates quarterly first-year and six-monthly second-year reminders for residents abroad', () => {
    const result = getPostAdoptionFollowUpSchedule('inter-country', 'habitually-abroad', '2026-01-15');
    expect(result.milestones.map((item) => item.month)).toEqual([3, 6, 9, 12, 18, 24]);
    expect(result.milestones[3].dueDate).toBe('2027-01-15');
    expect(result.milestones[4].label).toContain('Six-monthly');
  });

  it('uses residence to select follow-up planning for relative and step-parent routes', () => {
    const relative = getPostAdoptionFollowUpSchedule('relative', 'resident-in-india', '2026-02-01');
    const stepParent = getPostAdoptionFollowUpSchedule('step-parent', 'habitually-abroad', '2026-02-01');
    expect(relative.milestones).toHaveLength(4);
    expect(stepParent.milestones).toHaveLength(6);
  });

  it('handles month-end dates and rejects invalid schedule inputs', () => {
    const result = getPostAdoptionFollowUpSchedule('in-country', 'resident-in-india', '2026-01-31');
    expect(result.milestones[0].dueDate).toBe('2026-04-30');
    expect(getPostAdoptionFollowUpSchedule('in-country', 'unknown', '2026-01-01').ok).toBe(false);
    expect(getPostAdoptionFollowUpSchedule('in-country', 'resident-in-india', 'bad-date').ok).toBe(false);
  });

  it('labels all reminders as planning-only and asks users to confirm with authorities', () => {
    const result = getPostAdoptionFollowUpSchedule('in-country', 'resident-in-india', '2026-01-01');
    expect(result.milestones.every((item) => item.status === 'planning-reminder-only')).toBe(true);
    expect(result.notice).toContain('Confirm the exact report due date');
    expect(getFollowUpChecklist().length).toBeGreaterThanOrEqual(4);
  });
});

describe('child protection safeguards', () => {
  it('does not provide eligibility determinations or child matching', () => {
    expect(getAdoptionEligibilityNotice()).toContain('does not determine');
    expect(getNoMatchingNotice()).toContain('does not match children');
  });

  it('includes anti-trafficking safeguards and child privacy restrictions', () => {
    expect(AGENCY_SAFEGUARDS.join(' ')).toContain('brokers');
    expect(getAntiTraffickingNotice()).toContain('not a private purchase');
    expect(CHILD_PRIVACY_RULES.join(' ')).toContain('child name');
    expect(getAdoptionPrivacyNotice()).toContain('page memory only');
    expect(POST_ADOPTION_SUPPORT_CHECKLIST.length).toBeGreaterThanOrEqual(5);
  });
});
