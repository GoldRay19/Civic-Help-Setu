import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ASSISTANCE_CHANNELS,
  COMPENSATION_PATHWAYS,
  DOCUMENT_CHECKLIST,
  GUIDE_META,
  OFFICIAL_SOURCES,
  TIMELINE_MILESTONES,
} from './catalog.js';
import {
  buildChecklistCsv,
  buildCorrectionDraft,
  buildOfflinePrepSheet,
  estimateTimelineDates,
  filterOfficialSources,
} from './engine.js';
import { safeHelplineHref, safeOfficialHttpsUrl } from './privacy.js';
import { CORRECTION_CATEGORIES } from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';

const SOURCE_MAP = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));

function StatusBadge({ status, label }) {
  const tone =
    status === 'verified'
      ? 'ran-badge--verified'
      : status === 'stale'
        ? 'ran-badge--stale'
        : status === 'conflicting' || status === 'expired'
          ? 'ran-badge--warning'
          : 'ran-badge--unavailable';
  return <span className={`ran-badge ${tone}`}>{label}</span>;
}

function SourceLinks({ sourceIds = [] }) {
  if (!sourceIds.length) return null;
  return (
    <div className="ran-source-links">
      <span className="ran-source-links__label">Official references:</span>{' '}
      {sourceIds.map((id, idx) => {
        const src = SOURCE_MAP[id];
        if (!src) return null;
        const href = safeOfficialHttpsUrl(src.url);
        return (
          <span key={id}>
            {idx > 0 ? ' · ' : ''}
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {src.title}
              </a>
            ) : (
              <span className="ran-unavailable-text">{src.title} [UNAVAILABLE]</span>
            )}
          </span>
        );
      })}
    </div>
  );
}

