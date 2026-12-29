// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HeatwaveWorkerProtectionGrievanceGuide from './HeatwaveWorkerProtectionGrievanceGuide.jsx';
import { resetAllLocalData } from './storage.js';

function renderGuide() {
  return render(
    <MemoryRouter>
      <HeatwaveWorkerProtectionGrievanceGuide />
    </MemoryRouter>,
  );
}

describe('HeatwaveWorkerProtectionGrievanceGuide UI (#7323)', () => {
  beforeEach(() => {
    resetAllLocalData();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders emergency signposting, non-govt disclaimer, and switches language', () => {
    renderGuide();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Heatwave Public Facility & Worker Protection Grievance Guide',
    );
    expect(screen.getByText(/not affiliated with any government agency/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
    expect(screen.getByRole('link', { name: '108' }).getAttribute('href')).toBe('tel:108');

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'हीटवेव सार्वजनिक सुविधा एवं कामगार सुरक्षा शिकायत गाइड',
    );
  });

  it('updates authority routing, flags emergency/retaliation, and supports unlisted state fallback', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'OTHER' },
    });
    expect(screen.getByRole('status').textContent).toMatch(/not yet individually profiled/i);

    fireEvent.click(screen.getByLabelText(/heat-illness symptoms right now/i));
    expect(screen.getByRole('alert').textContent).toMatch(/112 or 108/i);

    fireEvent.click(screen.getByLabelText(/wage-cut or retaliation concern/i));
    expect(screen.getByText(/Retaliation \/ wage-cut concern flagged/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all 4 tabs', () => {
    renderGuide();
    const routeTab = screen.getByRole('tab', { name: /Route & Authorities/i });
    routeTab.focus();
    fireEvent.keyDown(routeTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Safety & Emergency/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Safety & Emergency/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Sources & Data Gaps/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Sources & Data Gaps/i }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /Route & Authorities/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows empty state on resource search miss and resets cleanly', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /Safety & Emergency/i }));
    const search = screen.getByLabelText(/Search resources/i);
    fireEvent.change(search, { target: { value: 'zzz-nonexistent-999' } });
    expect(screen.getByText(/No matching resources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/NDMA Heat Wave Guidelines/i)).toBeTruthy();
  });

  it('validates local note form, redacts sensitive data, persists checklist, and clears data', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Follow-Up/i }));

    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Local Note/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/at least 10 characters/i);

    fireEvent.change(screen.getByLabelText(/Short Factual Summary/i), {
      target: { value: 'Empty public water tank near ward stop, phone 9876543210.' },
    });
    fireEvent.change(screen.getByLabelText(/Existing Complaint Ticket/i), {
      target: { value: 'GRV-2026-4455' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Local Note/i }));

    expect(screen.getByRole('status').textContent).toMatch(/automatically redacted/i);
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/4455/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear Local Guide Data/i }));
    expect(screen.getByText(/No saved notes yet/i)).toBeTruthy();
  });

  it('previews loading/empty/error/retry states and validates correction drafts', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /Sources & Data Gaps/i }));

    fireEvent.click(screen.getByRole('button', { name: /Loading State/i }));
    expect(screen.getByText(/Loading catalog records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Empty State/i }));
    expect(screen.getByText(/No provenance records match/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Error & Retry State/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/OFFLINE_PREVIEW/);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      screen.getByRole('heading', { level: 3, name: /NDMA National Heat Wave Guidelines/i }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What needs correction/i), {
      target: { value: 'This sample link appears outdated during review.' },
    });
    fireEvent.change(screen.getByLabelText(/Suggested Official/i), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Local Correction Draft/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/https:\/\//i);

    fireEvent.change(screen.getByLabelText(/Suggested Official/i), {
      target: { value: 'https://ndma.gov.in/Natural-Hazards/Heat-Wave' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Local Correction Draft/i }));
    expect(screen.getByRole('status').textContent).toMatch(/NOT been sent anywhere/i);
  });
});
