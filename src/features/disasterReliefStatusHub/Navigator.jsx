import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent';
import {
  COMPENSATION_CHANNELS,
  DISTRICT_OPTIONS,
  getSourceFreshness,
  isCuratedDistrict,
  isValidIsoDate,
  todayIso,
} from './catalog';
import {
  APPLICATION_STATUS_OPTIONS,
  CO_APPLICANT_CONSENT_STATES,
  DAMAGE_SEVERITY_OPTIONS,
  DOCUMENT_STATUS_OPTIONS,
  INCIDENT_PATHWAYS,
  OWNERSHIP_SHARE_STATES,
  SURVEY_STAGES,
  buildRedactedSummary,
  createBlankDraft,
  evaluateDraft,
  inspectSensitiveText,
} from './engine';
import {
  clearDraftStore,
  downloadTextFile,
  loadDraftStore,
  parseImportedDraft,
  sanitizeDraft,
  saveDraftStore,
} from './storage';
import './hub.css';

function useConnectivityStatus() {
  const readState = () => {
    const online = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
    const conn = typeof navigator !== 'undefined' ? navigator.connection : undefined;
    const slow = Boolean(
      conn && (conn.saveData || ['slow-2g', '2g', '3g'].includes(conn.effectiveType)),
    );
    return { online, slow };
  };

  const [state, setState] = useState(readState);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const refresh = () => setState(readState());
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    const conn = typeof navigator !== 'undefined' ? navigator.connection : undefined;
    if (conn && typeof conn.addEventListener === 'function') {
      conn.addEventListener('change', refresh);
    }
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
      if (conn && typeof conn.removeEventListener === 'function') {
        conn.removeEventListener('change', refresh);
      }
    };
  }, []);

  return state;
}

function channelBadgeClass(category) {
  if (category === 'insurance') return 'drh-badge drh-badge--ins';
  if (category === 'other') return 'drh-badge drh-badge--other';
  return 'drh-badge drh-badge--gov';
}

