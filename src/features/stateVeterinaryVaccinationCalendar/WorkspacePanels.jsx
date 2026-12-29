import { useMemo, useState } from 'react';
import {
  ACCESSIBILITY_BARRIER_OPTIONS,
  CITIZEN_STEPS,
  DOCUMENT_GUIDE_ITEMS,
  DRIVE_STATUS_OPTIONS,
  PREPARATION_CHECKLIST_ITEMS,
  REPORT_ISSUE_CATEGORIES,
  SEASON_OPTIONS,
  SPECIES_OPTIONS,
} from './catalog.js';
import {
  computeChecklistProgress,
  evaluateRecordFreshness,
  filterVaccinationCalendar,
  getDriveStatusLabel,
  getLayerLabel,
  getSeasonLabel,
  getSpeciesLabel,
  resolveDocuments,
} from './engine.js';
import { safeExternalUrl, scanSensitiveInput } from './privacy.js';
import { validateIssueReportInput, validateReferenceTrackerInput } from './schema.js';

function freshnessBadgeClass(status) {
  if (status === 'unavailable' || status === 'missing_provenance') {
    return 'svc-badge svc-badge--danger';
  }
  if (status === 'stale' || status === 'review_due_soon') {
    return 'svc-badge svc-badge--warn';
  }
  if (status === 'broadcaster') return 'svc-badge svc-badge--broadcaster';
  if (status === 'archived') return 'svc-badge svc-badge--archived';
  return 'svc-badge svc-badge--fresh';
}

function layerBadgeClass(layerId) {
  if (layerId === 'broadcaster_report') return 'svc-badge svc-badge--broadcaster';
  if (layerId === 'archived_official') return 'svc-badge svc-badge--archived';
  if (layerId === 'local_report_draft') return 'svc-badge svc-badge--draft';
  return 'svc-badge svc-badge--official';
}

const DEFAULT_CALENDAR_FILTERS = {
  query: '',
  species: '',
  state: '',
  seasonWindow: '',
  driveStatus: '',
  attentionOnly: false,
};

export function SourceCitation({ sourceName, sourceUrl, jurisdiction, lastVerifiedDate }) {
  const safeUrl = safeExternalUrl(sourceUrl);
  return (
    <p className="svc-source-line">
      Source:{' '}
      {safeUrl ? (
        <a className="svc-source-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
          {sourceName} ↗
        </a>
      ) : (
        <span>{sourceName} (URL unverified)</span>
      )}
      {' · '}Jurisdiction: {jurisdiction}
      {' · '}Last verified:{' '}
      <time dateTime={lastVerifiedDate}>{lastVerifiedDate}</time>
    </p>
  );
}

