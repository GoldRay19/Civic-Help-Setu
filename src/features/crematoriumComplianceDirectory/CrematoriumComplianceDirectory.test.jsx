// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CrematoriumComplianceDirectory from './CrematoriumComplianceDirectory.jsx';
import { ILLUSTRATIVE_FACILITY_RECORDS } from './catalog.js';
import { clearDraftReports } from './storage.js';

afterEach(() => {
  cleanup();
  clearDraftReports();
  vi.restoreAllMocks();
});

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <CrematoriumComplianceDirectory referenceDate="2026-12-26" {...props} />
    </MemoryRouter>
  );
}

describe('CrematoriumComplianceDirectory integration', () => {
  it('renders authority groups, separates statutory vs routine info, and flags broken/expired/unavailable/stale links', () => {
    renderDirectory();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Crematorium & Cemetery Environmental Compliance Notice Directory/i,
      })
    ).toBeTruthy();

    // Multiple facilities under one local authority
    const metroGroup = screen.getByRole('region', {
      name: /Sample Metro Municipal Corporation/i,
    });
    expect(within(metroGroup).getByText(/3 facilities indexed/i)).toBeTruthy();

    // Statutory vs routine separation
    expect(screen.getAllByText(/Statutory Conditions & Compliance Notices/i).length).toBe(4);
    expect(screen.getAllByText(/Routine Facility Service Information/i).length).toBe(4);

    // Inspection date published vs omitted
    expect(screen.getByText('2026-09-14')).toBeTruthy();
    expect(
      screen.getAllByText(/No inspection date published by an authorized body/i).length
    ).toBe(3);

    // Explicit link health & freshness flags
    expect(screen.getByText(/Link flag: Broken \/ invalid/i)).toBeTruthy();
    expect(screen.getByText(/Link flag: Expired/i)).toBeTruthy();
    expect(screen.getByText(/Source: Unavailable/i)).toBeTruthy();
    expect(screen.getByText(/Stale verification \(\d+d\)/i)).toBeTruthy();

    // Central verified references reused from repository registry
    expect(screen.getByText(/SPCBs and PCCs directory/i)).toBeTruthy();
  });

  it('supports filtering and empty-state recovery', () => {
    renderDirectory();

    const search = screen.getByLabelText(/Search facilities or notices/i);
    fireEvent.change(search, { target: { value: 'zzzz-no-such-facility' } });
    expect(screen.getByText(/No matching facilities or notices found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Show all records/i }));
    expect(screen.getByText(/Sample Zone A Electric Crematorium/i)).toBeTruthy();
  });

  it('displays loading, error, and retry recovery states cleanly', () => {
    const { rerender } = renderDirectory({ loading: true });
    expect(screen.getByText(/Loading compliance notices/i)).toBeTruthy();

    const onRetry = vi.fn();
    rerender(
      <MemoryRouter>
        <CrematoriumComplianceDirectory
          loading={false}
          error="Source gateway timed out (HTTP 504)."
          onRetry={onRetry}
        />
      </MemoryRouter>
    );
    expect(screen.getByRole('alert').textContent).toContain('Unable to retrieve compliance notice records');
    fireEvent.click(screen.getByRole('button', { name: /Retry loading records/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('navigates tabs with keyboard arrows and shows amended/superseded timeline diff', () => {
    renderDirectory();

    const dirTab = screen.getByRole('tab', { name: /1\. Facilities & Notices/i });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });

    const timelineTab = screen.getByRole('tab', { name: /2\. Revision Timeline/i });
    expect(timelineTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Previous condition/i)).toBeTruthy();
    expect(screen.getByText(/Revised condition/i)).toBeTruthy();
    expect(screen.getByText(/Supersedes:/i)).toBeTruthy();
    expect(screen.getByText(/Superseded by:/i)).toBeTruthy();
  });

  it('routes enquiries neutrally and explains the public grievance process', () => {
    renderDirectory();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Routing & Grievance Guide/i }));
    expect(screen.getByText(/Public Grievance Process \(Without Asserting a Violation\)/i)).toBeTruthy();
    expect(screen.getByText(/Pollution-Control Authority \(SPCB \/ PCC\)/i)).toBeTruthy();
  });

  it('warns on bereavement/PII/accusatory text and saves redacted local-only draft reports', () => {
    renderDirectory();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Missing Document Report/i }));

    const notes = screen.getByLabelText(/Neutral factual notes/i);
    fireEvent.change(notes, {
      target: {
        value: 'Late Mr. Sample death certificate no 99, call 9876543210 — looks illegal.',
      },
    });

    expect(screen.getByText(/Personal or bereavement detail warning/i)).toBeTruthy();
    expect(screen.getByText(/Consider more neutral phrasing/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Saved Local Drafts \(Unsubmitted\)/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/i)).toBeTruthy();
  });

  it('switches technical glossary summaries across supported languages', () => {
    renderDirectory();

    const langSelect = screen.getByLabelText(/Language:/i);
    fireEvent.change(langSelect, { target: { value: 'hi' } });

    fireEvent.click(screen.getByRole('tab', { name: /5\. तकनीकी शब्दावली/i }));
    expect(
      screen.getByText(/सक्षम प्रदूषण नियंत्रण या स्थानीय प्राधिकरण द्वारा जारी लिखित अनुमति/i)
    ).toBeTruthy();
  });

  it('triggers printable source references via window.print', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderDirectory({ initialFacilities: [ILLUSTRATIVE_FACILITY_RECORDS[0]] });

    fireEvent.click(screen.getByRole('button', { name: /Print Source References/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
