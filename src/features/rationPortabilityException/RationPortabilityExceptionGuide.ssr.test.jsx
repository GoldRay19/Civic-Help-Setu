import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OneNationOneRationCardPortabilityWorkspace from '../../pages/OneNationOneRationCardPortabilityWorkspace';
import RationPortabilityExceptionGuide from './RationPortabilityExceptionGuide';

describe('RationPortabilityExceptionGuide — SSR smoke & state verification', () => {
  it('mounts cleanly inside existing OneNationOneRationCardPortabilityWorkspace', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OneNationOneRationCardPortabilityWorkspace />
      </MemoryRouter>
    );
    expect(html).toContain('One Nation One Ration Card Portability Troubleshooter');
    expect(html).toContain('Migrant Worker Ration Portability Exception Resolution Guide');
    expect(html).toContain('data-testid="ration-portability-exception-guide"');
  });

  it('renders Failure Guide tab with escalation ladder and glossary', () => {
    const html = renderToStaticMarkup(<RationPortabilityExceptionGuide initialTab="failures" />);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Independent guidance — not a government authority');
    expect(html).toContain('Fair Price Shop escalation ladder');
    expect(html).toContain('Plain-language terminology glossary');
    expect(html).toContain('ONORC');
    expect(html).not.toContain('type="file"');
  });

  it('renders Helplines & Sources tab with all 5 jurisdictions separated and flagged items', () => {
    const html = renderToStaticMarkup(<RationPortabilityExceptionGuide initialTab="sources" />);
    expect(html).toContain('data-testid="rpe-jurisdiction-national"');
    expect(html).toContain('data-testid="rpe-jurisdiction-state"');
    expect(html).toContain('data-testid="rpe-jurisdiction-district"');
    expect(html).toContain('data-testid="rpe-jurisdiction-municipal"');
    expect(html).toContain('data-testid="rpe-jurisdiction-agency"');
    expect(html).toContain('14445');
    expect(html).toContain('1967');
    expect(html).toContain('Flagged for review');
    expect(html).toContain('(leaves Civic Help Setu)');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('renders Evidence & Draft tab with required vs optional items and user-entered labels', () => {
    const html = renderToStaticMarkup(<RationPortabilityExceptionGuide initialTab="evidence" />);
    expect(html).toContain('Required evidence checklist');
    expect(html).toContain('Optional supporting evidence');
    expect(html).toContain('User-entered — NOT official case status');
    expect(html).toContain('Allow saving non-sensitive draft in this browser');
    expect(html).toContain('role="progressbar"');
  });

  it('renders Printable Summary separating official sources from user-entered notes', () => {
    const html = renderToStaticMarkup(<RationPortabilityExceptionGuide initialTab="summary" />);
    expect(html).toContain('NOT an official application');
    expect(html).toContain('USER-ENTERED CHRONOLOGY (NOT OFFICIALLY CONFIRMED)');
    expect(html).toContain('VERIFIED OFFICIAL SOURCE REFERENCES');
    expect(html).toContain('FLAGGED / STALE / CONFLICTING / UNAVAILABLE REFERENCES');
  });

  it('enforces reviewer permission gate on Source Review & Audit tab', () => {
    const citizenHtml = renderToStaticMarkup(
      <RationPortabilityExceptionGuide
        initialTab="review"
        actorOverride={{ id: 'c1', email: 'admin@dfpd.gov.in', publicMetadata: { role: 'citizen' } }}
      />
    );
    expect(citizenHtml).toContain('data-testid="rpe-review-restricted"');
    expect(citizenHtml).not.toContain('Record review decision');

    const adminHtml = renderToStaticMarkup(
      <RationPortabilityExceptionGuide
        initialTab="review"
        actorOverride={{ id: 'a1', email: 'ops@example.org', publicMetadata: { role: 'admin' } }}
      />
    );
    expect(adminHtml).toContain('Record review decision');
  });

  it('renders loading, error, offline, and Hindi fallback states', () => {
    const loadingHtml = renderToStaticMarkup(<RationPortabilityExceptionGuide initialStatus="loading" />);
    expect(loadingHtml).toContain('Loading portability exception guide');

    const errorHtml = renderToStaticMarkup(<RationPortabilityExceptionGuide initialStatus="error" />);
    expect(errorHtml).toContain('Unable to load portability exception guide');
    expect(errorHtml).toContain('Retry');

    const hiOfflineHtml = renderToStaticMarkup(
      <RationPortabilityExceptionGuide offlineOverride initialLanguage="hi" />
    );
    expect(hiOfflineHtml).toContain('Offline');
    expect(hiOfflineHtml).toContain('मूल आधिकारिक स्रोत विवरण अंग्रेज़ी में ही रखे गए हैं');
  });
});
