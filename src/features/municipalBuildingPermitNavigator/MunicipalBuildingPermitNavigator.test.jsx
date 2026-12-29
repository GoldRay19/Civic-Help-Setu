// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MunicipalBuildingPermitNavigator from './MunicipalBuildingPermitNavigator.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.useRealTimers();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <MunicipalBuildingPermitNavigator />
    </MemoryRouter>
  );
}

describe('MunicipalBuildingPermitNavigator UI & accessibility', () => {
  it('renders single h1, non-affiliation safeguard, and skip link', () => {
    const { container } = renderPage();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/no government affiliation/i)).toBeTruthy();
    expect(screen.getByText(/Skip to navigator workspace/i)).toBeTruthy();
  });

  it('switches jurisdictions transparently for conflicting Bengaluru and missing Gram Panchayat', () => {
    renderPage();
    const select = screen.getByLabelText(/Local body \/ jurisdiction/i);

    fireEvent.change(select, { target: { value: 'bengaluru-gba' } });
    expect(screen.getByRole('heading', { name: /Greater Bengaluru Authority/i })).toBeTruthy();
    expect(screen.getAllByText(/CONFLICTING/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(select, { target: { value: 'gram-panchayat-other' } });
    expect(screen.getByText(/No national portal exists/i)).toBeTruthy();
    expect(screen.getAllByText(/MISSING/i).length).toBeGreaterThanOrEqual(1);
  });

  it('adds conditional Stage 5 when deficiency checkbox is toggled', () => {
    renderPage();
    expect(screen.queryByText(/Stage 5: Revised drawings/i)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Scrutiny has raised written objections/i));
    expect(screen.getByText(/Stage 5: Revised drawings/i)).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs', () => {
    renderPage();
    const tab1 = screen.getByRole('tab', { name: /1\. Pathway & Stages/i });
    const tab2 = screen.getByRole('tab', { name: /2\. Scrutiny & Revisions/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(tab2.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab2);
  });

  it('validates and decodes scrutiny remarks with PII masking', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Scrutiny & Revisions/i }));
    fireEvent.click(screen.getByRole('button', { name: /Decode remarks/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Enter a short scrutiny remark/i);

    fireEvent.change(screen.getByLabelText(/Scrutiny remark text/i), {
      target: { value: 'Setback shortfall reported, contact 9800000009' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Decode remarks/i }));
    expect(screen.getAllByText(/Setback, FAR\/FSI, or ground-coverage violation/i)).toHaveLength(2);
    expect(screen.getByText(/masked automatically/i)).toBeTruthy();
  });

  it('shows empty, loading, error/retry, and source-update validation states', () => {
    vi.useFakeTimers();
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Sources & Freshness/i }));

    fireEvent.change(screen.getByLabelText(/Search official sources/i), {
      target: { value: 'no-such-portal-xyz' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show all sources/i }));
    expect(screen.getByText(/Model Building Bye-Laws/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview error state/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/PREVIEW_RETRY/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Official source registry/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview loading state/i }));
    expect(screen.getByRole('heading', { name: /Preparing workflow data/i })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    fireEvent.click(screen.getByRole('button', { name: /Validate & generate local draft/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/issuing government/i);
  });

  it('adds, persists only after opt-in consent, and purges local notes', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /6\. Local Notes & Export/i }));
    fireEvent.click(screen.getByLabelText(/Save checklist progress/i));

    fireEvent.change(screen.getByLabelText(/Note title/i), {
      target: { value: 'Check stamped revision' },
    });
    fireEvent.change(screen.getByLabelText(/Preparation note \(auto-redacted\)/i), {
      target: { value: 'Ask ward engineer for written query sheet' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add local preparation note/i }));
    expect(screen.getByText(/Check stamped revision/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Purge local data/i }));
    expect(screen.getByText(/No local preparation notes added yet/i)).toBeTruthy();
  });

  it('switches interface language to Hindi', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/सरकारी पोर्टल नहीं/i)).toBeTruthy();
  });
});
