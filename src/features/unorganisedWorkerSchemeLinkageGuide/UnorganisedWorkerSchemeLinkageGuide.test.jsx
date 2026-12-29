// @vitest-environment jsdom
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UnorganisedWorkerSchemeLinkageGuide from './UnorganisedWorkerSchemeLinkageGuide.jsx';
import { clearGuideState } from './storage.js';

afterEach(() => {
  cleanup();
  clearGuideState();
  vi.restoreAllMocks();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <UnorganisedWorkerSchemeLinkageGuide {...props} />
    </MemoryRouter>
  );
}

describe('UnorganisedWorkerSchemeLinkageGuide UI', () => {
  it('supports keyboard tab navigation with ArrowRight, End, Home, and ArrowLeft', () => {
    const { getByRole, getAllByRole } = renderGuide();
    const tabs = getAllByRole('tab');
    expect(tabs).toHaveLength(7);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[6].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[6], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[6].getAttribute('aria-selected')).toBe('true');

    expect(getByRole('tabpanel')).toBeTruthy();
  });

  it('updates warnings and authority dynamically across jurisdictions and checkboxes', () => {
    const { getByLabelText, getByText } = renderGuide();
    fireEvent.change(getByLabelText('State / UT Geography'), {
      target: { value: 'maharashtra' },
    });
    expect(getByText('Conflicting Guidance Flagged')).toBeTruthy();

    fireEvent.click(getByLabelText('Someone demanded OTP, bank PIN, or unofficial fees'));
    expect(getByText('Stop — Possible Fraud or Unauthorized Fee Demand')).toBeTruthy();
  });

  it('tracks document preparation checklist progress', () => {
    const { getByRole, getAllByRole, getByText } = renderGuide();
    fireEvent.click(getByRole('tab', { name: /2\. Document Prep/i }));
    const checkboxes = getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(getByText(/1 \/ \d+ prepared/)).toBeTruthy();
  });

  it('shows empty state in Official Sources when search matches nothing and resets cleanly', () => {
    const { getByRole, getByLabelText, getByText } = renderGuide();
    fireEvent.click(getByRole('tab', { name: /5\. Official Sources/i }));
    fireEvent.change(getByLabelText(/Search Authority/i), {
      target: { value: 'no-such-authority-xyz' },
    });
    expect(getByText('No matching source records')).toBeTruthy();
    fireEvent.click(getByRole('button', { name: 'Reset Filters' }));
    expect(getByText('e-Shram National Portal (MoLE)')).toBeTruthy();
  });

  it('blocks personal data in correction report without echoing it', () => {
    const { getByRole, getByLabelText } = renderGuide();
    fireEvent.click(getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.change(getByLabelText('Affected Geography'), {
      target: { value: 'Maharashtra' },
    });
    fireEvent.change(getByLabelText(/Summary of Issue/i), {
      target: { value: 'Mismatch spotted using mobile 9876543210 on portal check.' },
    });
    fireEvent.click(getByRole('button', { name: /Validate & Build Local Draft/i }));
    const alert = getByRole('alert');
    expect(alert.textContent).toContain('Blocked for Privacy Safety');
    expect(alert.textContent).not.toContain('9876543210');
  });

  it('shows offline banner when browser emits offline event and supports Hindi switch', () => {
    const { getByLabelText, getByRole, getByText } = renderGuide();
    fireEvent(window, new Event('offline'));
    expect(getByText('Offline Mode')).toBeTruthy();

    fireEvent.change(getByLabelText('Language'), { target: { value: 'hi' } });
    expect(
      getByRole('heading', {
        level: 1,
        name: 'असंगठित श्रमिक पंजीकरण सुधार और योजना लिंकेज गाइड',
      })
    ).toBeTruthy();
  });

  it('renders loading, empty, and error states cleanly and recovers on retry', () => {
    const loading = renderGuide({ initialViewState: 'loading' });
    expect(loading.getByText('Loading worker correction guide')).toBeTruthy();
    cleanup();

    const empty = renderGuide({ initialViewState: 'empty' });
    expect(empty.getByText('No matching source records')).toBeTruthy();
    cleanup();

    const err = renderGuide({ initialViewState: 'error' });
    expect(err.getByText(/Unable to display local guide view/)).toBeTruthy();
    fireEvent.click(err.getByRole('button', { name: 'Retry' }));
    expect(err.getByRole('tablist')).toBeTruthy();
  });
});
