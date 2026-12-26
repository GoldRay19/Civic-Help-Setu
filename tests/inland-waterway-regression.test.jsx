// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../src/context/LanguageContext';
import InlandWaterwayWorkspace from '../src/pages/InlandWaterwayWorkspace';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
  AuthProvider: ({ children }) => children,
}));

let host;
let root;

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

function flush() {
  return act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('inland-waterway integration & regression', () => {
  it('handles failed source retrieval with fallback snapshot, recovery retry, and superseded notice visibility', async () => {
    let calls = 0;
    const mockFetcher = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        return { ok: false, status: 503, json: async () => ({ ok: false }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          terminals: [
            {
              id: 'trm-live-check',
              name: 'Live API Multi-Agency Terminal',
              code: 'NW1-LIVE',
              waterway: 'NW-1 (Ganga-Bhagirathi-Hooghly)',
              waterwayCode: 'NW-1',
              jurisdiction: 'West Bengal',
              district: 'Hooghly',
              primaryAuthority: 'Inland Waterways Authority of India (IWAI)',
              operatingAuthorities: [
                { name: 'Inland Waterways Authority of India (IWAI)', level: 'central', role: 'Cargo', officialUrl: 'https://iwai.nic.in/' },
                { name: 'Transport Department, Government of West Bengal', level: 'state', role: 'Passenger', officialUrl: 'https://transport.wb.gov.in/' },
              ],
              isMultiAgency: true,
              serviceModes: ['cargo', 'passenger'],
              passengerServices: { available: true, label: 'Live ferry ghat', scheduleSummary: 'Check portal', accessibilityNote: 'Unverified' },
              cargoFacilities: { officiallyListed: true, cargoCategories: ['break_bulk'], handlingServices: ['Transfer'] },
              publishedSchedule: { summary: 'Active', standardHours: 'Verify', seasonalSchedules: [] },
              contact: { officeName: 'Desk', officialPortalUrl: 'https://iwai.nic.in/', addressNote: 'Hooghly', missingContactNotice: 'No phone' },
              tariffSchedule: { status: 'published_official', title: 'Tariff', officialUrl: 'https://iwai.nic.in/', effectiveDate: '2026-04-01' },
              sourceId: 'src-iwai-portal',
              publicationDate: '2026-04-01',
              effectiveDate: '2026-04-01',
              lastVerifiedDate: '2026-12-20',
              reviewIntervalDays: 60,
              hasConflict: false,
              missingFields: [],
            },
          ],
          notices: [
            {
              id: 'ntc-old',
              terminalId: 'trm-live-check',
              waterwayCode: 'NW-1',
              jurisdiction: 'West Bengal',
              district: 'Hooghly',
              type: 'dredging_advisory',
              status: 'superseded',
              title: 'Earlier Dredging Circular (Superseded)',
              summary: 'Replaced by new advisory.',
              publicationDate: '2026-11-01',
              effectiveFrom: '2026-11-01',
              effectiveTo: '2026-11-30',
              lastVerifiedDate: '2026-11-20',
              officialSourceUrl: 'https://iwai.nic.in/',
              supersededByNoticeId: 'ntc-new',
              updatesTimeline: [{ date: '2026-11-20', action: 'superseded', summary: 'Replaced by ntc-new.' }],
            },
            {
              id: 'ntc-new',
              terminalId: 'trm-live-check',
              waterwayCode: 'NW-1',
              jurisdiction: 'West Bengal',
              district: 'Hooghly',
              type: 'dredging_advisory',
              status: 'amended',
              title: 'Updated Dredging Advisory (Amended)',
              summary: 'Active amended advisory.',
              publicationDate: '2026-11-20',
              effectiveFrom: '2026-12-01',
              effectiveTo: '2027-01-31',
              lastVerifiedDate: '2026-12-22',
              officialSourceUrl: 'https://iwai.nic.in/',
              supersedesNoticeId: 'ntc-old',
              updatesTimeline: [{ date: '2026-12-22', action: 'amended', summary: 'Extended window.' }],
            },
          ],
          sources: [
            {
              id: 'src-iwai-portal',
              sourceName: 'IWAI Official Portal',
              authority: 'IWAI',
              authorityLevel: 'central',
              jurisdiction: 'National (India)',
              url: 'https://iwai.nic.in/',
              publicationDate: '2026-04-01',
              effectiveDate: '2026-04-01',
              lastVerifiedDate: '2026-12-20',
              reviewIntervalDays: 90,
              bindingNature: 'binding_requirement',
              reviewStatus: 'approved',
              hasConflict: false,
              missingFields: [],
            },
          ],
        }),
      };
    });

    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root.render(
        <MemoryRouter initialEntries={['/inland-waterways']}>
          <LanguageProvider>
            <InlandWaterwayWorkspace storage={createMockStorage()} fetcher={mockFetcher} />
          </LanguageProvider>
        </MemoryRouter>
      );
    });
    await flush();

    // Error / unavailable banner shown with bundled snapshot fallback
    expect(host.textContent).toContain('Could not retrieve live directory API');
    expect(host.textContent).toContain('Retry source retrieval');

    // Retry recovers live data
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry source retrieval')
    );
    act(() => retryBtn.click());
    await flush();
    expect(host.textContent).toContain('Live API Multi-Agency Terminal');

    // Navigate to notices tab and verify superseded <-> amended notice linkage
    act(() => host.querySelector('#iw-tab-notices').click());
    expect(host.textContent).toContain('Earlier Dredging Circular (Superseded)');
    expect(host.textContent).toContain('Updated Dredging Advisory (Amended)');
    expect(host.textContent).toContain('Supersedes: ntc-old');
    expect(host.textContent).toContain('Superseded by: ntc-new');

    // Navigate from terminal card to enquiry preparation flow
    act(() => host.querySelector('#iw-tab-terminals').click());
    const prepBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Prepare enquiry')
    );
    act(() => prepBtn.click());
    expect(host.querySelector('#iw-tab-enquiry').getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('#iw-enq-terminal').value).toBe('trm-live-check');
  });
});
