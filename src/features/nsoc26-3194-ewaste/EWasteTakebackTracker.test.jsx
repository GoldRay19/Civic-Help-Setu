import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import EWasteTakebackTracker from './EWasteTakebackTracker';

describe('EWasteTakebackTracker page', () => {
  it('renders the four separate e-waste roles and official CPCB source route', () => {
    const html = renderToStaticMarkup(<EWasteTakebackTracker />);
    expect(html).toContain('Producer take-back');
    expect(html).toContain('Collection point');
    expect(html).toContain('Registered refurbisher');
    expect(html).toContain('Registered recycler');
    expect(html).toContain('CPCB E-Waste EPR Portal');
  });

  it('does not show invented facility addresses or claim a live directory feed', () => {
    const html = renderToStaticMarkup(<EWasteTakebackTracker />);
    expect(html).toContain('No candidate listings match these filters');
    expect(html).toContain('not a live CPCB facility feed');
    expect(html).toContain('does not invent or seed facility addresses');
  });

  it('keeps battery waste separate from the e-waste directory', () => {
    const html = renderToStaticMarkup(<EWasteTakebackTracker />);
    expect(html).toContain('separate stream');
    expect(html).toContain('Battery Waste Management Rules');
    expect(html).toContain('CPCB Battery Waste EPR Portal');
  });

  it('offers safe data-wiping, battery handling and receipt checklists', () => {
    const html = renderToStaticMarkup(<EWasteTakebackTracker />);
    expect(html).toContain('Personal-data preparation');
    expect(html).toContain('Battery handling');
    expect(html).toContain('Record the handover date');
    expect(html).toContain('Receipt / reference number');
  });

  it('provides candidate listing, receipt, brand alias and correction workflows', () => {
    const html = renderToStaticMarkup(<EWasteTakebackTracker />);
    expect(html).toContain('Add a candidate listing');
    expect(html).toContain('Record the receipt');
    expect(html).toContain('Compare brand names');
    expect(html).toContain('Prepare a correction draft');
  });

  it('does not claim that user-added candidates are verified or that corrections are sent', () => {
    const html = renderToStaticMarkup(<EWasteTakebackTracker />);
    expect(html).toContain('automatically labelled unverified');
    expect(html).toContain('does not transmit a complaint');
    expect(html).toContain('not independently verified');
  });

  it('registers the route and Explore navigation entry', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../../components/Navbar.jsx', import.meta.url), 'utf8');
    expect(app).toContain('<Route path="/ewaste-takeback-tracker" element={<EWasteTakebackTracker />} />');
    expect(navbar).toContain("to: '/ewaste-takeback-tracker'");
  });
});
