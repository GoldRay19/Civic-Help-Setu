// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import CrematoriumEnvironmentalComplianceHub from './CrematoriumEnvironmentalComplianceHub.jsx';

function renderHub() {
  return render(
    <MemoryRouter>
      <LanguageProvider>
        <CrematoriumEnvironmentalComplianceHub />
      </LanguageProvider>
    </MemoryRouter>
  );
}

describe('CrematoriumEnvironmentalComplianceHub (#4344)', () => {
  afterEach(() => cleanup());

  it('shows dated source provenance and explains that no facility-level record is verified', () => {
    renderHub();

    expect(screen.getByRole('heading', { name: /Crematorium and Burial Ground Environmental Information/i })).toBeTruthy();
    expect(screen.getByText(/No facility-specific environmental compliance record has been verified/i)).toBeTruthy();
    expect(screen.getByText(/not evidence of compliance, non-compliance/i)).toBeTruthy();
    expect(screen.getByText('2015-2016')).toBeTruthy();
    expect(screen.getByText(/non binding historical proposal/i)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Open official source/i })[0].getAttribute('href')).toMatch(/^https:\/\//);
  });

  it('handles an empty source search and restores results when the search is cleared', () => {
    renderHub();
    const search = screen.getByRole('searchbox', { name: /Search sources/i });

    fireEvent.change(search, { target: { value: 'no matching authority' } });
    expect(screen.getByText(/No source records match/i)).toBeTruthy();
    fireEvent.change(search, { target: { value: '' } });
    expect(screen.getByRole('heading', { name: /SPCBs and PCCs directory/i })).toBeTruthy();
  });

  it('prepares a local, editable summary and warns when contact-like details were entered', () => {
    renderHub();
    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), { target: { value: 'Delhi' } });
    fireEvent.change(screen.getByLabelText(/Brief factual notes/i), { target: { value: 'Observed smoke. Call 9876543210 for details.' } });
    fireEvent.click(screen.getByRole('button', { name: /Review draft and authority route/i }));

    expect(screen.getByRole('heading', { name: /Editable preparation summary/i })).toBeTruthy();
    expect(screen.getByText(/Sensitive-looking numbers or contact details were detected/i)).toBeTruthy();
    const summary = screen.getByRole('heading', { name: /Editable preparation summary/i }).parentElement;
    expect(summary.textContent).toContain('Status: User-prepared draft. This has not been submitted or verified by an authority.');
    expect(summary.textContent).toMatch(/last checked: 2026-12-25/i);
    const editor = screen.getByRole('textbox', { name: /Edit the draft before printing/i });
    expect(editor.value).not.toContain('9876543210');
    fireEvent.change(editor, { target: { value: `${editor.value}\nPhone: 9876543210` } });
    expect(screen.getByText(/Sensitive-looking numbers or contact details/i)).toBeTruthy();
  });
});
