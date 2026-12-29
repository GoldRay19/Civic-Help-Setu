// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UrbanFloodingHotspotAccountability from './UrbanFloodingHotspotAccountability.jsx';
import { clearWorkflowState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <UrbanFloodingHotspotAccountability {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearWorkflowState();
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});

afterEach(() => {
  cleanup();
});

describe('UrbanFloodingHotspotAccountability UI & accessibility', () => {
  it('renders a single h1, non-government disclaimer, skip link, and official source freshness at point of use', () => {
    renderWorkspace({ initialStateCode: 'MH' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Not a government portal/i)).toBeTruthy();
    expect(screen.getByText(/Skip to main workflow content/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /https:\/\/www\.mcgm\.gov\.in\//i })).toBeTruthy();
    expect(screen.getByText(/NDMA — National Urban Flood Management Guidance/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', () => {
    renderWorkspace();
    const routingTab = screen.getByRole('tab', { name: 'Guided Routing' });
    const dashboardTab = screen.getByRole('tab', { name: 'Accountability Dashboard' });
    const sourcesTab = screen.getByRole('tab', { name: 'Sources & Report Error' });

    routingTab.focus();
    fireEvent.keyDown(routingTab, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(dashboardTab);
    expect(dashboardTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(dashboardTab, { key: 'End' });
    expect(document.activeElement).toBe(sourcesTab);
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(document.activeElement).toBe(routingTab);

    fireEvent.keyDown(routingTab, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(sourcesTab);
  });

  it('updates guidance across Delhi (conflicting) and West Bengal (missing URL)', () => {
    renderWorkspace({ initialStateCode: 'MH' });
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(stateSelect, { target: { value: 'DL' } });
    expect(screen.getByText(/High multi-agency overlap/i)).toBeTruthy();
    expect(screen.getAllByText(/Conflicting/i).length).toBeGreaterThan(0);

    fireEvent.change(stateSelect, { target: { value: 'WB' } });
    expect(screen.getByText(/No verified municipal portal link is bundled/i)).toBeTruthy();
  });

  it('supports loading, error with retry, empty filter, and offline states', () => {
    const { unmount } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading drainage guidance/i)).toBeTruthy();
    unmount();

    const errRender = renderWorkspace({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toContain('UFHA_LOAD_ERROR');
    fireEvent.click(screen.getByRole('button', { name: /Retry loading catalog/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    errRender.unmount();

    renderWorkspace({ initialTab: 'dashboard', simulateOffline: true });
    expect(screen.getByText(/You are offline/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Search landmark, ID, or authority/i), {
      target: { value: 'zzz-impossible-match-999' },
    });
    expect(screen.getByText(/No illustrative hotspots match those filters/i)).toBeTruthy();
  });

  it('validates and redacts private drafts while excluding them from the public dashboard', () => {
    renderWorkspace({ initialTab: 'draft' });

    fireEvent.click(screen.getByRole('button', { name: /Save private local draft/i }));
    expect(screen.getByRole('alert').textContent).toContain('at least 3 characters');

    fireEvent.change(screen.getByLabelText(/Public landmark or ward label/i), {
      target: { value: 'Market bus bay culvert' },
    });
    fireEvent.change(screen.getByLabelText(/Neutral drainage observation note/i), {
      target: { value: 'Call 9876543210; standing water for 3 hours.' },
    });
    expect(screen.getByText(/Sensitive data detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save private local draft/i }));
    expect(screen.getByText(/Saved private local draft LOCAL-.*Auto-redacted: phone\./i)).toBeTruthy();
    expect(screen.getAllByText(/\[REDACTED_PHONE\]/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/Call 9876543210/i)).toBeNull();
    expect(screen.getAllByText(/DRAFT — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Accountability Dashboard' }));
    const list = screen.getByRole('list', { name: /Illustrative urban flooding hotspots/i });
    expect(within(list).queryByText(/Market bus bay culvert/i)).toBeNull();
    expect(screen.getByText(/private local drafts \(1 saved in this browser\) are strictly excluded/i)).toBeTruthy();
  });

  it('switches UI language to Hindi and saves a local zero-PII correction draft', () => {
    renderWorkspace({ initialTab: 'sources' });
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/सरकारी पोर्टल नहीं है/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What is incorrect or outdated/i), {
      target: { value: 'Notice date needs verification against latest municipal circular.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save correction draft locally/i }));
    expect(screen.getByText(/Saved local correction draft COR-/i)).toBeTruthy();
  });
});
