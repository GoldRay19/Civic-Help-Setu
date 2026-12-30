/**
 * @file WorkflowPanels.jsx
 * @description Modular, accessible workflow panels for Issue #6892:
 * Decision Guide, Payment Reconciliation, Document Prep & Status Explainers,
 * Sources & Correction Reporting, and Privacy & Storage.
 */

import { useMemo, useState } from 'react';
import {
  CORRECTION_CATEGORIES,
  CYCLE_STATUSES,
  GRIEVANCE_PROGRESS_OPTIONS,
  ISSUE_SCENARIOS,
  JURISDICTION_LEVELS,
  PENSION_TRACKS,
  SETTING_TYPES,
  SOCIAL_SUB_SCHEMES,
} from './schema.js';
import { detectSensitiveData, sanitizeOfficialUrl } from './privacy.js';
import {
  OFFICIAL_SOURCES,
  PRIVACY_NOTICE,
  STATE_PROFILES,
  STATUS_EXPLAINERS,
} from './sources.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildEscalationPacketDraft,
  exportPrivateSummaryJson,
  exportPublicSourcesCsv,
  filterStatusExplainers,
  listPublicSources,
  resolvePensionRoute,
  summarizeReconciliation,
  validateReconciliationCycle,
} from './workflowEngine.js';

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
}

function SourceCard({ source, isOnline, onReportSource }) {
  const safeUrl = sanitizeOfficialUrl(source.url);
  const badgeClass = `prg6892-badge prg6892-badge--${source.freshness.state}`;

  return (
    <article className="prg6892-source-card" aria-label={source.title}>
      <span className={badgeClass}>{source.freshness.badgeLabel}</span>
      <h3>{source.title}</h3>
      <dl className="prg6892-source-meta">
        <dt>Authority</dt>
        <dd>{source.issuingAuthority}</dd>
        <dt>Level</dt>
        <dd>{source.jurisdictionLevel.replace(/_/g, ' ')}</dd>
        <dt>Geography</dt>
        <dd>{source.applicableGeography}</dd>
        <dt>Rule / Notice</dt>
        <dd>{source.ruleOrNoticeVersion}</dd>
        <dt>Last verified</dt>
        <dd>{source.lastVerifiedDate || 'Unverified'}</dd>
        <dt>Publication date</dt>
        <dd>{source.publicationDate || 'Not pinned (verify primary circular)'}</dd>
      </dl>
      <p className="prg6892-muted" style={{ margin: 0 }}>{source.whatItCovers}</p>
      <p className="prg6892-muted" style={{ margin: 0 }}>
        <strong>Limitations:</strong> {source.limitations}
      </p>
      {source.conflictOrGapNote && (
        <div className="prg6892-banner prg6892-banner--warn" role="note" style={{ margin: '0.25rem 0 0' }}>
          <strong>Data gap / conflict notice</strong>
          <span>{source.conflictOrGapNote}</span>
        </div>
      )}
      <div className="prg6892-actions" style={{ marginTop: 'auto' }}>
        {safeUrl ? (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="prg6892-link"
          >
            Open official source{isOnline ? '' : ' (requires internet)'}
          </a>
        ) : (
          <span className="prg6892-muted">No verified HTTPS link pinned — confirm offline at the authority desk.</span>
        )}
        {onReportSource && (
          <button
            type="button"
            className="prg6892-btn"
            onClick={() => onReportSource(source.id)}
          >
            Report incorrect info
          </button>
        )}
      </div>
    </article>
  );
}

