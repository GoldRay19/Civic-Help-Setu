// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencySanitationWasteDirectory from './EmergencySanitationWasteDirectory.jsx';
import { clearLocalReviewItems } from './storage.js';

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencySanitationWasteDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencySanitationWasteDirectory', () => {
  beforeEach(() => {
    clearLocalReviewItems();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, disclaimers, safety boundary, stale-data notice, and directory cards', () => {
    renderDirectory();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/does not confirm live facility availability/i)).toBeTruthy();
    expect(screen.getByText(/no DIY hazardous handling/i)).toBeTruthy();
    expect(screen.getByText(/Stale-data notice:/i)).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Ward 4 Cyclone Relief Emergency Sanitation Block/i }),
    ).toBeTruthy();
    expect(screen.getAllByText(/Hours changed/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Duplicate match:/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Stale linked source:/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Source conflict detected:/i)).toBeTruthy();
    expect(screen.getAllByText(/Source feed unavailable:/i).length).toBeGreaterThanOrEqual(1);
  });

  it('filters by duplicates, changed hours, low-bandwidth mode, and handles empty state reset', () => {
    renderDirectory();
    fireEvent.click(screen.getByLabelText(/Possible duplicates/i));
    expect(screen.getByText(/Showing/i).textContent).toContain('4');

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Changed service hours/i }));
    expect(screen.getByText(/Showing/i).textContent).toContain('3');

    const lbBtn = screen.getByRole('button', { name: /Low-bandwidth text view/i });
    fireEvent.click(lbBtn);
    expect(lbBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.change(screen.getByLabelText(/Search listings/i), {
      target: { value: 'zzzz-no-such-facility' },
    });
    const emptyTitle = screen.getByText(/No sanitation or waste listings match your filters/i);
    fireEvent.click(within(emptyTitle.parentElement).getByRole('button', { name: /Clear all filters/i }));
    expect(
      screen.getByRole('heading', { name: /Ward 4 Cyclone Relief Emergency Sanitation Block/i }),
    ).toBeTruthy();
  });

  it('supports loading, unavailable-source, and error retry states with official fallback links', () => {
    renderDirectory();
    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Refreshing sanitation directory notices/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview unavailable source/i }));
    const unavailAlert = screen.getByRole('alert');
    expect(unavailAlert.textContent).toContain('Official source temporarily unavailable');
    expect(within(unavailAlert).getByRole('link', { name: /SACHET/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview feed error/i }));
    const errorAlert = screen.getByRole('alert');
    expect(errorAlert.textContent).toContain('Upstream sanitation status feed unavailable');
    expect(within(errorAlert).getByRole('link', { name: /CPCB Directory/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry loading directory/i }));
    expect(
      screen.getByRole('heading', { name: /Ward 4 Cyclone Relief Emergency Sanitation Block/i }),
    ).toBeTruthy();
  });

  it('navigates tabs with keyboard arrows and separates routine vs immediate hazards', () => {
    renderDirectory();
    const dirTab = screen.getByRole('tab', { name: /Directory & Filters/i });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });

    const triageTab = screen.getByRole('tab', { name: /Routine vs Hazard/i });
    expect(triageTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.change(
      screen.getByLabelText(/Describe the sanitation or waste situation/i),
      { target: { value: 'Chemical spill near relief camp drain' } },
    );
    expect(screen.getByText(/Suggested category:/i).parentElement.textContent).toContain(
      'Immediate public-health hazard',
    );

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    const sourcesPanel = screen.getByRole('tabpanel', { name: /Official Sources/i });
    expect(within(sourcesPanel).getByText(/Archived Relief Sanitation Bulletin/i)).toBeTruthy();
    expect(within(sourcesPanel).getAllByText(/Stale \(/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports review queue duplicate clusters, changed-hours log, validation, PII redaction, unsafe wording guard, status transitions, and delete', () => {
    renderDirectory();
    fireEvent.click(screen.getByRole('tab', { name: /Review Queue/i }));

    expect(screen.getByText(/Detected duplicate locations \(2\)/i)).toBeTruthy();
    expect(screen.getByText(/Changed service hours log \(3\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add to local review queue/i }));
    expect(screen.getByText(/Describe the inaccuracy or change/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/What is inaccurate, duplicated, or changed/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Your role/i), {
      target: { value: 'Resident' },
    });
    fireEvent.change(screen.getByLabelText(/Newly announced service hours/i), {
      target: { value: '07:00–19:00 IST' },
    });
    fireEvent.change(screen.getByLabelText(/Optional notice \/ memo reference/i), {
      target: { value: 'ULB-2026-4410' },
    });
    expect(screen.getByText(/••••4410/)).toBeTruthy();

    // Unsafe DIY wording should be blocked
    fireEvent.change(screen.getByLabelText(/What is inaccurate, duplicated, or changed/i), {
      target: { value: 'Please pick up the syringes and put them in the general bin.' },
    });
    expect(screen.getByText(/Safety check:/i)).toBeTruthy();
    fireEvent.click(
      screen.getByLabelText(/I confirm this draft contains no personal names/i),
    );
    fireEvent.click(screen.getByRole('button', { name: /Add to local review queue/i }));
    expect(screen.getByText(/Remove unsafe DIY handling instructions/i)).toBeTruthy();

    // Replace with safe report containing a phone number to confirm live redaction
    fireEvent.change(screen.getByLabelText(/What is inaccurate, duplicated, or changed/i), {
      target: { value: 'Board shows old phone 9876543210 and updated closing time of 19:00 IST.' },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add to local review queue/i }));
    expect(
      screen.getByRole('heading', { name: /Latest review draft saved \(NOT SUBMITTED\)/i }),
    ).toBeTruthy();
    expect(screen.getByText(/1 saved locally/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete item/i }));
    expect(screen.getByText(/0 saved locally/i)).toBeTruthy();
  });
});
