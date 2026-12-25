// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DegreeCertificateTrackerPage from '../../pages/DegreeCertificateTrackerPage.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DegreeCertificateTracker (#5483)', () => {
  it('registers routes in App.jsx and link in Navbar.jsx', () => {
    const appSource = readFileSync(join(process.cwd(), 'src', 'App.jsx'), 'utf8');
    const navSource = readFileSync(join(process.cwd(), 'src', 'components', 'Navbar.jsx'), 'utf8');

    expect(appSource).toContain('path="/degree-certificate-tracker"');
    expect(appSource).toContain('path="/services/degree-certificate-tracker"');
    expect(navSource).toContain("to: '/degree-certificate-tracker'");
  });

  it('renders accessible landmarks, non-guarantee notice, unofficial payment warning, and privacy notice', () => {
    render(<DegreeCertificateTrackerPage />);

    expect(
      screen.getByRole('main', {
        name: /Public University Degree Certificate Dispatch and Duplicate Issuance Escalation Tracker/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/No guaranteed timelines:/i)).toBeTruthy();
    expect(screen.getByText(/Official payment channels only:/i)).toBeTruthy();
    expect(screen.getByText(/Privacy & no credentials:/i)).toBeTruthy();
  });

  it('switches versioned university policies and supports keyboard tab navigation', () => {
    render(<DegreeCertificateTrackerPage />);

    const policySelect = screen.getByLabelText(/Public University \/ Policy Record/i);
    fireEvent.change(policySelect, { target: { value: 'delhi_university' } });
    expect(screen.getByText(/Policy: DU v2026\.2/i)).toBeTruthy();

    const caseTab = screen.getByRole('tab', { name: 'Case & Path' });
    caseTab.focus();
    fireEvent.keyDown(caseTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Proofs & History' }).getAttribute('aria-selected')).toBe(
      'true'
    );
  });

  it('covers affiliated college, convocation delay, returned mail, duplicate request, name mismatch, and lost document paths', () => {
    render(<DegreeCertificateTrackerPage />);

    // Affiliated college toggle shows endorsement fields and guidance
    fireEvent.click(screen.getByLabelText(/Affiliated \/ constituent college graduate/i));
    fireEvent.change(screen.getByLabelText(/Affiliated College Name/i), {
      target: { value: 'Model Government College' },
    });
    expect(screen.getByText(/Affiliated college routing:/i)).toBeTruthy();

    // Convocation delay path
    fireEvent.click(screen.getByRole('button', { name: /Convocation Delay/i }));
    expect(screen.getByLabelText(/Convocation Cycle \/ Official Notice Ref/i)).toBeTruthy();

    // Returned mail path
    fireEvent.click(screen.getByRole('button', { name: /Returned Mail/i }));
    expect(screen.getByLabelText(/Postal Tracking Reference/i)).toBeTruthy();
    expect(screen.getByLabelText(/Returned Mail Reason/i)).toBeTruthy();

    // Name mismatch / correction (separate path)
    fireEvent.click(screen.getByRole('button', { name: /Name Mismatch \/ Correction/i }));
    fireEvent.change(screen.getByLabelText(/Name Spelling Currently Printed/i), {
      target: { value: 'A. Verma' },
    });
    fireEvent.change(screen.getByLabelText(/Expected Spelling/i), {
      target: { value: 'Asha Verma' },
    });

    // Switch to Letter & Evidence and verify name correction outline
    fireEvent.click(screen.getByRole('tab', { name: 'Letter & Evidence' }));
    const letterEl = screen.getByLabelText(/Generated follow-up letter outline/i);
    expect(letterEl.textContent).toContain('separate from lost-document/duplicate filing');
    expect(letterEl.textContent).toContain('Asha Verma');

    // Switch back to Lost Document path
    fireEvent.click(screen.getByRole('tab', { name: 'Case & Path' }));
    fireEvent.click(screen.getByRole('button', { name: /Lost \/ Damaged Document/i }));
    expect(screen.getByLabelText(/Reported Loss \/ Damage Date/i)).toBeTruthy();
  });

  it('explains provisional, degree, transcript, and duplicate distinctions and blocks unsafe communication entries', () => {
    render(<DegreeCertificateTrackerPage />);

    // Document Guide tab
    fireEvent.click(screen.getByRole('tab', { name: 'Document Guide' }));
    expect(screen.getByText('Provisional Certificate')).toBeTruthy();
    expect(screen.getByText('Degree Certificate (Original)')).toBeTruthy();
    expect(screen.getByText('Official Academic Transcript')).toBeTruthy();
    expect(screen.getByText('Duplicate Degree Certificate')).toBeTruthy();

    // Proofs & History tab: block unofficial payment & accept valid entry
    fireEvent.click(screen.getByRole('tab', { name: 'Proofs & History' }));
    fireEvent.change(screen.getByLabelText(/Office \/ Branch Contacted/i), {
      target: { value: 'Exam Branch' },
    });
    fireEvent.change(screen.getByLabelText(/Brief Factual Summary/i), {
      target: { value: 'Pay agent via clerk@ybl for fast track' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Communication Entry/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/unofficial payment instruction/i);

    fireEvent.change(screen.getByLabelText(/Brief Factual Summary/i), {
      target: { value: 'Submitted written status inquiry at counter.' },
    });
    fireEvent.change(screen.getByLabelText(/^Date$/i), {
      target: { value: '2026-04-12' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Communication Entry/i }));
    expect(screen.getByText('Logged Entries (1)')).toBeTruthy();
  });

  it('triggers print dialog from printable output button', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<DegreeCertificateTrackerPage />);

    const printButtons = screen.getAllByRole('button', { name: /Print \/ Save PDF/i });
    fireEvent.click(printButtons[0]);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
