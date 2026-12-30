import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIER_LABELS,
  ESCALATION_LADDER,
  FACILITY_TYPES,
  FOLLOW_UP_STATUS_MEANINGS,
  GLOSSARY_TERMS,
  GUIDE_METADATA,
  ILLUSTRATIVE_SAMPLE_ENTRIES,
  INCIDENT_CATEGORIES,
  INTERNAL_CROSS_LINKS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildEvidenceChecklist,
  buildFollowUpMilestones,
  buildRedactedJsonExport,
  buildRedactedTextExport,
  buildRulesMatrix,
  buildSafeCsvExport,
  createSafeIncidentEntry,
  filterOfficialSources,
  getScheduleICategories,
  summarizeSourceHealth,
} from './engine.js';
import { redactSensitiveText } from './privacy.js';
import {
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  INCIDENT_STATUSES,
} from './schema.js';

const STATUS_BADGE_MAP = Object.freeze({
  verified: { code: '[VERIFIED]', cls: 'bmw-badge--verified' },
  outdated: { code: '[OUTDATED]', cls: 'bmw-badge--outdated' },
  incomplete: { code: '[INCOMPLETE]', cls: 'bmw-badge--incomplete' },
  conflicting: { code: '[CONFLICT]', cls: 'bmw-badge--conflicting' },
  unavailable: { code: '[UNAVAILABLE]', cls: 'bmw-badge--unavailable' },
});

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function StatusBadge({ status }) {
  const meta = STATUS_BADGE_MAP[status] || STATUS_BADGE_MAP.incomplete;
  return <span className={`bmw-badge ${meta.cls}`}>{meta.code}</span>;
}

export function ProvenanceBox({
  authority,
  geography,
  sourceUrl,
  lastVerifiedAt,
  ruleVersion,
  status = 'verified',
}) {
  return (
    <div className="bmw-provenance" role="note" aria-label="Source provenance">
      <div className="bmw-provenance__row">
        <StatusBadge status={status} />
        <strong>{authority}</strong>
      </div>
      <div className="bmw-provenance__meta">
        <span>Jurisdiction: {geography}</span>
        <span>Last verified: {lastVerifiedAt || 'Not available'}</span>
        <span>Rule version: {ruleVersion}</span>
      </div>
      {sourceUrl ? (
        <a
          className="bmw-ext-link"
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official source ({new URL(sourceUrl).hostname})
        </a>
      ) : (
        <span className="bmw-muted">No verified official URL currently available.</span>
      )}
    </div>
  );
}

