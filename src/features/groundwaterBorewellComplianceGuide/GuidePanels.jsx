/**
 * @file GuidePanels.jsx
 * @description Accessible interactive panels for Issue #6896:
 * - SourceMetaStrip (point-of-use provenance: authority, URL, last-verified, geography, version)
 * - GuidedWorkflowPanel (decision points, 4-tier routing, alerts, conflicts, official stages)
 * - DocumentChecklistPanel (dynamic checklist, progress bar, PII-guarded notes, safe exports/imports)
 * - StatusExplainerPanel (searchable portal status meanings + official links)
 * - SourceRegistryPanel (Central/State/District/Local-Body registry + filters + freshness summary)
 * - EscalationAndReportPanel (safe escalation ladder + private PII-blocked correction draft builder)
 */

import { useMemo, useRef, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  OPTION_LABELS,
  STATES_CATALOG,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  filterSourceRegistry,
  filterStatusExplanations,
  getEnrichedEscalationPaths,
} from './engine.js';
import {
  MAX_CASE_LABEL_LENGTH,
  MAX_CORRECTION_DESC_LENGTH,
  MAX_PRIVATE_NOTE_LENGTH,
  buildJsonDraftPayload,
  buildPlainTextSummary,
  buildSanitizedCorrectionPreview,
  validateCaseLabel,
  validateCorrectionInput,
  validatePrivateNote,
} from './privacy.js';
import {
  ACTIVITY_TYPES,
  CORRECTION_CATEGORIES,
  EXTRACTION_SCALES,
  LOCAL_AREA_TYPES,
  SPECIAL_CONTEXT_FLAGS,
  WELL_STATUSES,
  ZONE_CATEGORIES,
  summarizeFreshness,
} from './schema.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  return true;
}

function FreshnessBadge({ freshness }) {
  const status = freshness?.status || 'unverified';
  const label = freshness?.label || 'Date unverified';
  return (
    <span className={`gbcg-badge gbcg-badge--${status}`}>
      {label}
    </span>
  );
}

/**
 * Displays all 5 required provenance fields right at point of use.
 */
