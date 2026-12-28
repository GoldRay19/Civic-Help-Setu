import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import VehicleRCJourneyPlanner from './VehicleRCJourneyPlanner';

describe('VehicleRCJourneyPlanner page', () => {
  it('renders separate sale, inheritance, address, loan closure and duplicate RC journeys', () => {
    const html = renderToStaticMarkup(<VehicleRCJourneyPlanner />);
    expect(html).toContain('Ownership transfer — sale within the same State');
    expect(html).toContain('Ownership transfer — vehicle registered in another State');
    expect(html).toContain('Ownership transfer — death of registered owner');
    expect(html).toContain('Change of registered owner address');
    expect(html).toContain('Loan closure — termination of hypothecation');
    expect(html).toContain('Duplicate Registration Certificate');
  });

  it('renders state / RTO selector and warns that service availability varies', () => {
    const html = renderToStaticMarkup(<VehicleRCJourneyPlanner />);
    expect(html).toContain('State / Union Territory');
    expect(html).toContain('VAHAN service availability');
    expect(html).toContain('vary by State and RTO');
  });

  it('shows live fee-panel guidance instead of a hard-coded fee', () => {
    const html = renderToStaticMarkup(<VehicleRCJourneyPlanner />);
    expect(html).toContain('live VAHAN fee panel');
    expect(html).toContain('does not hard-code a fee');
  });

  it('provides hypothecation edge-case selector and financier guidance', () => {
    const html = renderToStaticMarkup(<VehicleRCJourneyPlanner />);
    expect(html).toContain('Loan still active / dues outstanding');
    expect(html).toContain('Loan paid but NOC / no-dues certificate pending');
    expect(html).toContain('Financier disputes closure or refuses consent');
    expect(html).toContain('Form 35');
  });

  it('provides receipt tracking without collecting vehicle identifiers or OTPs', () => {
    const html = renderToStaticMarkup(<VehicleRCJourneyPlanner />);
    expect(html).toContain('Track receipts and pending application follow-up');
    expect(html).toContain('Do not enter the registration number');
    expect(html).toContain('Never share a VAHAN OTP');
    expect(html).not.toContain('Vehicle registration number</label>');
    expect(html).not.toContain('Chassis number</label>');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/vehicle-rc-journey-planner.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'vehicle-rc-journey-planner'");
    expect(registry).toContain("import('../../features/nsoc26-3154-vehicle-rc/VehicleRCJourneyPlanner.jsx')");
  });
});
