import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GuidePage from './StudentCampusBicycleMobilityDirectory';

describe('Student Campus Bicycle and Shared Mobility Scheme Directory', () => {
  it('renders the campus mobility workflow and jurisdiction selector', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("Student Campus Bicycle and Shared Mobility Scheme Directory");
    expect(html).toContain('State / Union Territory');
    expect(html).toContain('Step-by-step checklist');
  });
  it('does not assume a campus programme or invent financial terms', () => {
    const html = renderToStaticMarkup(<GuidePage />);
    expect(html).toContain("No campus is assumed to offer a bicycle programme. Availability and all financial terms must be confirmed with the institution; this directory does not collect deposits or reserve vehicles.");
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
