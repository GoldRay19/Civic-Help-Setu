/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Page from './HospitalBiomedicalWasteDisclosure.jsx';
import route from '../../learn/routes/hospital-biomedical-waste-disclosure.js';

describe('hospital disclosure page', () => {
  it('renders accessible source links and explicit expiry on the registered route', () => {
    const html = renderToStaticMarkup(<Page today="2026-12-29" />);
    expect(route[0].path).toBe('hospital-biomedical-waste-disclosure');
    expect(html).toContain('Expired authorization');
    expect(html).toContain('scope="col"');
    expect(html).toContain('Reviewed 2026-12-29');
    expect(html).toContain('does not certify compliance');
  });
  it('filters and compares records and keeps observations separate', () => {
    render(<Page today="2026-12-29" />);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'Chandigarh' } });
    expect(screen.getByRole('status').textContent).toContain('1 records');
    fireEvent.click(screen.getByText('Mark first visible record for review'));
    expect(screen.getByText(/Review source link · gmch-auth-v1/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('First record'), { target: { value: 'bjrmh-auth-v1' } });
    fireEvent.change(screen.getByLabelText('Second record'), { target: { value: 'gmch-auth-v1' } });
    expect(screen.getByText(/effectiveTo —/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'no result' } });
    expect(screen.getByText('Export visible evidence bundle').disabled).toBe(true);
  });
});