export function DocumentsPanel({ scenario, checkedIds, onToggleDoc, onClearDocs }) {
  const [exportNotice, setExportNotice] = useState('');
  const [showPrepSheet, setShowPrepSheet] = useState(false);

  const groups = [
    { key: 'medical', title: 'Emergency & Medical Records' },
    { key: 'police', title: 'Police & eDAR Investigation Records' },
    { key: 'claim', title: 'Vehicle, Insurance & Family Records (Offline Only)' },
  ];

  const handleDownloadCsv = () => {
    try {
      const csv = buildChecklistCsv(checkedIds, scenario.jurisdiction);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'road-accident-document-checklist.csv';
      a.click();
      URL.revokeObjectURL(url);
      setExportNotice('Exported privacy-safe checklist CSV (no personal identifiers included).');
    } catch {
      setExportNotice('CSV export is unavailable in this browser; use Print / Offline Sheet below.');
    }
  };

  const prepSheet = showPrepSheet ? buildOfflinePrepSheet(scenario, checkedIds) : '';

  return (
    <div className="ran-stack">
      <div className="ran-callout ran-callout--info" role="note">
        <strong>Privacy safeguard:</strong> Do NOT enter Aadhaar, PAN, Driving Licence, FIR, MLC,
        TMS 2.0, vehicle registration, phone, or bank details here. Use these checkboxes only as a
        personal readiness reminder, and keep all records offline.
      </div>

      <div className="ran-toolbar">
        <p className="ran-muted">
          Prepared locally: <strong>{checkedIds.length}</strong> of {DOCUMENT_CHECKLIST.length} items
        </p>
        <div className="ran-btn-row">
          <button
            type="button"
            className="ran-btn ran-btn--secondary"
            onClick={() => setShowPrepSheet((prev) => !prev)}
          >
            {showPrepSheet ? 'Hide offline sheet' : 'Preview offline prep sheet'}
          </button>
          <button type="button" className="ran-btn ran-btn--secondary" onClick={handleDownloadCsv}>
            Export CSV checklist
          </button>
          {checkedIds.length > 0 && (
            <button type="button" className="ran-btn ran-btn--ghost" onClick={onClearDocs}>
              Clear ticks
            </button>
          )}
        </div>
      </div>

      {exportNotice && (
        <p className="ran-status-note" role="status" aria-live="polite">
          {exportNotice}
        </p>
      )}

      {showPrepSheet && (
        <section className="ran-card" aria-label="Offline claim preparation sheet">
          <div className="ran-card__head">
            <h3>Offline Preparation Sheet ([FILL OFFLINE] Placeholders)</h3>
            <button type="button" className="ran-btn ran-btn--ghost" onClick={() => window.print()}>
              Print sheet
            </button>
          </div>
          <pre className="ran-pre">{prepSheet}</pre>
        </section>
      )}

      {groups.map((group) => (
        <fieldset key={group.key} className="ran-fieldset">
          <legend>{group.title}</legend>
          <ul className="ran-checklist">
            {DOCUMENT_CHECKLIST.filter((item) => item.group === group.key).map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <li key={item.id} className="ran-checklist__item">
                  <label className="ran-checkbox-label">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDoc(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <span className="ran-checklist__why">{item.why}</span>
                      <span className="ran-checklist__caveat">Note: {item.caveat}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      ))}
    </div>
  );
}

export function CompareRoutesPanel() {
  return (
    <div className="ran-stack">
      <div className="ran-callout ran-callout--info" role="note">
        <strong>Schemes and legal routes are distinct:</strong> Emergency cashless medical care
        (PM-RAHAT) is NOT long-term compensation. Hit-and-Run 2022 applies ONLY to untraced
        vehicles, whereas Sections 164 and 166 apply to identified vehicles. Confirm interaction
        rules with DLSA (15100) before filing.
      </div>

      <div className="ran-table-wrap" role="region" aria-label="Compensation pathways comparison" tabIndex={0}>
        <table className="ran-table">
          <thead>
            <tr>
              <th scope="col">Scheme / Legal Route</th>
              <th scope="col">Purpose &amp; Distinction</th>
              <th scope="col">Statutory Cap / Basis</th>
              <th scope="col">Deadline Status</th>
              <th scope="col">Fee Status</th>
            </tr>
          </thead>
          <tbody>
            {COMPENSATION_PATHWAYS.map((pathway) => (
              <tr key={pathway.id}>
                <td>
                  <strong>{pathway.title}</strong>
                  <div className="ran-muted ran-small">{pathway.statutoryBasis}</div>
                  <div className="ran-muted ran-small">{pathway.authority}</div>
                </td>
                <td>
                  <div>{pathway.purpose}</div>
                  <div className="ran-muted ran-small">{pathway.distinction}</div>
                  <SourceLinks sourceIds={pathway.sourceIds} />
                </td>
                <td>{pathway.amountSummary}</td>
                <td>
                  <StatusBadge
                    status={pathway.deadlineStatus}
                    label={
                      pathway.deadlineStatus === 'verified'
                        ? '[VERIFIED]'
                        : pathway.deadlineStatus === 'conflicting'
                          ? '[CONFLICTING]'
                          : '[NOT VERIFIED]'
                    }
                  />
                  <div className="ran-small">{pathway.deadlineSummary}</div>
                </td>
                <td className="ran-small">{pathway.feeSummary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TimelinePanel({ accidentDate, onAccidentDateChange }) {
  const [dateResult, setDateResult] = useState(() =>
    accidentDate ? estimateTimelineDates(accidentDate, GUIDE_META.referenceDate) : null,
  );

  const handleCalculate = (e) => {
    e.preventDefault();
    setDateResult(estimateTimelineDates(accidentDate, GUIDE_META.referenceDate));
  };

  return (
    <div className="ran-stack">
      <div className="ran-callout ran-callout--warning" role="note">
        <strong>Contested Limitation Notice:</strong> Under Section 166(3) of the Motor Vehicles
        Act, statutory text states a 6-month filing window for MACT claims. However, constitutional
        validity is pending Supreme Court review (with reported interim orders directing Tribunals
        not to dismiss claims purely as time-barred). Do NOT assume any claim is automatically
        barred or safe — check immediately with DLSA (15100) or an advocate.
      </div>

      <section className="ran-card" aria-labelledby="ran-estimator-heading">
        <h3 id="ran-estimator-heading">Optional Date Planning Aid (Local Only)</h3>
        <p className="ran-muted">
          Reference date used by this static catalog: <strong>{GUIDE_META.referenceDate}</strong>.
        </p>
        <form className="ran-inline-form" onSubmit={handleCalculate} noValidate>
          <div className="ran-field">
            <label htmlFor="ran-timeline-date">Accident date (YYYY-MM-DD)</label>
            <input
              id="ran-timeline-date"
              type="text"
              placeholder="2026-12-20"
              value={accidentDate}
              onChange={(e) => onAccidentDateChange(e.target.value)}
            />
          </div>
          <button type="submit" className="ran-btn ran-btn--primary">
            Estimate milestones
          </button>
        </form>

        {dateResult && !dateResult.valid && (
          <p className="ran-alert" role="alert">
            {dateResult.error}
          </p>
        )}

        {dateResult && dateResult.valid && (
          <div className="ran-estimate-box" role="status" aria-live="polite">
            <p>
              <strong>Days elapsed (vs {dateResult.referenceDate}):</strong> {dateResult.daysElapsed}
            </p>
            <ul>
              <li>
                <strong>PM-RAHAT 24h admission reference:</strong> {dateResult.pmRahatAdmissionBy}
              </li>
              <li>
                <strong>PM-RAHAT 7-day cap reference:</strong> {dateResult.pmRahatEndBy}{' '}
                {dateResult.pastPmRahat7Days ? '([PAST 7-DAY WINDOW] — verify hospital billing status)' : ''}
              </li>
              <li>
                <strong>Section 166(3) 6-month statutory text date (CONTESTED):</strong>{' '}
                {dateResult.sec166SixMonthDate}{' '}
                {dateResult.pastSixMonthStatutoryText
                  ? '([PAST STATUTORY 6-MONTH TEXT — VERIFY PENDING SC STATUS WITH DLSA 15100])'
                  : ''}
              </li>
            </ul>
            <p className="ran-small ran-muted">{dateResult.disclaimer}</p>
          </div>
        )}
      </section>

      <ol className="ran-timeline">
        {TIMELINE_MILESTONES.map((ms) => (
          <li key={ms.id} className="ran-timeline__item">
            <div className="ran-timeline__head">
              <strong>
                {ms.window}: {ms.label}
              </strong>
              <StatusBadge
                status={ms.status}
                label={
                  ms.status === 'verified'
                    ? '[VERIFIED]'
                    : ms.status === 'conflicting'
                      ? '[CONFLICTING]'
                      : '[NOT VERIFIED]'
                }
              />
            </div>
            <p>{ms.detail}</p>
            <SourceLinks sourceIds={[ms.sourceId]} />
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AssistancePanel({ jurisdiction }) {
  const slsaHref = safeOfficialHttpsUrl(jurisdiction.slsaPortal);
  return (
    <div className="ran-stack">
      <section className="ran-card" aria-label="Selected jurisdiction contacts">
        <div className="ran-card__head">
          <h3>Jurisdiction Profile: {jurisdiction.name}</h3>
          <StatusBadge
            status={jurisdiction.statePortalStatus}
            label={jurisdiction.statePortalStatus === 'stale' ? '[STALE]' : '[VERIFIED]'}
          />
        </div>
        <p className="ran-small ran-muted">Last verified: {jurisdiction.lastVerifiedDate}</p>
        <dl className="ran-dl">
          <dt>Cashless Health Agency (SHA)</dt>
          <dd>{jurisdiction.shaNote}</dd>
          <dt>Hit-and-Run Claims Enquiry Officer</dt>
          <dd>{jurisdiction.ceoNote}</dd>
          <dt>Free Legal Aid (SLSA / DLSA)</dt>
          <dd>
            {slsaHref ? (
              <a href={slsaHref} target="_blank" rel="noopener noreferrer">
                {jurisdiction.slsaLabel}
              </a>
            ) : (
              <span>{jurisdiction.slsaLabel} [UNAVAILABLE]</span>
            )}{' '}
            — or call <a href={safeHelplineHref('15100')}>15100</a>.
          </dd>
          <dt>Local Fees &amp; Court Charges</dt>
          <dd>{jurisdiction.feesNote}</dd>
          <dt>State-Specific Notes</dt>
          <dd>{jurisdiction.stateExtras}</dd>
        </dl>
      </section>

      <div className="ran-grid">
        {ASSISTANCE_CHANNELS.map((ch) => {
          const href = safeOfficialHttpsUrl(ch.url);
          return (
            <article key={ch.id} className="ran-card">
              <p className="ran-eyebrow-small">{ch.stage}</p>
              <h3>{ch.name}</h3>
              <p>{ch.whenToUse}</p>
              <p className="ran-small">
                <strong>Contact:</strong> {ch.contact}
              </p>
              <p className="ran-small">
                <strong>Fee:</strong> {ch.fee}
              </p>
              {href && (
                <p className="ran-small">
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    Visit official portal (opens new tab)
                  </a>
                </p>
              )}
              <SourceLinks sourceIds={[ch.sourceId]} />
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function SourcesPanel() {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const results = filterOfficialSources({ query, status: statusFilter }, GUIDE_META.referenceDate);

  const handleClear = () => {
    setQuery('');
    setStatusFilter('all');
  };

  return (
    <div className="ran-stack">
      <div className="ran-filter-row">
        <div className="ran-field">
          <label htmlFor="ran-source-search">Search official sources</label>
          <input
            id="ran-source-search"
            type="search"
            placeholder="e.g. PM-RAHAT, Hit-and-Run, NALSA, UP…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="ran-field">
          <label htmlFor="ran-source-status">Freshness status</label>
          <select
            id="ran-source-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="conflicting">Conflicting / Pending court</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="No matching sources found"
          message="Try a broader keyword or reset the freshness filter to inspect all official references and caveats."
          actionLabel="Clear filters"
          onAction={handleClear}
        />
      ) : (
        <ul className="ran-source-list">
          {results.map((entry) => (
            <li key={entry.id} className="ran-card">
              <div className="ran-card__head">
                <h3>{entry.title}</h3>
                <StatusBadge status={entry.freshness.status} label={entry.freshness.badge} />
              </div>
              <p className="ran-small ran-muted">
                {entry.authority} · Jurisdiction: <strong>{entry.jurisdiction}</strong> · Last
                verified: <strong>{entry.lastVerifiedDate || 'Not recorded'}</strong>
                {entry.dataKind === 'illustrative_edge_case' ? ' · [ILLUSTRATIVE EDGE CASE]' : ''}
              </p>
              <p>{entry.note}</p>
              {entry.freshness.warnings.length > 0 && (
                <ul className="ran-warning-list">
                  {entry.freshness.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              )}
              {entry.freshness.safeUrl ? (
                <a href={entry.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                  {entry.freshness.safeUrl}
                </a>
              ) : (
                <p className="ran-small ran-unavailable-text">
                  No active HTTPS link recorded — do not invent or guess URLs.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PrivacyAndGapsPanel({
  consentGranted,
  onConsentChange,
  onSaveDraft,
  onWithdrawConsent,
  storageMessage,
  copy,
}) {
  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0]);
  const [jurisdictionText, setJurisdictionText] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [draftResult, setDraftResult] = useState(null);

  const handleGenerate = (e) => {
    e.preventDefault();
    setDraftResult(
      buildCorrectionDraft({
        category,
        jurisdiction: jurisdictionText,
        officialUrl,
        summary,
      }),
    );
  };

  return (
    <div className="ran-stack">
      <section className="ran-card" aria-labelledby="ran-privacy-heading">
        <h3 id="ran-privacy-heading">Local Privacy Controls &amp; Consent</h3>
        <p>
          By default, this navigator writes <strong>nothing</strong> to browser storage and sends{' '}
          <strong>nothing</strong> to any server. Only non-identifying dropdown choices and
          checklist ticks are saved if you opt in.
        </p>
        <label className="ran-checkbox-label">
          <input
            type="checkbox"
            checked={consentGranted}
            onChange={(e) => onConsentChange(e.target.checked)}
          />
          <span>{copy.consentLabel}</span>
        </label>
        <div className="ran-btn-row">
          <button type="button" className="ran-btn ran-btn--primary" onClick={onSaveDraft}>
            {copy.saveBtn}
          </button>
          <button type="button" className="ran-btn ran-btn--secondary" onClick={onWithdrawConsent}>
            {copy.clearBtn}
          </button>
        </div>
        {storageMessage && (
          <p className="ran-status-note" role="status" aria-live="polite">
            {storageMessage}
          </p>
        )}
      </section>

      <section className="ran-card" aria-labelledby="ran-gap-heading">
        <h3 id="ran-gap-heading">Draft a Data-Correction or Broken-Link Report (Local Only)</h3>
        <p className="ran-muted">
          Found an outdated cap, moved government portal, or conflicting state notice? Generate a
          privacy-redacted draft below to review before filing on the repository issue tracker.{' '}
          <strong>Nothing is submitted automatically.</strong>
        </p>

        <form className="ran-form-grid" onSubmit={handleGenerate} noValidate>
          <div className="ran-field">
            <label htmlFor="ran-gap-category">Issue category</label>
            <select
              id="ran-gap-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="broken_or_moved_link">Broken or moved official link</option>
              <option value="outdated_deadline_or_cap">Outdated deadline, rule, or amount</option>
              <option value="state_authority_change">State authority / SHA / CEO update</option>
              <option value="conflicting_official_guidance">Conflicting official guidance</option>
              <option value="translation_or_clarity">Plain-language or translation fix</option>
            </select>
          </div>
          <div className="ran-field">
            <label htmlFor="ran-gap-jurisdiction">Affected State / UT / District</label>
            <input
              id="ran-gap-jurisdiction"
              type="text"
              placeholder="e.g. Maharashtra, Pan-India"
              value={jurisdictionText}
              onChange={(e) => setJurisdictionText(e.target.value)}
            />
          </div>
          <div className="ran-field ran-field--full">
            <label htmlFor="ran-gap-url">Official HTTPS reference URL (optional)</label>
            <input
              id="ran-gap-url"
              type="url"
              placeholder="https://egazette.gov.in/..."
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
            />
          </div>
          <div className="ran-field ran-field--full">
            <label htmlFor="ran-gap-summary">Summary of correction (do NOT include personal or case details)</label>
            <textarea
              id="ran-gap-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe what changed and where it was officially notified."
            />
          </div>
          <div className="ran-field--full">
            <button type="submit" className="ran-btn ran-btn--primary">
              Generate local correction draft
            </button>
          </div>
        </form>

        {draftResult && !draftResult.valid && (
          <div className="ran-alert" role="alert">
            <ul>
              {draftResult.validation.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {draftResult && draftResult.valid && (
          <div className="ran-success-box" role="status" aria-live="polite">
            <p>
              <strong>Local draft ready (not sent)</strong>
            </p>
            {draftResult.redactedWarning && (
              <p className="ran-small">
                Automatic privacy filter masked possible personal/case/vehicle identifiers before
                creating this draft.
              </p>
            )}
            <pre className="ran-pre">{draftResult.text}</pre>
          </div>
        )}
      </section>

      <section className="ran-card" aria-labelledby="ran-glossary-heading">
        <h3 id="ran-glossary-heading">{copy.glossaryTitle}</h3>
        <dl className="ran-dl">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="ran-glossary-row">
              <dt>{item.term}</dt>
              <dd>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
