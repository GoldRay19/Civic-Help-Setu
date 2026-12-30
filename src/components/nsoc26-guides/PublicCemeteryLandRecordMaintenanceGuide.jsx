import { useMemo, useState } from 'react';
import './public-cemetery-land-record-maintenance-guide.css';
import {
  assessRecordCompleteness,
  buildCorrectionRequestDraft,
  buildHazardReportDraft,
  classifyHazardPrivacyRisk,
  filterVerifiedContacts,
  resolveAuthorityJurisdiction,
  validateOfficialContactUrl,
} from './cemetery-land-record-maintenance-tools.js';

const TABS = [
  { id: 'overview', label: 'Authority & Overlap' },
  { id: 'disclosure', label: 'Public vs Private Records' },
  { id: 'corrections', label: 'Corrections & Completeness' },
  { id: 'hazards', label: 'Hazards & Access' },
  { id: 'contacts', label: 'Verified Contacts & Grievance' },
  { id: 'checklist', label: 'Checklist' },
];

const LOCAL_STATUS_OPTIONS = ['Draft', 'Ready to submit', 'Submitted', 'Acknowledged', 'Response recorded'];

function disclosureBadgeClass(level) {
  if (level === 'may_be_public') return 'cem-badge cem-badge-public';
  if (level === 'restricted_or_redacted') return 'cem-badge cem-badge-restricted';
  return 'cem-badge cem-badge-private';
}

