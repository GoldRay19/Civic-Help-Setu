// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Component } from 'react';
import SchemeConvergencePathwayPlanner6908, {
  WorkspaceErrorBoundary,
} from './SchemeConvergencePathwayPlanner6908.jsx';
import { STORAGE_KEY } from './schema.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SchemeConvergencePathwayPlanner6908 UI, a11y & states', () => {
  it('renders scope boundary, point-of-use official links, and supports keyboard tab navigation', () => {
    render(<SchemeConvergencePathwayPlanner6908 referenceDate="2026-12-30" />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Integrated Government Scheme Convergence and Eligibility Pathway Planner'
    );
    expect(screen.getByText(/Information and navigation aid only/i)).toBeTruthy();

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.getElementById(tabs[1].getAttribute('aria-controls'))).not.toBeNull();

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[5], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    const sourceLinks = screen.getAllByRole('link', { name: /Official source/i });
    expect(sourceLinks.length).toBeGreaterThan(0);
    sourceLinks.forEach((a) => {
      expect(a.getAttribute('href')).toMatch(/^https:\/\//);
      expect(a.getAttribute('rel')).toContain('noopener');
      expect(a.getAttribute('rel')).toContain('noreferrer');
    });
  });

  it('handles loading and offline states cleanly', () => {
    const { rerender } = render(
      <SchemeConvergencePathwayPlanner6908 isLoading initialOnline={false} />
    );

    expect(screen.getByTestId('offline-banner')).toBeTruthy();
    const skeleton = screen.getByTestId('loading-skeleton');
    expect(skeleton.getAttribute('aria-busy')).toBe('true');

    rerender(<SchemeConvergencePathwayPlanner6908 isLoading={false} initialOnline={false} />);
    expect(screen.queryByTestId('loading-skeleton')).toBeNull();
    expect(screen.getByTestId('offline-banner')).toBeTruthy();
  });

  it('shows empty states and resets filters cleanly across convergence, statuses, and sources', () => {
    render(<SchemeConvergencePathwayPlanner6908 referenceDate="2026-12-30" />);

    fireEvent.click(screen.getByRole('button', { name: /Clear scheme selection/i }));
    fireEvent.click(screen.getByRole('tab', { name: /3\. Convergence/i }));
    expect(screen.getByTestId('convergence-empty-state')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /5\. Status/i }));
    fireEvent.change(screen.getByLabelText(/Search portal or DBT status/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByTestId('status-empty-state')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset status filters/i }));
    expect(screen.queryByTestId('status-empty-state')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /6\. Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search official sources/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByTestId('sources-empty-state')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.queryByTestId('sources-empty-state')).toBeNull();
  });

  it('updates dynamic jurisdiction authority routing, offline flag, and redacts PII in private packet', () => {
    const storage = createMemoryStorage();
    render(
      <SchemeConvergencePathwayPlanner6908
        referenceDate="2026-12-30"
        storageAdapter={storage}
      />
    );

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'HR' },
    });
    fireEvent.click(screen.getByLabelText(/offline \/ in-person filing/i));

    fireEvent.click(screen.getByRole('tab', { name: /2\. Authorities/i }));
    expect(screen.getByText(/State HTTPS URL unconfirmed for Haryana/i)).toBeTruthy();
    expect(screen.getByText(/Offline \/ paper-only filing flag active/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Documents/i }));
    fireEvent.change(screen.getByLabelText(/Non-sensitive factual notes/i), {
      target: { value: 'Aadhaar 2345 6789 0123 and phone 9876543210' },
    });
    expect(screen.getByText(/Sensitive data detected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Generate private packet/i }));
    const preview = screen.getByTestId('private-packet-preview').textContent;
    expect(preview).not.toContain('2345 6789 0123');
    expect(preview).not.toContain('9876543210');
    expect(preview).toContain('Offline / paper-only filing flag: Yes');

    // Memory-only by default
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    // Opt-in saves only allowlisted fields; Clear deletes immediately
    fireEvent.click(screen.getByLabelText(/Save non-sensitive choices on this device/i));
    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    expect(saved.consentToStoreLocally).toBe(true);
    expect(saved.pathwayInput.stateCode).toBe('HR');
    expect(saved.pathwayInput.isOfflineVerifiedPending).toBe(true);
    expect(saved.userNotes).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('pre-fills redacted correction draft from point-of-use button, focuses select in Tab 6, and exports safe CSV', () => {
    render(<SchemeConvergencePathwayPlanner6908 referenceDate="2026-12-30" />);

    const firstReportBtn = screen.getAllByRole('button', { name: /Report incorrect info/i })[0];
    fireEvent.click(firstReportBtn);
    expect(screen.getByRole('tab', { name: /6\. Sources/i }).getAttribute('aria-selected')).toBe(
      'true'
    );

    // Report button inside Sources tab moves focus to correction select
    const inTabReportBtn = screen.getAllByRole('button', { name: /Report incorrect info/i })[0];
    fireEvent.click(inTabReportBtn);
    expect(document.activeElement?.id).toBe('scp6908-corr-source');

    fireEvent.click(screen.getByRole('button', { name: /Export filtered public sources \(CSV\)/i }));
    expect(screen.getByTestId('sources-csv-preview').textContent).toContain('"sourceId"');

    // Validation errors on invalid submission
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'http://fake.example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getByText(/at least 15 characters/i)).toBeTruthy();
    expect(screen.getByText(/Only allowlisted official HTTPS/i)).toBeTruthy();

    // Valid redacted draft
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://www.myscheme.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Describe what changed/i), {
      target: { value: 'Notice date outdated; email me@example.com should be stripped.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const draft = screen.getByTestId('correction-draft-preview').textContent;
    expect(draft).not.toContain('me@example.com');
    expect(draft).toContain('isPublicView: false');
  });

  it('renders error-boundary fallback and resets cleanly when a child throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onReset = vi.fn();
    let shouldThrow = true;
    class ConditionalBoom extends Component {
      render() {
        if (shouldThrow) throw new Error('simulated crash');
        return <p>Recovered content</p>;
      }
    }

    render(
      <WorkspaceErrorBoundary
        onReset={() => {
          shouldThrow = false;
          onReset();
        }}
      >
        <ConditionalBoom />
      </WorkspaceErrorBoundary>
    );

    expect(screen.getByRole('alert').textContent).toMatch(/Something went wrong/i);
    fireEvent.click(screen.getByRole('button', { name: /Reset workspace/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Recovered content')).toBeTruthy();
    spy.mockRestore();
  });
});
