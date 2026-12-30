import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyWaterTankerVerification from './EmergencyWaterTankerVerification.jsx';
import routeEntries from '../../learn/routes/emergency-water-tanker-verification.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('EmergencyWaterTankerVerification SSR & LearnRoutes auto-discovery (#8101)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'emergency-water-tanker-verification');
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single h1, authority/zone/update/status fields, contacts, and non-lab warning', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyWaterTankerVerification />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Issuing Authority:');
    expect(html).toContain('Service Zone:');
    expect(html).toContain('Schedule Update:');
    expect(html).toContain('Conflicting Official Updates');
    expect(html).toContain('Authorized Supply Points');
    expect(html).toContain('Official Complaint &amp; Testing Authority Quick Contacts');
    expect(html).toContain('NEVER laboratory results');
    expect(html).toContain('does NOT certify any tanker or piped water as safe');
  });
});
