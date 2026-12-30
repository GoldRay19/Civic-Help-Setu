/**
 * @file ComparisonAndBundlePanels.jsx
 * @description Side-by-side circular version comparison panel (citing both old
 * and new circulars without inferring personal eligibility) and exportable
 * JSON/CSV evidence bundle generator with strict lane separation (#5621).
 */

import { useMemo, useState } from 'react';
import { buildEvidenceBundle, compareCircularVersions } from './engine.js';
import { formatNullableValue } from './schema.js';
import { SERVICE_CATEGORY_LABELS, STATUS_LABELS } from './translations.js';

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function CitationCard({ heading, citation }) {
  if (!citation) return null;
  return (
    <div className="dtcp-subpanel">
      <h3 className="dtcp-subtitle">{heading}</h3>
      <dl className="dtcp-dl">
        <dt>Circular &amp; Version</dt>
        <dd>{citation.circularNumber} (v{citation.version})</dd>
        <dt>Jurisdiction</dt>
        <dd>{citation.jurisdictionKey}</dd>
        <dt>Status / Origin</dt>
        <dd>
          <span className={`dtcp-badge dtcp-badge--${citation.derivedStatus}`}>
            {STATUS_LABELS[citation.derivedStatus] || citation.derivedStatus}
          </span>{' '}
          <small className="dtcp-muted">{citation.dataOrigin}</small>
        </dd>
        <dt>Effective Period</dt>
        <dd>
          {formatNullableValue(citation.effectiveFrom)} →{' '}
          {formatNullableValue(citation.effectiveUntil, 'Open-ended / Unavailable')}
        </dd>
        <dt>Reviewed / Retrieved</dt>
        <dd>
          {formatNullableValue(citation.reviewedAt, 'Unreviewed')} /{' '}
          {formatNullableValue(citation.retrievedAt)}
        </dd>
        <dt>Official Source</dt>
        <dd>
          {citation.safeOfficialHref ? (
            <a href={citation.safeOfficialHref} target="_blank" rel="noopener noreferrer">
              {citation.safeOfficialHref}
            </a>
          ) : (
            'Unavailable'
          )}
        </dd>
      </dl>
    </div>
  );
}

