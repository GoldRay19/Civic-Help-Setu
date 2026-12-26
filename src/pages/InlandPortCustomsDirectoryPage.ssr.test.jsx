import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import InlandPortCustomsDirectoryPage from './InlandPortCustomsDirectoryPage.jsx';

describe('InlandPortCustomsDirectoryPage SSR smoke (#6227)', () => {
  it('renders semantic page structure without window/document errors', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider>
        <MemoryRouter>
          <InlandPortCustomsDirectoryPage />
        </MemoryRouter>
      </LanguageProvider>
    );

    expect(html).toContain('Inland Port Customs Facilitation Service Directory and Notice Tracker');
    expect(html).toContain('Private Clearing Agents (Customs Brokers)');
    expect(html).toContain('Multilingual Trade Terminology Glossary');
    expect(html).toContain('Structured Enquiry Preparation Template');
    expect(html).toContain('Data Provenance, Editorial Review &amp; Maintenance');
    expect(html).toContain('Loading inland port customs directory');
    expect(html).toContain('Print contact &amp; document checklist');
  });
});
