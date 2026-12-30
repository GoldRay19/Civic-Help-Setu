// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UrbanFireEvacuationDirectory8091 from './UrbanFireEvacuationDirectory8091.jsx';
import { STORAGE_KEY } from './schema.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function mount(props = {}) {
  return render(
    <MemoryRouter>
      <UrbanFireEvacuationDirectory8091 referenceDate="2026-12-30" {...props} />
    </MemoryRouter>
  );
}

describe('UrbanFireEvacuationDirectory8091 UI & workflows', () => {
  it('renders emergency header, national call links, live-feed disclaimer, and empty advisories state', () => {
    mount();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Call 112/i }).getAttribute('href')).toBe('tel:112');
    expect(screen.getByRole('link', { name: /Call 101/i }).getAttribute('href')).toBe('tel:101');
    expect(screen.getByRole('link', { name: /Call 108/i }).getAttribute('href')).toBe('tel:108');
    expect(screen.getByText(/No live verified incident advisories loaded/i)).toBeTruthy();
    expect(screen.getByText(/NOT an emergency dispatch service/i)).toBeTruthy();
  });

  it('switches multilingual summaries cleanly (en, hi, bn, ta)', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/सरल भाषा में निकासी सारांश/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(screen.getByText(/সহজ ভাষায় সরিয়ে নেওয়ার সারাংশ/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'தமிழ்' }));
    expect(screen.getByText(/எளிய வெளியேற்ற சுருக்கம்/)).toBeTruthy();
  });

  it('supports keyboard navigation across the WAI-ARIA tablist', () => {
    mount();
    const tab1 = screen.getByRole('tab', { name: /Emergency & Advisories/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    const tab2 = screen.getByRole('tab', { name: /Authority Directory/i });
    expect(document.activeElement).toBe(tab2);
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab2, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /Sources & Uncertainty/i });
    expect(document.activeElement).toBe(lastTab);

    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(document.activeElement).toBe(tab1);
  });

  it('displays stale alert warnings, duplicate notice collapsing, and blocked unsafe candidates', () => {
    mount({
      initialAdvisories: [
        {
          id: 'dup-old',
          noticeId: 'CAP-1',
          title: 'Dock area smoke notice',
          summary: 'Initial stale notice.',
          jurisdiction: 'Kolkata',
          stateCode: 'WB',
          districtId: 'wb-kolkata',
          issuingAuthority: 'WBFES',
          sourceUrl: 'https://wbfes.gov.in/',
          issuedAt: '2026-12-25T08:00:00Z',
          updatedAt: '2026-12-25T08:00:00Z',
          lastVerifiedDate: '2026-12-25',
          isVerifiedOfficial: true,
          isIllustrativeSample: true,
        },
        {
          id: 'dup-new',
          noticeId: 'CAP-1',
          title: 'Dock area smoke notice',
          summary: 'Updated stale notice. Avoid smoke area.',
          jurisdiction: 'Kolkata',
          stateCode: 'WB',
          districtId: 'wb-kolkata',
          issuingAuthority: 'WBFES',
          sourceUrl: 'https://wbfes.gov.in/',
          issuedAt: '2026-12-25T08:00:00Z',
          updatedAt: '2026-12-26T08:00:00Z',
          lastVerifiedDate: '2026-12-26',
          isVerifiedOfficial: true,
          isIllustrativeSample: true,
        },
        {
          id: 'blocked-rumor',
          title: 'Unverified forward',
          summary: 'VHF 155.1 MHz deployment rumor',
          jurisdiction: 'Kolkata',
          sourceUrl: 'https://example.com/',
          issuedAt: '2026-12-30T08:00:00Z',
          isVerifiedOfficial: false,
        },
      ],
    });

    expect(screen.getByText(/Stale or expired information detected/i)).toBeTruthy();
    expect(screen.getByText(/1 duplicate notice collapsed/i)).toBeTruthy();
    expect(screen.getByText(/1 unverified or unsafe candidate blocked/i)).toBeTruthy();
    expect(screen.getByText(/Illustrative test sample/i)).toBeTruthy();
  });

  it('shows missing district contact warning and unavailable source fallback in Authority Directory', () => {
    mount({ initialTab: 'directory' });

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'DL' },
    });
    fireEvent.change(screen.getByLabelText(/^District$/i), {
      target: { value: 'dl-central' },
    });
    expect(screen.getByText(/District-level direct contact is not verified here/i)).toBeTruthy();
    expect(screen.getByText('https://dfs.delhi.gov.in/')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'RJ' },
    });
    expect(screen.getByText(/Official source URL unavailable/i)).toBeTruthy();
    expect(screen.getByText('https://www.india.gov.in/')).toBeTruthy();
  });

  it('separates general preparedness and public hospital directories clearly', () => {
    mount({ initialTab: 'preparedness' });
    expect(screen.getByText(/General Preparedness — NOT Active Emergency Instructions/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Hospitals & Relief/i }));
    expect(screen.getByText(/No live hospital bed counts or relief camp lists are invented here/i)).toBeTruthy();
    expect(screen.getByText('https://abdm.gov.in/')).toBeTruthy();
  });

  it('supports opt-in offline card saving, clearing, and printing', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    mount({ initialTab: 'offline_card', initialStateCode: 'DL', initialDistrictId: 'dl-central' });

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: /Save selected jurisdiction card/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Print offline contact card/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Remove saved card & reset/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('renders loading, error (with retry), unavailable, and error-boundary states', () => {
    const { unmount } = mount({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading fire evacuation guide/i)).toBeTruthy();
    unmount();

    const errMount = mount({ initialViewState: 'error' });
    expect(screen.getByText(/Could not load fire evacuation directory/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reload directory/i }));
    expect(screen.getByRole('tab', { name: /Emergency & Advisories/i })).toBeTruthy();
    errMount.unmount();

    const unavailMount = mount({ initialViewState: 'unavailable' });
    expect(screen.getByText(/Official source URL unavailable/i)).toBeTruthy();
    unavailMount.unmount();

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mount({ forceError: true });
    expect(screen.getByText(/Simulated fire directory error state/i)).toBeTruthy();
    consoleSpy.mockRestore();
  });

  it('displays offline mode banner when browser goes offline', () => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: false,
    });
    mount();
    expect(screen.getByText(/Offline mode/i)).toBeTruthy();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('runs the session-only advisory safety checker and blocks unsafe submissions', () => {
    mount();
    fireEvent.click(screen.getByText(/Session-only advisory safety checker/i));
    fireEvent.change(screen.getByLabelText(/Notice title/i), {
      target: { value: 'Draft rumor' },
    });
    fireEvent.change(screen.getByLabelText(/Official source HTTPS URL/i), {
      target: { value: 'http://fake.example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Notice summary text/i), {
      target: { value: 'Pour water on electrical fire and re-enter the building.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Check safety rules/i }));
    expect(screen.getByText(/Blocked — does not meet public advisory safety rules/i)).toBeTruthy();
    expect(screen.getByText(/Firefighting tactic or suppression advice/i)).toBeTruthy();
    expect(screen.getByText(/Encourages entering or re-entering/i)).toBeTruthy();
  });
});