export default function PublicCemeteryLandRecordMaintenanceGuide({ guide }) {
  const [variant, setVariant] = useState('municipal');
  const [activeTab, setActiveTab] = useState('overview');
  const [doneIds, setDoneIds] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  // Jurisdiction & overlap resolver state
  const [custodyType, setCustodyType] = useState('local_body');
  const [issueDomain, setIssueDomain] = useState('records');
  const [overlaps, setOverlaps] = useState({
    caretakerDiffersFromLandOwner: false,
    boundaryDisputed: false,
    externalRoadOrDrain: false,
    waqfOrTrustInvolved: false,
    cantonmentBorder: false,
    periUrbanTransition: false,
  });

  // Record completeness & correction workflow state
  const [recordForm, setRecordForm] = useState({
    requestType: 'land_record_enquiry',
    cemeteryName: '',
    locality: '',
    managingAuthority: '',
    registerType: 'Burial / interment register',
    approximatePeriod: '',
    plotOrSectionRef: '',
    landSurveyRef: '',
    fieldToCorrect: '',
    supportingEvidenceLabel: '',
    registerStatus: 'unknown',
    sourceUrl: '',
    notes: '',
    acknowledgementRef: '',
  });

  // Hazard & access reporting state
  const [hazardDraft, setHazardDraft] = useState({
    cemeteryName: '',
    locality: '',
    hazardId: guide.hazardCategories?.[0]?.id || '',
    publicZone: '',
    observedDate: '',
    description: '',
    accessImpact: '',
    priorReference: '',
  });
  const [savedReports, setSavedReports] = useState([]);

  // Verified contacts state
  const [contactVariantFilter, setContactVariantFilter] = useState('variant');
  const [contactScopeFilter, setContactScopeFilter] = useState('all');
  const [customPortalUrl, setCustomPortalUrl] = useState('');

  const variantData = guide.variants?.[variant] || guide.variants?.municipal;
  const checklistItems = guide.checklist || [];
  const percentComplete = Math.round((doneIds.length / Math.max(checklistItems.length, 1)) * 100);

  const jurisdictionResult = useMemo(
    () =>
      resolveAuthorityJurisdiction({
        variant,
        custodyType,
        issueDomain,
        ...overlaps,
      }),
    [variant, custodyType, issueDomain, overlaps],
  );

  const completenessResult = useMemo(
    () => assessRecordCompleteness({ ...recordForm, variant }),
    [recordForm, variant],
  );

  const correctionDraftResult = useMemo(
    () => buildCorrectionRequestDraft({ ...recordForm, variant }),
    [recordForm, variant],
  );

  const hazardPrivacy = useMemo(
    () => classifyHazardPrivacyRisk([hazardDraft.publicZone, hazardDraft.description, hazardDraft.accessImpact].join(' ')),
    [hazardDraft.publicZone, hazardDraft.description, hazardDraft.accessImpact],
  );

  const activeHazardCategory = useMemo(
    () => (guide.hazardCategories || []).find((entry) => entry.id === hazardDraft.hazardId) || guide.hazardCategories?.[0],
    [guide.hazardCategories, hazardDraft.hazardId],
  );

  const hazardDraftResult = useMemo(
    () =>
      buildHazardReportDraft({
        variant,
        cemeteryName: hazardDraft.cemeteryName,
        locality: hazardDraft.locality,
        hazardLabel: activeHazardCategory?.label || '',
        publicZone: hazardDraft.publicZone,
        observedDate: hazardDraft.observedDate,
        description: hazardDraft.description,
        accessImpact: hazardDraft.accessImpact,
        priorReference: hazardDraft.priorReference,
      }),
    [variant, hazardDraft, activeHazardCategory],
  );

  const visibleContacts = useMemo(
    () =>
      filterVerifiedContacts({
        variant: contactVariantFilter === 'all' ? 'all' : variant,
        scope: contactScopeFilter,
        contacts: guide.verifiedContacts || [],
      }),
    [contactVariantFilter, contactScopeFilter, variant, guide.verifiedContacts],
  );

  const customUrlValidation = useMemo(() => validateOfficialContactUrl(customPortalUrl), [customPortalUrl]);

  function toggleChecklist(id) {
    setDoneIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function handleSaveHazardReport(event) {
    event.preventDefault();
    if (!hazardDraft.cemeteryName.trim() || !hazardDraft.publicZone.trim()) {
      setStatusMessage('Enter the cemetery name and a non-identifying public zone before saving a draft.');
      return;
    }
    const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `draft-${savedReports.length + 1}`;
    const entry = {
      id,
      variant,
      cemeteryName: hazardDraft.cemeteryName.trim(),
      locality: hazardDraft.locality.trim(),
      category: activeHazardCategory?.label || 'Maintenance / access',
      publicZone: hazardDraft.publicZone.trim(),
      observedDate: hazardDraft.observedDate,
      draftText: hazardDraftResult.draft,
      privacyRedacted: hazardDraftResult.privacyRedacted,
      status: 'Draft',
      createdAt: new Date().toISOString(),
    };
    setSavedReports((prev) => [entry, ...prev]);
    setHazardDraft((prev) => ({
      ...prev,
      publicZone: '',
      description: '',
      accessImpact: '',
      priorReference: '',
    }));
    setStatusMessage(
      entry.privacyRedacted
        ? 'Local draft saved with sensitive details automatically redacted. Nothing was transmitted.'
        : 'Local hazard draft saved. Submit only through an official channel.',
    );
  }

  function updateReportStatus(id, status) {
    setSavedReports((prev) => prev.map((report) => (report.id === id ? { ...report, status } : report)));
    setStatusMessage(`Local draft status updated to "${status}". Official authority status was not checked.`);
  }

  function handleExportJson() {
    const payload = {
      guide: guide.title,
      reviewedDate: guide.reviewedDate,
      variant,
      checklist: checklistItems.map((item) => ({ ...item, completed: doneIds.includes(item.id) })),
      jurisdictionResolution: jurisdictionResult,
      localHazardDrafts: savedReports,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'public-cemetery-guide-drafts.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Local privacy-screened drafts exported as JSON.');
  }

  return (
    <main className="cemetery-guide-workspace" aria-labelledby="cem-guide-title">
      <header className="cem-hero">
        <div>
          <span className="cem-eyebrow">Local Authority Service Guide</span>
          <h1 id="cem-guide-title">{guide.title}</h1>
          <p>{guide.summary}</p>
          <div className="cem-variant-switch" role="group" aria-label="Local body variant">
            <button
              type="button"
              className="cem-variant-btn"
              aria-pressed={variant === 'municipal'}
              onClick={() => setVariant('municipal')}
            >
              Municipal (Urban Local Body)
            </button>
            <button
              type="button"
              className="cem-variant-btn"
              aria-pressed={variant === 'panchayat'}
              onClick={() => setVariant('panchayat')}
            >
              Gram Panchayat (Rural Local Body)
            </button>
          </div>
        </div>
        <div className="cem-meter">
          <strong>{percentComplete}%</strong>
          <span>preparation readiness</span>
          <div className="cem-meter-bar" aria-hidden="true">
            <i style={{ width: `${percentComplete}%` }} />
          </div>
          <small>
            {doneIds.length} / {checklistItems.length} checks complete
          </small>
        </div>
      </header>

      <aside className="cem-notice" role="note">
        <strong>Informational &amp; Privacy Notice:</strong> {guide.jurisdictionNote} Never enter deceased names, cause of death, next-of-kin contacts, ID numbers, death-certificate serials, or exact grave GPS coordinates in public requests.
      </aside>

      <div className="cem-tabs" role="tablist" aria-label="Cemetery guide sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`cem-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`cem-panel-${tab.id}`}
            className="cem-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <section
          id="cem-panel-overview"
          role="tabpanel"
          aria-labelledby="cem-tab-overview"
          className="cem-panel"
        >
          <span className="cem-kicker">01 / {variantData.label}</span>
          <h2>{variantData.scopeLabel}</h2>
          <p>{variantData.summary}</p>

          <h3>Responsible Offices ({variantData.shortLabel})</h3>
          <div className="cem-grid">
            {variantData.primaryOffices.map((item) => (
              <article key={item.role} className="cem-card">
                <span className="cem-badge cem-badge-info">{item.role}</span>
                <h4>{item.office}</h4>
                <p>{item.responsibility}</p>
              </article>
            ))}
          </div>

          <h3>Typical Records Held Locally</h3>
          <ul>
            {variantData.recordTypes.map((rec) => (
              <li key={rec}>{rec}</li>
            ))}
          </ul>

          <h3>Overlapping Management Authorities Resolver</h3>
          <p className="cem-meta">
            Select your issue and any overlapping-custody factors to identify the primary office, coordinating bodies, and safe handoff sequence.
          </p>
          <div className="cem-form-grid">
            <label className="cem-field" htmlFor="cem-custody-type">
              Custody / ground type
              <select
                id="cem-custody-type"
                value={custodyType}
                onChange={(e) => setCustodyType(e.target.value)}
              >
                <option value="local_body">{variant === 'panchayat' ? 'Gram Panchayat public ground' : 'Municipal public cemetery'}</option>
                <option value="waqf_or_trust">Notified Waqf kabristan / charitable trust</option>
                <option value="cantonment">Cantonment Board area</option>
                <option value="unknown">Unsure / mixed / disputed custody</option>
              </select>
            </label>
            <label className="cem-field" htmlFor="cem-issue-domain">
              Issue domain
              <select
                id="cem-issue-domain"
                value={issueDomain}
                onChange={(e) => setIssueDomain(e.target.value)}
              >
                <option value="records">Burial / plot register enquiry</option>
                <option value="land_records">Underlying land / survey record</option>
                <option value="maintenance">Maintenance request</option>
                <option value="hazards">Public safety hazard</option>
                <option value="access">Gate / pathway / accessibility issue</option>
              </select>
            </label>
          </div>

          <div className="cem-checkbox-list" role="group" aria-label="Overlapping authority factors">
            {[
              ['caretakerDiffersFromLandOwner', 'Caretaker / local body differs from land-owning revenue office'],
              ['waqfOrTrustInvolved', 'Waqf Board or community / charitable trust involved'],
              ['cantonmentBorder', 'Ground borders a Cantonment Board and civil ward'],
              ['periUrbanTransition', 'Peri-urban village transitioning between Panchayat and Municipality'],
              ['boundaryDisputed', 'Managing-body boundary is unclear or disputed'],
              ['externalRoadOrDrain', 'Approach road, culvert, or drain belongs to another agency (PWD / utility)'],
            ].map(([key, label]) => (
              <label key={key} className="cem-check-item">
                <input
                  type="checkbox"
                  checked={overlaps[key]}
                  onChange={(e) => setOverlaps((prev) => ({ ...prev, [key]: e.target.checked }))}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className={jurisdictionResult.hasOverlap ? 'cem-notice' : 'cem-ok-banner'} role="status" aria-live="polite">
            <strong>
              {jurisdictionResult.hasOverlap
                ? 'Overlapping authorities detected — written custody confirmation recommended.'
                : 'Single primary authority identified.'}
            </strong>
            <p>
              <strong>Primary office:</strong> {jurisdictionResult.primaryAuthority}
            </p>
            {jurisdictionResult.coordinatingAuthorities.length > 0 && (
              <p>
                <strong>Coordinating offices:</strong> {jurisdictionResult.coordinatingAuthorities.join(' • ')}
              </p>
            )}
            <p>
              <strong>Escalation path:</strong> {jurisdictionResult.conflictResolutionRoute}
            </p>
          </div>

          <ol className="cem-ladder">
            {jurisdictionResult.handoffSequence.map((step, idx) => (
              <li key={step}>
                <b aria-hidden="true">{idx + 1}</b>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {activeTab === 'disclosure' && (
        <section
          id="cem-panel-disclosure"
          role="tabpanel"
          aria-labelledby="cem-tab-disclosure"
          className="cem-panel"
        >
          <span className="cem-kicker">02 / Transparency &amp; Privacy</span>
          <h2>Which Cemetery Records May Be Public?</h2>
          <p>
            Public land classification, fee schedules, and maintenance logs are generally open to inspection or RTI disclosure, whereas family burial entries, receipts, and sensitive personal details remain restricted to protect privacy.
          </p>

          <div className="cem-table-wrap">
            <table className="cem-table">
              <thead>
                <tr>
                  <th scope="col">Record Type</th>
                  <th scope="col">Status</th>
                  <th scope="col">What may be public</th>
                  <th scope="col">What stays private</th>
                  <th scope="col">Typical access route</th>
                </tr>
              </thead>
              <tbody>
                {(guide.recordDisclosureMatrix || []).map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.recordName}</strong>
                      <div className="cem-meta">{row.category}</div>
                    </td>
                    <td>
                      <span className={disclosureBadgeClass(row.disclosure)}>{row.disclosureLabel}</span>
                    </td>
                    <td>{row.whatMayBeShown}</td>
                    <td>{row.whatStaysPrivate}</td>
                    <td>{row.accessRoute}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'corrections' && (
        <section
          id="cem-panel-corrections"
          role="tabpanel"
          aria-labelledby="cem-tab-corrections"
          className="cem-panel"
        >
          <span className="cem-kicker">03 / Corrections &amp; Incomplete Records</span>
          <h2>How to Request Record Corrections</h2>
          <p>
            Separate burial-register corrections, land-record corrections, and civil death-certificate reconciliations. Use the completeness checker below to flag missing clues or incomplete legacy registers before visiting or filing.
          </p>

          <div className="cem-grid">
            {(guide.correctionWorkflows || []).map((wf) => (
              <article key={wf.id} className="cem-card">
                <h4>{wf.title}</h4>
                <p><strong>Authority:</strong> {wf.authority}</p>
                <p><strong>When to use:</strong> {wf.whenToUse}</p>
                <ol>
                  {wf.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="cem-meta">{wf.note}</p>
              </article>
            ))}
          </div>

          <h3>Record Completeness &amp; Privacy Checker</h3>
          <div className="cem-form-grid">
            <label className="cem-field" htmlFor="cem-request-type">
              Request type
              <select
                id="cem-request-type"
                value={recordForm.requestType}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, requestType: e.target.value }))}
              >
                <option value="land_record_enquiry">Land / survey record enquiry</option>
                <option value="correction_request">Record correction request</option>
                <option value="maintenance_request">Maintenance / access enquiry</option>
              </select>
            </label>
            <label className="cem-field" htmlFor="cem-register-status">
              Register condition / status
              <select
                id="cem-register-status"
                value={recordForm.registerStatus}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, registerStatus: e.target.value }))}
              >
                <option value="unknown">Not checked yet</option>
                <option value="indexed">Indexed / searchable</option>
                <option value="legacy_unindexed">Legacy / unindexed bound volume</option>
                <option value="missing">Missing / authority reported not found</option>
              </select>
            </label>
            <label className="cem-field" htmlFor="cem-cemetery-name">
              Cemetery / burial ground name
              <input
                id="cem-cemetery-name"
                value={recordForm.cemeteryName}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, cemeteryName: e.target.value }))}
                placeholder="e.g., Ward 14 Public Burial Ground"
              />
            </label>
            <label className="cem-field" htmlFor="cem-locality">
              {variant === 'panchayat' ? 'Village / Gram Panchayat & district' : 'Ward / zone & city'}
              <input
                id="cem-locality"
                value={recordForm.locality}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, locality: e.target.value }))}
                placeholder={variant === 'panchayat' ? 'Village, Block, District' : 'Ward/Zone, City'}
              />
            </label>
            <label className="cem-field" htmlFor="cem-managing-authority">
              Managing authority (if known)
              <input
                id="cem-managing-authority"
                value={recordForm.managingAuthority}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, managingAuthority: e.target.value }))}
                placeholder="Leave blank if unknown"
              />
            </label>
            <label className="cem-field" htmlFor="cem-approx-period">
              Approximate date / year window
              <input
                id="cem-approx-period"
                value={recordForm.approximatePeriod}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, approximatePeriod: e.target.value }))}
                placeholder="e.g., 2018–2019 (avoid exact personal IDs)"
              />
            </label>
            <label className="cem-field" htmlFor="cem-survey-ref">
              {variant === 'panchayat' ? 'Khasra / khatauni / survey number' : 'Parcel / GIS / survey number'}
              <input
                id="cem-survey-ref"
                value={recordForm.landSurveyRef}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, landSurveyRef: e.target.value }))}
                placeholder="Optional public parcel ref"
              />
            </label>
            <label className="cem-field" htmlFor="cem-plot-ref">
              Plot / section / page ref (optional)
              <input
                id="cem-plot-ref"
                value={recordForm.plotOrSectionRef}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, plotOrSectionRef: e.target.value }))}
                placeholder="e.g., Section B (no GPS coords)"
              />
            </label>
            <label className="cem-field" htmlFor="cem-field-correct">
              Field needing correction (if applicable)
              <input
                id="cem-field-correct"
                value={recordForm.fieldToCorrect}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, fieldToCorrect: e.target.value }))}
                placeholder="e.g., spelling of locality or year digit"
              />
            </label>
            <label className="cem-field" htmlFor="cem-source-url">
              Official source URL (optional)
              <input
                id="cem-source-url"
                type="url"
                value={recordForm.sourceUrl}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                placeholder="https://..."
              />
            </label>
            <label className="cem-field cem-field-wide" htmlFor="cem-record-notes">
              Non-sensitive notes
              <textarea
                id="cem-record-notes"
                rows={2}
                value={recordForm.notes}
                onChange={(e) => setRecordForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Do not enter deceased names, phones, emails, Aadhaar/PAN, or cause of death."
              />
            </label>
          </div>

          <div
            className={
              completenessResult.hasPrivacyRisk || completenessResult.status === 'incomplete'
                ? 'cem-alert'
                : completenessResult.status === 'partial'
                  ? 'cem-notice'
                  : 'cem-ok-banner'
            }
            role="status"
            aria-live="polite"
          >
            <strong>
              Record status: {completenessResult.status.toUpperCase()} ({completenessResult.completenessPercent}%)
            </strong>
            {completenessResult.missingRequired.length > 0 && (
              <p>
                <strong>Required gaps:</strong> {completenessResult.missingRequired.join('; ')}
              </p>
            )}
            {completenessResult.missingOptional.length > 0 && (
              <p>
                <strong>Helpful optional clues:</strong> {completenessResult.missingOptional.join('; ')}
              </p>
            )}
            {completenessResult.hasPrivacyRisk && (
              <p>
                <strong>Privacy warning:</strong> Sensitive details detected ({completenessResult.privacyIssues.map((i) => i.label).join(', ')}). Redacted in the preview below.
              </p>
            )}
            {completenessResult.guidance.length > 0 && (
              <ul>
                {completenessResult.guidance.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )}
            <p className="cem-meta">{completenessResult.nonTitleNotice}</p>
          </div>

          <h3>Privacy-Screened Correction / Enquiry Draft</h3>
          <pre className="cem-draft">{correctionDraftResult.draft}</pre>
        </section>
      )}

      {activeTab === 'hazards' && (
        <section
          id="cem-panel-hazards"
          role="tabpanel"
          aria-labelledby="cem-tab-hazards"
          className="cem-panel"
        >
          <span className="cem-kicker">04 / Maintenance, Hazards &amp; Access</span>
          <h2>Report Hazards Without Exposing Private Family Information</h2>
          <p>{variantData.hazardNote}</p>

          <form onSubmit={handleSaveHazardReport}>
            <div className="cem-form-grid">
              <label className="cem-field" htmlFor="cem-haz-name">
                Cemetery / burial ground name
                <input
                  id="cem-haz-name"
                  required
                  value={hazardDraft.cemeteryName}
                  onChange={(e) => setHazardDraft((prev) => ({ ...prev, cemeteryName: e.target.value }))}
                  placeholder="Public ground name"
                />
              </label>
              <label className="cem-field" htmlFor="cem-haz-locality">
                {variant === 'panchayat' ? 'Village / block / district' : 'Ward / zone / city'}
                <input
                  id="cem-haz-locality"
                  value={hazardDraft.locality}
                  onChange={(e) => setHazardDraft((prev) => ({ ...prev, locality: e.target.value }))}
                  placeholder={variant === 'panchayat' ? 'Village, Block' : 'Ward, City'}
                />
              </label>
              <label className="cem-field" htmlFor="cem-haz-category">
                Hazard / access category
                <select
                  id="cem-haz-category"
                  value={hazardDraft.hazardId}
                  onChange={(e) => setHazardDraft((prev) => ({ ...prev, hazardId: e.target.value }))}
                >
                  {(guide.hazardCategories || []).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cem-field" htmlFor="cem-haz-zone">
                Public area / zone (no grave GPS)
                <input
                  id="cem-haz-zone"
                  required
                  value={hazardDraft.publicZone}
                  onChange={(e) => setHazardDraft((prev) => ({ ...prev, publicZone: e.target.value }))}
                  placeholder="e.g., Main entrance ramp / south boundary wall"
                />
              </label>
              <label className="cem-field" htmlFor="cem-haz-date">
                Date observed
                <input
                  id="cem-haz-date"
                  type="date"
                  value={hazardDraft.observedDate}
                  onChange={(e) => setHazardDraft((prev) => ({ ...prev, observedDate: e.target.value }))}
                />
              </label>
              <label className="cem-field" htmlFor="cem-haz-access">
                Access / barrier-free impact
                <input
                  id="cem-haz-access"
                  value={hazardDraft.accessImpact}
                  onChange={(e) => setHazardDraft((prev) => ({ ...prev, accessImpact: e.target.value }))}
                  placeholder="e.g., Wheelchair path blocked, gate locked"
                />
              </label>
              <label className="cem-field cem-field-wide" htmlFor="cem-haz-desc">
                Factual hazard description (observed from a safe distance)
                <textarea
                  id="cem-haz-desc"
                  rows={3}
                  value={hazardDraft.description}
                  onChange={(e) => setHazardDraft((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe only the public hazard. Never include deceased names, mourners, phone numbers, emails, IDs, or exact grave coordinates."
                />
              </label>
            </div>

            {activeHazardCategory && (
              <p className="cem-meta">
                <strong>Suggested priority:</strong> {activeHazardCategory.urgency}
              </p>
            )}

            <div className={hazardPrivacy.hasPrivacyRisk ? 'cem-alert' : 'cem-ok-banner'} role="status" aria-live="polite">
              <strong>
                {hazardPrivacy.hasPrivacyRisk
                  ? `Privacy check flagged: ${hazardPrivacy.issues.map((i) => i.label).join(', ')}`
                  : 'Privacy screen clear'}
              </strong>
              <p>{hazardPrivacy.guidance}</p>
            </div>

            <h3>Privacy-Screened Draft Preview</h3>
            <pre className="cem-draft">{hazardDraftResult.draft}</pre>

            <div className="cem-actions">
              <button type="submit" className="cem-btn">
                Save local draft
              </button>
              <button type="button" className="cem-btn cem-btn-outline" onClick={handleExportJson}>
                Export local drafts (JSON)
              </button>
            </div>
          </form>

          <h3>Saved Local Drafts ({savedReports.length})</h3>
          {savedReports.length === 0 ? (
            <p className="cem-meta">No local hazard drafts saved yet. Drafts stay in browser memory only and are not submitted.</p>
          ) : (
            <div className="cem-grid">
              {savedReports.map((report) => (
                <article key={report.id} className="cem-card">
                  <span className="cem-badge cem-badge-info">{report.variant}</span>
                  <h4>{report.cemeteryName}</h4>
                  <p>
                    <strong>{report.category}</strong> — {report.publicZone}
                  </p>
                  {report.privacyRedacted && (
                    <p className="cem-meta">Sensitive fields were redacted automatically before saving.</p>
                  )}
                  <label className="cem-field" htmlFor={`cem-status-${report.id}`}>
                    Local tracking status
                    <select
                      id={`cem-status-${report.id}`}
                      value={report.status}
                      onChange={(e) => updateReportStatus(report.id, e.target.value)}
                    >
                      {LOCAL_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'contacts' && (
        <section
          id="cem-panel-contacts"
          role="tabpanel"
          aria-labelledby="cem-tab-contacts"
          className="cem-panel"
        >
          <span className="cem-kicker">05 / Verified Official Channels</span>
          <h2>Verified Contact Directory &amp; Grievance Ladder ({variantData.shortLabel})</h2>
          <p>
            Every directory link below uses a verified official HTTPS portal. Local ward/panchayat office hours and phone numbers change frequently — always confirm them directly on the official site.
          </p>

          <div className="cem-form-grid">
            <label className="cem-field" htmlFor="cem-contact-variant">
              Show contacts for
              <select
                id="cem-contact-variant"
                value={contactVariantFilter}
                onChange={(e) => setContactVariantFilter(e.target.value)}
              >
                <option value="variant">Current variant ({variantData.shortLabel}) + shared</option>
                <option value="all">All variants (Municipal + Panchayat + shared)</option>
              </select>
            </label>
            <label className="cem-field" htmlFor="cem-contact-scope">
              Channel scope
              <select
                id="cem-contact-scope"
                value={contactScopeFilter}
                onChange={(e) => setContactScopeFilter(e.target.value)}
              >
                <option value="all">All scopes</option>
                <option value="national">National policy / portal</option>
                <option value="example_ulb">Example municipal bodies</option>
                <option value="example_state">Example state panchayat / grievance</option>
                <option value="land_records">Land records</option>
                <option value="overlapping">Overlapping authorities (Cantonment / Waqf)</option>
                <option value="grievance">Grievance redressal</option>
                <option value="records">RTI / public records</option>
                <option value="accessibility">Accessibility</option>
                <option value="directory">State/UT website directory</option>
              </select>
            </label>
          </div>

          <div className="cem-grid">
            {visibleContacts.map((contact) => (
              <article key={contact.id} className="cem-card">
                <span className={contact.urlVerification.isOfficialDomain ? 'cem-badge cem-badge-public' : 'cem-badge cem-badge-restricted'}>
                  {contact.urlVerification.isOfficialDomain ? 'Official HTTPS domain' : 'Check domain'}
                </span>
                <h4>{contact.name}</h4>
                <p><strong>Role:</strong> {contact.role}</p>
                <p>{contact.channelNote}</p>
                {contact.helpline && (
                  <p><strong>Verified civic helpline:</strong> {contact.helpline}</p>
                )}
                <p>
                  <a className="cem-link" href={contact.portalUrl} target="_blank" rel="noreferrer">
                    Open official portal
                  </a>
                </p>
                <p className="cem-meta">
                  Reviewed: {contact.verifiedDate} · {contact.verificationNote}
                </p>
              </article>
            ))}
          </div>

          <h3>Check a Local Authority Portal URL</h3>
          <div className="cem-form-grid">
            <label className="cem-field cem-field-wide" htmlFor="cem-check-url">
              Paste your city, panchayat, or state portal URL to verify HTTPS and official domain syntax
              <input
                id="cem-check-url"
                type="url"
                value={customPortalUrl}
                onChange={(e) => setCustomPortalUrl(e.target.value)}
                placeholder="https://example.gov.in/"
              />
            </label>
          </div>
          <p className={customUrlValidation.ok ? 'cem-meta' : 'cem-alert'} role="status" aria-live="polite">
            {customUrlValidation.message}
          </p>

          <h3>Official Grievance Escalation Ladder ({variantData.shortLabel})</h3>
          <ol className="cem-ladder">
            {variantData.grievanceLadder.map((stage) => (
              <li key={stage.step}>
                <b aria-hidden="true">{stage.step}</b>
                <div>
                  <strong>{stage.level}</strong>
                  <p>{stage.channel}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {activeTab === 'checklist' && (
        <section
          id="cem-panel-checklist"
          role="tabpanel"
          aria-labelledby="cem-tab-checklist"
          className="cem-panel"
        >
          <span className="cem-kicker">06 / Readiness Checklist</span>
          <h2>Preparation Checklist</h2>
          <div className="cem-checkbox-list">
            {checklistItems.map((item) => (
              <label key={item.id} className="cem-check-item">
                <input
                  type="checkbox"
                  checked={doneIds.includes(item.id)}
                  onChange={() => toggleChecklist(item.id)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <h3>Common Scenarios</h3>
          <div className="cem-grid">
            {(guide.scenarios || []).map((scenario) => (
              <article key={scenario.title} className="cem-card">
                <h4>{scenario.title}</h4>
                <p>{scenario.detail}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <footer className="cem-footer">
        <p role="status" aria-live="polite">
          {statusMessage || `Reviewed ${guide.reviewedDate}. Drafts remain local in this browser session and are not sent to any authority.`}
        </p>
        <div className="cem-actions" style={{ marginTop: 0 }}>
          <button type="button" className="cem-btn cem-btn-outline" onClick={() => window.print()}>
            Print guide
          </button>
          <button
            type="button"
            className="cem-btn cem-btn-outline"
            onClick={() => {
              setSavedReports([]);
              setDoneIds([]);
              setStatusMessage('Local drafts and checklist progress cleared.');
            }}
          >
            Clear local session
          </button>
        </div>
      </footer>
    </main>
  );
}
