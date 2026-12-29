import {
  EMERGENCY_SIGNPOST,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  LOCAL_BODY_TYPES,
  RULE_PROVENANCE_RECORDS,
  WORKER_SETTINGS,
} from './catalog.js';
import { validateEmergencyTelHref, validateOfficialHttpsUrl } from './privacy.js';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';

function tText(bilingual, lang) {
  if (!bilingual) return '';
  if (typeof bilingual === 'string') return bilingual;
  return bilingual[lang] || bilingual.en || '';
}

function StatusBadge({ status }) {
  const safe = String(status || 'incomplete');
  return <span className={`hwg-badge hwg-badge--${safe}`}>{safe}</span>;
}

export function RouteAuthoritiesPanel({
  lang,
  copy,
  formState,
  onFormChange,
  plan,
}) {
  return (
    <div id="hwg-tabpanel-route" role="tabpanel" aria-labelledby="hwg-tab-route">
      <section className="hwg-panel" aria-labelledby="hwg-route-form-heading">
        <h2 id="hwg-route-form-heading">{copy.form.heading}</h2>
        <div className="hwg-grid">
          <div className="hwg-field">
            <label htmlFor="hwg-category">{copy.form.category}</label>
            <select
              id="hwg-category"
              value={formState.category}
              onChange={(e) => onFormChange({ category: e.target.value })}
            >
              {Object.values(ISSUE_CATEGORIES).map((item) => (
                <option key={item.key} value={item.key}>
                  {tText(item, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="hwg-field">
            <label htmlFor="hwg-setting">{copy.form.workerSetting}</label>
            <select
              id="hwg-setting"
              value={formState.workerSetting}
              onChange={(e) => onFormChange({ workerSetting: e.target.value })}
            >
              {Object.values(WORKER_SETTINGS).map((item) => (
                <option key={item.key} value={item.key}>
                  {tText(item, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="hwg-field">
            <label htmlFor="hwg-state">{copy.form.state}</label>
            <select
              id="hwg-state"
              value={formState.stateCode}
              onChange={(e) => onFormChange({ stateCode: e.target.value })}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.stateCode} value={j.stateCode}>
                  {j.stateName} ({j.stateCode})
                </option>
              ))}
              <option value="OTHER">{copy.form.otherState}</option>
            </select>
          </div>

          <div className="hwg-field">
            <label htmlFor="hwg-local-body">{copy.form.localBody}</label>
            <select
              id="hwg-local-body"
              value={formState.localBodyType}
              onChange={(e) => onFormChange({ localBodyType: e.target.value })}
            >
              {Object.values(LOCAL_BODY_TYPES).map((lb) => (
                <option key={lb.key} value={lb.key}>
                  {tText(lb, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="hwg-checkline">
          <input
            type="checkbox"
            checked={formState.retaliationConcern}
            onChange={(e) => onFormChange({ retaliationConcern: e.target.checked })}
          />
          <span>{copy.form.retaliationToggle}</span>
        </label>

        <label className="hwg-checkline">
          <input
            type="checkbox"
            checked={formState.isEmergencyNow}
            onChange={(e) => onFormChange({ isEmergencyNow: e.target.checked })}
          />
          <span>{copy.form.emergencyToggle}</span>
        </label>
      </section>

      {plan.warnings.map((w) => (
        <div
          key={w.code}
          className={`hwg-banner hwg-banner--${w.severity}`}
          role={w.severity === 'critical' ? 'alert' : 'status'}
        >
          {tText(w, lang)}
        </div>
      ))}

      <section className="hwg-panel" aria-labelledby="hwg-route-result-heading">
        <h2 id="hwg-route-result-heading">
          {copy.routing.jurisdictionLabel}: {plan.jurisdiction.stateName}
        </h2>
        <p className="hwg-meta">
          <strong>{copy.routing.primaryPathLabel}:</strong>{' '}
          {copy.routing.pathLabels[plan.primaryPath]} · {copy.lastVerifiedLabel}: {plan.lastVerified}
        </p>
        <p>{tText(plan.category.plainSummary, lang)}</p>
        <p className="hwg-meta">{tText(plan.workerSetting.note, lang)}</p>

        <div className="hwg-grid" style={{ marginTop: '1rem' }}>
          <div className="hwg-card">
            <h3>{copy.routing.labourHeading}</h3>
            <p>{plan.jurisdiction.labourAuthority}</p>
          </div>
          <div className="hwg-card">
            <h3>{copy.routing.municipalHeading}</h3>
            <p>{plan.jurisdiction.municipalAuthority}</p>
          </div>
          <div className="hwg-card">
            <h3>{copy.routing.districtHeading}</h3>
            <p>{plan.jurisdiction.districtAuthority}</p>
          </div>
        </div>

        <div className="hwg-grid" style={{ marginTop: '1rem' }}>
          <div className="hwg-card">
            <h3>{copy.routing.feeHeading}</h3>
            <p>{tText(plan.feeStatus.note, lang)}</p>
          </div>
          <div className="hwg-card">
            <h3>{copy.routing.deadlineHeading}</h3>
            <p>{tText(plan.deadlineStatus.note, lang)}</p>
          </div>
        </div>

        <div className="hwg-card" style={{ marginTop: '1rem' }}>
          <h3>{copy.routing.escalationHeading}</h3>
          <p>{tText(plan.jurisdiction.escalationNote, lang)}</p>
        </div>

        <h3 style={{ marginTop: '1.25rem' }}>{copy.routing.linksHeading}</h3>
        <ul className="hwg-link-list">
          {plan.recommendedLinks.map((link) => {
            const href = validateOfficialHttpsUrl(link.url);
            if (!href) return null;
            return (
              <li key={href} className="hwg-link-item">
                <div>
                  <strong>{link.label}</strong>
                  <p className="hwg-meta">
                    {link.authority} · {link.tier} · {copy.lastVerifiedLabel}: {link.lastVerified}
                  </p>
                </div>
                <a className="hwg-btn" href={href} target="_blank" rel="noopener noreferrer">
                  {copy.routing.openExternal}
                </a>
              </li>
            );
          })}
        </ul>

        {plan.matchingRecords.some((r) => r.origin === 'illustrative_demo') && (
          <>
            <h3 style={{ marginTop: '1.25rem' }}>{copy.routing.demoAlertsHeading}</h3>
            <div className="hwg-grid">
              {plan.matchingRecords
                .filter((r) => r.origin === 'illustrative_demo')
                .map((rec) => (
                  <div key={rec.id} className="hwg-card">
                    <div className="hwg-badges">
                      <span className="hwg-badge hwg-badge--demo">illustrative_demo</span>
                      <StatusBadge status={rec.freshness.effectiveStatus} />
                    </div>
                    <h4>{tText(rec.title, lang)}</h4>
                    <p className="hwg-meta">{tText(rec.note, lang)}</p>
                    {rec.conflictNote && <p className="hwg-meta"><strong>{tText(rec.conflictNote, lang)}</strong></p>}
                  </div>
                ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export function SafetyEmergencyPanel({
  lang,
  copy,
  searchQuery,
  onSearchChange,
  tierFilter,
  onTierChange,
  resources,
}) {
  return (
    <div id="hwg-tabpanel-safety" role="tabpanel" aria-labelledby="hwg-tab-safety">
      <section className="hwg-panel" aria-labelledby="hwg-safety-signs-heading">
        <div className="hwg-grid">
          <div className="hwg-card">
            <h2 id="hwg-safety-signs-heading">{copy.safety.warningsHeading}</h2>
            <ul>
              {(EMERGENCY_SIGNPOST.warningSigns[lang] || EMERGENCY_SIGNPOST.warningSigns.en).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="hwg-card">
            <h2>{copy.safety.stepsHeading}</h2>
            <ol>
              {(EMERGENCY_SIGNPOST.immediateSteps[lang] || EMERGENCY_SIGNPOST.immediateSteps.en).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div className="hwg-actions-row">
              {EMERGENCY_SIGNPOST.numbers.map((num) => {
                const telHref = validateEmergencyTelHref(num.code);
                return telHref ? (
                  <a key={num.code} className="hwg-btn hwg-btn--danger" href={telHref}>
                    Call {num.code}
                  </a>
                ) : null;
              })}
            </div>
            <p className="hwg-meta">
              {copy.lastVerifiedLabel}: {EMERGENCY_SIGNPOST.lastVerified}
            </p>
          </div>
        </div>
      </section>

      <section className="hwg-panel" aria-labelledby="hwg-resources-heading">
        <h2 id="hwg-resources-heading">{copy.safety.resourcesHeading}</h2>
        <div className="hwg-grid">
          <div className="hwg-field">
            <label htmlFor="hwg-res-search">{copy.safety.searchLabel}</label>
            <input
              id="hwg-res-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={copy.safety.searchPlaceholder}
            />
          </div>
          <div className="hwg-field">
            <label htmlFor="hwg-res-tier">{copy.safety.tierFilterLabel}</label>
            <select
              id="hwg-res-tier"
              value={tierFilter}
              onChange={(e) => onTierChange(e.target.value)}
            >
              <option value="all">{copy.safety.allTiers}</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
            </select>
          </div>
        </div>

        {resources.length === 0 ? (
          <EmptyState
            title={copy.safety.emptyTitle}
            message={copy.safety.emptyMessage}
            actionLabel={copy.safety.resetFilters}
            onAction={() => {
              onSearchChange('');
              onTierChange('all');
            }}
          />
        ) : (
          <ul className="hwg-link-list">
            {resources.map((res) => {
              const href = validateOfficialHttpsUrl(res.url);
              if (!href) return null;
              return (
                <li key={res.id} className="hwg-link-item">
                  <div>
                    <strong>{tText(res.title, lang)}</strong>
                    <p className="hwg-meta">
                      {res.authority} · {res.geography} · {copy.lastVerifiedLabel}: {res.lastVerified}
                    </p>
                    <p style={{ margin: '0.25rem 0 0' }}>{tText(res.summary, lang)}</p>
                  </div>
                  <a className="hwg-btn" href={href} target="_blank" rel="noopener noreferrer">
                    {copy.routing.openExternal}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ChecklistFollowUpPanel({
  lang,
  copy,
  plan,
  checkedIds,
  onToggleCheck,
  draftForm,
  onDraftFormChange,
  draftError,
  draftStatus,
  drafts,
  onSaveDraft,
  onDeleteDraft,
  onCopySummary,
  onPrint,
  onClearAll,
}) {
  return (
    <div id="hwg-tabpanel-checklist" role="tabpanel" aria-labelledby="hwg-tab-checklist">
      <section className="hwg-panel" aria-labelledby="hwg-checklist-heading">
        <h2 id="hwg-checklist-heading">{copy.checklist.heading}</h2>
        <div className="hwg-banner hwg-banner--warning">{copy.checklist.privacyNote}</div>
        <div>
          {plan.checklist.map((item) => (
            <label key={item.id} className="hwg-checkline">
              <input
                type="checkbox"
                checked={checkedIds.includes(item.id)}
                onChange={() => onToggleCheck(item.id)}
              />
              <span>
                <span className={`hwg-badge ${item.required ? 'hwg-badge--current' : ''}`}>
                  {item.required ? copy.checklist.requiredTag : copy.checklist.optionalTag}
                </span>{' '}
                {tText(item.label, lang)}
              </span>
            </label>
          ))}
        </div>

        <h3 style={{ marginTop: '1.25rem' }}>{copy.checklist.followUpHeading}</h3>
        <ol className="hwg-steps">
          {plan.followUpStages.map((stage) => (
            <li key={stage.key}>
              <strong>{tText(stage.title, lang)}:</strong> {tText(stage.detail, lang)}
            </li>
          ))}
        </ol>
      </section>

      <section className="hwg-panel" aria-labelledby="hwg-draft-heading">
        <h2 id="hwg-draft-heading">{copy.checklist.draftHeading}</h2>
        <p className="hwg-meta">{copy.checklist.draftSub}</p>

        <form onSubmit={onSaveDraft} noValidate>
          <div className="hwg-grid">
            <div className="hwg-field">
              <label htmlFor="hwg-ward">{copy.checklist.wardLabel}</label>
              <input
                id="hwg-ward"
                type="text"
                value={draftForm.wardOrLandmark}
                onChange={(e) => onDraftFormChange({ wardOrLandmark: e.target.value })}
              />
            </div>
            <div className="hwg-field">
              <label htmlFor="hwg-ticket">{copy.checklist.ticketLabel}</label>
              <input
                id="hwg-ticket"
                type="text"
                value={draftForm.ticketRef}
                onChange={(e) => onDraftFormChange({ ticketRef: e.target.value })}
              />
            </div>
          </div>

          <div className="hwg-field">
            <label htmlFor="hwg-notes">{copy.checklist.notesLabel}</label>
            <textarea
              id="hwg-notes"
              rows={3}
              value={draftForm.summaryText}
              onChange={(e) => onDraftFormChange({ summaryText: e.target.value })}
              placeholder={copy.checklist.notesPlaceholder}
              aria-invalid={Boolean(draftError)}
            />
          </div>

          {draftError && (
            <p className="hwg-error-text" role="alert">
              {draftError}
            </p>
          )}
          {draftStatus && (
            <div className="hwg-banner hwg-banner--success" role="status">
              {draftStatus}
            </div>
          )}

          <div className="hwg-actions-row hwg-no-print">
            <button type="submit" className="hwg-btn hwg-btn--primary">
              {copy.checklist.saveDraftBtn}
            </button>
            <button type="button" className="hwg-btn" onClick={onCopySummary}>
              {copy.checklist.copyDraftBtn}
            </button>
            <button type="button" className="hwg-btn" onClick={onPrint}>
              {copy.checklist.printBtn}
            </button>
            <button type="button" className="hwg-btn" onClick={onClearAll}>
              {copy.checklist.clearAllBtn}
            </button>
          </div>
        </form>

        <h3 style={{ marginTop: '1.25rem' }}>{copy.checklist.savedDraftsHeading}</h3>
        {drafts.length === 0 ? (
          <p className="hwg-meta">{copy.checklist.noDrafts}</p>
        ) : (
          <ul className="hwg-link-list">
            {drafts.map((d) => (
              <li key={d.id} className="hwg-link-item">
                <div>
                  <strong>
                    {d.stateCode} · {d.createdAt}
                  </strong>
                  {d.wardOrLandmark && <p className="hwg-meta">{d.wardOrLandmark}</p>}
                  {d.ticketMasked && <p className="hwg-meta">Ref: {d.ticketMasked}</p>}
                  <p style={{ margin: '0.25rem 0 0' }}>{d.summaryText}</p>
                </div>
                <button
                  type="button"
                  className="hwg-btn hwg-no-print"
                  onClick={() => onDeleteDraft(d.id)}
                >
                  {copy.checklist.deleteBtn}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function SourcesDataGapsPanel({
  lang,
  copy,
  filters,
  onFiltersChange,
  records,
  previewState,
  onPreviewStateChange,
  retryCount,
  onRetryPreview,
  corrForm,
  onCorrFormChange,
  corrError,
  corrStatus,
  corrections,
  onSaveCorrection,
}) {
  return (
    <div id="hwg-tabpanel-sources" role="tabpanel" aria-labelledby="hwg-tab-sources">
      <section className="hwg-panel" aria-labelledby="hwg-sources-heading">
        <h2 id="hwg-sources-heading">{copy.sources.heading}</h2>
        <p className="hwg-meta">{copy.sources.sub}</p>

        <div className="hwg-actions-row hwg-no-print" style={{ marginBottom: '1rem' }}>
          <span className="hwg-meta" style={{ alignSelf: 'center' }}>
            {copy.sources.demoStatesHeading}:
          </span>
          {['ready', 'loading', 'empty', 'error'].map((st) => (
            <button
              key={st}
              type="button"
              className={`hwg-btn ${previewState === st ? 'hwg-btn--active' : ''}`}
              onClick={() => onPreviewStateChange(st)}
            >
              {st === 'ready'
                ? copy.sources.previewReady
                : st === 'loading'
                  ? copy.sources.previewLoading
                  : st === 'empty'
                    ? copy.sources.previewEmpty
                    : copy.sources.previewError}
            </button>
          ))}
        </div>

        {previewState === 'loading' && (
          <LoadingState
            title="Loading catalog records"
            message="Demonstrating accessible loading announcement for slow connections."
          />
        )}
        {previewState === 'empty' && (
          <EmptyState
            title={copy.sources.emptyRecordsTitle}
            message={copy.sources.emptyRecordsMessage}
            actionLabel={copy.sources.previewReady}
            onAction={() => onPreviewStateChange('ready')}
          />
        )}
        {previewState === 'error' && (
          <ErrorState
            title="Unable to verify live source feed"
            message="Offline preview: live government portal feeds are not integrated. Retry to return to verified static catalog records."
            errorCode="OFFLINE_PREVIEW"
            retryCount={retryCount}
            maxRetries={3}
            onRetry={onRetryPreview}
          />
        )}

        {previewState === 'ready' && (
          <>
            <div className="hwg-grid">
              <div className="hwg-field">
                <label htmlFor="hwg-src-status">{copy.sources.filterStatus}</label>
                <select
                  id="hwg-src-status"
                  value={filters.status}
                  onChange={(e) => onFiltersChange({ status: e.target.value })}
                >
                  <option value="all">{copy.sources.all}</option>
                  <option value="current">current</option>
                  <option value="outdated">outdated</option>
                  <option value="conflicting">conflicting</option>
                  <option value="incomplete">incomplete</option>
                  <option value="unavailable">unavailable</option>
                  <option value="superseded">superseded</option>
                </select>
              </div>
              <div className="hwg-field">
                <label htmlFor="hwg-src-origin">{copy.sources.filterOrigin}</label>
                <select
                  id="hwg-src-origin"
                  value={filters.origin}
                  onChange={(e) => onFiltersChange({ origin: e.target.value })}
                >
                  <option value="all">{copy.sources.all}</option>
                  <option value="official_reference">{copy.sources.officialOnly}</option>
                  <option value="illustrative_demo">{copy.sources.demoOnly}</option>
                </select>
              </div>
              <div className="hwg-field">
                <label htmlFor="hwg-src-search">{copy.safety.searchLabel}</label>
                <input
                  id="hwg-src-search"
                  type="search"
                  value={filters.query}
                  onChange={(e) => onFiltersChange({ query: e.target.value })}
                  placeholder={copy.sources.searchPlaceholder}
                />
              </div>
            </div>

            {records.length === 0 ? (
              <EmptyState
                title={copy.sources.emptyRecordsTitle}
                message={copy.sources.emptyRecordsMessage}
                actionLabel={copy.safety.resetFilters}
                onAction={() => onFiltersChange({ status: 'all', origin: 'all', query: '' })}
              />
            ) : (
              <div className="hwg-grid">
                {records.map((rec) => {
                  const href = rec.origin === 'official_reference' ? validateOfficialHttpsUrl(rec.sourceUrl) : '';
                  return (
                    <article key={rec.id} className="hwg-card">
                      <div className="hwg-badges">
                        <StatusBadge status={rec.freshness.effectiveStatus} />
                        <span className={`hwg-badge ${rec.origin === 'illustrative_demo' ? 'hwg-badge--demo' : ''}`}>
                          {rec.origin}
                        </span>
                      </div>
                      <h3>{tText(rec.title, lang)}</h3>
                      <p className="hwg-meta">
                        {rec.authority} · {rec.stateCode} · {copy.lastVerifiedLabel}:{' '}
                        {rec.lastVerified || 'Not confirmed'}
                      </p>
                      <p>{tText(rec.note, lang)}</p>
                      {rec.conflictNote && (
                        <p className="hwg-meta">
                          <strong>{tText(rec.conflictNote, lang)}</strong>
                        </p>
                      )}
                      <p className="hwg-meta">
                        {rec.fee === null ? copy.sources.feeUnknown : `Fee: ${rec.fee}`} ·{' '}
                        {rec.deadlineDays === null ? copy.sources.deadlineUnknown : `Deadline: ${rec.deadlineDays}d`}
                      </p>
                      {href ? (
                        <a className="hwg-btn" href={href} target="_blank" rel="noopener noreferrer">
                          {copy.routing.openExternal}
                        </a>
                      ) : (
                        <span className="hwg-meta">{copy.sources.noUrl}</span>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      <section className="hwg-panel" aria-labelledby="hwg-corr-heading">
        <h2 id="hwg-corr-heading">{copy.sources.correctionHeading}</h2>
        <p className="hwg-meta">{copy.sources.correctionSub}</p>

        <form onSubmit={onSaveCorrection} noValidate>
          <div className="hwg-grid">
            <div className="hwg-field">
              <label htmlFor="hwg-corr-record">{copy.sources.recordSelect}</label>
              <select
                id="hwg-corr-record"
                value={corrForm.recordId}
                onChange={(e) => onCorrFormChange({ recordId: e.target.value })}
              >
                <option value="general">general (unlisted state or overall guide)</option>
                {RULE_PROVENANCE_RECORDS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.title.en}
                  </option>
                ))}
              </select>
            </div>
            <div className="hwg-field">
              <label htmlFor="hwg-corr-type">{copy.sources.issueTypeLabel}</label>
              <select
                id="hwg-corr-type"
                value={corrForm.issueType}
                onChange={(e) => onCorrFormChange({ issueType: e.target.value })}
              >
                <option value="outdated">outdated</option>
                <option value="conflict">conflicting</option>
                <option value="broken_link">broken_link</option>
                <option value="incomplete">incomplete</option>
                <option value="wrong_jurisdiction">wrong_jurisdiction</option>
              </select>
            </div>
          </div>

          <div className="hwg-field">
            <label htmlFor="hwg-corr-details">{copy.sources.detailsLabel}</label>
            <textarea
              id="hwg-corr-details"
              rows={2}
              value={corrForm.details}
              onChange={(e) => onCorrFormChange({ details: e.target.value })}
              aria-invalid={Boolean(corrError)}
            />
          </div>

          <div className="hwg-field">
            <label htmlFor="hwg-corr-url">{copy.sources.suggestedUrlLabel}</label>
            <input
              id="hwg-corr-url"
              type="url"
              value={corrForm.suggestedUrl}
              onChange={(e) => onCorrFormChange({ suggestedUrl: e.target.value })}
              placeholder="https://..."
            />
          </div>

          {corrError && (
            <p className="hwg-error-text" role="alert">
              {corrError}
            </p>
          )}
          {corrStatus && (
            <div className="hwg-banner hwg-banner--success" role="status">
              {corrStatus}
            </div>
          )}

          <button type="submit" className="hwg-btn hwg-btn--primary">
            {copy.sources.saveCorrectionBtn}
          </button>
        </form>

        {corrections.length > 0 && (
          <>
            <h3 style={{ marginTop: '1rem' }}>{copy.sources.savedCorrectionsHeading}</h3>
            <ul className="hwg-link-list">
              {corrections.map((c) => (
                <li key={c.id} className="hwg-link-item">
                  <div>
                    <strong>
                      {c.recordId} · {c.issueType} · {c.createdAt}
                    </strong>
                    <p style={{ margin: '0.2rem 0 0' }}>{c.details}</p>
                    {c.suggestedUrl && <p className="hwg-meta">{c.suggestedUrl}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
