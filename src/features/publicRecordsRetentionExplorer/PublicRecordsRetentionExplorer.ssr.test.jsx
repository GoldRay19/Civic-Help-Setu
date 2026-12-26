import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicRecordsRetentionExplorer from './PublicRecordsRetentionExplorer.jsx';
import routes from '../../learn/routes/public-records-retention-destruction-explorer.js';

describe('PublicRecordsRetentionExplorer SSR safety (#5597)', () => {
  it('renders static markup without window/localStorage errors and registers learn route', () => {
    expect(routes[0].path).toBe('public-records-retention-destruction-explorer');
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicRecordsRetentionExplorer />
      </MemoryRouter>
    );
    expect(html).toContain('Public Government Records Retention Schedule');
    expect(html).toContain('Out-of-Scope &amp; Non-Endorsement Notice');
    expect(html).toContain('DARPG/REC-WEED/2026-Q4');
  });
});