export function RouteAndSafetyPanel({
  stateCode,
  onStateCodeChange,
  facilityTypeId,
  onFacilityTypeChange,
  incidentTypeId,
  onIncidentTypeChange,
  route,
  onGoToTab,
}) {
  return (
    <div className="bmw-stack">
      <section className="bmw-card" aria-labelledby="bmw-routing-heading">
        <h2 id="bmw-routing-heading">Identify the Competent Pollution-Control Authority</h2>
        <p className="bmw-muted">
          Choose the State/UT, suspected facility or dump location, and issue category to see the
          primary statutory authority and official channels. No data leaves your browser.
        </p>

        <div className="bmw-form-grid">
          <div className="bmw-field">
            <label htmlFor="bmw-state-select">State / Union Territory</label>
            <select
              id="bmw-state-select"
              value={stateCode}
              onChange={(e) => onStateCodeChange(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((profile) => (
                <option key={profile.stateCode} value={profile.stateCode}>
                  {profile.stateName} ({profile.authorityShort})
                </option>
              ))}
            </select>
          </div>

          <div className="bmw-field">
            <label htmlFor="bmw-facility-select">Facility / Location Type</label>
            <select
              id="bmw-facility-select"
              value={facilityTypeId}
              onChange={(e) => onFacilityTypeChange(e.target.value)}
            >
              {FACILITY_TYPES.map((facility) => (
                <option key={facility.id} value={facility.id}>
                  {facility.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bmw-field">
            <label htmlFor="bmw-incident-select">Suspected Mishandling Category</label>
            <select
              id="bmw-incident-select"
              value={incidentTypeId}
              onChange={(e) => onIncidentTypeChange(e.target.value)}
            >
              {INCIDENT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {route.urgentSafetyWarning && (
        <div className="bmw-alert bmw-alert--danger" role="alert">
          <strong>[URGENT SAFETY] Physical Exposure or Fire/Smoke Hazard</strong>
          <p>
            Do not handle sharps, open dumped bags, or stand near incinerator smoke. Keep bystanders
            away and seek emergency medical care immediately for any needlestick injury or chemical
            exposure. Civic Help Setu is NOT an emergency dispatch service.
          </p>
        </div>
      )}

      {route.dataWarnings.map((warning, idx) => (
        <div key={idx} className="bmw-alert bmw-alert--warning" role="status">
          <strong>Data Transparency Notice</strong>
          <p>{warning}</p>
        </div>
      ))}

      <section className="bmw-card bmw-route-result" aria-labelledby="bmw-result-heading">
        <div className="bmw-row-between">
          <h3 id="bmw-result-heading">Primary Prescribed Authority</h3>
          <StatusBadge status={route.jurisdiction.effectiveStatus} />
        </div>
        <p className="bmw-highlight-title">{route.primaryAuthority}</p>
        <p className="bmw-muted">{route.primaryAuthorityNote}</p>
        <p>{route.incident.recommendedFirstAction}</p>
        <p className="bmw-alert bmw-alert--warning">
          Describe what you personally observed and mark unconfirmed details as suspected. Do not
          present an allegation as an official finding or include patient or medical identifiers.
        </p>

        <dl className="bmw-dl">
          <div>
            <dt>Applicable Rule Reference</dt>
            <dd>{route.incident.ruleRef}</dd>
          </div>
          <div>
            <dt>Facility Responsibility</dt>
            <dd>{route.facility.primaryResponsibility}</dd>
          </div>
          <div>
            <dt>District / Regional Routing</dt>
            <dd>{route.jurisdiction.districtOfficeNote}</dd>
          </div>
          <div>
            <dt>Municipal / Local Containment</dt>
            <dd>{route.municipalChannelNote}</dd>
          </div>
          <div>
            <dt>Citizen Complaint Fee &amp; SLA</dt>
            <dd>{route.jurisdiction.feeAndSlaNote}</dd>
          </div>
          <div>
            <dt>RTI / Public Record Note</dt>
            <dd>{route.jurisdiction.rtiNote}</dd>
          </div>
          <div>
            <dt>Live Portal Status Integration</dt>
            <dd>Not available — check your acknowledgement directly on the official board portal.</dd>
          </div>
        </dl>

        {route.overlappingAuthorities.length > 0 && (
          <section className="bmw-overlap-panel" aria-labelledby="bmw-overlap-heading">
            <h4 id="bmw-overlap-heading">Other Relevant Authority Channels</h4>
            <ul>
              {route.overlappingAuthorities.map((authority) => (
                <li key={authority.id}>
                  <strong>{authority.title}.</strong> {authority.role}{' '}
                  {authority.source?.safeUrl && (
                    <a
                      className="bmw-ext-link"
                      href={authority.source.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official source ({authority.source.authority}; verified{' '}
                      {authority.source.lastVerifiedAt})
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="bmw-action-row">
          {route.authorityPortalUrl && (
            <a
              className="bmw-btn bmw-btn--primary"
              href={route.authorityPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open {route.jurisdiction.authorityShort} Official Portal
            </a>
          )}
          <a
            className="bmw-btn bmw-btn--secondary"
            href="https://pgportal.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
          >
            CPGRAMS Escalation Portal
          </a>
          <button
            type="button"
            className="bmw-btn bmw-btn--secondary"
            onClick={() => onGoToTab('evidence')}
          >
            Go to Evidence &amp; Privacy Checklist
          </button>
        </div>

        {route.linkedSources[0] && (
          <ProvenanceBox
            authority={route.linkedSources[0].authority}
            geography={route.linkedSources[0].geography}
            sourceUrl={route.linkedSources[0].safeUrl}
            lastVerifiedAt={route.linkedSources[0].lastVerifiedAt}
            ruleVersion={route.linkedSources[0].ruleVersion}
            status={route.linkedSources[0].effectiveStatus}
          />
        )}
      </section>
    </div>
  );
}

export function SegregationAndRulesPanel({ referenceDate = DEFAULT_REFERENCE_DATE }) {
  const categories = useMemo(() => getScheduleICategories(), []);
  const rules = useMemo(() => buildRulesMatrix(referenceDate), [referenceDate]);

  return (
    <div className="bmw-stack">
      <section className="bmw-card" aria-labelledby="bmw-sched-heading">
        <h2 id="bmw-sched-heading">Schedule I Colour-Coded Biomedical Waste Categories</h2>
        <p className="bmw-muted">
          Plain-language reference from Bio-Medical Waste Management Rules, 2016 (Rule 8 &amp;
          Schedule I). Use this to describe visibly observed waste objectively — never open or sort
          discarded bags yourself.
        </p>

        <div className="bmw-grid-2">
          {categories.map((cat) => (
            <article key={cat.id} className={`bmw-cat-card bmw-cat-card--${cat.id}`}>
              <div className="bmw-row-between">
                <span className="bmw-cat-pill">[{cat.colorCode}]</span>
                <span className="bmw-muted">
                  Verified: {cat.source?.lastVerifiedAt || 'Check source'}
                </span>
              </div>
              <h3>{cat.name}</h3>
              <p>
                <strong>Typical items:</strong> {cat.examples}
              </p>
              <p>
                <strong>Required treatment:</strong> {cat.treatment}
              </p>
              <p>
                <strong>Storage rule:</strong> {cat.storageLimit}
              </p>
              <p className="bmw-cat-flag">
                <strong>Compliance red flag:</strong> {cat.redFlag}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="bmw-card" aria-labelledby="bmw-rules-heading">
        <h2 id="bmw-rules-heading">Rules, Fees, and Statutory Deadlines (Official Links)</h2>
        <p className="bmw-muted">
          Every rule, penalty range, and deadline links to an official HTTPS source. Missing or
          non-uniform state fees/SLAs are explicitly marked <code>[INCOMPLETE]</code> rather than
          estimated.
        </p>

        <div className="bmw-table-wrap">
          <table className="bmw-table">
            <thead>
              <tr>
                <th scope="col">Rule / Requirement</th>
                <th scope="col">Statutory Value / Limit</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Status &amp; Verified Date</th>
                <th scope="col">Official Source</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.topic}</strong>
                    <div className="bmw-muted">{item.note}</div>
                  </td>
                  <td>{item.value}</td>
                  <td>{item.jurisdiction}</td>
                  <td>
                    <StatusBadge status={item.effectiveStatus} />
                    <div className="bmw-muted">{item.lastVerifiedAt || 'Not available'}</div>
                  </td>
                  <td>
                    {item.source?.safeUrl ? (
                      <a
                        className="bmw-ext-link"
                        href={item.source.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.source.authority}
                      </a>
                    ) : (
                      <span className="bmw-muted">Unavailable</span>
                    )}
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

export function EvidenceAndPrivacyPanel({
  incidentTypeId,
  facilityTypeId,
  checkedEvidence,
  onToggleEvidence,
  onClearEvidence,
}) {
  const checklist = useMemo(
    () => buildEvidenceChecklist({ incidentTypeId, facilityTypeId }),
    [incidentTypeId, facilityTypeId],
  );
  const [rawNote, setRawNote] = useState('');
  const [copiedNotice, setCopiedNotice] = useState('');

  const redactionPreview = useMemo(() => redactSensitiveText(rawNote), [rawNote]);
  const completedCount = checklist.filter((item) => checkedEvidence.includes(item.id)).length;

  const handleCopyRedacted = async () => {
    setCopiedNotice('');
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(redactionPreview.sanitized);
        setCopiedNotice('Redacted factual note copied to clipboard.');
      } else {
        setCopiedNotice('Copy unavailable in this browser — select the redacted preview text.');
      }
    } catch {
      setCopiedNotice('Clipboard permission denied — select and copy the redacted text manually.');
    }
  };

  return (
    <div className="bmw-stack">
      <section className="bmw-card" aria-labelledby="bmw-checklist-heading">
        <div className="bmw-row-between">
          <h2 id="bmw-checklist-heading">Adaptive Evidence &amp; Safety Checklist</h2>
          <span className="bmw-meta-pill">
            {completedCount} / {checklist.length} checked
          </span>
        </div>
        <p className="bmw-muted">
          Tailored to your selected facility and incident type. This tool does NOT accept file or
          photo uploads — keep original photographs offline and redact all patient identities first.
        </p>

        <ul className="bmw-checklist">
          {checklist.map((item) => {
            const checked = checkedEvidence.includes(item.id);
            return (
              <li key={item.id} className="bmw-checklist__item">
                <label className="bmw-checkbox-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleEvidence(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>{' '}
                    {item.required && <span className="bmw-tag-req">[Required]</span>}
                    <span className="bmw-checklist__note">{item.privacyNote}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="bmw-action-row">
          <button type="button" className="bmw-btn bmw-btn--secondary" onClick={onClearEvidence}>
            Clear checklist
          </button>
        </div>
      </section>

      <section className="bmw-card" aria-labelledby="bmw-redactor-heading">
        <h2 id="bmw-redactor-heading">Patient-Identity Redaction Scratchpad (Local Only)</h2>
        <p className="bmw-muted">
          Paste draft complaint text below to preview automatic masking of patient IDs (UHID, MRN,
          IPD/OPD, ward/bed), bar-code manifests, Aadhaar, PAN, phones, emails, high-precision GPS
          (5+ decimals), and labeled names before copying to an official SPCB/PCC portal.
        </p>

        <div className="bmw-field">
          <label htmlFor="bmw-redactor-input">Draft complaint text (never transmitted)</label>
          <textarea
            id="bmw-redactor-input"
            rows={4}
            value={rawNote}
            onChange={(e) => {
              setRawNote(e.target.value);
              setCopiedNotice('');
            }}
            placeholder="Example: Yellow bags observed outside rear gate on 2026-12-22; Patient: Sample Name, UHID: HOSP-9988, Ward 4B..."
          />
        </div>

        {redactionPreview.redactedCount > 0 && (
          <div className="bmw-alert bmw-alert--warning" role="status">
            <strong>
              Masked {redactionPreview.redactedCount} sensitive pattern(s) before export:
            </strong>{' '}
            {redactionPreview.findings.map((f) => f.label).join('; ')}.
          </div>
        )}

        <div className="bmw-field">
          <label htmlFor="bmw-redactor-output">Redacted preview (safe to copy)</label>
          <textarea
            id="bmw-redactor-output"
            rows={4}
            readOnly
            value={redactionPreview.sanitized}
            placeholder="Your redacted text preview will appear here."
          />
        </div>

        <div className="bmw-action-row">
          <button
            type="button"
            className="bmw-btn bmw-btn--primary"
            disabled={!redactionPreview.sanitized}
            onClick={handleCopyRedacted}
          >
            Copy redacted text
          </button>
          <button
            type="button"
            className="bmw-btn bmw-btn--secondary"
            disabled={!rawNote}
            onClick={() => {
              setRawNote('');
              setCopiedNotice('');
            }}
          >
            Clear scratchpad
          </button>
        </div>
        {copiedNotice && (
          <p className="bmw-success-msg" role="status">
            {copiedNotice}
          </p>
        )}
      </section>
    </div>
  );
}

export function IncidentLogPanel({
  stateCode,
  incidentTypeId,
  facilityTypeId,
  route,
  entries,
  onAddEntry,
  onDeleteEntry,
  onLoadSample,
  emptyTitle,
  emptyMessage,
}) {
  const [maskedRef, setMaskedRef] = useState('');
  const [observedDate, setObservedDate] = useState(DEFAULT_REFERENCE_DATE);
  const [followUpDate, setFollowUpDate] = useState('');
  const [districtLabel, setDistrictLabel] = useState('');
  const [statusId, setStatusId] = useState('preparing_notes');
  const [shortSummary, setShortSummary] = useState('');
  const [redactedNotes, setRedactedNotes] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [feedback, setFeedback] = useState('');

  const milestoneResult = useMemo(
    () => buildFollowUpMilestones(observedDate),
    [observedDate],
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormErrors([]);
    setFeedback('');

    const result = createSafeIncidentEntry({
      maskedRef,
      stateCode,
      incidentTypeId,
      facilityTypeId,
      statusId,
      observedDate,
      followUpDate,
      districtLabel,
      shortSummary,
      redactedNotes,
    });

    if (!result.valid) {
      setFormErrors(result.errors);
      return;
    }

    onAddEntry(result.entry);
    setMaskedRef('');
    setDistrictLabel('');
    setFollowUpDate('');
    setShortSummary('');
    setRedactedNotes('');
    setFeedback(
      result.redactedCount > 0
        ? `Saved locally with ${result.redactedCount} sensitive item(s) automatically redacted.`
        : `Saved ${result.entry.maskedRef} locally.`,
    );
  };

  return (
    <div className="bmw-stack">
      <section className="bmw-card" aria-labelledby="bmw-log-form-heading">
        <h2 id="bmw-log-form-heading">Privacy-Safe Local Incident Log</h2>
        <p className="bmw-muted">
          Keep personal, non-transmitted follow-up notes using a masked reference (no Aadhaar, PAN,
          phone, UHID, MRN, or patient names). Entries are never marked officially confirmed without
          a live government integration.
        </p>

        <form className="bmw-stack-sm" onSubmit={handleSubmit} noValidate>
          <div className="bmw-form-grid">
            <div className="bmw-field">
              <label htmlFor="bmw-masked-ref">Masked Reference ID *</label>
              <input
                id="bmw-masked-ref"
                type="text"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="BMW-MH-2026-014"
                required
              />
            </div>

            <div className="bmw-field">
              <label htmlFor="bmw-observed-date">Observed Date (YYYY-MM-DD) *</label>
              <input
                id="bmw-observed-date"
                type="date"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
                required
              />
            </div>

            <div className="bmw-field">
              <label htmlFor="bmw-followup-date">Personal Follow-Up Date (Optional)</label>
              <input
                id="bmw-followup-date"
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>

            <div className="bmw-field">
              <label htmlFor="bmw-district">City / District / Public Ward</label>
              <input
                id="bmw-district"
                type="text"
                value={districtLabel}
                onChange={(e) => setDistrictLabel(e.target.value)}
                placeholder="e.g., Ward 12 Public Area"
              />
            </div>

            <div className="bmw-field">
              <label htmlFor="bmw-status-select">Local Tracking Status</label>
              <select
                id="bmw-status-select"
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
              >
                {INCIDENT_STATUSES.map((st) => {
                  const found = FOLLOW_UP_STATUS_MEANINGS.find((m) => m.id === st);
                  return (
                    <option key={st} value={st}>
                      {found ? found.label : st}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="bmw-field">
            <label htmlFor="bmw-short-summary">Short Factual Summary (min 8 chars) *</label>
            <input
              id="bmw-short-summary"
              type="text"
              value={shortSummary}
              onChange={(e) => setShortSummary(e.target.value)}
              placeholder="e.g., Unlabelled red tubing bags left beside open street bin"
              required
            />
          </div>

          <div className="bmw-field">
            <label htmlFor="bmw-notes">Additional Notes (auto-redacted, optional)</label>
            <textarea
              id="bmw-notes"
              rows={3}
              value={redactedNotes}
              onChange={(e) => setRedactedNotes(e.target.value)}
              placeholder="Objective observations only — no patient faces, UHID/MRN, or named staff."
            />
          </div>

          {formErrors.length > 0 && (
            <div className="bmw-alert bmw-alert--danger" role="alert">
              <strong>Please correct the following:</strong>
              <ul>
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {feedback && (
            <p className="bmw-success-msg" role="status">
              {feedback}
            </p>
          )}

          <div className="bmw-action-row">
            <button type="submit" className="bmw-btn bmw-btn--primary">
              Add local note
            </button>
            <button
              type="button"
              className="bmw-btn bmw-btn--secondary"
              onClick={() => onLoadSample(ILLUSTRATIVE_SAMPLE_ENTRIES[0])}
            >
              Load illustrative example
            </button>
          </div>
        </form>
      </section>

      {milestoneResult.valid && (
        <section className="bmw-card" aria-labelledby="bmw-milestones-heading">
          <h3 id="bmw-milestones-heading">Non-Binding Personal Follow-Up Reminders</h3>
          <p className="bmw-muted">{milestoneResult.disclaimer}</p>
          <ul className="bmw-milestone-list">
            {milestoneResult.milestones.map((ms) => (
              <li key={ms.id}>
                <strong>{ms.targetDate}</strong> (+{ms.offsetDays}d): {ms.label}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bmw-card" aria-labelledby="bmw-entries-heading">
        <div className="bmw-row-between">
          <h3 id="bmw-entries-heading">Saved Local Notes ({entries.length})</h3>
          {entries.length > 0 && (
            <div className="bmw-action-row">
              <button
                type="button"
                className="bmw-btn bmw-btn--secondary"
                onClick={() =>
                  triggerDownload(
                    'bmw-complaint-summary.txt',
                    buildRedactedTextExport({ entries, route }),
                    'text/plain;charset=utf-8',
                  )
                }
              >
                Export .txt
              </button>
              <button
                type="button"
                className="bmw-btn bmw-btn--secondary"
                onClick={() =>
                  triggerDownload(
                    'bmw-complaint-summary.json',
                    buildRedactedJsonExport(entries),
                    'application/json;charset=utf-8',
                  )
                }
              >
                Export .json
              </button>
              <button
                type="button"
                className="bmw-btn bmw-btn--secondary"
                onClick={() =>
                  triggerDownload(
                    'bmw-complaint-summary.csv',
                    buildSafeCsvExport(entries),
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Export .csv
              </button>
            </div>
          )}
        </div>

        {entries.length === 0 ? (
          <EmptyState
            compact
            title={emptyTitle}
            message={emptyMessage}
            actionLabel="Load illustrative example"
            onAction={() => onLoadSample(ILLUSTRATIVE_SAMPLE_ENTRIES[0])}
          />
        ) : (
          <ul className="bmw-entry-list">
            {entries.map((item) => (
              <li key={item.id} className="bmw-entry-card">
                <div className="bmw-row-between">
                  <div>
                    <strong>{item.maskedRef}</strong>{' '}
                    <span className="bmw-meta-pill">{item.stateCode}</span>{' '}
                    {item.isIllustrativeSample && (
                      <span className="bmw-badge bmw-badge--unavailable">
                        [ILLUSTRATIVE SAMPLE]
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="bmw-btn bmw-btn--danger-outline"
                    onClick={() => onDeleteEntry(item.id)}
                    aria-label={`Remove ${item.maskedRef}`}
                  >
                    Remove
                  </button>
                </div>
                <p>{item.shortSummary}</p>
                {item.redactedNotes && <p className="bmw-muted">{item.redactedNotes}</p>}
                <div className="bmw-provenance__meta">
                  <span>Observed: {item.observedDate}</span>
                  <span>Follow-up: {item.followUpDate || 'Not set'}</span>
                  <span>Status: {item.statusId}</span>
                  <span>Official status: Not integrated</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function EscalationAndGlossaryPanel() {
  return (
    <div className="bmw-stack">
      <section className="bmw-card" aria-labelledby="bmw-escalation-heading">
        <h2 id="bmw-escalation-heading">Safe Follow-Up &amp; Escalation Steps</h2>
        <p className="bmw-muted">
          Follow these official channels in sequence. Keep copies of submission dates and masked
          acknowledgement references.
        </p>

        <ol className="bmw-escalation-list">
          {ESCALATION_LADDER.map((item) => (
              <li key={item.step} className="bmw-escalation-item">
                <div className="bmw-row-between">
                  <h3>
                    Step {item.step}: {item.title}
                  </h3>
                  <span className="bmw-tier-pill">
                    {AUTHORITY_TIER_LABELS[item.tier] || item.tier}
                  </span>
                </div>
                <p>
                  <strong>Authority:</strong> {item.actor}
                </p>
                <p>{item.action}</p>
                <p className="bmw-muted">{item.note}</p>
                <a
                  className="bmw-ext-link"
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open official channel ({new URL(item.sourceUrl).hostname})
                </a>
              </li>
            ))}
        </ol>
      </section>

      <section className="bmw-card" aria-labelledby="bmw-crosslinks-heading">
        <h2 id="bmw-crosslinks-heading">Related Civic Help Setu Tools</h2>
        <div className="bmw-grid-2">
          {INTERNAL_CROSS_LINKS.map((link) => (
            <div key={link.to} className="bmw-crosslink-card">
              <Link to={link.to} className="bmw-crosslink-title">
                {link.label}
              </Link>
              <p className="bmw-muted">{link.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bmw-card" aria-labelledby="bmw-glossary-heading">
        <h2 id="bmw-glossary-heading">Plain-Language Glossary</h2>
        <dl className="bmw-dl bmw-dl--glossary">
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

export function SourcesDirectoryPanel({ referenceDate = DEFAULT_REFERENCE_DATE }) {
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const health = useMemo(
    () => summarizeSourceHealth(OFFICIAL_SOURCES, referenceDate),
    [referenceDate],
  );

  const filtered = useMemo(
    () =>
      filterOfficialSources({
        tier: tierFilter,
        status: statusFilter,
        query: searchQuery,
        referenceDate,
      }),
    [tierFilter, statusFilter, searchQuery, referenceDate],
  );

  return (
    <div className="bmw-stack">
      <section className="bmw-card" aria-labelledby="bmw-sources-heading">
        <h2 id="bmw-sources-heading">Official Source Registry &amp; Freshness Audit</h2>
        <p className="bmw-muted">
          Sources older than <strong>{GUIDE_METADATA.freshnessMaxDays} days</strong> from{' '}
          <code>{referenceDate}</code> are automatically flagged <code>[OUTDATED]</code>.
          Illustrative demo items are clearly separated from verified government references.
        </p>

        <div className="bmw-summary-grid" role="list" aria-label="Source freshness summary">
          <div className="bmw-summary-tile" role="listitem">
            <span className="bmw-summary-num">{health.total}</span>
            <span>Total</span>
          </div>
          <div className="bmw-summary-tile" role="listitem">
            <span className="bmw-summary-num">{health.verified}</span>
            <span>[VERIFIED]</span>
          </div>
          <div className="bmw-summary-tile" role="listitem">
            <span className="bmw-summary-num">{health.outdated}</span>
            <span>[OUTDATED]</span>
          </div>
          <div className="bmw-summary-tile" role="listitem">
            <span className="bmw-summary-num">{health.conflicting}</span>
            <span>[CONFLICT]</span>
          </div>
          <div className="bmw-summary-tile" role="listitem">
            <span className="bmw-summary-num">{health.incomplete}</span>
            <span>[INCOMPLETE]</span>
          </div>
          <div className="bmw-summary-tile" role="listitem">
            <span className="bmw-summary-num">{health.unavailable}</span>
            <span>[UNAVAILABLE]</span>
          </div>
        </div>

        <div className="bmw-form-grid">
          <div className="bmw-field">
            <label htmlFor="bmw-src-tier">Filter by tier</label>
            <select
              id="bmw-src-tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              <option value="central">Central</option>
              <option value="state">State / UT</option>
              <option value="district">District</option>
              <option value="local_body">Local body</option>
            </select>
          </div>
          <div className="bmw-field">
            <label htmlFor="bmw-src-status">Filter by freshness status</label>
            <select
              id="bmw-src-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="verified">[VERIFIED]</option>
              <option value="outdated">[OUTDATED]</option>
              <option value="conflicting">[CONFLICT]</option>
              <option value="incomplete">[INCOMPLETE]</option>
              <option value="unavailable">[UNAVAILABLE]</option>
            </select>
          </div>
          <div className="bmw-field">
            <label htmlFor="bmw-src-search">Search sources</label>
            <input
              id="bmw-src-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g., MPCB, DPCC, Form IV, NGT"
            />
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try clearing your tier, status, or search filter."
          actionLabel="Reset filters"
          onAction={() => {
            setTierFilter('all');
            setStatusFilter('all');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="bmw-stack-sm">
          {filtered.map((src) => (
            <article key={src.id} className="bmw-card">
              <div className="bmw-row-between">
                <h3>{src.title}</h3>
                <div className="bmw-badge-row">
                  <StatusBadge status={src.effectiveStatus} />
                  {src.dataKind === 'illustrative_demo' && (
                    <span className="bmw-badge bmw-badge--unavailable">[ILLUSTRATIVE DEMO]</span>
                  )}
                </div>
              </div>
              <p>{src.summary}</p>
              <ProvenanceBox
                authority={src.authority}
                geography={src.geography}
                sourceUrl={src.safeUrl}
                lastVerifiedAt={src.lastVerifiedAt}
                ruleVersion={src.ruleVersion}
                status={src.effectiveStatus}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [draft, setDraft] = useState(null);

  const handleGenerate = (e) => {
    e.preventDefault();
    setErrors([]);
    setDraft(null);
    const result = buildCorrectionReportDraft({
      issueType,
      geography,
      officialUrl,
      summary,
    });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setDraft(result.draft);
  };

  return (
    <section className="bmw-card" aria-labelledby="bmw-correction-heading">
      <h2 id="bmw-correction-heading">Source Correction Report Draft (Local, Unsent)</h2>
      <p className="bmw-muted">
        Spotted a broken SPCB link, updated rule version, or missing State/UT portal? Generate a
        clean, privacy-safe JSON draft to submit via a GitHub issue or pull request. Do NOT enter
        patient records or personal contact details.
      </p>

      <form className="bmw-stack-sm" onSubmit={handleGenerate} noValidate>
        <div className="bmw-form-grid">
          <div className="bmw-field">
            <label htmlFor="bmw-corr-type">Issue Type</label>
            <select
              id="bmw-corr-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="bmw-field">
            <label htmlFor="bmw-corr-geo">Affected State / UT *</label>
            <input
              id="bmw-corr-geo"
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., NCT of Delhi"
              required
            />
          </div>
          <div className="bmw-field">
            <label htmlFor="bmw-corr-url">Official HTTPS URL (.gov.in / .nic.in, optional)</label>
            <input
              id="bmw-corr-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://cpcb.nic.in/"
            />
          </div>
        </div>

        <div className="bmw-field">
          <label htmlFor="bmw-corr-summary">Discrepancy Summary (min 15 chars, no PII) *</label>
          <textarea
            id="bmw-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the outdated link, rule amendment, or diverging authority notice."
            required
          />
        </div>

        {errors.length > 0 && (
          <div className="bmw-alert bmw-alert--danger" role="alert">
            <strong>Unable to generate draft:</strong>
            <ul>
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="bmw-action-row">
          <button type="submit" className="bmw-btn bmw-btn--primary">
            Generate local draft
          </button>
          {draft && (
            <button
              type="button"
              className="bmw-btn bmw-btn--secondary"
              onClick={() =>
                triggerDownload(
                  'bmw-source-correction-draft.json',
                  JSON.stringify(draft, null, 2),
                  'application/json;charset=utf-8',
                )
              }
            >
              Download draft JSON
            </button>
          )}
        </div>
      </form>

      {draft && (
        <div className="bmw-draft-box" role="status">
          <p className="bmw-success-msg">
            Local unsent draft generated. Nothing was transmitted off-device.
          </p>
          <pre className="bmw-pre">{JSON.stringify(draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
