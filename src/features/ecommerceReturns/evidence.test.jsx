// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect } from 'vitest';
import routes from '../../learn/routes/ecommerce-evidence-builder';
import { blankCase, packet, reviewCase, shipment } from './evidence';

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
  expect(packet(d)).toContain('Effective 2020-07-23');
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
