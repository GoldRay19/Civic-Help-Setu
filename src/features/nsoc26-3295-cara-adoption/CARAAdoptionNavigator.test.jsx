import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CARAAdoptionNavigator from './CARAAdoptionNavigator';

describe('CARAAdoptionNavigator page', () => {
  it('renders all four regulated pathways and official source sections', () => {
    const html = renderToStaticMarkup(<CARAAdoptionNavigator />);
    expect(html).toContain('In-country adoption');
    expect(html).toContain('Inter-country adoption');
    expect(html).toContain('Relative adoption');
    expect(html).toContain('Step-parent adoption');
    expect(html).toContain('CARINGS');
    expect(html).toContain('Adoption Regulations, 2022');
    expect(html).toContain('Section 57');
  });

  it('makes the no-child-matching boundary prominent', () => {
    const html = renderToStaticMarkup(<CARAAdoptionNavigator />);
    expect(html).toContain('does not match children');
    expect(html).toContain('All referrals and matching must occur through the official CARINGS process');
  });

  it('does not render child profile, identity or health input fields', () => {
    const html = renderToStaticMarkup(<CARAAdoptionNavigator />);
    expect(html).not.toContain('Child name</label>');
    expect(html).not.toContain('Child date of birth</label>');
    expect(html).not.toContain('Child photograph</label>');
    expect(html).not.toContain('Medical history</label>');
    expect(html).toContain('Progress note');
  });

  it('offers a follow-up date planner without asking for child identity', () => {
    const html = renderToStaticMarkup(<CARAAdoptionNavigator />);
    expect(html).toContain('Pre-adoption foster placement date');
    expect(html).toContain('Resident in India');
    expect(html).toContain('Habitually residing abroad');
    expect(html).toContain('planning reminders');
  });

  it('includes anti-trafficking, privacy and post-adoption support guidance', () => {
    const html = renderToStaticMarkup(<CARAAdoptionNavigator />);
    expect(html).toContain('Do not pay a broker');
    expect(html).toContain('Child privacy by design');
    expect(html).toContain('Post-adoption support');
  });

  it('registers the page route and Explore navigation link', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../../components/Navbar.jsx', import.meta.url), 'utf8');
    expect(app).toContain('<Route path="/cara-adoption-navigator" element={<CARAAdoptionNavigator />} />');
    expect(navbar).toContain("to: '/cara-adoption-navigator'");
  });
});
