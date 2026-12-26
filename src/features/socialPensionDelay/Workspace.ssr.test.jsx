// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import guide5437 from '../../data/nsoc26-guides/5437.js';
import NSOC26GuideCatalogue from '../../pages/NSOC26GuideCatalogue.jsx';
import Workspace from './Workspace.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('Social pension delay workspace SSR & NSOC26 catalogue route integration', () => {
  it('renders embedded workspace SSR cleanly without nested main or duplicate h1', () => {
    const html = renderToStaticMarkup(<Workspace initialToday="2026-12-26" />);
    expect(html).not.toContain('<main');
    expect(html).not.toContain('<h1');
    expect(html).toContain('Application stage &amp; dependency map');
    expect(html).toContain('Official records &amp; source freshness');
    expect(html).toContain('Personal notes vs. community observations');
    expect(html).toContain('Correction &amp; escalation paths');
    expect(html).toContain('Final decisions remain with the competent public authority');
  });

  it('renders standalone SSR mode with one main and one h1', () => {
    const html = renderToStaticMarkup(<Workspace standalone initialToday="2026-12-26" />);
    expect((html.match(/<main/g) || []).length).toBe(1);
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });

  it('lists guide 5437 in NSOC26GuideCatalogue and mounts its lazy workspace with one main and one h1', async () => {
    expect(guide5437.id).toBe('5437');
    const listHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/nsoc26-guides']}>
        <Routes>
          <Route path="/nsoc26-guides" element={<NSOC26GuideCatalogue />} />
        </Routes>
      </MemoryRouter>
    );
    expect(listHtml).toContain('/nsoc26-guides/5437');
    expect(listHtml).toContain('Interactive workspace');

    const guide4736Html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/nsoc26-guides/4736']}>
        <Routes>
          <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} />
        </Routes>
      </MemoryRouter>
    );
    expect(guide4736Html).toContain('Senior Citizen Pension Life-Certificate Submission Route and Exception Guide');
    expect(guide4736Html).toContain('Preparation checklist');

    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/nsoc26-guides/5437']}>
          <Routes>
            <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} />
          </Routes>
        </MemoryRouter>
      );
    });
    // Wait a tick for lazy import resolution
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
    });

    expect(host.querySelectorAll('main')).toHaveLength(1);
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelector('h1').textContent).toContain(
      'Multi-Department Social Pension Application Dependency and Delay Resolution Workspace'
    );
    expect(host.textContent).toContain('Application stage & dependency map');
  });
});
