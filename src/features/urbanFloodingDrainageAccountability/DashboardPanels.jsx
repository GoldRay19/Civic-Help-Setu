import { useMemo, useState } from 'react';
import {
  DOCUMENT_CHECKLIST,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
} from './catalog.js';
import {
  computeAccountabilityMetrics,
  computeDocumentReadiness,
  filterHotspots,
  getSourceFreshnessSummary,
} from './engine.js';
import {
  buildPublicHotspotProjection,
  buildSafeCsv,
  formatPreparationPacketText,
  inspectAttachmentMetadata,
  sanitizeCorrectionForQueue,
} from './privacy.js';
import {
  AUTHORITY_LEVEL_LABELS,
  CORRIDOR_TYPES,
  DEPTH_BANDS,
  DISCREPANCY_TYPES,
  DRAIN_ASSET_TYPES,
  validateCorrectionReport,
  validateHotspotDraft,
} from './schema.js';

const BADGE_META = {
  fresh: { symbol: '✓', className: 'ufda-badge--ok' },
  aging: { symbol: '!', className: 'ufda-badge--warn' },
  outdated: { symbol: '×', className: 'ufda-badge--danger' },
  missing_date: { symbol: '?', className: 'ufda-badge--warn' },
  incomplete: { symbol: 'i', className: 'ufda-badge--info' },
  conflicting: { symbol: '⇄', className: 'ufda-badge--warn' },
  unavailable: { symbol: '⊘', className: 'ufda-badge--danger' },
};

export function FreshnessBadge({ freshness }) {
  const meta = BADGE_META[freshness?.state] || BADGE_META.unavailable;
  return (
    <span className={`ufda-badge ${meta.className}`}>
      <span aria-hidden="true">{meta.symbol}</span>
      {freshness?.badgeLabel || 'Unavailable'}
    </span>
  );
}

