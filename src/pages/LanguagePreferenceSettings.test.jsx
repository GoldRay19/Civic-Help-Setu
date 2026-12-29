import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import { LANGUAGE_KEY } from '../utils/languagePreference';
import LanguagePreferenceSettings from './LanguagePreferenceSettings';

function renderWithLanguage(code, options = {}) {
  const storage = options.blocked
    ? {
        getItem: () => { throw new Error('SecurityError'); },
        setItem: () => { throw new Error('SecurityError'); },
        removeItem: () => { throw new Error('SecurityError'); },
      }
    : {
        getItem: (key) => key === LANGUAGE_KEY ? code : null,
        setItem: () => {},
        removeItem: () => {},
      };
  vi.stubGlobal('localStorage', storage);
  return renderToStaticMarkup(
    <MemoryRouter>
      <LanguageProvider>
        <LanguagePreferenceSettings />
      </LanguageProvider>
    </MemoryRouter>
  );
}

describe('LanguagePreferenceSettings', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('shows the active language and persisted status', () => {
    const html = renderWithLanguage('hi');
    expect(html).toContain('हिन्दी (Hindi)');
    expect(html).toContain('आपकी भाषा प्राथमिकता इस ब्राउज़र में सहेजी गई है');
    expect(html).toContain('aria-label="इंटरफ़ेस अनुवाद कवरेज"');
    expect(html).toContain('aria-valuenow=');
  });

  it('shows a reset action for non-English preferences', () => {
    const html = renderWithLanguage('bn');
    expect(html).toContain('ইংরেজিতে ফিরুন');
  });

  it('does not show reset when English is the active preference', () => {
    const html = renderWithLanguage('en');
    expect(html).toContain('English (English)');
    expect(html).not.toContain('Reset to English');
  });

  it('explains session-only behavior when browser storage is blocked', () => {
    const html = renderWithLanguage('en', { blocked: true });
    expect(html).toContain('உலாவி சேமிப்பு வசதி இல்லை');
    expect(html).toContain('இந்த அமர்வில் உங்கள் தேர்வு செயல்படும்');
  });

  it.each([
    ['hi', 'भाषा प्राथमिकताएँ'],
    ['bn', 'ভাষার পছন্দ'],
    ['ta', 'மொழி விருப்பங்கள்'],
  ])('renders reviewed locale copy for %s', (code, title) => {
    const html = renderWithLanguage(code);
    expect(html).toContain(title);
    expect(html).not.toContain('Choose interface language');
    expect(html).not.toContain('Only interface labels are translated.');
  });
});


describe('language preference navigation integration', () => {
  it('registers the settings route and exposes it in the global Explore navigation', () => {
    const app = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../components/Navbar.jsx', import.meta.url), 'utf8');
    expect(app).toContain('<Route path="/language-preferences" element={<LanguagePreferenceSettings />} />');
    expect(navbar).toContain("to: '/language-preferences'");
    expect(navbar).toContain("labelKey: 'nav.languagePreferences'");
  });
});
