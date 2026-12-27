import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ParkingReconciliationPanel from './ParkingReconciliationPanel';
import { PARKING_TARIFF_CATALOG } from '../../data/parkingTariffCatalog';
import {
  PARKING_FIXTURE_INCOMPLETE_RECORD,
  PARKING_FIXTURE_STALE_SOURCE,
  PARKING_FIXTURE_SUPERSEDED,
  PARKING_FIXTURE_UNAVAILABLE_RECORD,
} from '../../data/parkingTariffFixtures';
import {
  createChronologyEntry,
  reconcileReceiptAgainstSchedule,
} from '../../services/parkingDisputeEngine';

const REF_DATE = new Date('2026-12-25T00:00:00Z');

function renderPanel(overrides = {}) {
  const selectedRecord =
    overrides.selectedRecord === undefined ? PARKING_TARIFF_CATALOG[0] : overrides.selectedRecord;
  const reconciliation =
    overrides.reconciliation === undefined
      ? reconcileReceiptAgainstSchedule(
          {
            incidentDate: '2026-12-20',
            state: 'Delhi',
            municipality: 'NDMC',
            locationLabel: 'Outer Circle Block B',
            vehicleType: 'four_wheeler',
            receiptMode: 'digital_qr_or_app',
            durationHours: 2,
            amountPaidInr: 80,
          },
          selectedRecord,
          { referenceDate: REF_DATE }
        )
      : overrides.reconciliation;

  return renderToStaticMarkup(
    <ParkingReconciliationPanel
      catalogRecords={PARKING_TARIFF_CATALOG}
      selectedRecord={selectedRecord}
      reconciliation={reconciliation}
      receiptFieldChecks={overrides.receiptFieldChecks || {}}
      checklistChecked={overrides.checklistChecked || {}}
      chronologyItems={overrides.chronologyItems || []}
    />
  );
}

describe('ParkingReconciliationPanel — rendering, states & accessibility', () => {
  it('renders separated rule-tier buckets and line-by-line reconciliation table', () => {
    const html = renderPanel();
    expect(html).toContain('National / Central rules');
    expect(html).toContain('State / UT rules');
    expect(html).toContain('District / Consumer forum rules');
    expect(html).toContain('Municipal / ULB rules');
    expect(html).toContain('Agency / operator-specific rules');
    expect(html).toContain('Receipt vs. Published Schedule Reconciliation');
    expect(html).toContain('Jurisdiction &amp; rule tier');
    expect(html).toContain('Mismatch observed');
    expect(html).toContain('Official published reference');
  });

  it('computes required-vs-optional evidence checklist progress accurately', () => {
    expect(renderPanel({ checklistChecked: {} })).toContain('aria-valuenow="0"');
    expect(renderPanel({ checklistChecked: { 'ev-receipt-copy': true } })).toContain('aria-valuenow="33"');
    expect(
      renderPanel({
        checklistChecked: {
          'ev-receipt-copy': true,
          'ev-date-duration': true,
          'ev-location-landmark': true,
        },
      })
    ).toContain('aria-valuenow="100"');
  });

  it('labels user-entered chronology entries clearly, redacts PII, and blocks duplicates', () => {
    const first = createChronologyEntry(
      {
        eventDate: '2026-12-20',
        eventType: 'receipt_recorded',
        amountInr: 80,
        lotLandmark: 'Outer Circle Block B',
        receiptRef: 'SLIP-101',
        summary: 'Paid ₹80, phone 9876543210.',
      },
      []
    );
    expect(first.ok).toBe(true);
    expect(first.redacted).toBe(true);

    const dup = createChronologyEntry(
      {
        eventDate: '2026-12-20',
        eventType: 'receipt_recorded',
        amountInr: 80,
        lotLandmark: 'outer circle block b',
        receiptRef: 'slip-101',
        summary: 'Duplicate slip entry.',
      },
      [first.entry]
    );
    expect(dup.ok).toBe(false);
    expect(dup.isDuplicate).toBe(true);

    const second = createChronologyEntry(
      {
        eventDate: '2026-12-21',
        eventType: 'operator_asked',
        lotLandmark: 'Outer Circle Block B',
        summary: 'Requested rate board copy from attendant.',
      },
      [first.entry]
    );
    expect(second.ok).toBe(true);

    const html = renderPanel({ chronologyItems: [second.entry, first.entry] });
    expect(html).toContain('User-entered (unverified)');
    expect(html).toContain('Not verified by any authority');
    expect(html).not.toContain('9876543210');
    expect(html).toContain('[REDACTED_PHONE]');
    expect(html).toContain('SLIP-101');
    // Verify chronological ordering (2026-12-20 rendered before 2026-12-21)
    expect(html.indexOf('2026-12-20')).toBeLessThan(html.indexOf('2026-12-21'));
  });

  it('flags superseded, stale, incomplete, and unavailable records in amendment history', () => {
    expect(renderPanel({ selectedRecord: PARKING_FIXTURE_SUPERSEDED })).toContain(
      'Flagged for review: superseded'
    );
    expect(renderPanel({ selectedRecord: PARKING_FIXTURE_STALE_SOURCE })).toContain('stale');
    expect(renderPanel({ selectedRecord: PARKING_FIXTURE_INCOMPLETE_RECORD })).toContain(
      'incomplete'
    );
    expect(renderPanel({ selectedRecord: PARKING_FIXTURE_UNAVAILABLE_RECORD })).toContain(
      'unavailable'
    );
  });

  it('renders clean empty states and pairs all chronology inputs with labels', () => {
    const html = renderPanel({
      selectedRecord: null,
      reconciliation: null,
      chronologyItems: [],
    });
    expect(html).toContain('Enter your receipt details on the Check Receipt step');
    expect(html).toContain('No timeline entries added yet');
    expect(html).toContain('Select a reference source record to inspect');
    ['chrono-date', 'chrono-type', 'chrono-amount', 'chrono-lot', 'chrono-ref', 'chrono-summary'].forEach(
      (id) => {
        expect(html, `missing id=${id}`).toContain(`id="${id}"`);
        expect(html, `missing label for=${id}`).toContain(`for="${id}"`);
      }
    );
    expect(html).toContain('<details');
    expect(html).toContain('Area Parking Plan');
  });
});
