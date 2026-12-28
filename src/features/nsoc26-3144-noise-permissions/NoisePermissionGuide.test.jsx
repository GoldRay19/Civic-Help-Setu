import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import NoisePermissionGuide from './NoisePermissionGuide';

describe('NoisePermissionGuide page', () => {
  it('renders the four ambient noise standards and statutory day / night periods', () => {
    const html = renderToStaticMarkup(<NoisePermissionGuide />);
    expect(html).toContain('Industrial area');
    expect(html).toContain('Commercial area');
    expect(html).toContain('Residential area');
    expect(html).toContain('Silence Zone');
    expect(html).toContain('06:00–22:00');
    expect(html).toContain('22:00–06:00');
  });

  it('explains written loudspeaker permission and the limited 15-day festival exception', () => {
    const html = renderToStaticMarkup(<NoisePermissionGuide />);
    expect(html).toContain('prior written permission');
    expect(html).toContain('no more than 15 days');
    expect(html).toContain('not automatic permission');
  });

  it('shows State authority routing and the distinction between enforcement and SPCB monitoring', () => {
    const html = renderToStaticMarkup(<NoisePermissionGuide />);
    expect(html).toContain('Find the designated enforcement authority');
    expect(html).toContain('District Magistrate, Police Commissioner');
    expect(html).toContain('SPCB / PCC');
    expect(html).toContain('CPCB State Pollution Board / PCC directory');
  });

  it('provides official India Code and CPCB source links', () => {
    const html = renderToStaticMarkup(<NoisePermissionGuide />);
    expect(html).toContain('Noise Pollution (Regulation and Control) Rules, 2000');
    expect(html).toContain('Noise Pollution (Regulation and Control) Amendment Rules, 2017');
    expect(html).toContain('Open official source');
  });

  it('provides State exemption and date-time compliance controls', () => {
    const html = renderToStaticMarkup(<NoisePermissionGuide />);
    expect(html).toContain('Add official State festival exemption');
    expect(html).toContain('Check loudspeaker use at a date and time');
    expect(html).toContain('Possible exception context');
  });

  it('does not capture or upload audio or personal details', () => {
    const html = renderToStaticMarkup(<NoisePermissionGuide />);
    expect(html).toContain('not a calibrated sound-level meter');
    expect(html).toContain('No audio is recorded or uploaded');
    expect(html).not.toContain('Bystander name</label>');
    expect(html).not.toContain('Audio upload</label>');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/noise-permission-time-window-guide.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'noise-permission-time-window-guide'");
    expect(registry).toContain("import('../../features/nsoc26-3144-noise-permissions/NoisePermissionGuide.jsx')");
  });
});
