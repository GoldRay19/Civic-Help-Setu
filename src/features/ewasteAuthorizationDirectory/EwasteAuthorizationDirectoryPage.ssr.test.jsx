import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EwasteAuthorizationDirectoryPage from './EwasteAuthorizationDirectoryPage.jsx';

const REF_DATE = new Date('2026-12-27T12:00:00Z');

describe('EwasteAuthorizationDirectoryPage SSR & accessibility (#7823)', () => {
  it('renders a single h1, disclaimer, jurisdiction tabs, separated official vs guidance sections, and glossary', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EwasteAuthorizationDirectoryPage referenceDate={REF_DATE} />
      </MemoryRouter>,
    );

    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Independent platform — not a government authority');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Official Source Snapshots (check status below)');
    expect(html).toContain('Guidance &amp; Unverified Listings');
    expect(html).toContain('User-entered (unverified)');
    expect(html).toContain('Listed period elapsed');
    expect(html).toContain('Conflicting sources');
    expect(html).toContain('Stale (&gt;180 days)');
    expect(html).toContain('Plain-Language Official Terminology');
    expect(html).toContain('Improper disposal or an unverified collector?');
    expect(html).toContain('Institutions acting as bulk consumers');
    expect(html).toContain('Source checked:');
    expect(html).toContain('registered recyclers');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="progressbar"');
    expect(html).not.toContain('type="file"');
    expect(html).toContain('/ewaste-collection');
    expect(html).toContain('/e-waste-collection-locator');
  });

  it('renders loading and error/retry states cleanly', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EwasteAuthorizationDirectoryPage
          referenceDate={REF_DATE}
          simulateLoading={true}
          simulateError="Snapshot temporarily unreachable."
        />
      </MemoryRouter>,
    );
    expect(html).toContain('Refreshing directory snapshot');
    expect(html).toContain('Snapshot temporarily unreachable.');
    expect(html).toContain('Retry loading');
    expect(html).toContain('role="alert"');
  });

  it('shows admin-only notice to unauthenticated users and unlocks reviewer form only for admin actors', () => {
    const guestHtml = renderToStaticMarkup(
      <MemoryRouter>
        <EwasteAuthorizationDirectoryPage referenceDate={REF_DATE} actorOverride={null} />
      </MemoryRouter>,
    );
    expect(guestHtml).toContain('restricted to signed-in administrators');

    const adminHtml = renderToStaticMarkup(
      <MemoryRouter>
        <EwasteAuthorizationDirectoryPage
          referenceDate={REF_DATE}
          actorOverride={{ id: 'adm-1', role: 'admin', jurisdictions: ['*'] }}
        />
      </MemoryRouter>,
    );
    expect(adminHtml).toContain('Record reviewer decision');
  });

  it('includes responsive, touch-target, focus-visible, and print stylesheet rules', () => {
    const css = fs.readFileSync(
      path.resolve('src/features/ewasteAuthorizationDirectory/directory.css'),
      'utf8',
    );
    expect(css).toContain('@media (max-width: 768px)');
    expect(css).toContain('@media print');
    expect(css).toContain('min-height: 44px');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('overflow-wrap: anywhere');
  });
});
