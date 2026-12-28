import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CDWWasteBookingDirectory from './CDWWasteBookingDirectory';

describe('CDWWasteBookingDirectory page', () => {
  it('renders current 2025 rules and official CPCB / MoEFCC links', () => {
    const html = renderToStaticMarkup(<CDWWasteBookingDirectory />);
    expect(html).toContain('Environment (Construction and Demolition) Waste Management Rules, 2025');
    expect(html).toContain('CPCB Construction and Demolition Waste Management Portal');
    expect(html).toContain('MoEFCC Gazette');
  });

  it('separates collection points, storage, processing and authorized transport roles', () => {
    const html = renderToStaticMarkup(<CDWWasteBookingDirectory />);
    expect(html).toContain('Designated collection point');
    expect(html).toContain('Intermediate waste storage facility');
    expect(html).toContain('Recycler / processing facility');
    expect(html).toContain('Authorised collection / transport operator');
  });

  it('starts without invented city-specific facilities, fees or limits', () => {
    const html = renderToStaticMarkup(<CDWWasteBookingDirectory />);
    expect(html).toContain('No matching candidate facilities');
    expect(html).toContain('No fee schedule has been entered');
    expect(html).toContain('does not assume a city or fabricate a facility list');
  });

  it('provides material segregation and separate hazardous waste guidance', () => {
    const html = renderToStaticMarkup(<CDWWasteBookingDirectory />);
    expect(html).toContain('Concrete and reinforced concrete');
    expect(html).toContain('Asbestos / hazardous material');
    expect(html).toContain('E-waste and batteries');
    expect(html).toContain('Report illegal dumping');
  });

  it('provides fee effective dates, booking preparation and receipt tracking', () => {
    const html = renderToStaticMarkup(<CDWWasteBookingDirectory />);
    expect(html).toContain('Record only notified fees with effective dates');
    expect(html).toContain('Booking preparation — not an actual reservation');
    expect(html).toContain('Record the collection or drop-off receipt');
    expect(html).toContain('does not reserve a vehicle');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/cdw-waste-booking-directory.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'cdw-waste-booking-directory'");
    expect(registry).toContain("import('../../features/nsoc26-3193-cd-waste/CDWWasteBookingDirectory.jsx')");
  });
});
