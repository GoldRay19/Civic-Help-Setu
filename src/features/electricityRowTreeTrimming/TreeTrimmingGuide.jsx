import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CHECKLIST_ITEMS,
  COMPLAINT_CHANNELS,
  CORRIDOR_LINE_OPTIONS,
  EMPTY_DRAFT,
  INITIAL_TRACKER_ENTRIES,
  MISSING_INVENTORY_OPTIONS,
  NOTICE_CHANNEL_OPTIONS,
  OFFICIAL_SOURCES,
  RECORD_LOCATOR_STEPS,
  RESPONSE_STATUS_OPTIONS,
  SAMPLE_SCENARIOS,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  VERIFICATION_STATUS_META,
  buildRedactedSummaryText,
  evaluateNotice,
  getRecommendedChecklistIds,
  isValidOfficialHttpsUrl,
  redactPrivateLocationDetails,
} from './records';
import './treeTrimming.css';

function createEmptyEntry(prefix, seq) {
  return {
    id: `${prefix}-${seq}`,
    reference: '',
    dateSent: '',
    channel: 'portal',
    status: 'not_sent',
    followUpDate: '',
    notes: '',
  };
}

function TrackerTable({ idPrefix, title, entries, onAdd, onUpdate, onRemove, addLabel, t }) {
  return (
    <article className="ert-card" aria-labelledby={`${idPrefix}-heading`}>
      <h3 id={`${idPrefix}-heading`}>{title}</h3>
      {entries.length === 0 ? (
        <p>{t.emptyTrackerText}</p>
      ) : (
        <div
          className="ert-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={`${title} — ${t.trackerScrollAriaSuffix}`}
        >
          <table className="ert-table">
            <thead>
              <tr>
                <th scope="col">{t.trackerRefLabel}</th>
                <th scope="col">{t.trackerDateLabel}</th>
                <th scope="col">{t.trackerChannelLabel}</th>
                <th scope="col">{t.trackerStatusLabel}</th>
                <th scope="col">{t.trackerFollowUpLabel}</th>
                <th scope="col">{t.trackerNotesLabel}</th>
                <th scope="col">{t.trackerActionLabel}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, idx) => {
                const rowLabel = `${title} #${idx + 1}`;
                const refRedaction = redactPrivateLocationDetails(entry.reference);
                const noteRedaction = redactPrivateLocationDetails(entry.notes);
                return (
                  <tr key={entry.id}>
                    <td>
                      <input
                        type="text"
                        aria-label={`${rowLabel} ${t.trackerRefLabel}`}
                        value={entry.reference}
                        onChange={(e) => onUpdate(entry.id, 'reference', e.target.value)}
                      />
                      {refRedaction.redactedCount > 0 && (
                        <small className="ert-live-warn" role="note">
                          {t.redactedCountText}: {refRedaction.redactedCount}
                        </small>
                      )}
                    </td>
                    <td>
                      <input
                        type="date"
                        aria-label={`${rowLabel} ${t.trackerDateLabel}`}
                        value={entry.dateSent}
                        onChange={(e) => onUpdate(entry.id, 'dateSent', e.target.value)}
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`${rowLabel} ${t.trackerChannelLabel}`}
                        value={entry.channel}
                        onChange={(e) => onUpdate(entry.id, 'channel', e.target.value)}
                      >
                        {Object.entries(t.trackerChannels).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={`${rowLabel} ${t.trackerStatusLabel}`}
                        value={entry.status}
                        onChange={(e) => onUpdate(entry.id, 'status', e.target.value)}
                      >
                        {RESPONSE_STATUS_OPTIONS.map((statusKey) => (
                          <option key={statusKey} value={statusKey}>
                            {t.trackerStatuses[statusKey]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="date"
                        aria-label={`${rowLabel} ${t.trackerFollowUpLabel}`}
                        value={entry.followUpDate}
                        onChange={(e) => onUpdate(entry.id, 'followUpDate', e.target.value)}
                      />
                    </td>
                    <td>
                      <textarea
                        rows={2}
                        aria-label={`${rowLabel} ${t.trackerNotesLabel}`}
                        value={entry.notes}
                        onChange={(e) => onUpdate(entry.id, 'notes', e.target.value)}
                      />
                      {noteRedaction.redactedCount > 0 && (
                        <small className="ert-live-warn" role="note">
                          {t.redactedCountText}: {noteRedaction.redactedCount}
                        </small>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="ert-btn-danger"
                        aria-label={`${t.removeBtn} ${rowLabel}`}
                        onClick={() => onRemove(entry.id)}
                      >
                        {t.removeBtn}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" onClick={onAdd}>
        {addLabel}
      </button>
    </article>
  );
}

export default function TreeTrimmingGuide() {
  const [lang, setLang] = useState('en');
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [checkedItems, setCheckedItems] = useState([]);
  const [tracker, setTracker] = useState(() => ({
    utility: INITIAL_TRACKER_ENTRIES.utility.map((item) => ({ ...item })),
    localAuthority: INITIAL_TRACKER_ENTRIES.localAuthority.map((item) => ({ ...item })),
  }));
  const [entrySeq, setEntrySeq] = useState(1);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const result = evaluateNotice(draft);
  const emergencyActive = result.emergencyMode;
  const recommendedChecklist = new Set(getRecommendedChecklistIds(result, draft));

  const areaLiveRedaction = redactPrivateLocationDetails(draft.affectedPublicArea);
  const reasonLiveRedaction = redactPrivateLocationDetails(draft.statedReason);
  const noticeRefLiveRedaction = redactPrivateLocationDetails(draft.noticeRef);
  const otherAgencyLiveRedaction = redactPrivateLocationDetails(draft.otherAgencies);

  function updateField(field, value) {
    setDraft((prev) => {
      if (field === 'inventoryDetailsComplete' && value) {
        return { ...prev, inventoryDetailsComplete: true, missingInventoryFields: [] };
      }
      return { ...prev, [field]: value };
    });
    setCopyMessage('');
  }

  function toggleMissingInventory(fieldKey, checked) {
    setDraft((prev) => {
      const next = checked
        ? [...new Set([...prev.missingInventoryFields, fieldKey])]
        : prev.missingInventoryFields.filter((item) => item !== fieldKey);
      return {
        ...prev,
        missingInventoryFields: next,
        inventoryDetailsComplete: next.length > 0 ? false : prev.inventoryDetailsComplete,
      };
    });
  }

  function loadScenario(scenario) {
    setDraft({ ...EMPTY_DRAFT, ...scenario.draft });
    setHasReviewed(true);
    setStatusMessage(t.evaluatedStatus);
    setCopyMessage('');
  }

  function handleEvaluate() {
    setHasReviewed(true);
    setStatusMessage(t.evaluatedStatus);
    setCopyMessage('');
  }

  function handleClear() {
    setDraft(EMPTY_DRAFT);
    setHasReviewed(false);
    setStatusMessage('');
    setCopyMessage('');
  }

  function toggleChecklist(id, checked) {
    setCheckedItems((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id),
    );
  }

  function addTrackerEntry(bucket) {
    const nextSeq = entrySeq + 1;
    setEntrySeq(nextSeq);
    setTracker((prev) => ({
      ...prev,
      [bucket]: [...prev[bucket], createEmptyEntry(bucket, nextSeq)],
    }));
  }

  function updateTrackerEntry(bucket, id, field, value) {
    setTracker((prev) => ({
      ...prev,
      [bucket]: prev[bucket].map((entry) =>
        entry.id === id ? { ...entry, [field]: value } : entry,
      ),
    }));
  }

  function removeTrackerEntry(bucket, id) {
    setTracker((prev) => ({
      ...prev,
      [bucket]: prev[bucket].filter((entry) => entry.id !== id),
    }));
  }

  const redactedSummary = buildRedactedSummaryText(draft, result, tracker, t, checkedItems);

  async function handleCopySummary() {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(redactedSummary);
        setCopyMessage(t.copiedNotice);
        return;
      }
    } catch {
      // Fallback message below
    }
    setCopyMessage(t.copyFailedNotice);
  }

  const requestChecklist = CHECKLIST_ITEMS.filter((item) => item.category === 'request_docs');
  const reportChecklist = CHECKLIST_ITEMS.filter((item) => item.category === 'report_mismatch');
  const activeSourceMeta = t.sources?.[result.jurisdictionSource.id] || result.jurisdictionSource;
  const activeSourceBadge = VERIFICATION_STATUS_META[result.jurisdictionSource.verificationStatus];

  return (
    <section className="section ert-guide" lang={lang} aria-labelledby="ert-title">
      <div className="container">
        <div className="ert-header">
          <Link to="/learn">{t.backToLearn}</Link>
          <div className="ert-lang-control">
            <label htmlFor="ert-lang">{t.languageLabel}</label>
            <select
              id="ert-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.nativeLabel} ({item.label})
                </option>
              ))}
            </select>
          </div>
        </div>

        <h1 id="ert-title">{t.title}</h1>
        <p>{t.subtitle}</p>

        <aside
          className={`ert-safety-banner${emergencyActive ? ' ert-safety-critical' : ''}`}
          role={emergencyActive ? 'alert' : 'note'}
          aria-labelledby="ert-safety-heading"
        >
          <h2 id="ert-safety-heading">{t.safetyBannerHeading}</h2>
          <p>{t.safetyDirectives[result.safetyDirectiveKey]}</p>
        </aside>

        <article className="ert-card" aria-labelledby="ert-scenarios-heading">
          <h2 id="ert-scenarios-heading">{t.scenariosHeading}</h2>
          <p>{t.scenariosHint}</p>
          <div className="ert-scenario-bar">
            {SAMPLE_SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                className="ert-btn-secondary"
                onClick={() => loadScenario(scenario)}
              >
                {t[scenario.labelKey]}
              </button>
            ))}
          </div>
        </article>

        <section aria-labelledby="ert-form-heading">
          <h2 id="ert-form-heading">{t.formHeading}</h2>
          <p className="ert-neutral-banner">{t.privacyNote}</p>

          <div className="ert-card">
            <div className="ert-grid">
              <label>
                {t.noticeRefLabel}
                <input
                  type="text"
                  autoComplete="off"
                  value={draft.noticeRef}
                  onChange={(e) => updateField('noticeRef', e.target.value)}
                />
                {noticeRefLiveRedaction.redactedCount > 0 && (
                  <small className="ert-live-warn" role="note">
                    {t.liveRedactionWarning} ({noticeRefLiveRedaction.redactedCount})
                  </small>
                )}
              </label>

              <label>
                {t.utilityNameLabel}
                <input
                  type="text"
                  autoComplete="off"
                  value={draft.utilityName}
                  onChange={(e) => updateField('utilityName', e.target.value)}
                />
              </label>

              <label>
                {t.localAuthorityLabel}
                <input
                  type="text"
                  autoComplete="off"
                  value={draft.localAuthority}
                  onChange={(e) => updateField('localAuthority', e.target.value)}
                />
              </label>

              <label>
                {t.jurisdictionLabel}
                <select
                  value={draft.jurisdictionId}
                  onChange={(e) => updateField('jurisdictionId', e.target.value)}
                >
                  {OFFICIAL_SOURCES.map((source) => {
                    const sourceMeta = t.sources?.[source.id] || source;
                    return (
                      <option key={source.id} value={source.id}>
                        {sourceMeta.jurisdiction} — {sourceMeta.authority}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label>
                {t.corridorLineTypeLabel}
                <select
                  value={draft.corridorLineType}
                  onChange={(e) => updateField('corridorLineType', e.target.value)}
                >
                  {CORRIDOR_LINE_OPTIONS.map((key) => (
                    <option key={key} value={key}>
                      {t.corridorLineTypes[key]}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.noticeChannelLabel}
                <select
                  value={draft.noticeChannel}
                  onChange={(e) => updateField('noticeChannel', e.target.value)}
                >
                  {NOTICE_CHANNEL_OPTIONS.map((key) => (
                    <option key={key} value={key}>
                      {t.noticeChannels[key]}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.noticeIssueDateLabel}
                <input
                  type="date"
                  value={draft.noticeIssueDate}
                  onChange={(e) => updateField('noticeIssueDate', e.target.value)}
                />
              </label>

              <label>
                {t.proposedWorkDateLabel}
                <input
                  type="date"
                  value={draft.proposedWorkDate}
                  onChange={(e) => updateField('proposedWorkDate', e.target.value)}
                />
              </label>

              <label>
                {t.actualWorkDateLabel}
                <input
                  type="date"
                  value={draft.actualWorkDate}
                  onChange={(e) => updateField('actualWorkDate', e.target.value)}
                />
              </label>

              <label>
                {t.workTypeLabel}
                <select
                  value={draft.workType}
                  onChange={(e) => updateField('workType', e.target.value)}
                >
                  {Object.entries(t.workTypes).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.permitRefLabel}
                <input
                  type="text"
                  autoComplete="off"
                  value={draft.permitRef}
                  onChange={(e) => updateField('permitRef', e.target.value)}
                />
              </label>

              <label>
                {t.permitRecordStatusLabel}
                <select
                  value={draft.permitRecordStatus}
                  onChange={(e) => updateField('permitRecordStatus', e.target.value)}
                >
                  {Object.entries(t.permitStatuses).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.consultationStatusLabel}
                <select
                  value={draft.consultationRecordStatus}
                  onChange={(e) => updateField('consultationRecordStatus', e.target.value)}
                >
                  {Object.entries(t.consultationStatuses).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.noticeTreeCountLabel}
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={draft.noticeTreeCount}
                  onChange={(e) => updateField('noticeTreeCount', e.target.value)}
                />
              </label>

              <label>
                {t.observedTreeCountLabel}
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={draft.observedTreeCount}
                  onChange={(e) => updateField('observedTreeCount', e.target.value)}
                />
              </label>
            </div>

            <div className="ert-grid" style={{ marginTop: '1rem' }}>
              <label>
                {t.affectedPublicAreaLabel}
                <textarea
                  rows={2}
                  autoComplete="off"
                  value={draft.affectedPublicArea}
                  onChange={(e) => updateField('affectedPublicArea', e.target.value)}
                />
                {areaLiveRedaction.redactedCount > 0 && (
                  <small className="ert-live-warn" role="note">
                    {t.liveRedactionWarning} ({areaLiveRedaction.redactedCount})
                  </small>
                )}
              </label>

              <label>
                {t.statedReasonLabel}
                <textarea
                  rows={2}
                  autoComplete="off"
                  value={draft.statedReason}
                  onChange={(e) => updateField('statedReason', e.target.value)}
                />
                {reasonLiveRedaction.redactedCount > 0 && (
                  <small className="ert-live-warn" role="note">
                    {t.liveRedactionWarning} ({reasonLiveRedaction.redactedCount})
                  </small>
                )}
              </label>
            </div>

            <label className="ert-checkbox-row">
              <input
                type="checkbox"
                checked={draft.isEmergency}
                onChange={(e) => updateField('isEmergency', e.target.checked)}
              />
              {t.isEmergencyLabel}
            </label>

            <label className="ert-checkbox-row">
              <input
                type="checkbox"
                checked={draft.hasLiveHazard}
                onChange={(e) => updateField('hasLiveHazard', e.target.checked)}
              />
              {t.hasLiveHazardLabel}
            </label>

            <label className="ert-checkbox-row">
              <input
                type="checkbox"
                checked={draft.inventoryDetailsComplete}
                onChange={(e) => updateField('inventoryDetailsComplete', e.target.checked)}
              />
              {t.inventoryCompleteLabel}
            </label>

            <fieldset>
              <legend>{t.missingInventoryLegend}</legend>
              <div className="ert-grid">
                {MISSING_INVENTORY_OPTIONS.map((key) => (
                  <label key={key} className="ert-checkbox-row">
                    <input
                      type="checkbox"
                      checked={draft.missingInventoryFields.includes(key)}
                      onChange={(e) => toggleMissingInventory(key, e.target.checked)}
                    />
                    {t.missingInventoryLabels[key]}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="ert-checkbox-row">
              <input
                type="checkbox"
                checked={draft.multipleAgencies}
                onChange={(e) => updateField('multipleAgencies', e.target.checked)}
              />
              {t.multipleAgenciesLabel}
            </label>

            {draft.multipleAgencies && (
              <label style={{ display: 'block', fontWeight: 600 }}>
                {t.otherAgenciesLabel}
                <input
                  type="text"
                  autoComplete="off"
                  value={draft.otherAgencies}
                  onChange={(e) => updateField('otherAgencies', e.target.value)}
                />
                {otherAgencyLiveRedaction.redactedCount > 0 && (
                  <small className="ert-live-warn" role="note">
                    {t.liveRedactionWarning} ({otherAgencyLiveRedaction.redactedCount})
                  </small>
                )}
              </label>
            )}

            <label className="ert-checkbox-row">
              <input
                type="checkbox"
                checked={draft.compensationRelevant}
                onChange={(e) => updateField('compensationRelevant', e.target.checked)}
              />
              {t.compensationRelevantLabel}
            </label>

            <label className="ert-checkbox-row">
              <input
                type="checkbox"
                checked={draft.privateDetailsConfirmedRemoved}
                onChange={(e) => updateField('privateDetailsConfirmedRemoved', e.target.checked)}
              />
              {t.privateRemovedLabel}
            </label>

            <div>
              <button type="button" onClick={handleEvaluate}>
                {t.evaluateBtn}
              </button>
              <button type="button" className="ert-btn-secondary" onClick={handleClear}>
                {t.clearBtn}
              </button>
            </div>
            <p role="status">{statusMessage}</p>
          </div>
        </section>

        {hasReviewed && (
          <section id="ert-results" aria-labelledby="ert-results-heading">
            <h2 id="ert-results-heading">{t.resultsHeading}</h2>
            <p className="ert-neutral-banner">{t.noConclusionBanner}</p>

            <article className="ert-card">
              <h3>{t.authStatusHeading}</h3>
              <p>{t.authStatusLabels[result.authorizationStatus]}</p>
            </article>

            <article className="ert-card">
              <h3>{t.activeSourceMetaHeading}</h3>
              <dl className="ert-meta-list">
                <div>
                  <dt>{t.sourceJurisdictionLabel}</dt>
                  <dd>{activeSourceMeta.jurisdiction}</dd>
                </div>
                <div>
                  <dt>{t.sourceAuthorityLabel}</dt>
                  <dd>{activeSourceMeta.authority}</dd>
                </div>
                <div>
                  <dt>{t.sourceEffectiveDateLabel}</dt>
                  <dd>{result.jurisdictionSource.effectiveDate}</dd>
                </div>
                <div>
                  <dt>{t.sourceVerificationLabel}</dt>
                  <dd>
                    <span className={`ert-badge ${activeSourceBadge.badgeClass}`}>
                      {t.verificationLabels[result.jurisdictionSource.verificationStatus]}
                    </span>
                  </dd>
                </div>
              </dl>
              {isValidOfficialHttpsUrl(result.jurisdictionSource.sourceUrl) && (
                <p>
                  <a
                    href={result.jurisdictionSource.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {result.jurisdictionSource.sourceUrl}
                  </a>
                </p>
              )}
            </article>

            <article className="ert-card">
              <h3>{t.flagsHeading}</h3>
              {result.flags.length === 0 ? (
                <p>{t.noFlagsText}</p>
              ) : (
                <ul className="ert-flags-list">
                  {result.flags.map((flag) => (
                    <li
                      key={flag.code}
                      className={`ert-flag ert-flag-${flag.severity}`}
                    >
                      <strong>{t[flag.titleKey]}</strong>
                      <p style={{ marginBlock: '0.35rem 0' }}>{t[flag.detailKey]}</p>
                      {flag.values.length > 0 && (
                        <small>{flag.values.join(' · ')}</small>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="ert-card">
              <h3>{t.redactedPreviewHeading}</h3>
              <p>
                {result.redaction.redactedCount > 0
                  ? `${t.redactedCountText}: ${result.redaction.redactedCount}`
                  : t.redactedNoneText}
              </p>
              <pre className="ert-pre">{redactedSummary}</pre>
              <button type="button" onClick={handleCopySummary}>
                {t.copySummaryBtn}
              </button>
              <span role="status" style={{ marginInlineStart: '0.5rem' }}>
                {copyMessage}
              </span>
            </article>
          </section>
        )}

        <section aria-labelledby="ert-sources-heading">
          <h2 id="ert-sources-heading">{t.sourcesHeading}</h2>
          <p>{t.sourcesIntro}</p>

          <article className="ert-card" aria-labelledby="ert-locator-heading">
            <h3 id="ert-locator-heading">{t.locatorHeading}</h3>
            <ol className="ert-locator-list">
              {RECORD_LOCATOR_STEPS.map((step) => (
                <li key={step.id}>{t.locatorSteps[step.id]}</li>
              ))}
            </ol>
          </article>

          <article className="ert-card" aria-labelledby="ert-channels-heading">
            <h3 id="ert-channels-heading">{t.channelsHeading}</h3>
            <p>{t.channelsIntro}</p>
            <div className="ert-channels-grid">
              {COMPLAINT_CHANNELS.map((channel) => {
                const info = t.complaintChannels[channel.id];
                return (
                  <div key={channel.id} className="ert-channel-item">
                    <h4>{info.title}</h4>
                    <p>{info.handles}</p>
                    <p>{info.howToUse}</p>
                  </div>
                );
              })}
            </div>
          </article>

          <div className="ert-grid">
            {OFFICIAL_SOURCES.map((source) => {
              const badge = VERIFICATION_STATUS_META[source.verificationStatus];
              const sourceMeta = t.sources?.[source.id] || source;
              return (
                <article key={source.id} className="ert-card">
                  <h3>{sourceMeta.title}</h3>
                  <p>{sourceMeta.scope}</p>
                  <dl className="ert-meta-list">
                    <div>
                      <dt>{t.sourceJurisdictionLabel}</dt>
                      <dd>{sourceMeta.jurisdiction}</dd>
                    </div>
                    <div>
                      <dt>{t.sourceAuthorityLabel}</dt>
                      <dd>{sourceMeta.authority}</dd>
                    </div>
                    <div>
                      <dt>{t.sourceEffectiveDateLabel}</dt>
                      <dd>{source.effectiveDate}</dd>
                    </div>
                    <div>
                      <dt>{t.sourceLastCheckedLabel}</dt>
                      <dd>{source.lastCheckedDate}</dd>
                    </div>
                    <div>
                      <dt>{t.sourceVerificationLabel}</dt>
                      <dd>
                        <span className={`ert-badge ${badge.badgeClass}`}>
                          {t.verificationLabels[source.verificationStatus]}
                        </span>
                      </dd>
                    </div>
                  </dl>
                  {sourceMeta.effectiveDateNote && (
                    <p>
                      <strong>{t.sourceDateNoteLabel}:</strong> {sourceMeta.effectiveDateNote}
                    </p>
                  )}
                  {isValidOfficialHttpsUrl(source.sourceUrl) && (
                    <p>
                      <a
                        href={source.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {source.sourceUrl}
                      </a>
                    </p>
                  )}
                  {source.secondarySourceUrl && isValidOfficialHttpsUrl(source.secondarySourceUrl) && (
                    <p>
                      <a
                        href={source.secondarySourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {t.secondarySourceLinkLabel}
                      </a>
                    </p>
                  )}
                  <p>
                    <strong>{t.sourcePermissionLabel}:</strong> {sourceMeta.permissionHint}
                  </p>
                  <p>
                    <strong>{t.sourceConsultationLabel}:</strong> {sourceMeta.consultationHint}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="ert-comp-heading">
          <h2 id="ert-comp-heading">{t.compensationHeading}</h2>
          <article className="ert-card">
            <p>{t.compensationIntro}</p>
            <ul>
              {result.compensationNotes.suggestedFocusKeys.map((key) => (
                <li key={key}>{t[key]}</li>
              ))}
            </ul>
          </article>
        </section>

        <section aria-labelledby="ert-checklist-heading">
          <h2 id="ert-checklist-heading">{t.checklistHeading}</h2>
          <fieldset>
            <legend>{t.checklistIntro}</legend>
            <h3>{t.checklistRequestTitle}</h3>
            {requestChecklist.map((item) => (
              <label key={item.id} className="ert-checkbox-row">
                <input
                  type="checkbox"
                  checked={checkedItems.includes(item.id)}
                  onChange={(e) => toggleChecklist(item.id, e.target.checked)}
                />
                <span>
                  {t.checklistItems[item.id]}{' '}
                  {recommendedChecklist.has(item.id) && (
                    <span className="ert-tag">{t.checklistRecommendedTag}</span>
                  )}
                </span>
              </label>
            ))}
            <h3>{t.checklistReportTitle}</h3>
            {reportChecklist.map((item) => (
              <label key={item.id} className="ert-checkbox-row">
                <input
                  type="checkbox"
                  checked={checkedItems.includes(item.id)}
                  onChange={(e) => toggleChecklist(item.id, e.target.checked)}
                />
                <span>
                  {t.checklistItems[item.id]}{' '}
                  {recommendedChecklist.has(item.id) && (
                    <span className="ert-tag">{t.checklistRecommendedTag}</span>
                  )}
                </span>
              </label>
            ))}
            <p role="status">
              {checkedItems.length} / {CHECKLIST_ITEMS.length} {t.checklistStatusSuffix}
            </p>
            <button
              type="button"
              className="ert-btn-secondary"
              onClick={() => setCheckedItems([])}
            >
              {t.resetChecklistBtn}
            </button>
          </fieldset>
        </section>

        <section aria-labelledby="ert-tracker-heading">
          <h2 id="ert-tracker-heading">{t.trackerHeading}</h2>
          <p>{t.trackerIntro}</p>
          <p className="ert-sample-note" role="note">
            {t.trackerSampleNote}
          </p>
          <div className="ert-tracker-wrap">
            <TrackerTable
              idPrefix="ert-utility-tracker"
              title={t.utilityTrackerTitle}
              entries={tracker.utility}
              onAdd={() => addTrackerEntry('utility')}
              onUpdate={(id, field, value) => updateTrackerEntry('utility', id, field, value)}
              onRemove={(id) => removeTrackerEntry('utility', id)}
              addLabel={t.addUtilityBtn}
              t={t}
            />
            <TrackerTable
              idPrefix="ert-authority-tracker"
              title={t.authorityTrackerTitle}
              entries={tracker.localAuthority}
              onAdd={() => addTrackerEntry('localAuthority')}
              onUpdate={(id, field, value) =>
                updateTrackerEntry('localAuthority', id, field, value)
              }
              onRemove={(id) => removeTrackerEntry('localAuthority', id)}
              addLabel={t.addAuthorityBtn}
              t={t}
            />
          </div>
        </section>
      </div>
    </section>
  );
}
