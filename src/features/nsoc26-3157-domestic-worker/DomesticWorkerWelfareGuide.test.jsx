import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import DomesticWorkerWelfareGuide from './DomesticWorkerWelfareGuide';

describe('DomesticWorkerWelfareGuide page', () => {
  it('renders central e-Shram registration and its boundary notice', () => {
    const html = renderToStaticMarkup(<DomesticWorkerWelfareGuide />);
    expect(html).toContain('e-Shram — National Database of Unorganised Workers');
    expect(html).toContain('Open e-Shram');
    expect(html).toContain('not the same as State welfare-board membership');
  });

  it('lists State / UT coverage and identifies the two published registration portals', () => {
    const html = renderToStaticMarkup(<DomesticWorkerWelfareGuide />);
    expect(html).toContain('36');
    expect(html).toContain('Maharashtra');
    expect(html).toContain('Tamil Nadu');
    expect(html).toContain('Dedicated board and online registration route published');
  });

  it('shows the Kerala Bill caveat and Chhattisgarh route-verification caution', () => {
    const html = renderToStaticMarkup(<DomesticWorkerWelfareGuide />);
    expect(html).toContain('Bill, 2021');
    expect(html).toContain('not proof that an Act commenced');
    expect(html).toContain('registration route needs confirmation');
  });

  it('provides worker registration, welfare categories and employment terms checklists', () => {
    const html = renderToStaticMarkup(<DomesticWorkerWelfareGuide />);
    expect(html).toContain('Prepare safely before using the official portal');
    expect(html).toContain('Accident / injury assistance');
    expect(html).toContain('Record the wage amount');
    expect(html).toContain('Do not surrender original identity documents');
  });

  it('does not collect Aadhaar, UAN, phone, bank or employer identity', () => {
    const html = renderToStaticMarkup(<DomesticWorkerWelfareGuide />);
    expect(html).toContain('does not collect Aadhaar');
    expect(html).toContain('Do not enter a worker name');
    expect(html).not.toContain('Aadhaar number</label>');
    expect(html).not.toContain('Bank account number</label>');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/domestic-worker-welfare-service-guide.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'domestic-worker-welfare-service-guide'");
    expect(registry).toContain("import('../../features/nsoc26-3157-domestic-worker/DomesticWorkerWelfareGuide.jsx')");
  });
});
