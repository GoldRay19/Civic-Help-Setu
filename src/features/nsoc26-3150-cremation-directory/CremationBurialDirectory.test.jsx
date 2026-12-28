import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CremationBurialDirectory from './CremationBurialDirectory';

describe('CremationBurialDirectory page', () => {
  it('renders seeded Delhi MCD cremation and burial facility records', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('M.B. Road Cremation Ground');
    expect(html).toContain('Madan Pur Khadar Burial Ground');
    expect(html).toContain('Sarai Kale Khan Electric Crematorium');
    expect(html).toContain('Dwarka Sector 24 Burial Ground');
  });

  it('clearly marks the official facility list as historical and not live availability', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('Historical SDMC facility list');
    expect(html).toContain('published in 2021');
    expect(html).toContain('availability not verified');
    expect(html).toContain('Live availability not verified');
  });

  it('shows fee policy without inventing amounts or effective dates', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('Fee policy');
    expect(html).toContain('current amounts and effective date were not published');
    expect(html).toContain('No current amount is published online');
  });

  it('shows official MCD contact and does not claim after-hours facility service', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('155305');
    expect(html).toContain('authority-wide');
    expect(html).toContain('After-hours contact is not published');
  });

  it('distinguishes accessibility obligations from site-level confirmation', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('wheelchair / stretcher');
    expect(html).toContain('Site-level availability');
  });

  it('separates death-registration supporting documents from facility-entry requirements', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('not a universal facility-entry checklist');
    expect(html).toContain('confirm facility requirements');
  });

  it('supports English and Hindi without collecting sensitive family details', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('Language / भाषा');
    expect(html).toContain('हिन्दी');
    expect(html).not.toContain('Family member name</label>');
    expect(html).not.toContain('Death certificate number</label>');
  });

  it('shows the 41-entry historical SDMC scope and not a complete Delhi-wide claim', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).toContain('Historical SDMC entries: 41');
    expect(html).toContain('not a complete current Delhi-wide directory');
    expect(html).toContain('Central Zone');
    expect(html).toContain('Najafgarh Zone');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/cremation-burial-fee-facility-directory.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'cremation-burial-fee-facility-directory'");
    expect(registry).toContain("import('../../features/nsoc26-3150-cremation-directory/CremationBurialDirectory.jsx')");
  });

  it('does not expose ratings, public reviews or personal case details', () => {
    const html = renderToStaticMarkup(<CremationBurialDirectory />);
    expect(html).not.toContain('rating');
    expect(html).not.toContain('public review');
    expect(html).toContain('Do not publish names');
  });
});
