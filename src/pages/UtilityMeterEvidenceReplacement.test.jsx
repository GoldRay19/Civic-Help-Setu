import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import UtilityMeterEvidenceWorkspace from './UtilityMeterEvidenceWorkspace';
import MeterReplacementNoticePanel from '../components/electricity/MeterReplacementNoticePanel';
import {
  DEFAULT_REFERENCE_DATE,
  ENTRY_ORIGINS,
  validateMeterReplacementNotice,
  validateMeterTestRequest,
} from '../services/meterReplacementNoticeService';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
  AuthProvider: ({ children }) => children,
}));

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('UtilityMeterEvidenceWorkspace — Meter Replacement & Dispute Integration (#6124)', () => {
  it('exposes the Replacement Notices & Dispute tab cleanly inside existing workspace', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/utility-meter-evidence']}>
        <LanguageProvider>
          <UtilityMeterEvidenceWorkspace storage={createMockStorage()} />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('3. Replacement Notices &amp; Dispute');
    expect(html).toContain('Open Meter Replacement Notice &amp; Dispute');
    expect(html).toContain('id="ume-tab-replacement"');
    expect(html).toContain('id="ume-tab-summaryModeration"');
  });

  it('renders the meter replacement panel when opened via initialTab with accessibility landmarks', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/utility-meter-evidence?tab=replacement']}>
        <LanguageProvider>
          <UtilityMeterEvidenceWorkspace storage={createMockStorage()} initialTab="replacement" />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('id="ume-panel-replacement"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Independent Civic Information Only:');
    expect(html).toContain('Required vs. Optional Evidence Checklist');
    expect(html).toContain('Rules by Jurisdiction Level &amp; Source Amendment History');
    expect(html).toContain('mrn-tier-national');
    expect(html).toContain('mrn-tier-state');
    expect(html).toContain('mrn-tier-district');
    expect(html).toContain('mrn-tier-municipal');
    expect(html).toContain('mrn-tier-agency');
    expect(html).toContain('Printable &amp; Redacted Dispute Summary');
  });

  it('renders logged user-entered notices and test requests with clear non-official labels and draft recovery notice', () => {
    const notice = validateMeterReplacementNotice({
      noticeType: 'defective_or_fast_meter',
      issuingAuthority: 'Sample DISCOM Sub-Division',
      jurisdiction: 'Delhi',
      noticeDate: '2026-11-01',
      replacementDate: '2026-11-12',
      noticeRefMasked: 'NTC-XXXX-77',
      oldMeterSerialMasked: 'OLD-XXXX-12',
      newMeterSerialMasked: 'NEW-XXXX-99',
      oldFinalReading: 2210,
      newOpeningReading: 0,
      sealingMemoReceived: false,
      entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
    }).normalized;

    const testReq = validateMeterTestRequest({
      testType: 'nabl_accredited_lab',
      requestDate: '2026-12-01',
      status: 'requested',
      authorityOrLabName: 'Sample Meter Lab',
      receiptRefMasked: 'RCPT-XXXX-55',
      witnessedRequested: true,
      entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
    }).normalized;

    const html = renderToStaticMarkup(
      <MeterReplacementNoticePanel
        intake={{ jurisdiction: 'Delhi', maskedConsumerRef: 'XXXX-4821' }}
        readings={[]}
        inspections={[]}
        replacementNotices={[notice]}
        setReplacementNotices={() => {}}
        testRequests={[testReq]}
        setTestRequests={() => {}}
        checkedEvidenceIds={['mrn-chk-notice-copy']}
        setCheckedEvidenceIds={() => {}}
        referenceDate={DEFAULT_REFERENCE_DATE}
        draftRestored
      />
    );

    expect(html).toContain('Saved Local Draft Restored:');
    expect(html).toContain('User-entered note');
    expect(html).toContain('Sealing memo missing');
    expect(html).toContain('NTC-XXXX-77');
    expect(html).toContain('RCPT-XXXX-55');
    expect(html).toContain('1/5 Required (20%)');
    expect(html).toContain('Version &amp; Amendment History');
  });
});
