import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/school-fee-receipt-dispute-workspace.js';
import SchoolFeeReceiptDisputeWorkspace from './SchoolFeeReceiptDisputeWorkspace.jsx';

describe('SchoolFeeReceiptDisputeWorkspace SSR & route contract (#6094)', () => {
  it('registers a valid unique auto-discovered Learn route without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('school-fee-receipt-dispute-workspace');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders non-official disclaimer, official HTTPS link, and redacted export preview on SSR', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolFeeReceiptDisputeWorkspace
          initialTab="export"
          initialReceipt={{
            receiptRef: 'RCPT-SENSITIVE-8888',
            receiptDate: '2026-07-10',
            schoolLabel: 'Fictional Public School',
            campusLabel: 'Main Wing',
            gradeLabel: 'Class 7',
            paymentMode: 'Online',
            partialPaymentINR: 0,
            receiptItems: [{ id: 'i1', headName: 'Tuition Fee', amountINR: 18500 }],
            evidenceNotes: 'Aadhaar 1234 5678 9012 phone 9876543210',
          }}
        />
      </MemoryRouter>,
    );

    expect(html).toContain(
      'School Fee Receipt Dispute &amp; Published Fee Order Comparison Workspace',
    );
    expect(html).toContain('Not a Government Authority');
    const previewMatch = html.match(/<pre[^>]*data-testid="export-preview"[^>]*>([\s\S]*?)<\/pre>/);
    expect(previewMatch).not.toBeNull();
    expect(previewMatch[1]).toContain('NOT OFFICIAL CASE STATUS');
    expect(previewMatch[1]).not.toContain('RCPT-SENSITIVE-8888');
    expect(previewMatch[1]).not.toContain('1234 5678 9012');
    expect(previewMatch[1]).not.toContain('9876543210');
  });

  it('renders every workflow tab and offline/conflict/stale guardrails cleanly on SSR', () => {
    const overview = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolFeeReceiptDisputeWorkspace initialTab="overview" initialJurisdiction="IN-UP" />
      </MemoryRouter>,
    );
    expect(overview).toContain('Plain-Language Glossary');
    expect(overview).toContain('https://madhyamikshiksha.upsdc.gov.in');
    expect(overview).toContain('/learn/public-school-scholarship-fee-waiver-comparison');

    const orders = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolFeeReceiptDisputeWorkspace initialTab="orders" initialJurisdiction="IN-MH" />
      </MemoryRouter>,
    );
    expect(orders).toContain('Conflicting circulars flagged');
    expect(orders).toContain('Submit Public Fee Order Record');

    const compare = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolFeeReceiptDisputeWorkspace initialTab="compare" initialJurisdiction="IN-MH" initialOffline />
      </MemoryRouter>,
    );
    expect(compare).toContain('Offline mode');
    expect(compare).toContain('Side-by-Side Conflict Notice');

    const evidence = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolFeeReceiptDisputeWorkspace initialTab="evidence" initialJurisdiction="IN-DL" />
      </MemoryRouter>,
    );
    expect(evidence).toContain('Directorate of Education (DoE)');
    expect(evidence).toContain('Dated Evidence Chronology');

    const review = renderToStaticMarkup(
      <MemoryRouter>
        <SchoolFeeReceiptDisputeWorkspace initialTab="review" initialActorRole="citizen" />
      </MemoryRouter>,
    );
    expect(review).toContain('Only reviewer, moderator, or admin roles');
    expect(review).toContain('Audit Trail');
  });
});
