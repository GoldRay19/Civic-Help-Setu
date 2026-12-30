// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DistrictChildNutritionDashboard from './DistrictChildNutritionDashboard.jsx';
import { STORAGE_KEY } from './schema.js';

function createMemoryStorage(initial = null) {
  const map = new Map();
  if (initial) map.set(STORAGE_KEY, JSON.stringify(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

afterEach(() => {
  cleanup();
});

function renderDashboard(props = {}) {
  return render(
    <MemoryRouter>
      <DistrictChildNutritionDashboard {...props} />
    </MemoryRouter>,
  );
}

describe('DistrictChildNutritionDashboard interactive journeys (#5797)', () => {
  it('renders accessible overview, switches Hindi/English, supports keyboard tab navigation, and flags multiple authorities', () => {
    const store = createMemoryStorage();
    renderDashboard({ storageOverride: store });

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Multiple ICDS \/ Municipal Authorities Currently Shown/i)).toBeTruthy();
    expect(screen.getByText(/Some records need re-verification/i)).toBeTruthy();
    expect(store._map.size).toBe(0);

    // Language switch to Hindi
    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('जिला बाल पोषण केंद्र');
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    // Keyboard navigation across tabs
    const overviewTab = screen.getByRole('tab', { name: /Overview & Boundaries/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Centre Index/i }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: /Centre Index/i }), { key: 'End' });
    expect(
      screen.getByRole('tab', { name: /Admin Review Queue/i }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('isolates authority boundaries, handles search empty state, and displays incomplete/conflicting records honestly', () => {
    renderDashboard({ initialTab: 'directory', storageOverride: createMemoryStorage() });

    fireEvent.change(screen.getByLabelText('State / UT'), { target: { value: 'MH' } });
    fireEvent.change(screen.getByLabelText('District'), { target: { value: 'mh-pune' } });
    fireEvent.change(screen.getByLabelText('Municipality / Rural Block'), {
      target: { value: 'mh-pune-maval-block' },
    });

    expect(screen.getByText(/Isolated to 1 authority boundary/i)).toBeTruthy();
    expect(screen.getByText(/Vadgaon Cluster Anganwadi Centre/i)).toBeTruthy();
    expect(screen.queryByText(/PMC Ward Sector-B Urban Child Nutrition Unit/i)).toBeNull();
    expect(screen.getAllByText(/Unavailable in public source/i).length).toBeGreaterThan(0);

    // Empty search + clear recovery
    fireEvent.change(screen.getByLabelText(/Search centres/i), {
      target: { value: 'no-such-centre-999' },
    });
    expect(screen.getByText(/No matching centre disclosures found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear search & facets/i }));
    expect(screen.getByText(/Vadgaon Cluster Anganwadi Centre/i)).toBeTruthy();
  });

  it('completes 5-step follow-up workflow with privacy blocking and records local audit event', () => {
    const store = createMemoryStorage();
    renderDashboard({ initialTab: 'workflow', storageOverride: store });

    // Step 1 -> red flag alert
    fireEvent.click(screen.getByLabelText(/Urgent warning signs are present/i));
    expect(screen.getByText(/Seek immediate medical care now/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));

    // Step 2 -> select centre
    fireEvent.change(screen.getByLabelText(/Choose centre disclosure/i), {
      target: { value: 'ctr-mh-maval-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));

    // Step 3 -> privacy shield blocks/redacts sensitive text without echoing raw ID
    const notesInput = screen.getByLabelText(/Optional non-identifying centre/i);
    fireEvent.change(notesInput, { target: { value: 'Aadhaar 9999 8888 7777' } });
    expect(screen.getByText(/Privacy shield blocked sensitive content/i)).toBeTruthy();
    expect(notesInput.value).not.toContain('9999 8888 7777');
    fireEvent.change(notesInput, {
      target: { value: 'Notice board verified on Tuesday morning.' },
    });
    fireEvent.click(screen.getByLabelText(/Confirmed my exact district/i));
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));

    // Step 4 -> acknowledge non-government boundary to enable final generation
    const genBtn = screen.getByRole('button', { name: /Generate Citizen Brief/i });
    expect(genBtn.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/local preparation guide only/i));
    expect(genBtn.disabled).toBe(false);
    fireEvent.click(genBtn);

    // Step 5 -> printable brief ready
    expect(screen.getByText(/Printable Citizen Referral Follow-Up Brief/i)).toBeTruthy();
    expect(screen.getByText(/Notice board verified on Tuesday morning/i)).toBeTruthy();

    // Event recorded in history tab
    fireEvent.click(screen.getByRole('tab', { name: /Event History/i }));
    expect(screen.getByText(/draft_prepared/i)).toBeTruthy();
  });

  it('recovers an interrupted draft when consent-saved storage exists and clears cleanly', () => {
    const store = createMemoryStorage({
      schemaVersion: '1.0.0',
      storageConsent: true,
      savedAt: '2026-12-29T10:00:00Z',
      workflowDraft: {
        step: 3,
        stateCode: 'MH',
        districtId: 'mh-pune',
        localBodyId: 'mh-pune-maval-block',
        purpose: 'missed_session_followup',
        centreId: 'ctr-mh-maval-01',
        centreUnlisted: false,
        checkedChecklistIds: ['chk-authority'],
        notes: 'Recovered note from yesterday.',
        boundaryAcknowledged: false,
      },
      localAuditEvents: [],
    });

    renderDashboard({ storageOverride: store });
    expect(screen.getByText(/Resume your interrupted follow-up draft\?/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Resume draft/i }));
    expect(screen.getByDisplayValue('Recovered note from yesterday.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear Local Data/i }));
    expect(store._map.size).toBe(0);
  });

  it('supports notice version comparison and role-aware admin review with duplicate detection', () => {
    renderDashboard({ initialTab: 'provenance', storageOverride: createMemoryStorage() });
    expect(screen.getByText(/Notice & Document Version Comparison/i)).toBeTruthy();
    expect(screen.getAllByText(/Superseded notice:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Withdrawn notice:/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /Admin Review Queue/i }));
    expect(screen.getAllByText(/Likely duplicate detected/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Active preview role/i), {
      target: { value: 'admin' },
    });
    const noteInputs = screen.getAllByLabelText(/Reviewer rationale/i);
    fireEvent.change(noteInputs[0], { target: { value: 'Confirmed duplicate of v2.0 record' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Flag Duplicate' })[0]);
    expect(screen.getByText(/Confirmed duplicate of v2.0 record/i)).toBeTruthy();
  });

  it('displays offline, loading, and retryable error states safely', async () => {
    const { rerender } = renderDashboard({
      simulateOffline: true,
      simulateLoadError: true,
      storageOverride: createMemoryStorage(),
    });
    expect(screen.getByText(/Offline \/ Poor-Network Notice/i)).toBeTruthy();
    expect(screen.getByText(/Unable to refresh nutrition disclosure snapshot/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Indexed Disclosures in Scope/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <DistrictChildNutritionDashboard
          initialLoadState="loading"
          storageOverride={createMemoryStorage()}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Unable to refresh|Indexed Disclosures|Loading district/i)).toBeTruthy();
  });
});
