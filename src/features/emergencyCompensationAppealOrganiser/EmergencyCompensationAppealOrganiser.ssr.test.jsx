import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyCompensationAppealOrganiser from './EmergencyCompensationAppealOrganiser.jsx';
import routeDefs from '../../learn/routes/emergency-compensation-appeal-grievance-organiser.js';

describe('EmergencyCompensationAppealOrganiser SSR and route registration (#8060)', () => {
  it('renders clean static HTML on the server with disclaimers and provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyCompensationAppealOrganiser />
      </MemoryRouter>,
    );
    expect(html).toContain('Emergency Compensation Appeal');
    expect(html).toContain('not a legal decision or payment promise');
    expect(html).toContain('https://ndmindia.mha.gov.in/');
  });

  it('registers a valid auto-discovered Learn route entry', async () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('emergency-compensation-appeal-grievance-organiser');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(entry.title).toBeTruthy();
    expect(typeof entry.load).toBe('function');
    const loaded = await entry.load();
    expect(loaded.default).toBe(EmergencyCompensationAppealOrganiser);
  });
});
