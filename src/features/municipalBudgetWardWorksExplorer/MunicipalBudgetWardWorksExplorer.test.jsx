// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MunicipalBudgetWardWorksExplorer from './MunicipalBudgetWardWorksExplorer.jsx';
import { resetMemoryFallbackForTests } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalBudgetWardWorksExplorer {...props} />
    </MemoryRouter>,
  );
}

describe('MunicipalBudgetWardWorksExplorer interactive UI (#6951)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryFallbackForTests();
  });

  afterEach(() => {
    cleanup();
  });

  it('supports keyboard tablist navigation and jurisdiction switching with stale caution', () => {
    renderWorkspace();
    const pathwayTab = screen.getByRole('tab', { name: /1\. Pathway & Authority/i });
    const docsTab = screen.getByRole('tab', { name: /2\. Checklist & Stages/i });

    pathwayTab.focus();
    fireEvent.keyDown(pathwayTab, { key: 'ArrowRight' });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Privacy-Safe Document Preparation Checklist/i })).toBeTruthy();

    fireEvent.keyDown(docsTab, { key: 'Home' });
    expect(pathwayTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'UP' },
    });
    expect(screen.getByText(/Transparent data notice/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Local Body Tier/i), {
      target: { value: 'cantonment_board' },
    });
    expect(screen.getAllByText(/Cantonments Act, 2006/i).length).toBeGreaterThan(0);
  });

  it('supports checklist toggling and persists locally', () => {
    renderWorkspace({ initialTab: 'documents' });
    const firstCheck = screen.getByLabelText(/Budget head code, financial year/i);
    fireEvent.click(firstCheck);
    expect(screen.getByText(/1 \/ /)).toBeTruthy();
  });

  it('shows empty state and reset control on unmatched source search', () => {
    renderWorkspace({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search authority or keyword/i), {
      target: { value: 'zzz-no-match-zzz' },
    });
    expect(screen.getByText(/No official sources matched your filters/i)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Reset Source Filters/i })[0]);
    expect(screen.getByText(/Showing 24 of 24 curated official portals/i)).toBeTruthy();
  });

  it('validates tracker entries, redacts PII, and prepares non-transmitted correction draft', () => {
    renderWorkspace({ initialTab: 'tracker' });

    fireEvent.change(screen.getByLabelText(/Masked Work \/ Tender Reference/i), {
      target: { value: '9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByRole('alert').textContent).toContain('phone number');

    fireEvent.change(screen.getByLabelText(/Masked Work \/ Tender Reference/i), {
      target: { value: 'W12-SW-**44' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Observation Notes/i), {
      target: { value: 'MB pending; contact 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByText(/Saved local note W12-SW-\*\*44/i)).toBeTruthy();
    expect(screen.getByText(/REDACTED-PHONE/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Factual Issue Description/i), {
      target: { value: 'Broken link observed; reach me at 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare Redacted Correction Draft/i }));
    expect(screen.getByText(/"transmitted": false/).textContent).toContain('[REDACTED-PHONE]');
  });

  it('handles offline banner, error retry recovery, and language switching', () => {
    renderWorkspace({ simulateOffline: true, simulateLoadError: true });
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('MBW_INIT_ERR');

    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByRole('tab', { name: /1\. Pathway & Authority/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('नगरपालिका बजट');
  });
});
