import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/public-university-disability-accommodation-tracker.js';
import PublicUniversityDisabilityAccommodationTracker from './PublicUniversityDisabilityAccommodationTracker.jsx';

describe('PublicUniversityDisabilityAccommodationTracker SSR & route smoke test', () => {
  it('exposes the auto-discovered learn route definition', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('public-university-disability-accommodation-tracker');
    expect(routeDefs[0].title).toContain('Public University Disability Accommodation');
    expect(typeof routeDefs[0].load).toBe('function');
  });

  it('renders valid static markup with a single h1, non-affiliation notice, and zero sensitive input types', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicUniversityDisabilityAccommodationTracker />
      </MemoryRouter>,
    );
    expect(html).toContain('Public University Disability Accommodation &amp; Exam Compliance Tracker');
    expect(html).toContain('[INFO ONLY]');
    expect(html).toContain('Jurisdiction Isolation Active');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('type="password"');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
