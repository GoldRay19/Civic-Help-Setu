// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import AgriculturalProcurementDisputePage from './AgriculturalProcurementDisputePage.jsx';

const renderPage = () => render(
  <LanguageProvider>
    <MemoryRouter><AgriculturalProcurementDisputePage /></MemoryRouter>
  </LanguageProvider>
);

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('AgriculturalProcurementDisputePage (#4341)', () => {
  it('shows scoped official sources, dates, and the FCI notice limitation', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /Agricultural Procurement Weighment, Quality Deduction and Payment Dispute Builder/i })).toBeTruthy();
    expect(screen.getByText(/not a farmer\/MSP procurement route/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), { target: { value: 'Karnataka' } });
    expect(screen.getByText(/No state-specific grievance route is verified/i)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Open original source/i }).length).toBeGreaterThan(0);
  });

  it('filters source records and supports reset after an empty result', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Search sources'), { target: { value: 'no matching source' } });
    expect(screen.getByText(/No source matches these filters/).getAttribute('role')).toBe('status');
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByRole('link', { name: /Open original source/i }).length).toBeGreaterThan(1);
  });

  it('validates, tracks events and prepares an unsent summary with sourced guidance', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Prepare and review summary/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Select an Indian State or Union Territory/);
    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), { target: { value: 'Karnataka' } });
    fireEvent.change(screen.getByLabelText(/Transaction channel/i), { target: { value: 'public-procurement' } });
    fireEvent.change(screen.getByLabelText(/Short factual notes/i), { target: { value: 'The record shows a payment date for review.' } });
    fireEvent.change(screen.getByLabelText(/Event date/i), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText(/Factual event note/i), { target: { value: 'Payment record checked.' } });
    fireEvent.click(screen.getByRole('button', { name: /Add timeline event/i }));
    expect(screen.getByText(/Payment record checked/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Prepare and review summary/i }));
    const summary = screen.getByLabelText(/Review and edit before downloading/i);
    expect(summary.value).toContain('has not been filed, verified, or sent');
    expect(summary.value).toContain('CPGRAMS public grievance portal');
    expect(screen.getByText(/Summary prepared for your review. Nothing was sent./i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Mark that I contacted an authority/i }));
    expect(screen.getByText(/You marked an external contact as made/)).toBeTruthy();
    expect(localStorage.getItem('agri-procurement-dispute')).toBeNull();
  });
});
