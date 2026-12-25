import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ToiletAuditWorkspace from './ToiletAuditWorkspace';
import AuditReviewQueue from './AuditReviewQueue';
import { LanguageProvider } from '../../context/LanguageContext';

const mockAuth = { user: null, getSessionToken: vi.fn(async () => null) };

vi.mock('../../context/AuthContext', () => ({
  useOptionalAuth: vi.fn(() => mockAuth),
}));

const NOW = new Date('2026-12-24T12:00:00.000Z');

const renderWorkspace = (props = {}) => renderToStaticMarkup(
  <LanguageProvider>
    <ToiletAuditWorkspace
      initialOverlayFetch={async () => ({ state: 'ok', data: { records: [] } })}
      referenceNow={NOW}
      {...props}
    />
  </LanguageProvider>,
);

describe('ToiletAuditWorkspace — integration & accessibility (#4317)', () => {
  beforeEach(() => {
    mockAuth.user = null;
  });

  it('renders single h1, authority mapping, cross-links, non-submission notice, and separated blocks', () => {
    const html = renderWorkspace();
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Public Toilet Availability, Accessibility');
    expect(html).toContain('/public-toilets');
    expect(html).toContain('/public-toilet-reporter');
    expect(html).toContain('/toilet-inspections');
    expect(html).toContain('/services/public-toilet-directory');
    expect(html).toContain('Authority Mapping Across Workflow Steps');
    expect(html).toContain('Source Provenance');
    expect(html).toContain('Official Requirements');
    expect(html).toContain('Explanatory Tips (Non-Binding)');
    expect(html).toContain('User Observations (Unverified)');
    expect(html).toContain('Maintainer Notes');
    expect(html).toContain('does not confirm live availability');
    expect(html).toContain('does not submit complaints or applications');
    expect(html).toContain('Stale — not shown as current verified fact');
    expect(html).toContain('Conflicting sources — verify before acting');
    expect(html).toContain('PTA-KA-BBMP-001');
    expect(html).toContain('PTA-MH-BMC-001');
  });

  it('renders keyboard-ready tablist, tabpanels, aria attributes, focus order, and polite live regions', () => {
    const html = renderWorkspace();
    expect(html).toContain('role="tablist"');
    expect((html.match(/role="tab"/g) || []).length).toBe(4);
    expect((html.match(/role="tabpanel"/g) || []).length).toBe(4);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-selected="false"');
    expect(html).toContain('aria-controls="tan-panel-directory"');
    expect(html).toContain('aria-controls="tan-panel-checklist"');
    expect(html).toContain('aria-controls="tan-panel-summary"');
    expect(html).toContain('aria-controls="tan-panel-review"');
    expect(html).toContain('aria-labelledby="tan-tab-checklist"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('tabindex="-1"');
  });

  it('pairs every interactive form control with an explicit label and gates export buttons before review', () => {
    const html = renderWorkspace();
    const expectedIds = [
      'tan-search-input',
      'tan-filter-authority',
      'tan-filter-state',
      'tan-filter-category',
      'tan-filter-type',
      'tan-filter-status',
      'tan-filter-freshness',
      'tan-filter-sort',
      'tan-chk-record',
      'tan-chk-category',
      'tan-chk-date',
      'tan-chk-notes',
      'tan-evidence-input',
      'tan-editable-summary',
      'tan-corr-record',
      'tan-corr-reason',
      'tan-corr-url',
      'tan-corr-summary',
    ];
    for (const id of expectedIds) {
      expect(html, `missing id="${id}"`).toContain(`id="${id}"`);
      expect(html, `missing label for="${id}"`).toContain(`for="${id}"`);
    }

    // Export actions remain disabled until the review confirmation checkbox is ticked
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Copy summary/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Download TXT/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Download JSON/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Print checklist/);
  });

  it('marks every external official link with rel="noopener noreferrer" and leave-platform notice', () => {
    const html = renderWorkspace();
    const anchors = html.match(/<a\b[^>]*target="_blank"[^>]*>[\s\S]*?<\/a>/g) || [];
    expect(anchors.length).toBeGreaterThanOrEqual(8);
    for (const anchor of anchors) {
      expect(anchor).toContain('rel="noopener noreferrer"');
      expect(anchor).toContain('leaves Civic Help Setu');
      expect(anchor).toContain('href="https://');
    }
  });

  it('discloses retention, visible pixels, and PDF metadata limits before upload and denies email-spoofed admin', () => {
    mockAuth.user = { id: 'u-spoof', email: 'admin@civic.gov.in', role: 'citizen' };
    const html = renderWorkspace();
    expect(html).toContain('Retention &amp; privacy before you attach a file:');
    expect(html).toContain('never uploaded to Civic Help Setu servers');
    expect(html).toContain('visible details inside pixels');
    expect(html).toContain('PDF author, creator, and timestamp metadata');
    expect(html).toContain('Server-enforced maintainer access required.');

    const deniedQueue = renderToStaticMarkup(<AuditReviewQueue auth={mockAuth} />);
    expect(deniedQueue).toContain('Maintainer Review Queue (Restricted)');
    expect(deniedQueue).not.toContain('Record maintainer decision');

    const adminQueue = renderToStaticMarkup(
      <AuditReviewQueue auth={{ user: { id: 'u-admin', role: 'admin' }, getSessionToken: async () => 'tok' }} />,
    );
    expect(adminQueue).toContain('Record maintainer decision');
    expect(adminQueue).toContain('Pending zero-PII correction requests');
    expect(adminQueue).toContain('Append-only review audit trail');
  });

  it('renders bundled offline-safe catalog immediately during loading state', () => {
    const html = renderWorkspace();
    expect(html).toContain('Checking live maintainer review overlay');
    expect(html).toContain('Showing 12 of 12 catalog records');
    expect(html).toContain('PTA-IN-MOHUA-001');
  });
});
