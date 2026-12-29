// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PanchayatResolutionTransparencyGuide from './PanchayatResolutionTransparencyGuide.jsx';
import { resetMemoryFallbackForTests } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <PanchayatResolutionTransparencyGuide {...props} />
    </MemoryRouter>,
  );
}

describe('PanchayatResolutionTransparencyGuide interactive UI (#7495)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryFallbackForTests();
  });

  afterEach(() => {
    cleanup();
  });

  it('supports keyboard tablist navigation, jurisdiction switching, and PESA/uncertain rule alerts', () => {
    renderWorkspace();
    const workflowTab = screen.getByRole('tab', { name: /1\. Authority & Workflow/i });
    const checklistTab = screen.getByRole('tab', { name: /2\. Checklist & Conflicts/i });

    workflowTab.focus();
    fireEvent.keyDown(workflowTab, { key: 'ArrowRight' });
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Privacy-Safe Document Inspection Checklist/i })).toBeTruthy();

    fireEvent.keyDown(checklistTab, { key: 'Home' });
    expect(workflowTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'UP' },
    });
    expect(screen.getByText(/Rule uncertainty notice for Uttar Pradesh/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Constitutional \/ Schedule Area/i), {
      target: { value: 'fifth_schedule_pesa' },
    });
    expect(screen.getByText(/PESA selection uncertainty/i)).toBeTruthy();
  });

  it('filters official sources and shows empty state with reset action', () => {
    renderWorkspace({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'zzz-no-such-portal-zzz' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Source Filters/i }));
    expect(screen.getByText(/eGramSwaraj — Gram Panchayat Planning/i)).toBeTruthy();
  });

  it('keeps official logs and unverified community reports strictly separated, flags conflicts, and builds redacted draft', () => {
    renderWorkspace({ initialTab: 'tracker' });

    fireEvent.change(screen.getByLabelText(/Masked Resolution \/ Work Reference \*/i), {
      target: { value: 'GP-MH-2026-077' },
    });
    fireEvent.change(screen.getByLabelText(/Portal \/ Register Status/i), {
      target: { value: 'reported_complete' },
    });
    fireEvent.change(screen.getByLabelText(/Sanctioned Amount/i), {
      target: { value: '400000' },
    });
    fireEvent.change(screen.getByLabelText(/Short Factual Work Title \*/i), {
      target: { value: 'Ward 5 culvert concreting work' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Register \/ Portal Notes/i), {
      target: { value: 'Sarpanch: Kiran Rao phone 9876543210 snapshot reviewed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Official Reference Log/i }));

    expect(screen.getByText(/Auto-redacted sensitive patterns:/i)).toBeTruthy();
    const table = screen.getByRole('table');
    expect(within(table).getByText('GP-MH-2026-077')).toBeTruthy();
    expect(within(table).getByText(/User-Logged Ref · Unconfirmed/i)).toBeTruthy();
    expect(within(table).getByText(/\[REDACTED-NAME\]/)).toBeTruthy();
    expect(within(table).queryByText('9876543210')).toBeNull();

    // Now submit an unverified community observation linked to the same work ref
    fireEvent.change(screen.getByLabelText(/Linked Masked Work Reference/i), {
      target: { value: 'GP-MH-2026-077' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Observation Summary/i), {
      target: { value: 'Slab cover appears incomplete; contact demo@example.org for photo notes.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Unverified Community Observation/i }));

    const communitySection = screen
      .getByRole('heading', { name: /Record Unverified Community Observation/i })
      .closest('section');
    expect(within(communitySection).getByText(/Unverified — Pending Official Check/i)).toBeTruthy();
    expect(within(communitySection).getByText(/\[REDACTED-EMAIL\]/)).toBeTruthy();
    // Conflict badge updates to Material Mismatch in Stream A WITHOUT confirming report
    expect(within(table).getByText(/Material Mismatch — Verify Officially/i)).toBeTruthy();

    // Load illustrative samples
    fireEvent.click(screen.getByRole('button', { name: /Load Illustrative Samples/i }));
    expect(within(table).getByText('SAMPLE-GP-MH-2026-014')).toBeTruthy();

    // Prepare non-transmitted source correction draft
    fireEvent.change(screen.getByLabelText(/What changed or conflicts\?/i), {
      target: { value: 'Portal updated circular URL; mail test@example.org for reference.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare Redacted Correction Draft/i }));
    expect(screen.getByText(/Draft Ready \(transmitted: false\)/i)).toBeTruthy();
  });

  it('supports Hindi toggle, offline banner, loading, and error retry states', () => {
    const { rerender } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading Panchayat transparency guide/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <PanchayatResolutionTransparencyGuide simulateLoadError simulateOffline />
      </MemoryRouter>,
    );
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();
    expect(screen.getByText(/Could not load Panchayat transparency catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /Configure Jurisdiction/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', { name: /पंचायत प्रस्ताव और स्थानीय विकास कार्य पारदर्शिता पोर्टल मार्गदर्शिका/i }),
    ).toBeTruthy();
  });
});
