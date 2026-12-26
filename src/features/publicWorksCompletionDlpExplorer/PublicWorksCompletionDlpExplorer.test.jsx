// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import PublicWorksCompletionDlpExplorer from './PublicWorksCompletionDlpExplorer.jsx';
import { clearExplorerState } from './storage.js';

describe('PublicWorksCompletionDlpExplorer UI & accessibility', () => {
  beforeEach(() => {
    clearExplorerState();
  });

  afterEach(() => {
    cleanup();
    clearExplorerState();
  });

  it('auto-registers cleanly under /learn/public-works-completion-dlp-explorer', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/public-works-completion-dlp-explorer']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /Public Works Completion Certificate/i,
    });
    expect(heading).toBeTruthy();
  });

  it('displays explicit conflict, unavailable, and neutral missing-CC states and source provenance inspection', () => {
    render(<PublicWorksCompletionDlpExplorer initialAsOf="2026-12-26T12:00:00Z" />);

    expect(screen.getByText(/Out of Scope & Non-Determination Notice/i)).toBeTruthy();
    expect(screen.getByText(/^Official Contract Facts$/i)).toBeTruthy();
    expect(screen.getByText(/^Derived Timeline \(Not Official Fact\)$/i)).toBeTruthy();

    // Inspect provenance on completion certificate
    const inspectCcBtn = screen.getByRole('button', { name: /Inspect Source \(CC\)/i });
    fireEvent.click(inspectCcBtn);
    expect(screen.getByText(/SHA-256 Checksum:/i)).toBeTruthy();

    // Filter to conflicting project and inspect side-by-side claims
    fireEvent.change(screen.getByLabelText(/Source Health/i), {
      target: { value: 'conflicting' },
    });
    expect(screen.getByText(/Data Conflict Detected — Side-by-Side Official Claims/i)).toBeTruthy();
    expect(screen.getByText(/24 months · contractor_under_authority_supervision/i)).toBeTruthy();
    expect(screen.getByText(/36 months · joint_rectification/i)).toBeTruthy();

    // Filter to unavailable source
    fireEvent.change(screen.getByLabelText(/Source Health/i), {
      target: { value: 'unavailable' },
    });
    expect(screen.getByText(/Official Source Unavailable or Withdrawn/i)).toBeTruthy();

    // Filter to pending/not issued CC and confirm neutral disclosure
    fireEvent.change(screen.getByLabelText(/Source Health/i), { target: { value: 'all' } });
    fireEvent.change(screen.getByLabelText(/Completion Certificate/i), {
      target: { value: 'not_issued' },
    });
    expect(
      screen.getByText(/Missing \/ Unlinked Completion Certificate \(Neutral Disclosure\)/i)
    ).toBeTruthy();
  });

  it('supports low-bandwidth view toggle, PII redaction, and role-gated editorial review queue', () => {
    const { container } = render(
      <PublicWorksCompletionDlpExplorer initialAsOf="2026-12-26T12:00:00Z" />
    );

    const lowBwBtn = screen.getByRole('button', { name: /Low-Bandwidth View/i });
    fireEvent.click(lowBwBtn);
    expect(container.querySelector('.pwdlp-low-bandwidth')).not.toBeNull();
    expect(screen.getByText(/Compact Low-Bandwidth Brief/i)).toBeTruthy();

    // Open Editorial Review & Community tab
    fireEvent.click(screen.getByRole('tab', { name: /Editorial Review & Community/i }));
    expect(screen.getByText(/cannot inspect the full editorial review queue/i)).toBeTruthy();

    // Submit community observation containing PII and verify automatic redaction
    fireEvent.change(screen.getByLabelText(/Short Summary/i), {
      target: { value: 'Loose grating noticed; contact Engineer: Mohan Das 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue Community Submission/i }));
    expect(screen.getByRole('status').textContent).toMatch(/automatically redacted/i);

    // Switch role to Editorial Reviewer and triage stale item
    fireEvent.change(screen.getByLabelText(/Editorial Role Preview/i), {
      target: { value: 'reviewer' },
    });
    expect(screen.getAllByRole('button', { name: /Verify Update/i }).length).toBeGreaterThanOrEqual(
      1
    );
    expect(screen.getByText(/Editorial Audit Trail/i)).toBeTruthy();

    // Keyboard navigation across tabs
    const reviewTab = screen.getByRole('tab', { name: /Editorial Review & Community/i });
    fireEvent.keyDown(reviewTab, { key: 'ArrowLeft' });
    expect(screen.getByRole('heading', { name: /Jurisdiction Relationships/i })).toBeTruthy();
    expect(screen.getByText(/inter_agency_handover/i)).toBeTruthy();

    // Switch role to Editor and run validated sample ingestion batch
    fireEvent.change(screen.getByLabelText(/Editorial Role Preview/i), {
      target: { value: 'editor' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /Ingestion & Source Health/i }));
    fireEvent.click(screen.getByRole('button', { name: /Run Validated Sample Ingestion Batch/i }));
    expect(screen.getByText(/Ingestion Adapter Batch Summary/i)).toBeTruthy();
    expect(screen.getByText(/Superseded: 1/i)).toBeTruthy();
  });
});
