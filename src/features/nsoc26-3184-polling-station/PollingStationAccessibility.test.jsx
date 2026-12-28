import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PollingStationAccessibility from './PollingStationAccessibility';

describe('PollingStationAccessibility page', () => {
  it('links directly to official ECI electoral search and Saksham services', () => {
    const html = renderToStaticMarkup(<PollingStationAccessibility />);
    expect(html).toContain('https://electoralsearch.eci.gov.in/');
    expect(html).toContain('Saksham / ECINET assistance');
    expect(html).toContain('Voter Helpline');
  });

  it('renders the ECI assured minimum facilities checklist', () => {
    const html = renderToStaticMarkup(<PollingStationAccessibility />);
    expect(html).toContain('Ground-floor / step-free access');
    expect(html).toContain('Ramp with usable gradient');
    expect(html).toContain('Drinking water');
    expect(html).toContain('Shaded waiting area');
    expect(html).toContain('Voter Assistance Booth');
    expect(html).toContain('Download offline checklist');
  });

  it('does not request or render an EPIC or voter identity input', () => {
    const html = renderToStaticMarkup(<PollingStationAccessibility />);
    expect(html).not.toContain('EPIC number</label>');
    expect(html).not.toContain('Voter ID number</label>');
    expect(html).not.toContain('Electoral roll serial</label>');
    expect(html).toContain('does not reveal, infer or store an individual');
  });

  it('provides a public snapshot form and warns about boundary changes', () => {
    const html = renderToStaticMarkup(<PollingStationAccessibility />);
    expect(html).toContain('Record a public-source station snapshot');
    expect(html).toContain('Boundary, polling part or station change has been reported');
    expect(html).toContain('recheck the current assignment');
  });

  it('provides non-identifying accessibility observations and official reporting guidance', () => {
    const html = renderToStaticMarkup(<PollingStationAccessibility />);
    expect(html).toContain('Record a missing facility observation');
    expect(html).toContain('Non-identifying feedback');
    expect(html).toContain('not automatically submitted');
  });

  it('registers the route and Explore navigation entry', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../../components/Navbar.jsx', import.meta.url), 'utf8');
    expect(app).toContain('<Route path="/polling-station-accessibility" element={<PollingStationAccessibility />} />');
    expect(navbar).toContain("to: '/polling-station-accessibility'");
  });
});
