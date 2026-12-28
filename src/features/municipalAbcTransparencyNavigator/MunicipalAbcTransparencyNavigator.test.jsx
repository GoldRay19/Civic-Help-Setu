// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MunicipalAbcTransparencyNavigator from './MunicipalAbcTransparencyNavigator.jsx';
import { clearNavigatorState } from './storage.js';

afterEach(() => {
  cleanup();
  clearNavigatorState();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalAbcTransparencyNavigator {...props} />
    </MemoryRouter>
  );
}

describe('MunicipalAbcTransparencyNavigator UI', () => {
  it('renders safety notice, disclaimer, and updates provenance badges across jurisdictions', () => {
    renderNavigator();
    expect(screen.getByText(/No Untrained Handling/i)).toBeTruthy();
    expect(screen.getByText(/Independent Platform Notice/i)).toBeTruthy();

    const jurisdictionSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(jurisdictionSelect, { target: { value: 'delhi' } });
    expect(screen.getAllByText('[OUTDATED]').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(jurisdictionSelect, { target: { value: 'uttar_pradesh' } });
    expect(screen.getAllByText('[CONFLICT]').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(jurisdictionSelect, { target: { value: 'other_state' } });
    expect(screen.getAllByText('[INCOMPLETE]').length).toBeGreaterThanOrEqual(1);
  });

  it('triggers urgent safety redirect alert for bite/cruelty concerns', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/Specific Concern Category/i), {
      target: { value: 'bite_or_rabies_exposure' },
    });
    expect(screen.getByRole('alert').textContent).toContain('does NOT provide medical advice');
  });

  it('supports keyboard tab navigation and adaptive checklist toggling', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Rules/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    const secondTab = screen.getByRole('tab', { name: /2\. Evidence Checklist/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 \/ \d+ reviewed/i)).toBeTruthy();
  });

  it('switches language to Hindi and handles view state previews', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/नगरपालिका पशु जन्म नियंत्रण/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/दृश्य स्थिति/), { target: { value: 'loading' } });
    expect(screen.getByRole('status').textContent).toContain('लोड हो रहा है');

    fireEvent.change(screen.getByLabelText(/दृश्य स्थिति/), { target: { value: 'error' } });
    expect(screen.getByRole('alert').textContent).toContain('स्थानीय मार्गदर्शिका');
  });

  it('enforces consent-gated local saving and redacts sensitive text', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/Optional non-personal preparation notes/i), {
      target: { value: 'Ward 8 check 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Draft Locally/i }));
    expect(screen.getByText(/check the local-storage consent box/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I consent to saving this redacted draft locally/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Draft Locally/i }));
    expect(screen.getByText(/Redacted draft saved locally/i)).toBeTruthy();
    expect(screen.getByText(/Redacted sensitive fields: notes/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent & Purge Draft/i }));
    expect(screen.getByText(/Consent withdrawn and local draft purged/i)).toBeTruthy();
  });

  it('shows source empty state on unmatched search and builds local correction draft', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /6\. Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'no-such-portal-xyz' },
    });
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Source Filters/i }));
    expect(screen.getAllByText(/Animal Welfare Board of India/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.change(screen.getByLabelText(/Affected State/i), {
      target: { value: 'Kerala' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS/i), {
      target: { value: 'https://lsgd.kerala.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Updated LSGD circular link needs last verified date refresh.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Correction Draft/i }));
    expect(screen.getByText(/Local draft generated \(not transmitted\)/i)).toBeTruthy();
  });
});
