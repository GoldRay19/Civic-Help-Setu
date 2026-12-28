import {
  GOVERNANCE_TIERS,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  LOCAL_BODY_TYPES,
  NATIONAL_OFFICIAL_LINKS,
  PROCESS_STAGES,
  STATUS_EXPLANATIONS,
  USER_ROLES,
} from './catalog.js';
import { safeOfficialHttpsUrl } from './privacy.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function StatusBadge({ status, t }) {
  const warn = ['outdated', 'conflicting', 'unavailable'].includes(status);
  const info = ['incomplete', 'superseded'].includes(status);
  const cls = warn
    ? 'hw-badge hw-badge--warn'
    : info
      ? 'hw-badge hw-badge--info'
      : 'hw-badge hw-badge--ok';
  return <span className={cls}>{t.freshnessLabels[status] || status}</span>;
}

export function OriginBadge({ dataOrigin, t }) {
  const cls = dataOrigin === 'official_reference' ? 'hw-origin hw-origin--official' : 'hw-origin hw-origin--demo';
  return <span className={cls}>{t.originLabels[dataOrigin] || dataOrigin}</span>;
}

export function RuleCard({ record, lang, t }) {
  const safePrimary = record.sourceUrl ? safeOfficialHttpsUrl(record.sourceUrl) : '';
  const safeExtras = (record.extraLinks || [])
    .map((l) => ({ ...l, safeUrl: safeOfficialHttpsUrl(l.url) }))
    .filter((l) => l.safeUrl);

  return (
    <article className="hw-card" data-record-id={record.id}>
      <div className="hw-card__top">
        <div className="hw-badges">
          <OriginBadge dataOrigin={record.dataOrigin} t={t} />
          <StatusBadge status={record.freshness.effectiveStatus} t={t} />
          <span className="hw-tier-tag">{GOVERNANCE_TIERS[record.tier]?.[lang] || record.tier}</span>
        </div>
        <span className="hw-version-tag">
          {t.ruleVersionLabel}: <strong>{record.ruleVersion}</strong>
        </span>
      </div>

      <h3 className="hw-card__title">{record.title[lang] || record.title.en}</h3>
      <p className="hw-card__summary">{record.summary[lang] || record.summary.en}</p>

      <dl className="hw-meta-grid">
        <div>
          <dt>{t.authorityLabel}</dt>
          <dd>{record.authority}</dd>
        </div>
        <div>
          <dt>{t.geographyLabel}</dt>
          <dd>
            {record.state} · {record.district} · {record.localBody}
          </dd>
        </div>
        <div>
          <dt>{t.lastVerifiedLabel}</dt>
          <dd>
            {record.lastVerified} ({record.freshness.daysSinceVerified}d)
          </dd>
        </div>
        <div>
          <dt>{t.effectiveLabel}</dt>
          <dd>
            {record.effectiveFrom || record.effectiveTo
              ? `${record.effectiveFrom || '?'} → ${record.effectiveTo || 'open'}`
              : t.notConfirmed}
          </dd>
        </div>
      </dl>

      {record.conflictNote && (
        <div className="hw-callout hw-callout--warn" role="note">
          <strong>{t.conflictLabel}:</strong> {record.conflictNote[lang] || record.conflictNote.en}
        </div>
      )}

      {record.dataGapNote && (
        <div className="hw-callout hw-callout--info" role="note">
          <strong>{t.dataGapLabel}:</strong> {record.dataGapNote[lang] || record.dataGapNote.en}
        </div>
      )}

      {(safePrimary || safeExtras.length > 0) && (
        <div className="hw-links-row">
          {safePrimary && (
            <a
              className="hw-btn hw-btn--link"
              href={safePrimary}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.openOfficialLink} ↗
            </a>
          )}
          {safeExtras.map((extra) => (
            <a
              key={extra.safeUrl}
              className="hw-btn hw-btn--secondary"
              href={extra.safeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {extra.label} ↗
            </a>
          ))}
        </div>
      )}

      {record.history?.length > 1 && (
        <details className="hw-history">
          <summary>{t.historyHeading} ({record.history.length})</summary>
          <ol>
            {record.history.map((h) => (
              <li key={`${record.id}-${h.version}`}>
                <strong>{h.version}</strong> ({t.freshnessLabels[h.status] || h.status}, {h.lastVerified}) — {h.note}
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}

export function GuidedFlowPanel({
  answers,
  onAnswerChange,
  recommendation,
  checkedDocs,
  onToggleDoc,
  onCopySummary,
  onPrintSummary,
  copyFeedback,
  lang,
  t,
}) {
  return (
    <div className="hw-stack">
      <section className="hw-panel" aria-labelledby="hw-decision-heading">
        <h2 id="hw-decision-heading">{t.decisionHeading}</h2>
        <p className="hw-muted">{t.decisionLead}</p>

        <div className="hw-form-grid">
          <fieldset className="hw-fieldset">
            <legend>{t.qEmergency}</legend>
            <div className="hw-radio-row">
              <label>
                <input
                  type="radio"
                  name="hw-emergency"
                  value="no"
                  checked={answers.emergency === 'no'}
                  onChange={() => onAnswerChange('emergency', 'no')}
                />
                {t.noLabel}
              </label>
              <label>
                <input
                  type="radio"
                  name="hw-emergency"
                  value="yes"
                  checked={answers.emergency === 'yes'}
                  onChange={() => onAnswerChange('emergency', 'yes')}
                />
                {t.yesLabel}
              </label>
            </div>
          </fieldset>

          <label className="hw-field">
            <span>{t.qRole}</span>
            <select
              value={answers.role}
              onChange={(e) => onAnswerChange('role', e.target.value)}
            >
              {Object.values(USER_ROLES).map((r) => (
                <option key={r.key} value={r.key}>
                  {r[lang] || r.en}
                </option>
              ))}
            </select>
          </label>

          <label className="hw-field">
            <span>{t.qCategory}</span>
            <select
              value={answers.category}
              onChange={(e) => onAnswerChange('category', e.target.value)}
            >
              {Object.values(ISSUE_CATEGORIES).map((c) => (
                <option key={c.key} value={c.key}>
                  {c[lang] || c.en}
                </option>
              ))}
            </select>
          </label>

          <label className="hw-field">
            <span>{t.qState}</span>
            <select
              value={answers.stateCode}
              onChange={(e) => onAnswerChange('stateCode', e.target.value)}
            >
              {JURISDICTION_PROFILES.map((p) => (
                <option key={p.stateCode} value={p.stateCode}>
                  {p.stateName}
                </option>
              ))}
              <option value="OTHER">{t.otherStateOption}</option>
            </select>
          </label>

          <label className="hw-field">
            <span>{t.qLocalBody}</span>
            <select
              value={answers.localBodyType}
              onChange={(e) => onAnswerChange('localBodyType', e.target.value)}
            >
              {Object.values(LOCAL_BODY_TYPES).map((lb) => (
                <option key={lb.key} value={lb.key}>
                  {lb[lang] || lb.en}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="hw-fieldset">
            <legend>{t.qRetaliation}</legend>
            <div className="hw-radio-row">
              <label>
                <input
                  type="radio"
                  name="hw-retaliation"
                  value="no"
                  checked={answers.retaliationRisk === 'no'}
                  onChange={() => onAnswerChange('retaliationRisk', 'no')}
                />
                {t.noLabel}
              </label>
              <label>
                <input
                  type="radio"
                  name="hw-retaliation"
                  value="yes"
                  checked={answers.retaliationRisk === 'yes'}
                  onChange={() => onAnswerChange('retaliationRisk', 'yes')}
                />
                {t.yesLabel}
              </label>
            </div>
          </fieldset>
        </div>

        {recommendation.isEmergency && (
          <div className="hw-emergency-box" role="alert" aria-live="assertive">
            <h3>{t.emergencyAlertTitle}</h3>
            <p>{t.emergencyAlertBody}</p>
          </div>
        )}

        {recommendation.warnings
          .filter((w) => w.code !== 'emergency')
          .map((w) => (
            <div key={w.code} className="hw-callout hw-callout--warn" role="status">
              {w[lang] || w.en}
            </div>
          ))}
      </section>

      <section className="hw-panel" aria-labelledby="hw-tiers-heading">
        <div className="hw-section-head">
          <h2 id="hw-tiers-heading">{t.tiersHeading}</h2>
          <span className="hw-muted">
            {t.geographyLabel}: <strong>{recommendation.profile.stateName}</strong> · {t.lastVerifiedLabel}: {recommendation.profile.lastVerified}
          </span>
        </div>

        <div className="hw-tier-grid">
          {recommendation.applicableTiers.map((tier) => (
            <div
              key={tier.key}
              className={`hw-tier-card${tier.isPrimary ? ' hw-tier-card--primary' : ''}`}
            >
              <div className="hw-tier-card__head">
                <h3>{tier[lang] || tier.en}</h3>
                {tier.isPrimary && <span className="hw-badge hw-badge--ok">{t.primaryTierBadge}</span>}
              </div>
              <p>{tier.responsibility}</p>
              <p className="hw-muted hw-small">{tier.scopeNote[lang] || tier.scopeNote.en}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="hw-panel" aria-labelledby="hw-docs-heading">
        <h2 id="hw-docs-heading">{t.docsHeading}</h2>
        <p className="hw-muted">{t.docsLead}</p>
        <ul className="hw-checklist">
          {recommendation.documentItems.map((item) => {
            const checked = checkedDocs.includes(item.id);
            return (
              <li key={item.id}>
                <label className="hw-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(item.id)}
                  />
                  <span>
                    <span className={`hw-req-pill${item.required ? ' hw-req-pill--req' : ''}`}>
                      {item.required ? t.requiredTag : t.optionalTag}
                    </span>{' '}
                    {item[lang] || item.en}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="hw-panel" aria-labelledby="hw-esc-heading">
        <h2 id="hw-esc-heading">{t.escalationHeading}</h2>
        <p className="hw-muted">{recommendation.profile.escalationNote[lang] || recommendation.profile.escalationNote.en}</p>
        <ol className="hw-ladder">
          {recommendation.escalationLadder.map((step) => (
            <li key={step.level} className="hw-ladder__item">
              <div>
                <span className="hw-tier-tag">{GOVERNANCE_TIERS[step.tier]?.[lang] || step.tier}</span>
                <strong>{step.label[lang] || step.label.en}</strong>
              </div>
              {step.safeUrl && (
                <a
                  className="hw-btn hw-btn--secondary"
                  href={step.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.openOfficialLink} ↗
                </a>
              )}
            </li>
          ))}
        </ol>

        <div className="hw-actions-row">
          <button type="button" className="hw-btn hw-btn--primary" onClick={onCopySummary}>
            {t.copySummaryBtn}
          </button>
          <button type="button" className="hw-btn hw-btn--secondary" onClick={onPrintSummary}>
            {t.printSummaryBtn}
          </button>
          {copyFeedback && (
            <span className="hw-feedback" role="status" aria-live="polite">
              {copyFeedback}
            </span>
          )}
        </div>
      </section>

      <section className="hw-panel" aria-labelledby="hw-matching-heading">
        <h2 id="hw-matching-heading">{t.matchingRecordsHeading}</h2>
        {recommendation.relevantRecords.length === 0 ? (
          <EmptyState
            title={t.emptyCatalogTitle}
            message={t.noMatchingRecords}
            compact
          />
        ) : (
          <div className="hw-card-list">
            {recommendation.relevantRecords.map((rec) => (
              <RuleCard key={rec.id} record={rec} lang={lang} t={t} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function CatalogPanel({
  metrics,
  filters,
  onFilterChange,
  onResetFilters,
  filteredRecords,
  lang,
  t,
}) {
  return (
    <div className="hw-stack">
      <section className="hw-panel" aria-labelledby="hw-catalog-heading">
        <h2 id="hw-catalog-heading">{t.catalogHeading}</h2>
        <p className="hw-muted">{t.catalogLead}</p>

        <div className="hw-metrics-grid">
          <div className="hw-metric">
            <span className="hw-metric__value">{metrics.total}</span>
            <span className="hw-metric__label">{t.metrics.total}</span>
          </div>
          <div className="hw-metric">
            <span className="hw-metric__value">{metrics.official}</span>
            <span className="hw-metric__label">{t.metrics.official}</span>
          </div>
          <div className="hw-metric">
            <span className="hw-metric__value">{metrics.current}</span>
            <span className="hw-metric__label">{t.metrics.current}</span>
          </div>
          <div className="hw-metric hw-metric--warn">
            <span className="hw-metric__value">
              {metrics.outdated + metrics.conflicting + metrics.incomplete + metrics.unavailable}
            </span>
            <span className="hw-metric__label">{t.metrics.flagged}</span>
          </div>
          <div className="hw-metric">
            <span className="hw-metric__value">{metrics.demo}</span>
            <span className="hw-metric__label">{t.metrics.demo}</span>
          </div>
        </div>

        <div className="hw-filter-grid">
          <label className="hw-field">
            <span>{t.filters.search}</span>
            <input
              type="search"
              value={filters.search}
              placeholder={t.filters.searchPlaceholder}
              onChange={(e) => onFilterChange('search', e.target.value)}
            />
          </label>

          <label className="hw-field">
            <span>{t.filters.state}</span>
            <select value={filters.stateCode} onChange={(e) => onFilterChange('stateCode', e.target.value)}>
              <option value="">{t.filters.allStates}</option>
              <option value="IN">All India (National)</option>
              {JURISDICTION_PROFILES.map((p) => (
                <option key={p.stateCode} value={p.stateCode}>
                  {p.stateName}
                </option>
              ))}
            </select>
          </label>

          <label className="hw-field">
            <span>{t.filters.tier}</span>
            <select value={filters.tier} onChange={(e) => onFilterChange('tier', e.target.value)}>
              <option value="">{t.filters.allTiers}</option>
              {Object.values(GOVERNANCE_TIERS).map((tier) => (
                <option key={tier.key} value={tier.key}>
                  {tier[lang] || tier.en}
                </option>
              ))}
            </select>
          </label>

          <label className="hw-field">
            <span>{t.filters.category}</span>
            <select value={filters.category} onChange={(e) => onFilterChange('category', e.target.value)}>
              <option value="">{t.filters.allCategories}</option>
              {Object.values(ISSUE_CATEGORIES).map((cat) => (
                <option key={cat.key} value={cat.key}>
                  {cat[lang] || cat.en}
                </option>
              ))}
            </select>
          </label>

          <label className="hw-field">
            <span>{t.filters.origin}</span>
            <select value={filters.dataOrigin} onChange={(e) => onFilterChange('dataOrigin', e.target.value)}>
              <option value="">{t.filters.allOrigins}</option>
              <option value="official_reference">{t.originLabels.official_reference}</option>
              <option value="illustrative_demo">{t.originLabels.illustrative_demo}</option>
            </select>
          </label>

          <label className="hw-field">
            <span>{t.filters.status}</span>
            <select value={filters.status} onChange={(e) => onFilterChange('status', e.target.value)}>
              <option value="">{t.filters.allStatuses}</option>
              {Object.keys(t.freshnessLabels).map((s) => (
                <option key={s} value={s}>
                  {t.freshnessLabels[s]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="hw-actions-row">
          <button type="button" className="hw-btn hw-btn--secondary" onClick={onResetFilters}>
            {t.filters.reset}
          </button>
        </div>
      </section>

      {filteredRecords.length === 0 ? (
        <EmptyState
          title={t.emptyCatalogTitle}
          message={t.emptyCatalogMessage}
          actionLabel={t.filters.reset}
          onAction={onResetFilters}
        />
      ) : (
        <div className="hw-card-list">
          {filteredRecords.map((rec) => (
            <RuleCard key={rec.id} record={rec} lang={lang} t={t} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ProcessPanel({ lang, t }) {
  return (
    <div className="hw-stack">
      <section className="hw-panel" aria-labelledby="hw-process-heading">
        <h2 id="hw-process-heading">{t.processHeading}</h2>
        <p className="hw-muted">{t.processLead}</p>
        <ol className="hw-stage-list">
          {PROCESS_STAGES.map((stage) => (
            <li key={stage.id} className="hw-stage-card">
              <span className="hw-stage-num" aria-hidden="true">{stage.step}</span>
              <div>
                <h3>{stage[lang] || stage.en}</h3>
                <p>{stage.detail[lang] || stage.detail.en}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="hw-panel" aria-labelledby="hw-status-glossary">
        <h2 id="hw-status-glossary">{t.statusGlossaryHeading}</h2>
        <div className="hw-glossary-grid">
          {STATUS_EXPLANATIONS.map((entry) => (
            <article key={entry.key} className="hw-glossary-card">
              <h3>{entry.label[lang] || entry.label.en}</h3>
              <p>{entry.meaning[lang] || entry.meaning.en}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="hw-panel" aria-labelledby="hw-national-links">
        <h2 id="hw-national-links">{t.nationalLinksHeading}</h2>
        <ul className="hw-national-list">
          {NATIONAL_OFFICIAL_LINKS.map((link) => {
            const safeUrl = safeOfficialHttpsUrl(link.url);
            if (!safeUrl) return null;
            return (
              <li key={link.id}>
                <div>
                  <strong>{link.label[lang] || link.label.en}</strong>
                  <span className="hw-muted hw-small">
                    {link.authority} · {link.geography} · {link.ruleVersion} · {t.lastVerifiedLabel}: {link.lastVerified}
                  </span>
                </div>
                <a className="hw-btn hw-btn--secondary" href={safeUrl} target="_blank" rel="noopener noreferrer">
                  {t.openOfficialLink} ↗
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function NotesAndCorrectionsPanel({
  refCode,
  onRefCodeChange,
  noteText,
  onNoteTextChange,
  noteError,
  lastRedactions,
  onSaveNote,
  savedNotes,
  onRemoveNote,
  onClearNotes,
  corrRecordId,
  onCorrRecordIdChange,
  corrType,
  onCorrTypeChange,
  corrDetail,
  onCorrDetailChange,
  corrUrl,
  onCorrUrlChange,
  corrError,
  onSaveCorrection,
  corrections,
  onRemoveCorrection,
  onClearCorrections,
  records,
  t,
}) {
  return (
    <div className="hw-stack">
      <section className="hw-panel" aria-labelledby="hw-notes-heading">
        <h2 id="hw-notes-heading">{t.notesHeading}</h2>
        <p className="hw-muted">{t.notesLead}</p>

        <form onSubmit={onSaveNote} className="hw-form-stack" noValidate>
          <label className="hw-field">
            <span>{t.refCodeLabel}</span>
            <input
              type="text"
              value={refCode}
              placeholder={t.refCodePlaceholder}
              onChange={(e) => onRefCodeChange(e.target.value)}
            />
          </label>

          <label className="hw-field">
            <span>{t.noteTextLabel}</span>
            <textarea
              rows={3}
              value={noteText}
              placeholder={t.noteTextPlaceholder}
              onChange={(e) => onNoteTextChange(e.target.value)}
            />
          </label>

          {noteError && (
            <div className="hw-callout hw-callout--warn" role="alert">
              {noteError}
            </div>
          )}

          {lastRedactions.length > 0 && (
            <div className="hw-callout hw-callout--info" role="status" aria-live="polite">
              {t.redactionNoticePrefix} {lastRedactions.join(', ')}
            </div>
          )}

          <div className="hw-actions-row">
            <button type="submit" className="hw-btn hw-btn--primary">
              {t.saveNoteBtn}
            </button>
            {savedNotes.length > 0 && (
              <button type="button" className="hw-btn hw-btn--secondary" onClick={onClearNotes}>
                {t.clearNotesBtn}
              </button>
            )}
          </div>
        </form>

        {savedNotes.length === 0 ? (
          <p className="hw-muted">{t.emptyNotesText}</p>
        ) : (
          <ul className="hw-saved-list">
            {savedNotes.map((item) => (
              <li key={item.id} className="hw-saved-item">
                <div>
                  <div className="hw-saved-meta">
                    {item.maskedReference && <strong>{item.maskedReference}</strong>}
                    {item.stateCode && <span>{item.stateCode}</span>}
                    {item.category && <span>{item.category}</span>}
                    <span className="hw-muted">{item.createdAt.slice(0, 10)}</span>
                  </div>
                  {item.note && <p>{item.note}</p>}
                </div>
                <button
                  type="button"
                  className="hw-btn hw-btn--secondary"
                  onClick={() => onRemoveNote(item.id)}
                >
                  {t.removeBtn}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="hw-panel" aria-labelledby="hw-corrections-heading">
        <h2 id="hw-corrections-heading">{t.correctionsHeading}</h2>
        <p className="hw-muted">{t.correctionsLead}</p>

        <form onSubmit={onSaveCorrection} className="hw-form-stack" noValidate>
          <div className="hw-form-grid">
            <label className="hw-field">
              <span>{t.correctionRecordLabel}</span>
              <select value={corrRecordId} onChange={(e) => onCorrRecordIdChange(e.target.value)}>
                <option value="general">General / Unlisted State</option>
                {records.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} ({r.ruleVersion})
                  </option>
                ))}
              </select>
            </label>

            <label className="hw-field">
              <span>{t.correctionTypeLabel}</span>
              <select value={corrType} onChange={(e) => onCorrTypeChange(e.target.value)}>
                {Object.entries(t.correctionTypes).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="hw-field">
            <span>{t.correctionDetailLabel}</span>
            <textarea
              rows={3}
              value={corrDetail}
              placeholder={t.correctionDetailPlaceholder}
              onChange={(e) => onCorrDetailChange(e.target.value)}
            />
          </label>

          <label className="hw-field">
            <span>{t.correctionUrlLabel}</span>
            <input
              type="url"
              value={corrUrl}
              placeholder={t.correctionUrlPlaceholder}
              onChange={(e) => onCorrUrlChange(e.target.value)}
            />
          </label>

          {corrError && (
            <div className="hw-callout hw-callout--warn" role="alert">
              {corrError}
            </div>
          )}

          <div className="hw-actions-row">
            <button type="submit" className="hw-btn hw-btn--primary">
              {t.saveCorrectionBtn}
            </button>
            {corrections.length > 0 && (
              <button type="button" className="hw-btn hw-btn--secondary" onClick={onClearCorrections}>
                {t.clearCorrectionsBtn}
              </button>
            )}
          </div>
        </form>

        {corrections.length === 0 ? (
          <p className="hw-muted">{t.emptyCorrectionsText}</p>
        ) : (
          <ul className="hw-saved-list">
            {corrections.map((d) => (
              <li key={d.id} className="hw-saved-item">
                <div>
                  <div className="hw-saved-meta">
                    <span className="hw-badge hw-badge--info">{t.draftOnlyBadge}</span>
                    <strong>{d.recordId}</strong>
                    <span>{t.correctionTypes[d.issueType] || d.issueType}</span>
                  </div>
                  <p>{d.detail}</p>
                  {d.suggestedUrl && <span className="hw-muted hw-small">{d.suggestedUrl}</span>}
                </div>
                <button
                  type="button"
                  className="hw-btn hw-btn--secondary"
                  onClick={() => onRemoveCorrection(d.id)}
                >
                  {t.removeBtn}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
