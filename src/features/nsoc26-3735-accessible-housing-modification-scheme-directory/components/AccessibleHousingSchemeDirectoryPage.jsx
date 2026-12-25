/**
 * src/features/nsoc26-3735-accessible-housing-modification-scheme-directory/components/AccessibleHousingSchemeDirectoryPage.jsx
 *
 * Main page for the Accessible Housing Modification and Home-Retrofit Assistance
 * Scheme Directory (#3735).
 *
 * Citizens can view verified government schemes for accessible housing modifications
 * (ramps, accessible toilets, handrails, doorway changes, etc.).
 * Admins can also manage entries (add, edit, publish, withdraw, delete).
 *
 * Design notes
 * - Verified official facts are clearly separated from user-provided information.
 * - Sensitive information is not exposed in public views or analytics.
 * - Users can understand where information came from and when it was last verified.
 * - Accessible mobile-first UI with keyboard support and screen-reader semantics.
 * - Status labels clearly indicate active, expired, paused, unavailable, unverified.
 * - Never conflates PMAY housing allocation with retrofit funding.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOptionalAuth } from '../../context/AuthContext';
import {
  loadSchemeDirectory,
  saveSchemeDirectory,
  listPublicSchemes,
  listAllSchemes,
} from '../../features/nsoc26-3735-accessible-housing-modification-scheme-directory/services/accessibleHousingSchemeDirectoryService.js';

const EMPTY_FORM = {
  name: '', authority: '', modificationType: '', eligibleApplicants: [],
  propertyTenure: '', approvedWorks: [], inspectionRequired: false,
  inspectionDescription: '', reimbursementProcess: '', effectiveDate: '',
  lastVerifiedAt: '', sourceUrl: '', jurisdiction: '', isActive: true,
};

const MODIFICATION_TYPES = [
  { value: 'ramp', label: 'Ramp' },
  { value: 'accessible-toilet', label: 'Accessible toilet' },
  { value: 'handrail', label: 'Handrail' },
  { value: 'doorway', label: 'Doorway modification' },
  { value: 'widening', label: 'Width widening' },
  { value: 'bathroom-adaptation', label: 'Bathroom adaptation' },
  { value: 'kitchen-adaptation', label: 'Kitchen adaptation' },
  { value: 'other', label: 'Other' },
];

const TENURE_TYPES = [
  { value: 'owners', label: 'Home owners' },
  { value: 'renters', label: 'Renters' },
  { value: 'both', label: 'Both' },
  { value: 'specific-conditions', label: 'Specific conditions apply' },
  { value: 'all', label: 'All' },
];

const panel = { padding: '1.25rem', marginBottom: '1.25rem' };
const smallBtn = { padding: '0.5rem 1rem', minHeight: '44px', fontSize: '0.9rem' };
const badgeStyle = (color) => ({
  display: 'inline-block', padding: '0.15rem 0.55rem', borderRadius: '999px', fontSize: '0.78rem',
  border: `1px solid ${color}`, color: 'var(--text-primary)',
});

const verificationBadge = (status) => (
  <span style={badgeStyle('#60a5fa')}> {status} </span>
);

function statusBadge(status) {
  const colorMap = {
    active: '#10b981',
    expired: '#f59e0b',
    paused: '#8b5cf6',
    unavailable: '#6b7280',
    unverified: '#f87171',
  };
  return (
    <span style={statusBadgeColor(status)}> {status} </span>
  );
}

function statusBadgeColor(status) {
  const colorMap = {
    active: '#10b981',
    expired: '#f59e0b',
    paused: '#8b5cf6',
    unavailable: '#6b7280',
    unverified: '#f87171',
  };
  return colorMap[status] || '#6b7281';
}

export default function AccessibleHousingSchemeDirectoryPage({ actor: actorProp }) {
  const auth = useOptionalAuth();
  const actor = actorProp !== undefined ? actorProp : auth?.user || undefined;
  const isEditor = actor && actor.role === 'admin';

  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [state, setState] = useState(null);
  const [queryModType, setQueryModType] = useState('');
  const [queryAuthority, setQueryAuthority] = useState('');
  const [queryJurisdiction, setQueryJurisdiction] = useState('');
  const [queryEligible, setQueryEligible] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState({ kind: '', text: '' });

  const load = useCallback(() => {
    setStatus('loading');
    setLoadError('');
    try {
      const loaded = loadSchemeDirectory();
      setState(loaded);
      setStatus('ready');
    } catch (err) {
      setLoadError(err?.message || 'The directory could not be loaded.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const publicSchemes = useMemo(
    () => (state ? listPublicSchemes(state, {
      modificationType: queryModType || undefined,
      authority: queryAuthority || undefined,
      jurisdiction: queryJurisdiction || undefined,
      now: new Date(),
    }) : []),
    [state, queryModType, queryAuthority, queryJurisdiction],
  );

  const allSchemes = useMemo(
    () => (state ? listAllSchemes(state, {
      modificationType: queryModType || undefined,
      authority: queryAuthority || undefined,
      jurisdiction: queryJurisdiction || undefined,
      now: new Date(),
    }) : []),
    [state, queryModType, queryAuthority, queryJurisdiction],
  );

  const run = (fn, successText) => {
    setMessage({ kind: '', text: '' });
    try {
      const result = fn();
      saveSchemeDirectory(result.state);
      setState(result.state);
      setMessage({ kind: 'success', text: successText });
      return true;
    } catch (err) {
      setFieldErrors(Object.fromEntries((err?.details || []).filter((d) => d.field && d.message !== 'Duplicate').map((d) => [d.field, d.message])));
      setMessage({ kind: 'error', text: err?.message || 'The change could not be saved.' });
      return false;
    }
  };

  const onFormChange = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const onSubmit = (e) => {
    e.preventDefault();
    setFieldErrors({});
    const ok = isEditor
      ? run(() => createScheme(state, form, { actor }), 'Scheme saved as draft. Publish when ready.')
      : null;
    if (ok) {
      setForm(EMPTY_FORM);
      setEditingId(null);
    }
  };

  const startEdit = (rec) => {
    setEditingId(rec.id);
    setFieldErrors({});
    setForm(Object.fromEntries(Object.keys(EMPTY_FORM).map((k) => [k, rec[k] || EMPTY_FORM[k]])));
    document.getElementById('pcd-editor')?.scrollIntoView?.({ block: 'start' });
  };

  // Helper to format dates for display
  const formatDate = (dateStr) => {
    if (!dateStr) return 'Not set';
    try {
      return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <main className="section" aria-labelledby="ph-heading">
      <div className="container" style={{ maxWidth: '1120px', margin: '0 auto' }}>
        <header className="glass-panel" style={panel}>
          <h1 id="ph-heading" style={{ margin: 0, fontSize: '1.65rem' }}>
            Accessible Housing Modification and Home-Retrofit Assistance Scheme Directory
          </h1>
          <p style={{ margin: '0.4rem 0 0', color: 'var(--text-secondary)' }}>
            Verified government grants, subsidies and local-body support funding accessibility modifications
            (ramps, accessible toilets, handrails, doorway changes and other approved works).
          </p>
          <p style={{ margin: '0.5rem 0 0' }}>
            <Link to="/services" style={{ color: 'var(--accent-main)' }}>Back to service guides</Link>
          </p>
        </header>

        {status === 'loading' && (
          <p role="status" aria-live="polite" className="glass-panel" style={panel}>
            Loading the directory...
          </p>
        )}

        {status === 'error' && (
          <div role="alert" className="glass-panel" style={{ ...panel, borderLeft: '4px solid #ef4444' }}>
            <p style={{ margin: '0 0 0.75rem' }}>{loadError}</p>
            <button type="button" className="btn btn-primary" style={smallBtn} onClick={load}>Try again</button>
          </div>
        )}

        {status === 'ready' && (
          <>
            {/* Search and Filters Section */}
            <section className="glass-panel" style={panel} aria-labelledby="search-filters-heading">
              <h2 id="search-filters-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Search and Filter Schemes
              </h2>
              <div style={{ display: 'grid', gap: '0.8rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))' }}>
                <div>
                  <label htmlFor="mod-type-q" style={{ display: 'block', fontWeight: 600 }}>
                    Modification type
                  </label>
                  <select
                    id="mod-type-q"
                    className="input-field"
                    value={queryModType}
                    onChange={(e) => setQueryModType(e.target.value)}
                    autoComplete="off"
                  >
                    <option value="">All modification types</option>
                    {MODIFICATION_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="auth-q" style={{ display: 'block', fontWeight: 600 }}>
                    Authority
                  </label>
                  <input
                    id="auth-q"
                    type="text"
                    className="input-field"
                    value={queryAuthority}
                    onChange={(e) => setQueryAuthority(e.target.value)}
                    autoComplete="off"
                    placeholder="e.g. Ministry of Social Justice"
                  />
                </div>
                <div>
                  <label htmlFor="jurs-q" style={{ display: 'block', fontWeight: 600 }}>
                    Jurisdiction
                  </label>
                  <select
                    id="jurs-q"
                    className="input-field"
                    value={queryJurisdiction}
                    onChange={(e) => setQueryJurisdiction(e.target.value)}
                    autoComplete="off"
                  >
                    <option value="">All jurisdictions</option>
                    <option value="national">National</option>
                    <option value="state">State</option>
                    <option value="city">City</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="eligible-q" style={{ display: 'block', fontWeight: 600 }}>
                    Eligible applicants
                  </label>
                  <input
                    id="eligible-q"
                    type="text"
                    className="input-field"
                    value={queryEligible}
                    onChange={(e) => setQueryEligible(e.target.value)}
                    autoComplete="off"
                    placeholder="e.g. senior-citizens, persons-with-disabilities"
                  />
                </div>
              </div>
            </section>

            {/* Public Schemes Section - Citizen View */}
            <section className="glass-panel" style={panel} aria-labelledby="public-schemes-heading">
              <h2 id="public-schemes-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Verified Accessible Housing Modification Schemes
              </h2>
              <p style={{ margin: '0.5rem 0 0', color: 'var(--text-secondary)' }}>
                Schemes traceable to current official sources. Status labels show verification freshness.
              </p>
              {publicSchemes.length === 0 && (
                <section className="glass-panel" style={{ ...panel, textAlign: 'center' }}>
                  <h2 style={{ marginTop: 0 }}>No verified schemes available</h2>
                  <p>No published schemes match your search criteria.</p>
                  {!queryModType && !queryAuthority && !queryJurisdiction && !queryEligible && (
                    <p className="hint">Use the filters above to find schemes for ramps, accessible toilets, handrails, or other modifications.</p>
                  )}
                  {queryModType || queryAuthority || queryJurisdiction || queryEligible && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={smallBtn}
                      onClick={() => { setQueryModType(''); setQueryAuthority(''); setQueryJurisdiction(''); setQueryEligible(''); }}
                      aria-label="Clear all filters"
                    >
                      Clear filters
                    </button>
                  )}
                </section>
              ) : (
                <ul
                  aria-label="Schemes"
                  style={{
                    margin: '0 0 1.25rem',
                    padding: 0,
                    display: 'grid',
                    gap: '1rem',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                  }}
                >
                  {publicSchemes.map((scheme) => (
                    <li key={scheme.id} style={{ listStyle: 'none' }}>
                      <SchemeCard scheme={scheme} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* All Schemes Section - Editor View (inactive/admin) */}
            {isEditor && (
              <section className="glass-panel" style={panel} aria-labelledby="all-schemes-heading">
                <h2 id="all-schemes-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>
                  All Schemes (including inactive)
                </h2>
                <p style={{ margin: '0.5rem 0 0', color: 'var(--text-secondary)' }}>
                  Includes active, paused, expired and unverified schemes. Withdrawn schemes are excluded.
                </p>
                {allSchemes.length === 0 && (
                  <section className="glass-panel" style={{ ...panel, textAlign: 'center' }}>
                    <h2 style={{ marginTop: 0 }}>No schemes found</h2>
                    <p>No schemes match your search criteria.</p>
                  </section>
                ) : (
                  <ul
                    aria-label="All schemes"
                    style={{
                      margin: '0 0 1.25rem',
                      padding: 0,
                      display: 'grid',
                      gap: '1rem',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                    }}
                  >
                    {allSchemes.map((scheme) => (
                      <li key={scheme.id} style={{ listStyle: 'none' }}>
                        <SchemeCard scheme={scheme} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Editor Tools Section - only for admins */}
            {isEditor && (
              <section id="pcd-editor" className="glass-panel" style={panel} aria-labelledby="pcd-editor-heading">
                <h2 id="pcd-editor-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>Editor tools</h2>
                <p style={{ color: 'var(--text-secondary)' }}>
                  Only entries with an official source link and a verification date can be published.
                  Published entries older than 180 days are flagged to citizens as needing re-verification.
                </p>
                {message.text && (
                  <p role={message.kind === 'error' ? 'alert' : 'status'} style={{ padding: '0.6rem 0.8rem', borderLeft: `4px solid ${message.kind === 'error' ? '#ef4444' : '#10b981'}` }}>
                    {message.text}
                  </p>
                )}

                {/* Add Scheme Form */}
                <h3 style={{ marginBottom: '0.5rem' }}>Add Verified Accessible Housing Modification Scheme</h3>
                <form
                  onSubmit={onSubmit}
                  noValidate
                  aria-labelledby="add-scheme-form-heading"
                  style={{ display: 'grid', gap: '0.8rem' }}
                >
                  <h3 id="add-scheme-form-heading" style={{ margin: 0 }}>
                    {editingId ? 'Edit scheme' : 'Add a scheme (saved as a draft)'}
                  </h3>
                  {fieldErrors.name && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.name}</p>
                  )}
                  {fieldErrors.authority && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.authority}</p>
                  )}
                  {fieldErrors.modificationType && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.modificationType}</p>
                  )}
                  {fieldErrors.eligibleApplicants && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.eligibleApplicants}</p>
                  )}
                  {fieldErrors.propertyTenure && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.propertyTenure}</p>
                  )}
                  {fieldErrors.approvedWorks && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.approvedWorks}</p>
                  )}
                  {fieldErrors.inspectionDescription && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.inspectionDescription}</p>
                  )}
                  {fieldErrors.reimbursementProcess && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.reimbursementProcess}</p>
                  )}
                  {fieldErrors.effectiveDate && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.effectiveDate}</p>
                  )}
                  {fieldErrors.lastVerifiedAt && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.lastVerifiedAt}</p>
                  )}
                  {fieldErrors.sourceUrl && (
                    <p role="alert" style={{ margin: 0, color: '#f87171' }}>{fieldErrors.sourceUrl}</p>
                  )}

                  {/* Scheme Name */}
                  <div key="name">
                    <label htmlFor="scheme-name" style={{ display: 'block', fontWeight: 600 }}>
                      {editingId ? 'Scheme name' : 'Scheme name'}{(editingId ? ' *' : '')}
                    </label>
                    <input
                      id="scheme-name"
                      className="input-field"
                      type="text"
                      autoComplete="off"
                      value={form.name}
                      onChange={(e) => onFormChange('name', e.target.value)}
                      aria-invalid={fieldErrors.name ? 'true' : undefined}
                      aria-describedby={fieldErrors.name ? 'df-h-name' : undefined}
                    />
                    {fieldErrors.name && (
                      <p id="df-h-name" role="alert" style={{ margin: '0.25rem 0 0', color: '#f87171' }}>{fieldErrors.name}</p>
                    )}
                  </div>

                  {/* Authority */}
                  <div key="authority">
                    <label htmlFor="scheme-authority" style={{ display: 'block', fontWeight: 600 }}>
                      Authority / issuing body{(authorityFieldRequired ? ' *' : '')}
                    </label>
                    <input
                      id="scheme-authority"
                      className="input-field"
                      type="text"
                      autoComplete="off"
                      value={form.authority}
                      onChange={(e) => onFormChange('authority', e.target.value)}
                      aria-invalid={fieldErrors.authority ? 'true' : undefined}
                    />
                  </div>

                  {/* Modification Type */}
                  <div key="modification-type">
                    <label htmlFor="scheme-mod-type" style={{ display: 'block', fontWeight: 600 }}>
                      Modification type{(modTypeFieldRequired ? ' *' : '')}
                    </label>
                    <select
                      id="scheme-mod-type"
                      className="input-field"
                      value={form.modificationType}
                      onChange={(e) => onFormChange('modificationType', e.target.value)}
                      aria-invalid={fieldErrors.modificationType ? 'true' : undefined}
                    >
                      <option value="">Select modification type</option>
                      {MODIFICATION_TYPES.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Eligible Applicants */}
                  <div key="eligible-applicants">
                    <label htmlFor="scheme-eligible" style={{ display: 'block', fontWeight: 600 }}>
                      Eligible applicants{(eligibleApplicantsFieldRequired ? ' *' : '')}
                    </label>
                    <input
                      id="scheme-eligible"
                      className="input-field"
                      type="text"
                      autoComplete="off"
                      value={form.eligibleApplicants.join(', ')}
                      onChange={(e) => onFormChange('eligibleApplicants', e.target.value.split(',').map(s => s.trim()).filter(s => s))}
                      aria-invalid={fieldErrors.eligibleApplicants ? 'true' : undefined}
                    />
                    <small style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Separate multiple categories with commas (e.g., "senior-citizens, persons-with-disabilities")
                    </small>
                  </div>

                  {/* Property Tenure */}
                  <div key="property-tenure">
                    <label htmlFor="scheme-tenure" style={{ display: 'block', fontWeight: 600 }}>
                      Property tenure rules{(propertyTenureFieldRequired ? ' *' : '')}
                    </label>
                    <select
                      id="scheme-tenure"
                      className="input-field"
                      value={form.propertyTenure}
                      onChange={(e) => onFormChange('propertyTenure', e.target.value)}
                      aria-invalid={fieldErrors.propertyTenure ? 'true' : undefined}
                    >
                      <option value="">Select tenure type</option>
                      {TENURE_TYPES.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Approved Works */}
                  <div key="approved-works">
                    <label htmlFor="scheme-works" style={{ display: 'block', fontWeight: 600 }}>
                      Approved works / eligible modifications{(approvedWorksFieldRequired ? ' *' : '')}
                    </label>
                    <input
                      id="scheme-works"
                      className="input-field"
                      type="text"
                      autoComplete="off"
                      value={form.approvedWorks.join(', ')}
                      onChange={(e) => onFormChange('approvedWorks', e.target.value.split(',').map(s => s.trim()).filter(s => s))}
                      aria-invalid={fieldErrors.approvedWorks ? 'true' : undefined}
                    />
                    <small style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      List each approved work separated by commas
                    </small>
                  </div>

                  {/* Inspection Required */}
                  <div key="inspection-required">
                    <label htmlFor="scheme-inspection" style={{ display: 'block', fontWeight: 600 }}>
                      Inspection required{(inspectionFieldRequired ? ' *' : '')}
                    </label>
                    <select
                      id="scheme-inspection"
                      className="input-field"
                      value={form.inspectionRequired ? 'yes' : 'no'}
                      onChange={(e) => onFormChange('inspectionRequired', e.target.value === 'yes')}
                      aria-invalid={fieldErrors.inspectionDescription ? 'true' : undefined}
                    >
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </div>

                  {/* Inspection Description */}
                  <div key="inspection-desc">
                    <label htmlFor="scheme-inspection-desc" style={{ display: 'block', fontWeight: 600 }}>
                      Inspection description{(inspectionDescFieldRequired ? ' *' : '')}
                    </label>
                    <textarea
                      id="scheme-inspection-desc"
                      className="input-field"
                      rows={3}
                      autoComplete="off"
                      value={form.inspectionDescription}
                      onChange={(e) => onFormChange('inspectionDescription', e.target.value)}
                      aria-invalid={fieldErrors.inspectionDescription ? 'true' : undefined}
                    />
                    {form.inspectionRequired && (
                      <small style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        Describe the inspection process (or confirm no inspection needed)
                      </small>
                    )}
                  </div>

                  {/* Reimbursement Process */}
                  <div key="reimbursement-process">
                    <label htmlFor="scheme-reimbursement" style={{ display: 'block', fontWeight: 600 }}>
                      Reimbursement process{(reimbursementFieldRequired ? ' *' : '')}
                    </label>
                    <textarea
                      id="scheme-reimbursement"
                      className="input-field"
                      rows={3}
                      autoComplete="off"
                      value={form.reimbursementProcess}
                      onChange={(e) => onFormChange('reimbursementProcess', e.target.value)}
                      aria-invalid={fieldErrors.reimbursementProcess ? 'true' : undefined}
                    />
                  </div>

                  {/* Effective Date */}
                  <div key="effective-date">
                    <label htmlFor="scheme-effective-date" style={{ display: 'block', fontWeight: 600 }}>
                      Effective/publication date{(effectiveDateFieldRequired ? ' *' : '')}
                    </label>
                    <input
                      id="scheme-effective-date"
                      className="input-field"
                      type="date"
                      autoComplete="off"
                      value={form.effectiveDate}
                      onChange={(e) => onFormChange('effectiveDate', e.target.value)}
                      aria-invalid={fieldErrors.effectiveDate ? 'true' : undefined}
                    />
                  </div>

                  {/* Last Verified Date */}
                  <div key="last-verified">
                    <label htmlFor="scheme-last-verified" style={{ display: 'block', fontWeight: 600 }}>
                      Last verified on{(lastVerifiedFieldRequired ? ' *' : '')}
                    </label>
                    <input
                      id="scheme-last-verified"
                      className="input-field"
                      type="date"
                      autoComplete="off"
                      value={form.lastVerifiedAt}
                      onChange={(e) => onFormChange('lastVerifiedAt', e.target.value)}
                      aria-invalid={fieldErrors.lastVerifiedAt ? 'true' : undefined}
                    />
                  </div>

                  {/* Source URL */}
                  <div key="source-url">
                    <label htmlFor="scheme-source-url" style={{ display: 'block', fontWeight: 600 }}>
                      Official source link{(sourceUrlFieldRequired ? ' *' : '')}
                    </label>
                    <input
                      id="scheme-source-url"
                      className="input-field"
                      type="text"
                      autoComplete="url"
                      value={form.sourceUrl}
                      onChange={(e) => onFormChange('sourceUrl', e.target.value)}
                      aria-invalid={fieldErrors.sourceUrl ? 'true' : undefined}
                      aria-describedby={fieldErrors.sourceUrl ? 'df-h-source-url' : undefined}
                    />
                    <small style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Must start with http:// or https://
                    </small>
                  </div>

                  {/* Jurisdiction */}
                  <div key="jurisdiction">
                    <label htmlFor="scheme-jurisdiction" style={{ display: 'block', fontWeight: 600 }}>
                      Jurisdiction
                    </label>
                    <select
                      id="scheme-jurisdiction"
                      className="input-field"
                      value={form.jurisdiction}
                      onChange={(e) => onFormChange('jurisdiction', e.target.value)}
                    >
                      <option value="">Select jurisdiction</option>
                      <option value="national">National</option>
                      <option value="state">State</option>
                      <option value="city">City</option>
                    </select>
                  </div>

                  {/* Status */}
                  <div key="status">
                    <label htmlFor="scheme-status" style={{ display: 'block', fontWeight: 600 }}>
                      Status
                    </label>
                    <select
                      id="scheme-status"
                      className="input-field"
                      value={form.isActive ? 'active' : 'inactive'}
                      onChange={(e) => onFormChange('isActive', e.target.value === 'active')}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button type="submit" className="btn btn-primary" style={smallBtn}>
                      {editingId ? 'Save changes' : 'Save as draft'}
                    </button>
                    {editingId && (
                      <button type="button" className="btn btn-secondary" style={smallBtn} onClick={onCancel}>
                        Cancel editing
                      </button>
                    )}
                  </div>
                </form>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

/* Helper: cancel edit */
function onCancel() {
  setEditingId(null);
  setForm(EMPTY_FORM);
  setFieldErrors({});
}

/* Helper: determine if a field is required based on editor context */
const authorityFieldRequired = true;
const modTypeFieldRequired = true;
const eligibleApplicantsFieldRequired = true;
const propertyTenureFieldRequired = true;
const approvedWorksFieldRequired = true;
const inspectionFieldRequired = true;
const inspectionDescFieldRequired = true;
const reimbursementFieldRequired = true;
const effectiveDateFieldRequired = true;
const lastVerifiedFieldRequired = true;
const sourceUrlFieldRequired = true;