export function SourceCard({ source, freshness, onFlagSource, headingTag = 'h3' }) {
  const Heading = headingTag;
  const levelLabel = AUTHORITY_LEVEL_LABELS[source.level] || source.level;
  return (
    <article className="ufda-card" data-source-id={source.id}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'flex-start' }}>
        <div>
          <span className="ufda-badge ufda-badge--accent">{levelLabel}</span>
          <Heading style={{ marginTop: '0.45rem' }}>{source.title}</Heading>
          <p className="ufda-muted">{source.authority}</p>
        </div>
        <FreshnessBadge freshness={freshness} />
      </div>

      <p style={{ margin: '0.55rem 0' }}>{source.scopeSummary}</p>

      {freshness.state !== 'fresh' && (
        <div className="ufda-alert ufda-alert--warn" role="note">
          <strong>Data note ({freshness.state}):</strong> {freshness.message}
        </div>
      )}

      <dl className="ufda-meta-list">
        <div>
          <dt>Source ID</dt>
          <dd>{source.id}</dd>
        </div>
        <div>
          <dt>Official URL</dt>
          <dd>
            {source.sourceUrl ? (
              <a
                className="ufda-source-link"
                href={source.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {source.sourceUrl}
              </a>
            ) : (
              <span>Unavailable ({source.availabilityNote || 'No public feed'})</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Missing date'}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
        <div>
          <dt>Authority level</dt>
          <dd>{levelLabel}</dd>
        </div>
      </dl>

      {onFlagSource && (
        <button
          type="button"
          className="ufda-btn ufda-no-print"
          onClick={() => onFlagSource(source.id)}
        >
          Flag / report correction for {source.id}
        </button>
      )}
    </article>
  );
}

function triggerTextDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function GuidedRoutingPanel({
  draft,
  onUpdateDraft,
  resolution,
  onFlagSource,
  onGoToDocuments,
}) {
  return (
    <div className="ufda-panel">
      <section className="ufda-card" aria-labelledby="ufda-routing-heading">
        <h2 id="ufda-routing-heading">Decision points: identify the right authority</h2>
        <p className="ufda-muted">
          Choose your local context. This tool maps Central, State, District, and Local Body responsibilities without submitting anything.
        </p>

        <fieldset className="ufda-fieldset" style={{ marginTop: '0.85rem' }}>
          <legend>1. Safety &amp; location context</legend>
          <label className="ufda-checkbox-row" style={{ marginBottom: '0.7rem' }}>
            <input
              type="checkbox"
              checked={Boolean(draft.immediateDanger)}
              onChange={(e) => onUpdateDraft({ immediateDanger: e.target.checked })}
            />
            <span>
              <strong>Immediate danger present</strong> (open manhole, downed power line, trapped person, or fast-moving water)
            </span>
          </label>

          <div className="ufda-grid-2">
            <div className="ufda-field">
              <label htmlFor="ufda-jurisdiction">State / City / Local body</label>
              <select
                id="ufda-jurisdiction"
                className="ufda-select"
                value={draft.jurisdictionId}
                onChange={(e) => onUpdateDraft({ jurisdictionId: e.target.value })}
              >
                {JURISDICTIONS.map((j) => (
                  <option key={j.id} value={j.id}>{j.label}</option>
                ))}
              </select>
            </div>

            <div className="ufda-field">
              <label htmlFor="ufda-corridor">Road or corridor ownership</label>
              <select
                id="ufda-corridor"
                className="ufda-select"
                value={draft.corridorType}
                onChange={(e) => onUpdateDraft({ corridorType: e.target.value })}
              >
                {CORRIDOR_TYPES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="ufda-field">
              <label htmlFor="ufda-drain-type">Drainage asset type</label>
              <select
                id="ufda-drain-type"
                className="ufda-select"
                value={draft.drainAssetType}
                onChange={(e) => onUpdateDraft({ drainAssetType: e.target.value })}
              >
                {DRAIN_ASSET_TYPES.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
            </div>

            <div className="ufda-field">
              <label htmlFor="ufda-depth-band">Observed water depth band</label>
              <select
                id="ufda-depth-band"
                className="ufda-select"
                value={draft.depthBand}
                onChange={(e) => onUpdateDraft({ depthBand: e.target.value })}
              >
                {DEPTH_BANDS.map((d) => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="ufda-grid-2" style={{ marginTop: '0.8rem' }}>
            <label className="ufda-checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(draft.recurringHotspot)}
                onChange={(e) => onUpdateDraft({ recurringHotspot: e.target.checked })}
              />
              <span>Recurring hotspot (flooded more than once at the same spot)</span>
            </label>
            <label className="ufda-checkbox-row">
              <input
                type="checkbox"
                checked={Boolean(draft.priorReferencePresent)}
                onChange={(e) => onUpdateDraft({ priorReferencePresent: e.target.checked })}
              />
              <span>I already have a prior official complaint number (escalation check)</span>
            </label>
          </div>
        </fieldset>
      </section>

      <section className="ufda-card" aria-labelledby="ufda-resolved-heading">
        <h2 id="ufda-resolved-heading">Resolved authority route</h2>
        <p className="ufda-muted">{resolution.jurisdiction.agencySplitNote}</p>
        <ul>
          {resolution.routingReasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>

        {resolution.hasDataCaveat && (
          <div className="ufda-alert ufda-alert--warn" role="note">
            <strong>Verify before filing:</strong> One or more matched records are marked outdated, missing-date, incomplete, conflicting, or unavailable. Check the linked official portal directly.
          </div>
        )}

        <div className="ufda-grid-2" style={{ marginTop: '0.9rem' }}>
          {resolution.primarySources.map(({ source, freshness }) => (
            <SourceCard
              key={source.id}
              source={source}
              freshness={freshness}
              onFlagSource={onFlagSource}
            />
          ))}
        </div>

        <h3 style={{ marginTop: '1.1rem' }}>Secondary &amp; oversight channels (Central / State / District)</h3>
        <div className="ufda-grid-2" style={{ marginTop: '0.6rem' }}>
          {resolution.secondarySources.map(({ source, freshness }) => (
            <SourceCard
              key={source.id}
              source={source}
              freshness={freshness}
              onFlagSource={onFlagSource}
            />
          ))}
        </div>

        <div style={{ marginTop: '1rem' }}>
          <button type="button" className="ufda-btn ufda-btn--primary" onClick={onGoToDocuments}>
            Continue to Documents &amp; Local Draft
          </button>
        </div>
      </section>

      <section className="ufda-card" aria-labelledby="ufda-stages-heading">
        <h2 id="ufda-stages-heading">Official process stages (what each status means)</h2>
        <ol className="ufda-steps">
          {PROCESS_STAGES.map((stage) => (
            <li key={stage.id} className="ufda-step">
              <strong>{stage.title}</strong>
              <p style={{ margin: '0.25rem 0' }}>{stage.meaning}</p>
              <p className="ufda-muted">{stage.officialStatusNote}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="ufda-card" aria-labelledby="ufda-escalation-heading">
        <h2 id="ufda-escalation-heading">Safe escalation ladder</h2>
        <div className="ufda-table-wrap">
          <table className="ufda-table">
            <caption>Ordered escalation channels across Local Body, State, District, and Central levels</caption>
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">When to use</th>
                <th scope="col">Official reference &amp; freshness</th>
              </tr>
            </thead>
            <tbody>
              {resolution.recommendedEscalation.map((step) => (
                <tr key={step.id}>
                  <td>
                    <strong>{step.level}</strong>
                    {step.highlighted && (
                      <div><span className="ufda-badge ufda-badge--accent">Relevant now</span></div>
                    )}
                  </td>
                  <td>{step.whenToUse}</td>
                  <td>
                    {step.source?.sourceUrl ? (
                      <a
                        className="ufda-source-link"
                        href={step.source.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {step.source.authority}
                      </a>
                    ) : (
                      <span>Unavailable</span>
                    )}
                    <div style={{ marginTop: '0.25rem' }}>
                      <FreshnessBadge freshness={step.freshness} />
                      <span className="ufda-muted" style={{ marginLeft: '0.4rem' }}>
                        Verified: {step.source?.lastVerifiedDate || 'Missing'} · {step.source?.ruleVersion}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function DocumentsDraftPanel({
  draft,
  onUpdateDraft,
  checkedDocs,
  onToggleDoc,
  resolution,
  isOffline,
  onAnnounce,
}) {
  const [validationErrors, setValidationErrors] = useState({});
  const [privacyAck, setPrivacyAck] = useState(false);
  const [attachmentResult, setAttachmentResult] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState('');

  const readiness = useMemo(() => computeDocumentReadiness(checkedDocs), [checkedDocs]);
  const projection = useMemo(() => buildPublicHotspotProjection(draft), [draft]);
  const packetText = useMemo(
    () => formatPreparationPacketText(projection, resolution, DOCUMENT_CHECKLIST, checkedDocs),
    [projection, resolution, checkedDocs],
  );

  const exportAllowed = privacyAck && !projection.hasBlockingData && Object.keys(validationErrors).length === 0;

  function handleValidateDraft() {
    const result = validateHotspotDraft(draft);
    setValidationErrors(result.fieldErrors);
    if (result.valid) {
      onAnnounce('Local draft validated. Remember: nothing is submitted to any government authority.');
    } else {
      onAnnounce(`Draft has ${Object.keys(result.fieldErrors).length} validation issue(s) to fix.`);
    }
  }

  function handleAttachmentChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      setAttachmentResult(null);
      return;
    }
    const result = inspectAttachmentMetadata(file);
    setAttachmentResult(result);
    onAnnounce(result.allowed ? 'Attachment checked locally only; no file uploaded.' : result.reason);
  }

  async function handleCopyPacket() {
    if (!exportAllowed) return;
    try {
      await navigator.clipboard.writeText(packetText);
      setCopyFeedback('Copied local preparation packet (not submitted).');
      onAnnounce('Copied preparation packet to clipboard.');
    } catch {
      setCopyFeedback('Clipboard unavailable in this browser. Use Download .txt instead.');
    }
  }

  function handleDownloadPacket() {
    if (!exportAllowed) return;
    triggerTextDownload('urban-flooding-preparation-packet.txt', packetText, 'text/plain;charset=utf-8');
    onAnnounce('Downloaded local preparation packet as text file.');
  }

  return (
    <div className="ufda-panel">
      <section className="ufda-card" aria-labelledby="ufda-checklist-heading">
        <h2 id="ufda-checklist-heading">Document &amp; evidence preparation checklist</h2>
        <p className="ufda-muted">
          {readiness.completedTotal}/{readiness.totalCount} items checked ({readiness.percent}%). Required: {readiness.completedRequired}/{readiness.requiredCount}.
        </p>
        <div
          className="ufda-progress-track"
          role="progressbar"
          aria-valuenow={readiness.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Document preparation progress"
        >
          <div className="ufda-progress-fill" style={{ width: `${readiness.percent}%` }} />
        </div>

        <ul className="ufda-steps">
          {DOCUMENT_CHECKLIST.map((item) => (
            <li key={item.id} className="ufda-step">
              <label className="ufda-checkbox-row">
                <input
                  type="checkbox"
                  checked={checkedDocs.includes(item.id)}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  <strong>{item.title}</strong>{' '}
                  {item.required && <span className="ufda-badge ufda-badge--accent">Required</span>}
                  <div className="ufda-muted">{item.hint}</div>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="ufda-card" aria-labelledby="ufda-draft-heading">
        <h2 id="ufda-draft-heading">Local-only hotspot preparation draft</h2>
        <p className="ufda-muted">
          Minimize personal data: do not enter your full name, phone, email, Aadhaar, house number, or exact GPS coordinates. Saved only in this browser.
        </p>

        <div className="ufda-grid-2" style={{ marginTop: '0.8rem' }}>
          <div className="ufda-field">
            <label htmlFor="ufda-ward">General ward / zone label</label>
            <input
              id="ufda-ward"
              type="text"
              className="ufda-input"
              value={draft.wardOrZone}
              aria-invalid={Boolean(validationErrors.wardOrZone)}
              aria-describedby={validationErrors.wardOrZone ? 'ufda-ward-err' : undefined}
              placeholder="e.g., Ward K-East (no flat/house number)"
              onChange={(e) => {
                onUpdateDraft({ wardOrZone: e.target.value });
                if (validationErrors.wardOrZone) {
                  setValidationErrors((prev) => ({ ...prev, wardOrZone: undefined }));
                }
              }}
            />
            {validationErrors.wardOrZone && (
              <p id="ufda-ward-err" className="ufda-field-error" role="alert">{validationErrors.wardOrZone}</p>
            )}
          </div>

          <div className="ufda-field">
            <label htmlFor="ufda-landmark">Public landmark / intersection</label>
            <input
              id="ufda-landmark"
              type="text"
              className="ufda-input"
              value={draft.publicLandmark}
              aria-invalid={Boolean(validationErrors.publicLandmark)}
              aria-describedby={validationErrors.publicLandmark ? 'ufda-landmark-err' : undefined}
              placeholder="e.g., Outside Main Bus Depot subway"
              onChange={(e) => {
                onUpdateDraft({ publicLandmark: e.target.value });
                if (validationErrors.publicLandmark) {
                  setValidationErrors((prev) => ({ ...prev, publicLandmark: undefined }));
                }
              }}
            />
            {validationErrors.publicLandmark && (
              <p id="ufda-landmark-err" className="ufda-field-error" role="alert">{validationErrors.publicLandmark}</p>
            )}
          </div>

          <div className="ufda-field">
            <label htmlFor="ufda-date">Observation date</label>
            <input
              id="ufda-date"
              type="date"
              className="ufda-input"
              value={draft.observedDate}
              aria-invalid={Boolean(validationErrors.observedDate)}
              aria-describedby={validationErrors.observedDate ? 'ufda-date-err' : undefined}
              onChange={(e) => {
                onUpdateDraft({ observedDate: e.target.value });
                if (validationErrors.observedDate) {
                  setValidationErrors((prev) => ({ ...prev, observedDate: undefined }));
                }
              }}
            />
            {validationErrors.observedDate && (
              <p id="ufda-date-err" className="ufda-field-error" role="alert">{validationErrors.observedDate}</p>
            )}
          </div>
        </div>

        <div className="ufda-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="ufda-summary">Observation summary (15–800 characters)</label>
          <textarea
            id="ufda-summary"
            className="ufda-textarea"
            value={draft.summary}
            aria-invalid={Boolean(validationErrors.summary)}
            aria-describedby={validationErrors.summary ? 'ufda-summary-err' : undefined}
            placeholder="Describe blocked grate, water depth band, duration after rain, and whether odor suggests sewage/effluent."
            onChange={(e) => {
              onUpdateDraft({ summary: e.target.value });
              if (validationErrors.summary) {
                setValidationErrors((prev) => ({ ...prev, summary: undefined }));
              }
            }}
          />
          {validationErrors.summary && (
            <p id="ufda-summary-err" className="ufda-field-error" role="alert">{validationErrors.summary}</p>
          )}
        </div>

        <div className="ufda-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="ufda-attachment">Local attachment safety check (optional, never uploaded)</label>
          <input
            id="ufda-attachment"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            onChange={handleAttachmentChange}
          />
          {attachmentResult && !attachmentResult.allowed && (
            <div className="ufda-alert ufda-alert--danger" role="alert">{attachmentResult.reason}</div>
          )}
          {attachmentResult && attachmentResult.allowed && (
            <div className="ufda-alert ufda-alert--info" role="note">
              <strong>Local check passed:</strong> {attachmentResult.name} ({attachmentResult.sizeBytes} bytes).
              <ul>
                {attachmentResult.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
          )}
        </div>

        <details style={{ marginTop: '0.9rem' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>
            Optional private reminder note (excluded from preview &amp; export)
          </summary>
          <div className="ufda-field" style={{ marginTop: '0.5rem' }}>
            <label htmlFor="ufda-private-note">Private note (local only, never included in redacted exports)</label>
            <textarea
              id="ufda-private-note"
              className="ufda-textarea"
              value={draft.privateNote || ''}
              placeholder="e.g., My personal acknowledgement receipt ID or follow-up reminder."
              onChange={(e) => onUpdateDraft({ privateNote: e.target.value })}
            />
          </div>
        </details>

        <div style={{ marginTop: '0.9rem' }}>
          <button type="button" className="ufda-btn ufda-btn--primary" onClick={handleValidateDraft}>
            Validate local draft
          </button>
        </div>
      </section>

      <section className="ufda-card" aria-labelledby="ufda-preview-heading">
        <h2 id="ufda-preview-heading">Redacted local preview &amp; privacy-gated export</h2>
        <p className="ufda-muted">
          Status: <strong>NOT submitted to any government authority</strong>. Private notes are strictly excluded below.
        </p>

        {projection.hasBlockingData && (
          <div className="ufda-alert ufda-alert--danger" role="alert">
            <strong>Export blocked:</strong> {projection.blockedReason}
          </div>
        )}

        {projection.hasSensitiveData && !projection.hasBlockingData && (
          <div className="ufda-alert ufda-alert--warn" role="alert">
            <strong>Sensitive data auto-redacted in preview:</strong>{' '}
            {projection.findings.map((f) => `${f.label} (${f.count})`).join(', ')}.
          </div>
        )}

        <pre className="ufda-preview-box" style={{ marginTop: '0.7rem' }}>{packetText}</pre>

        <label className="ufda-checkbox-row" style={{ marginTop: '0.8rem' }}>
          <input
            type="checkbox"
            checked={privacyAck}
            onChange={(e) => setPrivacyAck(e.target.checked)}
          />
          <span>
            I confirm this packet is for local preparation only (not an official submission) and contains no unredacted personal or critical-infrastructure details.
          </span>
        </label>

        <div className="ufda-utility-row" style={{ marginTop: '0.75rem' }}>
          <button
            type="button"
            className="ufda-btn ufda-btn--primary"
            disabled={!exportAllowed}
            onClick={handleCopyPacket}
          >
            Copy packet
          </button>
          <button
            type="button"
            className="ufda-btn"
            disabled={!exportAllowed}
            onClick={handleDownloadPacket}
          >
            Download .txt packet
          </button>
          <button
            type="button"
            className="ufda-btn ufda-no-print"
            disabled={!exportAllowed}
            onClick={() => window.print()}
          >
            Print packet
          </button>
        </div>
        {isOffline && (
          <p className="ufda-muted">Offline mode: local preview and .txt download still work; official portal links require connectivity.</p>
        )}
        {copyFeedback && <p className="ufda-muted" role="status">{copyFeedback}</p>}
      </section>
    </div>
  );
}

export function AccountabilityPanel({ referenceDate, onFlagSource, onAnnounce }) {
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  const filtered = useMemo(
    () => filterHotspots({ query, state: stateFilter, status: statusFilter, freshness: freshnessFilter }, referenceDate),
    [query, stateFilter, statusFilter, freshnessFilter, referenceDate],
  );
  const metrics = useMemo(
    () => computeAccountabilityMetrics(filtered, OFFICIAL_SOURCES, referenceDate),
    [filtered, referenceDate],
  );

  function resetFilters() {
    setQuery('');
    setStateFilter('all');
    setStatusFilter('all');
    setFreshnessFilter('all');
  }

  function exportSafeAuditCsv() {
    const csv = buildSafeCsv(
      ['Sample ID', 'State', 'Ward Label', 'Landmark', 'Recurrence', 'Status (Illustrative)', 'Source ID', 'Freshness', 'Verified Date'],
      filtered.map((item) => [
        item.id,
        item.state,
        item.wardLabel,
        item.landmark,
        item.recurrenceCount,
        item.statusLabel,
        item.linkedSourceId,
        item.freshness.badgeLabel,
        item.source?.lastVerifiedDate || 'missing',
      ]),
    );
    triggerTextDownload('illustrative-drainage-accountability-audit.csv', csv, 'text/csv;charset=utf-8');
    onAnnounce('Exported formula-safe illustrative CSV audit table.');
  }

  return (
    <div className="ufda-panel">
      <section className="ufda-card" aria-labelledby="ufda-acct-heading">
        <h2 id="ufda-acct-heading">Drainage accountability tracker (illustrative sample data)</h2>
        <div className="ufda-alert ufda-alert--info" role="note">
          <strong>Not live telemetry or official findings:</strong> Rows below are illustrative scenarios demonstrating repeat-incident tracking, multi-agency handover disputes, incomplete utility coverage, and outdated source verification. Live pumping feeds are explicitly unavailable.
        </div>

        <div className="ufda-kpi-grid" style={{ marginTop: '0.9rem' }}>
          <div className="ufda-kpi">
            <span className="ufda-kpi-value">{metrics.totalSamples}</span>
            <span className="ufda-kpi-label">Matching illustrative rows</span>
          </div>
          <div className="ufda-kpi">
            <span className="ufda-kpi-value">{metrics.recurringCount}</span>
            <span className="ufda-kpi-label">Repeat-incident rows (2+)</span>
          </div>
          <div className="ufda-kpi">
            <span className="ufda-kpi-value">{metrics.disputeCount}</span>
            <span className="ufda-kpi-label">Agency-split disputes</span>
          </div>
          <div className="ufda-kpi">
            <span className="ufda-kpi-value">{metrics.caveatSourceCount}/{metrics.totalSources}</span>
            <span className="ufda-kpi-label">Sources with freshness/data caveat</span>
          </div>
        </div>

        <div className="ufda-grid-3" style={{ marginTop: '1rem' }}>
          <div className="ufda-field">
            <label htmlFor="ufda-search">Search sample hotspots</label>
            <input
              id="ufda-search"
              type="search"
              className="ufda-input"
              value={query}
              placeholder="Ward, landmark, dispute..."
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="ufda-field">
            <label htmlFor="ufda-state-filter">State</label>
            <select
              id="ufda-state-filter"
              className="ufda-select"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
            >
              <option value="all">All states</option>
              <option value="Maharashtra">Maharashtra</option>
              <option value="Delhi">Delhi</option>
              <option value="Tamil Nadu">Tamil Nadu</option>
              <option value="Karnataka">Karnataka</option>
            </select>
          </div>
          <div className="ufda-field">
            <label htmlFor="ufda-status-filter">Illustrative status</label>
            <select
              id="ufda-status-filter"
              className="ufda-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="chronic_gap">Recurring post-desilt pooling</option>
              <option value="jurisdiction_dispute">Agency handover dispute</option>
              <option value="incomplete_data">Incomplete utility split</option>
              <option value="needs_reverification">Source outdated</option>
              <option value="monitoring">Monitoring</option>
            </select>
          </div>
          <div className="ufda-field">
            <label htmlFor="ufda-freshness-filter">Linked source freshness</label>
            <select
              id="ufda-freshness-filter"
              className="ufda-select"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All freshness states</option>
              <option value="fresh">Fresh</option>
              <option value="aging">Aging</option>
              <option value="outdated">Outdated</option>
              <option value="incomplete">Incomplete</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>

        <div className="ufda-utility-row" style={{ marginTop: '0.8rem' }}>
          <button type="button" className="ufda-btn" onClick={exportSafeAuditCsv} disabled={filtered.length === 0}>
            Export formula-safe CSV
          </button>
          <button type="button" className="ufda-btn" onClick={resetFilters}>
            Reset filters
          </button>
        </div>
      </section>

      <section className="ufda-card">
        {filtered.length === 0 ? (
          <div className="ufda-empty">
            <h3>No illustrative hotspots match your filters</h3>
            <p className="ufda-muted">Try clearing the search query or widening the state/freshness filters.</p>
            <button type="button" className="ufda-btn ufda-btn--primary" onClick={resetFilters}>
              Clear all filters
            </button>
          </div>
        ) : (
          <div className="ufda-table-wrap">
            <table className="ufda-table">
              <caption>Illustrative urban flooding hotspots (non-official) with linked source freshness</caption>
              <thead>
                <tr>
                  <th scope="col">ID &amp; Area</th>
                  <th scope="col">Status (Illustrative)</th>
                  <th scope="col">Recurrence</th>
                  <th scope="col">Authority, URL &amp; Freshness</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.id}</strong> — {item.state}
                      <div>{item.wardLabel}</div>
                      <div className="ufda-muted">{item.landmark}</div>
                    </td>
                    <td>
                      {item.statusLabel}
                      <div className="ufda-muted">{item.note}</div>
                    </td>
                    <td>{item.recurrenceCount}x</td>
                    <td>
                      {item.source?.sourceUrl ? (
                        <a
                          className="ufda-source-link"
                          href={item.source.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.source.authority}
                        </a>
                      ) : (
                        <span>Unavailable</span>
                      )}
                      <div style={{ marginTop: '0.25rem' }}>
                        <FreshnessBadge freshness={item.freshness} />
                      </div>
                      <div className="ufda-muted">
                        Verified: {item.source?.lastVerifiedDate || 'Missing'} · {item.source?.ruleVersion}
                      </div>
                      <button
                        type="button"
                        className="ufda-btn"
                        style={{ marginTop: '0.4rem', minHeight: '36px' }}
                        onClick={() => onFlagSource(item.linkedSourceId)}
                      >
                        Flag source
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function SourcesCorrectionsPanel({
  referenceDate,
  selectedSourceId,
  onSelectSourceId,
  correctionQueue,
  onAddCorrection,
  onAnnounce,
}) {
  const [discrepancyType, setDiscrepancyType] = useState('outdated_rule');
  const [description, setDescription] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [errors, setErrors] = useState({});

  const entries = useMemo(
    () => getSourceFreshnessSummary(OFFICIAL_SOURCES, referenceDate),
    [referenceDate],
  );

  function handleSubmit(event) {
    event.preventDefault();
    const candidate = {
      targetSourceId: selectedSourceId || OFFICIAL_SOURCES[0].id,
      discrepancyType,
      description,
      suggestedUrl,
    };
    const result = validateCorrectionReport(candidate);
    if (!result.valid) {
      setErrors(result.fieldErrors);
      onAnnounce('Please fix the highlighted correction report fields.');
      return;
    }
    const sanitized = sanitizeCorrectionForQueue(candidate, new Date().toISOString());
    if (sanitized.blocked) {
      setErrors({ description: 'Remove passwords, OTPs, or critical-infrastructure details before queuing.' });
      return;
    }
    onAddCorrection(sanitized);
    setDescription('');
    setSuggestedUrl('');
    setErrors({});
    onAnnounce(`Correction ${sanitized.id} queued locally. Official catalog was not modified.`);
  }

  return (
    <div className="ufda-panel">
      <section className="ufda-card" aria-labelledby="ufda-correction-heading">
        <h2 id="ufda-correction-heading">Report an outdated rule, broken link, or data issue</h2>
        <p className="ufda-muted">
          Reports are PII-redacted and stored only in your local browser queue (`mutatesOfficialCatalog: false`). Maintainers verify official `.gov.in`/`.nic.in` sources before updating the catalog via pull request.
        </p>

        <form onSubmit={handleSubmit} noValidate style={{ marginTop: '0.85rem' }}>
          <div className="ufda-grid-2">
            <div className="ufda-field">
              <label htmlFor="ufda-cor-source">Source record</label>
              <select
                id="ufda-cor-source"
                className="ufda-select"
                value={selectedSourceId}
                onChange={(e) => onSelectSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>{s.id} — {s.authority}</option>
                ))}
              </select>
            </div>
            <div className="ufda-field">
              <label htmlFor="ufda-cor-type">Discrepancy type</label>
              <select
                id="ufda-cor-type"
                className="ufda-select"
                value={discrepancyType}
                onChange={(e) => setDiscrepancyType(e.target.value)}
              >
                {DISCREPANCY_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="ufda-field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="ufda-cor-url">Suggested official replacement URL (optional, HTTPS .gov.in / .nic.in only)</label>
            <input
              id="ufda-cor-url"
              type="url"
              className="ufda-input"
              value={suggestedUrl}
              aria-invalid={Boolean(errors.suggestedUrl)}
              aria-describedby={errors.suggestedUrl ? 'ufda-cor-url-err' : undefined}
              placeholder="https://example.gov.in/..."
              onChange={(e) => {
                setSuggestedUrl(e.target.value);
                if (errors.suggestedUrl) setErrors((prev) => ({ ...prev, suggestedUrl: undefined }));
              }}
            />
            {errors.suggestedUrl && (
              <p id="ufda-cor-url-err" className="ufda-field-error" role="alert">{errors.suggestedUrl}</p>
            )}
          </div>

          <div className="ufda-field" style={{ marginTop: '0.8rem' }}>
            <label htmlFor="ufda-cor-desc">What needs correction? (15–800 characters; no personal data)</label>
            <textarea
              id="ufda-cor-desc"
              className="ufda-textarea"
              value={description}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'ufda-cor-desc-err' : undefined}
              placeholder="Cite the circular number, missing ward split, or broken path."
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
              }}
            />
            {errors.description && (
              <p id="ufda-cor-desc-err" className="ufda-field-error" role="alert">{errors.description}</p>
            )}
          </div>

          <div style={{ marginTop: '0.8rem' }}>
            <button type="submit" className="ufda-btn ufda-btn--primary">
              Queue sanitized correction locally
            </button>
          </div>
        </form>

        <h3 style={{ marginTop: '1.1rem' }}>Local correction queue ({correctionQueue.length})</h3>
        {correctionQueue.length === 0 ? (
          <p className="ufda-muted">No local correction reports queued yet.</p>
        ) : (
          <ul className="ufda-steps">
            {correctionQueue.map((item) => (
              <li key={item.id} className="ufda-step">
                <strong>{item.id}</strong> · {item.targetSourceId} · {item.status}
                <p style={{ margin: '0.25rem 0' }}>{item.description}</p>
                <p className="ufda-muted">
                  Redaction applied: {item.redactionApplied ? 'Yes' : 'No'} · Modifies official catalog: No
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ufda-card" aria-labelledby="ufda-catalog-heading">
        <h2 id="ufda-catalog-heading">All official source records ({entries.length})</h2>
        <div className="ufda-grid-2" style={{ marginTop: '0.75rem' }}>
          {entries.map(({ source, freshness }) => (
            <SourceCard
              key={source.id}
              source={source}
              freshness={freshness}
              onFlagSource={onSelectSourceId}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
