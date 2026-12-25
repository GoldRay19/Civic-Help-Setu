// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import MarketAuctionTransparencyPage from './MarketAuctionTransparencyPage.jsx';

const renderPage = () => render(
  <LanguageProvider>
    <MemoryRouter>
      <MarketAuctionTransparencyPage />
    </MemoryRouter>
  </LanguageProvider>
);

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('MarketAuctionTransparencyPage (#4342)', () => {
  it('shows official source scope and does not invent state market records', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /Agricultural Market Auction and Trader Licence Transparency Monitor/i })).toBeTruthy();
    expect(screen.getByText(/no verified state\/local auction notices, fee schedules, or trader registers/i)).toBeTruthy();
    expect(screen.getByText(/does not establish the fee for a state trader licence/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open AGMARKNET/i }).getAttribute('href')).toBe('https://agmarknet.gov.in/');
    expect(screen.getByRole('link', { name: /Open official e-NAM trader information/i }).getAttribute('href')).toContain('enam.gov.in');
  });

  it('shows an honest empty state and supports one-step filter reset', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Search records and sources'), { target: { value: 'no such market record' } });
    expect(screen.getByText(/No verified records match these filters/).getAttribute('role')).toBe('status');
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/e-NAM registration fee statement/i).length).toBeGreaterThan(0);
  });

  it('validates the private summary flow and labels it as user-controlled and unsent', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Build and review summary/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Select an Indian State or Union Territory/);

    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), { target: { value: 'Karnataka' } });
    fireEvent.change(screen.getByLabelText(/Short factual notes/i), { target: { value: 'Published notice date needs clarification.' } });
    fireEvent.click(screen.getByRole('button', { name: /Build and review summary/i }));

    const summary = screen.getByLabelText(/Review and edit before printing or downloading/i);
    expect(summary.value).toContain('not been filed, verified, or sent');
    expect(summary.value).toContain('last verified: 2026-12-25');
    expect(screen.getByText(/Draft ready for your review. Nothing was sent./i)).toBeTruthy();
  });
});
