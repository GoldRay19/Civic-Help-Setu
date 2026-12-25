// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FireNocTransparencyExplorer from './FireNocTransparencyExplorer';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

function renderExplorer() {
  return render(
    <MemoryRouter>
      <FireNocTransparencyExplorer />
    </MemoryRouter>,
  );
}

describe('FireNocTransparencyExplorer interactive UI (#5475)', () => {
  it('displays emergency numbers, non-declaration guardrail, and all sample record scenarios', () => {
    renderExplorer();

    expect(screen.getByText(/112 \(National Emergency\)/i)).toBeTruthy();
    expect(screen.getByText(/never declare a building physically safe or unsafe/i)).toBeTruthy();

    // Switch to conflicting public records building
    fireEvent.click(screen.getByRole('button', { name: /Kempegowda Regional Bus Terminal/i }));
    expect(screen.getByText(/Conflicting Public Records Detected/i)).toBeTruthy();

    // Switch to mixed-use building
    fireEvent.click(screen.getByRole('button', { name: /Metro Link Mixed-Use Civic Plaza/i }));
    expect(screen.getByText(/Mixed-Use Occupancy Breakdown/i)).toBeTruthy();

    // Switch to missing/unavailable record building
    fireEvent.click(screen.getByRole('button', { name: /District Polytechnic Academic/i }));
    expect(screen.getByText(/Missing or Unavailable Public Disclosures/i)).toBeTruthy();
  });

  it('explains the five clearance/notice stages and updates jurisdiction terminology', () => {
    renderExplorer();

    fireEvent.click(screen.getByRole('tab', { name: /Clearance & Notice Guide/i }));
    expect(screen.getByText('Provisional Clearance')).toBeTruthy();
    expect(screen.getByText('Final NOC')).toBeTruthy();
    expect(screen.getByText('Renewal')).toBeTruthy();
    expect(screen.getByText('Inspection Record')).toBeTruthy();
    expect(screen.getByText('Compliance Notice')).toBeTruthy();

    const select = screen.getByLabelText(/Select Jurisdiction/i);
    fireEvent.change(select, { target: { value: 'karnataka_ksfes' } });
    expect(screen.getAllByText(/Fire Clearance Certificate \(FCC\)/i).length).toBeGreaterThan(0);
  });

  it('tracks amended notices and rejects unverified allegations or floor-plan leaks in correction form', () => {
    renderExplorer();

    fireEvent.click(screen.getByRole('button', { name: /Kalaignar Civic Auditorium/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Public Notices & Corrections/i }));

    expect(screen.getByText('AMENDED')).toBeTruthy();
    expect(screen.getByText('SUPERSEDED')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Notice \/ Correction Title/i), {
      target: { value: 'Unsafe allegation note' },
    });
    fireEvent.change(screen.getByLabelText(/Official Reference Number/i), {
      target: { value: 'TNFRS/99' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS Source URL/i), {
      target: { value: 'https://tnfrs.tn.gov.in/99' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'Confirmed unsafe and bribe alleged with restricted floor plan.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Log Source-Verified Entry/i }));
    expect(screen.getByRole('alert').textContent).toContain('Unverified allegations');
    expect(screen.getByRole('alert').textContent).toContain('Restricted floor plans');
  });

  it('builds a redacted citizen observation summary on the checklist tab', () => {
    renderExplorer();

    fireEvent.click(screen.getByRole('tab', { name: /Citizen Safety Checklist/i }));
    const exitCheckbox = screen.getByLabelText(/Blocked, chained, or padlocked public exit doors/i);
    fireEvent.click(exitCheckbox);

    fireEvent.change(screen.getByLabelText(/Factual Public-Area Observation Notes/i), {
      target: { value: 'North lobby exit chained at 11:00 AM; witness email test@example.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Generate Authority Observation Summary/i }));
    expect(screen.getByText(/CITIZEN PUBLIC-AREA FIRE SAFETY OBSERVATION REPORT/i)).toBeTruthy();
    expect(screen.queryByText(/test@example\.com/)).toBeNull();
  });
});
