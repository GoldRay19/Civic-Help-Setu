import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import StudentScholarshipStatusGuide from './StudentScholarshipStatusGuide.jsx';

describe('StudentScholarshipStatusGuide SSR smoke test', () => {
  it('renders valid static markup without browser globals', () => {
    const html = renderToStaticMarkup(<StudentScholarshipStatusGuide />);
    expect(html).toContain('Student Scholarship Application Status');
    expect(html).toContain('cannot guarantee approval');
    expect(html).toContain('https://scholarships.gov.in/');
    expect(html).toContain('role="tablist"');
  });
});
