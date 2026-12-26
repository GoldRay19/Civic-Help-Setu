// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PackagedGoodsEvidenceWorkspace from './PackagedGoodsEvidenceWorkspace';
import { LanguageProvider } from '../context/LanguageContext';
import { createPackagedGoodsGovernanceEngine } from '../services/packagedGoodsEvidenceService';
import { PACKAGED_GOODS_STORAGE_KEY } from '../services/packagedGoodsEvidenceStorage';
import { setCurrentActor } from '../services/accessControl';
import {
  SYNTHETIC_ADMIN_ACTOR,
  SYNTHETIC_CITIZEN_ACTOR,
  SYNTHETIC_REFERENCE_DATE,
} from '../data/__fixtures__/packagedGoodsFixtures';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
  };
}

function renderWithLang(ui) {
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

function rerenderWithLang(rerender, ui) {
  return rerender(<LanguageProvider>{ui}</LanguageProvider>);
}

describe('PackagedGoodsEvidenceWorkspace (#6123)', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  afterEach(() => {
    cleanup();
    setCurrentActor(null);
    vi.restoreAllMocks();
  });

  it('renders non-authority disclaimer, progress indicator, and supports keyboard tab navigation', () => {
    renderWithLang(
      <PackagedGoodsEvidenceWorkspace
        storage={createMemoryStorage()}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
        initialOffline={false}
      />
    );

    expect(screen.getByText(/NOT a government authority/i)).toBeTruthy();
    expect(screen.getByRole('progressbar')).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /1\. Check Package & Price/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    const secondTab = screen.getByRole('tab', { name: /2\. Labels & Receipts/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /5\. Summary & Review/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('runs overcharge evaluation, validates bad numbers, and generates printable summary with user-vs-official separation', () => {
    const storage = createMemoryStorage();
    renderWithLang(
      <PackagedGoodsEvidenceWorkspace
        storage={storage}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
        initialOffline={false}
      />
    );

    // Invalid input shows alert summary
    fireEvent.change(screen.getByLabelText(/Printed MRP/i), { target: { value: '-10' } });
    fireEvent.click(screen.getByRole('button', { name: /Check applicable rules/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    // Valid overcharge input
    fireEvent.change(screen.getByLabelText(/Printed MRP/i), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText(/Total billed amount/i), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText(/Declared net quantity/i), { target: { value: '500' } });
    fireEvent.click(screen.getByRole('button', { name: /Check applicable rules/i }));

    expect(screen.getByText(/NOT a verified violation/i)).toBeTruthy();
    expect(screen.getByText(/suspected mrp overcharge/i)).toBeTruthy();

    // Required vs optional checklist
    fireEvent.click(screen.getByRole('tab', { name: /2\. Labels & Receipts/i }));
    expect(screen.getAllByText(/Required evidence/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Optional evidence/i).length).toBeGreaterThanOrEqual(1);

    // Add user-entered chronology item
    fireEvent.click(screen.getByRole('tab', { name: /3\. Evidence Chronology/i }));
    fireEvent.change(screen.getByLabelText(/What happened/i), {
      target: { value: 'Shop billed Rs 50 instead of printed Rs 40.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add chronology entry/i }));
    expect(screen.getByText(/User-entered note — not official case status/i)).toBeTruthy();

    // Printable summary
    fireEvent.click(screen.getByRole('tab', { name: /5\. Summary & Review/i }));
    const summaryPre = screen.getByLabelText(/Printable packaged goods evidence summary/i);
    expect(summaryPre.textContent).toContain('USER-ENTERED NOTE — NOT OFFICIAL CASE STATUS');
    expect(summaryPre.textContent).toContain('NOT a government authority');

    // Consent-gated draft save & recovery check
    fireEvent.click(screen.getByLabelText(/Allow saving a redacted draft/i));
    fireEvent.click(screen.getByRole('button', { name: /Save draft/i }));
    expect(storage.getItem(PACKAGED_GOODS_STORAGE_KEY)).toBeTruthy();
  });

  it('filters verified vs flagged sources across jurisdiction levels and handles empty results', () => {
    renderWithLang(
      <PackagedGoodsEvidenceWorkspace
        initialTab="channels"
        storage={createMemoryStorage()}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
        initialOffline={false}
      />
    );

    fireEvent.change(screen.getByLabelText(/Jurisdiction level/i), { target: { value: 'municipal' } });
    expect(screen.getByText(/Municipal Market Bye-Laws/i)).toBeTruthy();
    expect(screen.getByText(/Flag: Unavailable/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search rules or authorities/i), {
      target: { value: 'no-matching-authority-xyz' },
    });
    expect(screen.getByText(/No source records matched your filters/i)).toBeTruthy();
  });

  it('renders loading, offline, and error/retry states cleanly', () => {
    const { rerender } = renderWithLang(
      <PackagedGoodsEvidenceWorkspace
        initialLoading
        storage={createMemoryStorage()}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
      />
    );
    expect(screen.getByText(/Loading packaged-goods guide/i)).toBeTruthy();

    rerenderWithLang(
      rerender,
      <PackagedGoodsEvidenceWorkspace
        initialError="Simulated storage failure"
        storage={createMemoryStorage()}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
      />
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByText(/Ready to start a new guide session/i)).toBeTruthy();

    cleanup();
    renderWithLang(
      <PackagedGoodsEvidenceWorkspace
        initialOffline
        storage={createMemoryStorage()}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
      />
    );
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
  });

  it('hides reviewer queue from citizens and shows it for admins', () => {
    const engine = createPackagedGoodsGovernanceEngine({ enforceClientPermission: true });
    engine.submitSourceFlag({
      sourceId: 'src-nat-emaap',
      flagType: 'stale',
      note: 'Needs fresh verification check against live portal.',
    });

    setCurrentActor(SYNTHETIC_CITIZEN_ACTOR);
    const { rerender } = renderWithLang(
      <PackagedGoodsEvidenceWorkspace
        initialTab="summary"
        governanceEngine={engine}
        storage={createMemoryStorage()}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
      />
    );
    expect(screen.queryByText(/Reviewer Moderation Queue/i)).toBeNull();

    setCurrentActor(SYNTHETIC_ADMIN_ACTOR);
    rerenderWithLang(
      rerender,
      <PackagedGoodsEvidenceWorkspace
        key="admin-view"
        initialTab="summary"
        governanceEngine={engine}
        storage={createMemoryStorage()}
        referenceDate={SYNTHETIC_REFERENCE_DATE}
      />
    );
    expect(screen.getByText(/Reviewer Moderation Queue/i)).toBeTruthy();
    expect(screen.getByText(/Auditable Change History/i)).toBeTruthy();
  });
});
