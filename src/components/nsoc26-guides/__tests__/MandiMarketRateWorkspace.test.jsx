// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import MandiMarketRateWorkspace from '../MandiMarketRateWorkspace.jsx';

const guide = { id: '7884', title: 'Mandi market rate transparency', summary: 'Verify source records.', focus: 'Wholesale market information only.', jurisdictionNote: 'Coverage varies by market.' };
function fillRequired() {
  fireEvent.change(screen.getByLabelText(/State \/ Union Territory/), { target: { value: 'Uttar Pradesh' } });
  fireEvent.change(screen.getByLabelText(/District/), { target: { value: 'Ghaziabad' } });
  fireEvent.change(screen.getByLabelText(/APMC \/ market/), { target: { value: 'Example mandi' } });
  fireEvent.change(screen.getByLabelText(/Commodity/), { target: { value: 'Wheat' } });
  fireEvent.change(screen.getByLabelText(/Published unit/), { target: { value: '₹/quintal' } });
  fireEvent.change(screen.getByLabelText(/Market observation date/), { target: { value: '2026-12-28' } });
  fireEvent.change(screen.getByLabelText(/Portal retrieval date/), { target: { value: '2026-12-30' } });
}
describe('MandiMarketRateWorkspace', () => {
  it('renders official sources and explains that it is not a live feed', () => {
    render(<MandiMarketRateWorkspace guide={guide} />);
    expect(screen.getByRole('heading', { name: /Build a comparable market record/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /AGMARKNET/ }).getAttribute('href')).toContain('agmarknet.gov.in');
    expect(screen.getByText(/does not scrape or invent live prices/i)).toBeTruthy();
  });
  it('requires valid dates and a coherent non-negative price range before adding a record', () => {
    render(<MandiMarketRateWorkspace guide={guide} />);
    fillRequired();
    fireEvent.change(screen.getByLabelText('Minimum price'), { target: { value: '2500' } });
    fireEvent.change(screen.getByLabelText('Modal price'), { target: { value: '2200' } });
    fireEvent.change(screen.getByLabelText('Maximum price'), { target: { value: '2800' } });
    expect(screen.getByRole('button', { name: /Add to comparison/ }).disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('minimum ≤ modal ≤ maximum');
    fireEvent.change(screen.getByLabelText('Modal price'), { target: { value: '2600' } });
    expect(screen.getByRole('button', { name: /Add to comparison/ }).disabled).toBe(false);
  });
  it('adds, filters and removes session records without claiming an official submission', () => {
    render(<MandiMarketRateWorkspace guide={guide} />);
    fillRequired();
    fireEvent.change(screen.getByLabelText('Minimum price'), { target: { value: '2400' } });
    fireEvent.change(screen.getByLabelText('Modal price'), { target: { value: '2500' } });
    fireEvent.change(screen.getByLabelText('Maximum price'), { target: { value: '2600' } });
    fireEvent.click(screen.getByRole('button', { name: /Add to comparison/ }));
    expect(screen.getByText(/not been sent to AGMARKNET/)).toBeTruthy();
    expect(screen.getByText('Wheat · Example mandi')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Remove Wheat at Example mandi/ }));
    expect(screen.queryByText('Wheat · Example mandi')).toBeNull();
  });
  it('keeps the record list empty when a search does not match', () => {
    render(<MandiMarketRateWorkspace guide={guide} />);
    fireEvent.click(screen.getByRole('button', { name: /Show records/ }));
    fireEvent.change(screen.getByLabelText(/Search records/), { target: { value: 'no such crop' } });
    expect(screen.getByText(/No matching session records/)).toBeTruthy();
  });
});
