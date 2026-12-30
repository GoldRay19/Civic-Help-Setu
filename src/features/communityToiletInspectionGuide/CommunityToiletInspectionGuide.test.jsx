// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CommunityToiletInspectionGuide from './CommunityToiletInspectionGuide.jsx';
import guideRouteDefs from '../../learn/routes/community-toilet-maintenance-inspection-complaint-guide.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <CommunityToiletInspectionGuide {...props} />
    </MemoryRouter>
  );
}

describe('CommunityToiletInspectionGuide', () => {
  it('completes the primary inspection -> routing -> privacy-safe draft journey', async () => {
    const user = userEvent.setup();
    renderGuide();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Community Toilet Maintenance Inspection & Complaint Guide/i,
      })
    ).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('not affiliated');

    await user.click(
      screen.getByLabelText(/Water Supply & Hygiene Consumables/i)
    );
    await user.click(
      screen.getByLabelText(/Running water available at taps/i)
    );

    await user.click(screen.getByRole('button', { name: /Next: Location & Channel/i }));
    await user.selectOptions(screen.getByLabelText(/City \/ jurisdiction/i), 'mumbai_bmc');
    await user.type(screen.getByLabelText(/Ward \/ zone \/ locality/i), 'Ward K-West');
    await user.type(
      screen.getByLabelText(/Nearest public landmark/i),
      'Opposite Andheri Market Gate'
    );

    expect(screen.getByText(/BMC Central Helpline: 1916/i)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /BMC Citizen Portal/i }).getAttribute('href')
    ).toBe('https://portal.mcgm.gov.in/');

    await user.click(screen.getByRole('button', { name: /Next: Privacy-Safe Draft/i }));
    await user.type(
      screen.getByLabelText(/Plain-language observations/i),
      'Dry taps since morning. Contact 9876543210.'
    );
    expect(screen.getByText(/Privacy warning:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Generate Privacy-Safe Draft/i }));
    const preview = screen.getByLabelText(/Privacy-safe complaint draft/i);
    expect(preview.textContent).toContain('Ward K-West');
    expect(preview.textContent).toContain('Opposite Andheri Market Gate');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).toContain('[REDACTED_PHONE]');
  });

  it('supports keyboard tab navigation across workflow sections', async () => {
    const user = userEvent.setup();
    renderGuide();

    const inspectTab = screen.getByRole('tab', { name: /1\. Inspect & Issues/i });
    inspectTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: /2\. Location & Channel/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /5\. Official Sources/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{Home}');
    expect(inspectTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates incomplete draft submissions and routes focus back to missing fields', async () => {
    const user = userEvent.setup();
    renderGuide({ initialTab: 'draft' });

    await user.click(screen.getByRole('button', { name: /Generate Privacy-Safe Draft/i }));
    expect(screen.getByText(/Please complete these required items:/i)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Select at least one issue category/i })
    ).toBeTruthy();

    await user.click(
      screen.getByRole('button', { name: /Enter the ward, zone, or public locality/i })
    );
    expect(
      screen.getByRole('tab', { name: /2\. Location & Channel/i }).getAttribute('aria-selected')
    ).toBe('true');
  });

  it('handles outdated, conflicting, and non-municipal routing without inventing details', async () => {
    const user = userEvent.setup();
    renderGuide({ initialTab: 'channel' });

    const select = screen.getByLabelText(/City \/ jurisdiction/i);
    await user.selectOptions(select, 'hyderabad_ghmc');
    expect(screen.getAllByText(/OUTDATED/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Helpline omitted because this profile is outdated/i)).toBeTruthy();

    await user.selectOptions(select, 'chennai_gcc');
    expect(screen.getAllByText(/CONFLICTING/).length).toBeGreaterThanOrEqual(2);
  });

  it('filters official sources and renders an empty state with reset when none match', async () => {
    const user = userEvent.setup();
    renderGuide({ initialTab: 'sources' });

    expect(screen.getByText(/Ministry of Housing and Urban Affairs/i)).toBeTruthy();
    await user.selectOptions(screen.getByLabelText(/Filter by jurisdiction tier/i), 'state');
    await user.selectOptions(
      screen.getByLabelText(/Filter by verification status/i),
      'needs_review'
    );

    expect(screen.getByText(/No official sources match your filters/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Ministry of Housing and Urban Affairs/i)).toBeTruthy();
  });

  it('handles loading, error retry, offline notice, and clipboard failure states', async () => {
    const user = userEvent.setup();

    const { unmount } = renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading inspection guide/i)).toBeTruthy();
    unmount();

    const errorRender = renderGuide({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('CTIG-LOAD-ERR');
    await user.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You appear offline/i)).toBeTruthy();
    errorRender.unmount();

    // Clipboard failure fallback
    const rejectWrite = vi.fn().mockRejectedValue(new Error('Permission denied'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: rejectWrite },
    });

    renderGuide();
    await user.click(screen.getByLabelText(/Accessibility & Barrier-Free Access/i));
    await user.click(screen.getByRole('button', { name: /Next: Location & Channel/i }));
    await user.type(screen.getByLabelText(/Ward \/ zone \/ locality/i), 'Zone 3');
    await user.type(screen.getByLabelText(/Nearest public landmark/i), 'Near Town Hall');
    await user.click(screen.getByRole('button', { name: /Next: Privacy-Safe Draft/i }));
    await user.click(screen.getByRole('button', { name: /Generate Privacy-Safe Draft/i }));
    await user.click(screen.getByRole('button', { name: /Copy Draft/i }));
    expect(screen.getByText(/Clipboard access was denied/i)).toBeTruthy();
  });

  it('registers a valid learn route module with lazy loader', async () => {
    expect(guideRouteDefs).toHaveLength(1);
    const [def] = guideRouteDefs;
    expect(def.path).toBe('community-toilet-maintenance-inspection-complaint-guide');
    expect(def.path.startsWith('/')).toBe(false);
    expect(typeof def.load).toBe('function');
    const mod = await def.load();
    expect(mod.default).toBe(CommunityToiletInspectionGuide);
  });
});
