import { describe, expect, it } from 'vitest';
import {
  RESTRICTED_DISCLOSURE_TOPICS,
  SAFE_PUBLIC_REQUESTS,
  buildPrivateHazardReport,
  buildSafeDisclosureChecklist,
  classifyDisclosureRequest,
  evaluatePublicRequest,
} from './safe-disclosure.js';
import {
  buildAccessibleFormatRequest,
  buildTemplateQuestions,
  getRequestTemplate,
  routeConcern,
  REQUEST_TEMPLATES,
} from './request-templates.js';

describe('safe disclosure boundaries', () => {
  it('maintains a defined list of restricted topic types', () => {
    expect(RESTRICTED_DISCLOSURE_TOPICS.length).toBeGreaterThanOrEqual(8);
  });

  it('offers a safe alternative for each restricted topic', () => {
    for (const topic of RESTRICTED_DISCLOSURE_TOPICS) {
      expect(topic.safeAlternative.length).toBeGreaterThan(10);
      expect(topic.reason.length).toBeGreaterThan(10);
    }
  });

  it('detects requests mentioning door access credentials', () => {
    const result = classifyDisclosureRequest('Please share door codes and access cards.');
    expect(result.restricted).toBe(true);
  });

  it('detects a request for detailed camera coverage', () => {
    const result = classifyDisclosureRequest('I need the CCTV locations and blind spots.');
    expect(result.restricted).toBe(true);
  });

  it('detects personal movement lists', () => {
    const result = classifyDisclosureRequest('Please provide named staff and visitor movement lists.');
    expect(result.restricted).toBe(true);
  });

  it('does not flag a plain visitor instruction request', () => {
    const result = classifyDisclosureRequest('Please share public visitor evacuation instructions.');
    expect(result.restricted).toBe(false);
  });

  it('returns a manual review reminder when no restricted phrase is detected', () => {
    expect(classifyDisclosureRequest('Accessible visitor entrance').message).toContain('Review manually');
  });

  it('provides a practical safe disclosure checklist', () => {
    const checklist = buildSafeDisclosureChecklist();
    expect(checklist.length).toBeGreaterThanOrEqual(8);
    expect(checklist.join(' ').toLowerCase()).toContain('access codes');
  });

  it('requires a stated purpose before a request is ready', () => {
    const result = evaluatePublicRequest({ purpose: '', details: 'Public visitor information' });
    expect(result.ready).toBe(false);
    expect(result.issues).toContain('State the public information or accessibility purpose.');
  });

  it('rejects a request that includes personal data', () => {
    const result = evaluatePublicRequest({ purpose: 'Public information', details: 'Visitor evacuation policy', includesPersonalData: true });
    expect(result.ready).toBe(false);
    expect(result.issues.some((issue) => issue.includes('personal details'))).toBe(true);
  });

  it('rejects restricted wording even when a purpose is supplied', () => {
    const result = evaluatePublicRequest({ purpose: 'Public safety', details: 'Share security guard patrol schedules' });
    expect(result.ready).toBe(false);
    expect(result.restrictedMatches.length).toBeGreaterThan(0);
  });

  it('allows a general public information request to proceed to manual review', () => {
    const result = evaluatePublicRequest({ purpose: 'Accessible visitor information', details: 'Public entrance and accessible exit instructions' });
    expect(result.ready).toBe(true);
  });

  it('creates a factual private hazard report and removes markup', () => {
    const report = buildPrivateHazardReport({
      facility: '<script>Public library',
      location: 'Main visitor corridor',
      observedOn: '2026-12-30',
      barrier: 'Exit route blocked by stored material',
      immediateRisk: 'Visitors cannot pass freely',
    });
    expect(report).not.toContain('<script>');
    expect(report).toContain('does not make a finding');
    expect(report).toContain('Main visitor corridor');
  });

  it('does not make a hazard report an emergency dispatch', () => {
    const report = buildPrivateHazardReport({});
    expect(report).toContain('Please confirm receipt');
    expect(report).toContain('[Public facility]');
  });
});

describe('request template and routing rules', () => {
  it('provides separate templates for common public enquiries', () => {
    expect(REQUEST_TEMPLATES.length).toBeGreaterThanOrEqual(7);
  });

  it('returns null for an unknown template', () => {
    expect(getRequestTemplate('unknown')).toBeNull();
  });

  it('builds a neutral list of questions for a known template', () => {
    const questions = buildTemplateQuestions(getRequestTemplate('accessible-exit'), {
      facility: 'Civic centre',
      jurisdiction: 'Local authority',
      observation: 'Lift unavailable',
    });
    expect(questions.join(' ')).toContain('accessible public exit');
    expect(questions.join(' ')).toContain('Civic centre');
  });

  it('does not create questions for a missing template', () => {
    expect(buildTemplateQuestions(null)).toEqual([]);
  });

  it('supports accessible information formats with safe fallback', () => {
    expect(buildAccessibleFormatRequest('large print')).toContain('large print');
    expect(buildAccessibleFormatRequest('unknown format')).toContain('plain text');
    expect(buildAccessibleFormatRequest('Braille', '<script>Hindi')).not.toContain('<script>');
  });

  it('routes immediate danger to the local emergency response', () => {
    const result = routeConcern({ category: 'accessibility', immediateDanger: true });
    expect(result.route).toContain('emergency');
    expect(result.note).toContain('Do not wait');
  });

  it('routes a blocked exit to facility safety staff and competent authority', () => {
    expect(routeConcern({ category: 'blocked-exit' }).route).toContain('fire or building authority');
  });

  it('routes accessibility concerns to an accessibility contact', () => {
    expect(routeConcern({ category: 'accessibility' }).route).toContain('accessibility contact');
  });

  it('uses facility administration for a general information request', () => {
    expect(routeConcern({ category: 'information' }).route).toContain('Facility administration');
  });
});
