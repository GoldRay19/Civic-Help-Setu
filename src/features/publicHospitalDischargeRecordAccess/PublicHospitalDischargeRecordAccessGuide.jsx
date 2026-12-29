/**
 * @file PublicHospitalDischargeRecordAccessGuide.jsx
 * @description Patient-facing, privacy-first guide for obtaining discharge summaries,
 * investigation reports, referral notes, and correction of demographic errors from
 * public hospitals in India (#6441).
 */

import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEPARTMENTS,
  EMERGENCY_CARE_NOTICE,
  FACILITY_TIERS,
  NON_SUBMISSION_DISCLAIMER,
  PRIVACY_NOTICE,
  REQUESTER_ROLES,
  SERVICE_GUIDES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildDraftObject,
  buildExportCsv,
  buildPrintableOutline,
  filterOfficialSources,
  getDistrictsForState,
  resolveGuidanceBundle,
} from './engine.js';
import {
  AuthorityStepsPanel,
  DocumentFieldsPanel,
  GrievanceEscalationPanel,
  LocalChecklistPanel,
  SourcesAuditPanel,
} from './GuidePanels.jsx';
import { todayIsoDate, validateDraftRecord } from './schemas.js';
import { clearSavedDrafts, loadSavedDrafts, saveDrafts } from './storage.js';
import './guide.css';

const TABS = [
  { key: 'guide', label: '1. Authority & Steps' },
  { key: 'fields', label: '2. Expected Fields' },
  { key: 'grievance', label: '3. Grievance Options' },
  { key: 'checklist', label: '4. Local Checklist' },
  { key: 'sources', label: '5. Sources & Freshness' },
];

function createDefaultForm() {
  return {
    id: '',
    serviceTypeId: 'discharge_summary',
    stateId: 'all_india',
    districtId: 'general_district',
    facilityTierId: 'district_hospital',
    departmentId: 'mrd',
    requesterRoleId: 'patient_self',
    statusId: 'preparing',
    correctionFieldId: 'name_spelling',
    referenceAlias: '',
    facilityLabel: '',
    eventDate: '',
    requestDate: '',
    checkedFieldIds: [],
    localNote: '',
  };
}

