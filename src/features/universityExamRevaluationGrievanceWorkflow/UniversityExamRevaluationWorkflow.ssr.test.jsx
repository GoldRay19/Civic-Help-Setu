import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import UniversityExamRevaluationWorkflow from './UniversityExamRevaluationWorkflow.jsx';

describe('UniversityExamRevaluationWorkflow SSR', () => {
  it('renders static markup cleanly without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UniversityExamRevaluationWorkflow />
      </MemoryRouter>,
    );
    expect(html).toContain('University Examination Result Revaluation &amp; Grievance Workflow');
    expect(html).toContain('Independent informational platform');
    expect(html).toContain('https://exam.du.ac.in/exam/revaluation');
  });
});