export default function ComparisonAndBundlePanels({
  copy,
  enrichedDocuments,
  enrichedRules,
  allDocuments,
  observations,
  auditLog,
  oldDocId,
  newDocId,
  onChangeOldDocId,
  onChangeNewDocId,
  referenceDate,
  onAnnounce,
}) {
  const [includeObservations, setIncludeObservations] = useState(true);
  const [previewFormat, setPreviewFormat] = useState('json');
  const [downloadStatus, setDownloadStatus] = useState('');

  const comparison = useMemo(
    () =>
      compareCircularVersions(oldDocId, newDocId, {
        documents: allDocuments,
        rules: enrichedRules,
        referenceDate,
      }),
    [oldDocId, newDocId, allDocuments, enrichedRules, referenceDate],
  );

  const evidence = useMemo(
    () =>
      buildEvidenceBundle({
        comparison: comparison.ok ? comparison : null,
        rules: enrichedRules,
        documents: enrichedDocuments,
        observations,
        auditLog,
        includeObservations,
        generatedAt: `${referenceDate}T12:00:00Z`,
      }),
    [comparison, enrichedRules, enrichedDocuments, observations, auditLog, includeObservations, referenceDate],
  );

  const handleDownloadJson = () => {
    triggerDownload(
      evidence.jsonString,
      `transport-concession-evidence-${referenceDate}.json`,
      'application/json;charset=utf-8',
    );
    const msg = `Exported JSON evidence bundle (checksum ${evidence.checksum}).`;
    setDownloadStatus(msg);
    onAnnounce?.(msg);
  };

  const handleDownloadCsv = () => {
    triggerDownload(
      evidence.csvString,
      `transport-concession-evidence-${referenceDate}.csv`,
      'text/csv;charset=utf-8',
    );
    const msg = `Exported formula-safe CSV evidence bundle (checksum ${evidence.checksum}).`;
    setDownloadStatus(msg);
    onAnnounce?.(msg);
  };

  return (
    <div className="dtcp-stack">
      <section className="dtcp-card" aria-labelledby="dtcp-compare-heading">
        <h2 id="dtcp-compare-heading" className="dtcp-section-title">
          Circular Version Comparison &amp; Transition Analyzer
        </h2>
        <p className="dtcp-muted">
          Select an older and newer circular to inspect transition dates, route exclusions, and
          renewal implications. <strong>Eligibility is never inferred from personal data.</strong>
        </p>

        <div className="dtcp-filter-grid">
          <div className="dtcp-field">
            <label htmlFor="dtcp-old-doc">Old / Baseline Circular</label>
            <select
              id="dtcp-old-doc"
              value={oldDocId}
              onChange={(e) => onChangeOldDocId(e.target.value)}
            >
              {enrichedDocuments.map((doc) => (
                <option key={doc.documentId} value={doc.documentId}>
                  {doc.circularNumber} v{doc.version} — {doc.jurisdictionKey} ({doc.derivedStatus})
                </option>
              ))}
            </select>
          </div>
          <div className="dtcp-field">
            <label htmlFor="dtcp-new-doc">New / Compared Circular</label>
            <select
              id="dtcp-new-doc"
              value={newDocId}
              onChange={(e) => onChangeNewDocId(e.target.value)}
            >
              {enrichedDocuments.map((doc) => (
                <option key={doc.documentId} value={doc.documentId}>
                  {doc.circularNumber} v{doc.version} — {doc.jurisdictionKey} ({doc.derivedStatus})
                </option>
              ))}
            </select>
          </div>
        </div>

        {!comparison.ok ? (
          <div className="dtcp-alert dtcp-alert--danger" role="alert">
            {comparison.error}
          </div>
        ) : (
          <div className="dtcp-stack-sm">
            {comparison.warnings.length > 0 && (
              <div className="dtcp-alert dtcp-alert--warn" role="alert">
                <strong>Policy comparison warnings:</strong>
                <ul className="dtcp-list">
                  {comparison.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="dtcp-grid-2">
              <CitationCard heading="Old / Baseline Citation" citation={comparison.oldCitation} />
              <CitationCard heading="New / Compared Citation" citation={comparison.newCitation} />
            </div>

            <div className="dtcp-subpanel">
              <h3 className="dtcp-subtitle">Passenger Transition &amp; Renewal Implications</h3>
              <ul className="dtcp-list">
                <li>
                  <strong>New effective start:</strong>{' '}
                  {formatNullableValue(comparison.transitionSummary.transitionEffectiveFrom)}
                </li>
                <li>
                  <strong>Prior circular end date:</strong>{' '}
                  {formatNullableValue(comparison.transitionSummary.previousEffectiveUntil, 'Open-ended / Unavailable')}
                </li>
                <li>
                  <strong>Renewal window implication:</strong>{' '}
                  {formatNullableValue(comparison.transitionSummary.renewalImplication)}
                </li>
                <li>
                  <strong>Grace period change:</strong>{' '}
                  {comparison.transitionSummary.graceDeltaDays === null
                    ? 'Unavailable'
                    : `${comparison.transitionSummary.graceDeltaDays >= 0 ? '+' : ''}${comparison.transitionSummary.graceDeltaDays} days`}
                </li>
                <li>
                  <strong>Added service categories:</strong>{' '}
                  {comparison.transitionSummary.addedServiceCategories.length > 0
                    ? comparison.transitionSummary.addedServiceCategories
                        .map((s) => SERVICE_CATEGORY_LABELS[s] || s)
                        .join(', ')
                    : 'None'}
                </li>
                <li>
                  <strong>Removed service categories:</strong>{' '}
                  {comparison.transitionSummary.removedServiceCategories.length > 0
                    ? comparison.transitionSummary.removedServiceCategories
                        .map((s) => SERVICE_CATEGORY_LABELS[s] || s)
                        .join(', ')
                    : 'None'}
                </li>
                <li>
                  <strong>Transition guidance:</strong>{' '}
                  {formatNullableValue(comparison.transitionSummary.transitionGuidance)}
                </li>
              </ul>
              <p className="dtcp-note-sm">
                <strong>Notice:</strong> {comparison.eligibilityNotice}
              </p>
            </div>

            <div className="dtcp-table-wrap">
              <table className="dtcp-table">
                <caption>{copy.tableCaptionDiff}</caption>
                <thead>
                  <tr>
                    <th scope="col">Field</th>
                    <th scope="col">Old ({comparison.oldCitation.circularNumber})</th>
                    <th scope="col">New ({comparison.newCitation.circularNumber})</th>
                    <th scope="col">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.diffs.map((row) => (
                    <tr key={row.fieldKey} className={row.changed ? 'dtcp-row--changed' : ''}>
                      <th scope="row">{row.label}</th>
                      <td>{row.oldDisplay}</td>
                      <td>{row.newDisplay}</td>
                      <td>
                        <span className={`dtcp-change-pill dtcp-change-pill--${row.changeType}`}>
                          {row.changeType.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="dtcp-card" aria-labelledby="dtcp-bundle-heading">
        <div className="dtcp-row-between">
          <div>
            <h2 id="dtcp-bundle-heading" className="dtcp-section-title">
              Exportable Evidence Bundle
            </h2>
            <p className="dtcp-muted">
              Checksum: <code>{evidence.checksum}</code> · Authority-published records and
              user-submitted observations are exported in separate, explicitly labeled lanes.
            </p>
          </div>
          <label className="dtcp-checkbox">
            <input
              type="checkbox"
              checked={includeObservations}
              onChange={(e) => setIncludeObservations(e.target.checked)}
            />
            <span>Include separate user observations lane</span>
          </label>
        </div>

        <div className="dtcp-toolbar">
          <button type="button" className="dtcp-btn dtcp-btn--primary" onClick={handleDownloadJson}>
            Download JSON Bundle
          </button>
          <button type="button" className="dtcp-btn" onClick={handleDownloadCsv}>
            Download CSV Bundle
          </button>
          <button
            type="button"
            className={`dtcp-btn ${previewFormat === 'json' ? 'dtcp-btn--active' : 'dtcp-btn--ghost'}`}
            onClick={() => setPreviewFormat('json')}
          >
            Preview JSON
          </button>
          <button
            type="button"
            className={`dtcp-btn ${previewFormat === 'csv' ? 'dtcp-btn--active' : 'dtcp-btn--ghost'}`}
            onClick={() => setPreviewFormat('csv')}
          >
            Preview CSV
          </button>
        </div>

        {downloadStatus && (
          <p className="dtcp-note-sm" role="status">
            {downloadStatus}
          </p>
        )}

        <pre className="dtcp-code-preview" aria-label="Evidence bundle preview">
          {previewFormat === 'json' ? evidence.jsonString : evidence.csvString}
        </pre>
      </section>
    </div>
  );
}
