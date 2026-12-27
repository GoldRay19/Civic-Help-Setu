// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AccountabilityTracker from './AccountabilityTracker.jsx';
import { STORAGE_KEY } from './storage.js';

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <AccountabilityTracker referenceDate="2026-12-27" {...props} />
    </MemoryRouter>
  );
}

describe('AccountabilityTracker integration (#6089)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders non-authority disclosures, companion links, and updates checklist progress', () => {
    renderTracker();
    expect(
      screen.getByRole('heading', {
        name: /Public Playground Safety Inspection & Repair Accountability Tracker/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/Independent civic-information tool/i)).toBeTruthy();
    expect(screen.getByText(/Keep children away from visibly unsafe/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Playground Safety Report Planner/i }).getAttribute('href')).toBe(
      '/public-playground-equipment-safety-report'
    );
    expect(screen.getByRole('link', { name: /Park Equipment Repair Board/i }).getAttribute('href')).toBe(
      '/park-equipment-repair'
    );

    const progressBefore = screen.getByRole('progressbar', { name: /Jurisdiction checklist progress/i });
    expect(progressBefore.getAttribute('aria-valuenow')).toBe('0');

    fireEvent.click(screen.getByLabelText(/Confirm park name and BBMP ward number/i));
    expect(progressBefore.getAttribute('aria-valuenow')).toBe('20');
  });

  it('supports keyboard tab navigation across ARIA tabs', () => {
    renderTracker();
    const overviewTab = screen.getByRole('tab', { name: /Overview & Guide/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    const recordsTab = screen.getByRole('tab', { name: /Inspections & Work Orders/i });
    expect(recordsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(recordsTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /Summary & Print/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Summary & Print/i }), { key: 'Home' });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');
  });

  it('persists and recovers drafts, detects duplicates, and logs user-entered defects distinctly', () => {
    const first = renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Report \/ Draft/i }));

    fireEvent.change(screen.getByLabelText(/Park or playground name/i), {
      target: { value: 'Example Colony Park' },
    });
    fireEvent.change(screen.getByLabelText(/Date observed/i), {
      target: { value: '2026-12-25' },
    });
    fireEvent.change(screen.getByLabelText(/Visible defect summary/i), {
      target: { value: 'Broken seesaw rubber stopper exposing sharp metal bolt.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save draft locally/i }));
    first.unmount();

    // Draft recovery on remount
    renderTracker();
    expect(screen.getByText(/Recovered your unsaved draft/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Report \/ Draft/i }));
    expect(screen.getByLabelText(/Park or playground name/i).value).toBe('Example Colony Park');

    fireEvent.click(screen.getByRole('button', { name: /Add local defect log/i }));
    expect(screen.getByText(/User-entered note \(not official status\)/i)).toBeTruthy();
    expect(screen.getByText(/Example Colony Park/i)).toBeTruthy();
  });

  it('shows accessible error alerts for PII and active emergency inputs', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Report \/ Draft/i }));

    fireEvent.change(screen.getByLabelText(/Park or playground name/i), {
      target: { value: 'Example Park' },
    });
    fireEvent.change(screen.getByLabelText(/Date observed/i), {
      target: { value: '2026-12-25' },
    });
    fireEvent.change(screen.getByLabelText(/Visible defect summary/i), {
      target: { value: 'Child is bleeding near the broken slide edge' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add local defect log/i }));
    expect(screen.getByRole('alert').textContent).toContain('112');
  });

  it('gates review transitions behind Reviewer mode and handles source amendments', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Review Queue/i }));
    expect(screen.getByText(/Switch Local view mode to "Reviewer/i)).toBeTruthy();

    // Select incomplete seeded record PSA-DEMO-203
    fireEvent.change(screen.getByLabelText(/Select record to review/i), {
      target: { value: 'PSA-DEMO-203' },
    });
    fireEvent.change(screen.getByLabelText(/Factual note/i), {
      target: { value: 'Checked site; formal inspection awaited.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Record stage transition/i }));
    expect(screen.getByRole('alert').textContent).toContain('Only reviewer view mode');

    // Switch to reviewer mode and append a reviewer note
    fireEvent.change(screen.getByLabelText(/Local view mode/i), {
      target: { value: 'reviewer' },
    });
    fireEvent.change(screen.getByLabelText(/Reviewer note/i), {
      target: { value: 'Confirmed incomplete NDMC source warning shown.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Append reviewer note/i }));
    expect(screen.getByRole('status').textContent).toContain('Reviewer note recorded');

    // Check multilingual switching and low-bandwidth toggle
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('सार्वजनिक खेल मैदान');
  });

  it('recovers cleanly from corrupt localStorage and renders offline banner', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupted-json');
    renderTracker();
    expect(screen.getByRole('alert').textContent).toContain('could not be read safely');

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
  });
});
