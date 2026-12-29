// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BirthDeathDelayedCorrectionWorkflow from './BirthDeathDelayedCorrectionWorkflow.jsx';
import { clearWorkspaceState } from './storage.js';

afterEach(() => {
  cleanup();
  clearWorkspaceState();
});

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <BirthDeathDelayedCorrectionWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('BirthDeathDelayedCorrectionWorkflow', () => {
  it('renders a single h1, non-impersonation notice, and point-of-use sources', () => {
    renderWorkflow();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a government service/i)).toBeTruthy();
    expect(screen.getByText(/Official Sources & Freshness at Point of Use/i)).toBeTruthy();
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Rule version:/i).length).toBeGreaterThan(0);
  });

  it('updates authority guidance dynamically for >2y JMFC delay window', () => {
    renderWorkflow();
    const delaySelect = screen.getByLabelText(/Time Since Event/i);
    fireEvent.change(delaySelect, { target: { value: 'over_2_years' } });
    expect(screen.getAllByText(/Section 13\(3A\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/2026 Statutory Change/i)).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs', () => {
    renderWorkflow();
    const plannerTab = screen.getByRole('tab', { name: /Guided Planner/i });
    const docsTab = screen.getByRole('tab', { name: /Documents & Stages/i });
    const escalationTab = screen.getByRole('tab', { name: /Escalation & Glossary/i });

    plannerTab.focus();
    fireEvent.keyDown(plannerTab, { key: 'ArrowRight' });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    expect(escalationTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(escalationTab, { key: 'Home' });
    expect(plannerTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches language to Hindi and toggles compact mode', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/जन्म और मृत्यु पंजीकरण/i)).toBeTruthy();

    const compactBtn = screen.getByRole('button', { name: /प्रिंट दृश्य/i });
    fireEvent.click(compactBtn);
    expect(compactBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows offline banner, loading state, and error retry recovery', () => {
    const { unmount } = renderWorkflow({ simulateOffline: true });
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    unmount();

    const { unmount: unmountLoad } = renderWorkflow({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading Birth & Death Registration Guide/i)).toBeTruthy();
    unmountLoad();

    renderWorkflow({ simulateLoadError: true });
    expect(screen.getByText(/Unable to load registration guidance/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /Guided Planner/i })).toBeTruthy();
  });

  it('shows empty states and reset filters in Documents and Sources tabs', () => {
    renderWorkflow({ initialTab: 'documents' });
    fireEvent.change(screen.getByLabelText(/Filter checklist items/i), {
      target: { value: 'zzzz-no-match-doc' },
    });
    expect(screen.getByText(/No matching documents/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filter/i }));
    expect(screen.queryByText(/No matching documents/i)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Sources & Freshness/i }));
    fireEvent.change(screen.getByLabelText(/Search authority, state, or rule version/i), {
      target: { value: 'zzzz-no-match-source' },
    });
    expect(screen.getByText(/No sources found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.queryByText(/No sources found/i)).toBeNull();
  });

  it('validates tracker input, auto-redacts PII, loads samples, and creates local correction draft', () => {
    renderWorkflow({ initialTab: 'tracker' });

    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/short non-personal label/i);

    fireEvent.change(screen.getByLabelText(/Short non-personal label/i), {
      target: { value: 'Ward 14 enquiry' },
    });
    fireEvent.change(screen.getByLabelText(/Optional non-sensitive note/i), {
      target: { value: 'Entered 9876543210 by mistake' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByText(/automatic privacy redaction/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load Illustrative Sample Notes/i }));
    expect(screen.getByText(/Sample: Birth delayed entry/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Discrepancy summary/i), {
      target: { value: 'Portal FAQ still mentions legacy SDM rule for >2 year delay.' },
    });
    fireEvent.change(screen.getByLabelText(/Optional replacement official HTTPS URL/i), {
      target: { value: 'https://egazette.gov.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Draft/i }));
    expect(screen.getByText(/transmitted: false/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear Local Data/i }));
    expect(screen.getByText(/No local tracker entries yet/i)).toBeTruthy();
  });
});
