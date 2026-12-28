/**
 * @file DirectoryPanels.jsx
 * @description Accessible, modular UI panels for the Cremation and Burial Ground
 * Service Transparency Directory (#7326).
 *
 * All dynamic strings render strictly as React text nodes (no raw HTML injection).
 * Every external official portal link passes through `safeOfficialLink()`.
 */

import {
  ACCESSIBILITY_FEATURES,
  AUTHORITY_TIERS,
  COMPLAINT_CATEGORIES,
  CORRECTION_TYPES,
  GLOSSARY_TERMS,
  OWNERSHIP_TYPES,
  SERVICE_MODES,
} from './catalog.js';
import { getSourceById } from './engine.js';
import { safeOfficialLink } from './privacy.js';

const STATUS_LABELS = {
  verified: '[VERIFIED]',
  outdated: '[OUTDATED]',
  conflict: '[CONFLICT]',
  incomplete: '[INCOMPLETE]',
  unavailable: '[UNAVAILABLE]',
};

export function StatusBadge({ status = 'unavailable' }) {
  const safeStatus = STATUS_LABELS[status] ? status : 'unavailable';
  return (
    <span className={`cbtd-badge cbtd-badge--${safeStatus}`}>
      {STATUS_LABELS[safeStatus]}
    </span>
  );
}

export function ProvenanceBox({ lastVerifiedAt, sourceUrl, sourceTitle, status, label = 'Source' }) {
  const safeUrl = safeOfficialLink(sourceUrl);
  return (
    <div className="cbtd-provenance">
      <div className="cbtd-provenance__meta">
        <span>
          <strong>{label}:</strong> {sourceTitle || 'Official portal reference'}
        </span>
        {lastVerifiedAt && (
          <span className="cbtd-provenance__date">
            Last verified: <strong>{lastVerifiedAt}</strong>
          </span>
        )}
        <StatusBadge status={status} />
      </div>
      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cbtd-link"
        >
          {safeUrl} (opens official site)
        </a>
      )}
    </div>
  );
}

