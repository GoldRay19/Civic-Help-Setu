// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DisabilityCertificationCampDirectory from './DisabilityCertificationCampDirectory';
import { CATALOG_METADATA, OFFICIAL_SOURCES, SAMPLE_CAMP_RECORDS } from './data';

afterEach(() => {
  cleanup();
});

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <DisabilityCertificationCampDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('DisabilityCertificationCampDirectory integration journeys', () => {
  it('renders loading then ready state with required banners, stale/unavailable warnings, and no file upload input', async () => {
    const { container } = renderDirectory();

    expect(await screen.findByText(/Showing 7 of 7 illustrative records/i)).toBeTruthy();
    expect(screen.getByText(/Camp registration is NOT final disability certification/i)).toBeTruthy();
    expect(screen.getByText(/Illustrative sample schedule records/i)).toBeTruthy();
    expect(screen.getByText(/Stale records detected: 1/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable source records detected: 1/i)).toBeTruthy();
    expect(screen.getByText(/Venue changed — do not visit the old location/i)).toBeTruthy();
    expect(screen.getAllByText(/Limited Slots/i).length).toBeGreaterThanOrEqual(2);
    // Strict non-collection check: zero file upload inputs
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });

  it('handles failed source retrieval cleanly and recovers on retry', async () => {
    let shouldFail = true;
    const loader = async () => {
      if (shouldFail) {
        throw new Error('Network unreachable');
      }
      return {
        metadata: CATALOG_METADATA,
        sources: OFFICIAL_SOURCES,
        camps: SAMPLE_CAMP_RECORDS,
      };
    };

    renderDirectory({ loader });
    expect(await screen.findByText(/Could not retrieve camp source data/i)).toBeTruthy();
    expect(screen.getByText(/Network unreachable/i)).toBeTruthy();

    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(await screen.findByText(/Showing 7 of 7 illustrative records/i)).toBeTruthy();
  });

  it('supports filtering to empty state, district jurisdiction checks, and clearing filters', async () => {
    renderDirectory();
    await screen.findByText(/Showing 7 of 7 illustrative records/i);

    fireEvent.change(screen.getByLabelText(/Your home district/i), {
      target: { value: 'Kanpur Nagar' },
    });
    expect(screen.getAllByText(/District-restricted \(Lucknow\)/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/Search \(district, venue, authority\)/i), {
      target: { value: 'NonExistentVenueXYZ' },
    });
    expect(screen.getByText(/No camps match your current filters/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Clear all filters/i })[0]);
    expect(screen.getByText(/Showing 7 of 7 illustrative records/i)).toBeTruthy();
  });

  it('completes the journey from camp card to accommodation query builder with privacy scrubbing', async () => {
    renderDirectory();
    await screen.findByText(/Showing 7 of 7 illustrative records/i);

    // Click "Prepare accommodation query" on the first card
    const queryButtons = screen.getAllByRole('button', { name: /Prepare accommodation query/i });
    fireEvent.click(queryButtons[0]);

    expect(screen.getByRole('tab', { name: /Accommodation Query/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByLabelText(/Caregiver accompanying me/i));
    fireEvent.change(screen.getByLabelText(/Optional non-medical logistics note/i), {
      target: { value: 'My diagnosis is autism and phone is 9876543210' },
    });

    expect(await screen.findByText(/Privacy warning — sensitive details scrubbed/i)).toBeTruthy();
    const preview = screen.getByLabelText(/Prepared query template preview/i);
    expect(preview.value).toContain('Caregiver accompaniment');
    expect(preview.value).not.toContain('autism');
    expect(preview.value).not.toContain('9876543210');
  });

  it('supports keyboard tab navigation, Hindi/plain-language switching, document checklist, and official channels', async () => {
    renderDirectory();
    await screen.findByText(/Showing 7 of 7 illustrative records/i);

    const directoryTab = screen.getByRole('tab', { name: /Camp Directory/i });
    directoryTab.focus();
    fireEvent.keyDown(directoryTab, { key: 'ArrowRight' });

    const checklistTab = screen.getByRole('tab', { name: /Document Checklist/i });
    await waitFor(() => expect(checklistTab.getAttribute('aria-selected')).toBe('true'));

    const firstCheck = screen.getAllByRole('checkbox').find((cb) =>
      cb.closest('.dccd-checklist-item'),
    );
    fireEvent.click(firstCheck);
    expect(screen.getByText(/1 of \d+ checked/i)).toBeTruthy();

    fireEvent.keyDown(checklistTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Official Channels/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Profile Corrections & Updates/i)).toBeTruthy();

    // Switch language to Hindi and enable plain-language mode
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    fireEvent.click(screen.getByLabelText(/सरल भाषा मोड/i));
    expect(screen.getByText(/शिविर पंजीकरण अंतिम दिव्यांगता प्रमाणन नहीं है/i)).toBeTruthy();
  });

  it('displays changed-venue notice history with superseded entries intact', async () => {
    renderDirectory();
    await screen.findByText(/Showing 7 of 7 illustrative records/i);

    expect(screen.getByText(/Old Primary School Campus, First Floor/i)).toBeTruthy();
    expect(screen.getByText(/v2 · VENUE-CHANGE · active/i)).toBeTruthy();
    expect(screen.getByText(/v1 · INITIAL · superseded/i)).toBeTruthy();
  });
});
