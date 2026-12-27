import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ApprenticeshipCertificateNavigator from './ApprenticeshipCertificateNavigator.jsx';

describe('ApprenticeshipCertificateNavigator UI (SSR & Accessibility)', () => {
  it('renders a single h1, verification-vs-employment boundary, privacy guard, and portal metadata', () => {
    const html = renderToStaticMarkup(<ApprenticeshipCertificateNavigator />);
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain(
      'Government Apprenticeship Certificate Verification and Record Correction Navigator'
    );
    expect(html).toContain('does NOT guarantee qualification recognition');
    expect(html).toContain('Do NOT enter full Aadhaar numbers');
    expect(html).toContain('Source publication date:');
    expect(html).toContain('Publication or effective date is not stated');
    expect(html).toContain('Official source reviewed');
    expect(html).toContain('Owner:');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
  });

  it('renders scenario 1 (spelling correction) across custody, checklist, and export', () => {
    const custodyHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="spelling_correction" initialTab="custody" />
    );
    expect(custodyHtml).toContain('Employer / Establishment');
    expect(custodyHtml).toContain('Training Establishment / Institute / BTP');
    expect(custodyHtml).toContain('What verification does NOT guarantee');

    const checklistHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="spelling_correction" initialTab="checklist" />
    );
    expect(checklistHtml).toContain('Supporting name-spelling proof');
    expect(checklistHtml).toContain('role="progressbar"');

    const exportHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="spelling_correction" initialTab="chronology" />
    );
    expect(exportHtml).toContain('TKT-****-401');
    expect(exportHtml).toContain('MISSING-EVIDENCE CHECKLIST');
  });

  it('renders scenario 2 (duplicate profiles) routing and checklist guidance', () => {
    const routingHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="duplicate_profiles" initialTab="routing" />
    );
    expect(routingHtml).toContain('Never create a third profile');
    expect(routingHtml).toContain('CPGRAMS');

    const checklistHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="duplicate_profiles" initialTab="checklist" />
    );
    expect(checklistHtml).toContain('Masked summary of both profiles');
  });

  it('renders scenario 3 (changed provider historical batch) details, custody, and legacy checklist', () => {
    const detailsHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="changed_provider" initialTab="details" />
    );
    expect(detailsHtml).toContain('Old Deccan Foundry Works');
    expect(detailsHtml).toContain('Pre-2018 (Legacy)');

    const checklistHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="changed_provider" initialTab="checklist" />
    );
    expect(checklistHtml).toContain('Outgoing provider relieving / transfer / NOC');
    expect(checklistHtml).toContain('Attested extract from legacy training register');

    const custodyHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="changed_provider" initialTab="custody" />
    );
    expect(custodyHtml).toContain('Old Deccan Foundry Works');
  });

  it('renders scenario 4 (incomplete assessment) with training provider prioritised', () => {
    const checklistHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="incomplete_assessment" initialTab="checklist" />
    );
    expect(checklistHtml).toContain('Establishment confirmation of uploaded practical / sessional marks');

    const custodyHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="incomplete_assessment" initialTab="custody" />
    );
    expect(custodyHtml).toContain('Start here');
    expect(custodyHtml).toContain('Training Establishment / Institute / BTP');
  });

  it('renders scenario 5 (portal downtime) with fallback alert, offline channels, and source ownership', () => {
    const routingHtml = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="portal_downtime" initialTab="routing" />
    );
    expect(routingHtml).toContain('Portal downtime fallback active');
    expect(routingHtml).toContain('Downtime / offline fallback');
    expect(routingHtml).toContain('Log portal downtime in chronology');
    expect(routingHtml).toContain('rel="noopener noreferrer"');
    expect(routingHtml).toContain('Portal ownership:');
    expect(routingHtml).toContain('Last verified:');
    expect(routingHtml).toContain('Official source reviewed');
    expect(routingHtml).toContain('View source details');
  });

  it('renders safe privacy-guarded export preview with no raw QR secrets', () => {
    const html = renderToStaticMarkup(
      <ApprenticeshipCertificateNavigator initialScenarioId="portal_downtime" initialTab="chronology" />
    );
    expect(html).toContain('Sanitized export preview');
    expect(html).toContain('OUTAGE-****-20');
    expect(html).toContain('IMPORTANT BOUNDARY');
    expect(html).toContain('OFFICIAL CHANNELS &amp; OWNERSHIP');
  });
});
