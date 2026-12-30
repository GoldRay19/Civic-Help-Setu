import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PublicGrievanceHearingChecklist from './PublicGrievanceHearingChecklist.jsx';

describe('PublicGrievanceHearingChecklist SSR', () => {
  it('renders cleanly on the server with one h1, official source URLs, and disclaimer', () => {
    const html = renderToStaticMarkup(<PublicGrievanceHearingChecklist />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Grievance Hearing Preparation Checklist');
    expect(html).toContain('No outcome is guaranteed');
    expect(html).toContain('https://pgportal.gov.in/');
    expect(html).toContain('2026-12-30');
    expect(html).toContain('Printable hearing preparation summary');
  });
});
