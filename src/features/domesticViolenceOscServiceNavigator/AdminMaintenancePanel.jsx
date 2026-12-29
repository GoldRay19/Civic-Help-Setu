/**
 * @file AdminMaintenancePanel.jsx
 * @description Local-only maintainer/administrator governance panel for Issue #7291.
 * Displays source freshness metrics, release history, and validates PR-ready JSON
 * source record drafts WITHOUT writing to any backend or live catalog.
 */

import { useMemo, useState } from 'react';
import { GUIDE_META, OFFICIAL_SOURCES, RELEASE_HISTORY } from './catalog.js';
import { auditSources, validateAdminSourceDraft } from './engine.js';
import { StatusBadge } from './ServicePanels.jsx';

const SAMPLE_DRAFT = JSON.stringify(
  {
    id: 'src-sample-state-wcd',
    title: 'Sample State Women and Child Development Department',
    authority: 'Department of Women and Child Development',
    jurisdiction: 'Example State',
    tier: 'state',
    url: 'https://wcd.gov.in/',
    ruleVersion: 'STATE-WCD-2026',
    lastVerifiedDate: '2026-12-29',
    dataStatus: 'verified',
    dataKind: 'official_reference',
    coverageNote: 'Official nodal portal for Sakhi OSC and Protection Officer notices.',
    limitationNote: 'Live bed occupancy not integrated; verify via 181.',
  },
  null,
  2,
);

export function AdminMaintenancePanel() {
  const [draftText, setDraftText] = useState(SAMPLE_DRAFT);
  const [validationResult, setValidationResult] = useState(null);

  const audit = useMemo(
    () => auditSources(OFFICIAL_SOURCES, GUIDE_META.referenceDate),
    [],
  );

  const handleValidate = () => {
    setValidationResult(validateAdminSourceDraft(draftText, GUIDE_META.referenceDate));
  };

  const handleResetSample = () => {
    setDraftText(SAMPLE_DRAFT);
    setValidationResult(null);
  };

  return (
    <section aria-labelledby="dvosc-admin-heading" className="dvosc-panel">
      <h2 id="dvosc-admin-heading">Administrator Content Maintenance (Local-Only)</h2>
      <p className="dvosc-note">
        <strong>Governance Boundary:</strong> Civic Help Setu has no live admin backend write path
        in this tool. Use this panel to audit source freshness and validate a PR-ready JSON patch
        locally before submitting a reviewed Pull Request.
      </p>

      <div className="dvosc-metrics-grid" aria-label="Source freshness audit summary">
        <div className="dvosc-metric">
          <span className="dvosc-metric__value">{audit.counts.total}</span>
          <span className="dvosc-metric__label">Total Records</span>
        </div>
        <div className="dvosc-metric">
          <span className="dvosc-metric__value">{audit.counts.verified}</span>
          <span className="dvosc-metric__label">Verified</span>
        </div>
        <div className="dvosc-metric">
          <span className="dvosc-metric__value">{audit.counts.stale}</span>
          <span className="dvosc-metric__label">Stale (&gt;{GUIDE_META.staleThresholdDays}d)</span>
        </div>
        <div className="dvosc-metric">
          <span className="dvosc-metric__value">{audit.counts.conflicting}</span>
          <span className="dvosc-metric__label">Conflicting</span>
        </div>
        <div className="dvosc-metric">
          <span className="dvosc-metric__value">{audit.counts.expired}</span>
          <span className="dvosc-metric__label">Expired</span>
        </div>
        <div className="dvosc-metric">
          <span className="dvosc-metric__value">
            {audit.counts.unavailable + audit.counts.missing}
          </span>
          <span className="dvosc-metric__label">Unavailable / Missing</span>
        </div>
      </div>

      <div className="dvosc-subblock">
        <h3>Validate Proposed Official Source JSON Draft</h3>
        <p className="dvosc-meta">
          Checks required fields, strict ISO dates, official HTTPS <code>.gov.in</code> /{' '}
          <code>.nic.in</code> domains, stale age thresholds, and automatically redacts accidental PII.
        </p>
        <label className="dvosc-field">
          <span>Source record JSON draft</span>
          <textarea
            rows={12}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            spellCheck="false"
            className="dvosc-textarea"
          />
        </label>
        <div className="dvosc-actions">
          <button type="button" className="dvosc-btn dvosc-btn--primary" onClick={handleValidate}>
            Validate Source Draft
          </button>
          <button type="button" className="dvosc-btn" onClick={handleResetSample}>
            Load Sample Draft
          </button>
        </div>

        {validationResult && (
          <div
            className={`dvosc-callout ${validationResult.valid ? 'dvosc-callout--success' : 'dvosc-callout--error'}`}
            role={validationResult.valid ? 'status' : 'alert'}
            aria-live="polite"
          >
            <div className="dvosc-source-card__top">
              <strong>
                {validationResult.valid
                  ? 'Draft valid for Pull Request review (not saved to live data).'
                  : 'Draft validation failed:'}
              </strong>
              {validationResult.freshness && (
                <StatusBadge status={validationResult.freshness.effectiveStatus} />
              )}
            </div>

            {validationResult.errors.length > 0 && (
              <ul className="dvosc-list">
                {validationResult.errors.map((err, idx) => (
                  <li key={`err-${idx}`}>{err}</li>
                ))}
              </ul>
            )}

            {validationResult.warnings.length > 0 && (
              <ul className="dvosc-list">
                {validationResult.warnings.map((warn, idx) => (
                  <li key={`warn-${idx}`}>{warn}</li>
                ))}
              </ul>
            )}

            {validationResult.sanitizedDraft && (
              <details className="dvosc-details" open={validationResult.valid}>
                <summary>Sanitized PR-ready JSON preview</summary>
                <pre className="dvosc-code">
                  {JSON.stringify(validationResult.sanitizedDraft, null, 2)}
                </pre>
              </details>
            )}
          </div>
        )}
      </div>

      <div className="dvosc-subblock">
        <h3>Content-Update Process &amp; Release Log</h3>
        <ol className="dvosc-list">
          <li>Re-verify official HTTPS <code>.gov.in</code> / <code>.nic.in</code> URLs every 90–180 days.</li>
          <li>Never guess broken URLs or fabricate live shelter occupancy — mark records as <code>unavailable</code>, <code>conflicting</code>, <code>expired</code>, or <code>missing</code>.</li>
          <li>Update <code>catalog.js</code> and bump <code>GUIDE_META.ruleVersion</code> via reviewed Pull Request.</li>
          <li>Run unit tests, UI tests, SSR test, ESLint, security lint, and production build before merging.</li>
        </ol>
        <ul className="dvosc-list">
          {RELEASE_HISTORY.map((rel) => (
            <li key={rel.version}>
              <strong>v{rel.version}</strong> ({rel.date}): {rel.summary}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
