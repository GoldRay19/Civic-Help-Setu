// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublicLibraryServiceNavigator from './PublicLibraryServiceNavigator.jsx';
import {
  STORAGE_KEY,
  classifyFreshness,
  createComplaintAcknowledgement,
  loadNavigatorState,
  sanitizeAcknowledgementRef,
  validateAccessibilityEntry,
  validateLocalRuleConfig,
} from './navigatorModel.js';

function createMemoryStorage(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

afterEach(() => {
  cleanup();
});

function renderNavigator(props = {}) {
  const customStorage = props.customStorage ?? createMemoryStorage();
  return {
    customStorage,
    ...render(
      <MemoryRouter>
        <PublicLibraryServiceNavigator customStorage={customStorage} {...props} />
      </MemoryRouter>
    ),
  };
}

describe('navigatorModel', () => {
  it('validates local authority rule config and blocks non-HTTPS links and bad dates', () => {
    expect(validateLocalRuleConfig({ authorityName: '', jurisdiction: '' })).toHaveLength(2);
    expect(
      validateLocalRuleConfig({
        authorityName: 'Ward Library',
        jurisdiction: 'Pune',
        sourceUrl: 'http://example.com',
        lastReviewedDate: '2026-02-31',
        loanPeriodDays: -1,
        maxRenewals: 99,
      })
    ).toHaveLength(4);
    expect(
      validateLocalRuleConfig({
        authorityName: 'Ward Library',
        jurisdiction: 'Pune',
        sourceUrl: 'https://example.org/rules',
        lastReviewedDate: '2026-12-30',
        loanPeriodDays: 14,
        maxRenewals: 2,
      })
    ).toEqual([]);
  });

  it('validates accessibility update entries strictly', () => {
    expect(
      validateAccessibilityEntry({
        title: '',
        category: 'invalid',
        status: 'bad',
        sourceUrl: 'javascript:alert(1)',
        lastReviewed: 'not-a-date',
      })
    ).toHaveLength(5);
    expect(
      validateAccessibilityEntry({
        title: 'Large-print section',
        category: 'accessible_reading',
        status: 'available',
        sourceUrl: 'https://dpl.gov.in',
        lastReviewed: '2026-12-30',
      })
    ).toEqual([]);
  });

  it('classifies freshness accurately against the reference date', () => {
    expect(classifyFreshness('2026-12-20', '2026-12-30').status).toBe('fresh');
    expect(classifyFreshness('2026-08-01', '2026-12-30').status).toBe('aging');
    expect(classifyFreshness('2025-01-01', '2026-12-30').status).toBe('stale');
    expect(classifyFreshness('', '2026-12-30').status).toBe('unverified');
  });

  it('preserves non-PII acknowledgement refs while redacting sensitive identifiers', () => {
    expect(sanitizeAcknowledgementRef('DESK-2026-104')).toBe('DESK-2026-104');
    const redacted = sanitizeAcknowledgementRef('Ref DESK-99 contact user@example.com card LIB1234');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).toContain('DESK-99');

    const record = createComplaintAcknowledgement({
      category: 'accessibility_barrier',
      authorityName: 'Central Branch',
      submittedDate: '2026-12-30',
      acknowledgementRef: 'DESK-2026-77',
      issueSummary: 'Ramp blocked; call me at 9876543210 or library card 123456',
      status: 'acknowledged',
    });
    expect(record.acknowledgementRef).toBe('DESK-2026-77');
    expect(record.issueSummary).not.toContain('9876543210');
    expect(record.privacyRedacted).toBe(true);
  });

  it('recovers gracefully from corrupted browser storage', () => {
    const badStorage = createMemoryStorage({ [STORAGE_KEY]: '{broken-json' });
    const loaded = loadNavigatorState(badStorage);
    expect(loaded.corrupted).toBe(true);
    expect(loaded.state.accessibilityUpdates).toEqual([]);
    expect(loaded.state.complaintAcknowledgements).toEqual([]);
  });
});

