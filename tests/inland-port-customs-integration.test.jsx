// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import {
  CUSTOMS_NOTICES,
  INLAND_PORT_FACILITIES,
  OFFICIAL_PORTAL_SOURCES,
} from '../data/inlandPortCustomsData.js';
import InlandPortCustomsDirectoryPage from '../pages/InlandPortCustomsDirectoryPage.jsx';

const mount = (props = {}) => render(
  <LanguageProvider>
    <MemoryRouter>
      <InlandPortCustomsDirectoryPage {...props} />
    </MemoryRouter>
  </LanguageProvider>
);

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('Inland Port Customs Directory — integration flows (#6227)', () => {
  it('completes main discovery -> staged notice date check -> amended/superseded audit -> checklist -> enquiry journey', async () => {
    mount({ initialAsOf: '2026-11-15' });

    // Discovery + overlap
    await screen.findByText(/ICD Tughlakabad/i);
    fireEvent.change(screen.getByLabelText(/^Jurisdiction$/i), { target: { value: 'delhi-ncr' } });
    expect(screen.getByText(/Overlapping jurisdiction notice/i)).toBeTruthy();

    // Verify staged notice transitions when evaluating across phase boundary
    expect(screen.getByText(/1 stage\(s\) active; next stage effective 2027-02-01/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Evaluate dates as of/i), { target: { value: '2027-02-15' } });
    await waitFor(() => {
      expect(screen.getByText(/All published rollout stages have reached their effective date/i)).toBeTruthy();
    });

    // Switch back to all jurisdictions to inspect amended & superseded records
    fireEvent.change(screen.getByLabelText(/^Jurisdiction$/i), { target: { value: 'all' } });
    expect(screen.getByText(/Central Turant Suvidha Kendra & Faceless Assessment Reference/i)).toBeTruthy();
    expect(screen.getByText(/Superseded — check replacement record: cbic-turant-customs-framework/i)).toBeTruthy();

    // Checklist + enquiry template
    fireEvent.click(screen.getByLabelText(/Look up general product compliance notes/i));
    fireEvent.change(screen.getByLabelText(/Jurisdiction \*/i), { target: { value: 'delhi-ncr' } });
    fireEvent.change(screen.getByLabelText(/Short factual subject \*/i), { target: { value: 'Check NCR TSK timing' } });
    fireEvent.change(screen.getByLabelText(/General procedural question \*/i), {
      target: { value: 'Which official zonal portal lists active TSK hours for Delhi-NCR ICDs?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare enquiry draft/i }));

    const draft = screen.getByLabelText(/Editable unsent enquiry draft/i);
    expect(draft.value).toContain('[x] Look up general product compliance notes');
    expect(draft.value).toContain('Overlapping jurisdiction note');
  });

  it('recovers cleanly from failed source retrieval using Retry', async () => {
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new Error('Upstream timeout'))
      .mockResolvedValueOnce({
        facilities: [INLAND_PORT_FACILITIES[0]],
        notices: [CUSTOMS_NOTICES[1]],
        sources: [OFFICIAL_PORTAL_SOURCES[0]],
      });

    mount({ sourceFetcher: fetcher });
    expect(await screen.findByText(/Unable to load directory data/i)).toBeTruthy();
    expect(screen.getByText(/Upstream timeout/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    await waitFor(() => {
      expect(screen.getByText(/ICEGATE Central E-Filing & Directory Service/i)).toBeTruthy();
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('shows unavailable-source state with official portal recovery links', async () => {
    const fetcher = vi.fn().mockResolvedValue({ sourceUnavailable: true });
    mount({ sourceFetcher: fetcher });

    expect(await screen.findByText(/Official notice source feed is temporarily unavailable/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open CBIC Portal/i }).getAttribute('href')).toBe('https://www.cbic.gov.in/');
    expect(screen.getByRole('link', { name: /Open ICEGATE Portal/i }).getAttribute('href')).toBe('https://www.icegate.gov.in/');
  });
});
