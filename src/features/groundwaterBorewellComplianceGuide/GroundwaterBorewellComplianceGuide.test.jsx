// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GroundwaterBorewellComplianceGuide from './GroundwaterBorewellComplianceGuide.jsx';
import { STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <GroundwaterBorewellComplianceGuide referenceDate="2026-12-30" {...props} />
    </MemoryRouter>,
  );
}

describe('GroundwaterBorewellComplianceGuide', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders single h1, non-affiliation disclaimer, emergency banner, and 4-tier provenance strip', () => {
    renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByText(/not a government service/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/call 112 immediately/i)).toBeTruthy();
    expect(screen.getAllByText(/Issuing authority/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Rule \/ notice version/i).length).toBeGreaterThanOrEqual(4);
  });

  it('supports keyboard tab navigation across ArrowRight, Home, and End keys', () => {
    renderGuide();
    const workflowTab = screen.getByRole('tab', { name: 'Guided Workflow' });
    workflowTab.focus();
    fireEvent.keyDown(workflowTab, { key: 'ArrowRight' });
    const prepTab = screen.getByRole('tab', { name: 'Document Prep' });
    expect(prepTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(prepTab, { key: 'End' });
    const escTab = screen.getByRole('tab', { name: 'Escalation & Report' });
    expect(escTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(escTab, { key: 'Home' });
    expect(workflowTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles jurisdiction switching, validation, conflict, stale, unavailable, and emergency states', () => {
    renderGuide();
    const stateSelect = screen.getByLabelText('State / Union Territory');

    // Clear state -> inline validation alert
    fireEvent.change(stateSelect, { target: { value: '' } });
    expect(screen.getByText(/Select a State \/ UT to resolve state/i)).toBeTruthy();

    // Maharashtra -> dual-authority conflict panel
    fireEvent.change(stateSelect, { target: { value: 'MH' } });
    expect(screen.getByText(/Side-by-side conflicting \/ overlapping rules/i)).toBeTruthy();

    // Rajasthan -> stale notice
    fireEvent.change(stateSelect, { target: { value: 'RJ' } });
    expect(screen.getAllByText(/Stale \(/i).length).toBeGreaterThanOrEqual(1);

    // Gujarat -> unavailable local bylaw notice
    fireEvent.change(stateSelect, { target: { value: 'GJ' } });
    expect(screen.getByText(/Local Body digital source unavailable/i)).toBeTruthy();

    // Open borewell hazard -> emergency alert
    fireEvent.change(screen.getByLabelText('Activity / Compliance Topic'), {
      target: { value: 'abandoned_borewell_safety' },
    });
    expect(screen.getByText(/Immediate safety hazard — call 112/i)).toBeTruthy();
  });

  it('renders loading, offline, and error-with-retry states accurately', () => {
    const { unmount } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading groundwater compliance guide/i)).toBeTruthy();
    unmount();

    const offlineRender = renderGuide({ simulateOffline: true });
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    offlineRender.unmount();

    renderGuide({ simulateLoadError: true });
    expect(screen.getByText(/Unable to load compliance catalog/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
    expect(screen.getByRole('tab', { name: 'Guided Workflow' })).toBeTruthy();
  });

  it('tracks checklist progress, blocks sensitive notes, and respects opt-in local storage + clear', () => {
    renderGuide({ initialTab: 'checklist' });

    // Default mode does NOT write to localStorage
    const firstCheckbox = screen.getAllByRole('checkbox')[1];
    fireEvent.click(firstCheckbox);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).not.toBe('0');

    // Sensitive note blocked
    const noteBox = screen.getByLabelText(/Optional private note/i);
    fireEvent.change(noteBox, { target: { value: 'My Aadhaar is 1234 5678 9012' } });
    expect(screen.getByText(/Private note rejected/i)).toBeTruthy();

    // Opt-in saving writes sanitized payload to localStorage
    fireEvent.click(screen.getByLabelText(/Save workspace locally on this device/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    // Clear removes localStorage entry
    fireEvent.click(screen.getByRole('button', { name: 'Clear local data' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports status search & empty state reset, plus source registry filters & empty state', () => {
    const { unmount } = renderGuide({ initialTab: 'statuses' });
    fireEvent.change(screen.getByLabelText('Search status wording'), {
      target: { value: 'no-such-status-xyz' },
    });
    expect(screen.getByText('No matching portal status')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear status filters' }));
    expect(screen.getByText(/Query Raised \/ Deficiency Memo/i)).toBeTruthy();
    unmount();

    renderGuide({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText('Search authority, rule, or geography'), {
      target: { value: 'no-such-source-xyz' },
    });
    expect(screen.getByText('No source records match these filters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset source filters' }));
    expect(screen.getByText(/Bhu-Neer Online Portal/i)).toBeTruthy();
  });

  it('blocks PII in correction drafts and saves sanitized private draft locally only', () => {
    renderGuide({ initialTab: 'escalation' });
    const desc = screen.getByLabelText(/Public-rule discrepancy/i);
    const confirm = screen.getByLabelText(/I confirm this draft contains only public-rule details/i);
    const submitBtn = screen.getByRole('button', { name: 'Create private sanitized draft' });

    fireEvent.change(desc, { target: { value: 'Call me at 9876543210 for update' } });
    fireEvent.click(confirm);
    fireEvent.click(submitBtn);
    expect(screen.getByText(/Blocked sensitive content/i)).toBeTruthy();

    fireEvent.change(desc, {
      target: { value: 'Updated 2026 official circular modifies renewal checklist requirements.' },
    });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/Your private correction drafts \(1\)/i)).toBeTruthy();
    const preview = screen.getByText(/NOT a government complaint/i);
    expect(within(preview.closest('article')).getByText('Private local draft only')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Delete draft' }));
    expect(screen.queryByText(/Your private correction drafts/i)).toBeNull();
  });

  it('switches language to Hindi without losing workflow state', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', { name: /भूजल निकासी अनुमति और बोरवेल अनुपालन गाइड/i }),
    ).toBeTruthy();
  });
});
