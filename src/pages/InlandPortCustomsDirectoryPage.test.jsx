// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import InlandPortCustomsDirectoryPage from './InlandPortCustomsDirectoryPage.jsx';

const renderPage = (props = {}) => render(
  <LanguageProvider>
    <MemoryRouter>
      <InlandPortCustomsDirectoryPage {...props} />
    </MemoryRouter>
  </LanguageProvider>
);

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('InlandPortCustomsDirectoryPage (#6227)', () => {
  it('renders semantic heading, provenance strip, authority separation, and flagged notices', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: /Inland Port Customs Facilitation Service Directory and Notice Tracker/i })).toBeTruthy();
    expect(await screen.findByText(/Private Clearing Agents \(Customs Brokers\)/i)).toBeTruthy();
    expect(screen.getByText(/NOT government customs officers/i)).toBeTruthy();
    expect(screen.getByText(/Broken link flagged/i)).toBeTruthy();
    expect(screen.getByText(/Superseded — do not rely as current/i)).toBeTruthy();
    expect(screen.getAllByText(/Illustrative tracker entry/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Stale-data warning/i)).toBeTruthy();
  });

  it('shows overlapping jurisdiction warning when filtering Delhi-NCR and handles empty state + reset', async () => {
    renderPage();
    await screen.findByText(/ICD Tughlakabad/i);

    fireEvent.change(screen.getByLabelText(/^Jurisdiction$/i), { target: { value: 'delhi-ncr' } });
    expect(screen.getByText(/Overlapping jurisdiction notice/i)).toBeTruthy();
    expect(screen.getByText(/Haryana–NCR Border ICD Catchment/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search ports or service scope/i), { target: { value: 'zzz-no-match' } });
    expect(screen.getByText(/No inland port or facilitation centres match the current filters/i)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Reset filters/i })[0]);
    expect(screen.getByText(/ICD Tughlakabad/i)).toBeTruthy();
  });

  it('supports multilingual glossary switching and search', async () => {
    renderPage();
    await screen.findByText(/Inland Container Depot/i);

    fireEvent.change(screen.getByLabelText(/Glossary language/i), { target: { value: 'hi' } });
    expect(screen.getByText('अंतर्देशीय कंटेनर डिपो')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Glossary language/i), { target: { value: 'ta' } });
    expect(screen.getByText('உள்நாட்டு கொள்கலன் கிடங்கு')).toBeTruthy();
  });

  it('blocks shipment identifiers in enquiry template and produces unsent redacted draft', async () => {
    renderPage();
    await screen.findByText(/Structured Enquiry Preparation Template/i);

    fireEvent.change(screen.getByLabelText(/Jurisdiction \*/i), { target: { value: 'maharashtra-jnch' } });
    fireEvent.change(screen.getByLabelText(/Short factual subject \*/i), { target: { value: 'Check BOE-1234567' } });
    fireEvent.change(screen.getByLabelText(/General procedural question \*/i), {
      target: { value: 'Please clarify TSK verification desk timings for small traders.' },
    });

    expect(screen.getByText(/Sensitive personal or shipment identifier detected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Prepare enquiry draft/i }));
    expect(screen.queryByLabelText(/Editable unsent enquiry draft/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Short factual subject \*/i), { target: { value: 'Confirm TSK counter timings' } });
    fireEvent.click(screen.getByRole('button', { name: /Prepare enquiry draft/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Editable unsent enquiry draft/i).value).toContain('NOT filed, verified, or transmitted');
    });
  });

  it('generates printable checklist preview and invokes window.print safely', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderPage();
    await screen.findByText(/Service Category & Document Preparation Checklists/i);

    fireEvent.click(screen.getByRole('button', { name: /Print contact & document checklist/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/Printable checklist preview/i).value).toContain('PRIVATE CLEARING AGENTS (SEPARATE)');
  });
});
