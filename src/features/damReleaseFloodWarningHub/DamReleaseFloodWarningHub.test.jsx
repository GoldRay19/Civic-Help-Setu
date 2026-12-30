// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import DamReleaseFloodWarningHub from './DamReleaseFloodWarningHub.jsx';
import { STORAGE_KEY } from './schema.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function renderHub(props = {}) {
  const storage = props.storage ?? createMemoryStorage();
  return {
    storage,
    ...render(
      <MemoryRouter>
        <DamReleaseFloodWarningHub storage={storage} {...props} />
      </MemoryRouter>,
    ),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DamReleaseFloodWarningHub user journeys (#8096)', () => {
  it('defaults to strict zero-fabrication official view with disclaimer and empty live feed state', () => {
    renderHub();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Dam Release & Downstream Flood Warning Hub',
    );
    expect(screen.getByText('Not a forecasting or warning authority')).toBeTruthy();
    expect(screen.getByText('No live dam-release feed connected')).toBeTruthy();
    expect(screen.getByText('112')).toBeTruthy();
    expect(screen.getByText('1077')).toBeTruthy();
    expect(screen.queryByText('Illustrative Scenario Mode — Not Live Official Warnings')).toBeNull();
  });

  it('loads illustrative scenarios explicitly and surfaces conflict, overlap, stale, expired, withdrawn, unavailable, and redacted records', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.click(screen.getByRole('button', { name: 'Load illustrative scenarios (demo only)' }));

    expect(screen.getByText('Illustrative Scenario Mode — Not Live Official Warnings')).toBeTruthy();
    expect(screen.getByText('Contradictory notices detected — verify directly')).toBeTruthy();
    expect(screen.getByText('Overlapping or inter-state jurisdiction detected')).toBeTruthy();
    expect(screen.queryByText('Internal Draft — MUST NOT APPEAR')).toBeNull();
    expect(screen.getByText(/1 unapproved\/invalid hidden/i)).toBeTruthy();

    // Filter to Belagavi (downstream KA district affected by MH upstream release)
    await user.selectOptions(screen.getByLabelText('State / UT'), 'KA');
    await user.selectOptions(screen.getByLabelText('District'), 'Belagavi');
    expect(screen.getByText('Contradictory notices detected — verify directly')).toBeTruthy();
    expect(screen.getAllByText(/Krishna Basin Reference Reservoir/i).length).toBeGreaterThanOrEqual(2);

    // Check stale filter
    await user.selectOptions(screen.getByLabelText('State / UT'), 'ALL');
    await user.click(screen.getByLabelText('Stale notices only'));
    expect(screen.getByRole('heading', { name: 'Ganga Barrage Reference Point (Illustrative)' })).toBeTruthy();
    expect(screen.queryByText('Mahanadi Reference Weir (Illustrative)')).toBeNull();
  });

  it('supports switching to Hindi, Bengali, and Tamil, plain-language mode, and low-bandwidth mode', async () => {
    const user = userEvent.setup();
    const { container } = renderHub();

    await user.selectOptions(screen.getByLabelText('Language'), 'hi');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'बांध से पानी छोड़े जाने और बाढ़ चेतावनी सूचना केंद्र',
    );

    await user.selectOptions(screen.getByLabelText('भाषा'), 'bn');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'বাঁধের জল ছাড়া ও ভাটি এলাকার বন্যা সতর্কতা তথ্যকেন্দ্র',
    );

    await user.selectOptions(screen.getByLabelText('ভাষা'), 'ta');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'அணை நீர் திறப்பு மற்றும் வெள்ள எச்சரிக்கை பொது தகவல் மையம்',
    );

    await user.click(screen.getByLabelText('குறைந்த தரவு உரை முறை'));
    expect(container.querySelector('.drfw-page--low-bandwidth')).not.toBeNull();

    await user.click(screen.getByLabelText('எளிய மொழி முறை'));
    expect(
      screen.getByText(
        'இந்த இணையதளம் வெள்ளத்தைக் கணிக்கவோ வெளியேற்ற ஆணை இடவோ மாட்டாது. மாவட்ட கட்டுப்பாட்டு அறை மற்றும் அரசு எச்சரிக்கைகளைப் பின்பற்றவும்.',
      ),
    ).toBeTruthy();
  });

  it('renders loading and error states with retry recovery', async () => {
    const user = userEvent.setup();
    const loadNoticesFn = vi.fn().mockResolvedValue([]);

    renderHub({ initialError: 'Upstream gateway timeout', loadNoticesFn });
    expect(screen.getByRole('alert').textContent).toContain('Unable to load notice feed');
    expect(screen.getByText('Upstream gateway timeout')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(loadNoticesFn).toHaveBeenCalledTimes(1);
      expect(screen.getByText('No live dam-release feed connected')).toBeTruthy();
    });
  });

  it('shows district-level honesty note and unavailable MP source under Control Rooms & Sources', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.selectOptions(screen.getByLabelText('State / UT'), 'MP');
    await user.click(screen.getByRole('tab', { name: 'Control Rooms & Sources' }));

    expect(screen.getByText('District-level control rooms are not centrally fabricated here')).toBeTruthy();
    expect(screen.getByText(/HTTPS URL unconfirmed in repository/i)).toBeTruthy();
    expect(screen.getByText('NDMA SACHET — Common Alerting Protocol Portal')).toBeTruthy();
  });

  it('supports keyboard arrow navigation across tabs, offline snapshot save/clear, and redacted report drafts', async () => {
    const user = userEvent.setup();
    const { storage } = renderHub();

    const noticesTab = screen.getByRole('tab', { name: 'Notices & Alerts' });
    noticesTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: 'Control Rooms & Sources' }).getAttribute('aria-selected'),
    ).toBe('true');
    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: 'Report Outdated Info' }).getAttribute('aria-selected'),
    ).toBe('true');

    // Validation error for short summary
    await user.click(screen.getByRole('button', { name: 'Generate redacted draft' }));
    expect(screen.getByText('Provide at least 10 characters describing what changed.')).toBeTruthy();

    // Redacted draft strips PII & infrastructure details and blocks non-allowlisted URL
    await user.type(screen.getByLabelText('Official HTTPS URL (optional)'), 'https://bad.example.com');
    await user.type(
      screen.getByLabelText('What changed? (auto-redacted locally)'),
      'Portal outdated; contact 9876543210 SCADA password=xyz',
    );
    await user.click(screen.getByRole('button', { name: 'Generate redacted draft' }));
    expect(screen.getByText(/Local Redacted Draft \(isPublicView: false\)/)).toBeTruthy();
    expect(screen.getByText(/Proposed URL was rejected/)).toBeTruthy();
    expect(screen.getByText(/redactedSummary/)).toBeTruthy();
    const draftPre = document.querySelector('.drfw-pre');
    expect(draftPre).not.toBeNull();
    expect(draftPre.textContent).not.toContain('9876543210');
    expect(draftPre.textContent).not.toContain('password=xyz');
    expect(draftPre.textContent).toContain('[REDACTED_PHONE]');

    // Save & clear offline snapshot
    await user.click(screen.getByRole('tab', { name: 'Offline & Export' }));
    await user.click(screen.getByRole('button', { name: 'Save offline snapshot to this device' }));
    expect(storage.getItem(STORAGE_KEY)).toBeTruthy();
    expect(screen.getByText(/Saved offline on this device:/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Clear offline cache' }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText('No offline snapshot saved yet.')).toBeTruthy();
  });
});