export function FacilityCard({ facility, t, lang, onRouteComplaint, onFlagCorrection }) {
  const ownershipMeta = OWNERSHIP_TYPES.find((item) => item.id === facility.ownershipType);
  const feeSource = getSourceById(facility.feeSourceId);
  const safeFeeUrl = feeSource ? safeOfficialLink(feeSource.sourceUrl) : '';
  const name = lang === 'hi' && facility.nameHi ? facility.nameHi : facility.name;
  const availNote =
    lang === 'hi' && facility.availabilityNoteHi
      ? facility.availabilityNoteHi
      : facility.availabilityNote;

  return (
    <article className="cbtd-card" aria-labelledby={`fac-title-${facility.id}`}>
      <div className="cbtd-card__header">
        <div>
          <div className="cbtd-card__badges">
            <StatusBadge status={facility.effectiveState} />
            <span className="cbtd-tag">
              {facility.dataKind === 'illustrative_demo'
                ? t.directory.sampleBadge
                : t.directory.officialBadge}
            </span>
            <span className="cbtd-tag cbtd-tag--nolive">No live status</span>
          </div>
          <h3 id={`fac-title-${facility.id}`} className="cbtd-card__title">
            {name}
          </h3>
          <p className="cbtd-card__subtitle">{facility.cityOrDistrict}</p>
        </div>
      </div>

      <dl className="cbtd-dl">
        <div>
          <dt>{t.directory.ownerLabel}</dt>
          <dd>
            <strong>{ownershipMeta ? (lang === 'hi' ? ownershipMeta.labelHi : ownershipMeta.label) : facility.ownershipType}</strong>
            {' — '}
            {facility.ownerAuthority}
            <div className="cbtd-muted">{facility.operatorNote}</div>
          </dd>
        </div>

        <div>
          <dt>{t.directory.servicesLabel}</dt>
          <dd className="cbtd-chip-row">
            {facility.serviceModes.map((modeId) => {
              const mode = SERVICE_MODES.find((m) => m.id === modeId);
              return (
                <span key={modeId} className="cbtd-chip">
                  {mode ? (lang === 'hi' ? mode.labelHi : mode.label) : modeId}
                </span>
              );
            })}
          </dd>
        </div>

        <div>
          <dt>{t.directory.feesLabel}</dt>
          <dd>
            <StatusBadge status={facility.publishedFeeStatus} />{' '}
            <span>{facility.publishedFeeLabel}</span>
            {safeFeeUrl && (
              <div>
                <a
                  href={safeFeeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cbtd-link"
                >
                  {t.directory.sourceLinkLabel}: {feeSource.title}
                </a>
              </div>
            )}
          </dd>
        </div>

        <div>
          <dt>{t.directory.availabilityLabel}</dt>
          <dd>{availNote}</dd>
        </div>

        <div>
          <dt>{t.directory.accessibilityLabel}</dt>
          <dd>
            <ul className="cbtd-a11y-list">
              {ACCESSIBILITY_FEATURES.map((feat) => {
                const value = facility.accessibility?.[feat.id] || 'unknown';
                const labelText =
                  t.directory.accessibilityValues[value] ||
                  t.directory.accessibilityValues.unknown;
                return (
                  <li key={feat.id} className={`cbtd-a11y-item cbtd-a11y-item--${value}`}>
                    <span>{lang === 'hi' ? feat.labelHi : feat.label}:</span>{' '}
                    <strong>{labelText}</strong>
                  </li>
                );
              })}
            </ul>
          </dd>
        </div>

        <div>
          <dt>{t.directory.lastVerifiedLabel}</dt>
          <dd>
            <strong>{facility.lastVerifiedAt}</strong>
          </dd>
        </div>
      </dl>

      <div className="cbtd-card__actions">
        <button
          type="button"
          className="cbtd-btn cbtd-btn--primary"
          onClick={() => onRouteComplaint(facility)}
        >
          {t.directory.routeButton}
        </button>
        <button
          type="button"
          className="cbtd-btn cbtd-btn--secondary"
          onClick={() => onFlagCorrection(facility)}
        >
          {t.directory.correctButton}
        </button>
      </div>
    </article>
  );
}

export function EscalationPanel({
  routeResult,
  jurisdictions,
  routingState,
  onChangeRouting,
  t,
  lang,
}) {
  return (
    <section aria-labelledby="cbtd-routing-heading" className="cbtd-panel">
      <h2 id="cbtd-routing-heading" className="cbtd-section-title">
        {t.routing.heading}
      </h2>

      <div className="cbtd-form-grid">
        <div className="cbtd-field">
          <label htmlFor="route-jurisdiction">{t.routing.jurisdictionLabel}</label>
          <select
            id="route-jurisdiction"
            value={routingState.jurisdictionId}
            onChange={(e) => onChangeRouting({ jurisdictionId: e.target.value })}
          >
            {jurisdictions.map((item) => (
              <option key={item.id} value={item.id}>
                {lang === 'hi' ? item.labelHi : item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cbtd-field">
          <label htmlFor="route-ownership">{t.routing.ownershipLabel}</label>
          <select
            id="route-ownership"
            value={routingState.ownershipType}
            onChange={(e) => onChangeRouting({ ownershipType: e.target.value })}
          >
            {OWNERSHIP_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {lang === 'hi' ? item.labelHi : item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cbtd-field">
          <label htmlFor="route-issue">{t.routing.issueLabel}</label>
          <select
            id="route-issue"
            value={routingState.issueType}
            onChange={(e) => onChangeRouting({ issueType: e.target.value })}
          >
            {COMPLAINT_CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>
                {lang === 'hi' ? item.labelHi : item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="cbtd-checkbox-row">
        <label className="cbtd-check">
          <input
            type="checkbox"
            checked={routingState.insideCantonment}
            onChange={(e) => onChangeRouting({ insideCantonment: e.target.checked })}
          />
          <span>{t.routing.cantonmentNote}</span>
        </label>
        <label className="cbtd-check">
          <input
            type="checkbox"
            checked={routingState.bplWaiver}
            onChange={(e) => onChangeRouting({ bplWaiver: e.target.checked })}
          />
          <span>{t.routing.bplLabel}</span>
        </label>
        <label className="cbtd-check">
          <input
            type="checkbox"
            checked={routingState.unnaturalDeath}
            onChange={(e) => onChangeRouting({ unnaturalDeath: e.target.checked })}
          />
          <span>{t.routing.unnaturalDeathLabel}</span>
        </label>
      </div>

      {routeResult.warnings.length > 0 && (
        <div className="cbtd-callout cbtd-callout--warn" role="note">
          <strong>{t.routing.mismatchTitle}</strong>
          <ul>
            {routeResult.warnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="cbtd-callout">
        <p>
          <strong>Jurisdiction status:</strong>{' '}
          <StatusBadge status={routeResult.effectiveJurisdictionState} />{' '}
          {lang === 'hi' ? routeResult.profile.feePolicyNoteHi : routeResult.profile.feePolicyNote}
        </p>
        <p className="cbtd-muted">
          {lang === 'hi' ? routeResult.profile.slaNoteHi : routeResult.profile.slaNote}
        </p>
      </div>

      <h3 className="cbtd-subsection-title">{t.routing.stepsHeading}</h3>
      <ol className="cbtd-steps">
        {routeResult.steps.map((step) => (
          <li key={step.tier} className="cbtd-step">
            <div className="cbtd-step__title">{step.title}</div>
            <p>{step.action}</p>
            <p className="cbtd-muted">{step.milestone}</p>
            {step.source && (
              <ProvenanceBox
                label="Official source"
                sourceTitle={lang === 'hi' && step.source.titleHi ? step.source.titleHi : step.source.title}
                sourceUrl={step.safeUrl}
                lastVerifiedAt={step.source.lastVerifiedAt}
                status={step.source.freshnessState}
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function EvidenceChecklistPanel({ items, checkedIds, onToggleItem, onPrint, t, lang }) {
  const checkedCount = items.filter((item) => checkedIds.includes(item.id)).length;
  return (
    <section aria-labelledby="cbtd-checklist-heading" className="cbtd-panel">
      <div className="cbtd-section-header">
        <div>
          <h2 id="cbtd-checklist-heading" className="cbtd-section-title">
            {t.checklist.heading}
          </h2>
          <p className="cbtd-muted">{t.checklist.intro}</p>
        </div>
        <button type="button" className="cbtd-btn cbtd-btn--secondary" onClick={onPrint}>
          {t.checklist.printButton}
        </button>
      </div>

      <p className="cbtd-progress" role="status" aria-live="polite">
        <strong>
          {checkedCount} / {items.length}
        </strong>{' '}
        {t.checklist.progressLabel}
      </p>

      <ul className="cbtd-checklist">
        {items.map((item) => {
          const checked = checkedIds.includes(item.id);
          return (
            <li key={item.id} className="cbtd-checklist__item">
              <label className="cbtd-check cbtd-check--block">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleItem(item.id)}
                />
                <span>
                  <span className="cbtd-checklist__label">
                    {lang === 'hi' ? item.labelHi : item.label}
                  </span>{' '}
                  <span className={item.required ? 'cbtd-tag cbtd-tag--req' : 'cbtd-tag'}>
                    {item.required ? t.checklist.requiredTag : t.checklist.optionalTag}
                  </span>
                  <span className="cbtd-checklist__note">{item.note}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SourcesPanel({ audit, tierFilter, onChangeTier, t, lang }) {
  const filtered =
    tierFilter === 'all'
      ? audit.sources
      : audit.sources.filter((item) => item.tier === tierFilter);

  return (
    <section aria-labelledby="cbtd-sources-heading" className="cbtd-panel">
      <h2 id="cbtd-sources-heading" className="cbtd-section-title">
        {t.sources.heading}
      </h2>
      <p className="cbtd-muted">{t.sources.intro}</p>

      <div className="cbtd-metrics" role="region" aria-label="Source health summary">
        <div className="cbtd-metric">
          <span className="cbtd-metric__val">{audit.counts.total}</span>
          <span className="cbtd-metric__label">Total</span>
        </div>
        <div className="cbtd-metric">
          <span className="cbtd-metric__val">{audit.counts.verified}</span>
          <span className="cbtd-metric__label">[VERIFIED]</span>
        </div>
        <div className="cbtd-metric">
          <span className="cbtd-metric__val">{audit.counts.outdated}</span>
          <span className="cbtd-metric__label">[OUTDATED]</span>
        </div>
        <div className="cbtd-metric">
          <span className="cbtd-metric__val">{audit.counts.conflict}</span>
          <span className="cbtd-metric__label">[CONFLICT]</span>
        </div>
        <div className="cbtd-metric">
          <span className="cbtd-metric__val">{audit.counts.incomplete}</span>
          <span className="cbtd-metric__label">[INCOMPLETE]</span>
        </div>
      </div>

      <div className="cbtd-field cbtd-field--narrow">
        <label htmlFor="source-tier-filter">{t.sources.filterTier}</label>
        <select
          id="source-tier-filter"
          value={tierFilter}
          onChange={(e) => onChangeTier(e.target.value)}
        >
          <option value="all">{t.sources.allTiers}</option>
          {AUTHORITY_TIERS.map((tier) => (
            <option key={tier.id} value={tier.id}>
              {lang === 'hi' ? tier.labelHi : tier.label}
            </option>
          ))}
        </select>
      </div>

      <ul className="cbtd-source-list">
        {filtered.map((source) => (
          <li key={source.id} className="cbtd-source-item">
            <div className="cbtd-card__badges">
              <StatusBadge status={source.effectiveState} />
              <span className="cbtd-tag">{source.jurisdiction}</span>
              <span className="cbtd-tag">{source.ruleVersion}</span>
            </div>
            <h3>{lang === 'hi' && source.titleHi ? source.titleHi : source.title}</h3>
            <p className="cbtd-muted">{source.note}</p>
            <p className="cbtd-muted">
              <strong>Agency:</strong> {source.agency} · <strong>Last verified:</strong>{' '}
              {source.lastVerifiedAt}
              {source.ageDays !== null ? ` (${source.ageDays} days ago)` : ''}
            </p>
            {source.safeUrl && (
              <a
                href={source.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cbtd-link"
              >
                {source.safeUrl}
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CorrectionReportPanel({
  form,
  errors,
  generatedDraft,
  redactedFields,
  copied,
  onChange,
  onSubmit,
  onCopy,
  t,
  lang,
}) {
  return (
    <section aria-labelledby="cbtd-correction-heading" className="cbtd-panel">
      <h2 id="cbtd-correction-heading" className="cbtd-section-title">
        {t.correction.heading}
      </h2>
      <p className="cbtd-muted">{t.correction.intro}</p>

      <form onSubmit={onSubmit} noValidate className="cbtd-form">
        {Object.keys(errors).length > 0 && (
          <div className="cbtd-callout cbtd-callout--error" role="alert">
            {t.correction.validationError}
          </div>
        )}

        <div className="cbtd-form-grid">
          <div className="cbtd-field">
            <label htmlFor="corr-facility">{t.correction.facilityLabel}</label>
            <input
              id="corr-facility"
              type="text"
              value={form.facilityLabel}
              aria-invalid={Boolean(errors.facilityLabel)}
              aria-describedby={errors.facilityLabel ? 'corr-facility-err' : undefined}
              onChange={(e) => onChange({ facilityLabel: e.target.value })}
            />
            {errors.facilityLabel && (
              <span id="corr-facility-err" className="cbtd-error" role="alert">
                {errors.facilityLabel}
              </span>
            )}
          </div>

          <div className="cbtd-field">
            <label htmlFor="corr-type">{t.correction.typeLabel}</label>
            <select
              id="corr-type"
              value={form.correctionType}
              aria-invalid={Boolean(errors.correctionType)}
              onChange={(e) => onChange({ correctionType: e.target.value })}
            >
              {CORRECTION_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {lang === 'hi' ? item.labelHi : item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="cbtd-field">
          <label htmlFor="corr-url">{t.correction.sourceLabel}</label>
          <input
            id="corr-url"
            type="url"
            placeholder="https://example.gov.in/notice"
            value={form.proofUrl}
            aria-invalid={Boolean(errors.proofUrl)}
            aria-describedby={errors.proofUrl ? 'corr-url-err' : undefined}
            onChange={(e) => onChange({ proofUrl: e.target.value })}
          />
          {errors.proofUrl && (
            <span id="corr-url-err" className="cbtd-error" role="alert">
              {errors.proofUrl}
            </span>
          )}
        </div>

        <div className="cbtd-field">
          <label htmlFor="corr-details">{t.correction.detailsLabel}</label>
          <textarea
            id="corr-details"
            rows={4}
            placeholder={t.correction.detailsPlaceholder}
            value={form.details}
            aria-invalid={Boolean(errors.details)}
            aria-describedby={errors.details ? 'corr-details-err' : undefined}
            onChange={(e) => onChange({ details: e.target.value })}
          />
          {errors.details && (
            <span id="corr-details-err" className="cbtd-error" role="alert">
              {errors.details}
            </span>
          )}
        </div>

        <button type="submit" className="cbtd-btn cbtd-btn--primary">
          {t.correction.generateButton}
        </button>
      </form>

      {generatedDraft && (
        <div className="cbtd-callout cbtd-callout--success" role="status" aria-live="polite">
          <h3>{t.correction.successTitle}</h3>
          <p>{t.correction.successNote}</p>
          {redactedFields.length > 0 && (
            <p className="cbtd-muted">
              <strong>{t.correction.redactionNotice}</strong> {redactedFields.join(', ')}
            </p>
          )}
          <pre className="cbtd-pre">{generatedDraft.plainText}</pre>
          <div className="cbtd-card__actions">
            <button type="button" className="cbtd-btn cbtd-btn--secondary" onClick={onCopy}>
              {copied ? t.correction.copiedMessage : t.correction.copyButton}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function FollowUpHistoryPanel({
  consentGiven,
  storageMode,
  entries,
  form,
  errors,
  statusMessage,
  onToggleConsent,
  onClear,
  onChangeForm,
  onSubmit,
  onExportTxt,
  onExportJson,
  t,
  lang,
}) {
  return (
    <section aria-labelledby="cbtd-followup-heading" className="cbtd-panel">
      <h2 id="cbtd-followup-heading" className="cbtd-section-title">
        {t.followup.heading}
      </h2>

      <div className="cbtd-callout">
        <label className="cbtd-check">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <strong>{t.followup.consentLabel}</strong>
        </label>
        <p className="cbtd-muted">
          {t.followup.consentWarning} (Mode: {storageMode})
        </p>
        <div className="cbtd-card__actions">
          <button
            type="button"
            className="cbtd-btn cbtd-btn--secondary"
            onClick={onClear}
          >
            {t.followup.clearButton}
          </button>
          <button
            type="button"
            className="cbtd-btn cbtd-btn--secondary"
            onClick={onExportTxt}
            disabled={entries.length === 0}
          >
            {t.followup.exportTxtButton}
          </button>
          <button
            type="button"
            className="cbtd-btn cbtd-btn--secondary"
            onClick={onExportJson}
            disabled={entries.length === 0}
          >
            {t.followup.exportJsonButton}
          </button>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="cbtd-form">
        {statusMessage && (
          <div
            className={
              statusMessage.type === 'error'
                ? 'cbtd-callout cbtd-callout--error'
                : 'cbtd-callout cbtd-callout--success'
            }
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            {statusMessage.text}
          </div>
        )}

        <div className="cbtd-form-grid">
          <div className="cbtd-field">
            <label htmlFor="fu-date">{t.followup.dateLabel}</label>
            <input
              id="fu-date"
              type="date"
              value={form.date}
              aria-invalid={Boolean(errors.date)}
              onChange={(e) => onChangeForm({ date: e.target.value })}
            />
            {errors.date && <span className="cbtd-error">{errors.date}</span>}
          </div>

          <div className="cbtd-field">
            <label htmlFor="fu-facility">{t.followup.facilityLabel}</label>
            <input
              id="fu-facility"
              type="text"
              value={form.facilityLabel}
              aria-invalid={Boolean(errors.facilityLabel)}
              onChange={(e) => onChangeForm({ facilityLabel: e.target.value })}
            />
            {errors.facilityLabel && <span className="cbtd-error">{errors.facilityLabel}</span>}
          </div>

          <div className="cbtd-field">
            <label htmlFor="fu-category">{t.followup.categoryLabel}</label>
            <select
              id="fu-category"
              value={form.category}
              onChange={(e) => onChangeForm({ category: e.target.value })}
            >
              {COMPLAINT_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {lang === 'hi' ? item.labelHi : item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="cbtd-field">
          <label htmlFor="fu-note">{t.followup.noteLabel}</label>
          <textarea
            id="fu-note"
            rows={3}
            placeholder={t.followup.notePlaceholder}
            value={form.note}
            aria-invalid={Boolean(errors.note)}
            onChange={(e) => onChangeForm({ note: e.target.value })}
          />
          {errors.note && <span className="cbtd-error">{errors.note}</span>}
        </div>

        <button type="submit" className="cbtd-btn cbtd-btn--primary">
          {t.followup.saveButton}
        </button>
      </form>

      {entries.length === 0 ? (
        <p className="cbtd-muted">{t.followup.emptyLog}</p>
      ) : (
        <ul className="cbtd-source-list">
          {entries.map((item) => (
            <li key={item.id} className="cbtd-source-item">
              <div className="cbtd-card__badges">
                <span className="cbtd-tag">{item.date}</span>
                <span className="cbtd-tag">{item.category}</span>
                <span className="cbtd-tag cbtd-tag--nolive">Local note only</span>
              </div>
              <h3>{item.facilityLabel}</h3>
              <p>{item.note}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function GlossaryPanel({ t, lang }) {
  return (
    <section aria-labelledby="cbtd-glossary-heading" className="cbtd-panel">
      <h2 id="cbtd-glossary-heading" className="cbtd-section-title">
        {t.glossary.heading}
      </h2>
      <dl className="cbtd-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="cbtd-glossary__item">
            <dt>{lang === 'hi' ? item.termHi : item.term}</dt>
            <dd>{lang === 'hi' ? item.definitionHi : item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
