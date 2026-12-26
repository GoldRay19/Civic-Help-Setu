// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TenantDepositRouteGuide from './TenantDepositRouteGuide';

afterEach(cleanup);

describe('tenant deposit route guide', () => {
  it('shows official sources and exports only the reviewed letter on request', () => {
    const download = vi.fn();
    const changeAgreement = vi.fn();
    render(<TenantDepositRouteGuide state="Tamil Nadu" district="Chennai" agreement={null} arrangement="unknown" onArrangementChange={() => {}} onAgreementChange={changeAgreement} onDownload={download} />);
    expect(screen.getByRole('link', { name: /Tamil Nadu Rent Authority/ })).toBeTruthy();
    expect(screen.getByText('Verified Official Source')).toBeTruthy();
    expect(screen.getAllByText('General Guidance').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: /National Consumer Helpline/ })).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Written agreement or registration/), { target: { value: 'no' } });
    expect(changeAgreement).toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByText('Prepare letter'));
    fireEvent.change(screen.getByLabelText('Review and edit letter'), { target: { value: 'Please send the deposit statement.' } });
    expect(download).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Download reviewed letter'));
    expect(download).toHaveBeenCalledWith('Please send the deposit statement.');
  });

  it('shows unknown coverage without inventing a local authority', () => {
    render(<TenantDepositRouteGuide state="Assam" agreement={false} arrangement="unknown" onArrangementChange={() => {}} onAgreementChange={() => {}} onDownload={() => {}} />);
    expect(screen.getByText(/Local rent-law coverage is unknown/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Tamil Nadu Rent Authority/ })).toBeNull();
  });
});
