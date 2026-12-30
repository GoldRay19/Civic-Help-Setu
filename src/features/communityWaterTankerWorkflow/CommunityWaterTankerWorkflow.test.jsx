// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/community-water-tanker-schedule-quality.js';
import CommunityWaterTankerWorkflow from './CommunityWaterTankerWorkflow.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

afterEach(() => {
  cleanup();
});

describe('CommunityWaterTankerWorkflow UI & route registry (#7811)', () => {
  it('registers a unique, slash-free auto-discovered route with no collisions', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('community-water-tanker-schedule-quality');
    expect(routeDefs[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDefs[0].load).toBe('function');

    const allPaths = Object.values(allRouteModules).flatMap((m) => (m.default || []).map((r) => r.path));
    expect(allPaths.filter((p) => p === routeDefs[0].path)).toHaveLength(1);
  });

  it('renders cleanly on SSR with scheduled-vs-live disclaimer and source timestamps', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CommunityWaterTankerWorkflow disablePersistence />
      </MemoryRouter>,
    );

    expect(html).toContain('Water Supply Tanker Schedule');
    expect(html).toContain('Scheduled supply vs real-time vehicle tracking');
    expect(html).toContain('Scheduled supply only — no live vehicle tracking');
    expect(html).toContain('2026-12-28T10:30:00Z');
    expect(html).toContain('Ward: Ward 78');
    expect(html).toContain('Village: GP-Dholi-01');
  });

  it('filters schedules between wards and villages', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CommunityWaterTankerWorkflow disablePersistence />
      </MemoryRouter>,
    );

    const groupFilter = screen.getByLabelText(/Group \/ Locality type/i);
    await user.selectOptions(groupFilter, 'village');

    expect(screen.getByText(/Village: GP-Dholi-01/i)).toBeTruthy();
    expect(screen.queryByText(/Ward: Ward 78/i)).toBeNull();
  });

  it('logs a missed delivery, blocks duplicate reports, and routes water-quality complaints', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CommunityWaterTankerWorkflow disablePersistence />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('tab', { name: /2\. Report Missed Delivery/i }));
    const summaryInput = screen.getByLabelText(/Factual observation/i);
    await user.type(summaryInput, 'Scheduled tanker did not arrive during published morning window.');
    await user.click(screen.getByRole('button', { name: /Log missed delivery locally/i }));

    const status = screen.getByRole('status');
    const refMatch = status.textContent.match(/CWT-\d{8}-[A-Z0-9]{6}/);
    expect(refMatch).not.toBeNull();
    const firstRef = refMatch[0];

    // Submit a duplicate report for the same slot & date
    await user.type(summaryInput, 'Duplicate missed tanker submission for the same morning window.');
    await user.click(screen.getByRole('button', { name: /Log missed delivery locally/i }));

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/Duplicate blocked/i);
    expect(alert.textContent).toContain(firstRef);

    // Verify water-quality complaint routing switches to rural PHED desk
    await user.click(screen.getByRole('tab', { name: /3\. Route Water-Quality Complaint/i }));
    await user.selectOptions(screen.getByLabelText(/Locality type/i), 'village');
    const routedCard = screen.getByRole('article', { name: /Recommended complaint routing/i });
    expect(within(routedCard).getByRole('heading', { name: /Gram Panchayat Water Committee/i })).toBeTruthy();
    expect(within(routedCard).getByRole('link', { name: /ejalshakti\.gov\.in/i })).toBeTruthy();

    // Verify reference tracker finds the logged report
    await user.click(screen.getByRole('tab', { name: /4\. Complaint Reference Tracker/i }));
    expect(screen.getByText(firstRef)).toBeTruthy();
  });
});
