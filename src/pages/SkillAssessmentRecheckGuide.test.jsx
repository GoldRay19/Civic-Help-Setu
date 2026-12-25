import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SkillAssessmentRecheckGuide from './SkillAssessmentRecheckGuide';

describe('SkillAssessmentRecheckGuide', () => {
  it('renders the issue-specific authority, steps, checklist, source freshness and privacy guidance', () => {
    const html = renderToStaticMarkup(<SkillAssessmentRecheckGuide />);
    expect(html).toContain("Government Skill Training Assessment Recheck and Result Correction Guide");
    expect(html).toContain('Who makes the decision?');
    expect(html).toContain('Preparation checklist');
    expect(html).toContain('Last verified locally: not yet verified');
    expect(html).toContain('never disclose OTPs or passwords');
    expect(html).toContain('Live source status is not connected');
    expect(html).toContain('Print this guide');
    expect(html).toContain('role="status"');
  });

  it('includes the expected official source links', () => {
    const html = renderToStaticMarkup(<SkillAssessmentRecheckGuide />);
    expect(html).toContain("https://www.skillindiadigital.gov.in/");
    expect(html).toContain("https://ncvet.gov.in/");
  });
});
