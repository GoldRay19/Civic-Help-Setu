// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import routeDefs from '../../learn/routes/emergency-notice-translation-review.js';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import EmergencyNoticeTranslationReview from './EmergencyNoticeTranslationReview.jsx';
import { EMERGENCY_ADVISORIES, OFFICIAL_SOURCES, WORKSPACE_META } from './catalog.js';
import {
  buildReviewAuditCsv,
  detectOmittedWarnings,
  diffSourceRevisions,
  evaluateApprovalReadiness,
  evaluateSourceHealth,
  isTranslationStale,
  simulateSourceRevision,
  transitionTranslationStatus,
} from './engine.js';
import { escapeCsvCell, redactSensitiveText, validateOfficialUrl } from './privacy.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyNoticeTranslationReview {...props} />
    </MemoryRouter>,
  );
}

describe('Emergency Notice Translation & Plain-Language Review (#8050)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('registers a unique LearnRoutes entry and renders cleanly in SSR', () => {
    const allPaths = Object.values(allRouteModules)
      .flatMap((m) => m.default || [])
      .map((d) => d.path);
    const matching = allPaths.filter((p) => p === 'emergency-notice-translation-review');
    expect(matching).toHaveLength(1);
    expect(routeDefs[0].title).toMatch(/Emergency Notice Translation/i);

    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/emergency-notice-translation-review']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(typeof html).toBe('string');
  });

  it('blocks approval of machine drafts and omitted warnings', () => {
    const heat = EMERGENCY_ADVISORIES.find((a) => a.id === 'adv-heat-2026-01');
    const source = OFFICIAL_SOURCES.find((s) => s.id === heat.sourceId);
    const hiDraft = heat.translations.hi;

    const omitted = detectOmittedWarnings(heat, 'hi', hiDraft.text);
    expect(omitted.complete).toBe(false);
    expect(omitted.omitted.map((w) => w.id)).toContain('w-parked-vehicles');

    const readiness = evaluateApprovalReadiness({
      advisory: heat,
      source,
      langCode: 'hi',
      translation: hiDraft,
      referenceIso: WORKSPACE_META.referenceIso,
    });
    expect(readiness.canApprove).toBe(false);
    expect(readiness.blockers.some((b) => /Machine-generated/i.test(b))).toBe(true);
    expect(readiness.blockers.some((b) => /Omitted critical warning/i.test(b))).toBe(true);
    expect(readiness.blockers.some((b) => /precedence/i.test(b))).toBe(true);

    const blocked = transitionTranslationStatus({
      advisory: heat,
      source,
      langCode: 'hi',
      translation: { ...hiDraft, status: 'human_review_required' },
      nextStatus: 'approved_for_sharing',
    });
    expect(blocked.ok).toBe(false);
  });

  it('detects stale translations and revised source notice diffs', () => {
    const flood = EMERGENCY_ADVISORIES.find((a) => a.id === 'adv-flood-2026-02');
    const source = OFFICIAL_SOURCES.find((s) => s.id === flood.sourceId);
    const enTr = flood.translations['en-plain'];

    expect(isTranslationStale(flood, enTr)).toBe(true);
    const diff = diffSourceRevisions(flood.previousSourceText, flood.authoritativeText);
    expect(diff.hasChanges).toBe(true);
    expect(diff.added.join(' ')).toMatch(/power lines/i);

    const readiness = evaluateApprovalReadiness({
      advisory: flood,
      source,
      langCode: 'en-plain',
      translation: enTr,
    });
    expect(readiness.canApprove).toBe(false);
    expect(readiness.stale).toBe(true);
    expect(readiness.warnings.complete).toBe(false);
    expect(readiness.parity.allMatch).toBe(false);

    const heat = EMERGENCY_ADVISORIES.find((a) => a.id === 'adv-heat-2026-01');
    const revised = simulateSourceRevision(heat, {
      revisedText: `${heat.authoritativeText} Updated expiry window.`,
      note: 'Simulated bulletin update',
    });
    expect(revised.sourceRevision).toBe(2);
    expect(revised.translations['en-plain'].status).toBe('stale_source_revised');
    expect(revised.translations.hi.status).toBe('stale_source_revised');
  });

  it('flags unavailable sources, expired advisories, and stale verification dates', () => {
    const asdma = OFFICIAL_SOURCES.find((s) => s.id === 'asdma-assam');
    expect(evaluateSourceHealth(asdma).status).toBe('unavailable');

    const incois = OFFICIAL_SOURCES.find((s) => s.id === 'incois-ocean');
    expect(evaluateSourceHealth(incois).status).toBe('stale');

    const coastal = EMERGENCY_ADVISORIES.find((a) => a.id === 'adv-swell-2026-03');
    const readiness = evaluateApprovalReadiness({
      advisory: coastal,
      source: incois,
      langCode: 'en-plain',
      translation: coastal.translations['en-plain'],
    });
    expect(readiness.expiry.isExpired).toBe(true);
    expect(readiness.canApprove).toBe(false);
  });

  it('enforces official URL allowlist, PII redaction, and CSV formula neutralization', () => {
    expect(validateOfficialUrl('https://mausam.imd.gov.in/').valid).toBe(true);
    expect(validateOfficialUrl('http://mausam.imd.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://ndma.gov.in.evil.example/').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/alert').valid).toBe(false);

    const pii = redactSensitiveText(
      'Contact 9876543210, email test@example.com, Aadhaar 1234 5678 9012, caller: Raj Patel',
    );
    expect(pii.redacted).toBe(true);
    expect(pii.sanitized).not.toContain('9876543210');
    expect(pii.sanitized).not.toContain('test@example.com');
    expect(pii.sanitized).not.toContain('1234 5678 9012');
    expect(pii.sanitized).not.toContain('Raj Patel');

    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    const csv = buildReviewAuditCsv(
      EMERGENCY_ADVISORIES,
      new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])),
    );
    expect(csv).toContain('DEMO-ADV-HEAT-01');
    expect(csv).toContain('stale_source_revised');
  });

  it('renders side-by-side workspace with precedence banner, zero initial localStorage writes, and interactive workflow', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Emergency Notice Translation/i,
    );
    expect(screen.getByText(/Original official notice always prevails/i)).toBeTruthy();
    expect(window.localStorage.length).toBe(0);

    // Default Hindi draft for Heatwave advisory has omitted parked-vehicle warning
    expect(screen.getByText(/OMITTED WARNING/i)).toBeTruthy();
    expect(
      screen.getAllByText(/Never leave children or animals in parked vehicles/i).length,
    ).toBeGreaterThanOrEqual(2);

    // Try approving machine draft -> blocked alert shown
    fireEvent.click(screen.getByRole('button', { name: /Approve as human-reviewed/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Cannot transition|Machine-generated/i);

    // Switch to Flood advisory to inspect revised source diff & stale translation
    fireEvent.click(screen.getByRole('button', { name: /River Flood/i }));
    fireEvent.change(screen.getByLabelText(/Target language/i), {
      target: { value: 'en-plain' },
    });
    expect(screen.getByText(/Stale translation detected/i)).toBeTruthy();
    expect(screen.getByText(/Source revised: v1 → v2/i)).toBeTruthy();

    // Simulate a new revision on Heatwave advisory and verify stale flagging
    fireEvent.click(screen.getByRole('button', { name: /Heatwave/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simulate source revision/i }));
    expect(screen.getAllByText(/Source notice revised/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Source revised: v1 → v2/i)).toBeTruthy();
  });

  it('supports loading, empty, error, unavailable-source states, PII redaction, and keyboard tabs', () => {
    renderWorkspace();

    // Unavailable source state via ASDMA advisory
    fireEvent.click(screen.getByRole('button', { name: /Storm \/ Landslide Advisory/i }));
    expect(screen.getByText(/Official source unavailable/i)).toBeTruthy();

    // Keyboard tab navigation (ArrowRight -> Revision History, ArrowRight -> Official Sources)
    const reviewTab = screen.getByRole('tab', { name: /Side-by-Side Review/i });
    reviewTab.focus();
    fireEvent.keyDown(reviewTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /Revision History/i }).getAttribute('aria-selected'),
    ).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: /Revision History/i }), {
      key: 'ArrowRight',
    });
    expect(
      screen.getByRole('tab', { name: /Official Sources/i }).getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByText('https://mausam.imd.gov.in/')).toBeTruthy();

    // Loading, Error (+ retry), and Empty states
    fireEvent.change(screen.getByLabelText(/Feed state preview/i), {
      target: { value: 'loading' },
    });
    expect(screen.getByText(/Loading emergency advisories/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Feed state preview/i), {
      target: { value: 'error' },
    });
    expect(screen.getByText(/Unable to load advisory feed/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reload snapshot/i }));
    expect(screen.getByRole('tab', { name: /Official Sources/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search advisories/i), {
      target: { value: 'zzznomatch' },
    });
    expect(screen.getByText(/No matching emergency advisories/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByRole('tab', { name: /Official Sources/i })).toBeTruthy();

    // Return to review tab and verify UI redacts PII in reviewer note & human approval happy path works on Marathi draft
    fireEvent.click(screen.getByRole('tab', { name: /Side-by-Side Review/i }));
    fireEvent.click(screen.getByRole('button', { name: /Heatwave/i }));
    fireEvent.change(screen.getByLabelText(/Target language/i), {
      target: { value: 'mr' },
    });
    fireEvent.change(screen.getByLabelText(/Review note/i), {
      target: { value: 'Verified by reviewer email test@example.com phone 9876543210' },
    });
    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /never replaces the authoritative official notice/i,
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Approve as human-reviewed/i }));
    expect(screen.getByText(/Privacy protection applied/i)).toBeTruthy();
    expect(screen.getByText(/Review status updated/i)).toBeTruthy();
  });
});
