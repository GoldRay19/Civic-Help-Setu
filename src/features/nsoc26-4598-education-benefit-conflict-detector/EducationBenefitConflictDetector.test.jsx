import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import EducationBenefitConflictDetector from './EducationBenefitConflictDetector';

describe('EducationBenefitConflictDetector page', () => {
  it('renders the full comparison, catalogue, clause review and history navigation', () => {
    const html = renderToStaticMarkup(<EducationBenefitConflictDetector />);
    expect(html).toContain('Student Public Education Benefit Eligibility Rule Conflict Detector');
    expect(html).toContain('Compare schemes');
    expect(html).toContain('Rule catalogue');
    expect(html).toContain('Add / review clause');
    expect(html).toContain('Corrections &amp; history');
  });

  it('communicates no automatic fraud or eligibility determination', () => {
    const html = renderToStaticMarkup(<EducationBenefitConflictDetector />);
    expect(html).toContain('never labels a student');
    expect(html).toContain('not eligibility');
    expect(html).toContain('Silence is not a rule');
  });

  it('provides official discovery links and source verification fields', () => {
    const html = renderToStaticMarkup(<EducationBenefitConflictDetector />);
    expect(html).toContain('National Scholarship Portal');
    expect(html).toContain('University Grants Commission');
    expect(html).toContain('Official source URL');
    expect(html).toContain('Page / paragraph / clause reference');
  });

  it('provides import / export and a versioned human-reviewed catalogue', () => {
    const html = renderToStaticMarkup(<EducationBenefitConflictDetector />);
    expect(html).toContain('Export my catalogue');
    expect(html).toContain('Import catalogue');
    expect(html).toContain('Version 0.1.0');
    expect(html).toContain('deliberately unverified workflow placeholders');
  });

  it('registers the feature through the auto-discovered Learn route', () => {
    const route = readFileSync(new URL('../../learn/routes/education-benefit-conflict-detector.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'education-benefit-conflict-detector'");
    expect(route).toContain("import('../../features/nsoc26-4598-education-benefit-conflict-detector/EducationBenefitConflictDetector.jsx')");
  });
});
