import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import Explorer from './Explorer.jsx';
import ChecklistPanel from './ChecklistPanel.jsx';
import { indexRecords, records } from './catalog.js';
import routeDefs from '../../learn/routes/road-safety-audit.js';

describe('District Road Safety Audit Explorer SSR & route smoke tests (#5460)', () => {
  const catalogue = indexRecords(records);

  it('registers the /learn/road-safety-audit route entry', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('road-safety-audit');
    expect(typeof routeDefs[0].load).toBe('function');
    expect(routeDefs[0].title).toBeTruthy();
  });

  it('renders Explorer initial loading state with landmarks, filters, disclaimer, and official sources', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Explorer referenceDate="2026-12-25" />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('District Road Safety Audit Recommendation');
    expect(html).toContain('Checking live source review status');
    expect(html).toContain('Reliability &amp; privacy notice:');
    expect(html).toContain('Never enter passwords');
    expect(html).toContain('Channel 1 · Official public records');
    expect(html).toContain('MoRTH Road Safety Audit Guidelines');
    expect(html).toContain('https://morth.nic.in/');
    expect(html).toContain('https://nhai.gov.in/');
    expect(html).toContain('https://eprocure.gov.in/');
    expect(html).toContain('https://rtionline.gov.in/');
    expect(html).toContain('https://pgportal.gov.in/');
  });

  it('renders stale-source warnings when referenceDate exceeds staleAfterDays', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Explorer referenceDate="2027-02-15" />
      </MemoryRouter>,
    );

    expect(html).toContain('data-stale="true"');
    expect(html).toContain('Stale source warning:');
  });

  it('renders ChecklistPanel empty guidance when no supported jurisdiction is selected', () => {
    const html = renderToStaticMarkup(
      <ChecklistPanel rows={catalogue} reviews={{}} jurisdiction="" referenceDate="2026-12-25" />,
    );

    expect(html).toContain('Select a supported jurisdiction');
  });

  it('renders ChecklistPanel with distinct Official, Community, and Private sections plus export gate', () => {
    const html = renderToStaticMarkup(
      <ChecklistPanel
        rows={catalogue}
        reviews={{ 'mh-transport-portal': { state: 'approved', revision: 0, reason: null } }}
        jurisdiction="MH"
        referenceDate="2026-12-25"
      />,
    );

    expect(html).toContain('Enquiry &amp; corrective-work follow-up planner · Maharashtra');
    expect(html).toContain('Status history · Official public records');
    expect(html).toContain('Community observations · Unverified');
    expect(html).toContain('Private user note · Local only');
    expect(html).toContain('Document dependencies');
    expect(html).toContain('Suggested follow-up actions');
    expect(html).toContain('data-reviewed="false"');
    expect(html).toContain('Include private user notes in exported summary/JSON (off by default)');
  });
});