export default function PublicHospitalDischargeRecordAccessGuide({
  referenceDateOverride = null,
}) {
  const referenceDate = referenceDateOverride || todayIsoDate();
  const initialStorage = useMemo(() => loadSavedDrafts(), []);

  const [activeTab, setActiveTab] = useState('guide');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [sessionOnly, setSessionOnly] = useState(false);
  const [form, setForm] = useState(createDefaultForm);
  const [savedDrafts, setSavedDrafts] = useState(() => initialStorage.drafts);
  const [storageWarnings, setStorageWarnings] = useState(() => initialStorage.warnings);
  const [announcement, setAnnouncement] = useState('');
  const [copyFeedback, setCopyFeedback] = useState('');

  // Sources audit panel filter state
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceType, setSourceType] = useState('all');
  const [healthState, setHealthState] = useState('all');
  const [includeDemos, setIncludeDemos] = useState(true);

  const tabRefs = useRef([]);

  const districtsForState = useMemo(
    () => getDistrictsForState(form.stateId),
    [form.stateId],
  );

  const bundle = useMemo(
    () =>
      resolveGuidanceBundle({
        serviceTypeId: form.serviceTypeId,
        stateId: form.stateId,
        districtId: form.districtId,
        facilityTierId: form.facilityTierId,
        departmentId: form.departmentId,
        requesterRoleId: form.requesterRoleId,
        correctionFieldId: form.correctionFieldId,
        referenceDate,
      }),
    [
      form.serviceTypeId,
      form.stateId,
      form.districtId,
      form.facilityTierId,
      form.departmentId,
      form.requesterRoleId,
      form.correctionFieldId,
      referenceDate,
    ],
  );

  const validation = useMemo(
    () => validateDraftRecord(form, referenceDate),
    [form, referenceDate],
  );

  const outlineText = useMemo(
    () =>
      buildPrintableOutline(form, {
        redactIdentifiers: true,
        referenceDate,
      }),
    [form, referenceDate],
  );

  const filteredSources = useMemo(
    () =>
      filterOfficialSources({
        query: sourceQuery,
        stateId: 'all',
        sourceType,
        healthState,
        includeDemos,
        referenceDate,
      }),
    [sourceQuery, sourceType, healthState, includeDemos, referenceDate],
  );

  const updateField = (key, value) => {
    setForm((prev) => {
      if (key === 'stateId') {
        const nextDistricts = getDistrictsForState(value);
        const keepDistrict = nextDistricts.some((d) => d.id === prev.districtId);
        return {
          ...prev,
          stateId: value,
          districtId: keepDistrict ? prev.districtId : 'general_district',
        };
      }
      if (key === 'serviceTypeId' && value !== prev.serviceTypeId) {
        return {
          ...prev,
          serviceTypeId: value,
          checkedFieldIds: [],
        };
      }
      return { ...prev, [key]: value };
    });
  };

  const handleToggleExpectedField = (fieldId) => {
    setForm((prev) => {
      const exists = prev.checkedFieldIds.includes(fieldId);
      const nextIds = exists
        ? prev.checkedFieldIds.filter((id) => id !== fieldId)
        : [...prev.checkedFieldIds, fieldId];
      return { ...prev, checkedFieldIds: nextIds };
    });
  };

  const handleClearFieldChecks = () => {
    setForm((prev) => ({ ...prev, checkedFieldIds: [] }));
    setAnnouncement('Expected document field ticks cleared.');
  };

  const handleTabKeyDown = (event, index) => {
    const count = TABS.length;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.key);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleSaveDraft = () => {
    const result = buildDraftObject(form, { referenceDate });
    if (!result.ok || !result.draft) {
      setAnnouncement('Could not save local checklist. Check validation errors.');
      return;
    }
    const existingIndex = savedDrafts.findIndex((d) => d.id === result.draft.id);
    const nextDrafts =
      existingIndex >= 0
        ? savedDrafts.map((d, idx) => (idx === existingIndex ? result.draft : d))
        : [result.draft, ...savedDrafts];

    setSavedDrafts(nextDrafts);
    setForm((prev) => ({
      ...prev,
      id: result.draft.id,
      referenceAlias: result.draft.referenceAlias,
      localNote: result.draft.localNote,
    }));

    const persisted = saveDrafts(nextDrafts, { sessionOnly });
    if (sessionOnly) {
      setAnnouncement('Checklist kept in session memory only (not written to browser storage).');
    } else if (persisted.saved) {
      setAnnouncement('Redacted checklist saved locally on this device.');
    } else {
      setStorageWarnings((prev) => [
        ...prev,
        'Browser storage is unavailable; checklist kept in session memory only.',
      ]);
      setAnnouncement('Checklist kept in session memory only.');
    }
  };

  const handleLoadSample = (sample) => {
    setForm({
      ...createDefaultForm(),
      ...sample.draft,
      id: '',
    });
    setActiveTab('checklist');
    setAnnouncement(`Loaded fictional sample: ${sample.title}.`);
  };

  const handleLoadDraft = (draft) => {
    setForm({
      ...createDefaultForm(),
      ...draft,
    });
    setAnnouncement(`Opened local draft ${draft.referenceAlias || draft.id}.`);
  };

  const handleDeleteDraft = (draftId) => {
    const nextDrafts = savedDrafts.filter((d) => d.id !== draftId);
    setSavedDrafts(nextDrafts);
    saveDrafts(nextDrafts, { sessionOnly });
    setAnnouncement('Local draft deleted.');
  };

  const handleClearAll = () => {
    setSavedDrafts([]);
    setForm(createDefaultForm());
    clearSavedDrafts();
    setStorageWarnings([]);
    setAnnouncement('All local checklist drafts cleared from this device.');
  };

  const handleToggleSessionOnly = (checked) => {
    setSessionOnly(checked);
    if (checked) {
      clearSavedDrafts();
      setAnnouncement('Session-only mode enabled. Local browser storage cleared.');
    } else {
      setAnnouncement('Local browser saving re-enabled for future saves.');
    }
  };

  const handleCopyOutline = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(outlineText);
        setCopyFeedback('Redacted offline outline copied.');
        setAnnouncement('Redacted offline outline copied to clipboard.');
      } else {
        setCopyFeedback('Clipboard unavailable in this browser. Select and copy the preview text.');
      }
    } catch {
      setCopyFeedback('Could not access clipboard. Select and copy the preview text manually.');
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildExportCsv(savedDrafts, referenceDate);
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `hospital-record-checklists-${referenceDate}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setAnnouncement('Safe redacted CSV downloaded.');
    } catch {
      setAnnouncement('CSV download failed in this browser environment.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleResetSourceFilters = () => {
    setSourceQuery('');
    setSourceType('all');
    setHealthState('all');
    setIncludeDemos(true);
    setAnnouncement('Source filters reset.');
  };

  return (
    <div className={`dra-page${lowBandwidth ? ' dra-low-bw' : ''}`}>
      <a className="dra-skip-link" href="#dra-main-content">
        Skip to guide content
      </a>

      <div className="dra-sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="dra-panel dra-hero">
        <div className="dra-hero-top">
          <div>
            <p className="dra-kicker">
              Public Health Record Rights · National &amp; State Baseline
            </p>
            <h1>
              Public Hospital Patient Discharge Summary, Referral &amp; Record Access Guide
            </h1>
          </div>
          <label className="dra-toggle-label dra-no-print" htmlFor="dra-low-bw-toggle">
            <input
              id="dra-low-bw-toggle"
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>Low-bandwidth view</span>
          </label>
        </div>

        <p className="dra-subtitle">
          Plain-language guide to obtaining discharge summaries, investigation reports, referral
          notes, and demographic error corrections from public hospitals—showing authorized
          channels, expected document fields, grievance options, and dated official sources.
        </p>

        <div className="dra-callout dra-callout--emergency" role="alert">
          <strong>Emergency notice:</strong> {EMERGENCY_CARE_NOTICE}
        </div>
        <div className="dra-callout dra-callout--privacy" role="note">
          <strong>Privacy &amp; non-collection notice:</strong> {PRIVACY_NOTICE}
        </div>
        <div className="dra-callout dra-callout--info" role="note">
          <strong>Scope notice:</strong> {NON_SUBMISSION_DISCLAIMER} Reference date:{' '}
          <strong>{referenceDate}</strong>.
        </div>
      </header>

      <main id="dra-main-content">
        <section className="dra-panel" aria-labelledby="dra-context-heading">
          <h2 id="dra-context-heading" style={{ marginTop: 0 }}>
            Personalize Guidance (No Hard-Coded Locality)
          </h2>
          <p className="dra-field-hint" style={{ marginBottom: '0.75rem' }}>
            Choose your service, jurisdiction, facility tier, department, and requester role to
            see the right custodian, steps, document checks, and escalation options.
          </p>

          <div className="dra-filter-grid">
            <div className="dra-field">
              <label htmlFor="dra-service-select">Service needed</label>
              <select
                id="dra-service-select"
                value={form.serviceTypeId}
                onChange={(e) => updateField('serviceTypeId', e.target.value)}
              >
                {SERVICE_GUIDES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dra-field">
              <label htmlFor="dra-state-select">State / UT</label>
              <select
                id="dra-state-select"
                value={form.stateId}
                onChange={(e) => updateField('stateId', e.target.value)}
              >
                {STATE_PROFILES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="dra-field">
              <label htmlFor="dra-district-select">District / locality context</label>
              <select
                id="dra-district-select"
                value={form.districtId}
                onChange={(e) => updateField('districtId', e.target.value)}
              >
                {districtsForState.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="dra-field">
              <label htmlFor="dra-tier-select">Public facility tier</label>
              <select
                id="dra-tier-select"
                value={form.facilityTierId}
                onChange={(e) => updateField('facilityTierId', e.target.value)}
              >
                {FACILITY_TIERS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dra-field">
              <label htmlFor="dra-dept-select">Department / counter</label>
              <select
                id="dra-dept-select"
                value={form.departmentId}
                onChange={(e) => updateField('departmentId', e.target.value)}
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="dra-field">
              <label htmlFor="dra-role-select">Who is requesting?</label>
              <select
                id="dra-role-select"
                value={form.requesterRoleId}
                onChange={(e) => updateField('requesterRoleId', e.target.value)}
              >
                {REQUESTER_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <nav aria-label="Guide sections" className="dra-no-print">
          <div className="dra-tablist" role="tablist" aria-label="Record access workflow steps">
            {TABS.map((tab, index) => (
              <button
                key={tab.key}
                id={`tab-${tab.key}`}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                className="dra-tab"
                aria-selected={activeTab === tab.key}
                aria-controls={`panel-${tab.key}`}
                tabIndex={activeTab === tab.key ? 0 : -1}
                onClick={() => setActiveTab(tab.key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </nav>

        {activeTab === 'guide' && (
          <AuthorityStepsPanel
            bundle={bundle}
            selectedCorrectionFieldId={form.correctionFieldId}
            onCorrectionFieldChange={(val) => updateField('correctionFieldId', val)}
          />
        )}

        {activeTab === 'fields' && (
          <DocumentFieldsPanel
            bundle={bundle}
            checkedFieldIds={form.checkedFieldIds}
            onToggleField={handleToggleExpectedField}
            onClearChecks={handleClearFieldChecks}
          />
        )}

        {activeTab === 'grievance' && <GrievanceEscalationPanel bundle={bundle} />}

        {activeTab === 'checklist' && (
          <LocalChecklistPanel
            form={form}
            validation={validation}
            outlineText={outlineText}
            savedDrafts={savedDrafts}
            sessionOnly={sessionOnly}
            storageWarnings={storageWarnings}
            onFormChange={updateField}
            onToggleSessionOnly={handleToggleSessionOnly}
            onSaveDraft={handleSaveDraft}
            onLoadSample={handleLoadSample}
            onLoadDraft={handleLoadDraft}
            onDeleteDraft={handleDeleteDraft}
            onCopyOutline={handleCopyOutline}
            onDownloadCsv={handleDownloadCsv}
            onPrint={handlePrint}
            onClearAll={handleClearAll}
            copyFeedback={copyFeedback}
          />
        )}

        {activeTab === 'sources' && (
          <SourcesAuditPanel
            query={sourceQuery}
            sourceType={sourceType}
            healthState={healthState}
            includeDemos={includeDemos}
            filteredSources={filteredSources}
            onQueryChange={setSourceQuery}
            onSourceTypeChange={setSourceType}
            onHealthStateChange={setHealthState}
            onIncludeDemosChange={setIncludeDemos}
            onResetFilters={handleResetSourceFilters}
          />
        )}

        <footer className="dra-panel dra-no-print">
          <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Related Civic Guides</h2>
          <p className="dra-field-hint">
            These existing learning tools remain independent and may help with adjacent workflows:
          </p>
          <div className="dra-crosslinks">
            <Link className="dra-crosslink" to="/learn/public-hospital-medical-record-guide">
              Medical Record Copy Request Tracker
            </Link>
            <Link className="dra-crosslink" to="/learn/discharge-continuity-simulator">
              Discharge Continuity Simulator
            </Link>
            <Link className="dra-crosslink" to="/learn/government-hospital-patient-referral-transfer">
              Patient Referral &amp; Transfer Tool
            </Link>
            <Link className="dra-crosslink" to="/learn/ayushman-bharat-health-card-name-correction">
              ABHA / Health Card Name Correction
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