export function DecisionGuidePanel({
  selection,
  asOfDate,
  isOnline,
  onSelectionChange,
  onReportSource,
  onJumpToTab,
}) {
  const route = useMemo(
    () => resolvePensionRoute(selection, asOfDate),
    [selection, asOfDate],
  );

  const updateField = (key, value) => {
    onSelectionChange({ ...selection, [key]: value });
  };

  return (
    <div>
      <section className="prg6892-card" aria-labelledby="prg6892-dp-heading">
        <h2 id="prg6892-dp-heading">Guided Decision Points</h2>
        <p className="prg6892-muted">
          Choose your pension track, State/UT, and current situation. Rules and official portals adjust immediately without applying one generic pathway nationwide.
        </p>

        <div className="prg6892-grid">
          <div className="prg6892-field">
            <label htmlFor="prg-track">Pension Track</label>
            <select
              id="prg-track"
              value={selection.track}
              onChange={(e) => updateField('track', e.target.value)}
            >
              {PENSION_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>{track.label}</option>
              ))}
            </select>
          </div>

          {selection.track === 'social_welfare' && (
            <div className="prg6892-field">
              <label htmlFor="prg-subscheme">Social Pension Category</label>
              <select
                id="prg-subscheme"
                value={selection.subScheme}
                onChange={(e) => updateField('subScheme', e.target.value)}
              >
                {SOCIAL_SUB_SCHEMES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </div>
          )}

          <div className="prg6892-field">
            <label htmlFor="prg-state">State / Union Territory</label>
            <select
              id="prg-state"
              value={selection.stateCode}
              onChange={(e) => updateField('stateCode', e.target.value)}
            >
              {STATE_PROFILES.map((profile) => (
                <option key={profile.code} value={profile.code}>{profile.name}</option>
              ))}
            </select>
          </div>

          <div className="prg6892-field">
            <label htmlFor="prg-setting">Local Area Type</label>
            <select
              id="prg-setting"
              value={selection.setting}
              onChange={(e) => updateField('setting', e.target.value)}
            >
              {SETTING_TYPES.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>

          <div className="prg6892-field">
            <label htmlFor="prg-scenario">Payment Discrepancy</label>
            <select
              id="prg-scenario"
              value={selection.scenario}
              onChange={(e) => updateField('scenario', e.target.value)}
            >
              {ISSUE_SCENARIOS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>

          <div className="prg6892-field">
            <label htmlFor="prg-progress">Grievance / Enquiry Progress</label>
            <select
              id="prg-progress"
              value={selection.grievanceProgress}
              onChange={(e) => updateField('grievanceProgress', e.target.value)}
            >
              {GRIEVANCE_PROGRESS_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>

          <div className="prg6892-field">
            <label htmlFor="prg-lifecert">Annual Life Certificate / Verification Done?</label>
            <select
              id="prg-lifecert"
              value={selection.lifeCertCompleted}
              onChange={(e) => updateField('lifeCertCompleted', e.target.value)}
            >
              <option value="unsure">Unsure / not confirmed</option>
              <option value="yes">Yes — acknowledgement received</option>
              <option value="no">No / missed deadline</option>
            </select>
          </div>

          <div className="prg6892-field">
            <label htmlFor="prg-bank-change">Bank Account or IFSC Changed Recently?</label>
            <select
              id="prg-bank-change"
              value={selection.bankChangedRecently}
              onChange={(e) => updateField('bankChangedRecently', e.target.value)}
            >
              <option value="no">No recent change</option>
              <option value="yes">Yes — bank merger, branch, or account change</option>
            </select>
          </div>

          {selection.track === 'defence_sparsh' && (
            <div className="prg6892-field">
              <label htmlFor="prg-sparsh">Migrated to SPARSH?</label>
              <select
                id="prg-sparsh"
                value={selection.sparshMigrated}
                onChange={(e) => updateField('sparshMigrated', e.target.value)}
              >
                <option value="unsure">Unsure</option>
                <option value="yes">Yes — SPARSH PPO received</option>
                <option value="no">No — legacy bank / DPDO</option>
              </select>
            </div>
          )}

          {selection.stateCode === 'DL' && (
            <div className="prg6892-field">
              <label htmlFor="prg-ndmc">NDMC Municipal Area?</label>
              <select
                id="prg-ndmc"
                value={selection.ndmcArea}
                onChange={(e) => updateField('ndmcArea', e.target.value)}
              >
                <option value="no">No (GNCTD / other municipal body)</option>
                <option value="yes">Yes — NDMC area</option>
              </select>
            </div>
          )}
        </div>

        <div className="prg6892-actions">
          <button
            type="button"
            className="prg6892-btn prg6892-btn--primary"
            onClick={() => onJumpToTab('reconcile')}
          >
            Log missing cycles in Reconciliation
          </button>
          <button
            type="button"
            className="prg6892-btn"
            onClick={() => onJumpToTab('prepare')}
          >
            Open document checklist ({route.requiredDocuments.length} items)
          </button>
        </div>
      </section>

      {route.warnings.length > 0 && (
        <section className="prg6892-banner prg6892-banner--warn" role="status" aria-label="Jurisdiction and source alerts">
          <strong>Jurisdiction variations, conflicts, and data gaps</strong>
          <ul className="prg6892-list">
            {route.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      )}

      {route.decisionCallouts.length > 0 && (
        <section className="prg6892-banner prg6892-banner--info" role="note" aria-label="Key decision guidance">
          <strong>Decision-point guidance</strong>
          <ul className="prg6892-list">
            {route.decisionCallouts.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="prg6892-card" aria-labelledby="prg6892-primary-sources">
        <h2 id="prg6892-primary-sources">Primary Authorities for This Selection</h2>
        <p className="prg6892-muted">
          <strong>Payment-cycle note:</strong> {route.disbursementCycleNote}
        </p>
        <p className="prg6892-muted">
          <strong>Local-body boundary:</strong> {route.localBodyBoundary}
        </p>
        <div className="prg6892-source-grid">
          {route.primarySources.map((src) => (
            <SourceCard
              key={src.id}
              source={src}
              isOnline={isOnline}
              onReportSource={onReportSource}
            />
          ))}
        </div>
      </section>

      <section className="prg6892-card" aria-labelledby="prg6892-stages-heading">
        <h2 id="prg6892-stages-heading">Official Process Stages</h2>
        <ol className="prg6892-stages">
          {route.processStages.map((stage) => (
            <li key={stage.step} className="prg6892-stage">
              <div className="prg6892-stage-num" aria-hidden="true">{stage.step}</div>
              <div>
                <h3>{stage.title}</h3>
                <p style={{ margin: 0 }}>{stage.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="prg6892-card" aria-labelledby="prg6892-escalation-heading">
        <h2 id="prg6892-escalation-heading">Safe Escalation Ladder</h2>
        <ol className="prg6892-list">
          {route.safeEscalationOptions.map((step) => (
            <li key={step.order}>
              <strong>{step.label}:</strong> {step.when}{' '}
              <span className="prg6892-muted">({step.note})</span>
            </li>
          ))}
        </ol>
      </section>

      {route.secondarySources.length > 0 && (
        <section className="prg6892-card" aria-labelledby="prg6892-secondary-sources">
          <h2 id="prg6892-secondary-sources">Supporting, Regulator & Legacy Warning References</h2>
          <div className="prg6892-source-grid">
            {route.secondarySources.map((src) => (
              <SourceCard
                key={src.id}
                source={src}
                isOnline={isOnline}
                onReportSource={onReportSource}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function PaymentReconciliationPanel({
  state,
  asOfDate,
  onAddEntry,
  onRemoveEntry,
  onLoadSample,
  onClearEntries,
  onAnnounce,
}) {
  const [month, setMonth] = useState('2026-11');
  const [expectedRupees, setExpectedRupees] = useState('2500');
  const [receivedRupees, setReceivedRupees] = useState('0');
  const [status, setStatus] = useState('missing');
  const [referenceHint, setReferenceHint] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formWarnings, setFormWarnings] = useState([]);
  const [draftPreview, setDraftPreview] = useState('');

  const summary = useMemo(() => summarizeReconciliation(state.entries), [state.entries]);
  const liveRefWarnings = useMemo(() => detectSensitiveData(referenceHint), [referenceHint]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateReconciliationCycle({
      month,
      expectedRupees,
      receivedRupees,
      status,
      referenceHint,
    });
    setFormWarnings(result.warnings);
    if (!result.ok) {
      setFieldErrors(result.fieldErrors);
      onAnnounce('Please fix the highlighted payment-cycle form errors.');
      return;
    }
    setFieldErrors({});
    onAddEntry(result.entry);
    setReferenceHint('');
  };

  const handleGenerateDraft = () => {
    const packet = buildEscalationPacketDraft(
      state.selection,
      state.entries,
      state.checkedDocIds,
      state.privateNotes,
      asOfDate,
    );
    setDraftPreview(packet.text);
    onAnnounce('Generated redacted private summary draft locally.');
  };

  const handleExportJson = () => {
    const json = exportPrivateSummaryJson(state, asOfDate);
    downloadTextFile('pension-reconciliation-private-draft.json', json, 'application/json;charset=utf-8');
    onAnnounce('Prepared private JSON summary download (isPublicView: false).');
  };

  return (
    <div>
      <section className="prg6892-card" aria-labelledby="prg6892-rec-heading">
        <h2 id="prg6892-rec-heading">Private Payment-Cycle Reconciliation</h2>
        <p className="prg6892-muted">
          Compare expected vs received amounts locally in your browser. {PRIVACY_NOTICE}
        </p>

        <form onSubmit={handleSubmit} noValidate>
          {Object.keys(fieldErrors).length > 0 && (
            <div className="prg6892-banner prg6892-banner--error" role="alert">
              <strong>Check the highlighted fields</strong>
              <ul className="prg6892-list">
                {Object.values(fieldErrors).map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {(liveRefWarnings.length > 0 || formWarnings.length > 0) && (
            <div className="prg6892-banner prg6892-banner--warn" role="status">
              <strong>Privacy minimization active</strong>
              <span>
                Sensitive identifiers are never stored in full. Reference hints are automatically masked to the last 4 alphanumeric characters.
              </span>
            </div>
          )}

          <div className="prg6892-grid">
            <div className="prg6892-field">
              <label htmlFor="prg-month">Payment Month (YYYY-MM)</label>
              <input
                id="prg-month"
                type="text"
                inputMode="numeric"
                placeholder="2026-11"
                value={month}
                aria-invalid={Boolean(fieldErrors.month)}
                aria-describedby={fieldErrors.month ? 'prg-month-err' : undefined}
                onChange={(e) => setMonth(e.target.value)}
              />
              {fieldErrors.month && <span id="prg-month-err" className="prg6892-field-error">{fieldErrors.month}</span>}
            </div>

            <div className="prg6892-field">
              <label htmlFor="prg-expected">Expected Amount (Rs)</label>
              <input
                id="prg-expected"
                type="number"
                min="0"
                step="0.01"
                value={expectedRupees}
                aria-invalid={Boolean(fieldErrors.expectedRupees)}
                aria-describedby={fieldErrors.expectedRupees ? 'prg-expected-err' : undefined}
                onChange={(e) => setExpectedRupees(e.target.value)}
              />
              {fieldErrors.expectedRupees && <span id="prg-expected-err" className="prg6892-field-error">{fieldErrors.expectedRupees}</span>}
            </div>

            <div className="prg6892-field">
              <label htmlFor="prg-received">Received Amount (Rs)</label>
              <input
                id="prg-received"
                type="number"
                min="0"
                step="0.01"
                value={receivedRupees}
                aria-invalid={Boolean(fieldErrors.receivedRupees)}
                aria-describedby={fieldErrors.receivedRupees ? 'prg-received-err' : undefined}
                onChange={(e) => setReceivedRupees(e.target.value)}
              />
              {fieldErrors.receivedRupees && <span id="prg-received-err" className="prg6892-field-error">{fieldErrors.receivedRupees}</span>}
            </div>

            <div className="prg6892-field">
              <label htmlFor="prg-cycle-status">Cycle Status</label>
              <select
                id="prg-cycle-status"
                value={status}
                aria-invalid={Boolean(fieldErrors.status)}
                aria-describedby={fieldErrors.status ? 'prg-status-err' : undefined}
                onChange={(e) => setStatus(e.target.value)}
              >
                {CYCLE_STATUSES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
              {fieldErrors.status && <span id="prg-status-err" className="prg6892-field-error">{fieldErrors.status}</span>}
            </div>

            <div className="prg6892-field">
              <label htmlFor="prg-ref">Optional Masked Reference (last 4 only)</label>
              <input
                id="prg-ref"
                type="text"
                autoComplete="off"
                placeholder="Last 4 digits/chars only"
                value={referenceHint}
                onChange={(e) => setReferenceHint(e.target.value)}
              />
            </div>
          </div>

          <div className="prg6892-actions">
            <button type="submit" className="prg6892-btn prg6892-btn--primary">
              Add payment cycle
            </button>
            <button type="button" className="prg6892-btn" onClick={onLoadSample}>
              Load synthetic demo cycles
            </button>
            {state.entries.length > 0 && (
              <button type="button" className="prg6892-btn prg6892-btn--danger" onClick={onClearEntries}>
                Clear cycles
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="prg6892-card" aria-labelledby="prg6892-summary-heading">
        <h2 id="prg6892-summary-heading">Reconciliation Summary (Private, Local Only)</h2>

        {summary.hasSynthetic && (
          <div className="prg6892-banner prg6892-banner--info" role="status">
            <strong>Synthetic demonstration data loaded</strong>
            <span>Clear demo entries before preparing any real enquiry for a bank or pension office.</span>
          </div>
        )}

        {state.entries.length === 0 ? (
          <div className="prg6892-empty" role="status">
            <p style={{ margin: 0 }}>
              <strong>No payment cycles logged yet.</strong> Add a cycle above or load synthetic demonstration cycles to preview shortfall calculations.
            </p>
          </div>
        ) : (
          <>
            <div className="prg6892-stats">
              <div className="prg6892-stat">
                <span className="prg6892-stat-label">Total Expected</span>
                <span className="prg6892-stat-value">Rs {summary.totalExpected.toFixed(2)}</span>
              </div>
              <div className="prg6892-stat">
                <span className="prg6892-stat-label">Total Received</span>
                <span className="prg6892-stat-value">Rs {summary.totalReceived.toFixed(2)}</span>
              </div>
              <div className="prg6892-stat">
                <span className="prg6892-stat-label">Net Shortfall</span>
                <span className="prg6892-stat-value">Rs {summary.netShortfall.toFixed(2)}</span>
              </div>
              <div className="prg6892-stat">
                <span className="prg6892-stat-label">Affected Cycles</span>
                <span className="prg6892-stat-value">{summary.affectedCycles} / {summary.cycleCount}</span>
              </div>
            </div>

            <div className="prg6892-table-wrap">
              <table className="prg6892-table">
                <caption>Logged pension payment cycles (local browser only)</caption>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">Expected (Rs)</th>
                    <th scope="col">Received (Rs)</th>
                    <th scope="col">Gap (Rs)</th>
                    <th scope="col">Status</th>
                    <th scope="col">Ref</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.entries.map((entry) => {
                    const gap = (Math.round(entry.expectedRupees * 100) - Math.round(entry.receivedRupees * 100)) / 100;
                    return (
                      <tr key={entry.id}>
                        <td>{entry.month}{entry.isSynthetic ? ' (demo)' : ''}</td>
                        <td>{entry.expectedRupees.toFixed(2)}</td>
                        <td>{entry.receivedRupees.toFixed(2)}</td>
                        <td>{gap > 0 ? gap.toFixed(2) : '0.00'}</td>
                        <td>{entry.status}</td>
                        <td>{entry.referenceHint || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="prg6892-btn"
                            aria-label={`Remove ${entry.month}`}
                            onClick={() => onRemoveEntry(entry.id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="prg6892-actions">
              <button type="button" className="prg6892-btn prg6892-btn--primary" onClick={handleGenerateDraft}>
                Preview redacted summary draft
              </button>
              <button type="button" className="prg6892-btn" onClick={handleExportJson}>
                Export private JSON
              </button>
            </div>

            {draftPreview && (
              <div style={{ marginTop: '0.85rem' }}>
                <h3>Private Redacted Summary Preview</h3>
                <pre className="prg6892-pre">{draftPreview}</pre>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export function PreparationAndStatusPanel({ selection, checkedDocIds, onToggleDoc }) {
  const [statusQuery, setStatusQuery] = useState('');
  const [statusCategory, setStatusCategory] = useState('all');

  const checklist = useMemo(() => buildDocumentChecklist(selection), [selection]);
  const categories = useMemo(
    () => ['all', ...new Set(STATUS_EXPLAINERS.map((item) => item.category))],
    [],
  );
  const filteredStatuses = useMemo(
    () => filterStatusExplainers(statusQuery, statusCategory),
    [statusQuery, statusCategory],
  );

  const readyCount = checklist.filter((item) => checkedDocIds.includes(item.id)).length;
  const pct = checklist.length > 0 ? Math.round((readyCount / checklist.length) * 100) : 0;

  return (
    <div>
      <section className="prg6892-card" aria-labelledby="prg6892-docs-heading">
        <h2 id="prg6892-docs-heading">Document Preparation Checklist</h2>
        <p className="prg6892-muted">
          Carry originals only to official offices or bank counters. Nothing is uploaded here. Ready: <strong>{readyCount} / {checklist.length}</strong> ({pct}%).
        </p>

        <div
          className="prg6892-progress"
          role="progressbar"
          aria-label="Document preparation progress"
          aria-valuemin={0}
          aria-valuemax={checklist.length}
          aria-valuenow={readyCount}
        >
          <div className="prg6892-progress-bar" style={{ width: `${pct}%` }} />
        </div>

        <ul className="prg6892-check-list">
          {checklist.map((doc) => {
            const checked = checkedDocIds.includes(doc.id);
            return (
              <li key={doc.id} className="prg6892-check-item">
                <label className="prg6892-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <span>{doc.label}</span>
                </label>
                <p className="prg6892-muted" style={{ margin: '0.3rem 0 0 1.9rem' }}>
                  <strong>Why:</strong> {doc.whyNeeded}
                </p>
                <p className="prg6892-muted" style={{ margin: '0.2rem 0 0 1.9rem' }}>
                  <strong>Privacy:</strong> {doc.privacyReminder}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="prg6892-card" aria-labelledby="prg6892-status-heading">
        <h2 id="prg6892-status-heading">Disbursement Status Explanations</h2>
        <p className="prg6892-muted">
          Search plain-language explanations of portal/bank statuses and what each status does <em>not</em> prove.
        </p>

        <div className="prg6892-grid" style={{ marginBottom: '0.85rem' }}>
          <div className="prg6892-field">
            <label htmlFor="prg-status-search">Search status terms</label>
            <input
              id="prg-status-search"
              type="search"
              placeholder="e.g. NPCI, scroll, life certificate, unavailable"
              value={statusQuery}
              onChange={(e) => setStatusQuery(e.target.value)}
            />
          </div>
          <div className="prg6892-field">
            <label htmlFor="prg-status-cat">Category</label>
            <select
              id="prg-status-cat"
              value={statusCategory}
              onChange={(e) => setStatusCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? 'All categories' : cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredStatuses.length === 0 ? (
          <div className="prg6892-empty" role="status">
            <p style={{ margin: 0 }}>
              No status explanations match your filter. Try clearing the search box.
            </p>
          </div>
        ) : (
          <div className="prg6892-source-grid">
            {filteredStatuses.map((item) => (
              <article key={item.id} className="prg6892-source-card">
                <span className="prg6892-badge prg6892-badge--out_of_scope">{item.category}</span>
                <h3>{item.code}</h3>
                <p style={{ margin: 0 }}>{item.meaning}</p>
                <p className="prg6892-muted" style={{ margin: 0 }}>
                  <strong>Caution:</strong> {item.doesNotProve}
                </p>
                <p className="prg6892-muted" style={{ margin: 0 }}>
                  <strong>Next step:</strong> {item.nextStep}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function SourcesAndCorrectionPanel({
  asOfDate,
  isOnline,
  preselectedSourceId,
  onAnnounce,
}) {
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const [sourceId, setSourceId] = useState(preselectedSourceId || OFFICIAL_SOURCES[0].id);
  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0].id);
  const [officialUrl, setOfficialUrl] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [formWarnings, setFormWarnings] = useState([]);
  const [draftText, setDraftText] = useState('');

  const filteredSources = useMemo(
    () => listPublicSources(asOfDate, { level: levelFilter, status: statusFilter, query }),
    [asOfDate, levelFilter, statusFilter, query],
  );

  const handleExportCsv = () => {
    const csv = exportPublicSourcesCsv(asOfDate);
    downloadTextFile('pension-official-sources-6892.csv', csv, 'text/csv;charset=utf-8');
    onAnnounce('Prepared public official-sources CSV export (formula-injection protected).');
  };

  const handleBuildReport = (event) => {
    event.preventDefault();
    const res = buildCorrectionReportDraft(
      { sourceId, category, officialUrl, description },
      asOfDate,
    );
    setFormWarnings(res.warnings);
    if (!res.ok) {
      setFormErrors(res.fieldErrors);
      setDraftText('');
      onAnnounce('Please fix the highlighted correction-report fields.');
      return;
    }
    setFormErrors({});
    setDraftText(res.draft.text);
    onAnnounce('Generated redacted local correction-report draft (nothing transmitted).');
  };

  return (
    <div>
      <section className="prg6892-card" aria-labelledby="prg6892-sources-heading">
        <h2 id="prg6892-sources-heading">Official Sources & Freshness Registry</h2>
        <p className="prg6892-muted">
          Showing <strong>{filteredSources.length}</strong> of {OFFICIAL_SOURCES.length} public catalog entries as of <strong>{asOfDate}</strong>. Non-official hosts and unverified HTTP links are excluded from direct linking.
        </p>

        <div className="prg6892-grid" style={{ marginBottom: '0.85rem' }}>
          <div className="prg6892-field">
            <label htmlFor="prg-src-query">Search authority, state, or version</label>
            <input
              id="prg-src-query"
              type="search"
              placeholder="e.g. Kerala, SPARSH, PFRDA, outdated"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="prg6892-field">
            <label htmlFor="prg-src-level">Jurisdiction Level</label>
            <select
              id="prg-src-level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All levels</option>
              {JURISDICTION_LEVELS.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>{lvl.label}</option>
              ))}
            </select>
          </div>
          <div className="prg6892-field">
            <label htmlFor="prg-src-status">Verification / Freshness</label>
            <select
              id="prg-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="partial">Partial</option>
              <option value="conflicting">Conflicting / split</option>
              <option value="outdated">Outdated / legacy</option>
              <option value="unavailable">Unavailable / gap</option>
              <option value="out_of_scope">Out of scope (boundary)</option>
            </select>
          </div>
        </div>

        <div className="prg6892-actions" style={{ marginBottom: '1rem' }}>
          <button type="button" className="prg6892-btn" onClick={handleExportCsv}>
            Export public catalog CSV
          </button>
        </div>

        {filteredSources.length === 0 ? (
          <div className="prg6892-empty" role="status">
            <p style={{ margin: 0 }}>No sources match these filters. Clear search or choose All statuses.</p>
          </div>
        ) : (
          <div className="prg6892-source-grid">
            {filteredSources.map((src) => (
              <SourceCard
                key={src.id}
                source={src}
                isOnline={isOnline}
                onReportSource={(id) => {
                  setSourceId(id);
                  onAnnounce('Selected source in the correction-report draft builder below.');
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="prg6892-card" aria-labelledby="prg6892-report-heading">
        <h2 id="prg6892-report-heading">Report Incorrect Information (Local Redacted Draft)</h2>
        <p className="prg6892-muted">
          This form runs strictly in your browser and never submits sensitive data publicly. Copy the redacted draft into the repository’s Incorrect Information issue template after reviewing it.
        </p>

        <form onSubmit={handleBuildReport} noValidate>
          {Object.keys(formErrors).length > 0 && (
            <div className="prg6892-banner prg6892-banner--error" role="alert">
              <strong>Check the highlighted correction fields</strong>
              <ul className="prg6892-list">
                {Object.values(formErrors).map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {formWarnings.length > 0 && (
            <div className="prg6892-banner prg6892-banner--warn" role="status">
              <strong>Privacy redaction applied</strong>
              <ul className="prg6892-list">
                {formWarnings.map((warn) => (
                  <li key={warn}>{warn}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="prg6892-grid">
            <div className="prg6892-field">
              <label htmlFor="prg-rep-source">Catalog Source</label>
              <select
                id="prg-rep-source"
                value={sourceId}
                aria-invalid={Boolean(formErrors.sourceId)}
                onChange={(e) => setSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>{src.title}</option>
                ))}
              </select>
            </div>

            <div className="prg6892-field">
              <label htmlFor="prg-rep-cat">Issue Category</label>
              <select
                id="prg-rep-cat"
                value={category}
                aria-invalid={Boolean(formErrors.category)}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="prg6892-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="prg-rep-url">Optional Replacement Official HTTPS URL</label>
            <input
              id="prg-rep-url"
              type="url"
              placeholder="https://example.gov.in/..."
              value={officialUrl}
              aria-invalid={Boolean(formErrors.officialUrl)}
              aria-describedby={formErrors.officialUrl ? 'prg-rep-url-err' : undefined}
              onChange={(e) => setOfficialUrl(e.target.value)}
            />
            {formErrors.officialUrl && (
              <span id="prg-rep-url-err" className="prg6892-field-error">{formErrors.officialUrl}</span>
            )}
          </div>

          <div className="prg6892-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="prg-rep-desc">What changed? (No personal identifiers)</label>
            <textarea
              id="prg-rep-desc"
              value={description}
              aria-invalid={Boolean(formErrors.description)}
              aria-describedby={formErrors.description ? 'prg-rep-desc-err' : undefined}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: The state pension circular moved to a new HTTPS page or updated its annual verification window."
            />
            {formErrors.description && (
              <span id="prg-rep-desc-err" className="prg6892-field-error">{formErrors.description}</span>
            )}
          </div>

          <div className="prg6892-actions">
            <button type="submit" className="prg6892-btn prg6892-btn--primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draftText && (
          <div style={{ marginTop: '0.9rem' }}>
            <h3>Generated Local Draft (Not Submitted)</h3>
            <pre className="prg6892-pre">{draftText}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndStoragePanel({
  state,
  storageMessage,
  onToggleConsent,
  onUpdateNotes,
  onClearAll,
}) {
  const noteWarnings = useMemo(() => detectSensitiveData(state.privateNotes), [state.privateNotes]);

  return (
    <div>
      <section className="prg6892-card" aria-labelledby="prg6892-privacy-heading">
        <h2 id="prg6892-privacy-heading">Privacy, Data Minimization & Storage Controls</h2>
        <p style={{ marginTop: 0 }}>{PRIVACY_NOTICE}</p>

        <div className="prg6892-banner prg6892-banner--info" role="status">
          <strong>Client-side only — zero public submissions</strong>
          <span>
            Selections, payment cycles, private notes, and correction drafts stay strictly inside your browser tab (`isPublicView: false`) and are never transmitted to Civic Help Setu servers or shown in public views.
          </span>
        </div>

        <div className="prg6892-check-item" style={{ marginBottom: '0.85rem' }}>
          <label className="prg6892-check-label">
            <input
              type="checkbox"
              checked={state.consentToStoreLocally}
              onChange={(e) => onToggleConsent(e.target.checked)}
            />
            <span>
              Opt in to save redacted selections and entries inside this browser only (localStorage). Leave unchecked for memory-only mode.
            </span>
          </label>
          {storageMessage && (
            <p className="prg6892-muted" role="status" style={{ margin: '0.4rem 0 0 1.9rem' }}>
              {storageMessage}
            </p>
          )}
        </div>

        <div className="prg6892-field">
          <label htmlFor="prg-private-notes">Private Reconciliation Notes (auto-redacted before save/export)</label>
          <textarea
            id="prg-private-notes"
            value={state.privateNotes}
            onChange={(e) => onUpdateNotes(e.target.value)}
            placeholder="Record follow-up dates, office counter names, or masked ticket notes — avoid personal IDs."
          />
        </div>

        {noteWarnings.length > 0 && (
          <div className="prg6892-banner prg6892-banner--warn" role="alert" style={{ marginTop: '0.75rem' }}>
            <strong>Sensitive data detected in your notes</strong>
            <span>
              Found: {noteWarnings.map((item) => item.label).join(', ')}. Please remove it — automatic redaction runs before browser save or export.
            </span>
          </div>
        )}

        <div className="prg6892-actions">
          <button
            type="button"
            className="prg6892-btn prg6892-btn--danger"
            onClick={onClearAll}
          >
            Clear all local data
          </button>
        </div>
      </section>
    </div>
  );
}
