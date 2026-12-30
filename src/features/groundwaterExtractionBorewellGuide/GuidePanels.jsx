/**
 * @file GuidePanels.jsx
 * @description Accessible, responsive UI panels with point-of-use source metadata
 * for Issue #6916: Groundwater Extraction Permission and Borewell Compliance Guide.
 * Zero raw HTML injection; zero network uploads.
 */

import { useMemo, useRef, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  DECISION_OPTIONS,
  ESCALATION_CHANNELS,
  STATES_CATALOG,
} from './catalog.js';
import {
  filterSources,
  filterStatuses,
  getAllEnrichedSources,
  getSourceById,
} from './engine.js';
import {
  buildJsonDraftPayload,
  buildPlainTextSummary,
  buildSanitizedCorrectionPreview,
  MAX_CASE_LABEL_LENGTH,
  MAX_CORRECTION_DESC_LENGTH,
  MAX_PRIVATE_NOTE_LENGTH,
  validateCaseLabel,
  validateCorrectionDraft,
  validatePrivateNote,
} from './privacy.js';
import {
  CORRECTION_CATEGORIES,
  MAX_DRAFT_BYTES,
  summarizeFreshness,
} from './schema.js';

function triggerDownload(filename, textContent, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([textContent], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Reusable point-of-use metadata strip displaying authority, official link,
 * last-verified date, geography, rule version, and freshness badge.
 */
export function SourceMetaStrip({ source, compact = false }) {
  if (!source) return null;
  const badgeClass = `gebg6916-badge gebg6916-badge--${source.freshness?.status || 'unverified'}`;

  return (
    <div className={`gebg6916-source-meta${compact ? ' gebg6916-source-meta--compact' : ''}`}>
      <div className="gebg6916-source-meta__row">
        <span className="gebg6916-badge gebg6916-badge--tier">{source.tierLabel}</span>
        <span className={badgeClass}>{source.freshness?.label || 'Date unverified'}</span>
        {source.hasConflict && (
          <span className="gebg6916-badge gebg6916-badge--conflict">Overlap / Conflict</span>
        )}
        {source.availability === 'unavailable' && (
          <span className="gebg6916-badge gebg6916-badge--unavailable">Online link unavailable</span>
        )}
      </div>

      <dl className="gebg6916-meta-dl">
        <div>
          <dt>Authority</dt>
          <dd>{source.authorityName}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.applicableGeography}</dd>
        </div>
        <div>
          <dt>Rule version</dt>
          <dd>{source.ruleVersion || 'Confirm directly'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerified || 'Unverified'}</dd>
        </div>
      </dl>

      <div className="gebg6916-source-meta__link-row">
        {source.officialUrl ? (
          <a
            href={source.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gebg6916-official-link"
          >
            Open official portal ({new URL(source.officialUrl).hostname})
            <span className="gebg6916-sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <span className="gebg6916-hint">
            Official online URL unavailable — verify directly with the authority office.
          </span>
        )}
      </div>

      {source.conflictSummary && (
        <p className="gebg6916-inline-note gebg6916-inline-note--conflict">
          <strong>Conflict note:</strong> {source.conflictSummary}
        </p>
      )}
      {source.dataGapNote && (
        <p className="gebg6916-inline-note">
          <strong>Data gap note:</strong> {source.dataGapNote}
        </p>
      )}
    </div>
  );
}

/**
 * Tab 1: Guided decision points, multi-tier authority routing, alerts, and 6-stage process tracker.
 */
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
  const selectedState = STATES_CATALOG.find((st) => st.code === workflow.stateCode) || null;
  const districts = selectedState?.districts || [];

  return (
    <div className="gebg6916-stack">
      <section className="gebg6916-card" aria-labelledby="gebg6916-decisions-heading">
        <h2 id="gebg6916-decisions-heading">1. Select jurisdiction and use details</h2>
        <p className="gebg6916-hint">
          No name, phone number, email, Aadhaar, plot number, or GPS coordinates are collected here.
        </p>

        <div className="gebg6916-form-grid">
          <div className="gebg6916-field">
            <label htmlFor="gebg6916-state">State / Union Territory</label>
            <select
              id="gebg6916-state"
              value={workflow.stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              <option value="">-- Select State / UT --</option>
              {STATES_CATALOG.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
            {!workflow.stateCode && (
              <span className="gebg6916-error-text" role="alert">
                Select a state or &quot;Other State / Union Territory&quot; to narrow authorities.
              </span>
            )}
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-district">District</label>
            <select
              id="gebg6916-district"
              value={workflow.districtId}
              disabled={!selectedState}
              onChange={(e) => onWorkflowChange({ districtId: e.target.value })}
            >
              <option value="">-- Select District --</option>
              {districts.map((dist) => (
                <option key={dist.id} value={dist.id}>
                  {dist.name}
                </option>
              ))}
            </select>
            {selectedState && !workflow.districtId && (
              <span className="gebg6916-error-text" role="alert">
                Choose a district to view district and local-body screening notices.
              </span>
            )}
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-area">Local area type</label>
            <select
              id="gebg6916-area"
              value={workflow.localAreaType}
              onChange={(e) => onWorkflowChange({ localAreaType: e.target.value })}
            >
              <option value="">-- Select Local Area --</option>
              {DECISION_OPTIONS.localAreaTypes.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-zone">CGWB / State zone category</label>
            <select
              id="gebg6916-zone"
              value={workflow.zoneCategory}
              onChange={(e) => onWorkflowChange({ zoneCategory: e.target.value })}
            >
              {DECISION_OPTIONS.zoneCategories.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-activity">Activity / query type</label>
            <select
              id="gebg6916-activity"
              value={workflow.activityType}
              onChange={(e) => onWorkflowChange({ activityType: e.target.value })}
            >
              <option value="">-- Select Activity --</option>
              {DECISION_OPTIONS.activityTypes.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-scale">Approximate extraction scale</label>
            <select
              id="gebg6916-scale"
              value={workflow.extractionScale}
              onChange={(e) => onWorkflowChange({ extractionScale: e.target.value })}
            >
              {DECISION_OPTIONS.extractionScales.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-well-status">Borewell / NOC status</label>
            <select
              id="gebg6916-well-status"
              value={workflow.wellStatus}
              onChange={(e) => onWorkflowChange({ wellStatus: e.target.value })}
            >
              {DECISION_OPTIONS.wellStatuses.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="gebg6916-fieldset">
          <legend>Additional conditions (optional)</legend>
          <div className="gebg6916-flag-grid">
            {DECISION_OPTIONS.contextFlags.map((flag) => (
              <label key={flag.id} className="gebg6916-check-label">
                <input
                  type="checkbox"
                  checked={(workflow.flags || []).includes(flag.id)}
                  onChange={() => onFlagToggle(flag.id)}
                />
                <span>{flag.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {plan.alerts.length > 0 && (
        <section className="gebg6916-card" aria-labelledby="gebg6916-alerts-heading">
          <h2 id="gebg6916-alerts-heading">Data transparency &amp; safety alerts</h2>
          <div className="gebg6916-stack gebg6916-stack--tight">
            {plan.alerts.map((alert, idx) => (
              <div
                key={`${alert.kind}-${idx}`}
                className={`gebg6916-banner gebg6916-banner--${alert.kind}`}
                role={alert.kind === 'safety' ? 'alert' : 'note'}
              >
                <strong>{alert.title}</strong>
                <p>{alert.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="gebg6916-card" aria-labelledby="gebg6916-routing-heading">
        <div className="gebg6916-card-head">
          <div>
            <h2 id="gebg6916-routing-heading">2. Four-tier authority pathway</h2>
            <p className="gebg6916-subtitle-sm">
              <strong>{plan.jurisdictionLabel}</strong> · {plan.regimeType}
            </p>
          </div>
          <button
            type="button"
            className="gebg6916-btn gebg6916-btn--primary"
            onClick={() => onOpenTab('checklist')}
          >
            Open document checklist
          </button>
        </div>

        <p className="gebg6916-routing-note">{plan.summaryNote}</p>
        {plan.districtNote && <p className="gebg6916-hint">{plan.districtNote}</p>}

        <div className="gebg6916-tier-grid">
          {plan.tierAssignments.map((source) => (
            <article key={`${source.slotKey || source.tier}-${source.id}`} className="gebg6916-subcard">
              <h3>
                {source.tierLabel}: {source.title}
              </h3>
              <p className="gebg6916-body-sm">{source.notes}</p>
              <SourceMetaStrip source={source} compact />
            </article>
          ))}
        </div>

        {plan.pairedCentralSources?.length === 2 && (
          <div className="gebg6916-paired-box">
            <h3>Paired central notifications to read together</h3>
            <p className="gebg6916-hint">
              Base notification S.O. 3289(E) and amendment S.O. 1509(E) overlap on exemptions,
              residential use, metering, and bulk supply.
            </p>
            <div className="gebg6916-paired-grid">
              {plan.pairedCentralSources.map((src) => (
                <SourceMetaStrip key={src.id} source={src} compact />
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="gebg6916-card" aria-labelledby="gebg6916-stages-heading">
        <h2 id="gebg6916-stages-heading">3. Process stages (self-tracked offline)</h2>
        <p className="gebg6916-hint">
          Selecting a stage tracks your own preparation only; it does not communicate with any
          government office.
        </p>
        <ol className="gebg6916-stage-list">
          {plan.stages.map((stage) => {
            const active = currentStageId === stage.id;
            return (
              <li
                key={stage.id}
                className={`gebg6916-stage-item${active ? ' gebg6916-stage-item--active' : ''}`}
              >
                <div className="gebg6916-stage-head">
                  <button
                    type="button"
                    className={`gebg6916-chip${active ? ' gebg6916-chip--active' : ''}`}
                    aria-pressed={active}
                    onClick={() => onStageSelect(stage.id)}
                  >
                    {stage.label}
                  </button>
                  {stage.source && (
                    <span className="gebg6916-hint">
                      Ref: {stage.source.authorityName} ({stage.source.freshness?.label})
                    </span>
                  )}
                </div>
                <p className="gebg6916-body-sm">{stage.summary}</p>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

/**
 * Tab 2: Source-backed document checklist, privacy-guarded label/note, safe export & draft import.
 */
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
  const [importStatus, setImportStatus] = useState({ kind: '', message: '' });
  const [filterText, setFilterText] = useState('');
  const fileInputRef = useRef(null);

  const totalItems = checklistGroups.reduce((acc, g) => acc + g.items.length, 0);
  const checkedSet = useMemo(() => new Set(checkedItemIds || []), [checkedItemIds]);
  const completedItems = checklistGroups.reduce(
    (acc, g) => acc + g.items.filter((item) => checkedSet.has(item.id)).length,
    0,
  );
  const pct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const filteredGroups = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return checklistGroups;
    return checklistGroups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter((item) =>
          `${grp.title} ${item.label} ${item.requirementTag}`.toLowerCase().includes(q),
        ),
      }))
      .filter((grp) => grp.items.length > 0);
  }, [checklistGroups, filterText]);

  const handleLabelInput = (rawValue) => {
    const check = validateCaseLabel(rawValue);
    if (!check.ok) {
      setLabelError(check.error);
      onCaseLabelChange('');
      return;
    }
    setLabelError('');
    onCaseLabelChange(check.value);
  };

  const handleNoteInput = (rawValue) => {
    const check = validatePrivateNote(rawValue);
    if (!check.ok) {
      setNoteError(check.error);
      onPrivateNoteChange('');
      return;
    }
    setNoteError('');
    onPrivateNoteChange(check.value);
  };

  const handleDownloadSummary = () => {
    const currentStage = plan.stages.find((s) => s.id === currentStageId) || plan.stages[0];
    const text = buildPlainTextSummary({
      plan,
      checklistGroups,
      checkedItemIds,
      currentStage,
      ruleVersion,
      referenceDate,
    });
    triggerDownload('groundwater-preparation-summary.txt', text);
  };

  const handleExportDraft = () => {
    const payload = buildJsonDraftPayload({
      ruleVersion,
      workflow,
      currentStageId,
      checkedItemIds,
      caseLabel,
      privateNote,
    });
    triggerDownload('groundwater-draft-local.json', payload, 'application/json;charset=utf-8');
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_DRAFT_BYTES) {
      setImportStatus({
        kind: 'error',
        message: `File rejected: exceeds the ${MAX_DRAFT_BYTES / 1024} KB safety limit.`,
      });
      event.target.value = '';
      return;
    }
    try {
      const rawText = await file.text();
      const result = onImportDraft(rawText);
      if (!result.ok) {
        setImportStatus({ kind: 'error', message: result.error });
      } else if (result.ruleVersionChanged) {
        setImportStatus({
          kind: 'warning',
          message:
            'Draft loaded. Rule version changed, so checklist ticks and stage were reset for re-verification.',
        });
      } else {
        setImportStatus({ kind: 'success', message: 'Draft imported safely into local memory.' });
      }
    } catch {
      setImportStatus({ kind: 'error', message: 'Could not read the selected draft file.' });
    }
    event.target.value = '';
  };

  return (
    <div className="gebg6916-stack">
      <section className="gebg6916-card" aria-labelledby="gebg6916-checklist-heading">
        <div className="gebg6916-card-head">
          <div>
            <h2 id="gebg6916-checklist-heading">Document preparation checklist</h2>
            <p className="gebg6916-hint">
              {completedItems} of {totalItems} items checked ({pct}%). Keep original documents
              offline — this tool never accepts file uploads of identity or land papers.
            </p>
          </div>
          <div className="gebg6916-toolbar-group">
            <button type="button" className="gebg6916-btn" onClick={handleDownloadSummary}>
              Download safe summary (.txt)
            </button>
            <button type="button" className="gebg6916-btn" onClick={handleExportDraft}>
              Export draft (.json)
            </button>
            <button
              type="button"
              className="gebg6916-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              Import draft (.json)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="gebg6916-sr-only"
              aria-label="Import local JSON draft file"
              onChange={handleImportFile}
            />
          </div>
        </div>

        <div
          className="gebg6916-progress"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Checklist completion progress"
        >
          <div className="gebg6916-progress__bar" style={{ width: `${pct}%` }} />
        </div>

        {importStatus.message && (
          <p
            className={`gebg6916-inline-note gebg6916-inline-note--${importStatus.kind}`}
            role={importStatus.kind === 'error' ? 'alert' : 'status'}
          >
            {importStatus.message}
          </p>
        )}

        <div className="gebg6916-field gebg6916-field--narrow">
          <label htmlFor="gebg6916-checklist-search">Filter checklist items</label>
          <input
            id="gebg6916-checklist-search"
            type="search"
            value={filterText}
            placeholder="e.g. flow meter, RWH, rig"
            onChange={(e) => setFilterText(e.target.value)}
          />
        </div>

        {filteredGroups.length === 0 ? (
          <EmptyState
            title="No checklist items match your filter"
            message="Try clearing the search term to view all applicable document preparation items."
            actionLabel="Clear checklist filter"
            onAction={() => setFilterText('')}
            compact
          />
        ) : (
          <div className="gebg6916-stack gebg6916-stack--tight">
            {filteredGroups.map((group) => (
              <article key={group.id} className="gebg6916-subcard">
                <h3>{group.title}</h3>
                <ul className="gebg6916-checklist">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <label className="gebg6916-check-label">
                        <input
                          type="checkbox"
                          checked={checkedSet.has(item.id)}
                          onChange={() => onToggleItem(item.id)}
                        />
                        <span>
                          {item.label}{' '}
                          <span className="gebg6916-tag">{item.requirementTag}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <SourceMetaStrip source={group.source} compact />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="gebg6916-card" aria-labelledby="gebg6916-private-notes-heading">
        <h2 id="gebg6916-private-notes-heading">Optional private notes (strictly minimized)</h2>
        <p className="gebg6916-hint">
          Aadhaar, PAN, IFSC, phone numbers, email addresses, OTP/API keys, GPS coordinates, 8+
          digit account/survey numbers, plot/house numbers, and HTML markup are automatically
          blocked. Plain-text summary exports omit both fields below.
        </p>

        <div className="gebg6916-form-grid">
          <div className="gebg6916-field">
            <label htmlFor="gebg6916-case-label">
              Non-identifying label (max {MAX_CASE_LABEL_LENGTH} chars)
            </label>
            <input
              id="gebg6916-case-label"
              type="text"
              value={caseLabel}
              placeholder="e.g. North wing check"
              aria-invalid={Boolean(labelError)}
              onChange={(e) => handleLabelInput(e.target.value)}
            />
            {labelError && (
              <span className="gebg6916-error-text" role="alert">
                {labelError}
              </span>
            )}
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-private-note">
              Private preparation note (max {MAX_PRIVATE_NOTE_LENGTH} chars)
            </label>
            <textarea
              id="gebg6916-private-note"
              rows={3}
              value={privateNote}
              placeholder="Generic reminders only (never add personal IDs or addresses)"
              aria-invalid={Boolean(noteError)}
              onChange={(e) => handleNoteInput(e.target.value)}
            />
            {noteError && (
              <span className="gebg6916-error-text" role="alert">
                {noteError}
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Tab 3: Searchable status explanations with point-of-use source metadata.
 */
export function StatusExplainerPanel({ referenceDate }) {
  const [query, setQuery] = useState('');
  const statuses = useMemo(() => filterStatuses(query, referenceDate), [query, referenceDate]);

  return (
    <section className="gebg6916-card" aria-labelledby="gebg6916-statuses-heading">
      <h2 id="gebg6916-statuses-heading">Application &amp; compliance status meanings</h2>
      <p className="gebg6916-hint">
        These descriptions explain common terminology on government portals. Civic Help Setu cannot
        look up live status for your specific application or borewell.
      </p>

      <div className="gebg6916-field gebg6916-field--narrow">
        <label htmlFor="gebg6916-status-search">Search status terms</label>
        <input
          id="gebg6916-status-search"
          type="search"
          value={query}
          placeholder="e.g. exempt, query, sealing"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {statuses.length === 0 ? (
        <EmptyState
          title="No matching status explanations"
          message="Try another keyword or clear the search box to see all status definitions."
          actionLabel="Clear status search"
          onAction={() => setQuery('')}
          compact
        />
      ) : (
        <div className="gebg6916-stack gebg6916-stack--tight">
          {statuses.map((st) => (
            <article key={st.id} className="gebg6916-subcard">
              <h3>{st.code}</h3>
              <p className="gebg6916-body-sm">{st.meaning}</p>
              <p className="gebg6916-body-sm">
                <strong>Recommended next step:</strong> {st.nextAction}
              </p>
              <SourceMetaStrip source={st.source} compact />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Tab 4: Filterable Central, State, District, and Local-Body source registry & freshness summary.
 */
export function SourceRegistryPanel({ referenceDate }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [availability, setAvailability] = useState('all');

  const allSources = useMemo(() => getAllEnrichedSources(referenceDate), [referenceDate]);
  const summary = useMemo(() => summarizeFreshness(allSources, referenceDate), [allSources, referenceDate]);
  const filtered = useMemo(
    () => filterSources(query, { tier, freshness, availability, referenceDate }),
    [query, tier, freshness, availability, referenceDate],
  );

  const resetFilters = () => {
    setQuery('');
    setTier('all');
    setFreshness('all');
    setAvailability('all');
  };

  return (
    <section className="gebg6916-card" aria-labelledby="gebg6916-sources-heading">
      <h2 id="gebg6916-sources-heading">Official source registry &amp; freshness tracker</h2>
      <p className="gebg6916-hint">
        Catalog v{CATALOG_METADATA.ruleVersion} · Verified {summary.verified} · Aging{' '}
        {summary.aging} · Stale {summary.stale} · Expired {summary.expired} · Unverified{' '}
        {summary.unverified}. Every link is restricted to HTTPS `.gov.in` / `.nic.in` domains.
      </p>

      <div className="gebg6916-form-grid">
        <div className="gebg6916-field">
          <label htmlFor="gebg6916-src-query">Search registry</label>
          <input
            id="gebg6916-src-query"
            type="search"
            value={query}
            placeholder="Authority, state, notification"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="gebg6916-field">
          <label htmlFor="gebg6916-src-tier">Governance tier</label>
          <select id="gebg6916-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State</option>
            <option value="district">District</option>
            <option value="local">Local Body</option>
          </select>
        </div>

        <div className="gebg6916-field">
          <label htmlFor="gebg6916-src-freshness">Freshness status</label>
          <select
            id="gebg6916-src-freshness"
            value={freshness}
            onChange={(e) => setFreshness(e.target.value)}
          >
            <option value="all">All freshness levels</option>
            <option value="verified">Verified (0–90 days)</option>
            <option value="aging">Aging (91–180 days)</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="expired">Expired</option>
            <option value="unverified">Unverified / missing date</option>
          </select>
        </div>

        <div className="gebg6916-field">
          <label htmlFor="gebg6916-src-availability">Availability</label>
          <select
            id="gebg6916-src-availability"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="available">Available online</option>
            <option value="partial">Partial / gateway link</option>
            <option value="conflict_review">Conflict / overlap review</option>
            <option value="unavailable">Unavailable online</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No source records match these filters"
          message="Reset filters or broaden your search query to inspect all cataloged authorities."
          actionLabel="Reset source filters"
          onAction={resetFilters}
          compact
        />
      ) : (
        <div className="gebg6916-stack gebg6916-stack--tight">
          {filtered.map((source) => (
            <article key={source.id} className="gebg6916-subcard">
              <h3>{source.title}</h3>
              <p className="gebg6916-body-sm">{source.notes}</p>
              <SourceMetaStrip source={source} compact />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Tab 5: Safe escalation paths and privacy-guarded, local-only source-correction draft form.
 */
export function EscalationAndReportPanel({
  referenceDate,
  correctionDrafts,
  onSaveCorrectionDraft,
  onRemoveCorrectionDraft,
}) {
  const allSources = useMemo(() => getAllEnrichedSources(referenceDate), [referenceDate]);
  const [recordId, setRecordId] = useState(allSources[0]?.id || '');
  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [publicDataConfirmed, setPublicDataConfirmed] = useState(false);
  const [errors, setErrors] = useState({});
  const [savedMsg, setSavedMsg] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const selected = allSources.find((src) => src.id === recordId);
    const result = validateCorrectionDraft({
      recordId,
      ruleVersion: selected?.ruleVersion || CATALOG_METADATA.ruleVersion,
      category,
      description,
      publicDataConfirmed,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setSavedMsg('');
      return;
    }
    setErrors({});
    onSaveCorrectionDraft(result.sanitized);
    setDescription('');
    setPublicDataConfirmed(false);
    setSavedMsg('Sanitized correction draft saved locally (never uploaded or published).');
  };

  return (
    <div className="gebg6916-stack">
      <section className="gebg6916-card" aria-labelledby="gebg6916-escalation-heading">
        <h2 id="gebg6916-escalation-heading">Safe escalation channels</h2>
        <p className="gebg6916-hint">
          Use only official authorities below. Never pay unreceipted intermediaries or post personal
          documents in public forums.
        </p>

        <div className="gebg6916-stack gebg6916-stack--tight">
          {ESCALATION_CHANNELS.map((item) => {
            const source = getSourceById(item.sourceId, referenceDate);
            return (
              <article
                key={item.id}
                className={`gebg6916-subcard${item.urgent ? ' gebg6916-subcard--urgent' : ''}`}
              >
                <h3>
                  {item.level}: {item.channel}
                </h3>
                <p className="gebg6916-body-sm">
                  <strong>When to use:</strong> {item.whenToUse}
                </p>
                <p className="gebg6916-body-sm">
                  <strong>Safe action:</strong> {item.safeAction}
                </p>
                <SourceMetaStrip source={source} compact />
              </article>
            );
          })}
        </div>
      </section>

      <section className="gebg6916-card" aria-labelledby="gebg6916-report-heading">
        <h2 id="gebg6916-report-heading">Draft a private source-correction report</h2>
        <p className="gebg6916-hint">
          Spot an outdated rule, broken official link, or missing local bylaw? Draft a public-rule
          correction locally below. Sensitive identifiers are blocked automatically. Nothing is sent
          over the network.
        </p>

        <form onSubmit={handleSubmit} noValidate className="gebg6916-stack gebg6916-stack--tight">
          <div className="gebg6916-form-grid">
            <div className="gebg6916-field">
              <label htmlFor="gebg6916-corr-record">Affected source record</label>
              <select
                id="gebg6916-corr-record"
                value={recordId}
                onChange={(e) => setRecordId(e.target.value)}
              >
                {allSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    [{src.tierLabel}] {src.title}
                  </option>
                ))}
              </select>
              {errors.recordId && (
                <span className="gebg6916-error-text" role="alert">
                  {errors.recordId}
                </span>
              )}
            </div>

            <div className="gebg6916-field">
              <label htmlFor="gebg6916-corr-category">Correction category</label>
              <select
                id="gebg6916-corr-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CORRECTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
              {errors.category && (
                <span className="gebg6916-error-text" role="alert">
                  {errors.category}
                </span>
              )}
            </div>
          </div>

          <div className="gebg6916-field">
            <label htmlFor="gebg6916-corr-desc">
              Public-rule correction details (min 15, max {MAX_CORRECTION_DESC_LENGTH} chars)
            </label>
            <textarea
              id="gebg6916-corr-desc"
              rows={3}
              value={description}
              placeholder="Cite only public circular numbers, effective dates, or broken .gov.in paths (no personal details)."
              aria-invalid={Boolean(errors.description)}
              onChange={(e) => setDescription(e.target.value)}
            />
            {errors.description && (
              <span className="gebg6916-error-text" role="alert">
                {errors.description}
              </span>
            )}
          </div>

          <label className="gebg6916-check-label">
            <input
              type="checkbox"
              checked={publicDataConfirmed}
              onChange={(e) => setPublicDataConfirmed(e.target.checked)}
            />
            <span>
              I confirm this draft contains only public-rule facts and no personal or sensitive data.
            </span>
          </label>
          {errors.publicDataConfirmed && (
            <span className="gebg6916-error-text" role="alert">
              {errors.publicDataConfirmed}
            </span>
          )}

          <div>
            <button type="submit" className="gebg6916-btn gebg6916-btn--primary">
              Save private correction draft
            </button>
          </div>

          {savedMsg && (
            <p className="gebg6916-inline-note gebg6916-inline-note--success" role="status">
              {savedMsg}
            </p>
          )}
        </form>

        {correctionDrafts.length > 0 && (
          <div className="gebg6916-draft-list">
            <h3>Saved local correction drafts ({correctionDrafts.length})</h3>
            {correctionDrafts.map((draft, index) => (
              <article key={`${draft.id}-${index}`} className="gebg6916-subcard">
                <pre className="gebg6916-preview-pre">
                  {buildSanitizedCorrectionPreview(draft)}
                </pre>
                <div className="gebg6916-toolbar-group">
                  <button
                    type="button"
                    className="gebg6916-btn"
                    onClick={() =>
                      triggerDownload(
                        `${draft.id}.txt`,
                        buildSanitizedCorrectionPreview(draft),
                      )
                    }
                  >
                    Download sanitized draft (.txt)
                  </button>
                  <button
                    type="button"
                    className="gebg6916-btn gebg6916-btn--danger"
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
