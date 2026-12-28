// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RecordsAccessGuide from './RecordsAccessGuide.jsx';
import { clearGuideState, loadGuideState } from './storage.js';

afterEach(() => {
  cleanup();
  clearGuideState();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <RecordsAccessGuide {...props} />
    </MemoryRouter>,
  );
}

describe('RecordsAccessGuide interactive workspace', () => {
  it('supports jurisdiction decision points and shows uncertainty flags transparently', () => {
    renderGuide();

    fireEvent.change(screen.getByLabelText('State / Union Territory'), {
      target: { value: 'national_generic' },
    });
    fireEvent.change(screen.getByLabelText('Facility Managing Body'), {
      target: { value: 'unsure' },
    });
    fireEvent.change(screen.getByLabelText('Record or Enquiry Type'), {
      target: { value: 'land_vs_register' },
    });
    fireEvent.change(screen.getByLabelText('Register Age / Status'), {
      target: { value: 'record_missing_or_denied' },
    });

    expect(screen.getByText('[INCOMPLETE]')).toBeTruthy();
    expect(screen.getByText('[CONFLICT]')).toBeTruthy();
    expect(screen.getByText('[UNAVAILABLE]')).toBeTruthy();
    expect(screen.getByText(/does NOT prove land title/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', () => {
    renderGuide();
    const guideTab = screen.getByRole('tab', { name: 'Guided Flow' });
    guideTab.focus();

    fireEvent.keyDown(guideTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Document Prep' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Glossary' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Guided Flow' }).getAttribute('aria-selected')).toBe('true');
  });

  it('tracks document checklist progress, warns on sensitive data, and gates storage behind consent', () => {
    renderGuide({ initialTab: 'documents' });

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of \d+/)).toBeTruthy();

    fireEvent.change(
      screen.getByLabelText(/Questions to ask the authority/i),
      { target: { value: 'Reach me at 9876543210 OTP: 123456' } },
    );
    expect(screen.getByText(/Privacy check/i)).toBeTruthy();

    const saveBtn = screen.getByRole('button', { name: /Save Redacted Draft Locally/i });
    expect(saveBtn.disabled).toBe(true);

    fireEvent.click(screen.getByLabelText(/Save redacted preparation notes/i));
    expect(saveBtn.disabled).toBe(false);
    fireEvent.click(saveBtn);

    const saved = loadGuideState();
    expect(saved?.data?.notes).not.toContain('9876543210');
    expect(saved?.data?.notes).not.toContain('123456');

    fireEvent.click(screen.getByRole('button', { name: /Clear Local Notes/i }));
    expect(loadGuideState()).toBeNull();
  });

  it('handles offline event banner, loading/empty/error states, and language toggle', () => {
    renderGuide({ initialTab: 'sources' });

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/\[OFFLINE\]/)).toBeTruthy();

    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/\[OFFLINE\]/)).toBeNull();

    fireEvent.change(screen.getByLabelText('View state'), {
      target: { value: 'loading' },
    });
    expect(screen.getByText(/Loading official sources/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('View state'), {
      target: { value: 'error' },
    });
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Return to ready state/i }));
    fireEvent.change(screen.getByLabelText('Search sources'), {
      target: { value: 'nonexistent-query-xyz' },
    });
    expect(screen.getByText(/No matching source entries/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Language'), {
      target: { value: 'hi' },
    });
    expect(screen.getByText(/केवल मार्गदर्शन/)).toBeTruthy();
  });

  it('validates correction report form and produces a redacted local preview', () => {
    renderGuide({ initialTab: 'correction' });

    fireEvent.click(screen.getByRole('button', { name: /Prepare Redacted Correction Draft/i }));
    expect(screen.getByText(/Enter the state, district, or city\/ward scope/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ district \/ local body/i), {
      target: { value: 'Bengaluru BBMP ward' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS source URL/i), {
      target: { value: 'https://bbmp.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/What should be corrected/i), {
      target: { value: 'Portal link moved; contact 9876543210 if checking.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare Redacted Correction Draft/i }));

    expect(screen.getByText(/Local Correction Draft Ready/i)).toBeTruthy();
    const preview = screen.getByText(/Local Correction Draft Ready/i).closest('.cbrg-draft-preview');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).toContain('[REDACTED_PHONE]');
  });
});
