import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, HelpCircle } from 'lucide-react';
import { FAQ_DATABASE } from '../data/faq_database.js';

const FAQ_ENTRIES = Array.isArray(FAQ_DATABASE)
  ? FAQ_DATABASE.filter((entry) => entry && typeof entry.title === 'string' && typeof entry.summary === 'string')
  : [];

export default function FAQPage() {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return FAQ_ENTRIES.slice(0, 80);
    return FAQ_ENTRIES.filter((entry) => {
      const searchable = [
        entry.title,
        entry.summary,
        ...(Array.isArray(entry.keywords) ? entry.keywords : []),
        ...(Array.isArray(entry.suggestions) ? entry.suggestions : []),
      ].join(' ').toLowerCase();
      return searchable.includes(normalized);
    }).slice(0, 80);
  }, [query]);

  return (
    <main className="section container" style={{ maxWidth: '980px', paddingBottom: '5rem' }}>
      <header style={{ marginBottom: '1.75rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '.5rem', color: 'var(--accent-main)', fontWeight: 700 }}>
          <HelpCircle size={18} aria-hidden="true" /> PUBLIC HELP CENTRE
        </div>
        <h1 style={{ margin: '.5rem 0', color: 'var(--text-primary)' }}>Frequently Asked Questions</h1>
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Search common civic-service questions and use the official department links in each relevant service guide to verify current requirements.
        </p>
      </header>
      <label htmlFor="faq-page-search" style={{ display: 'block', fontWeight: 650, marginBottom: '.5rem' }}>Search questions</label>
      <div style={{ position: 'relative', marginBottom: '1.25rem' }}>
        <Search size={18} aria-hidden="true" style={{ position: 'absolute', left: '.8rem', top: '.85rem', color: 'var(--text-tertiary)' }} />
        <input id="faq-page-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by service, document or topic" style={{ width: '100%', minHeight: '3rem', padding: '.7rem .9rem .7rem 2.6rem', border: '1px solid var(--border-main)', borderRadius: '.7rem', background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
      </div>
      <p role="status" aria-live="polite" style={{ color: 'var(--text-secondary)', fontSize: '.85rem' }}>{filtered.length} questions shown</p>
      {filtered.length ? (
        <div style={{ display: 'grid', gap: '.85rem' }}>
          {filtered.map((entry, index) => (
            <details key={entry.title + index} className="card" style={{ padding: '1rem 1.15rem', border: '1px solid var(--border-main)' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.5 }}>{entry.title}</summary>
              <p style={{ margin: '.8rem 0 0', color: 'var(--text-secondary)', lineHeight: 1.65 }}>{entry.summary}</p>
              {Array.isArray(entry.suggestions) && entry.suggestions.length > 0 && (
                <ul style={{ marginTop: '.6rem', paddingLeft: '1.2rem', color: 'var(--text-secondary)' }}>
                  {entry.suggestions.slice(0, 4).map((suggestion) => <li key={suggestion}>{suggestion}</li>)}
                </ul>
              )}
            </details>
          ))}
        </div>
      ) : (
        <section className="card" role="status" style={{ padding: '1.5rem', textAlign: 'center' }}>
          <h2>No matching questions</h2>
          <p>Try a shorter search, or browse the <Link to="/services">service directory</Link>.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>Clear search</button>
        </section>
      )}
      <p style={{ marginTop: '1.5rem', color: 'var(--text-secondary)', fontSize: '.82rem' }}>
        FAQ entries are general preparation information and may not reflect a current application decision, fee or local procedure.
      </p>
    </main>
  );
}
