import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import AffiliationIntakeMonitorPage from './AffiliationIntakeMonitorPage.jsx';

const renderMarkup = (props = {}) =>
  renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <AffiliationIntakeMonitorPage asOfDate="2026-12-26T12:00:00.000Z" {...props} />
      </MemoryRouter>
    </LanguageProvider>
  );

describe('AffiliationIntakeMonitorPage SSR smoke (#6234)', () => {
  it('renders disclaimers, official portals, separate recognition columns, flags, checklist, and correction form', () => {
    const html = renderMarkup();

    expect(html).toContain('University Affiliated College Recognition &amp; Course Intake Change Monitor');
    expect(html).toContain('Informational listing only:');
    expect(html).toContain('Illustrative fixture notice:');
    expect(html).toContain('https://www.ugc.gov.in/');
    expect(html).toContain('https://www.aicte-india.org/');
    expect(html).toContain('https://dashboard.aishe.gov.in/hedirectory/');
    expect(html).toContain('Affiliation Status &amp; Period');
    expect(html).toContain('Final Recognition Status');
    expect(html).toContain('Missing renewal order past 2026-06-30');
    expect(html).toContain('Institutional website broken (HTTP 404)');
    expect(html).toContain('Mid-session');
    expect(html).toContain('Student Pre-Admission Recognition Checklist');
    expect(html).toContain('Submit a Correction Request Draft');
    expect(html).toContain('aria-controls="affiliation-filter-panel"');
    expect(html).toContain('<caption>');
    expect(html).toContain('scope="col"');
  });

  it('renders loading state when loadData is supplied', () => {
    const html = renderMarkup({ loadData: () => new Promise(() => {}) });
    expect(html).toContain('Loading affiliation records');
    expect(html).toContain('aria-busy="true"');
  });

  it('is registered in App routes, Navbar, RouteMetadata, Services, and diagnostics', () => {
    const appSource = readFileSync(resolve('src/App.jsx'), 'utf8');
    const navSource = readFileSync(resolve('src/components/Navbar.jsx'), 'utf8');
    const metaSource = readFileSync(resolve('src/components/RouteMetadata.jsx'), 'utf8');
    const servicesSource = readFileSync(resolve('src/pages/Services.jsx'), 'utf8');
    const diagSource = readFileSync(resolve('src/utils/diagnostics.js'), 'utf8');

    expect(appSource).toContain('path="/university-affiliation-monitor"');
    expect(appSource).toContain('path="/college-recognition-monitor"');
    expect(appSource).toContain('path="/services/university-affiliation-monitor"');
    expect(navSource).toContain("to: '/university-affiliation-monitor'");
    expect(metaSource).toContain('university-affiliation-monitor');
    expect(servicesSource).toContain('to="/university-affiliation-monitor"');
    expect(diagSource).toContain("'/university-affiliation-monitor'");
  });
});
