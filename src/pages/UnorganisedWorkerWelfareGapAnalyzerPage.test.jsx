// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../context/LanguageContext';
import { LANGUAGE_KEY } from '../utils/languagePreference';
import { MemoryRouter } from 'react-router-dom';
import UnorganisedWorkerWelfareGapAnalyzerPage from './UnorganisedWorkerWelfareGapAnalyzerPage';

const renderPage = () => render(
  <LanguageProvider>
    <MemoryRouter>
      <UnorganisedWorkerWelfareGapAnalyzerPage />
    </MemoryRouter>
  </LanguageProvider>
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.localStorage.removeItem(LANGUAGE_KEY);
});

describe('UnorganisedWorkerWelfareGapAnalyzerPage', () => {
  it('renders the privacy warning, broad selectors, and official source provenance', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /Unorganised Worker Registration and Benefit Gap Analyzer/i })).toBeTruthy();
    expect(screen.getByLabelText(/Broad work category/i)).toBeTruthy();
    expect(screen.getByLabelText(/Current State \/ Union Territory/i)).toBeTruthy();
    expect(screen.getByText(/Do not enter names, Aadhaar numbers, OTPs/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /e-Shram objectives/i }).getAttribute('href')).toBe('https://eshram.gov.in/e-shram-objectives');
  });

  it('shows the state route as unverified and the migration caution', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/Broad work category/i), { target: { value: 'home-based' } });
    fireEvent.change(screen.getByLabelText(/Current State \/ Union Territory/i), { target: { value: 'Kerala' } });
    fireEvent.change(screen.getByLabelText(/Prior State \/ UT/i), { target: { value: 'Tamil Nadu' } });
    expect(screen.getByText(/No State\/UT board or welfare-enrolment source has been verified/i)).toBeTruthy();
    expect(screen.getByText(/does not establish that a registration or benefit transfers/i)).toBeTruthy();
    expect(screen.getByText(/State\/UT record checked: 2026-12-24/i)).toBeTruthy();
  });

  it('allows local evidence-category checks without uploading records', () => {
    renderPage();
    const checkbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(screen.queryByLabelText(/upload/i)).toBeNull();
  });

  it('shows reviewed Hindi interface labels and explains that source records remain in English', () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'hi');
    renderPage();
    expect(screen.getByRole('heading', { name: /असंगठित श्रमिक पंजीकरण और लाभ-अंतर विश्लेषक/i })).toBeTruthy();
    expect(screen.getByText(/स्रोतों के शीर्षक और विवरण अंग्रेज़ी में रखे गए हैं/i)).toBeTruthy();
  });

  it('creates only a user-requested plain-text preparation download', () => {
    vi.useFakeTimers();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const createObjectURL = vi.fn(() => 'blob:test-summary');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    renderPage();
    fireEvent.change(screen.getByLabelText(/Broad work category/i), { target: { value: 'domestic' } });
    fireEvent.click(screen.getByText('Download preparation summary', { selector: 'button' }));
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('status').at(-1).textContent).toContain('A preparation summary was downloaded.');
    vi.runAllTimers();
    click.mockRestore();
  });
});
