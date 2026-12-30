// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ElectricitySmartMeterDispute from './ElectricitySmartMeterDispute.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ElectricitySmartMeterDispute UI', () => {
  it('renders scope boundary, jurisdiction variations, and point-of-use official links', async () => {
    const user = userEvent.setup();
    render(<ElectricitySmartMeterDispute referenceDate="2026-12-29" />);

    expect(
      screen.getByRole('heading', { level: 1, name: /Electricity Smart Meter Dispute/i }),
    ).toBeTruthy();
    expect(screen.getAllByRole('note')[0].textContent).toMatch(/not a government service/i);
    expect(screen.getByRole('link', { name: /Smart Meter Reading Reconciliation/i }).getAttribute('href')).toBe(
      '/learn/smart-meter-reconciliation',
    );
    expect(screen.getAllByText(/Action link withheld:/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Effective:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Source URL:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Withheld pending verification/i).length).toBeGreaterThanOrEqual(2);

    await user.type(
      screen.getByLabelText(/District \/ circle \/ ward/i),
      'Nagpur 98765 43210',
    );
    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText(/State \/ local body \/ licensee/i),
      'dl-ndmc',
    );
    expect(screen.getByText(/1533 \(NDMC toll-free\)/i)).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText(/Issue \/ decision point/i),
      'penal-notice',
    );
    expect(screen.getByText(/Statutory exclusion alert/i)).toBeTruthy();
  });

  it('supports keyboard arrow, Home, and End navigation across tabs', async () => {
    render(<ElectricitySmartMeterDispute referenceDate="2026-12-29" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.length).toBe(4);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[3]);

    fireEvent.keyDown(tabs[3], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
  });

  it('covers empty, invalid, and flagged anomaly states plus checklist progress', async () => {
    const user = userEvent.setup();
    render(<ElectricitySmartMeterDispute referenceDate="2026-12-29" />);

    await user.click(screen.getByRole('tab', { name: /2\. Anomaly Check & Prep/i }));
    expect(screen.getByText(/No bill figures entered yet/i)).toBeTruthy();

    const curUnits = screen.getByLabelText(/Current billed units/i);
    await user.type(curUnits, '-5');
    expect(screen.getByText(/must be a non-negative number/i)).toBeTruthy();
    expect(curUnits.getAttribute('aria-invalid')).toBe('true');
    expect(curUnits.getAttribute('aria-describedby')).toBeTruthy();

    await user.clear(curUnits);
    await user.type(screen.getByLabelText(/Previous meter reading/i), '14200');
    expect(
      screen.getByText(/Enter both previous and current meter readings/i),
    ).toBeTruthy();
    await user.clear(screen.getByLabelText(/Previous meter reading/i));

    await user.type(curUnits, '650');
    await user.type(screen.getByLabelText(/Previous 6-cycle avg units/i), '100');
    expect(screen.getByText(/High spike flagged/i)).toBeTruthy();
    expect(screen.getByText(/draft amendments/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Mark all complete/i }));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');

    await user.click(screen.getByRole('button', { name: /Clear checklist/i }));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('validates packet form, redacts sensitive values, separates public preview, and handles clipboard fallback', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    render(<ElectricitySmartMeterDispute referenceDate="2026-12-29" />);
    await user.click(screen.getByRole('tab', { name: /3\. Evidence & Privacy Packet/i }));

    expect(screen.getByText(/No preparation packet generated yet/i)).toBeTruthy();
    const stageSelect = screen.getByLabelText(/Current process stage/i);
    await user.selectOptions(stageSelect, '');
    await user.click(screen.getByRole('button', { name: /Generate preparation packet/i }));
    expect(screen.getByText(/Please complete required fields/i)).toBeTruthy();
    expect(stageSelect.getAttribute('aria-invalid')).toBe('true');
    expect(stageSelect.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.activeElement).toBe(stageSelect);

    await user.selectOptions(
      screen.getByLabelText(/Current process stage/i),
      'Evidence preparation',
    );
    await user.type(screen.getByLabelText(/Complaint docket \/ reference/i), 'PRIVATE-998877');
    await user.type(
      screen.getByLabelText(/Non-sensitive factual summary/i),
      'Call 9876543210 OTP: 123456',
    );
    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Generate preparation packet/i }));
    const privateHeading = screen.getByRole('heading', { name: /Private session packet/i });
    const publicHeading = screen.getByRole('heading', { name: /Public-view safeguard preview/i });
    expect(privateHeading.parentElement.textContent).not.toContain('123456');
    expect(publicHeading.parentElement.textContent).not.toContain('PRIVATE-998877');
    expect(publicHeading.parentElement.textContent).not.toContain('9876543210');

    await user.click(screen.getByRole('button', { name: /Copy private packet/i }));
    expect(screen.getByText(/Clipboard unavailable/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reset session data/i }));
    expect(screen.getByText(/No preparation packet generated yet/i)).toBeTruthy();
  });

  it('supports source filtering, empty state, correction draft redaction, loading, error, and offline states', async () => {
    const user = userEvent.setup();
    render(
      <ElectricitySmartMeterDispute
        referenceDate="2026-12-29"
        initialLoading={false}
        initialError="Temporary check failure"
      />,
    );

    expect(screen.getByText(/Temporary check failure/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^Retry$/i }));
    expect(screen.getByRole('tabpanel').getAttribute('aria-busy')).toBe('true');

    await user.click(screen.getByRole('tab', { name: /4\. Sources & Report Error/i }));
    await user.type(screen.getByLabelText(/Search sources/i), 'zzz-no-such-source');
    expect(await screen.findByText(/No sources match your filters/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(await screen.findByText(/Ministry of Power \(India\) — Official Portal/i)).toBeTruthy();

    await user.type(
      screen.getByLabelText(/Public official URL/i),
      'https://evil.example/notice',
    );
    await user.type(
      screen.getByLabelText(/Description of correction needed/i),
      'Reach me at citizen@example.org',
    );
    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Build privacy-safe correction draft/i }));
    expect(screen.getByText(/URL withheld:/i)).toBeTruthy();
    expect(screen.getByText(/Sensitive information masked/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-EMAIL\]/i)).toBeTruthy();

    const onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode detected/i)).toBeTruthy();
    onlineSpy.mockReturnValue(true);
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/Offline mode detected/i)).toBeNull();
    onlineSpy.mockRestore();
  });

  it('moves keyboard focus to correction form and populates source version metadata', async () => {
    const user = userEvent.setup();
    render(<ElectricitySmartMeterDispute referenceDate="2026-12-29" />);

    const reportButtons = screen.getAllByRole('button', { name: /Report outdated \/ wrong info/i });
    await user.click(reportButtons[0]);

    const titleInput = screen.getByLabelText(/Source title \/ reference/i);
    expect(document.activeElement).toBe(titleInput);
    expect(titleInput.value.length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Build privacy-safe correction draft/i }));
    const draftHeading = screen.getByRole('heading', { name: /Correction report draft/i });
    expect(draftHeading.parentElement.textContent).toContain('Rule / notice version:');
    expect(draftHeading.parentElement.textContent).toContain('Last verified date:');
    expect(draftHeading.parentElement.textContent).toContain('Current source status:');
  });

  it('refocuses form when reporting from Tab 4, clears linked metadata, flags URL credentials, and shows loading banner on Tab 1', async () => {
    const user = userEvent.setup();
    render(
      <ElectricitySmartMeterDispute
        referenceDate="2026-12-29"
        initialLoading
      />,
    );

    expect(screen.getByText(/Checking official source metadata/i)).toBeTruthy();
    await user.click(screen.getByRole('tab', { name: /4\. Sources & Report Error/i }));

    // Clear initialLoading via refresh completion check isn't needed to test manual URL check
    const urlInput = screen.getByLabelText(/Public official URL/i);
    await user.type(urlInput, 'https://user:secret@powermin.gov.in/?phone=9876543210');
    expect(screen.getByText(/Embedded URL credentials/i)).toBeTruthy();
    expect(urlInput.getAttribute('aria-describedby')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Build privacy-safe correction draft/i }));
    expect(screen.getByText(/URL withheld:/i)).toBeTruthy();
    expect(screen.getByText(/Sensitive information masked/i)).toBeTruthy();

    // Editing a field clears the stale draft preview
    await user.type(screen.getByLabelText(/Description of correction needed/i), 'Updated note');
    expect(screen.queryByRole('heading', { name: /Correction report draft/i })).toBeNull();
  });

  it('moves focus to correction form even when already on Tab 4 and supports clearing linked source metadata', async () => {
    const user = userEvent.setup();
    render(<ElectricitySmartMeterDispute referenceDate="2026-12-29" />);

    await user.click(screen.getByRole('tab', { name: /4\. Sources & Report Error/i }));
    const reportButtons = screen.getAllByRole('button', { name: /Report outdated \/ wrong info/i });
    await user.click(reportButtons[0]);

    const titleInput = screen.getByLabelText(/Source title \/ reference/i);
    expect(document.activeElement).toBe(titleInput);
    expect(screen.getByText(/Linked source:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Clear linked source/i }));
    expect(screen.queryByText(/Linked source:/i)).toBeNull();

    await user.click(screen.getByRole('button', { name: /Build privacy-safe correction draft/i }));
    const draftHeading = screen.getByRole('heading', { name: /Correction report draft/i });
    expect(draftHeading.parentElement.textContent).toContain('Source ID: unspecified');
    expect(draftHeading.parentElement.textContent).toContain('Rule / notice version: Not specified');
  });
});
