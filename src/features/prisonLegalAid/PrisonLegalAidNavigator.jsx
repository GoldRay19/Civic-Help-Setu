import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATALOG_LAST_REVIEWED,
  CATALOG_RECORDS,
  JURISDICTIONS,
  LAWFUL_REQUEST_CHECKLIST,
  MULTILINGUAL_COPY,
  NON_DISCLOSABLE_ITEMS,
  OFFICIAL_AMENDMENTS,
  OFFICIAL_FACILITIES,
  RECORD_CATEGORIES,
  STALE_AFTER_DAYS,
  SUPPORTED_LANGUAGES,
} from './catalog.js';
import {
  buildPrintableSummary,
  detectActiveSuspensions,
  detectConflicts,
  evaluateFreshness,
  filterRecords,
  normalizeCatalogPayload,
  scanNotesForSensitiveData,
} from './engine.js';
import './prisonLegalAid.css';

const DEFAULT_PAYLOAD = {
  records: CATALOG_RECORDS,
  amendments: OFFICIAL_AMENDMENTS,
  facilities: OFFICIAL_FACILITIES,
};

function defaultLoader() {
  return Promise.resolve(DEFAULT_PAYLOAD);
}

export default function PrisonLegalAidNavigator({
  loadData = defaultLoader,
  asOfDate = CATALOG_LAST_REVIEWED,
  initialLanguage = 'en',
}) {
  const [language, setLanguage] = useState(
    MULTILINGUAL_COPY[initialLanguage] ? initialLanguage : 'en'
  );
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [catalog, setCatalog] = useState({
    records: [],
    amendments: [],
    facilities: [],
    rejectedCount: 0,
    staleCount: 0,
    conflictCount: 0,
  });

  const [jurisdiction, setJurisdiction] = useState('all');
  const [category, setCategory] = useState('all');
  const [enquiryScope, setEnquiryScope] = useState('all');
  const [query, setQuery] = useState('');
  const [onlyConflicts, setOnlyConflicts] = useState(false);
  const [onlyStale, setOnlyStale] = useState(false);
  const [onlyUnavailable, setOnlyUnavailable] = useState(false);

  const [checkedIds, setCheckedIds] = useState([]);
  const [localNote, setLocalNote] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const copy = MULTILINGUAL_COPY[language] || MULTILINGUAL_COPY.en;
  const loadDataRef = useRef(loadData);

  useEffect(() => {
    loadDataRef.current = loadData;
  }, [loadData]);

  const fetchSources = useCallback(async () => {
    setStatus('loading');
    setErrorMessage('');
    try {
      const payload = await loadDataRef.current();
      const normalized = normalizeCatalogPayload(payload, asOfDate);
      if (normalized.error) {
        setErrorMessage(normalized.error);
        setStatus('error');
        return;
      }
      setCatalog(normalized);
      setStatus('ready');
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to retrieve verified source records.'
      );
      setStatus('error');
    }
  }, [asOfDate]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => loadDataRef.current())
      .then((payload) => {
        if (!active) return;
        const normalized = normalizeCatalogPayload(payload, asOfDate);
        if (normalized.error) {
          setErrorMessage(normalized.error);
          setStatus('error');
          return;
        }
        setCatalog(normalized);
        setStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to retrieve verified source records.'
        );
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [asOfDate]);

  const filteredRecords = useMemo(
    () =>
      filterRecords(
        catalog.records,
        {
          jurisdiction,
          category,
          enquiryScope,
          query,
          onlyConflicts,
          onlyStale,
          onlyUnavailable,
        },
        asOfDate
      ),
    [
      catalog.records,
      jurisdiction,
      category,
      enquiryScope,
      query,
      onlyConflicts,
      onlyStale,
      onlyUnavailable,
      asOfDate,
    ]
  );

  const activeSuspensions = useMemo(
    () => detectActiveSuspensions(catalog.amendments, { jurisdiction }, asOfDate),
    [catalog.amendments, jurisdiction, asOfDate]
  );

  const conflictedRecords = useMemo(
    () => detectConflicts(catalog.records),
    [catalog.records]
  );

  const unavailableCount = useMemo(
    () =>
      catalog.records.filter(
        (r) =>
          r.availabilityStatus === 'unavailable' ||
          r.availabilityStatus === 'verify-at-source'
      ).length,
    [catalog.records]
  );

  const sensitiveFindings = useMemo(
    () => scanNotesForSensitiveData(localNote),
    [localNote]
  );

  const selectedJurisdictionLabel = useMemo(() => {
    const match = JURISDICTIONS.find((j) => j.id === jurisdiction);
    return match ? match.label : jurisdiction;
  }, [jurisdiction]);

  const toggleChecklistItem = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setJurisdiction('all');
    setCategory('all');
    setEnquiryScope('all');
    setQuery('');
    setOnlyConflicts(false);
    setOnlyStale(false);
    setOnlyUnavailable(false);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setActionMessage('Opened print view for the privacy-safe contact sheet.');
    }
  };

  const handleDownload = () => {
    const completedTitles = LAWFUL_REQUEST_CHECKLIST.filter((i) =>
      checkedIds.includes(i.id)
    ).map((i) => i.title);
    const content = buildPrintableSummary({
      title: copy.title,
      asOfDate,
      jurisdictionLabel: selectedJurisdictionLabel,
      records: filteredRecords,
      activeSuspensions,
      completedChecklistTitles: completedTitles,
    });
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'prison-legal-aid-contact-sheet.txt';
      a.click();
      URL.revokeObjectURL(url);
    }
    setActionMessage(
      'Downloaded privacy-safe contact sheet (.txt). Personal notes were excluded.'
    );
  };

  return (
    <main className="pla-page">
      <div className="pla-container">
        <nav aria-label="Page sections">
          <ul className="pla-skip-nav">
            <li><a href="#pla-guidance">Plain-language guide</a></li>
            <li><a href="#pla-sources">Authorities &amp; rules</a></li>
            <li><a href="#pla-checklist">Request checklist</a></li>
            <li><a href="#pla-privacy">What cannot be disclosed</a></li>
          </ul>
        </nav>

        <header className="pla-hero" lang={language}>
          <div className="pla-hero-top">
            <span className="pla-kicker">{copy.kicker}</span>
            <div className="pla-lang-switcher" role="group" aria-label="Select guidance language">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className="pla-lang-btn"
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.nativeLabel}
                </button>
              ))}
            </div>
          </div>
          <h1>{copy.title}</h1>
          <p>{copy.subtitle}</p>
          <div className="pla-meta-row">
            <span>Reference date: {asOfDate}</span>
            <span>Stale threshold: {STALE_AFTER_DAYS} days</span>
            <span>Public records only — zero prisoner data</span>
          </div>
          <div className="pla-actions">
            <button type="button" className="pla-btn" onClick={handlePrint}>
              {copy.printButton}
            </button>
            <button
              type="button"
              className="pla-btn pla-btn-secondary"
              onClick={handleDownload}
              disabled={status !== 'ready'}
            >
              {copy.downloadButton}
            </button>
          </div>
          {actionMessage && (
            <p role="status" aria-live="polite" className="pla-meta-row">
              {actionMessage}
            </p>
          )}
        </header>

        <div className="pla-alert pla-alert-privacy" role="note" lang={language}>
          <strong>{copy.privacyBannerTitle}</strong>
          {copy.privacyBannerBody}
        </div>

        <section id="pla-guidance" className="pla-card" aria-labelledby="pla-guidance-heading" lang={language}>
          <h2 id="pla-guidance-heading">{copy.generalVsEmergencyHeading}</h2>
          <div className="pla-split">
            <article className="pla-panel">
              <h3>{copy.generalGuidanceTitle}</h3>
              <p>{copy.generalGuidanceBody}</p>
            </article>
            <article className="pla-panel pla-panel-urgent">
              <h3>{copy.emergencyGuidanceTitle}</h3>
              <p>{copy.emergencyGuidanceBody}</p>
            </article>
          </div>
          <h3 style={{ marginTop: '1.1rem' }}>{copy.plainLanguageStepsHeading}</h3>
          <ol className="pla-steps">
            {copy.plainLanguageSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        {status === 'loading' && (
          <section className="pla-state-box" role="status" aria-live="polite">
            <p>{copy.loadingText}</p>
          </section>
        )}

        {status === 'error' && (
          <section className="pla-state-box pla-alert-danger" role="alert">
            <h2>{copy.errorHeading}</h2>
            <p>{copy.errorBody}</p>
            {errorMessage && <p>Details: {errorMessage}</p>}
            <button type="button" className="pla-btn" onClick={fetchSources}>
              {copy.retryButton}
            </button>
          </section>
        )}

        {status === 'ready' && (
          <>
            {activeSuspensions.length > 0 && (
              <section className="pla-alert pla-alert-danger" role="alert" aria-labelledby="pla-suspensions-heading">
                <h2 id="pla-suspensions-heading" style={{ fontSize: '1.08rem', margin: '0 0 0.4rem' }}>
                  Active Temporary Visitor Suspensions ({activeSuspensions.length})
                </h2>
                <ul className="pla-steps">
                  {activeSuspensions.map((item) => (
                    <li key={item.id}>
                      <strong>[{item.jurisdiction}] {item.title}</strong> — Effective {item.effectiveDate}
                      {item.expiresOn ? ` until ${item.expiresOn}` : ''}. {item.summary}{' '}
                      {item.sourceUrl && (
                        <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                          Official notice
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {catalog.facilities.some((f) => f.resolvedJurisdiction?.changed) && (
              <section className="pla-alert pla-alert-info" aria-labelledby="pla-jurisdiction-changes-heading">
                <h2 id="pla-jurisdiction-changes-heading" style={{ fontSize: '1.05rem', margin: '0 0 0.4rem' }}>
                  Facility Jurisdiction Changes
                </h2>
                <ul className="pla-steps">
                  {catalog.facilities
                    .filter((f) => f.resolvedJurisdiction?.changed)
                    .map((f) => (
                      <li key={f.id}>
                        <strong>{f.name}</strong>: now under {f.resolvedJurisdiction.authority} (
                        {f.resolvedJurisdiction.jurisdiction}), effective{' '}
                        {f.resolvedJurisdiction.effectiveDate}. {f.resolvedJurisdiction.changeNote}
                      </li>
                    ))}
                </ul>
              </section>
            )}

            {catalog.staleCount > 0 && (
              <div className="pla-alert pla-alert-warning" role="status" lang={language}>
                <strong>Stale Verification Notice ({catalog.staleCount} record{catalog.staleCount === 1 ? '' : 's'})</strong>
                {copy.staleWarning}
              </div>
            )}

            {conflictedRecords.length > 0 && (
              <div className="pla-alert pla-alert-warning" role="status" lang={language}>
                <strong>Editorial Review Flags ({conflictedRecords.length})</strong>
                {copy.conflictWarning}
              </div>
            )}

            {unavailableCount > 0 && (
              <div className="pla-alert pla-alert-info" role="note" lang={language}>
                <strong>Unavailable / Verify-at-Source Items ({unavailableCount})</strong>
                {copy.unavailableNotice}
              </div>
            )}

            {catalog.rejectedCount > 0 && (
              <div className="pla-alert pla-alert-warning" role="status">
                <strong>Privacy &amp; Validation Filter</strong>
                {catalog.rejectedCount} record{catalog.rejectedCount === 1 ? ' was' : 's were'} excluded because of missing provenance metadata or disallowed personal fields.
              </div>
            )}

            <section id="pla-sources" className="pla-card" aria-labelledby="pla-sources-heading">
              <h2 id="pla-sources-heading">Official Authorities, Visitor Rules &amp; Legal Aid Channels</h2>

              <div className="pla-filters-section">
                <div className="pla-filter-grid">
                  <div className="pla-field">
                    <label htmlFor="pla-jurisdiction">Jurisdiction</label>
                    <select
                      id="pla-jurisdiction"
                      value={jurisdiction}
                      onChange={(e) => setJurisdiction(e.target.value)}
                    >
                      {JURISDICTIONS.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pla-field">
                    <label htmlFor="pla-category">Section</label>
                    <select
                      id="pla-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      {RECORD_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pla-field">
                    <label htmlFor="pla-scope">Enquiry type</label>
                    <select
                      id="pla-scope"
                      value={enquiryScope}
                      onChange={(e) => setEnquiryScope(e.target.value)}
                    >
                      <option value="all">All enquiry types</option>
                      <option value="general">General family guidance</option>
                      <option value="emergency-or-case">Emergency / case-specific channel</option>
                    </select>
                  </div>

                  <div className="pla-field">
                    <label htmlFor="pla-search">Search authorities or rules</label>
                    <input
                      id="pla-search"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="e.g. NALSA, e-Mulakat, RTI, Delhi"
                    />
                  </div>
                </div>

                <div className="pla-toggles">
                  <label className="pla-checkbox-label">
                    <input
                      type="checkbox"
                      checked={onlyConflicts}
                      onChange={(e) => setOnlyConflicts(e.target.checked)}
                    />
                    Editorial review flags only
                  </label>
                  <label className="pla-checkbox-label">
                    <input
                      type="checkbox"
                      checked={onlyStale}
                      onChange={(e) => setOnlyStale(e.target.checked)}
                    />
                    Stale sources only
                  </label>
                  <label className="pla-checkbox-label">
                    <input
                      type="checkbox"
                      checked={onlyUnavailable}
                      onChange={(e) => setOnlyUnavailable(e.target.checked)}
                    />
                    Unavailable / verify-at-source
                  </label>
                  <button
                    type="button"
                    className="pla-btn pla-btn-secondary"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </button>
                </div>
              </div>

              <p className="pla-status-line" role="status" aria-live="polite" style={{ marginTop: '0.9rem' }}>
                Showing {filteredRecords.length} of {catalog.records.length} verified records
                {jurisdiction !== 'all' ? ` for ${selectedJurisdictionLabel}` : ''}.
              </p>

              {filteredRecords.length === 0 ? (
                <div className="pla-state-box">
                  <h3>{copy.emptyHeading}</h3>
                  <p>{copy.emptyBody}</p>
                  <button type="button" className="pla-btn pla-btn-secondary" onClick={resetFilters}>
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="pla-records-grid">
                  {filteredRecords.map((record) => {
                    const freshness = evaluateFreshness(record, asOfDate);
                    const hasConflict =
                      record.conflictFlag && record.conflictFlag.status === 'needs-human-review';
                    const cardClasses = [
                      'pla-record',
                      freshness.status === 'stale' ? 'pla-record-stale' : '',
                      hasConflict ? 'pla-record-conflict' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <article key={record.id} className={cardClasses}>
                        <div className="pla-badges">
                          <span className="pla-badge">{record.jurisdiction}</span>
                          {record.enquiryScope === 'emergency-or-case' && (
                            <span className="pla-badge pla-badge-emergency">
                              Emergency / case channel
                            </span>
                          )}
                          {freshness.status === 'stale' && (
                            <span className="pla-badge pla-badge-stale">
                              Stale ({freshness.ageDays}d since review)
                            </span>
                          )}
                          {(record.availabilityStatus === 'unavailable' ||
                            record.availabilityStatus === 'verify-at-source') && (
                            <span className="pla-badge pla-badge-unavailable">
                              {record.availabilityStatus === 'unavailable'
                                ? 'Source data unavailable'
                                : 'Verify at source'}
                            </span>
                          )}
                          {hasConflict && (
                            <span className="pla-badge pla-badge-conflict">
                              Needs human review
                            </span>
                          )}
                        </div>

                        <h3>{record.title}</h3>
                        <p style={{ margin: 0, lineHeight: 1.5 }}>{record.summary}</p>

                        {record.officialContact && (
                          <p style={{ margin: 0, fontSize: '0.9rem' }}>
                            <strong>Official channel:</strong> {record.officialContact}
                          </p>
                        )}

                        {record.unavailableReason && (
                          <p className="pla-alert pla-alert-info" style={{ margin: 0, padding: '0.6rem 0.75rem' }}>
                            <strong>Availability limit:</strong> {record.unavailableReason}
                          </p>
                        )}

                        {hasConflict && (
                          <div className="pla-conflict-box" role="note">
                            <strong>Flagged for human editorial review:</strong>{' '}
                            {record.conflictFlag.reason}
                            {Array.isArray(record.conflictFlag.competingSources) &&
                              record.conflictFlag.competingSources.length > 0 && (
                                <ul>
                                  {record.conflictFlag.competingSources.map((url) => (
                                    <li key={url}>
                                      <a href={url} target="_blank" rel="noopener noreferrer">
                                        {url}
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              )}
                          </div>
                        )}

                        <div className="pla-provenance">
                          <div>
                            <strong>Source:</strong>{' '}
                            <a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">
                              {record.sourceTitle || record.sourceUrl}
                            </a>
                          </div>
                          <div>
                            Published: {record.publicationDate} · Effective: {record.effectiveDate} · Last verified: {record.lastVerifiedDate}
                          </div>
                          {record.notes && <div style={{ marginTop: '0.25rem' }}>{record.notes}</div>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        <section id="pla-checklist" className="pla-card" aria-labelledby="pla-checklist-heading" lang={language}>
          <h2 id="pla-checklist-heading">{copy.checklistHeading}</h2>
          <p className="pla-status-line" role="status" aria-live="polite">
            Completed {checkedIds.length} of {LAWFUL_REQUEST_CHECKLIST.length} preparation steps.
          </p>
          <ul className="pla-checklist">
            {LAWFUL_REQUEST_CHECKLIST.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <li
                  key={item.id}
                  className={checked ? 'pla-checklist-item done' : 'pla-checklist-item'}
                >
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="pla-notes-wrapper">
            <label htmlFor="pla-local-notes" style={{ display: 'block', fontWeight: 700, marginBottom: '0.35rem' }}>
              Optional non-sensitive preparation note (never saved or exported)
            </label>
            <textarea
              id="pla-local-notes"
              className="pla-notes-area"
              value={localNote}
              onChange={(e) => setLocalNote(e.target.value)}
              placeholder="Example: Confirm state portal holiday circular before travelling next Tuesday."
            />
            {sensitiveFindings.length > 0 && (
              <div className="pla-alert pla-alert-danger" role="alert" style={{ marginTop: '0.65rem' }}>
                <strong>Sensitive information warning — remove before sharing</strong>
                <ul className="pla-steps">
                  {sensitiveFindings.map((finding) => (
                    <li key={finding}>{finding}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section id="pla-privacy" className="pla-card" aria-labelledby="pla-privacy-heading">
          <h2 id="pla-privacy-heading">What Information Cannot Be Disclosed Publicly</h2>
          <ul className="pla-nondisclose-list">
            {NON_DISCLOSABLE_ITEMS.map((item) => (
              <li key={item.id}>
                <strong>{item.title}:</strong> {item.reason}
              </li>
            ))}
          </ul>
        </section>

        <footer className="pla-print-footer">
          Printed summary generated from Civic Help Setu reference date {asOfDate}. Verify all visitor rules, holiday notices, and clinic hours directly on the linked official portals. Contains no prisoner names, locations, or personal case records.
        </footer>
      </div>
    </main>
  );
}
