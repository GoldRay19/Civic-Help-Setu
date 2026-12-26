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

describe('DegreeCertificateTracker (#5483 / #5503)', () => {
  it('registers routes in App.jsx and link in Navbar.jsx', () => {
    const appSource = readFileSync(join(process.cwd(), 'src', 'App.jsx'), 'utf8');
    const navSource = readFileSync(join(process.cwd(), 'src', 'components', 'Navbar.jsx'), 'utf8');

    expect(appSource).toContain('path="/degree-certificate-tracker"');
    expect(appSource).toContain('path="/services/degree-certificate-tracker"');
    expect(navSource).toContain("to: '/degree-certificate-tracker'");
  });

  it('renders accessible landmarks, skip link, non-guarantee notice, unofficial payment warning, and privacy notice without credential inputs', () => {
    const { container } = render(<DegreeCertificateTrackerPage />);

    expect(
      screen.getByRole('main', {
        name: /Public University Degree Certificate Dispatch and Duplicate Issuance Escalation Tracker/i,
      })
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Skip to tracker sections/i })).toBeTruthy();
    expect(screen.getByText(/No guaranteed timelines:/i)).toBeTruthy();
    expect(screen.getByText(/Official payment channels only:/i)).toBeTruthy();
    expect(screen.getByText(/Privacy & no credentials:/i)).toBeTruthy();

    // Never collect passwords or sensitive credential fields
    expect(container.querySelector('input[type="password"]')).toBeNull();
  });

  it('switches versioned university policies, resets incompatible dispatch modes, and supports keyboard tab navigation', () => {
    render(<DegreeCertificateTrackerPage />);

    // Select DigiLocker mode (supported on SPPU), then switch to MU where it is not listed
    const modeSelect = screen.getByLabelText(/Dispatch \/ Collection Mode/i);
    fireEvent.change(modeSelect, { target: { value: 'digilocker_digital' } });

    const policySelect = screen.getByLabelText(/Public University \/ Policy Record/i);
    fireEvent.change(policySelect, { target: { value: 'university_of_mumbai' } });
    expect(screen.getByText(/Policy: MU v2026\.2/i)).toBeTruthy();
    expect(modeSelect.value).toBe('not_selected');

    fireEvent.change(policySelect, { target: { value: 'delhi_university' } });
    expect(screen.getByText(/Policy: DU v2026\.2/i)).toBeTruthy();

    const caseTab = screen.getByRole('tab', { name: 'Case & Path' });
    caseTab.focus();
    fireEvent.keyDown(caseTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Proofs & History' }).getAttribute('aria-selected')).toBe(
      'true'
    );

    const proofsTab = screen.getByRole('tab', { name: 'Proofs & History' });
    fireEvent.keyDown(proofsTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Letter & Evidence' }).getAttribute('aria-selected')).toBe(
      'true'
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Letter & Evidence' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Case & Path' }).getAttribute('aria-selected')).toBe(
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

    // Duplicate degree request path
    fireEvent.click(screen.getByRole('button', { name: /Duplicate Degree Request/i }));
    expect(screen.getByText(/Path: Duplicate Request/i)).toBeTruthy();

    // Name mismatch / correction (separate path)
    fireEvent.click(screen.getByRole('button', { name: /Name Mismatch \/ Correction/i }));
    fireEvent.change(screen.getByLabelText(/Name Spelling Currently Printed/i), {
      target: { value: 'A. Verma' },
    });
    fireEvent.change(screen.getByLabelText(/Expected Spelling \(Per Qualifying Record\)/i), {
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

  it('explains provisional, degree, transcript, and duplicate distinctions and blocks unsafe communication entries and exports', () => {
    render(<DegreeCertificateTrackerPage />);

    // Document Guide tab shows distinctions and quick path switch
    fireEvent.click(screen.getByRole('tab', { name: 'Document Guide' }));
    expect(screen.getByText('Provisional Certificate')).toBeTruthy();
    expect(screen.getByText('Degree Certificate (Original)')).toBeTruthy();
    expect(screen.getByText('Official Academic Transcript')).toBeTruthy();
    expect(screen.getByText('Duplicate Degree Certificate')).toBeTruthy();
    expect(screen.getByText(/Yes \(is original degree\)/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Track Provisional/i }));
    expect(screen.getByRole('tab', { name: 'Case & Path' }).getAttribute('aria-selected')).toBe(
      'true'
    );
    expect(screen.getByText(/Switched request path to "Provisional"/i)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Convocation Delay/i }).getAttribute('aria-pressed')
    ).toBe('true');

    // Policies & Links tab shows official channels with scope badges
    fireEvent.click(screen.getByRole('tab', { name: 'Policies & Links' }));
    expect(screen.getByText(/Policy verification status:/i)).toBeTruthy();
    expect(
      screen.getAllByRole('link', { name: /UGC e-Samadhaan Portal/i }).length
    ).toBeGreaterThanOrEqual(1);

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

    // Safety block in notes disables copy/download/export on Letter & Evidence tab
    fireEvent.click(screen.getByRole('tab', { name: 'Case & Path' }));
    fireEvent.change(screen.getByLabelText(/Private Session Notes/i), {
      target: { value: 'OTP 482910 and agent@ybl' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Letter & Evidence' }));
    expect(screen.getByRole('button', { name: /Copy Letter Outline/i }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Download \.txt Outline/i }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: /Export Sanitized JSON Draft/i }).disabled).toBe(true);
  });

  it('triggers print dialog from printable output button and renders accessible print packet metadata', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { container } = render(<DegreeCertificateTrackerPage />);

    const printPacket = screen.getByLabelText(/Printable follow-up packet/i);
    expect(printPacket.textContent).toContain('Dispatch Mode:');
    expect(printPacket.textContent).toContain('Official Registrar, Exam Branch & Grievance Channels');
    expect(container.querySelectorAll('th[scope="col"]').length).toBeGreaterThan(5);

    const printButtons = screen.getAllByRole('button', { name: /Print \/ Save PDF/i });
    fireEvent.click(printButtons[0]);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
