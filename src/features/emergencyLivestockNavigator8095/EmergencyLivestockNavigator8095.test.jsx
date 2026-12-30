// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyLivestockNavigator8095 from './EmergencyLivestockNavigator8095.jsx';
import { STORAGE_KEY } from './schema.js';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyLivestockNavigator8095 referenceDate="2026-12-30" {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyLivestockNavigator8095 UI (#8095)', () => {
  it('renders safety non-diagnosis banner, timestamps, and state fallback gap notice', () => {
    renderNavigator();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Emergency Livestock Evacuation, Veterinary Referral/i,
      }),
    ).toBeTruthy();
    expect(screen.getAllByText(/does NOT provide veterinary diagnosis/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Last verified:/i, { exact: false }).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/State \/ UT/i), { target: { value: 'OTHER' } });
    expect(screen.getByText(/No state-specific records verified/i)).toBeTruthy();
  });

  it('keeps official relief notices strictly separated from broadcaster and local public report drafts', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Notices vs\. Public Reports/i }));

    expect(
      screen.getByRole('heading', { name: /Section A · Official Relief Notices/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        name: /Section B · Public & Broadcaster Reports — NOT Official Orders/i,
      }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/District \/ block/i), {
      target: { value: 'Barpeta block' },
    });
    fireEvent.change(screen.getByLabelText(/Factual observation/i), {
      target: { value: 'Give 5 ml injection; call 9876543210; camp board missing' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save redacted unverified draft/i }));

    expect(screen.getByText(/Unverified Local Draft · Not Official/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/Redacted 1 sensitive item\(s\): Phone number/i)).toBeTruthy();
    expect(screen.getAllByText(/Do NOT include diagnoses/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tab navigation across sections', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /Contacts & Coverage/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /Notices vs\. Public Reports/i }).getAttribute('aria-selected'),
    ).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Notices vs\. Public Reports/i }), {
      key: 'End',
    });
    expect(
      screen.getByRole('tab', { name: /Offline & Privacy/i }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('tracks claim document readiness, masks private prep references, and keeps memory-only default', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Claims & Documents/i }));

    expect(
      screen.getByRole('heading', { name: /NLM Livestock Insurance Claim Pathway/i }),
    ).toBeTruthy();
    expect(screen.getAllByText(/15 days vs\. 21–25 days/i).length).toBeGreaterThan(0);

    const docCheckbox = screen.getByRole('checkbox', { name: /Intimation to the insurance company/i });
    fireEvent.click(docCheckbox);
    expect(screen.getByText(/Checklist: 1\/14/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Optional reference/i), {
      target: { value: 'ACK20269988' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add memory-only prep note/i }));
    const privateList = screen.getByRole('list', {
      name: /Memory-only private loss preparation entries/i,
    });
    expect(within(privateList).getByText(/Ref: \*\*\*\*9988/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('toggles low-bandwidth mode and respects opt-in local storage & clear-all controls', () => {
    renderNavigator();
    const lowBwToggle = screen.getByRole('checkbox', { name: /Low-bandwidth mode/i });
    fireEvent.click(lowBwToggle);
    expect(document.querySelector('.eln-page--lowbw')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Offline & Privacy/i }));
    const optIn = screen.getByRole('checkbox', {
      name: /Opt in to save non-sensitive filters/i,
    });
    fireEvent.click(optIn);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('renders loading, unavailable, and error recovery states cleanly', () => {
    renderNavigator({ initialSourceState: 'loading' });
    expect(screen.getByText(/Checking official source snapshot/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Source status view/i), { target: { value: 'error' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry snapshot/i }));
    expect(screen.getByText(/Official Contacts & Service Coverage/i)).toBeTruthy();
  });
});
