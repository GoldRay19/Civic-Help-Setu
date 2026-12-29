// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicRoadWorkQualityDlpWorkflow from './PublicRoadWorkQualityDlpWorkflow.jsx';
import { clearWorkspaceState } from './storage.js';

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <PublicRoadWorkQualityDlpWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('PublicRoadWorkQualityDlpWorkflow (#6926)', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-impersonation notice, 4-tier map, and point-of-use sources', () => {
    renderWorkflow();
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Public Road Work Quality Inspection');
    expect(screen.getByText(/Not a government service or approval portal/i)).toBeTruthy();
    expect(screen.getByText(/4-Tier Authority Map/i)).toBeTruthy();
    expect(screen.getByText(/Matched Official Sources at Point of Use/i)).toBeTruthy();
  });

  it('renders loading, error with retry recovery, and offline states', () => {
    const { unmount } = renderWorkflow({ initialLoadState: 'loading' });
    expect(screen.getByText(/Preparing road-quality workflow/i)).toBeTruthy();
    unmount();

    renderWorkflow({ simulateLoadError: true, simulateOffline: true });
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    expect(screen.getByText(/Unable to initialize road-quality workflow/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry Workflow/i }));
    expect(screen.getByText(/4-Tier Authority Map/i)).toBeTruthy();
  });

  it('updates authority map and safety/data-quality alerts dynamically on decision changes', () => {
    renderWorkflow();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'OD' },
    });
    fireEvent.change(screen.getByLabelText(/Observed Road Defect/i), {
      target: { value: 'active_hazard' },
    });
    fireEvent.change(screen.getByLabelText(/Your Role \/ Privacy Sensitivity/i), {
      target: { value: 'confidential_whistleblower' },
    });
    expect(screen.getByText(/Immediate Safety Precaution: Call 112/i)).toBeTruthy();
    expect(screen.getByText(/Confidentiality & Low-Exposure Guidance/i)).toBeTruthy();
    expect(screen.getAllByText(/Unavailable \(Use Offline Fallback\)/i).length).toBeGreaterThanOrEqual(2);
  });

  it('supports keyboard tablist navigation and language/compact toggles', () => {
    renderWorkflow();
    const firstTab = screen.getByRole('tab', { name: /1\. Authority Router/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Docs & Stages/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Docs & Stages/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /5\. Tracker & Feedback/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /5\. Tracker & Feedback/i }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /1\. Authority Router/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/यह सरकारी सेवा या अनुमोदन पोर्टल नहीं है/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /संक्षिप्त \/ प्रिंट दृश्य/i }));
    expect(screen.getByRole('button', { name: /सामान्य दृश्य/i })).toBeTruthy();
  });

  it('supports sources search, empty state, and filter reset', () => {
    renderWorkflow({ initialTab: 'sources' });
    const search = screen.getByLabelText(/Search sources, authorities, or geography/i);
    fireEvent.change(search, { target: { value: 'no-such-source-xyz-999' } });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));
    expect(screen.getByText(/NHAI Highway Maintenance/i)).toBeTruthy();
  });

  it('validates tracker form, redacts PII, masks IDs, saves demos, and clears local data', () => {
    renderWorkflow({ initialTab: 'tracker' });

    // Validation error on short label
    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByRole('alert').textContent).toContain('at least 5 characters');

    // PII auto-redaction + reference masking
    fireEvent.change(screen.getByLabelText(/Public Landmark Stretch Label/i), {
      target: { value: 'Station Road approach near bridge' },
    });
    fireEvent.change(screen.getByLabelText(/Optional Grievance \/ Work-Order ID/i), {
      target: { value: 'PMC-2026-88342' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Observation Note/i), {
      target: { value: 'Contact 9876543210 or test@example.com for patch check' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));

    expect(screen.getByText(/Automatic redaction applied/i)).toBeTruthy();
    expect(screen.getByText(/\*\*\*\*8342/)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.queryByText(/test@example\.com/)).toBeNull();

    // Source correction draft validation & non-official URL rejection
    fireEvent.click(screen.getByRole('button', { name: /Save Local Correction Draft/i }));
    expect(screen.getByText(/at least 10 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Optional Replacement Official HTTPS URL/i), {
      target: { value: 'https://unofficial-blog.example/road' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Correction Summary/i), {
      target: { value: 'Portal link moved to a new path during inspection.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Correction Draft/i }));
    expect(screen.getByText(/removed because it is not an allowlisted HTTPS official government domain/i)).toBeTruthy();

    // Clear Local Data wipes everything
    fireEvent.click(screen.getByRole('button', { name: /Clear Local Data/i }));
    expect(screen.getByText(/No local follow-up notes yet/i)).toBeTruthy();
  });

  it('checks off documents and resets checklist', () => {
    renderWorkflow({ initialTab: 'documents' });
    const checkbox = screen.getAllByRole('checkbox')[0];
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Reset Checklist/i }));
    expect(checkbox.checked).toBe(false);
  });
});
