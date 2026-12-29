// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SocialAuditFollowUpRegister from './SocialAuditFollowUpRegister.jsx';
import { resetMemoryFallbackForTests } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <SocialAuditFollowUpRegister {...props} />
    </MemoryRouter>,
  );
}

describe('SocialAuditFollowUpRegister interactive UI (#6952)', () => {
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
    expect(screen.getByText(/Directorate of Social Audit, Uttar Pradesh/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Local Body Tier/i), {
      target: { value: 'municipal_corporation' },
    });
    expect(screen.getByText(/Municipal Commissioner \/ Ward Committee/i)).toBeTruthy();
  });

  it('shows empty state and reset action in sources directory', () => {
    renderWorkspace({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'zzz-no-match-zzz' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Source Filters/i }));
    expect(screen.getByText(/MGNREGA Gram Panchayat Social Audit Reports/i)).toBeTruthy();
  });

  it('adds PII-redacted user entry, loads illustrative samples, updates status, and prepares correction draft', () => {
    renderWorkspace({ initialTab: 'register' });
    expect(screen.getByText(/No register entries to display/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Masked Finding Reference/i), {
      target: { value: 'SA-TN-2026-077' },
    });
    fireEvent.change(screen.getByLabelText(/Short Factual Finding Title/i), {
      target: { value: 'Missing completion verification on ward drain' },
    });
    fireEvent.change(screen.getByLabelText(/Corrective Action \/ Follow-Up Notes/i), {
      target: { value: 'Beneficiary: Kiran Rao phone 9876543210 awaiting ATR copy' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save to Local Register/i }));

    expect(screen.getByText(/Auto-redacted sensitive patterns/i)).toBeTruthy();
    const table = screen.getByRole('table');
    expect(within(table).getByText('SA-TN-2026-077')).toBeTruthy();
    expect(within(table).getByText(/User Entered · Unconfirmed/i)).toBeTruthy();
    expect(within(table).getByText(/\[REDACTED-NAME\]/)).toBeTruthy();
    expect(within(table).queryByText('9876543210')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Load Illustrative Samples/i }));
    expect(within(table).getByText('SAMPLE-SA-TN-014')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What changed or conflicts/i), {
      target: { value: 'Portal updated contact mail test@example.org for SAU circular.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare Redacted Correction Draft/i }));
    expect(screen.getByText(/Draft Ready \(transmitted: false\)/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-EMAIL\]/)).toBeTruthy();
  });

  it('supports Hindi toggle, compact view, offline banner, loading, and error retry states', () => {
    const { rerender } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading social audit follow-up guide/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <SocialAuditFollowUpRegister simulateLoadError simulateOffline />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByText(/Could not load social audit follow-up catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /Guided Authority & Pathway Finder/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/सामाजिक अंकेक्षण निष्कर्ष अनुवर्तन एवं सुधारात्मक कार्रवाई रजिस्टर/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /संक्षिप्त दृश्य/i }));
    expect(screen.getByRole('button', { name: /संक्षिप्त दृश्य बंद करें/i })).toBeTruthy();
  });
});
