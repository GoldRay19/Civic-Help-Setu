// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect } from 'vitest';
import routes from '../../learn/routes/ecommerce-evidence-builder';
import { blankCase, packet, reviewCase, shipment, sources } from './evidence';

const order = { ...blankCase(), ordered: '2024-02-29', seller: 'Seller A', platform: 'Shop B' };
it('reconciles partial seller refunds to the paisa without counting chargebacks', () => {
  const d = { ...order, paid: '200.10', refund: '99.99', dispute: 'Provisional credit' };
  const result = packet(d);
  expect(result).toContain('₹100.11');
  expect(result).toContain('duplicate recovery');
  expect(result).toContain('Issuer dispute correspondence');
  expect(packet({ ...d, refund: '201' })).toBe('');
  expect(packet({ ...d, refund: '-1' })).toBe('');
});
it('keeps disputed proof and delivery status separate across split shipments', () => {
  const result = reviewCase({
    ...order,
    shipments: [
      { ...shipment(), status: 'Delivered' },
      { ...shipment(), status: 'Delivery disputed' },
    ],
  });
  expect(result.missing).toContain('Parcel 2 · delivery scan and response to proof request');
  expect(result.missing.join()).not.toContain('Parcel 1 · delivery scan');
  expect(result.tips.join()).toContain('Reconcile each parcel');
});
it('handles gift purchases and cancellations without assuming entitlement', () => {
  const d = {
    ...order,
    gift: true,
    issue: 'Cancelled order',
    cancelled: '2024-03-02',
    remedy: 'Refund',
  };
  expect(packet(d)).toContain('Gift return terms');
  expect(packet(d)).toContain('Cancellation confirmation');
  expect(packet(d)).toContain('No outcome is assumed');
  expect(packet({ ...d, cancelled: '2024-02-28' })).toBe('');
});
it('rejects contradictory dates and orders contacts chronologically', () => {
  const contacts = ['2024-03-08', '2024-03-02'].map((date) => ({
    date,
    role: 'payment',
    note: 'test',
  }));
  const text = packet({ ...order, contacts });
  expect(text.indexOf('2024-03-02')).toBeLessThan(text.indexOf('2024-03-08'));
  for (const patch of [
    { ordered: '2023-02-29' },
    { shipments: [{ ...shipment(), date: '2024-02-01' }] },
    { contacts: [{ ...contacts[0], date: '2023-01-01' }] },
    { credited: '2024-02-01', refund: '1' },
    { dispute: 'Open dispute', disputeDate: '2099-01-01' },
  ]) {
    expect(packet({ ...order, ...patch })).toBe('');
  }
});
it('omits every free text field by default, even for pasted private identifiers', () => {
  const secret = '12 Private Street 9876543210 TXN99883';
  const d = {
    ...order,
    seller: secret,
    platform: secret,
    carrier: secret,
    payment: secret,
    suffix: 'A7B9',
    shipments: [{ ...shipment(), item: secret }],
    contacts: [{ date: '2024-03-02', role: 'seller', note: secret }],
  };
  expect(packet(d)).not.toMatch(/Private Street|9876543210|TXN99883|A7B9/);
  expect(packet(d, false, true)).toContain('••••A7B9');
  expect(packet(d, true, false)).not.toContain('A7B9');
  expect(packet(d)).toContain('Effective date: 2020-07-23');
  expect(packet(d)).toContain('Last verified: 2026-12-26');
});
it('masks phone, email, and long reference patterns when reviewed text is included', () => {
  const d = {
    ...order,
    itemDescription: 'Lamp; call +91 98765 43210; mail buyer@example.test; refs TXN99883 and A12345',
  };
  const text = packet(d, true);
  expect(text).toContain('[phone or number redacted]');
  expect(text).toContain('[email redacted]');
  expect(text).toContain('[reference redacted]');
  expect(text).not.toContain('98765');
  expect(text).not.toContain('buyer@example.test');
  expect(text).not.toContain('TXN99883');
  expect(text).not.toContain('A12345');
});
it('keeps multiple remedy channels and all consumer-reported dates in a neutral chronology', () => {
  const d = {
    ...order,
    itemDescription: 'Headphones',
    issue: 'Cancelled order',
    cancelled: '2024-03-02',
    remedy: 'Replacement',
    shipments: [
      { ...shipment(), status: 'Delivered', date: '2024-03-05', item: 'Headphones' },
      { ...shipment(), status: 'In transit', date: '2024-03-06', item: 'Replacement parcel' },
    ],
    contacts: [{ date: '2024-03-07', role: 'platform', note: 'Replacement promised' }],
    dispute: 'Open dispute',
    disputeDate: '2024-03-08',
  };
  const text = packet(d);
  expect(text).toContain('2024-03-02 · Cancellation recorded');
  expect(text).toContain('2024-03-05 · Parcel 1 · Delivered');
  expect(text).toContain('2024-03-06 · Parcel 2 · In transit');
  expect(text).toContain('2024-03-07 · Communication 1 · Marketplace');
  expect(text).toContain('2024-03-08 · Payment dispute · Open dispute');
  expect(text).toContain('does not establish fault or an amount owed');
  expect(text).toContain(
    'Responsibility may differ among the seller, marketplace, logistics provider and payment intermediary',
  );
});
it('calls out delivery proof contradictions and missing order-specific evidence', () => {
  const result = reviewCase({
    ...order,
    issue: 'Missing order',
    shipments: [{ ...shipment(), status: 'Delivered', date: '2024-03-05' }],
  });
  expect(result.documents).toContain('Order tracking or non-delivery status');
  expect(result.tips.join(' ')).toContain('marked delivered while the order is reported missing');
  expect(result.missing).toContain('Order tracking or non-delivery status');
});
it('records official source provenance and distinguishes rules from service information', () => {
  expect(sources).toHaveLength(4);
  for (const source of sources) {
    expect(source.issuingAuthority).toBeTruthy();
    expect(source.jurisdiction).toContain('India');
    expect(source.lastVerified).toBe('2026-12-26');
    expect(source.url).toMatch(/^https:\/\//);
  }
  expect(
    sources.find((source) => source.id === 'national-consumer-helpline').effectiveDate,
  ).toBeNull();
  expect(
    sources.find((source) => source.id === 'consumer-ecommerce-rules-2020').recordType,
  ).toBe('Binding rules');
});
it('integrates the route, resets consent after edits and clears local details', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { default: Builder } = await routes[0].load();
  const host = document.createElement('div');
  const root = createRoot(host);
  const button = (name) => [...host.querySelectorAll('button')].find((b) => b.textContent === name);
  try {
    act(() =>
      root.render(
        <MemoryRouter>
          <Builder />
        </MemoryRouter>,
      ),
    );
    expect(host.textContent).toContain('Department of Consumer Affairs, Government of India');
    expect(host.textContent).toContain('Effective: 2020-07-23');
    expect(host.textContent).toContain('Last verified: 2026-12-26');
    expect(host.textContent).toContain('District up to ₹50 lakh');
    const date = host.querySelector('input[type=date]');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
        date,
        order.ordered,
      );
      date.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.querySelector('textarea[readonly]').value).toContain('Order placed');
    const approve = [...host.querySelectorAll('input[type=checkbox]')].at(-1);
    act(() => approve.click());
    expect(button('Download text summary').disabled).toBe(false);
    act(() => button('Add split shipment').click());
    expect(button('Download text summary').disabled).toBe(true);
    expect(host.textContent).toContain('Parcel 2');
    act(() => button('Clear worksheet').click());
    expect(date.value).toBe('');
    expect(host.querySelector('input[type=file]')).toBeNull();
  } finally {
    act(() => root.unmount());
  }
});
