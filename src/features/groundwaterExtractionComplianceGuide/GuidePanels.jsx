import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileWarning,
  Info,
  PhoneCall,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACTIVITY_TYPES,
  ASSESSMENT_ZONE_STATUSES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  GOVERNANCE_TIERS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATUS_EXPLANATIONS,
  USER_CATEGORIES,
} from './catalog.js';
import { evaluateSourceFreshness, filterSources } from './engine.js';
import {
  CORRECTION_ISSUE_TYPES,
  buildPublicSourceCorrectionPayload,
  detectSensitivePatterns,
  redactGroundwaterNote,
} from './privacy.js';

export function SourceProvenanceBar({ source, fallbackSource = null, compact = false }) {
  const freshness = evaluateSourceFreshness(source);
  if (!source) {
    return (
      <div className={`gwg-prov gwg-prov--incomplete${compact ? ' gwg-prov--compact' : ''}`}>
        <span className="gwg-badge gwg-badge--incomplete">
          <span aria-hidden="true">?</span> Incomplete — Verify locally
        </span>
      </div>
    );
  }

  return (
    <div className={`gwg-prov gwg-prov--${freshness.status}${compact ? ' gwg-prov--compact' : ''}`}>
      <div className="gwg-prov__head">
        <span className={`gwg-badge gwg-badge--${freshness.status}`}>
          <span aria-hidden="true">{freshness.symbol}</span> {freshness.label}
        </span>
        <span className="gwg-tier-pill">{source.tier.replace('_', ' ')}</span>
        {source.dataKind === 'illustrative_edge_case' && (
          <span className="gwg-tier-pill gwg-tier-pill--edge">illustrative edge case</span>
        )}
      </div>
      <dl className="gwg-prov__meta">
        <div>
          <dt>Issuing authority</dt>
          <dd>{source.issuingAuthority || 'Not specified — verify locally'}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Rule / notice version</dt>
          <dd>{source.ruleVersion || 'Not specified — verify locally'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Missing date'}</dd>
        </div>
      </dl>
      {freshness.status !== 'current' && <p className="gwg-prov__note">{freshness.detail}</p>}
      <div className="gwg-prov__links">
        {freshness.safeUrl ? (
          <a
            href={freshness.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gwg-link"
          >
            Official source <ExternalLink size={14} aria-hidden="true" />
            <span className="gwg-sr-only"> (opens in new tab)</span>
          </a>
        ) : (
          <span className="gwg-link-unavailable">Official link unavailable</span>
        )}
        {!freshness.safeUrl && fallbackSource && evaluateSourceFreshness(fallbackSource).safeUrl && (
          <a
            href={evaluateSourceFreshness(fallbackSource).safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="gwg-link"
          >
            Fallback: {fallbackSource.title} <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
        {freshness.safeUrl && freshness.isGovDomain && (
          <span className="gwg-host-tag">.gov.in / .nic.in</span>
        )}
      </div>
    </div>
  );
}

export function AuthorityDecisionPanel({
  decision,
  onDecisionChange,
  validationErrors,
  routing,
  onNext,
}) {
  const activeProfile =
    JURISDICTION_PROFILES.find((p) => p.id === decision.stateId) || JURISDICTION_PROFILES[0];
  const sourceMap = useMemo(() => new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])), []);

  const handleStateChange = (nextStateId) => {
    const profile = JURISDICTION_PROFILES.find((p) => p.id === nextStateId);
    onDecisionChange({
      ...decision,
      stateId: nextStateId,
      districtId: profile?.districts?.[0]?.id || '',
    });
  };

  return (
    <div className="gwg-stack">
      <section className="gwg-card" aria-labelledby="gwg-decision-heading">
        <h2 id="gwg-decision-heading" className="gwg-card__title">
          Choose jurisdiction & compliance scenario
        </h2>
        <p className="gwg-muted">
          Rules differ across central, state, district, and local-body layers. Select your exact
          situation so this guide never generalizes another region’s rule to your location.
        </p>

        <div className="gwg-form-grid">
          <div className="gwg-field">
            <label htmlFor="gwg-state">State / Union Territory</label>
            <select
              id="gwg-state"
              value={decision.stateId}
              onChange={(e) => handleStateChange(e.target.value)}
              aria-invalid={Boolean(validationErrors.stateId)}
              aria-describedby={validationErrors.stateId ? 'gwg-state-err' : undefined}
            >
              {JURISDICTION_PROFILES.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.state}
                </option>
              ))}
            </select>
            {validationErrors.stateId && (
              <p id="gwg-state-err" className="gwg-error" role="alert">
                {validationErrors.stateId}
              </p>
            )}
          </div>

          <div className="gwg-field">
            <label htmlFor="gwg-district">District / local area track</label>
            <select
              id="gwg-district"
              value={decision.districtId}
              onChange={(e) => onDecisionChange({ ...decision, districtId: e.target.value })}
              aria-invalid={Boolean(validationErrors.districtId)}
              aria-describedby={validationErrors.districtId ? 'gwg-district-err' : undefined}
            >
              {activeProfile.districts.map((dist) => (
                <option key={dist.id} value={dist.id}>
                  {dist.label}
                </option>
              ))}
            </select>
            {validationErrors.districtId && (
              <p id="gwg-district-err" className="gwg-error" role="alert">
                {validationErrors.districtId}
              </p>
            )}
          </div>

          <div className="gwg-field">
            <label htmlFor="gwg-activity">What are you trying to do?</label>
            <select
              id="gwg-activity"
              value={decision.activityType}
              onChange={(e) => onDecisionChange({ ...decision, activityType: e.target.value })}
              aria-invalid={Boolean(validationErrors.activityType)}
            >
              {ACTIVITY_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="gwg-field">
            <label htmlFor="gwg-category">User category</label>
            <select
              id="gwg-category"
              value={decision.userCategory}
              onChange={(e) => onDecisionChange({ ...decision, userCategory: e.target.value })}
              aria-invalid={Boolean(validationErrors.userCategory)}
            >
              {USER_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="gwg-field">
            <label htmlFor="gwg-zone">Assessment unit category (if known)</label>
            <select
              id="gwg-zone"
              value={decision.zoneStatus}
              onChange={(e) => onDecisionChange({ ...decision, zoneStatus: e.target.value })}
              aria-invalid={Boolean(validationErrors.zoneStatus)}
            >
              {ASSESSMENT_ZONE_STATUSES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="gwg-field">
            <label htmlFor="gwg-volume">Estimated daily extraction (KLD / m³ per day, optional)</label>
            <input
              id="gwg-volume"
              type="text"
              inputMode="decimal"
              placeholder="Leave blank if unsure"
              value={decision.dailyVolumeKld}
              onChange={(e) => onDecisionChange({ ...decision, dailyVolumeKld: e.target.value })}
              aria-invalid={Boolean(validationErrors.dailyVolumeKld)}
              aria-describedby={validationErrors.dailyVolumeKld ? 'gwg-volume-err' : 'gwg-volume-help'}
            />
            <span id="gwg-volume-help" className="gwg-help">
              1 KLD = 1,000 litres/day. Used only for informational threshold context.
            </span>
            {validationErrors.dailyVolumeKld && (
              <p id="gwg-volume-err" className="gwg-error" role="alert">
                {validationErrors.dailyVolumeKld}
              </p>
            )}
          </div>
        </div>
      </section>

      {routing && routing.ok && (
        <section className="gwg-card" aria-labelledby="gwg-outcome-heading" aria-live="polite">
          {routing.emergencyNotice && (
            <div className="gwg-alert gwg-alert--danger" role="alert">
              <PhoneCall size={20} aria-hidden="true" />
              <div>
                <strong>{routing.emergencyNotice.title}</strong>
                <p>{routing.emergencyNotice.message}</p>
              </div>
            </div>
          )}

          <div className="gwg-outcome-head">
            <div>
              <span className={`gwg-outcome-pill gwg-outcome-pill--${routing.outcomeCode}`}>
                {routing.outcomeLabel}
              </span>
              <h3 id="gwg-outcome-heading" className="gwg-subheading">
                {routing.profile.state} · {routing.district.label}
              </h3>
            </div>
          </div>
          <p>{routing.outcomeSummary}</p>
          <p className="gwg-muted">{routing.district.note}</p>

          <div className="gwg-alert gwg-alert--info">
            <Info size={18} aria-hidden="true" />
            <div>
              <strong>Exemption caveat:</strong> {routing.exemptionCaveat}
            </div>
          </div>

          {routing.volumeNote && (
            <div className="gwg-alert gwg-alert--info">
              <Info size={18} aria-hidden="true" />
              <p>{routing.volumeNote}</p>
            </div>
          )}

          {routing.conflicts.map((conflict) => (
            <div key={conflict} className="gwg-alert gwg-alert--warning" role="status">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Conflicting / overlapping notice check:</strong> {conflict}
              </div>
            </div>
          ))}

          {routing.warnings.map((warning) => (
            <div key={warning} className="gwg-alert gwg-alert--warning" role="status">
              <FileWarning size={18} aria-hidden="true" />
              <p>{warning}</p>
            </div>
          ))}

          <h4 className="gwg-section-mini">Four-tier public authority stack</h4>
          <div className="gwg-tier-grid">
            {routing.authorityStack.map((layer) => (
              <article key={layer.tier} className="gwg-tier-card">
                <span className="gwg-tier-pill">{layer.label}</span>
                <p>{layer.detail}</p>
              </article>
            ))}
          </div>

          <h4 className="gwg-section-mini">Linked official sources & freshness</h4>
          <div className="gwg-stack-sm">
            {routing.applicableSources.map((src) => (
              <SourceProvenanceBar
                key={src.id}
                source={src}
                fallbackSource={src.fallbackSourceId ? sourceMap.get(src.fallbackSourceId) : null}
                compact
              />
            ))}
          </div>

          <p className="gwg-non-det">
            <ShieldCheck size={16} aria-hidden="true" /> {routing.nonDeterminationStatement}
          </p>

          <div className="gwg-actions-row">
            <button type="button" className="gwg-btn gwg-btn--primary" onClick={onNext}>
              Continue to Document Prep
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

export function DocumentPrepPanel({
  copy,
  routing,
  checklist,
  checklistStatus,
  onToggleChecklist,
  caseLabel,
  onCaseLabelChange,
  privateNote,
  onPrivateNoteChange,
  saveOptIn,
  onToggleSaveOptIn,
  onExportJson,
  onExportTxt,
  onExportCsv,
  onImportJson,
  onClearAll,
  statusMessage,
  importError,
}) {
  const readyCount = checklist.filter((item) => checklistStatus[item.id] === 'ready').length;
  const activeCount = checklist.filter((item) => checklistStatus[item.id] !== 'na').length;
  const pct = activeCount > 0 ? Math.round((readyCount / activeCount) * 100) : 0;
  const noteFindings = detectSensitivePatterns(`${caseLabel} ${privateNote}`);
  const sourceMap = useMemo(() => new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])), []);

  return (
    <div className="gwg-stack">
      <section className="gwg-card" aria-labelledby="gwg-prep-heading">
        <div className="gwg-split-head">
          <div>
            <h2 id="gwg-prep-heading" className="gwg-card__title">
              Preparation & compliance checklist
            </h2>
            <p className="gwg-muted">
              Tailored for {routing?.ok ? `${routing.profile.state} · ${routing.district.label}` : 'your selection'}.
              Keep original deeds, IDs, and portal receipts offline — never enter them here.
            </p>
          </div>
          <div className="gwg-progress-box" aria-live="polite">
            <strong>
              {readyCount} / {activeCount} ready ({pct}%)
            </strong>
            <div className="gwg-progress-track" aria-hidden="true">
              <div className="gwg-progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <ul className="gwg-checklist">
          {checklist.map((item) => {
            const current = checklistStatus[item.id] || 'pending';
            return (
              <li key={item.id} className={`gwg-check-item gwg-check-item--${current}`}>
                <div className="gwg-check-item__top">
                  <div>
                    <span className="gwg-tier-pill">{item.tier.replace('_', ' ')}</span>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </div>
                  <div className="gwg-status-group" role="group" aria-label={`Status for ${item.title}`}>
                    {[
                      { id: 'pending', label: 'Pending' },
                      { id: 'ready', label: 'Ready' },
                      { id: 'na', label: 'N/A' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`gwg-chip-btn${current === opt.id ? ' is-active' : ''}`}
                        aria-pressed={current === opt.id}
                        onClick={() => onToggleChecklist(item.id, opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                {item.source && (
                  <SourceProvenanceBar
                    source={item.source}
                    fallbackSource={
                      item.source.fallbackSourceId ? sourceMap.get(item.source.fallbackSourceId) : null
                    }
                    compact
                  />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="gwg-card" aria-labelledby="gwg-notes-heading">
        <h2 id="gwg-notes-heading" className="gwg-card__title">
          Private preparation notes & storage controls
        </h2>
        <p className="gwg-muted">
          Notes stay in memory only unless you opt in below. Phone numbers, Aadhaar/PAN, coordinates,
          survey/plot numbers, rig plates, and reference IDs are automatically stripped.
        </p>

        <div className="gwg-form-grid">
          <div className="gwg-field">
            <label htmlFor="gwg-case-label">Non-sensitive label (optional, max 60 chars)</label>
            <input
              id="gwg-case-label"
              type="text"
              maxLength={60}
              placeholder="e.g., East wing existing well check"
              value={caseLabel}
              onChange={(e) => onCaseLabelChange(e.target.value)}
            />
          </div>
          <div className="gwg-field gwg-field--full">
            <label htmlFor="gwg-private-note">Private reminders (omitted from .txt summaries & public reports)</label>
            <textarea
              id="gwg-private-note"
              rows={3}
              maxLength={500}
              placeholder="e.g., Verify taluka notification list before contacting district office."
              value={privateNote}
              onChange={(e) => onPrivateNoteChange(e.target.value)}
            />
          </div>
        </div>

        {noteFindings.length > 0 && (
          <div className="gwg-alert gwg-alert--warning" role="alert">
            <ShieldAlert size={18} aria-hidden="true" />
            <div>
              <strong>{copy.privacyShieldPrefix}</strong> {noteFindings.join(', ')}. Sensitive values
              are automatically redacted on save and export.
            </div>
          </div>
        )}

        <label className="gwg-checkbox-row">
          <input
            type="checkbox"
            checked={saveOptIn}
            onChange={(e) => onToggleSaveOptIn(e.target.checked)}
          />
          <span>{copy.saveOptInLabel}</span>
        </label>

        <div className="gwg-actions-row">
          <button type="button" className="gwg-btn gwg-btn--primary" onClick={onExportTxt}>
            <Download size={16} aria-hidden="true" /> {copy.exportTxtBtn}
          </button>
          <button type="button" className="gwg-btn" onClick={onExportCsv}>
            <Download size={16} aria-hidden="true" /> {copy.exportCsvBtn}
          </button>
          <button type="button" className="gwg-btn" onClick={onExportJson}>
            <Download size={16} aria-hidden="true" /> {copy.exportJsonBtn}
          </button>
          <label className="gwg-btn gwg-btn--file">
            <Upload size={16} aria-hidden="true" /> {copy.importJsonLabel}
            <input
              type="file"
              accept="application/json,.json"
              className="gwg-sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = '';
              }}
            />
          </label>
          <button type="button" className="gwg-btn gwg-btn--danger" onClick={onClearAll}>
            {copy.clearDataBtn}
          </button>
        </div>

        {importError && (
          <p className="gwg-error" role="alert">
            {importError}
          </p>
        )}
        {statusMessage && (
          <p className="gwg-status-msg" role="status" aria-live="polite">
            <CheckCircle2 size={15} aria-hidden="true" /> {statusMessage}
          </p>
        )}
      </section>
    </div>
  );
}

export function ProcessStagesPanel() {
  const sourceMap = useMemo(() => new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])), []);
  return (
    <div className="gwg-stack">
      <section className="gwg-card" aria-labelledby="gwg-stages-heading">
        <h2 id="gwg-stages-heading" className="gwg-card__title">
          Official process stages
        </h2>
        <p className="gwg-muted">
          Follow these general public-authority stages. Timelines, fee calculators, and exact forms
          vary by jurisdiction — always rely on the linked official portal.
        </p>
        <ol className="gwg-stages">
          {PROCESS_STAGES.map((stage) => {
            const src = sourceMap.get(stage.sourceId);
            return (
              <li key={stage.id} className="gwg-stage-card">
                <div className="gwg-stage-card__num" aria-hidden="true">
                  {stage.step}
                </div>
                <div className="gwg-stage-card__body">
                  <h3>{stage.title}</h3>
                  <p>{stage.summary}</p>
                  <p className="gwg-caveat">
                    <strong>Do not assume:</strong> {stage.whatNotToAssume}
                  </p>
                  <SourceProvenanceBar source={src} compact />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="gwg-card" aria-labelledby="gwg-status-heading">
        <h2 id="gwg-status-heading" className="gwg-card__title">
          Official status explanations
        </h2>
        <div className="gwg-table-wrap">
          <table className="gwg-table">
            <caption className="gwg-sr-only">
              Common groundwater application and compliance status explanations
            </caption>
            <thead>
              <tr>
                <th scope="col">Status</th>
                <th scope="col">What it means</th>
                <th scope="col">Recommended safe action</th>
              </tr>
            </thead>
            <tbody>
              {STATUS_EXPLANATIONS.map((row) => (
                <tr key={row.code}>
                  <th scope="row">{row.label}</th>
                  <td>{row.meaning}</td>
                  <td>{row.nextAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="gwg-card" aria-labelledby="gwg-glossary-heading">
        <h2 id="gwg-glossary-heading" className="gwg-card__title">
          Key terms glossary
        </h2>
        <dl className="gwg-glossary">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function SafetyEscalationPanel() {
  const sourceMap = useMemo(() => new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])), []);
  const safetySrc = sourceMap.get('src-sc-2010-safety');

  return (
    <div className="gwg-stack">
      <section className="gwg-card" aria-labelledby="gwg-safety-heading">
        <div className="gwg-alert gwg-alert--danger" role="alert">
          <PhoneCall size={20} aria-hidden="true" />
          <div>
            <strong>Emergency life-safety hazard? Call {GUIDE_META.emergencyNumber} immediately</strong>
            <p>
              For a trapped person or open borewell creating immediate danger, contact emergency
              services ({GUIDE_META.emergencyNumber}) and local authorities directly. Civic Help Setu
              does not dispatch rescue teams.
            </p>
          </div>
        </div>

        <h2 id="gwg-safety-heading" className="gwg-card__title">
          Borewell safety & abandoned-well obligations
        </h2>
        <ul className="gwg-bullet-list">
          <li>Written intimation to local authorities at least 15 days before drilling.</li>
          <li>Mandatory use of state/district-registered drilling agencies only.</li>
          <li>Visible site signboard displaying agency and user/owner identification details.</li>
          <li>Barbed-wire fencing or secure physical barrier during construction.</li>
          <li>Cement/concrete platform (0.50m × 0.50m × 0.60m: 0.30m above and 0.30m below ground).</li>
          <li>Welded steel plate or heavy bolted cap whenever not actively pumping (never left open during repair).</li>
          <li>Fill defunct/abandoned borewells bottom-to-top with clay, sand, boulders, or drill cuttings and obtain a local closure certificate.</li>
        </ul>
        <SourceProvenanceBar source={safetySrc} compact />
      </section>

      <section className="gwg-card" aria-labelledby="gwg-esc-heading">
        <h2 id="gwg-esc-heading" className="gwg-card__title">
          Progressive safe escalation ladder
        </h2>
        <ol className="gwg-stages">
          {ESCALATION_LADDER.map((item) => (
            <li key={item.level} className="gwg-stage-card">
              <div className="gwg-stage-card__num" aria-hidden="true">
                {item.level}
              </div>
              <div className="gwg-stage-card__body">
                <h3>{item.title}</h3>
                <p>
                  <strong>When to use:</strong> {item.whenToUse}
                </p>
                <p className="gwg-caveat">
                  <strong>Prepare safely:</strong> {item.prepare}
                </p>
                <SourceProvenanceBar source={sourceMap.get(item.sourceId)} compact />
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function OfficialSourcesPanel() {
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [query, setQuery] = useState('');
  const sourceMap = useMemo(() => new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])), []);

  const filtered = useMemo(
    () => filterSources(OFFICIAL_SOURCES, { tier, freshness, query }),
    [tier, freshness, query],
  );

  const resetFilters = () => {
    setTier('all');
    setFreshness('all');
    setQuery('');
  };

  return (
    <section className="gwg-card" aria-labelledby="gwg-sources-heading">
      <h2 id="gwg-sources-heading" className="gwg-card__title">
        Official sources & freshness directory
      </h2>
      <p className="gwg-muted">
        Sources are marked <strong>Review Due</strong> after {GUIDE_META.agingAfterDays} days and{' '}
        <strong>Outdated / Stale</strong> after {GUIDE_META.staleAfterDays} days relative to{' '}
        {GUIDE_META.lastReviewedDate}. Illustrative unavailable and incomplete entries are kept
        visible to demonstrate transparent gap handling.
      </p>

      <div className="gwg-form-grid">
        <div className="gwg-field">
          <label htmlFor="gwg-src-search">Search authorities, states, or notices</label>
          <div className="gwg-input-icon">
            <Search size={16} aria-hidden="true" />
            <input
              id="gwg-src-search"
              type="search"
              placeholder="e.g., KGWA, Pune, S.O. 1509, Chennai..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="gwg-field">
          <label htmlFor="gwg-src-tier">Governance tier</label>
          <select id="gwg-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {GOVERNANCE_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="gwg-field">
          <label htmlFor="gwg-src-freshness">Freshness / data status</label>
          <select
            id="gwg-src-freshness"
            value={freshness}
            onChange={(e) => setFreshness(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="current">Verified (current)</option>
            <option value="aging">Review due (91–180d)</option>
            <option value="stale">Outdated / Stale (&gt;180d)</option>
            <option value="conflicting">Conflicting / Layered</option>
            <option value="unavailable">Unavailable</option>
            <option value="incomplete">Incomplete</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      <p className="gwg-muted" aria-live="polite">
        Showing {filtered.length} of {OFFICIAL_SOURCES.length} records.
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching source records"
          message="Try clearing your search term or selecting a broader tier/status filter."
          actionLabel="Clear filters"
          onAction={resetFilters}
          compact
        />
      ) : (
        <div className="gwg-stack-sm">
          {filtered.map((src) => (
            <article key={src.id} className="gwg-source-card">
              <h3>{src.title}</h3>
              <p className="gwg-muted">{src.notes}</p>
              <SourceProvenanceBar
                source={src}
                fallbackSource={src.fallbackSourceId ? sourceMap.get(src.fallbackSourceId) : null}
              />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function ReportGapPanel({ copy }) {
  const [recordId, setRecordId] = useState(OFFICIAL_SOURCES[0].id);
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0]);
  const [summary, setSummary] = useState('');
  const [sourceUrlChecked, setSourceUrlChecked] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const liveFindings = detectSensitivePatterns(summary);

  const handleSubmit = (e) => {
    e.preventDefault();
    setCopied(false);
    const built = buildPublicSourceCorrectionPayload(
      { recordId, issueType, summary, sourceUrlChecked },
      OFFICIAL_SOURCES,
      GUIDE_META.lastReviewedDate,
    );
    setResult(built);
  };

  const handleCopy = async () => {
    if (!result?.ok || !result.payload) return;
    const text = JSON.stringify(result.payload, null, 2);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="gwg-card" aria-labelledby="gwg-report-heading">
      <h2 id="gwg-report-heading" className="gwg-card__title">
        Report outdated, conflicting, or broken information
      </h2>
      <p className="gwg-muted">
        Generate a sanitized correction payload to share with maintainers via GitHub Issues. Nothing
        is uploaded automatically, and private checklist notes, case labels, personal IDs, and
        coordinates are strictly excluded from public output.
      </p>

      <form className="gwg-stack-sm" onSubmit={handleSubmit} noValidate>
        <div className="gwg-form-grid">
          <div className="gwg-field">
            <label htmlFor="gwg-rep-record">Source record</label>
            <select
              id="gwg-rep-record"
              value={recordId}
              onChange={(e) => setRecordId(e.target.value)}
            >
              {OFFICIAL_SOURCES.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.title}
                </option>
              ))}
            </select>
          </div>
          <div className="gwg-field">
            <label htmlFor="gwg-rep-type">Discrepancy type</label>
            <select
              id="gwg-rep-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              <option value="outdated_rule_or_date">Outdated rule, circular, or date</option>
              <option value="broken_or_moved_url">Broken or moved official URL</option>
              <option value="conflicting_notices">Conflicting central/state/local notices</option>
              <option value="wrong_authority_or_tier">Wrong issuing authority or governance tier</option>
              <option value="missing_local_body_rule">Missing district or local-body rule</option>
              <option value="accessibility_or_clarity">Accessibility or clarity problem</option>
            </select>
          </div>
          <div className="gwg-field gwg-field--full">
            <label htmlFor="gwg-rep-url">Official HTTPS URL checked (optional)</label>
            <input
              id="gwg-rep-url"
              type="url"
              placeholder="https://example.gov.in/..."
              value={sourceUrlChecked}
              onChange={(e) => setSourceUrlChecked(e.target.value)}
            />
          </div>
          <div className="gwg-field gwg-field--full">
            <label htmlFor="gwg-rep-summary">What changed or looks wrong? (no personal data)</label>
            <textarea
              id="gwg-rep-summary"
              rows={4}
              maxLength={600}
              placeholder="Example: The 2026 state circular updated the renewal submission window on the official portal."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
        </div>

        {liveFindings.length > 0 && (
          <div className="gwg-alert gwg-alert--warning" role="alert">
            <ShieldAlert size={18} aria-hidden="true" />
            <div>
              <strong>{copy.privacyShieldPrefix}</strong> {liveFindings.join(', ')}. These values
              will be stripped before generating the public payload.
            </div>
          </div>
        )}

        <div className="gwg-actions-row">
          <button type="submit" className="gwg-btn gwg-btn--primary">
            Generate sanitized correction report
          </button>
          <button
            type="button"
            className="gwg-btn"
            onClick={() => {
              setSummary(redactGroundwaterNote(summary));
            }}
          >
            Preview redacted text
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <div className="gwg-alert gwg-alert--danger" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result?.ok && result.payload && (
        <div className="gwg-payload-box" role="status" aria-live="polite">
          <div className="gwg-split-head">
            <strong>Sanitized public correction payload (safe to copy into an issue)</strong>
            <button type="button" className="gwg-btn" onClick={handleCopy}>
              <ClipboardCopy size={15} aria-hidden="true" /> {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="gwg-pre">{JSON.stringify(result.payload, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