describe('PublicLibraryServiceNavigator', () => {
  it('clearly separates membership and complaint pathways and marks local rules non-universal', async () => {
    const user = userEvent.setup();
    renderNavigator();

    expect(screen.getByText(/Typical baseline — not a universal rule/i)).toBeTruthy();
    expect(screen.getByText(/Last reviewed: 2026-12-30/i)).toBeTruthy();
    expect(screen.getByRole('tabpanel', { name: /Membership & Renewal/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Save acknowledgement locally/i })).toBeNull();

    // Configure a custom local authority rule
    await user.click(screen.getByRole('button', { name: /Configure local authority rules/i }));
    await user.type(screen.getByLabelText(/Local authority \/ branch name/i), 'Civic Demo Library');
    await user.type(screen.getByLabelText(/State \/ District \/ Local body/i), 'Nagpur, Maharashtra');
    await user.type(screen.getByLabelText(/Loan period/i), '21');
    await user.click(screen.getByRole('button', { name: /Save local authority rules/i }));

    const localRuleCard = screen.getByTestId('active-local-rule');
    expect(within(localRuleCard).getByText('Civic Demo Library')).toBeTruthy();
    expect(within(localRuleCard).getByText(/Custom local rule/i)).toBeTruthy();
    expect(within(localRuleCard).getByText(/Loan period: 21 day/i)).toBeTruthy();

    // Switch to Facility Complaints — membership configurator disappears
    await user.click(screen.getByRole('tab', { name: /Facility Complaints/i }));
    expect(screen.getByRole('tabpanel', { name: /Facility Complaints/i })).toBeTruthy();
    expect(screen.queryByTestId('active-local-rule')).toBeNull();
    expect(screen.getByRole('button', { name: /Closure notice or unannounced closure/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Damaged facility or safety hazard/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Unavailable service/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Accessibility barrier/i })).toBeTruthy();
  });

  it('makes accessibility resources easy to find, filter, and update inline', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /Accessible Resources/i }));
    expect(screen.getByText(/Sugamya Pustakalaya Accessible Digital Library/i)).toBeTruthy();
    expect(screen.getByText(/National Digital Library of India/i)).toBeTruthy();

    // Add a local accessibility update
    await user.click(screen.getByRole('button', { name: /Add or update accessibility info/i }));
    await user.type(screen.getByLabelText(/Resource or facility name/i), 'Portable Braille Magnifier');
    await user.type(screen.getByLabelText(/Library \/ branch name/i), 'Sector 4 Branch');
    await user.type(
      screen.getByLabelText(/Official HTTPS source link/i),
      'https://example.org/accessibility'
    );
    await user.click(screen.getByRole('button', { name: /Save accessibility entry/i }));

    expect(screen.getByText('Portable Braille Magnifier')).toBeTruthy();
    expect(screen.getByText(/Sector 4 Branch/i)).toBeTruthy();

    // Filter down to find the newly added item easily
    await user.type(screen.getByLabelText(/Search resources or libraries/i), 'Magnifier');
    expect(screen.getByText('Portable Braille Magnifier')).toBeTruthy();
    expect(screen.queryByText(/National Digital Library of India/i)).toBeNull();
  });

  it('avoids identity/account inputs, warns on PII, and retains complaint acknowledgements locally', async () => {
    const user = userEvent.setup();
    renderNavigator({ initialTab: 'complaints' });

    // Confirm zero unnecessary identity/account fields exist
    expect(screen.queryByLabelText(/full name|email|phone|aadhaar|password|card number/i)).toBeNull();

    await user.click(screen.getByRole('button', { name: /Accessibility barrier/i }));
    await user.type(screen.getByLabelText(/Library \/ managing authority/i), 'West Zone Library');
    await user.type(
      screen.getByLabelText(/Acknowledgement \/ reference code/i),
      'ACK-2026-42'
    );
    await user.type(
      screen.getByLabelText(/Short factual summary/i),
      'Ramp blocked; email me at test@example.org'
    );

    expect(screen.getByRole('alert').textContent).toMatch(/email address/i);

    await user.click(screen.getByRole('button', { name: /Save acknowledgement locally/i }));

    expect(screen.getByText('ACK-2026-42')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'West Zone Library' })).toBeTruthy();
    expect(screen.queryByText(/test@example\.org/i)).toBeNull();

    await user.click(
      screen.getByRole('button', { name: /Delete acknowledgement for West Zone Library/i })
    );
    expect(screen.queryByText('ACK-2026-42')).toBeNull();
  });

  it('displays official HTTPS source links and last-reviewed dates', async () => {
    const user = userEvent.setup();
    renderNavigator({ initialTab: 'sources' });

    expect(screen.getByText(/Official sources & review dates/i)).toBeTruthy();
    const links = screen.getAllByRole('link', { name: /Visit official source/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
    }

    // Check Sources tab reset button exists and requires confirmation
    await user.click(screen.getByRole('button', { name: /Reset saved browser data/i }));
    expect(screen.getByRole('button', { name: /Confirm reset/i })).toBeTruthy();
  });

  it('registers a valid auto-discovered learn route module', async () => {
    const routeModule = (await import('../../learn/routes/public-library-service-navigator.js')).default;
    expect(routeModule).toHaveLength(1);
    expect(routeModule[0].path).toBe('public-library-service-navigator');
    expect(routeModule[0].path.startsWith('/')).toBe(false);
    expect(typeof routeModule[0].load).toBe('function');
    const loaded = await routeModule[0].load();
    expect(typeof loaded.default).toBe('function');
  });
});
