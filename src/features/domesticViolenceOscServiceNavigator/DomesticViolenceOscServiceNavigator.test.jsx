// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DomesticViolenceOscServiceNavigator from './DomesticViolenceOscServiceNavigator.jsx';
import { STORAGE_KEY } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <DomesticViolenceOscServiceNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('DomesticViolenceOscServiceNavigator UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.title = 'Civic Help Setu';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders safeguards, emergency helplines, and zero file/password inputs', () => {
    const { container } = renderNavigator();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Domestic Violence Protection and One-Stop Centre Service Navigator',
    );
    expect(
      screen.getByRole('complementary', { name: /Platform safeguards/i }).textContent,
    ).toMatch(/independent informational platform/i);
    expect(screen.getByText('112')).toBeTruthy();
    expect(screen.getByText('181')).toBeTruthy();
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports discreet mode toggle with tab-title masking and Quick Exit purge', () => {
    const onQuickExit = vi.fn();
    renderNavigator({ onQuickExit });

    const discreetBtn = screen.getByRole('button', { name: 'Discreet Mode' });
    fireEvent.click(discreetBtn);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Local Weather & Community Reference Guide',
    );
    expect(document.title).toBe('Local Weather & Community Reference Guide');

    fireEvent.click(screen.getByRole('button', { name: 'Quick Exit' }));
    expect(onQuickExit).toHaveBeenCalledWith('https://www.google.com/');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports keyboard arrow navigation across tabs and shows Hindi toggle', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: 'Support Finder' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Steps & Rules' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('tab', { name: 'चरण व नियम' }).getAttribute('aria-selected')).toBe('true');
  });

  it('validates empty support needs and shows success banner once valid', () => {
    renderNavigator();
    const oscBox = screen.getByRole('checkbox', { name: /Sakhi One Stop Centre/i });
    const legalBox = screen.getByRole('checkbox', { name: /Free legal aid/i });
    fireEvent.click(oscBox);
    fireEvent.click(legalBox);
    fireEvent.click(screen.getByRole('button', { name: 'Update Guidance' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Select at least one support pathway/i);

    fireEvent.click(oscBox);
    fireEvent.click(screen.getByRole('button', { name: 'Update Guidance' }));
    expect(screen.getByRole('status').textContent).toMatch(/Guidance updated/i);
  });

  it('toggles checklist items, filters sources with empty state recovery, and validates admin draft', () => {
    renderNavigator({ initialTab: 'checklist' });
    const firstCheckbox = screen.getByRole('checkbox', {
      name: /Emergency numbers saved safely offline/i,
    });
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox.checked).toBe(true);
    expect(screen.getByText(/1 of \d+ items reviewed/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Official Sources' }));
    const search = screen.getByLabelText('Search sources');
    fireEvent.change(search, { target: { value: 'zzzz-impossible' } });
    expect(screen.getByText('No matching official sources')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));
    expect(screen.getByText(/Emergency Response Support System/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Admin Maintenance' }));
    fireEvent.click(screen.getByRole('button', { name: 'Validate Source Draft' }));
    expect(screen.getByRole('status').textContent).toMatch(/Draft valid for Pull Request review/i);

    const textarea = screen.getByLabelText('Source record JSON draft');
    fireEvent.change(textarea, { target: { value: '{invalid json' } });
    fireEvent.click(screen.getByRole('button', { name: 'Validate Source Draft' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Invalid JSON syntax/i);
  });

  it('renders loading and error states with retry recovery', () => {
    const { unmount } = renderNavigator({ initialViewState: 'loading' });
    expect(screen.getByText('Loading service directory')).toBeTruthy();
    unmount();

    renderNavigator({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to display guidance/i);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Domestic Violence Protection and One-Stop Centre Service Navigator',
    );
  });
});