export function VaccinationCalendarPanel({
  drives,
  referenceDate,
  savedDriveIds,
  onToggleSaveDrive,
  onOpenReportForTarget,
  onAnnounce,
}) {
  const [filters, setFilters] = useState(DEFAULT_CALENDAR_FILTERS);

  const states = useMemo(
    () => [...new Set(drives.map((d) => d.state).filter(Boolean))].sort(),
    [drives],
  );

  const filteredDrives = useMemo(
    () => filterVaccinationCalendar(drives, filters, referenceDate),
    [drives, filters, referenceDate],
  );

  const updateFilter = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_CALENDAR_FILTERS);
    onAnnounce('Vaccination calendar filters reset.');
  };

  return (
    <>
      <h2>Livestock Vaccination Calendar &amp; Campaign Notices</h2>
      <p>
        National protocol windows follow published DAHD / LHDCP / NADCP guidance. Village and
        district camp dates vary by state — confirm active rounds directly with your District
        Veterinary Officer before travelling.
      </p>

      <div className="svc-filter-grid" role="search" aria-label="Filter vaccination calendar">
        <div className="svc-field">
          <label htmlFor="svc-cal-query">Search disease or programme</label>
          <input
            id="svc-cal-query"
            type="search"
            value={filters.query}
            onChange={(e) => updateFilter('query', e.target.value)}
            placeholder="FMD, Brucellosis, PPR, Surguja…"
          />
        </div>
        <div className="svc-field">
          <label htmlFor="svc-cal-species">Animal species</label>
          <select
            id="svc-cal-species"
            value={filters.species}
            onChange={(e) => updateFilter('species', e.target.value)}
          >
            <option value="">All species</option>
            {SPECIES_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="svc-field">
          <label htmlFor="svc-cal-state">State / UT</label>
          <select
            id="svc-cal-state"
            value={filters.state}
            onChange={(e) => updateFilter('state', e.target.value)}
          >
            <option value="">All states &amp; national</option>
            {states.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div className="svc-field">
          <label htmlFor="svc-cal-season">Schedule window</label>
          <select
            id="svc-cal-season"
            value={filters.seasonWindow}
            onChange={(e) => updateFilter('seasonWindow', e.target.value)}
          >
            <option value="">All schedule windows</option>
            {SEASON_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="svc-field">
          <label htmlFor="svc-cal-status">Record type</label>
          <select
            id="svc-cal-status"
            value={filters.driveStatus}
            onChange={(e) => updateFilter('driveStatus', e.target.value)}
          >
            <option value="">All record types</option>
            {DRIVE_STATUS_OPTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="svc-toolbar-actions">
        <label className="svc-checkbox-inline">
          <input
            type="checkbox"
            checked={filters.attentionOnly}
            onChange={(e) => updateFilter('attentionOnly', e.target.checked)}
          />
          Show stale or unavailable calendar entries only
        </label>
        <button type="button" className="svc-btn" onClick={resetFilters}>
          Reset calendar filters
        </button>
        <span style={{ fontSize: '0.88rem', marginLeft: 'auto' }} aria-live="polite">
          Showing {filteredDrives.length} of {drives.length} entries · {savedDriveIds.length} saved
        </span>
      </div>

      {filteredDrives.length === 0 ? (
        <div className="svc-state-box" role="status">
          <h3>No matching vaccination schedules found</h3>
          <p>Broaden your species, state, or season filter to see published national schedules.</p>
          <button type="button" className="svc-btn svc-btn--primary" onClick={resetFilters}>
            Clear calendar filters
          </button>
        </div>
      ) : (
        <ul className="svc-card-list">
          {filteredDrives.map((drive) => {
            const freshness = evaluateRecordFreshness(drive, referenceDate);
            const docs = resolveDocuments(drive.requiredDocuments);
            const isSaved = savedDriveIds.includes(drive.id);

            return (
              <li key={drive.id} className="svc-card">
                <div className="svc-badges">
                  <span className={layerBadgeClass(drive.layer)}>{getLayerLabel(drive.layer)}</span>
                  <span className={freshnessBadgeClass(freshness.status)}>{freshness.label}</span>
                  <span className="svc-badge">{getDriveStatusLabel(drive.driveStatus)}</span>
                  <span className="svc-badge">{getSeasonLabel(drive.seasonWindow)}</span>
                </div>

                <h3>{drive.diseaseName}</h3>
                <p style={{ margin: '0.2rem 0 0.45rem' }}>
                  <strong>Programme:</strong> {drive.programme} ({drive.programmeCode})
                </p>

                {freshness.warnings.length > 0 && (
                  <div className="svc-callout svc-callout--warn" role="note">
                    <strong>Source freshness warning:</strong> {freshness.warnings.join(' ')}
                  </div>
                )}

                <dl className="svc-meta-grid">
                  <div>
                    <dt>Species covered</dt>
                    <dd>{(drive.speciesSupported || []).map(getSpeciesLabel).join(', ')}</dd>
                  </div>
                  <div>
                    <dt>Target age</dt>
                    <dd>{drive.targetAge}</dd>
                  </div>
                  <div>
                    <dt>Dose &amp; booster schedule</dt>
                    <dd>{drive.doseSchedule}</dd>
                  </div>
                  <div>
                    <dt>Published / updated</dt>
                    <dd>
                      <time dateTime={drive.publishedDate}>{drive.publishedDate}</time>
                    </dd>
                  </div>
                </dl>

                <p style={{ margin: '0.4rem 0', fontSize: '0.9rem' }}>
                  <strong>Local camp confirmation:</strong> {drive.localCampDateNote}
                </p>

                {drive.prepSteps?.length > 0 && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <strong style={{ fontSize: '0.88rem' }}>Steps to prepare:</strong>
                    <ol className="svc-steps-list">
                      {drive.prepSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {docs.length > 0 && (
                  <p style={{ margin: '0.55rem 0 0', fontSize: '0.88rem' }}>
                    <strong>Documents to check:</strong> {docs.map((d) => d.title).join(' · ')}
                  </p>
                )}

                <SourceCitation
                  sourceName={drive.sourceName}
                  sourceUrl={drive.sourceUrl}
                  jurisdiction={drive.jurisdiction}
                  lastVerifiedDate={drive.lastVerifiedDate}
                />

                <div className="svc-card-actions">
                  <button
                    type="button"
                    className={`svc-btn${isSaved ? ' svc-btn--primary' : ''}`}
                    aria-pressed={isSaved}
                    onClick={() => onToggleSaveDrive(drive)}
                  >
                    {isSaved ? 'Saved to checklist ✓' : 'Save reminder locally'}
                  </button>
                  <button
                    type="button"
                    className="svc-btn"
                    onClick={() =>
                      onOpenReportForTarget({
                        id: drive.id,
                        title: drive.diseaseName,
                        sourceUrl: drive.sourceUrl,
                      })
                    }
                  >
                    Report outdated drive info
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function EmergencyChannelsPanel({
  channels,
  referenceDate,
  onOpenReportForTarget,
}) {
  return (
    <>
      <h2>Emergency Contact Channels &amp; Disease-Zone Notices</h2>
      <div className="svc-callout svc-callout--warn" role="note">
        <strong>Immediate emergency?</strong>
        <p>
          Do not wait for website updates or local draft reports. Contact the nearest 24x7
          government veterinary hospital, dial <strong>1962</strong> where activated in your state,
          or contact local police for suspected animal cruelty in progress. This tool cannot
          dispatch rescue teams or verify real-time hospital triage capacity.
        </p>
      </div>

      <ul className="svc-card-list">
        {channels.map((channel) => {
          const freshness = evaluateRecordFreshness(channel, referenceDate);
          return (
            <li key={channel.id} className="svc-card">
              <div className="svc-badges">
                <span className={layerBadgeClass(channel.layer)}>
                  {getLayerLabel(channel.layer)}
                </span>
                <span className={freshnessBadgeClass(freshness.status)}>{freshness.label}</span>
                <span className="svc-badge">{channel.channelType}</span>
              </div>

              <h3>{channel.title}</h3>
              <p style={{ margin: '0.25rem 0 0.45rem' }}>{channel.summary}</p>

              {freshness.warnings.length > 0 && (
                <div className="svc-callout svc-callout--warn" role="note">
                  <strong>Status notice:</strong> {freshness.warnings.join(' ')}
                </div>
              )}

              <dl className="svc-meta-grid">
                <div>
                  <dt>Responsible authority</dt>
                  <dd>{channel.department}</dd>
                </div>
                <div>
                  <dt>Jurisdiction</dt>
                  <dd>{channel.jurisdiction}</dd>
                </div>
                <div>
                  <dt>Published availability</dt>
                  <dd>{channel.availability}</dd>
                </div>
                <div>
                  <dt>How to reach</dt>
                  <dd>{channel.howToReach}</dd>
                </div>
              </dl>

              <SourceCitation
                sourceName={channel.sourceName}
                sourceUrl={channel.sourceUrl}
                jurisdiction={channel.jurisdiction}
                lastVerifiedDate={channel.lastVerifiedDate}
              />

              <div className="svc-card-actions">
                <button
                  type="button"
                  className="svc-btn"
                  onClick={() =>
                    onOpenReportForTarget({
                      id: channel.id,
                      title: channel.title,
                      sourceUrl: channel.sourceUrl,
                    })
                  }
                >
                  Report unreachable or outdated contact
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function ReportInaccuracyPanel({
  targetOptions,
  selectedTargetId,
  onSelectTargetId,
  referenceDate,
  reports,
  onCreateReport,
  onDeleteReport,
  onExportReportsCsv,
}) {
  const [issueCategory, setIssueCategory] = useState('wrong_hours');
  const [accessibilityBarrier, setAccessibilityBarrier] = useState('none');
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [summary, setSummary] = useState('');
  const [referenceNote, setReferenceNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [privacyNotice, setPrivacyNotice] = useState('');

  const liveScan = useMemo(
    () => scanSensitiveInput(`${summary} ${referenceNote}`),
    [summary, referenceNote],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateIssueReportInput({
      targetId: selectedTargetId,
      issueCategory,
      accessibilityBarrier,
      observedDate,
      summary,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      return;
    }

    setFieldErrors({});
    const target = targetOptions.find((t) => t.id === selectedTargetId);
    const created = onCreateReport({
      targetId: selectedTargetId,
      targetTitle: target?.title || 'Unspecified listing',
      targetSourceUrl: target?.sourceUrl || '',
      issueCategory,
      accessibilityBarrier,
      observedDate,
      summary,
      referenceNote,
    });

    if (created.redactedCount > 0) {
      setPrivacyNotice(
        `Detected and masked sensitive data (${created.redactedCategories.join(', ')}) before saving locally. Nothing was transmitted externally.`,
      );
    } else {
      setPrivacyNotice(
        'Saved locally as a draft report only. No government department or veterinary officer was contacted.',
      );
    }
    setSummary('');
    setReferenceNote('');
  };

  return (
    <>
      <h2>Report Inaccurate or Inaccessible Service Information</h2>
      <div className="svc-callout svc-callout--neutral" role="note">
        <strong>Local draft only — NOT submitted to any authority</strong>
        <p>
          Civic Help Setu does not have an official government submission integration here. Use this
          form to prepare a privacy-scrubbed report draft (including digital or physical
          accessibility barriers), export it, and share it through your State/District Animal
          Husbandry Department’s official grievance portal.
        </p>
      </div>

      <form className="svc-form-card" onSubmit={handleSubmit} noValidate>
        <div className="svc-form-grid">
          <div className="svc-field">
            <label htmlFor="svc-rpt-target">Listing with inaccurate or inaccessible info</label>
            <select
              id="svc-rpt-target"
              value={selectedTargetId}
              aria-invalid={Boolean(fieldErrors.targetId)}
              aria-describedby={fieldErrors.targetId ? 'svc-rpt-target-err' : undefined}
              onChange={(e) => onSelectTargetId(e.target.value)}
            >
              <option value="">Choose a facility, drive, or emergency channel</option>
              {targetOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.group}: {opt.title}
                </option>
              ))}
            </select>
            {fieldErrors.targetId && (
              <p id="svc-rpt-target-err" className="svc-field-error" role="alert">
                {fieldErrors.targetId}
              </p>
            )}
          </div>

          <div className="svc-field">
            <label htmlFor="svc-rpt-category">Issue type</label>
            <select
              id="svc-rpt-category"
              value={issueCategory}
              aria-invalid={Boolean(fieldErrors.issueCategory)}
              onChange={(e) => setIssueCategory(e.target.value)}
            >
              {REPORT_ISSUE_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="svc-field">
            <label htmlFor="svc-rpt-barrier">Accessibility barrier (optional)</label>
            <select
              id="svc-rpt-barrier"
              value={accessibilityBarrier}
              onChange={(e) => setAccessibilityBarrier(e.target.value)}
            >
              {ACCESSIBILITY_BARRIER_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="svc-field">
            <label htmlFor="svc-rpt-date">Date observed (YYYY-MM-DD)</label>
            <input
              id="svc-rpt-date"
              type="date"
              value={observedDate}
              aria-invalid={Boolean(fieldErrors.observedDate)}
              aria-describedby={fieldErrors.observedDate ? 'svc-rpt-date-err' : undefined}
              onChange={(e) => setObservedDate(e.target.value)}
            />
            {fieldErrors.observedDate && (
              <p id="svc-rpt-date-err" className="svc-field-error" role="alert">
                {fieldErrors.observedDate}
              </p>
            )}
          </div>
        </div>

        <div className="svc-field" style={{ marginBottom: '0.8rem' }}>
          <label htmlFor="svc-rpt-summary">What was inaccurate or inaccessible?</label>
          <textarea
            id="svc-rpt-summary"
            value={summary}
            maxLength={600}
            placeholder="Example: Published PDF on mobile is scanned without text and OPD hours board lists morning shift only."
            aria-invalid={Boolean(fieldErrors.summary)}
            aria-describedby={
              fieldErrors.summary ? 'svc-rpt-summary-err svc-rpt-summary-hint' : 'svc-rpt-summary-hint'
            }
            onChange={(e) => setSummary(e.target.value)}
          />
          <p id="svc-rpt-summary-hint" className="svc-field-hint">
            15–600 characters. Do not enter personal phone numbers, emails, Aadhaar, PAN, or OTPs.
          </p>
          {fieldErrors.summary && (
            <p id="svc-rpt-summary-err" className="svc-field-error" role="alert">
              {fieldErrors.summary}
            </p>
          )}
        </div>

        <div className="svc-field" style={{ marginBottom: '0.8rem' }}>
          <label htmlFor="svc-rpt-ref">
            Optional circular/reference code (auto-masked before local save)
          </label>
          <input
            id="svc-rpt-ref"
            type="text"
            value={referenceNote}
            placeholder="Example: AHD/CAMP/2026-4821"
            onChange={(e) => setReferenceNote(e.target.value)}
          />
        </div>

        {liveScan.detected && (
          <div className="svc-callout svc-callout--warn" role="alert">
            <strong>Sensitive pattern detected ({liveScan.categories.join(', ')}):</strong> remove
            personal details if possible. Any remaining matches will be masked automatically before
            saving.
          </div>
        )}

        <div className="svc-card-actions">
          <button type="submit" className="svc-btn svc-btn--primary">
            Save local report draft
          </button>
          <button
            type="button"
            className="svc-btn"
            disabled={reports.length === 0}
            onClick={onExportReportsCsv}
          >
            Export drafts as CSV (formula-safe)
          </button>
        </div>

        {privacyNotice && (
          <p className="svc-callout svc-callout--privacy" role="status">
            {privacyNotice}
          </p>
        )}
      </form>

      <h3>Saved Local Report Drafts ({reports.length})</h3>
      {reports.length === 0 ? (
        <div className="svc-state-box" role="status">
          <p style={{ margin: 0 }}>No report drafts saved locally yet.</p>
        </div>
      ) : (
        <ul className="svc-card-list">
          {reports.map((rpt) => (
            <li key={rpt.id} className="svc-card">
              <div className="svc-badges">
                <span className="svc-badge svc-badge--draft">Local Draft (Not Submitted)</span>
                <span className="svc-badge">{rpt.issueCategoryLabel}</span>
                {rpt.accessibilityBarrier !== 'none' && (
                  <span className="svc-badge svc-badge--warn">
                    Accessibility: {rpt.accessibilityBarrierLabel}
                  </span>
                )}
              </div>
              <h3>{rpt.targetTitle}</h3>
              <p style={{ margin: '0.25rem 0' }}>{rpt.summary}</p>
              <p className="svc-source-line">
                Observed: <time dateTime={rpt.observedDate}>{rpt.observedDate}</time>
                {rpt.referenceMasked ? ` · Masked ref: ${rpt.referenceMasked}` : ''}
                {rpt.redactedCount > 0 ? ` · ${rpt.redactedCount} sensitive item(s) redacted` : ''}
              </p>
              <div className="svc-card-actions">
                <button
                  type="button"
                  className="svc-btn svc-btn--danger"
                  onClick={() => onDeleteReport(rpt.id)}
                >
                  Delete draft
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ChecklistAndDocsPanel({
  completedChecklistIds,
  onToggleChecklist,
  references,
  onAddReference,
  onDeleteReference,
  referenceDate,
  selectedFacility,
  onExportMarkdown,
  onExportJson,
  onCopySummary,
  onPrint,
  onClearAll,
}) {
  const [referenceCode, setReferenceCode] = useState('');
  const [officeName, setOfficeName] = useState('');
  const [channel, setChannel] = useState('');
  const [recordedDate, setRecordedDate] = useState(referenceDate);
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [refStatus, setRefStatus] = useState('');

  const progress = useMemo(
    () => computeChecklistProgress(completedChecklistIds),
    [completedChecklistIds],
  );

  const handleAddRef = (event) => {
    event.preventDefault();
    const validation = validateReferenceTrackerInput({
      referenceCode,
      officeName,
      recordedDate,
    });
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      return;
    }
    setFieldErrors({});
    const entry = onAddReference({
      linkedFacilityId: selectedFacility?.id || '',
      referenceCode,
      officeName,
      channel,
      recordedDate,
      note,
    });
    setReferenceCode('');
    setNote('');
    setRefStatus(
      entry.redactionCount > 0
        ? `Saved masked reference ${entry.referenceMasked} (${entry.redactionCount} sensitive pattern(s) redacted).`
        : `Saved masked reference ${entry.referenceMasked} locally.`,
    );
  };

  return (
    <>
      <h2>Steps, Required Documents &amp; Local Checklist</h2>

      <h3>Plain-language 6-step citizen workflow</h3>
      <ol className="svc-card-list" style={{ counterReset: 'none' }}>
        {CITIZEN_STEPS.map((item) => (
          <li key={item.step} className="svc-card">
            <h3 style={{ marginTop: 0 }}>
              Step {item.step}: {item.title}
            </h3>
            <p style={{ margin: 0 }}>{item.detail}</p>
          </li>
        ))}
      </ol>

      <h3 style={{ marginTop: '1.35rem' }}>Documents &amp; references to verify</h3>
      <ul className="svc-card-list">
        {DOCUMENT_GUIDE_ITEMS.map((doc) => (
          <li key={doc.id} className="svc-card">
            <div className="svc-badges">
              <span className="svc-badge svc-badge--official">{doc.requirementLabel}</span>
            </div>
            <h4 style={{ margin: '0.2rem 0' }}>{doc.title}</h4>
            <p style={{ margin: '0.2rem 0' }}>{doc.description}</p>
            <SourceCitation
              sourceName={doc.sourceName}
              sourceUrl={doc.sourceUrl}
              jurisdiction={doc.jurisdiction}
              lastVerifiedDate={doc.lastVerifiedDate}
            />
          </li>
        ))}
      </ul>

      <h3 style={{ marginTop: '1.35rem' }}>
        Preparation checklist ({progress.completed}/{progress.total} · {progress.percent}%)
      </h3>
      <div
        className="svc-progress-bar"
        role="progressbar"
        aria-label="Preparation checklist progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
      >
        <div className="svc-progress-fill" style={{ width: `${progress.percent}%` }} />
      </div>

      <ul className="svc-checklist">
        {PREPARATION_CHECKLIST_ITEMS.map((item) => {
          const checked = completedChecklistIds.includes(item.id);
          return (
            <li key={item.id} className="svc-checklist-item">
              <label>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleChecklist(item.id)}
                />
                <span>
                  <strong>
                    Step {item.step}: {item.label}
                  </strong>
                  <br />
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary, #475569)' }}>
                    {item.hint}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <h3 style={{ marginTop: '1.35rem' }}>Masked acknowledgement / reference tracker</h3>
      <p>
        Track your own enquiry reference labels locally. Raw codes are automatically masked (keep
        original slips securely offline).
      </p>

      <form className="svc-form-card" onSubmit={handleAddRef} noValidate>
        <div className="svc-form-grid">
          <div className="svc-field">
            <label htmlFor="svc-ref-code">Reference code (masked on save)</label>
            <input
              id="svc-ref-code"
              type="text"
              value={referenceCode}
              placeholder="Example: AHD/OPD/2026-4821"
              aria-invalid={Boolean(fieldErrors.referenceCode)}
              onChange={(e) => setReferenceCode(e.target.value)}
            />
            {fieldErrors.referenceCode && (
              <p className="svc-field-error" role="alert">
                {fieldErrors.referenceCode}
              </p>
            )}
          </div>
          <div className="svc-field">
            <label htmlFor="svc-ref-office">Office or facility name</label>
            <input
              id="svc-ref-office"
              type="text"
              value={officeName}
              placeholder="District Veterinary Office"
              aria-invalid={Boolean(fieldErrors.officeName)}
              onChange={(e) => setOfficeName(e.target.value)}
            />
            {fieldErrors.officeName && (
              <p className="svc-field-error" role="alert">
                {fieldErrors.officeName}
              </p>
            )}
          </div>
          <div className="svc-field">
            <label htmlFor="svc-ref-channel">Channel used (optional)</label>
            <input
              id="svc-ref-channel"
              type="text"
              value={channel}
              placeholder="Hospital desk, 1962, or state portal"
              onChange={(e) => setChannel(e.target.value)}
            />
          </div>
          <div className="svc-field">
            <label htmlFor="svc-ref-date">Date recorded</label>
            <input
              id="svc-ref-date"
              type="date"
              value={recordedDate}
              aria-invalid={Boolean(fieldErrors.recordedDate)}
              onChange={(e) => setRecordedDate(e.target.value)}
            />
            {fieldErrors.recordedDate && (
              <p className="svc-field-error" role="alert">
                {fieldErrors.recordedDate}
              </p>
            )}
          </div>
        </div>
        <div className="svc-field" style={{ marginBottom: '0.75rem' }}>
          <label htmlFor="svc-ref-note">Follow-up note (optional, PII redacted)</label>
          <input
            id="svc-ref-note"
            type="text"
            value={note}
            placeholder="Ask about next vaccination round date"
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <button type="submit" className="svc-btn svc-btn--primary">
          Add masked reference
        </button>
        {refStatus && (
          <p className="svc-source-line" role="status">
            {refStatus}
          </p>
        )}
      </form>

      {references.length > 0 && (
        <ul className="svc-card-list" style={{ marginBottom: '1rem' }}>
          {references.map((item) => (
            <li key={item.id} className="svc-card">
              <strong>{item.referenceMasked}</strong> · {item.officeName} ·{' '}
              <time dateTime={item.recordedDate}>{item.recordedDate}</time>
              <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>
                Channel: {item.channel}
                {item.note ? ` · Note: ${item.note}` : ''}
              </p>
              <button
                type="button"
                className="svc-btn svc-btn--danger"
                onClick={() => onDeleteReference(item.id)}
              >
                Remove reference
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="svc-form-card">
        <h3 style={{ marginTop: 0 }}>Export, print, or clear local workspace</h3>
        <div className="svc-card-actions">
          <button type="button" className="svc-btn svc-btn--primary" onClick={onExportMarkdown}>
            Download Markdown checklist
          </button>
          <button type="button" className="svc-btn" onClick={onExportJson}>
            Download JSON snapshot
          </button>
          <button type="button" className="svc-btn" onClick={onCopySummary}>
            Copy summary
          </button>
          <button type="button" className="svc-btn" onClick={onPrint}>
            Print page
          </button>
          <button type="button" className="svc-btn svc-btn--danger" onClick={onClearAll}>
            Clear all local data
          </button>
        </div>
      </div>
    </>
  );
}
