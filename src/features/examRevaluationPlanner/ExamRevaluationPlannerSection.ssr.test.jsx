import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ExamRevaluationPlannerSection from './ExamRevaluationPlannerSection.jsx';

describe('ExamRevaluationPlannerSection SSR', () => {
  it('renders cleanly during server-side rendering without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ExamRevaluationPlannerSection initialLanguage="en" />
      </MemoryRouter>
    );
    expect(html).toContain('Board-Specific Revaluation, Scrutiny &amp; Answer Script Planner');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Not a government authority');
  });

  it('renders cleanly without a Router wrapper (standalone compatibility)', () => {
    const html = renderToStaticMarkup(<ExamRevaluationPlannerSection />);
    expect(html).toContain('href="/student-support/exam-revaluation-inspection"');
    expect(html).toContain('href="/guides/student-exam-fee-refund"');
  });
});
