// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublicTapWaterInterruptionAssistant from './PublicTapWaterInterruptionAssistant.jsx';
import { clearSavedState, STORAGE_KEY } from './storage.js';

function renderAssistant(props = {}) {
  return render(
    <MemoryRouter>
      <PublicTapWaterInterruptionAssistant {...props} />
    </MemoryRouter>
  );
}

describe('PublicTapWaterInterruptionAssistant interactive flows & accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSavedState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders a single h1, non-claim banner, last-verified date, and no file upload input', () => {
    const { container } = renderAssistant();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      screen.getByText(/NOT a government portal, complaint gateway, or live supply status feed/i)
    ).toBeTruthy();
    expect(screen.getAllByText(/2026-12-30/i).length).toBeGreaterThan(0);
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports keyboard navigation across step tabs with ArrowRight, ArrowLeft, Home, and End', async () => {
    const user = userEvent.setup();
    renderAssistant();

    const tab1 = screen.getByRole('tab', { name: /1\. Service Area/i });
    tab1.focus();

    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: /2\. Evidence & Log/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /4\. Export & Sources/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{ArrowLeft}');
    expect(
      screen.getByRole('tab', { name: /3\. Routing & Escalation/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{Home}');
    expect(tab1.getAttribute('aria-selected')).toBe('true');
  });

  it('detects and fixes mismatched jurisdiction in the UI via suggested authority switch', async () => {
    const user = userEvent.setup();
    renderAssistant();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'MH');
    expect(screen.getByRole('alert').textContent).toContain(
      'Jurisdiction mismatch detected'
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'State / UT does not match selected local body'
    );

    await user.click(
      screen.getByRole('button', { name: /Switch to Brihanmumbai Municipal Corporation/i })
    );
    expect(screen.getByRole('status').textContent).toContain(
      'Jurisdiction check passed for preparation'
    );
  });

  it('flags mismatched city typed in corridor hint and supports explicit boundary override', async () => {
    const user = userEvent.setup();
    renderAssistant({
      initialSelection: {
        stateCode: 'KA',
        areaType: 'urban_metro',
        authorityId: 'bwssb-bengaluru',
      },
    });

    await user.type(
      screen.getByLabelText(/Ward, zone, village, or public landmark/i),
      'Andheri West, Mumbai'
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'Location note appears to belong to a different city'
    );

    await user.click(screen.getByRole('tab', { name: /3\. Routing & Escalation/i }));
    expect(screen.getByRole('alert').textContent).toContain(
      'Routing blocked by unresolved jurisdiction mismatch'
    );

    await user.click(screen.getByRole('tab', { name: /1\. Service Area/i }));
    await user.click(screen.getByLabelText(/I checked my water bill or notice board/i));

    await user.click(screen.getByRole('tab', { name: /3\. Routing & Escalation/i }));
    expect(screen.queryByText(/Routing blocked by unresolved jurisdiction mismatch/i)).toBeNull();
  });

  it('covers the full user journey: evidence validation, urgent safety alert, PII redaction, slot log, routing links, and opt-in reset', async () => {
    const user = userEvent.setup();
    renderAssistant();

    await user.type(
      screen.getByLabelText(/Ward, zone, village, or public landmark/i),
      'Ward 78 Karol Bagh'
    );
    await user.click(screen.getByRole('button', { name: /Next: Document interruption/i }));

    // Trigger urgent contamination safety banner
    await user.selectOptions(screen.getByLabelText(/Interruption type/i), 'quality_or_odour');
    expect(screen.getByRole('alert').textContent).toContain('112');

    // Trigger date validation error
    const endDate = screen.getByLabelText(/End date/i);
    await user.type(endDate, '2026-12-20');
    expect(screen.getByText(/End date cannot be earlier than the start date/i)).toBeTruthy();
    await user.clear(endDate);

    // Trigger live PII redaction warning
    await user.type(screen.getByLabelText(/Plain-language interruption observations/i), 'Call 9876543210');
    expect(screen.getByText(/Sensitive text automatically redacted/i)).toBeTruthy();
    await user.type(screen.getByLabelText(/Prior complaint docket ID/i), 'DJB-2026-4455');

    // Check required evidence items
    await user.click(screen.getByLabelText(/Expected supply day\/hours vs actual water received noted/i));
    await user.click(screen.getByLabelText(/Ward\/zone and public landmark noted/i));
    await user.click(screen.getByLabelText(/Checked official notice board/i));
    expect(screen.getByText('3/3 required checked')).toBeTruthy();

    // Test invalid slot log time order, then add and remove a valid entry
    await user.type(screen.getByLabelText('Start time'), '09:00');
    await user.type(screen.getByLabelText('End time'), '07:00');
    await user.click(screen.getByRole('button', { name: /Add slot to log/i }));
    expect(screen.getByText(/End time cannot be earlier than start time/i)).toBeTruthy();

    await user.clear(screen.getByLabelText('End time'));
    await user.type(screen.getByLabelText('End time'), '10:30');
    await user.type(screen.getByLabelText(/Short observation/i), 'Muddy trickle');
    await user.click(screen.getByRole('button', { name: /Add slot to log/i }));
    const table = screen.getByRole('table');
    expect(within(table).getByText('Muddy trickle')).toBeTruthy();

    // Inspect routing & official links
    await user.click(screen.getByRole('button', { name: /Next: Routing & escalation/i }));
    expect(screen.getAllByText(/https:\/\/delhijalboard\.delhi\.gov\.in/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Step-by-step escalation ladder/i)).toBeTruthy();

    // Inspect summary, synthetic edge-case source handling, and opt-in persistence
    await user.click(screen.getByRole('button', { name: /Next: Review & export draft/i }));
    const summaryText = screen.getByLabelText(/Redacted complaint preparation text/i).textContent;
    expect(summaryText).toContain('[REDACTED_PHONE]');
    expect(summaryText).toContain('[MASKED_REF:***4455]');
    expect(summaryText).toContain('DRAFT ONLY — NOT submitted');
    expect(screen.getByText(/Link disabled — unavailable/i)).toBeTruthy();
    expect(screen.getByText(/Not recorded \(missing date\)/i)).toBeTruthy();
    expect(screen.getByText(/Outdated \(/i)).toBeTruthy();

    // Opt-in storage writes only after user checks the box, and reset clears it
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(screen.getByLabelText(/Save my redacted draft on this device only/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: /Clear draft & delete saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers from loading, empty, and error states without inventing contacts', async () => {
    const user = userEvent.setup();
    renderAssistant({ initialViewState: 'error' });

    expect(screen.getByRole('alert').textContent).toContain(
      'Unable to load official water supply source feed'
    );
    expect(screen.getByRole('link', { name: 'https://igod.gov.in' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });
});