export function SourceMetaStrip({ source }) {
  if (!source) return null;
  const officialUrl = source.officialUrl || null;
  return (
    <dl className="gbcg-meta-strip" aria-label={`Source details for ${source.authorityName}`}>
      <div>
        <dt>Issuing authority</dt>
        <dd>{source.authorityName || 'Not specified'}</dd>
      </div>
      <div>
        <dt>Official source URL</dt>
        <dd>
          {officialUrl ? (
            <a
              className="gbcg-official-link"
              href={officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {officialUrl}
            </a>
          ) : (
            <span>
              {source.urlStatusMessage ||
                'Official URL unavailable — verify directly with issuing authority.'}
            </span>
          )}
        </dd>
      </div>
      <div>
        <dt>Last verified</dt>
        <dd>
          <span>{source.lastVerified || 'Unverified'}</span>{' '}
          <FreshnessBadge freshness={source.freshness} />
        </dd>
      </div>
      <div>
        <dt>Applicable geography</dt>
        <dd>{source.applicableGeography || 'Not published'}</dd>
      </div>
      <div>
        <dt>Rule / notice version</dt>
        <dd>
          {source.ruleVersion || 'Not published'}
          {source.effectiveDate ? ` (effective ${source.effectiveDate})` : ''}
          {source.validTo ? ` · valid to ${source.validTo}` : ''}
        </dd>
      </div>
    </dl>
  );
}

export function GuidedWorkflowPanel({
  workflow,
  plan,
  currentStageId,
  onWorkflowChange,
  onStateChange,
  onFlagToggle,
  onStageSelect,
  onOpenTab,
}) {
  const activeState = STATES_CATALOG.find((s) => s.code === workflow.stateCode) || null;
  const districts = activeState?.districts || [];
  const activeStage = plan.stages.find((s) => s.id === currentStageId) || plan.stages[0];

  const handleReset = () => {
    onWorkflowChange({
      stateCode: '',
      districtId: '',
      localAreaType: 'urban_municipal',
      zoneCategory: 'unknown',
      activityType: 'domestic_existing_check',
      extractionScale: 'unknown',
      wellStatus: 'unknown',
      flags: [],
    });
  };

  return (
    <div className="gbcg-panel">
      <section className="gbcg-card" aria-labelledby="gbcg-decisions-heading">
        <h2 id="gbcg-decisions-heading">Step 1: Jurisdiction & request decision points</h2>
        <p>
          Select your location and situation to see central, state, district, and local-body roles.
          Leave uncertain fields as <strong>Unknown</strong> so the guide flags gaps honestly instead of guessing.
        </p>

        <div className="gbcg-grid-form">
          <div className="gbcg-field">
            <label htmlFor="gbcg-state-select">State / Union Territory</label>
            <select
              id="gbcg-state-select"
              className="gbcg-select"
              value={workflow.stateCode}
              aria-invalid={!workflow.stateCode}
              aria-describedby={!workflow.stateCode ? 'gbcg-state-err' : undefined}
              onChange={(e) => onStateChange(e.target.value)}
            >
              <option value="">-- Select State / UT --</option>
              {STATES_CATALOG.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name} ({st.regimeType})
                </option>
              ))}
            </select>
            {!workflow.stateCode && (
              <p id="gbcg-state-err" className="gbcg-error-text" role="alert">
                Select a State / UT to resolve state, district, and local-body rules.
              </p>
            )}
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-district-select">District / Reference Unit</label>
            <select
              id="gbcg-district-select"
              className="gbcg-select"
              value={workflow.districtId}
              disabled={!activeState}
              aria-invalid={Boolean(activeState && !workflow.districtId)}
              aria-describedby={activeState && !workflow.districtId ? 'gbcg-district-err' : undefined}
              onChange={(e) => onWorkflowChange({ districtId: e.target.value })}
            >
              <option value="">-- Select District --</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {activeState && !workflow.districtId && (
              <p id="gbcg-district-err" className="gbcg-error-text" role="alert">
                District missing — showing state and central fallback guidance only.
              </p>
            )}
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-local-area">Local Body / Area Type</label>
            <select
              id="gbcg-local-area"
              className="gbcg-select"
              value={workflow.localAreaType}
              onChange={(e) => onWorkflowChange({ localAreaType: e.target.value })}
            >
              {LOCAL_AREA_TYPES.map((key) => (
                <option key={key} value={key}>
                  {OPTION_LABELS.localAreaType[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-zone-category">Assessment Zone Category</label>
            <select
              id="gbcg-zone-category"
              className="gbcg-select"
              value={workflow.zoneCategory}
              onChange={(e) => onWorkflowChange({ zoneCategory: e.target.value })}
            >
              {ZONE_CATEGORIES.map((key) => (
                <option key={key} value={key}>
                  {OPTION_LABELS.zoneCategory[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-activity-type">Activity / Compliance Topic</label>
            <select
              id="gbcg-activity-type"
              className="gbcg-select"
              value={workflow.activityType}
              onChange={(e) => onWorkflowChange({ activityType: e.target.value })}
            >
              {ACTIVITY_TYPES.map((key) => (
                <option key={key} value={key}>
                  {OPTION_LABELS.activityType[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-extraction-scale">Extraction Scale</label>
            <select
              id="gbcg-extraction-scale"
              className="gbcg-select"
              value={workflow.extractionScale}
              onChange={(e) => onWorkflowChange({ extractionScale: e.target.value })}
            >
              {EXTRACTION_SCALES.map((key) => (
                <option key={key} value={key}>
                  {OPTION_LABELS.extractionScale[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-well-status">Borewell Status</label>
            <select
              id="gbcg-well-status"
              className="gbcg-select"
              value={workflow.wellStatus}
              onChange={(e) => onWorkflowChange({ wellStatus: e.target.value })}
            >
              {WELL_STATUSES.map((key) => (
                <option key={key} value={key}>
                  {OPTION_LABELS.wellStatus[key]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="gbcg-fieldset" style={{ marginTop: '1rem' }}>
          <legend>Additional site or notice conditions (optional)</legend>
          <div className="gbcg-checkbox-grid">
            {SPECIAL_CONTEXT_FLAGS.map((flag) => {
              const checked = (workflow.flags || []).includes(flag);
              return (
                <label key={flag} className="gbcg-toggle-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onFlagToggle(flag)}
                  />
                  <span>{OPTION_LABELS.specialFlags[flag]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="gbcg-actions">
          <button type="button" className="gbcg-btn" onClick={handleReset}>
            Reset selections
          </button>
          <button
            type="button"
            className="gbcg-btn gbcg-btn--primary"
            onClick={() => onOpenTab('checklist')}
          >
            Open document checklist
          </button>
        </div>
      </section>

      {plan.alerts.length > 0 && (
        <section aria-labelledby="gbcg-alerts-heading">
          <h2 id="gbcg-alerts-heading">Transparency & data-quality notices</h2>
          <ul className="gbcg-alert-list">
            {plan.alerts.map((alert) => {
              const variant =
                alert.kind === 'emergency'
                  ? 'danger'
                  : alert.kind === 'conflict' || alert.kind === 'outdated' || alert.kind === 'caution'
                    ? 'warning'
                    : 'info';
              return (
                <li
                  key={alert.code}
                  className={`gbcg-banner gbcg-banner--${variant}`}
                  role={alert.kind === 'emergency' ? 'alert' : undefined}
                >
                  <strong>
                    [{alert.kind.toUpperCase()}] {alert.title}
                  </strong>
                  <p>{alert.message}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {plan.conflictPairs.length > 0 && (
        <section className="gbcg-card gbcg-card--conflict" aria-labelledby="gbcg-conflicts-heading">
          <h2 id="gbcg-conflicts-heading">Side-by-side conflicting / overlapping rules</h2>
          {plan.conflictPairs.map((pair) => (
            <div key={pair.id} style={{ marginTop: '0.75rem' }}>
              <h3>{pair.title}</h3>
              <p>{pair.message}</p>
              <div className="gbcg-grid-2">
                {pair.sources.map((src) => (
                  <div key={src.id} className="gbcg-card">
                    <div className="gbcg-badges">
                      <span className="gbcg-badge gbcg-badge--conflict">{src.tierLabel}</span>
                      <FreshnessBadge freshness={src.freshness} />
                    </div>
                    <h4>{src.title}</h4>
                    <SourceMetaStrip source={src} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      <section aria-labelledby="gbcg-tiers-heading">
        <div className="gbcg-card gbcg-card--primary" style={{ marginBottom: '1rem' }}>
          <div className="gbcg-badges">
            <span className="gbcg-badge gbcg-badge--primary">
              Starting Tier: {plan.primaryAssignment?.tierLabel}
            </span>
            <span className="gbcg-badge">{plan.jurisdictionLabel}</span>
            <span className="gbcg-badge">Zone: {plan.zoneLabel}</span>
          </div>
          <h2 id="gbcg-tiers-heading">Relevant public authority path</h2>
          <p>{plan.summaryNote}</p>
          {plan.districtNote && <p><strong>Local context:</strong> {plan.districtNote}</p>}
          <p className="gbcg-hint">
            Non-determination notice: This routing guide does not confirm legal eligibility, domestic exemption, fee amounts, or approval outcome.
          </p>
        </div>

        <div className="gbcg-grid-2">
          {plan.tierAssignments.map((tier) => (
            <article
              key={tier.tier}
              className={`gbcg-card${tier.isPrimary ? ' gbcg-card--primary' : ''}${tier.isUnavailable ? ' gbcg-card--unavailable' : ''}`}
            >
              <div className="gbcg-badges">
                <span className={`gbcg-badge${tier.isPrimary ? ' gbcg-badge--primary' : ''}`}>
                  {tier.tierLabel}
                </span>
                {tier.isPrimary && <span className="gbcg-badge gbcg-badge--primary">Check first</span>}
                {tier.hasConflict && <span className="gbcg-badge gbcg-badge--conflict">Overlap / verify</span>}
                {tier.isUnavailable && <span className="gbcg-badge gbcg-badge--unverified">Source unavailable</span>}
              </div>
              <h3>{tier.title}</h3>
              <p>{tier.roleSummary}</p>
              {tier.dataGapNote && <p className="gbcg-hint"><strong>Data gap:</strong> {tier.dataGapNote}</p>}
              <SourceMetaStrip source={tier} />
            </article>
          ))}
        </div>
      </section>

      <section className="gbcg-card" aria-labelledby="gbcg-stages-heading">
        <h2 id="gbcg-stages-heading">Step 2: Official process stages (self-tracked)</h2>
        <p>Select a stage to review what typically happens on official portals and safe resident actions. Status here is purely private self-tracking.</p>

        <div className="gbcg-grid-2">
          <ul className="gbcg-stage-list">
            {plan.stages.map((stage) => {
              const selected = stage.id === activeStage?.id;
              return (
                <li key={stage.id}>
                  <button
                    type="button"
                    className="gbcg-stage-btn"
                    aria-pressed={selected}
                    onClick={() => onStageSelect(stage.id)}
                  >
                    <span>{stage.label}</span>
                    {selected && <span aria-hidden="true">●</span>}
                  </button>
                </li>
              );
            })}
          </ul>

          {activeStage && (
            <div className="gbcg-card">
              <h3>{activeStage.label}</h3>
              <p><strong>What happens:</strong> {activeStage.whatHappens}</p>
              <p><strong>Recommended preparation:</strong> {activeStage.residentAction}</p>
              <div className="gbcg-banner gbcg-banner--warning">
                <strong>Caution</strong>
                <p>{activeStage.caution}</p>
              </div>
              <SourceMetaStrip source={activeStage.source} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function DocumentChecklistPanel({
  plan,
  checklistGroups,
  checkedItemIds,
  currentStageId,
  caseLabel,
  privateNote,
  ruleVersion,
  referenceDate,
  workflow,
  onToggleItem,
  onCaseLabelChange,
  onPrivateNoteChange,
  onImportDraft,
}) {
  const [labelError, setLabelError] = useState('');
  const [noteError, setNoteError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef(null);

  const allItems = useMemo(
    () => checklistGroups.flatMap((group) => group.items),
    [checklistGroups],
  );
  const checkedSet = useMemo(() => new Set(checkedItemIds), [checkedItemIds]);
  const completedCount = allItems.filter((item) => checkedSet.has(item.id)).length;
  const pct = allItems.length ? Math.round((completedCount / allItems.length) * 100) : 0;
  const activeStage = plan.stages.find((s) => s.id === currentStageId) || plan.stages[0];

  const handleLabelInput = (value) => {
    const res = validateCaseLabel(value);
    if (!res.ok) {
      setLabelError(res.error);
      onCaseLabelChange(res.value);
      return;
    }
    setLabelError('');
    onCaseLabelChange(res.value);
  };

  const handleNoteInput = (value) => {
    const res = validatePrivateNote(value);
    if (!res.ok) {
      setNoteError(res.error);
      return;
    }
    setNoteError('');
    onPrivateNoteChange(res.value);
  };

  const handleDownloadSummary = () => {
    const text = buildPlainTextSummary({
      plan,
      checklistGroups,
      checkedItemIds,
      currentStage: activeStage,
      ruleVersion,
      referenceDate,
    });
    triggerDownload('groundwater-preparation-summary.txt', text, 'text/plain;charset=utf-8');
    setFeedback('Downloaded plain-text preparation summary (private label and notes omitted).');
  };

  const handleExportJson = () => {
    const payload = buildJsonDraftPayload({
      ruleVersion,
      workflow,
      currentStageId,
      checkedItemIds,
      caseLabel,
      privateNote,
    });
    triggerDownload('groundwater-compliance-draft.json', payload, 'application/json;charset=utf-8');
    setFeedback('Exported unencrypted local JSON draft. Delete it after use on shared devices.');
  };

  const handleFileChange = async (event) => {
    setImportError('');
    setFeedback('');
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportDraft(text);
      if (!result.ok) {
        setImportError(result.error);
      } else if (result.ruleVersionChanged) {
        setFeedback(
          'Draft restored. Because the catalog rule version changed, checked items and stage were reset to Step 1 for re-verification.',
        );
      } else {
        setFeedback('Offline draft restored safely.');
      }
    } catch {
      setImportError('Could not read the selected file. Choose a valid JSON draft exported by this guide.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="gbcg-panel">
      <div className="gbcg-banner gbcg-banner--info">
        <strong>Privacy minimization safeguard</strong>
        <p>
          Do NOT enter names, Aadhaar, PAN, phone numbers, email addresses, OTPs, bank/IFSC details,
          exact GPS coordinates, or house/survey/application numbers. Sensitive inputs are automatically rejected.
        </p>
      </div>

      <section className="gbcg-card" aria-labelledby="gbcg-prep-progress">
        <h2 id="gbcg-prep-progress">Preparation progress ({completedCount} of {allItems.length})</h2>
        <div className="gbcg-progress-wrap">
          <div
            className="gbcg-progress-track"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Document preparation completion"
          >
            <div className="gbcg-progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="gbcg-hint">{pct}% marked ready for your own verification. This does not confirm official document acceptance.</p>
        </div>

        <div className="gbcg-grid-2">
          <div className="gbcg-field">
            <label htmlFor="gbcg-case-label">Optional non-identifying label</label>
            <input
              id="gbcg-case-label"
              type="text"
              className="gbcg-input"
              maxLength={MAX_CASE_LABEL_LENGTH}
              value={caseLabel}
              aria-invalid={Boolean(labelError)}
              aria-describedby={labelError ? 'gbcg-label-err' : 'gbcg-label-hint'}
              placeholder="e.g. North block check"
              onChange={(e) => handleLabelInput(e.target.value)}
            />
            <small id="gbcg-label-hint">Omitted from plain-text summary exports.</small>
            {labelError && (
              <p id="gbcg-label-err" className="gbcg-error-text" role="alert">
                {labelError}
              </p>
            )}
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-private-note">Optional private note (no personal IDs)</label>
            <textarea
              id="gbcg-private-note"
              className="gbcg-textarea"
              maxLength={MAX_PRIVATE_NOTE_LENGTH}
              value={privateNote}
              aria-invalid={Boolean(noteError)}
              aria-describedby={noteError ? 'gbcg-note-err' : 'gbcg-note-hint'}
              placeholder="e.g. Confirm office counter hours before visiting"
              onChange={(e) => handleNoteInput(e.target.value)}
            />
            <small id="gbcg-note-hint">Kept private on your device; omitted from plain-text summary exports.</small>
            {noteError && (
              <p id="gbcg-note-err" className="gbcg-error-text" role="alert">
                {noteError}
              </p>
            )}
          </div>
        </div>

        <div className="gbcg-actions">
          <button type="button" className="gbcg-btn gbcg-btn--primary" onClick={handleDownloadSummary}>
            Download safe summary (.txt)
          </button>
          <button type="button" className="gbcg-btn" onClick={handleExportJson}>
            Export private draft (.json)
          </button>
          <label className="gbcg-btn gbcg-file-input-wrap" htmlFor="gbcg-import-draft">
            <span>Restore draft (.json)</span>
            <input
              ref={fileInputRef}
              id="gbcg-import-draft"
              type="file"
              accept=".json,application/json"
              className="gbcg-sr-only"
              onChange={handleFileChange}
            />
          </label>
        </div>

        {importError && (
          <p className="gbcg-error-text" role="alert" style={{ marginTop: '0.6rem' }}>
            {importError}
          </p>
        )}
        {feedback && (
          <p className="gbcg-hint" role="status" aria-live="polite" style={{ marginTop: '0.6rem' }}>
            {feedback}
          </p>
        )}
      </section>

      {checklistGroups.map((group) => (
        <section key={group.id} className="gbcg-card" aria-labelledby={`gbcg-group-${group.id}`}>
          <h3 id={`gbcg-group-${group.id}`}>{group.title}</h3>
          <ul className="gbcg-checklist">
            {group.items.map((item) => (
              <li key={item.id} className="gbcg-checklist-item">
                <input
                  id={`gbcg-check-${item.id}`}
                  type="checkbox"
                  checked={checkedSet.has(item.id)}
                  onChange={() => onToggleItem(item.id)}
                />
                <div>
                  <label htmlFor={`gbcg-check-${item.id}`} style={{ fontWeight: 600, cursor: 'pointer' }}>
                    {item.label}
                  </label>{' '}
                  <span className="gbcg-badge">{item.requirementTag}</span>
                  <p className="gbcg-hint" style={{ margin: '0.25rem 0 0' }}>{item.hint}</p>
                </div>
              </li>
            ))}
          </ul>
          <SourceMetaStrip source={group.source} />
        </section>
      ))}
    </div>
  );
}

export function StatusExplainerPanel({ referenceDate }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');

  const groups = useMemo(
    () => [...new Set(STATUS_EXPLANATIONS.map((item) => item.group))],
    [],
  );

  const results = useMemo(
    () => filterStatusExplanations({ query, group }, { referenceDate }),
    [query, group, referenceDate],
  );

  return (
    <div className="gbcg-panel">
      <div className="gbcg-banner gbcg-banner--info">
        <strong>Portal status explanations only</strong>
        <p>
          Civic Help Setu cannot connect to live government portals or look up your application status.
          Match the wording shown inside your official portal dashboard below.
        </p>
      </div>

      <section className="gbcg-card" aria-label="Filter application statuses">
        <div className="gbcg-grid-2">
          <div className="gbcg-field">
            <label htmlFor="gbcg-status-search">Search status wording</label>
            <input
              id="gbcg-status-search"
              type="search"
              className="gbcg-input"
              value={query}
              placeholder="e.g. deficiency, inspection, sealing"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="gbcg-field">
            <label htmlFor="gbcg-status-group">Status stage group</label>
            <select
              id="gbcg-status-group"
              className="gbcg-select"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              <option value="all">All groups</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {results.length === 0 ? (
        <EmptyState
          title="No matching portal status"
          message="Try a broader term or reset filters to browse all documented groundwater application statuses."
          actionLabel="Clear status filters"
          onAction={() => {
            setQuery('');
            setGroup('all');
          }}
        />
      ) : (
        <div className="gbcg-grid-2">
          {results.map((item) => (
            <article key={item.id} className="gbcg-card">
              <div className="gbcg-badges">
                <span className="gbcg-badge">{item.group}</span>
              </div>
              <h3>{item.label}</h3>
              <p><strong>Typical meaning:</strong> {item.meaning}</p>
              <p><strong>Safe next step:</strong> {item.nextStep}</p>
              <SourceMetaStrip source={item.source} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function SourceRegistryPanel({ referenceDate }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [stateCode, setStateCode] = useState('all');
  const [freshness, setFreshness] = useState('all');

  const allSources = useMemo(
    () => filterSourceRegistry({}, { referenceDate }),
    [referenceDate],
  );
  const summary = useMemo(
    () => summarizeFreshness(allSources, referenceDate),
    [allSources, referenceDate],
  );
  const results = useMemo(
    () => filterSourceRegistry({ query, tier, stateCode, freshness }, { referenceDate }),
    [query, tier, stateCode, freshness, referenceDate],
  );

  return (
    <div className="gbcg-panel">
      <section className="gbcg-card" aria-labelledby="gbcg-registry-heading">
        <h2 id="gbcg-registry-heading">Central, State, District & Local-Body Source Registry</h2>
        <p>
          Every listed link is restricted to HTTPS <code>.gov.in</code> or <code>.nic.in</code> domains.
          Entries with unverified URLs, older check dates, or overlapping circulars are flagged openly rather than hidden.
        </p>

        <div className="gbcg-badges" aria-label="Catalog freshness counts">
          <span className="gbcg-badge gbcg-badge--verified">Verified: {summary.verified}</span>
          <span className="gbcg-badge gbcg-badge--aging">Aging: {summary.aging}</span>
          <span className="gbcg-badge gbcg-badge--stale">Stale: {summary.stale}</span>
          <span className="gbcg-badge gbcg-badge--expired">Expired: {summary.expired}</span>
          <span className="gbcg-badge gbcg-badge--unverified">Unverified date: {summary.unverified}</span>
        </div>

        <div className="gbcg-grid-form">
          <div className="gbcg-field">
            <label htmlFor="gbcg-src-search">Search authority, rule, or geography</label>
            <input
              id="gbcg-src-search"
              type="search"
              className="gbcg-input"
              value={query}
              placeholder="e.g. KGWA, S.O. 1509, Panchayat"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-src-tier">Governance tier</label>
            <select
              id="gbcg-src-tier"
              className="gbcg-select"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="district">District</option>
              <option value="local">Local Body</option>
            </select>
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-src-state">State / UT</label>
            <select
              id="gbcg-src-state"
              className="gbcg-select"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              <option value="all">All states & national</option>
              {STATES_CATALOG.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-src-freshness">Freshness / data quality</label>
            <select
              id="gbcg-src-freshness"
              className="gbcg-select"
              value={freshness}
              onChange={(e) => setFreshness(e.target.value)}
            >
              <option value="all">All records</option>
              <option value="issues">Needs attention (stale / conflict / unavailable)</option>
              <option value="verified">Verified (&le;90d)</option>
              <option value="aging">Aging (91–180d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="expired">Expired</option>
              <option value="unverified">Unverified date</option>
              <option value="conflict">Conflicting / overlap</option>
              <option value="unavailable">URL unavailable</option>
            </select>
          </div>
        </div>
      </section>

      {results.length === 0 ? (
        <EmptyState
          title="No source records match these filters"
          message="Adjust your search keyword, tier, state, or freshness filter to view verified authorities and documented data gaps."
          actionLabel="Reset source filters"
          onAction={() => {
            setQuery('');
            setTier('all');
            setStateCode('all');
            setFreshness('all');
          }}
        />
      ) : (
        <div className="gbcg-panel">
          {results.map((src) => (
            <article
              key={src.id}
              className={`gbcg-card${src.hasConflict ? ' gbcg-card--conflict' : ''}${src.isUnavailable ? ' gbcg-card--unavailable' : ''}`}
            >
              <div className="gbcg-badges">
                <span className="gbcg-badge gbcg-badge--primary">{src.tierLabel}</span>
                <FreshnessBadge freshness={src.freshness} />
                {src.hasConflict && <span className="gbcg-badge gbcg-badge--conflict">Conflict review</span>}
                {src.isUnavailable && <span className="gbcg-badge gbcg-badge--unverified">URL unavailable</span>}
                {src.isIncomplete && !src.isUnavailable && (
                  <span className="gbcg-badge gbcg-badge--aging">Partial metadata</span>
                )}
              </div>
              <h3>{src.title}</h3>
              <p>{src.notes}</p>
              {src.conflictSummary && (
                <div className="gbcg-banner gbcg-banner--warning">
                  <strong>Conflict / amendment note</strong>
                  <p>{src.conflictSummary}</p>
                </div>
              )}
              {src.dataGapNote && (
                <p className="gbcg-hint"><strong>Data gap / limitation:</strong> {src.dataGapNote}</p>
              )}
              <SourceMetaStrip source={src} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function EscalationAndReportPanel({
  referenceDate,
  correctionDrafts,
  onSaveCorrectionDraft,
  onRemoveCorrectionDraft,
}) {
  const paths = useMemo(
    () => getEnrichedEscalationPaths({ referenceDate }),
    [referenceDate],
  );
  const sources = useMemo(
    () => filterSourceRegistry({}, { referenceDate }),
    [referenceDate],
  );

  const [recordId, setRecordId] = useState(sources[0]?.id || '');
  const [category, setCategory] = useState('outdated_rule');
  const [description, setDescription] = useState('');
  const [publicDataConfirmed, setPublicDataConfirmed] = useState(false);
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');

  const selectedSource = sources.find((s) => s.id === recordId) || null;

  const handleSubmit = (event) => {
    event.preventDefault();
    setStatusMessage('');
    const result = validateCorrectionInput({
      recordId,
      ruleVersion: selectedSource?.ruleVersion || 'unspecified',
      category,
      description,
      publicDataConfirmed,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSaveCorrectionDraft(result.sanitized);
    setDescription('');
    setPublicDataConfirmed(false);
    setStatusMessage(
      'Saved private, sanitized correction draft locally. Nothing was uploaded or published publicly.',
    );
  };

  const handleDownloadDraft = (draft) => {
    const content = buildSanitizedCorrectionPreview(draft);
    triggerDownload(`correction-draft-${draft.recordId}.txt`, content, 'text/plain;charset=utf-8');
  };

  return (
    <div className="gbcg-panel">
      <section aria-labelledby="gbcg-esc-heading">
        <h2 id="gbcg-esc-heading">Safe escalation pathways</h2>
        <div className="gbcg-panel">
          {paths.map((item) => (
            <article
              key={item.id}
              className={`gbcg-card${item.urgency === 'emergency' ? ' gbcg-card--conflict' : ''}`}
            >
              <div className="gbcg-badges">
                <span
                  className={`gbcg-badge${item.urgency === 'emergency' ? ' gbcg-badge--stale' : item.urgency === 'caution' ? ' gbcg-badge--conflict' : ''}`}
                >
                  {item.urgency === 'emergency'
                    ? 'Emergency: Call 112'
                    : item.urgency === 'caution'
                      ? 'Safety & privacy caution'
                      : 'Official administrative escalation'}
                </span>
              </div>
              <h3>{item.issue}</h3>
              <p>{item.summary}</p>
              <ol style={{ margin: '0.5rem 0', paddingLeft: '1.25rem', lineHeight: 1.55 }}>
                {item.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <div className="gbcg-banner gbcg-banner--warning">
                <strong>Safety note</strong>
                <p>{item.safetyNote}</p>
              </div>
              <SourceMetaStrip source={item.source} />
            </article>
          ))}
        </div>
      </section>

      <section className="gbcg-card" aria-labelledby="gbcg-corr-heading">
        <h2 id="gbcg-corr-heading">Draft a private source-correction report</h2>
        <p>
          Spot an outdated circular, broken official URL, missing local body, or conflicting rule?
          Draft a sanitized correction below. This tool keeps drafts <strong>private on your device only</strong> —
          no personal submissions are sent over the network or displayed publicly.
        </p>

        <form onSubmit={handleSubmit} noValidate className="gbcg-panel">
          <div className="gbcg-grid-2">
            <div className="gbcg-field">
              <label htmlFor="gbcg-corr-record">Source record</label>
              <select
                id="gbcg-corr-record"
                className="gbcg-select"
                value={recordId}
                aria-invalid={Boolean(errors.recordId)}
                aria-describedby={errors.recordId ? 'gbcg-corr-rec-err' : undefined}
                onChange={(e) => setRecordId(e.target.value)}
              >
                {sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    [{src.tierLabel}] {src.authorityName} — {src.ruleVersion}
                  </option>
                ))}
              </select>
              {errors.recordId && (
                <p id="gbcg-corr-rec-err" className="gbcg-error-text" role="alert">
                  {errors.recordId}
                </p>
              )}
            </div>

            <div className="gbcg-field">
              <label htmlFor="gbcg-corr-category">Correction category</label>
              <select
                id="gbcg-corr-category"
                className="gbcg-select"
                value={category}
                aria-invalid={Boolean(errors.category)}
                aria-describedby={errors.category ? 'gbcg-corr-cat-err' : undefined}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {OPTION_LABELS.correctionCategories[cat]}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p id="gbcg-corr-cat-err" className="gbcg-error-text" role="alert">
                  {errors.category}
                </p>
              )}
            </div>
          </div>

          <div className="gbcg-field">
            <label htmlFor="gbcg-corr-desc">
              Public-rule discrepancy (no names, phone, email, Aadhaar, PAN, coordinates, or survey/house numbers)
            </label>
            <textarea
              id="gbcg-corr-desc"
              className="gbcg-textarea"
              maxLength={MAX_CORRECTION_DESC_LENGTH}
              value={description}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'gbcg-corr-desc-err' : undefined}
              placeholder="Example: Newer state circular dated 2026 updates form submission URL on the official portal."
              onChange={(e) => setDescription(e.target.value)}
            />
            {errors.description && (
              <p id="gbcg-corr-desc-err" className="gbcg-error-text" role="alert">
                {errors.description}
              </p>
            )}
          </div>

          <label className="gbcg-toggle-label">
            <input
              type="checkbox"
              checked={publicDataConfirmed}
              aria-invalid={Boolean(errors.publicDataConfirmed)}
              aria-describedby={errors.publicDataConfirmed ? 'gbcg-corr-confirm-err' : undefined}
              onChange={(e) => setPublicDataConfirmed(e.target.checked)}
            />
            <span>I confirm this draft contains only public-rule details and zero personal or sensitive information.</span>
          </label>
          {errors.publicDataConfirmed && (
            <p id="gbcg-corr-confirm-err" className="gbcg-error-text" role="alert">
              {errors.publicDataConfirmed}
            </p>
          )}

          <div className="gbcg-actions">
            <button type="submit" className="gbcg-btn gbcg-btn--primary">
              Create private sanitized draft
            </button>
          </div>
        </form>

        {statusMessage && (
          <div className="gbcg-banner gbcg-banner--success" role="status" aria-live="polite" style={{ marginTop: '0.75rem' }}>
            <strong>Draft created locally</strong>
            <p>{statusMessage}</p>
          </div>
        )}

        {correctionDrafts.length > 0 && (
          <div style={{ marginTop: '1.25rem' }}>
            <h3>Your private correction drafts ({correctionDrafts.length})</h3>
            {correctionDrafts.map((draft, index) => (
              <article key={`${draft.id}-${index}`} className="gbcg-card" style={{ marginTop: '0.75rem' }}>
                <div className="gbcg-badges">
                  <span className="gbcg-badge">Private local draft only</span>
                  <span className="gbcg-badge">{draft.category}</span>
                </div>
                <pre className="gbcg-pre">{buildSanitizedCorrectionPreview(draft)}</pre>
                <div className="gbcg-actions">
                  <button
                    type="button"
                    className="gbcg-btn"
                    onClick={() => handleDownloadDraft(draft)}
                  >
                    Download sanitized draft (.txt)
                  </button>
                  <button
                    type="button"
                    className="gbcg-btn gbcg-btn--danger"
                    onClick={() => onRemoveCorrectionDraft(index)}
                  >
                    Delete draft
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
