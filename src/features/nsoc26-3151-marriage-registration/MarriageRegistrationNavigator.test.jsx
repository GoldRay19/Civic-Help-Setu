import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import MarriageRegistrationNavigator from './MarriageRegistrationNavigator';

describe('MarriageRegistrationNavigator page', () => {
  it('renders separate Special Marriage Act and Hindu Marriage Act routes', () => {
    const html = renderToStaticMarkup(<MarriageRegistrationNavigator />);
    expect(html).toContain('Special Marriage Act, 1954 — civil solemnization');
    expect(html).toContain('registration of a marriage already celebrated');
    expect(html).toContain('Hindu Marriage Act, 1955');
    expect(html).toContain('Section 8');
  });

  it('explains the 30-day Special Marriage Act residence and notice periods', () => {
    const html = renderToStaticMarkup(<MarriageRegistrationNavigator />);
    expect(html).toContain('at least 30 days');
    expect(html).toContain('objections may be made within 30 days');
    expect(html).toContain('three witnesses');
  });

  it('does not apply a universal notice period to Hindu Marriage Act registration', () => {
    const html = renderToStaticMarkup(<MarriageRegistrationNavigator />);
    expect(html).toContain('no single nationwide 30-day notice period');
    expect(html).toContain('State / UT rules');
  });

  it('links official India Code statutes and government service directories', () => {
    const html = renderToStaticMarkup(<MarriageRegistrationNavigator />);
    expect(html).toContain('Special Marriage Act, 1954 — India Code');
    expect(html).toContain('Hindu Marriage Act, 1955 — India Code');
    expect(html).toContain('services.india.gov.in');
    expect(html).toContain('igod.gov.in');
  });

  it('uses only non-sensitive routing fields and avoids names / identity inputs', () => {
    const html = renderToStaticMarkup(<MarriageRegistrationNavigator />);
    expect(html).toContain('State / Union Territory');
    expect(html).toContain('Residence duration in selected district');
    expect(html).toContain('Do not enter names, religion');
    expect(html).not.toContain('Partner name</label>');
    expect(html).not.toContain('Date of birth</label>');
    expect(html).not.toContain('Aadhaar number</label>');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/marriage-registration-jurisdiction-navigator.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'marriage-registration-jurisdiction-navigator'");
    expect(registry).toContain("import('../../features/nsoc26-3151-marriage-registration/MarriageRegistrationNavigator.jsx')");
  });
});
