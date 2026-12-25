import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GuidePage from './StudentCompetitiveExamFeeReimbursementFinder';

describe('Student Competitive Exam Fee Reimbursement Scheme Finder', () => {
  it('renders the issue-specific workflow and jurisdiction controls', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("Student Competitive Exam Fee Reimbursement Scheme Finder");
    expect(html).toContain('State / Union Territory');
    expect(html).toContain('Step-by-step checklist');
  });
  it('explains the feature-specific rules without inventing programme terms', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("This finder does not list unverified schemes or promise reimbursement. A user-added source is marked unverified until independently checked; never pay a fee on the assumption that support will be approved.");
    expect(html).toContain('Official source register');
    expect(html).toContain('not independently verified');
  });
  it('provides accessible progress and source safeguards', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-live');
    expect(html).toContain('https://');
  });
});
