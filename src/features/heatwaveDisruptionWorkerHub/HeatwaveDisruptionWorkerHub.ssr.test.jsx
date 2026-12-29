import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HeatwaveDisruptionWorkerHub from './HeatwaveDisruptionWorkerHub.jsx';

describe('HeatwaveDisruptionWorkerHub SSR', () => {
  it('renders safely on the server with scope disclaimer and heading', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HeatwaveDisruptionWorkerHub today="2026-12-28" initialOnline />
      </MemoryRouter>,
    );
    expect(html).toContain('Heatwave Public Service Disruption');
    expect(html).toContain('NOT a government service');
    expect(html).toContain('108');
    expect(html).toContain('112');
  });
});
