import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../context/LanguageContext';
import { NetworkProvider } from '../../context/NetworkContext';
import ParkingDisputeWorkspace from './ParkingDisputeWorkspace';
import ParkingSourceReviewQueue from './ParkingSourceReviewQueue';

const mockAuth = { user: null, getSessionToken: vi.fn(async () => null) };

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(() => mockAuth),
  useOptionalAuth: vi.fn(() => mockAuth),
  AuthProvider: ({ children }) => children,
}));

const renderWorkspace = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <NetworkProvider>
        <LanguageProvider>
          <ParkingDisputeWorkspace skipLiveFetch {...props} />
        </LanguageProvider>
      </NetworkProvider>
    </MemoryRouter>
  );

describe('ParkingDisputeWorkspace — integration & accessibility', () => {
  beforeEach(() => {
    mockAuth.user = null;
  });

  it('renders single h1, non-submission & privacy notices, and separated content blocks', () => {
    const html = renderWorkspace();
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('does NOT submit any complaint');
    expect(html).toContain('Never enter passwords');
    expect(html).toContain('Official Requirement:');
    expect(html).toContain('Explanatory Tip (not official law):');
    expect(html).toContain('Maintainer Note:');
    expect(html).toContain('Match does not establish eligibility');
  });

  it('renders accessible keyboard-ready tablist, panels, journey stepper, and polite live status region', () => {
    const html = renderWorkspace();
    expect(html).toContain('aria-label="Guided parking dispute journey"');
    expect(html).toContain('Step 1 of 4');
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('role="tablist"');
    expect((html.match(/role="tab"/g) || []).length).toBe(6);
    expect((html.match(/role="tabpanel"/g) || []).length).toBe(6);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-controls="parking-panel-sources"');
    expect(html).toContain('aria-controls="parking-panel-reconcile"');
    expect(html).toContain('aria-labelledby="parking-tab-receipt"');
    expect(html).toContain('aria-live="polite"');
  });

  it('renders separated rule tiers, required-vs-optional checklist, chronology, amendment history, and glossary', () => {
    const html = renderWorkspace();
    expect(html).toContain('Rules Separated by Authority Tier');
    expect(html).toContain('National / Central rules');
    expect(html).toContain('Agency / operator-specific rules');
    expect(html).toContain('Required vs. Optional Evidence Checklist');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Personal Evidence Chronology');
    expect(html).toContain('User-entered (unverified)');
    expect(html).toContain('Official published reference');
    expect(html).toContain('Source Version &amp; Amendment History');
    expect(html).toContain('Plain-Language Guide to Official Terms');
    expect(html).toContain('MLCP');
    expect(html).toContain('Superseded Record');
  });

  it('pairs form controls with explicit labels and keeps copy/download/print gated before review', () => {
    const html = renderWorkspace();
    const expectedIds = [
      'parking-search',
      'parking-authority-filter',
      'parking-state-filter',
      'parking-category-filter',
      'parking-verification-filter',
      'parking-sort',
      'issue-type',
      'reference-record',
      'incident-date',
      'state-name',
      'municipality-name',
      'lot-landmark',
      'vehicle-type',
      'receipt-mode',
      'duration-hours',
      'amount-paid',
      'posted-rate',
      'observation-notes',
      'evidence-upload',
      'chrono-date',
      'chrono-type',
      'chrono-amount',
      'chrono-lot',
      'chrono-ref',
      'chrono-summary',
      'editable-summary',
      'corr-record-id',
      'corr-reason',
      'corr-url',
      'corr-details',
    ];
    expectedIds.forEach((id) => {
      expect(html, `missing input id=${id}`).toContain(`id="${id}"`);
      expect(html, `missing label for=${id}`).toContain(`for="${id}"`);
    });

    // Export actions must render disabled initially (review checkbox unchecked)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Copy reviewed summary/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Download TXT/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Download JSON/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Print checklist/);
  });

  it('marks every external portal link safely with leave-platform disclosure', () => {
    const html = renderWorkspace();
    const externalLinks = html.match(/<a\b[^>]*target="_blank"[^>]*>[\s\S]*?<\/a>/g) || [];
    expect(externalLinks.length).toBeGreaterThanOrEqual(10);
    externalLinks.forEach((anchor) => {
      expect(anchor).toContain('rel="noopener noreferrer"');
      expect(anchor).toContain('leaves Civic Help Setu');
      expect(anchor).toContain('href="https://');
    });
  });

  it('renders clear empty state when no source records are available', () => {
    const html = renderWorkspace({ initialRecords: [] });
    expect(html).toContain('No matching public source records');
    expect(html).toContain('Reset all filters');
  });

  it('surfaces privacy/retention disclosures before upload and never grants maintainer UI by email', () => {
    mockAuth.user = {
      id: 'u-1',
      email: 'super-admin@example.com',
      fullName: 'Admin Spoofer',
      role: 'citizen',
    };
    const html = renderWorkspace();
    expect(html).toContain('Retention &amp; sharing disclosure:');
    expect(html).toContain('EXIF, GPS, and camera metadata');
    expect(html).toContain('PDF metadata cannot be stripped safely');

    const reviewHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ParkingSourceReviewQueue />
      </MemoryRouter>
    );
    expect(reviewHtml).toContain('Server-enforced maintainer access required');
    expect(reviewHtml).not.toContain('Approve');
  });
});
