// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ConstructionWasteDirectory from './ConstructionWasteDirectory.jsx';

describe('ConstructionWasteDirectory permission navigator (#7821)', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('shows official rule dates, roles, unavailable provider and fee states', () => {
    render(<ConstructionWasteDirectory />);
    expect(screen.getByRole('heading', { name: /Permission, collection and complaint guide/i })).toBeTruthy();
    expect(screen.getByText(/no current, authority-confirmed C&D pickup provider/i)).toBeTruthy();
    expect(screen.getByText(/No current local fee schedule is confirmed here/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Environment \(Construction and Demolition\) Waste Management Rules, 2025/i })).toBeTruthy();
    expect(screen.getByText(/Bulk waste generators and project producers/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /How to request collection/i })).toBeTruthy();
    expect(screen.getAllByRole('status').some((node) => node.textContent.includes('no current, authority-confirmed C&D pickup provider'))).toBe(true);
  });

  it('warns when a locality falls outside the selected authority boundary', () => {
    render(<ConstructionWasteDirectory />);
    fireEvent.change(screen.getByLabelText(/Select the local authority or service area/i), { target: { value: 'mumbai-mcgm' } });
    fireEvent.change(screen.getByLabelText(/Check a city or locality against this area/i), { target: { value: 'Delhi' } });
    expect(screen.getAllByRole('status').some((node) => node.textContent.includes('matches another catalogued area'))).toBe(true);
  });

  it('keeps an unlisted municipality unresolved', () => {
    render(<ConstructionWasteDirectory />);
    fireEvent.change(screen.getByLabelText(/Check a city or locality against this area/i), { target: { value: 'Unlisted municipal ward' } });
    expect(screen.getAllByRole('status').some((node) => node.textContent.includes('not mapped in the catalog'))).toBe(true);
  });
});
