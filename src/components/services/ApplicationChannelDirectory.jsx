import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ExternalLink, Search, Globe2, CircleHelp } from 'lucide-react';
import { getApplicationChannelDirectory, getChannelDirectorySummary, searchApplicationChannels } from '../../services/applicationChannelDirectory';

const ICONS = { online: Globe2, office: Building2, assisted: Building2, unknown: CircleHelp };

export default function ApplicationChannelDirectory({ services = [] }) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => getApplicationChannelDirectory(services), [services]);
  const filtered = useMemo(() => searchApplicationChannels(groups, query), [groups, query]);
  const summary = getChannelDirectorySummary(groups);

  return (
    <section aria-labelledby="application-channel-directory-title" style={{ margin: '1rem 0', padding: '1rem', border: '1px solid var(--border-main)', borderRadius: '0.85rem', background: 'var(--bg-surface)' }}>
      <details>
        <summary style={{ cursor: 'pointer', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
          <Building2 size={18} aria-hidden="true" />
          <span id="application-channel-directory-title">How can I apply? Application channel directory</span>
          <span style={{ marginLeft: 'auto', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{summary.totalServices} records</span>
        </summary>
        <div style={{ paddingTop: '0.9rem' }}>
          <p style={{ margin: '0 0 0.75rem', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
            Channels are grouped from the application method recorded in each service entry. A missing channel is shown as unknown rather than inferred.
          </p>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.85rem' }}>
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search application channel directory</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search service or category" style={{ flex: 1, minWidth: 0, padding: '0.55rem', border: '1px solid var(--border-main)', borderRadius: '0.45rem' }} />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(230px, 100%), 1fr))', gap: '0.75rem' }}>
            {filtered.map((group) => {
              const Icon = ICONS[group.id] || CircleHelp;
              return (
                <section key={group.id} aria-labelledby={`channel-${group.id}`} style={{ padding: '0.75rem', border: '1px solid var(--border-main)', borderRadius: '0.65rem', minWidth: 0 }}>
                  <h3 id={`channel-${group.id}`} style={{ margin: '0 0 0.55rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
                    <Icon size={16} aria-hidden="true" /> {group.label} <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{group.count}</span>
                  </h3>
                  {group.services.length ? (
                    <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                      {group.services.map((service) => (
                        <li key={service.id} style={{ marginBottom: '0.5rem' }}>
                          <a href={`/services/${encodeURIComponent(service.id)}`}>{service.name}</a>
                          <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{service.category}</span>
                          {service.officialLinks.map((link) => (
                            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.75rem', marginRight: '0.5rem' }}>
                              {link.label} <ExternalLink size={11} aria-hidden="true" />
                            </a>
                          ))}
                        </li>
                      ))}
                    </ul>
                  ) : <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>No matching services in this group.</p>}
                </section>
              );
            })}
          </div>
          {!filtered.length && <p role="status">No application channel entries match “{query}”.</p>}
          <p style={{ margin: '0.8rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {summary.missingChannel} service record(s) do not currently specify an application channel. Confirm details with the linked authority before visiting or applying.
          </p>
        </div>
      </details>
      <p style={{ margin: '0.7rem 0 0', paddingTop: '0.6rem', borderTop: '1px solid var(--border-main)', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
        Portal unavailable or under maintenance?{' '}
        <Link to="/portal-outage-directory" style={{ fontWeight: 700 }}>
          Open Official Portal Outage Notice &amp; Alternate Service Channel Directory
        </Link>{' '}
        to check source-verified advisories, freshness flags, and authorized offline or backup channels.
      </p>
    </section>
  );
}