export default function DisasterReliefStatusHub({ initialDate = todayIso() } = {}) {
  const connectivity = useConnectivityStatus();
  const [lowDataMode, setLowDataMode] = useState(() => connectivity.slow);

  const [storeState, setStoreState] = useState(() => {
    const loaded = loadDraftStore();
    if (loaded.drafts.length > 0) {
      return loaded;
    }
    const starter = createBlankDraft({ title: 'My disaster relief draft' });
    return {
      drafts: [starter],
      activeId: starter.id,
      warning: loaded.warning,
    };
  });

  const [saveMessage, setSaveMessage] = useState('Drafts stay offline on this device.');
  const [entryError, setEntryError] = useState('');
  const [importMessage, setImportMessage] = useState('');
  const [exportConfirmedText, setExportConfirmedText] = useState('');

  // Controlled sub-forms for logs
  const [newUpdate, setNewUpdate] = useState({
    date: '',
    reference: '',
    summary: '',
    writtenCopy: true,
  });
  const [newInspection, setNewInspection] = useState({
    date: '',
    office: '',
    reference: '',
    status: 'requested',
  });
  const [newNotice, setNewNotice] = useState({
    date: '',
    dueDate: '',
    reference: '',
    summary: '',
  });

  const activeDraft = useMemo(
    () =>
      storeState.drafts.find((d) => d.id === storeState.activeId) ||
      storeState.drafts[0],
    [storeState.drafts, storeState.activeId],
  );

  const evaluation = useMemo(
    () => evaluateDraft(activeDraft, undefined, initialDate),
    [activeDraft, initialDate],
  );

  const redactedSummary = useMemo(
    () => buildRedactedSummary(activeDraft, evaluation, initialDate),
    [activeDraft, evaluation, initialDate],
  );

  const exportApproved =
    evaluation.readyForExport && exportConfirmedText === redactedSummary;

  const persist = (nextDrafts, nextActiveId, label) => {
    setStoreState((prev) => ({
      ...prev,
      drafts: nextDrafts,
      activeId: nextActiveId,
    }));
    const saved = saveDraftStore(nextDrafts, nextActiveId);
    if (saved.blockedSensitive) {
      setSaveMessage(saved.message);
    } else if (!saved.storageAvailable) {
      setSaveMessage(
        label ? `${label} · Session memory only (${saved.message})` : saved.message,
      );
    } else {
      setSaveMessage(label ? `${label} · ${saved.message}` : saved.message);
    }
    setExportConfirmedText('');
  };

  const updateActive = (patch, label = 'Draft updated') => {
    const nextDraft = {
      ...activeDraft,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const nextDrafts = storeState.drafts.map((d) =>
      d.id === activeDraft.id ? nextDraft : d,
    );
    persist(nextDrafts, activeDraft.id, label);
  };

  const handleCreateDraft = () => {
    const created = createBlankDraft({
      title: `Relief draft ${storeState.drafts.length + 1}`,
      districtId: activeDraft.districtId,
      pathway: activeDraft.pathway,
      channelType: activeDraft.channelType,
    });
    persist([...storeState.drafts, created], created.id, 'New offline draft created');
    setEntryError('');
  };

  const handleDeleteActive = () => {
    const remaining = storeState.drafts.filter((d) => d.id !== activeDraft.id);
    if (remaining.length === 0) {
      const replacement = createBlankDraft({ title: 'My disaster relief draft' });
      persist([replacement], replacement.id, 'Draft cleared');
      return;
    }
    persist(remaining, remaining[0].id, 'Draft removed');
  };

  const handleClearAll = () => {
    clearDraftStore();
    const fresh = createBlankDraft({ title: 'My disaster relief draft' });
    setStoreState({ drafts: [fresh], activeId: fresh.id, warning: '' });
    setSaveMessage('All disaster relief hub drafts cleared from this device.');
    setExportConfirmedText('');
    setEntryError('');
    setImportMessage('');
  };

  const handleDocStatusChange = (docId, nextStatus) => {
    updateActive(
      { documents: { ...activeDraft.documents, [docId]: nextStatus } },
      'Checklist updated',
    );
  };

  const checkLogText = (...values) => {
    for (const v of values) {
      if (v && !inspectSensitiveText(v).clean) {
        return inspectSensitiveText(v).reasons.join(' ');
      }
    }
    return '';
  };

  const validateLogDate = (dateVal, label) => {
    if (!dateVal) return '';
    if (!isValidIsoDate(dateVal)) return `${label} must be a valid YYYY-MM-DD date.`;
    if (dateVal > initialDate) return `${label} cannot be in the future.`;
    return '';
  };

  const handleAddUpdate = (e) => {
    e.preventDefault();
    if (!newUpdate.summary.trim()) {
      setEntryError('Enter a brief written status summary.');
      return;
    }
    const dateError = validateLogDate(newUpdate.date, 'Update date');
    if (dateError) {
      setEntryError(dateError);
      return;
    }
    const privacyIssue = checkLogText(newUpdate.reference, newUpdate.summary);
    if (privacyIssue) {
      setEntryError(privacyIssue);
      return;
    }
    const entry = {
      id: `upd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: newUpdate.date,
      reference: newUpdate.reference.trim(),
      summary: newUpdate.summary.trim(),
      writtenCopy: Boolean(newUpdate.writtenCopy),
    };
    updateActive(
      { statusUpdates: [...(activeDraft.statusUpdates || []), entry] },
      'Status update logged',
    );
    setNewUpdate({ date: '', reference: '', summary: '', writtenCopy: true });
    setEntryError('');
  };

  const handleAddInspection = (e) => {
    e.preventDefault();
    if (!newInspection.office.trim() && !newInspection.reference.trim()) {
      setEntryError('Enter the inspecting office or acknowledgement reference.');
      return;
    }
    const dateError = validateLogDate(newInspection.date, 'Inspection request date');
    if (dateError) {
      setEntryError(dateError);
      return;
    }
    const privacyIssue = checkLogText(newInspection.office, newInspection.reference);
    if (privacyIssue) {
      setEntryError(privacyIssue);
      return;
    }
    const entry = {
      id: `ins-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: newInspection.date,
      office: newInspection.office.trim(),
      reference: newInspection.reference.trim(),
      status: newInspection.status,
    };
    updateActive(
      { inspectionRequests: [...(activeDraft.inspectionRequests || []), entry] },
      'Inspection request logged',
    );
    setNewInspection({ date: '', office: '', reference: '', status: 'requested' });
    setEntryError('');
  };

  const handleAddNotice = (e) => {
    e.preventDefault();
    if (!newNotice.summary.trim()) {
      setEntryError('Describe the deficiency or correction asked in the notice.');
      return;
    }
    const dateError = validateLogDate(newNotice.date, 'Notice date');
    if (dateError) {
      setEntryError(dateError);
      return;
    }
    if (newNotice.dueDate && !isValidIsoDate(newNotice.dueDate)) {
      setEntryError('Response due date must be a valid YYYY-MM-DD date.');
      return;
    }
    const privacyIssue = checkLogText(newNotice.reference, newNotice.summary);
    if (privacyIssue) {
      setEntryError(privacyIssue);
      return;
    }
    const entry = {
      id: `not-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: newNotice.date,
      dueDate: newNotice.dueDate,
      reference: newNotice.reference.trim(),
      summary: newNotice.summary.trim(),
      resolved: false,
    };
    updateActive(
      { correctionNotices: [...(activeDraft.correctionNotices || []), entry] },
      'Correction notice logged',
    );
    setNewNotice({ date: '', dueDate: '', reference: '', summary: '' });
    setEntryError('');
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseImportedDraft(text);
      if (!result.ok) {
        setImportMessage(`Import rejected: ${result.error}`);
        return;
      }
      const imported = {
        ...result.draft,
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };
      persist(
        [...storeState.drafts, imported],
        imported.id,
        'Offline backup imported',
      );
      setImportMessage('Backup imported. Re-verify the current scheme order and dates.');
    } catch {
      setImportMessage('Could not read the selected file.');
    }
  };

  const activeOrder = evaluation.schemeOrder.activeOrder;
  const safeGrievanceUrl = safeHttpUrl(evaluation.grievancePlan.officialUrl);
  const curatedDistrict = isCuratedDistrict(activeDraft.districtId);

  return (
    <div className={`drh-hub${lowDataMode ? ' drh-compact' : ''}`}>
      <a className="drh-skip-link drh-no-print" href="#drh-main-content">
        Skip to disaster relief organizer
      </a>
      <header className="drh-header">
        <Link className="drh-back-link drh-no-print" to="/learn">
          All learning tools
        </Link>
        <h1>District Disaster Relief Compensation Application Status &amp; Missing Document Hub</h1>
        <p className="drh-lead">
          Organize relief or damage-compensation applications, track inspection stages and written
          updates, identify missing or inconsistent records, and prepare grievance follow-ups — all
          offline in your browser.
        </p>
      </header>

      <nav className="drh-jump-nav drh-no-print" aria-label="Workspace sections">
        <a href="#drh-sec-channels">Channels</a>
        <a href="#drh-sec-app">1. Application</a>
        <a href="#drh-sec-survey">2. Survey</a>
        <a href="#drh-sec-checklist">3. Checklist</a>
        <a href="#drh-sec-logs">4. Updates &amp; Notices</a>
        <a href="#drh-sec-grievance">5. Grievance</a>
        <a href="#drh-sec-sources">6. Verified Sources</a>
        <a href="#drh-sec-export">7. Backup</a>
      </nav>

      <main id="drh-main-content">

      <div
        className={`drh-status-bar${!connectivity.online ? ' drh-status-bar--offline' : ''}`}
        role="status"
      >
        <span>
          <strong>
            {!connectivity.online
              ? 'Offline mode'
              : connectivity.slow
                ? 'Low-connectivity detected'
                : 'Ready (offline-first)'}
          </strong>{' '}
          · {saveMessage}
        </span>
        <label className="drh-check-row drh-no-print">
          <input
            type="checkbox"
            checked={lowDataMode}
            onChange={(e) => setLowDataMode(e.target.checked)}
          />
          Low-data compact view
        </label>
      </div>

      {storeState.warning && (
        <div className="drh-notice drh-notice--warn" role="alert">
          <strong>Offline storage notice</strong>
          <p>{storeState.warning}</p>
        </div>
      )}

      <div className="drh-notice" role="note">
        <strong>No compensation calculation · Privacy-first notice</strong>
        <p>
          This hub never calculates, estimates, or promises compensation amounts and does not submit
          government or insurance applications. Eligibility and payout rules depend strictly on the
          authoritative scheme order and verified official inputs. Never enter bank account numbers,
          IFSC codes, UPI IDs, OTPs, passwords, Aadhaar, or PAN details.
        </p>
      </div>

      <section className="drh-summary-strip" aria-label="Resolution summary">
        <div className="drh-metric">
          <span className="drh-metric-value">{evaluation.missingDocuments.length}</span>
          <span className="drh-metric-label">Missing required docs</span>
        </div>
        <div className="drh-metric">
          <span className="drh-metric-value">{evaluation.inconsistentDocuments.length}</span>
          <span className="drh-metric-label">Inconsistent docs</span>
        </div>
        <div className="drh-metric">
          <span className="drh-metric-value">{evaluation.recordInconsistencies.length}</span>
          <span className="drh-metric-label">Record contradictions</span>
        </div>
        <div className="drh-metric">
          <span className="drh-metric-value">{evaluation.surveyMismatches.length}</span>
          <span className="drh-metric-label">Survey mismatches</span>
        </div>
        <div className="drh-metric">
          <span className="drh-metric-value">{evaluation.jointIssues.length}</span>
          <span className="drh-metric-label">Joint applicant checks</span>
        </div>
        <div className="drh-metric">
          <span className="drh-metric-value">{evaluation.schemeOrder.alerts.length}</span>
          <span className="drh-metric-label">Scheme order alerts</span>
        </div>
        <div className="drh-metric">
          <span className="drh-metric-value">{evaluation.openCorrectionNotices.length}</span>
          <span className="drh-metric-label">Open notices</span>
        </div>
      </section>

      {evaluation.validationErrors.length > 0 && (
        <div className="drh-notice drh-notice--danger" role="alert">
          <strong>Privacy / validation check needed</strong>
          <ul>
            {evaluation.validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.schemeOrder.hasRevisionAlert && (
        <div className="drh-notice drh-notice--warn" role="alert">
          <strong>Revised scheme order / verification update</strong>
          {evaluation.schemeOrder.alerts.map((alert) => (
            <p key={alert.id}>
              <strong>{alert.title}:</strong> {alert.detail}
            </p>
          ))}
          {activeOrder && activeDraft.citedSchemeOrderRef !== activeOrder.schemeOrderRef && (
            <div className="drh-actions drh-no-print">
              <button
                type="button"
                className="drh-btn"
                onClick={() =>
                  updateActive(
                    { citedSchemeOrderRef: activeOrder.schemeOrderRef },
                    `Updated order reference to ${activeOrder.schemeOrderRef}`,
                  )
                }
              >
                Update draft to latest reference ({activeOrder.schemeOrderRef})
              </button>
            </div>
          )}
        </div>
      )}

      <section className="drh-card drh-no-print" aria-label="Offline draft controls">
        <h2>Offline drafts</h2>
        <div className="drh-grid">
          <div className="drh-field">
            <label htmlFor="drh-draft-select">Active draft</label>
            <select
              id="drh-draft-select"
              className="drh-select"
              value={activeDraft.id}
              onChange={(e) => persist(storeState.drafts, e.target.value, 'Switched draft')}
            >
              {storeState.drafts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title || 'Untitled draft'} ({d.pathway})
                </option>
              ))}
            </select>
          </div>
          <div className="drh-field">
            <label htmlFor="drh-draft-title">Draft label (no personal names)</label>
            <input
              id="drh-draft-title"
              className="drh-input"
              maxLength={120}
              value={activeDraft.title}
              onChange={(e) => updateActive({ title: e.target.value }, 'Renamed draft')}
            />
          </div>
        </div>
        <div className="drh-actions">
          <button type="button" className="drh-btn" onClick={handleCreateDraft}>
            New draft
          </button>
          <button type="button" className="drh-btn" onClick={handleDeleteActive}>
            Delete active draft
          </button>
          <button
            type="button"
            className="drh-btn drh-btn--danger"
            onClick={handleClearAll}
          >
            Clear all hub drafts
          </button>
        </div>
      </section>

      <section id="drh-sec-channels" className="drh-card" aria-label="Channel distinction">
        <h2>Understand the compensation channel</h2>
        <p className="drh-muted">
          Government disaster relief and private/regulated insurance are completely separate tracks.
          Confirm rules and disclosure requirements with the competent authority for your district.
        </p>
        <div className="drh-table-wrap">
          <table className="drh-table" aria-label="Compensation channel comparison">
            <thead>
              <tr>
                <th>Channel</th>
                <th>Payer / Authority</th>
                <th>How it differs</th>
                <th>Grievance / Escalation</th>
              </tr>
            </thead>
            <tbody>
              {COMPENSATION_CHANNELS.map((ch) => (
                <tr key={ch.id}>
                  <td>
                    <span className={channelBadgeClass(ch.category)}>
                      {ch.category === 'insurance'
                        ? 'Insurance'
                        : ch.category === 'government'
                          ? 'Government'
                          : 'Statutory / Other'}
                    </span>
                    <br />
                    <strong>{ch.label}</strong>
                  </td>
                  <td>{ch.payerKind}</td>
                  <td>{ch.keyDistinction}</td>
                  <td>{ch.grievanceChannel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="drh-sec-app" className="drh-card" aria-label="Application details">
        <h2>1. Application &amp; jurisdiction details</h2>
        {!curatedDistrict && (
          <div className="drh-notice" role="note">
            <strong>Unlisted district — All-India framework view</strong>
            <p>
              Your district is not individually listed yet, so All-India framework guidance is shown.
              Confirm operative State/UT relief orders and local survey offices directly via{' '}
              <a href="https://services.india.gov.in/" target="_blank" rel="noopener noreferrer">
                services.india.gov.in
              </a>{' '}
              or your District Collectorate.
            </p>
          </div>
        )}
        <div className="drh-grid">
          <div className="drh-field">
            <label htmlFor="drh-district">District / Jurisdiction</label>
            <select
              id="drh-district"
              className="drh-select"
              value={activeDraft.districtId}
              onChange={(e) => {
                const districtId = e.target.value;
                updateActive({ districtId }, 'District updated');
              }}
            >
              {DISTRICT_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.districtName} — {d.stateName}
                </option>
              ))}
            </select>
          </div>

          <div className="drh-field">
            <label htmlFor="drh-pathway">Incident category</label>
            <select
              id="drh-pathway"
              className="drh-select"
              value={activeDraft.pathway}
              onChange={(e) => updateActive({ pathway: e.target.value }, 'Incident category updated')}
            >
              {INCIDENT_PATHWAYS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drh-field">
            <label htmlFor="drh-channel">Compensation channel</label>
            <select
              id="drh-channel"
              className="drh-select"
              value={activeDraft.channelType}
              onChange={(e) => updateActive({ channelType: e.target.value }, 'Channel updated')}
            >
              {COMPENSATION_CHANNELS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drh-field">
            <label htmlFor="drh-app-status">Application status</label>
            <select
              id="drh-app-status"
              className="drh-select"
              value={activeDraft.applicationStatus}
              onChange={(e) =>
                updateActive({ applicationStatus: e.target.value }, 'Application status updated')
              }
            >
              {APPLICATION_STATUS_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="drh-field">
            <label htmlFor="drh-app-ref">Application reference (non-sensitive token)</label>
            <input
              id="drh-app-ref"
              className="drh-input"
              maxLength={60}
              placeholder="e.g. RELIEF-2026-0412"
              value={activeDraft.applicationRef}
              onChange={(e) =>
                updateActive({ applicationRef: e.target.value }, 'Application ref updated')
              }
            />
          </div>

          <div className="drh-field">
            <label htmlFor="drh-order-ref">Cited scheme order / GO reference</label>
            <input
              id="drh-order-ref"
              className="drh-input"
              maxLength={80}
              placeholder="e.g. UP-RAHAT-ORDER-2026-R2"
              value={activeDraft.citedSchemeOrderRef}
              onChange={(e) =>
                updateActive({ citedSchemeOrderRef: e.target.value }, 'Order reference updated')
              }
            />
            {activeOrder && (
              <span className="drh-muted">
                Active verified order: <strong>{activeOrder.schemeOrderRef}</strong> (effective{' '}
                {activeOrder.effectiveDate}, verified {activeOrder.lastVerified})
                {activeOrder.supersedesOrderRef
                  ? ` · supersedes ${activeOrder.supersedesOrderRef}`
                  : ''}
              </span>
            )}
          </div>

          <div className="drh-field">
            <label htmlFor="drh-incident-date">Incident date</label>
            <input
              id="drh-incident-date"
              type="date"
              max={initialDate}
              className="drh-input"
              value={activeDraft.incidentDate}
              onChange={(e) => updateActive({ incidentDate: e.target.value }, 'Incident date updated')}
            />
          </div>

          <div className="drh-field">
            <label htmlFor="drh-app-date">Application submission date</label>
            <input
              id="drh-app-date"
              type="date"
              max={initialDate}
              className="drh-input"
              value={activeDraft.applicationDate}
              onChange={(e) =>
                updateActive({ applicationDate: e.target.value }, 'Submission date updated')
              }
            />
          </div>
        </div>

        <h3>Applicant structure (single vs joint applicants)</h3>
        <div className="drh-grid">
          <div className="drh-field">
            <label htmlFor="drh-applicant-mode">Applicant mode</label>
            <select
              id="drh-applicant-mode"
              className="drh-select"
              value={activeDraft.applicantMode}
              onChange={(e) => {
                const mode = e.target.value;
                updateActive(
                  {
                    applicantMode: mode,
                    jointApplicantCount: mode === 'joint' ? Math.max(2, activeDraft.jointApplicantCount || 2) : 1,
                    jointConsentStatus:
                      mode === 'joint'
                        ? activeDraft.jointConsentStatus === 'not_applicable'
                          ? 'pending'
                          : activeDraft.jointConsentStatus
                        : 'not_applicable',
                    ownershipShareStatus:
                      mode === 'joint'
                        ? activeDraft.ownershipShareStatus === 'not_applicable'
                          ? 'unclear'
                          : activeDraft.ownershipShareStatus
                        : 'not_applicable',
                  },
                  'Applicant mode updated',
                );
              }}
            >
              <option value="single">Single applicant</option>
              <option value="joint">Joint applicants / co-owners / co-tenants</option>
            </select>
          </div>

          {activeDraft.applicantMode === 'joint' && (
            <>
              <div className="drh-field">
                <label htmlFor="drh-joint-count">Number of co-applicants</label>
                <input
                  id="drh-joint-count"
                  type="number"
                  min={1}
                  max={20}
                  className="drh-input"
                  value={activeDraft.jointApplicantCount}
                  onChange={(e) =>
                    updateActive(
                      { jointApplicantCount: Number(e.target.value) },
                      'Co-applicant count updated',
                    )
                  }
                />
              </div>
              <div className="drh-field">
                <label htmlFor="drh-joint-consent">Co-applicant consent status</label>
                <select
                  id="drh-joint-consent"
                  className="drh-select"
                  value={activeDraft.jointConsentStatus}
                  onChange={(e) =>
                    updateActive({ jointConsentStatus: e.target.value }, 'Consent status updated')
                  }
                >
                  {CO_APPLICANT_CONSENT_STATES.filter((o) => o.id !== 'not_applicable').map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="drh-field">
                <label htmlFor="drh-joint-shares">Ownership / tenancy share match</label>
                <select
                  id="drh-joint-shares"
                  className="drh-select"
                  value={activeDraft.ownershipShareStatus}
                  onChange={(e) =>
                    updateActive({ ownershipShareStatus: e.target.value }, 'Share status updated')
                  }
                >
                  {OWNERSHIP_SHARE_STATES.filter((o) => o.id !== 'not_applicable').map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <label className="drh-check-row">
                <input
                  type="checkbox"
                  checked={Boolean(activeDraft.hasDuplicateIndividualRef)}
                  onChange={(e) =>
                    updateActive(
                      { hasDuplicateIndividualRef: e.target.checked },
                      'Duplicate reference flag updated',
                    )
                  }
                />
                Separate individual application also exists
              </label>
              <label className="drh-check-row">
                <input
                  type="checkbox"
                  checked={Boolean(activeDraft.hasDeceasedCoOwner)}
                  onChange={(e) =>
                    updateActive(
                      { hasDeceasedCoOwner: e.target.checked },
                      'Heirship requirement flag updated',
                    )
                  }
                />
                Claim involves deceased co-owner / legal heirs
              </label>
            </>
          )}
        </div>

        {evaluation.jointIssues.length > 0 && (
          <div className="drh-notice drh-notice--warn" role="status">
            <strong>Joint applicant resolution checks</strong>
            <ul>
              {evaluation.jointIssues.map((item) => (
                <li key={item.id}>
                  <strong>{item.title}:</strong> {item.detail}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section id="drh-sec-survey" className="drh-card" aria-label="Survey and inspection comparison">
        <h2>2. Survey / inspection stage &amp; mismatch check</h2>
        <div className="drh-grid">
          <div className="drh-field">
            <label htmlFor="drh-survey-stage">Survey / inspection stage</label>
            <select
              id="drh-survey-stage"
              className="drh-select"
              value={activeDraft.surveyStage}
              onChange={(e) =>
                updateActive({ surveyStage: e.target.value }, 'Survey stage updated')
              }
            >
              {SURVEY_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="drh-field">
            <label htmlFor="drh-survey-date">Survey date</label>
            <input
              id="drh-survey-date"
              type="date"
              max={initialDate}
              className="drh-input"
              value={activeDraft.surveyDate}
              onChange={(e) => updateActive({ surveyDate: e.target.value }, 'Survey date updated')}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-survey-ref">Survey / panchnama reference</label>
            <input
              id="drh-survey-ref"
              className="drh-input"
              maxLength={60}
              placeholder="e.g. SRV-TEH-2026-19"
              value={activeDraft.surveyRef}
              onChange={(e) => updateActive({ surveyRef: e.target.value }, 'Survey ref updated')}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-survey-pathway">Category recorded on survey</label>
            <select
              id="drh-survey-pathway"
              className="drh-select"
              value={activeDraft.surveyPathwayRecorded}
              onChange={(e) =>
                updateActive(
                  { surveyPathwayRecorded: e.target.value },
                  'Surveyed category updated',
                )
              }
            >
              <option value="">Same / not yet recorded</option>
              {INCIDENT_PATHWAYS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="drh-field">
            <label htmlFor="drh-reported-severity">Reported damage severity</label>
            <select
              id="drh-reported-severity"
              className="drh-select"
              value={activeDraft.reportedSeverity}
              onChange={(e) =>
                updateActive({ reportedSeverity: e.target.value }, 'Reported severity updated')
              }
            >
              {DAMAGE_SEVERITY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="drh-field">
            <label htmlFor="drh-survey-severity">Severity on survey report</label>
            <select
              id="drh-survey-severity"
              className="drh-select"
              value={activeDraft.surveySeverity}
              onChange={(e) =>
                updateActive({ surveySeverity: e.target.value }, 'Survey severity updated')
              }
            >
              {DAMAGE_SEVERITY_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="drh-field">
            <label htmlFor="drh-reported-units">Reported units / plots</label>
            <input
              id="drh-reported-units"
              type="number"
              min={1}
              max={100}
              className="drh-input"
              value={activeDraft.reportedUnitCount}
              onChange={(e) =>
                updateActive(
                  { reportedUnitCount: Number(e.target.value) },
                  'Reported units updated',
                )
              }
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-survey-units">Units / plots recorded in survey</label>
            <input
              id="drh-survey-units"
              type="number"
              min={0}
              max={100}
              className="drh-input"
              placeholder="Leave blank if pending"
              value={activeDraft.surveyUnitCount}
              onChange={(e) =>
                updateActive(
                  { surveyUnitCount: e.target.value },
                  'Surveyed units updated',
                )
              }
            />
          </div>
        </div>

        {evaluation.surveyMismatches.length > 0 && (
          <div className="drh-notice drh-notice--danger" role="status">
            <strong>Survey / record mismatches detected</strong>
            <ul>
              {evaluation.surveyMismatches.map((m) => (
                <li key={m.id}>
                  <strong>{m.title}:</strong> {m.detail}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section id="drh-sec-checklist" className="drh-card" aria-label="Document checklist">
        <h2>3. Verified-guidance document checklist</h2>
        {evaluation.recordInconsistencies.length > 0 && (
          <div className="drh-notice drh-notice--warn" role="status">
            <strong>Record inconsistencies &amp; missing links detected</strong>
            <ul>
              {evaluation.recordInconsistencies.map((item) => (
                <li key={item.id}>
                  <strong>{item.title}:</strong> {item.detail}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="drh-muted">
          Generated for <strong>{evaluation.district.districtName}</strong> ·{' '}
          <strong>
            {INCIDENT_PATHWAYS.find((p) => p.id === activeDraft.pathway)?.label}
          </strong>{' '}
          ·{' '}
          <strong>
            {COMPENSATION_CHANNELS.find((c) => c.id === activeDraft.channelType)?.label}
          </strong>
          {activeDraft.applicantMode === 'joint' ? ' · Joint applicants' : ''}. Mark items as
          missing, needs correction, or inconsistent to track resolution steps.
        </p>

        <ul className="drh-list">
          {evaluation.checklist.map((doc) => (
            <li key={doc.id} className="drh-checklist-row">
              <div className="drh-checklist-info">
                <strong>
                  {doc.label}{' '}
                  <span
                    className={`drh-badge ${
                      doc.status === 'inconsistent'
                        ? 'drh-badge--high'
                        : doc.status === 'missing' && doc.required
                          ? 'drh-badge--medium'
                          : doc.status === 'have' || doc.status === 'submitted'
                            ? 'drh-badge--ok'
                            : 'drh-badge--other'
                    }`}
                  >
                    {doc.required ? 'Required' : 'If applicable'}
                  </span>{' '}
                  {doc.sourceTagged && (
                    <span className="drh-badge drh-badge--gov">Order update</span>
                  )}
                </strong>
                <span className="drh-muted">{doc.detail}</span>
              </div>
              <div className="drh-field">
                <label htmlFor={`drh-doc-${doc.id}`}>Status</label>
                <select
                  id={`drh-doc-${doc.id}`}
                  className="drh-select"
                  value={doc.status}
                  onChange={(e) => handleDocStatusChange(doc.id, e.target.value)}
                >
                  {DOCUMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="drh-sec-logs" className="drh-card" aria-label="Status updates, inspections, and notices">
        <h2>4. Written status updates, inspection requests &amp; correction notices</h2>
        {entryError && (
          <div className="drh-notice drh-notice--danger" role="alert">
            <strong>Cannot add entry</strong>
            <p>{entryError}</p>
          </div>
        )}

        <h3>Written status updates</h3>
        <form className="drh-grid drh-no-print" onSubmit={handleAddUpdate}>
          <div className="drh-field">
            <label htmlFor="drh-upd-date">Update date</label>
            <input
              id="drh-upd-date"
              type="date"
              max={initialDate}
              className="drh-input"
              value={newUpdate.date}
              onChange={(e) => setNewUpdate({ ...newUpdate, date: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-upd-ref">Reference / letter no.</label>
            <input
              id="drh-upd-ref"
              className="drh-input"
              maxLength={60}
              value={newUpdate.reference}
              onChange={(e) => setNewUpdate({ ...newUpdate, reference: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-upd-summary">Written status summary</label>
            <input
              id="drh-upd-summary"
              className="drh-input"
              maxLength={240}
              placeholder="e.g. File moved to SDM review"
              value={newUpdate.summary}
              onChange={(e) => setNewUpdate({ ...newUpdate, summary: e.target.value })}
            />
          </div>
          <label className="drh-check-row">
            <input
              type="checkbox"
              checked={newUpdate.writtenCopy}
              onChange={(e) => setNewUpdate({ ...newUpdate, writtenCopy: e.target.checked })}
            />
            Written copy kept offline
          </label>
          <div className="drh-actions">
            <button type="submit" className="drh-btn drh-btn--primary">
              Add status update
            </button>
          </div>
        </form>
        {(activeDraft.statusUpdates || []).length === 0 ? (
          <p className="drh-muted">No written status updates logged yet.</p>
        ) : (
          <ul className="drh-list">
            {activeDraft.statusUpdates.map((item) => (
              <li key={item.id} className="drh-list-item">
                <span>
                  <strong>{item.date || 'Undated'}</strong> · {item.reference || 'No reference'} ·{' '}
                  {item.summary}{' '}
                  <span className={`drh-badge ${item.writtenCopy ? 'drh-badge--ok' : 'drh-badge--medium'}`}>
                    {item.writtenCopy ? 'Written copy' : 'Verbal only'}
                  </span>
                </span>
                <button
                  type="button"
                  className="drh-btn drh-no-print"
                  onClick={() =>
                    updateActive(
                      {
                        statusUpdates: activeDraft.statusUpdates.filter((u) => u.id !== item.id),
                      },
                      'Status update removed',
                    )
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3>Inspection / re-inspection requests</h3>
        <form className="drh-grid drh-no-print" onSubmit={handleAddInspection}>
          <div className="drh-field">
            <label htmlFor="drh-ins-date">Request date</label>
            <input
              id="drh-ins-date"
              type="date"
              max={initialDate}
              className="drh-input"
              value={newInspection.date}
              onChange={(e) => setNewInspection({ ...newInspection, date: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-ins-office">Office / authority</label>
            <input
              id="drh-ins-office"
              className="drh-input"
              maxLength={100}
              placeholder="e.g. Tehsil Office / Insurer Desk"
              value={newInspection.office}
              onChange={(e) => setNewInspection({ ...newInspection, office: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-ins-ref">Acknowledgement ref</label>
            <input
              id="drh-ins-ref"
              className="drh-input"
              maxLength={60}
              value={newInspection.reference}
              onChange={(e) => setNewInspection({ ...newInspection, reference: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-ins-status">Request status</label>
            <select
              id="drh-ins-status"
              className="drh-select"
              value={newInspection.status}
              onChange={(e) => setNewInspection({ ...newInspection, status: e.target.value })}
            >
              <option value="requested">Requested</option>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="drh-actions">
            <button type="submit" className="drh-btn drh-btn--primary">
              Add inspection request
            </button>
          </div>
        </form>
        {(activeDraft.inspectionRequests || []).length === 0 ? (
          <p className="drh-muted">No inspection requests logged yet.</p>
        ) : (
          <ul className="drh-list">
            {activeDraft.inspectionRequests.map((item) => (
              <li key={item.id} className="drh-list-item">
                <span>
                  <strong>{item.date || 'Undated'}</strong> · {item.office || 'Authority'} · Ref:{' '}
                  {item.reference || 'None'} · <em>{item.status}</em>
                </span>
                <div className="drh-actions drh-no-print">
                  <button
                    type="button"
                    className="drh-btn"
                    onClick={() =>
                      updateActive(
                        {
                          inspectionRequests: activeDraft.inspectionRequests.map((r) =>
                            r.id === item.id
                              ? { ...r, status: r.status === 'completed' ? 'requested' : 'completed' }
                              : r,
                          ),
                        },
                        'Inspection status toggled',
                      )
                    }
                  >
                    {item.status === 'completed' ? 'Reopen' : 'Mark completed'}
                  </button>
                  <button
                    type="button"
                    className="drh-btn"
                    onClick={() =>
                      updateActive(
                        {
                          inspectionRequests: activeDraft.inspectionRequests.filter(
                            (r) => r.id !== item.id,
                          ),
                        },
                        'Inspection request removed',
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <h3>Correction / deficiency notices</h3>
        <form className="drh-grid drh-no-print" onSubmit={handleAddNotice}>
          <div className="drh-field">
            <label htmlFor="drh-not-date">Notice date</label>
            <input
              id="drh-not-date"
              type="date"
              max={initialDate}
              className="drh-input"
              value={newNotice.date}
              onChange={(e) => setNewNotice({ ...newNotice, date: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-not-due">Response due date</label>
            <input
              id="drh-not-due"
              type="date"
              className="drh-input"
              value={newNotice.dueDate}
              onChange={(e) => setNewNotice({ ...newNotice, dueDate: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-not-ref">Notice reference</label>
            <input
              id="drh-not-ref"
              className="drh-input"
              maxLength={60}
              value={newNotice.reference}
              onChange={(e) => setNewNotice({ ...newNotice, reference: e.target.value })}
            />
          </div>
          <div className="drh-field">
            <label htmlFor="drh-not-summary">Deficiency / correction requested</label>
            <input
              id="drh-not-summary"
              className="drh-input"
              maxLength={240}
              placeholder="e.g. Co-owner consent slip missing"
              value={newNotice.summary}
              onChange={(e) => setNewNotice({ ...newNotice, summary: e.target.value })}
            />
          </div>
          <div className="drh-actions">
            <button type="submit" className="drh-btn drh-btn--primary">
              Add correction notice
            </button>
          </div>
        </form>
        {(activeDraft.correctionNotices || []).length === 0 ? (
          <p className="drh-muted">No correction or deficiency notices logged yet.</p>
        ) : (
          <ul className="drh-list">
            {activeDraft.correctionNotices.map((item) => (
              <li key={item.id} className="drh-list-item">
                <span>
                  <strong>{item.date || 'Undated'}</strong> · Ref: {item.reference || 'None'} · Due:{' '}
                  {item.dueDate || 'Not listed'} · {item.summary}{' '}
                  <span className={`drh-badge ${item.resolved ? 'drh-badge--ok' : 'drh-badge--high'}`}>
                    {item.resolved ? 'Resolved' : 'Open'}
                  </span>
                </span>
                <div className="drh-actions drh-no-print">
                  <button
                    type="button"
                    className="drh-btn"
                    onClick={() =>
                      updateActive(
                        {
                          correctionNotices: activeDraft.correctionNotices.map((n) =>
                            n.id === item.id ? { ...n, resolved: !n.resolved } : n,
                          ),
                        },
                        'Notice status updated',
                      )
                    }
                  >
                    {item.resolved ? 'Mark open' : 'Mark resolved'}
                  </button>
                  <button
                    type="button"
                    className="drh-btn"
                    onClick={() =>
                      updateActive(
                        {
                          correctionNotices: activeDraft.correctionNotices.filter(
                            (n) => n.id !== item.id,
                          ),
                        },
                        'Notice removed',
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="drh-sec-grievance" className="drh-card" aria-label="Appeal and grievance routes">
        <h2>5. Appeal &amp; grievance route</h2>
        <div
          className={`drh-notice ${
            evaluation.grievancePlan.isInsurance ? 'drh-notice--insurance' : ''
          }`}
        >
          <strong>{evaluation.grievancePlan.channelLabel}</strong>
          <p>{evaluation.grievancePlan.distinctionWarning}</p>
        </div>
        <p>
          <strong>Primary authority:</strong> {evaluation.grievancePlan.primaryAuthority}
          <br />
          <strong>Escalation route:</strong> {evaluation.grievancePlan.routeSummary}
          <br />
          {safeGrievanceUrl && (
            <a href={safeGrievanceUrl} target="_blank" rel="noopener noreferrer">
              Open official portal (external site)
            </a>
          )}
          {!connectivity.online && (
            <span className="drh-muted" style={{ display: 'block', marginTop: '0.25rem' }}>
              Offline now — external portal links require connectivity; your drafts and exports
              continue to work offline.
            </span>
          )}
        </p>
        <ol>
          {evaluation.grievancePlan.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section id="drh-sec-sources" className="drh-card" aria-label="Verified official sources">
        <h2>6. Verified authority sources &amp; scheme orders</h2>
        <p className="drh-muted">
          Every source lists its issuing authority, jurisdiction, effective date, and last
          verification date. Confirm live deadlines and operative event orders directly with the
          official office.
        </p>
        <div className="drh-sources-grid">
          {evaluation.applicableSources.map((src) => {
            const freshness = getSourceFreshness(src, initialDate);
            const safeSrcUrl = safeHttpUrl(src.url);
            return (
              <article key={src.id} className="drh-source-card">
                <div>
                  <span
                    className={`drh-badge ${
                      src.isGovernment ? 'drh-badge--gov' : 'drh-badge--ins'
                    }`}
                  >
                    {src.isGovernment ? 'Government authority' : 'Insurance / Regulator'}
                  </span>{' '}
                  <span
                    className={`drh-badge ${
                      freshness.code === 'verified' ? 'drh-badge--ok' : 'drh-badge--medium'
                    }`}
                  >
                    {freshness.code === 'verified' ? 'Verified' : freshness.label}
                  </span>
                </div>
                <strong>{src.authority}</strong>
                <p className="drh-source-meta">
                  Jurisdiction: {src.jurisdiction}
                  <br />
                  Order ref: {src.schemeOrderRef}
                  {src.supersedesOrderRef ? ` (supersedes ${src.supersedesOrderRef})` : ''}
                  <br />
                  Effective date: {src.effectiveDate} · Last verified: {src.lastVerified}
                </p>
                {!lowDataMode && <p>{src.guidanceNote}</p>}
                {src.orderChangeSummary && (
                  <p className="drh-source-meta">
                    <strong>Revision note:</strong> {src.orderChangeSummary}
                  </p>
                )}
                {safeSrcUrl && (
                  <a href={safeSrcUrl} target="_blank" rel="noopener noreferrer">
                    {src.portalLabel} (leaves Civic Help Setu)
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section id="drh-sec-export" className="drh-card" aria-label="Private notes and offline export">
        <h2>7. Notes &amp; offline backup / summary export</h2>
        <div className="drh-field">
          <label htmlFor="drh-private-notes">
            Private follow-up notes (no bank details, IFSC, UPI, OTP, Aadhaar, or phone numbers)
          </label>
          <textarea
            id="drh-private-notes"
            className="drh-textarea"
            maxLength={1000}
            value={activeDraft.privateNotes}
            onChange={(e) => updateActive({ privateNotes: e.target.value }, 'Notes updated')}
          />
        </div>

        <label className="drh-check-row drh-no-print">
          <input
            type="checkbox"
            disabled={!evaluation.readyForExport}
            checked={exportApproved}
            onChange={(e) =>
              setExportConfirmedText(e.target.checked ? redactedSummary : '')
            }
          />
          I reviewed this summary and confirmed it contains no bank credentials, OTPs, or sensitive
          personal identifiers.
        </label>

        {evaluation.readyForExport && <pre className="drh-pre">{redactedSummary}</pre>}

        <div className="drh-actions drh-no-print">
          <button
            type="button"
            className="drh-btn drh-btn--primary"
            disabled={!exportApproved}
            onClick={() =>
              downloadTextFile(
                redactedSummary,
                `disaster-relief-summary-${activeDraft.pathway}.txt`,
                'text/plain',
              )
            }
          >
            Download summary (.txt)
          </button>
          <button
            type="button"
            className="drh-btn"
            disabled={!exportApproved}
            onClick={() =>
              downloadTextFile(
                JSON.stringify(sanitizeDraft(activeDraft), null, 2),
                `disaster-relief-draft-${activeDraft.pathway}.json`,
                'application/json',
              )
            }
          >
            Export offline backup (.json)
          </button>
          <button
            type="button"
            className="drh-btn"
            disabled={!exportApproved}
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print summary
          </button>
        </div>

        <div className="drh-field drh-no-print" style={{ marginTop: '1rem' }}>
          <label htmlFor="drh-import-json">Restore offline draft backup (.json)</label>
          <input
            id="drh-import-json"
            type="file"
            accept=".json,application/json"
            className="drh-input"
            onChange={handleImportJson}
          />
          {importMessage && (
            <p className="drh-muted" role="status">
              {importMessage}
            </p>
          )}
        </div>
      </section>
      </main>
    </div>
  );
}
