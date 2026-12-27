import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BENEFIT_MYTH_VS_REALITY,
  CATALOG_REFERENCE_DATE,
  CORRECTION_CHANNELS,
  ILLUSTRATIVE_DEMO_LOG_ENTRY,
  MISMATCH_CATEGORIES,
  NO_BENEFIT_GUARANTEE_GUARDRAIL,
  PROVENANCE_TYPES,
  RECORD_SAFETY_URGENT_CALLOUT,
  STATE_WELFARE_CONTEXTS,
  SUPPORT_AND_GRIEVANCE_RECORDS,
  TRACKER_CHANNELS,
  TRACKER_STATUS_OPTIONS,
  WORKER_WORK_PROFILES,
} from './catalog.js';
import {
  buildPreparationPlan,
  diagnoseMismatchAndRoute,
  evaluateTrackerEntry,
  exportSupportCatalogToCsv,
  exportTrackerToCsv,
  filterSupportRecords,
  resolveSelfCheckChecklist,
  resolveSupportRecord,
  validatePreparationPlan,
  validateTrackerEntry,
} from './guideEngine.js';
import { isSafeAuthorityUrl } from './privacy.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import './guide.css';

const TABS = [
  { key: 'mismatch_channels', label: '1. Mismatch Categories & Official Channels' },
  { key: 'safe_checklist', label: '2. Safe Self-Check Checklist (No OTP / IDs)' },
  { key: 'gig_record_safety', label: '3. Gig Welfare-Board Separation & Plan' },
  { key: 'support_tracker', label: '4. Official Support, Grievance & Tracker' },
];

function downloadFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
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

function getFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'epcg-badge epcg-badge-ok';
  if (status === 'aging') return 'epcg-badge epcg-badge-warn';
  return 'epcg-badge epcg-badge-bad';
}

export default function EShramCorrectionGuide() {
  const [activeTab, setActiveTab] = useState('mismatch_channels');
  const [hasUserMutated, setHasUserMutated] = useState(false);

  // Tab 1: Mismatch triage & channel routing
  const [mismatchId, setMismatchId] = useState('aadhaar_demographic');
  const [workProfileId, setWorkProfileId] = useState('platform_gig_worker');
  const [stateContextId, setStateContextId] = useState('central_only');
  const [hasActiveAadhaarMobile, setHasActiveAadhaarMobile] = useState('yes');

  // Tab 2: Non-PII / Non-OTP self-check checklist
  const [checkedItemIds, setCheckedItemIds] = useState(() => {
    const loaded = loadGuideState('workspace');
    return Array.isArray(loaded.state?.checkedItemIds) ? loaded.state.checkedItemIds : [];
  });

  // Tab 3: Local non-sensitive preparation plan builder
  const [workerContext, setWorkerContext] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.workerContext === 'string' ? loaded.state.workerContext : '';
  });
  const [mismatchSummary, setMismatchSummary] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.mismatchSummary === 'string'
      ? loaded.state.mismatchSummary
      : '';
  });
  const [welfareBoardNote, setWelfareBoardNote] = useState(() => {
    const loaded = loadGuideState('workspace');
    return typeof loaded.state?.welfareBoardNote === 'string'
      ? loaded.state.welfareBoardNote
      : '';
  });
  const [planErrors, setPlanErrors] = useState([]);
  const [generatedPlan, setGeneratedPlan] = useState('');
  const [planStatusMsg, setPlanStatusMsg] = useState('');

  // Tab 4: Support & Grievance Directory filters + Local Masked Tracker
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [recordSearch, setRecordSearch] = useState('');

  const [trackerEntries, setTrackerEntries] = useState(() => {
    const loaded = loadGuideState('workspace');
    return Array.isArray(loaded.state?.trackerEntries) ? loaded.state.trackerEntries : [];
  });
  const [newMaskedTag, setNewMaskedTag] = useState('');
  const [newChannelId, setNewChannelId] = useState('eshram_self');
  const [newMismatchId, setNewMismatchId] = useState('aadhaar_demographic');
  const [newSubmittedDate, setNewSubmittedDate] = useState('');
  const [newLastCheckedDate, setNewLastCheckedDate] = useState('');
  const [newTrackerStatus, setNewTrackerStatus] = useState('prepared_local');
  const [newTrackerNotes, setNewTrackerNotes] = useState('');
  const [trackerErrors, setTrackerErrors] = useState([]);
  const [trackerStatusMsg, setTrackerStatusMsg] = useState('');

  const tabRefs = useRef({});

  // Persist locally ONLY after explicit user action (zero initial localStorage writes)
  useEffect(() => {
    if (!hasUserMutated) return;
    saveGuideState('workspace', {
      checkedItemIds,
      trackerEntries,
      workerContext,
      mismatchSummary,
      welfareBoardNote,
    });
  }, [
    hasUserMutated,
    checkedItemIds,
    trackerEntries,
    workerContext,
    mismatchSummary,
    welfareBoardNote,
  ]);

  const diagnosis = useMemo(
    () =>
      diagnoseMismatchAndRoute({
        mismatchId,
        workProfileId,
        stateContextId,
        hasActiveAadhaarMobile,
      }),
    [mismatchId, workProfileId, stateContextId, hasActiveAadhaarMobile],
  );

  const checklistSummary = useMemo(
    () => resolveSelfCheckChecklist(checkedItemIds),
    [checkedItemIds],
  );

  const resolvedRecords = useMemo(
    () =>
      SUPPORT_AND_GRIEVANCE_RECORDS.map((rec) =>
        resolveSupportRecord(rec, CATALOG_REFERENCE_DATE),
      ),
    [],
  );

  const supportCategories = useMemo(
    () => [...new Set(SUPPORT_AND_GRIEVANCE_RECORDS.map((rec) => rec.category))],
    [],
  );

  const filteredRecords = useMemo(
    () =>
      filterSupportRecords(resolvedRecords, {
        category: categoryFilter,
        provenanceType: provenanceFilter,
        freshness: freshnessFilter,
        query: recordSearch,
      }),
    [resolvedRecords, categoryFilter, provenanceFilter, freshnessFilter, recordSearch],
  );

  const evaluatedTrackerEntries = useMemo(
    () => trackerEntries.map((entry) => evaluateTrackerEntry(entry, CATALOG_REFERENCE_DATE)),
    [trackerEntries],
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.key);
      tabRefs.current[targetTab.key]?.focus();
    }
  }

  function handleToggleChecklistItem(itemId) {
    setHasUserMutated(true);
    setCheckedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleGeneratePlan(event) {
    event.preventDefault();
    const draft = {
      workerContext,
      mismatchSummary,
      welfareBoardNote,
    };
    const check = validatePreparationPlan(draft);
    if (!check.valid) {
      setPlanErrors(check.errors);
      setPlanStatusMsg('Fix the safety or validation issues above before generating a plan.');
      return;
    }
    setPlanErrors([]);
    setHasUserMutated(true);
    const planText = buildPreparationPlan({
      workerContext,
      mismatchSummary,
      welfareBoardNote,
      diagnosis,
      checkedItemIds,
    });
    setGeneratedPlan(planText);
    setPlanStatusMsg('Generated local PII-free, OTP-free preparation plan.');
  }

  async function handleCopyPlan() {
    if (!generatedPlan) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(generatedPlan);
        setPlanStatusMsg('Copied preparation plan to clipboard.');
      }
    } catch {
      setPlanStatusMsg('Clipboard access unavailable — use Download .txt Plan instead.');
    }
  }

  function handleAddTrackerEntry(event) {
    event.preventDefault();
    const candidate = {
      id: `entry-${Date.now()}`,
      isIllustrativeDemo: false,
      maskedTag: newMaskedTag.trim(),
      channelId: newChannelId,
      mismatchId: newMismatchId,
      submittedDate: newSubmittedDate.trim(),
      lastCheckedDate: newLastCheckedDate.trim(),
      status: newTrackerStatus,
      notes: newTrackerNotes.trim(),
    };
    const check = validateTrackerEntry(candidate);
    if (!check.valid) {
      setTrackerErrors(check.errors);
      setTrackerStatusMsg('Fix the validation or record-safety errors before saving locally.');
      return;
    }
    setTrackerErrors([]);
    setHasUserMutated(true);
    setTrackerEntries((prev) => [candidate, ...prev]);
    setNewMaskedTag('');
    setNewSubmittedDate('');
    setNewLastCheckedDate('');
    setNewTrackerNotes('');
    setTrackerStatusMsg(`Saved masked local reference ${candidate.maskedTag}.`);
  }

  function handleLoadDemoTrackerEntry() {
    setHasUserMutated(true);
    setTrackerErrors([]);
    setTrackerEntries((prev) => {
      if (prev.some((item) => item.id === ILLUSTRATIVE_DEMO_LOG_ENTRY.id)) {
        return prev;
      }
      return [{ ...ILLUSTRATIVE_DEMO_LOG_ENTRY }, ...prev];
    });
    setTrackerStatusMsg('Loaded [Illustrative Demo] sample tracker entry locally.');
  }

  function handleUpdateTrackerStatus(entryId, nextStatus) {
    setHasUserMutated(true);
    setTrackerEntries((prev) =>
      prev.map((item) => (item.id === entryId ? { ...item, status: nextStatus } : item)),
    );
  }

  function handleDeleteTrackerEntry(entryId) {
    setHasUserMutated(true);
    setTrackerEntries((prev) => prev.filter((item) => item.id !== entryId));
    setTrackerStatusMsg('Removed local masked tracker entry.');
  }

  function handleClearAllLocalState() {
    clearGuideState('workspace');
    setHasUserMutated(false);
    setCheckedItemIds([]);
    setTrackerEntries([]);
    setWorkerContext('');
    setMismatchSummary('');
    setWelfareBoardNote('');
    setGeneratedPlan('');
    setPlanErrors([]);
    setPlanStatusMsg('Cleared all local checklist, plan, and tracker data.');
    setTrackerErrors([]);
    setTrackerStatusMsg('Cleared local tracker data.');
  }

  return (
    <div className="epcg-page">
      <Link className="epcg-breadcrumb" to="/learn">
        ← All Civic Learning Tools
      </Link>

      <header className="epcg-header">
        <span className="epcg-kicker">NSOC26 · Issue #3304 · e-Shram &amp; Record-Safety</span>
        <h1>Unorganised-Worker eShram Profile Correction and Record-Safety Guide</h1>
        <p className="epcg-subtitle">
          Understand official e-Shram correction channels, classify common registration-data
          mismatches, complete a safe self-check without sharing OTPs or full identity numbers,
          and keep your central e-Shram UAN separate from State gig-worker welfare boards.
        </p>
      </header>

      <div className="epcg-boundary-banner" role="region" aria-label="Benefit caveat and non-duplication boundary">
        <strong>NO GUARANTEE OF SPECIFIC BENEFITS &amp; NO DUPLICATE REGISTRATION</strong>
        <p>{NO_BENEFIT_GUARANTEE_GUARDRAIL}</p>
      </div>

      <div className="epcg-urgent-banner" role="region" aria-label="Record safety and official helplines">
        <strong>{RECORD_SAFETY_URGENT_CALLOUT.title}</strong>
        <div className="epcg-chip-row">
          {RECORD_SAFETY_URGENT_CALLOUT.numbers.map((num) => (
            <span key={num} className="epcg-chip">
              {num}
            </span>
          ))}
        </div>
        <p>{RECORD_SAFETY_URGENT_CALLOUT.instruction}</p>
      </div>

      <div className="epcg-tablist" role="tablist" aria-label="e-Shram guide sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[tab.key] = el;
              }}
              id={`epcg-tab-${tab.key}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`epcg-panel-${tab.key}`}
              tabIndex={isSelected ? 0 : -1}
              className="epcg-tab"
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'mismatch_channels' && (
        <section
          id="epcg-panel-mismatch_channels"
          role="tabpanel"
          aria-labelledby="epcg-tab-mismatch_channels"
          className="epcg-stack"
        >
          <div className="epcg-card">
            <h2>Common Profile Mismatch &amp; Official Correction Channel Router</h2>
            <p className="epcg-muted">
              Select your mismatch category, work profile, and Aadhaar mobile status (no OTPs or
              identity numbers are requested).
            </p>
            <div className="epcg-field-grid">
              <div className="epcg-field">
                <label htmlFor="epcg-mismatch-select">Common Profile Mismatch Category</label>
                <select
                  id="epcg-mismatch-select"
                  className="epcg-select"
                  value={mismatchId}
                  onChange={(e) => setMismatchId(e.target.value)}
                >
                  {MISMATCH_CATEGORIES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-work-profile-select">Worker / Platform Arrangement</label>
                <select
                  id="epcg-work-profile-select"
                  className="epcg-select"
                  value={workProfileId}
                  onChange={(e) => setWorkProfileId(e.target.value)}
                >
                  {WORKER_WORK_PROFILES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-state-context-select">State / Welfare-Board Context</label>
                <select
                  id="epcg-state-context-select"
                  className="epcg-select"
                  value={stateContextId}
                  onChange={(e) => setStateContextId(e.target.value)}
                >
                  {STATE_WELFARE_CONTEXTS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-mobile-status-select">
                  Is Your Aadhaar-Linked Mobile Active for Official Portal OTP?
                </label>
                <select
                  id="epcg-mobile-status-select"
                  className="epcg-select"
                  value={hasActiveAadhaarMobile}
                  onChange={(e) => setHasActiveAadhaarMobile(e.target.value)}
                >
                  <option value="yes">Yes — Aadhaar-linked SIM is active</option>
                  <option value="no">No — SIM lost, changed, or unlinked</option>
                  <option value="unsure">Unsure which mobile is linked</option>
                </select>
              </div>
            </div>

            <div className="epcg-stack" style={{ marginTop: '1rem' }}>
              <div className="epcg-alert-info">
                <strong>Primary Correction Channel: {diagnosis.primaryChannel.name}</strong>
                <p>
                  <strong>Why this happens:</strong> {diagnosis.mismatch.rootCause}
                </p>
                <p>
                  <strong>Upstream dependency:</strong> {diagnosis.mismatch.upstreamDependency}
                </p>
                <p>
                  <strong>State / Welfare-Board Registry:</strong>{' '}
                  {diagnosis.stateContext.boardName}
                </p>
                <p>
                  <strong>Self-service OTP update possible right now?</strong>{' '}
                  {diagnosis.selfServicePossible
                    ? 'Yes (via official register.eshram.gov.in / UMANG)'
                    : 'No — requires upstream UIDAI / CSC biometric or bank branch step first'}
                </p>
              </div>

              {diagnosis.warnings.map((warning) => (
                <div key={warning} className="epcg-alert-warn">
                  {warning}
                </div>
              ))}

              <div className="epcg-card">
                <h3>Recommended Resolution Steps</h3>
                <ol>
                  {diagnosis.actionSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="epcg-muted" style={{ marginTop: '0.5rem' }}>
                  <strong>Anti-duplication guardrail:</strong> {diagnosis.antiDuplicationNote}
                </p>
                <div className="epcg-chip-row" style={{ marginTop: '0.65rem' }}>
                  {diagnosis.verifiedLinks.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="epcg-link"
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="epcg-card">
            <h2>Official Correction Channels Compared</h2>
            <div className="epcg-table-wrap">
              <table className="epcg-table">
                <thead>
                  <tr>
                    <th>Official Channel</th>
                    <th>Authentication &amp; Cost</th>
                    <th>What It Can Fix</th>
                    <th>Limitations &amp; Record Safety</th>
                  </tr>
                </thead>
                <tbody>
                  {CORRECTION_CHANNELS.map((ch) => (
                    <tr key={ch.id}>
                      <td>
                        <strong>{ch.name}</strong>
                        {isSafeAuthorityUrl(ch.url) && (
                          <div>
                            <a
                              href={ch.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="epcg-link"
                            >
                              {ch.url}
                            </a>
                          </div>
                        )}
                      </td>
                      <td>
                        <div>{ch.authMethod}</div>
                        <div className="epcg-muted">{ch.feeRule}</div>
                      </td>
                      <td>
                        <ul>
                          {ch.canUpdate.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </td>
                      <td>
                        <ul>
                          {ch.cannotFixAlone.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                        <p className="epcg-muted">{ch.safetyRule}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="epcg-card">
            <h2>Benefit Caveats: What e-Shram Registration Does and Does NOT Guarantee</h2>
            <div className="epcg-grid">
              {BENEFIT_MYTH_VS_REALITY.map((item) => (
                <article key={item.id} className="epcg-card">
                  <h3>{item.myth}</h3>
                  <p>{item.reality}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'safe_checklist' && (
        <section
          id="epcg-panel-safe_checklist"
          role="tabpanel"
          aria-labelledby="epcg-tab-safe_checklist"
          className="epcg-stack"
        >
          <div className="epcg-card">
            <h2>
              Safe Self-Check Checklist ({checklistSummary.completedCount}/
              {checklistSummary.totalCount} · {checklistSummary.percent}%)
            </h2>
            <p className="epcg-muted">
              This checklist NEVER asks for OTPs, passwords, biometrics, 12-digit Aadhaar numbers,
              or full 12-digit UANs. Progress is stored locally in your browser only after you
              check an item.
            </p>
            <div
              className="epcg-progress-track"
              role="progressbar"
              aria-valuenow={checklistSummary.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Safe self-check checklist progress"
            >
              <div
                className="epcg-progress-fill"
                style={{ width: `${checklistSummary.percent}%` }}
              />
            </div>

            <div className="epcg-btn-row" style={{ marginTop: '0.85rem' }}>
              <button type="button" className="epcg-btn" onClick={handleClearAllLocalState}>
                Clear All Local Workspace Data
              </button>
            </div>
          </div>

          {checklistSummary.stages.map((group) => (
            <div key={group.stage} className="epcg-card epcg-stack">
              <h3>{group.stage}</h3>
              {group.items.map((item) => (
                <label key={item.id} className="epcg-check-item" htmlFor={`check-${item.id}`}>
                  <input
                    id={`check-${item.id}`}
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => handleToggleChecklistItem(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <br />
                    <span className="epcg-muted">{item.detail}</span>
                    {item.officialUrl && (
                      <>
                        <br />
                        <a
                          href={item.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="epcg-link"
                        >
                          {item.officialLabel}
                        </a>
                      </>
                    )}
                  </span>
                </label>
              ))}
            </div>
          ))}
        </section>
      )}

      {activeTab === 'gig_record_safety' && (
        <section
          id="epcg-panel-gig_record_safety"
          role="tabpanel"
          aria-labelledby="epcg-tab-gig_record_safety"
          className="epcg-stack"
        >
          <div className="epcg-card">
            <h2>Keeping Central e-Shram Separate From Gig-Worker Welfare Boards</h2>
            <p>
              Platform and gig workers often interact with three distinct systems. Updating one does
              not mean creating a duplicate registration on another:
            </p>
            <div className="epcg-grid" style={{ marginTop: '0.75rem' }}>
              <article className="epcg-card">
                <h3>1. Central e-Shram Worker Profile (NDUW)</h3>
                <p>
                  One lifetime 12-digit UAN per eligible worker under MoLE (`eshram.gov.in`). If an
                  earlier camp or app already created your UAN, use &quot;Already Registered -&gt;
                  Update Profile&quot; — never create a second e-Shram registration.
                </p>
              </article>
              <article className="epcg-card">
                <h3>2. Platform Aggregator Module Onboarding</h3>
                <p>
                  Digital platforms onboarded under the e-Shram Aggregator Module share engaged
                  worker feeds with MoLE. Confirm whether a UAN already exists before self-registering
                  and keep NCO gig/platform codes and bank details accurate in your worker profile.
                </p>
              </article>
              <article className="epcg-card">
                <h3>3. State Gig / Unorganised / BOCW Welfare Boards</h3>
                <p>
                  Notified State boards (e.g., Rajasthan Platform Based Gig Workers Welfare Board,
                  Karnataka Seva Sindhu, Tamil Nadu TNUWWB) run on State portals under State rules.
                  Updating e-Shram does NOT enrol you automatically or require duplicating State
                  board applications.
                </p>
              </article>
            </div>
          </div>

          <div className="epcg-card">
            <h2>Record-Safety Rules: Safe to Track vs. Never Enter</h2>
            <div className="epcg-grid">
              <div className="epcg-alert-info">
                <strong>Safe Local Preparation Notes</strong>
                <ul>
                  <li>Mismatch type (e.g., Bank IFSC changed, NCO delivery code update)</li>
                  <li>Masked reference tags (e.g., UAN-last4-DEMO, GMS-2026-014)</li>
                  <li>Submission &amp; follow-up calendar dates (YYYY-MM-DD)</li>
                  <li>Official portal name used (e-Shram GMS / CSC / UIDAI / State Board)</li>
                </ul>
              </div>
              <div className="epcg-alert-error">
                <strong>NEVER Enter or Share Anywhere Unofficial</strong>
                <ul>
                  <li>OTPs, Aadhaar biometric data, passwords, MPINs, or ATM PINs</li>
                  <li>Full 12-digit Aadhaar, 16-digit VID, or full 12-digit e-Shram UAN</li>
                  <li>Full bank account numbers, IFSC + account combinations, PAN, or UPI handles</li>
                  <li>Personal phone numbers, emails, or uploaded Aadhaar/passbook scans</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="epcg-card">
            <h2>Local-Only Masked Correction Preparation Plan Builder</h2>
            <p className="epcg-muted">
              Build a clean, OTP-free, PII-free preparation sheet to guide your own login on
              register.eshram.gov.in or a CSC/helpdesk call on 14434. Blocks full 12-digit IDs,
              OTPs, phones, bank accounts, and false benefit guarantees.
            </p>
            <form className="epcg-stack" onSubmit={handleGeneratePlan} noValidate>
              <div className="epcg-field">
                <label htmlFor="epcg-plan-context">
                  Non-Sensitive Work &amp; State Context (No Full IDs / Phone)
                </label>
                <input
                  id="epcg-plan-context"
                  type="text"
                  className="epcg-input"
                  value={workerContext}
                  placeholder="e.g., App delivery partner in Karnataka checking aggregator-linked UAN"
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setWorkerContext(e.target.value);
                  }}
                />
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-plan-summary">
                  Profile Mismatch Summary (Describe Field Only — No Aadhaar / Bank / OTP Values)
                </label>
                <textarea
                  id="epcg-plan-summary"
                  className="epcg-textarea"
                  value={mismatchSummary}
                  placeholder="e.g., Name spelling fixed in UIDAI; need Update e-KYC on register.eshram.gov.in and verify NPCI bank seeding"
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setMismatchSummary(e.target.value);
                  }}
                />
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-plan-board">
                  State Gig / Welfare-Board Non-Duplication Note (Optional)
                </label>
                <input
                  id="epcg-plan-board"
                  type="text"
                  className="epcg-input"
                  value={welfareBoardNote}
                  placeholder="e.g., Keep Karnataka Seva Sindhu registration separate from central e-Shram UAN"
                  onChange={(e) => {
                    setHasUserMutated(true);
                    setWelfareBoardNote(e.target.value);
                  }}
                />
              </div>

              {planErrors.length > 0 && (
                <div className="epcg-alert-error" role="alert">
                  <ul>
                    {planErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="epcg-btn-row">
                <button type="submit" className="epcg-btn epcg-btn-primary">
                  Generate Local Preparation Plan
                </button>
                {generatedPlan && (
                  <>
                    <button type="button" className="epcg-btn" onClick={handleCopyPlan}>
                      Copy Plan
                    </button>
                    <button
                      type="button"
                      className="epcg-btn"
                      onClick={() =>
                        downloadFile(
                          'eshram-correction-preparation-plan.txt',
                          generatedPlan,
                          'text/plain;charset=utf-8',
                        )
                      }
                    >
                      Download .txt Plan
                    </button>
                  </>
                )}
              </div>
              {planStatusMsg && <p className="epcg-muted">{planStatusMsg}</p>}
            </form>

            {generatedPlan && (
              <pre className="epcg-pre" style={{ marginTop: '0.85rem' }}>
                {generatedPlan}
              </pre>
            )}
          </div>
        </section>
      )}

      {activeTab === 'support_tracker' && (
        <section
          id="epcg-panel-support_tracker"
          role="tabpanel"
          aria-labelledby="epcg-tab-support_tracker"
          className="epcg-stack"
        >
          <div className="epcg-card">
            <h2>Official e-Shram Support, Grievance &amp; Welfare Directory</h2>
            <p className="epcg-muted">
              Official portals are verified HTTPS `.gov.in` / `.nic.in` / `.org.in` links.
              Educational walkthroughs are explicitly tagged as <code>[Illustrative Demo]</code>.
            </p>
            <div className="epcg-field-grid">
              <div className="epcg-field">
                <label htmlFor="epcg-filter-category">Channel Category</label>
                <select
                  id="epcg-filter-category"
                  className="epcg-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  {supportCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-filter-provenance">Source Provenance</label>
                <select
                  id="epcg-filter-provenance"
                  className="epcg-select"
                  value={provenanceFilter}
                  onChange={(e) => setProvenanceFilter(e.target.value)}
                >
                  <option value="all">Official &amp; [Illustrative Demo]</option>
                  <option value={PROVENANCE_TYPES.OFFICIAL_PORTAL}>
                    Official Portals &amp; Helplines Only
                  </option>
                  <option value={PROVENANCE_TYPES.ILLUSTRATIVE_DEMO}>
                    [Illustrative Demo] Walkthroughs Only
                  </option>
                </select>
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-filter-freshness">Verification Freshness</label>
                <select
                  id="epcg-filter-freshness"
                  className="epcg-select"
                  value={freshnessFilter}
                  onChange={(e) => setFreshnessFilter(e.target.value)}
                >
                  <option value="all">All Verification Ages</option>
                  <option value="fresh">Fresh (&le; 90 days)</option>
                  <option value="aging">Aging (91–180 days)</option>
                  <option value="stale">Stale (&gt; 180 days)</option>
                </select>
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-filter-search">Search Support Channels</label>
                <input
                  id="epcg-filter-search"
                  type="search"
                  className="epcg-input"
                  value={recordSearch}
                  placeholder="Search 14434, GMS, CSC, UIDAI, NPCI, CPGRAMS..."
                  onChange={(e) => setRecordSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="epcg-btn-row" style={{ marginTop: '0.85rem' }}>
              <button
                type="button"
                className="epcg-btn"
                onClick={() =>
                  downloadFile(
                    'eshram-official-support-channels.csv',
                    exportSupportCatalogToCsv(filteredRecords),
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Export Filtered Directory (.csv)
              </button>
              <span className="epcg-muted">
                Showing {filteredRecords.length} of {resolvedRecords.length} records
              </span>
            </div>

            <div className="epcg-grid" style={{ marginTop: '1rem' }}>
              {filteredRecords.map((rec) => (
                <article key={rec.id} className="epcg-card">
                  <div className="epcg-chip-row" style={{ marginTop: 0, marginBottom: '0.5rem' }}>
                    <span
                      className={
                        rec.isIllustrativeDemo
                          ? 'epcg-badge epcg-badge-demo'
                          : 'epcg-badge epcg-badge-ok'
                      }
                    >
                      {rec.isIllustrativeDemo ? '[Illustrative Demo]' : 'Official Source'}
                    </span>
                    <span className={getFreshnessBadgeClass(rec.freshness.status)}>
                      {rec.freshness.label}
                    </span>
                  </div>
                  <h3>{rec.title}</h3>
                  <p className="epcg-muted">{rec.authority}</p>
                  <p>{rec.channelInfo}</p>
                  <p className="epcg-muted">
                    <strong>Caveat:</strong> {rec.benefitCaveat}
                  </p>
                  {rec.url && (
                    <p>
                      <a
                        href={rec.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="epcg-link"
                      >
                        Visit {rec.url}
                      </a>
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div className="epcg-card">
            <h2>Local-Only Masked Correction &amp; Grievance Ticket Tracker</h2>
            <p className="epcg-muted">
              Track GMS ticket tags and dates locally without storing OTPs, Aadhaar numbers, full
              12-digit UANs, mobile numbers, or bank account numbers.
            </p>
            <form className="epcg-stack" onSubmit={handleAddTrackerEntry} noValidate>
              <div className="epcg-field-grid">
                <div className="epcg-field">
                  <label htmlFor="epcg-tracker-tag">
                    Masked Reference Tag or GMS Ticket ID (No Full Aadhaar / UAN)
                  </label>
                  <input
                    id="epcg-tracker-tag"
                    type="text"
                    className="epcg-input"
                    value={newMaskedTag}
                    placeholder="e.g., GMS-2026-041 (UAN-last4-DEMO)"
                    onChange={(e) => setNewMaskedTag(e.target.value)}
                  />
                </div>

                <div className="epcg-field">
                  <label htmlFor="epcg-tracker-channel">Correction / Grievance Channel</label>
                  <select
                    id="epcg-tracker-channel"
                    className="epcg-select"
                    value={newChannelId}
                    onChange={(e) => setNewChannelId(e.target.value)}
                  >
                    {TRACKER_CHANNELS.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="epcg-field">
                  <label htmlFor="epcg-tracker-mismatch">Mismatch Category</label>
                  <select
                    id="epcg-tracker-mismatch"
                    className="epcg-select"
                    value={newMismatchId}
                    onChange={(e) => setNewMismatchId(e.target.value)}
                  >
                    {MISMATCH_CATEGORIES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="epcg-field">
                  <label htmlFor="epcg-tracker-submitted">Submitted / Prepared Date (YYYY-MM-DD)</label>
                  <input
                    id="epcg-tracker-submitted"
                    type="date"
                    className="epcg-input"
                    value={newSubmittedDate}
                    onChange={(e) => setNewSubmittedDate(e.target.value)}
                  />
                </div>

                <div className="epcg-field">
                  <label htmlFor="epcg-tracker-checked">Last Checked Date (Optional YYYY-MM-DD)</label>
                  <input
                    id="epcg-tracker-checked"
                    type="date"
                    className="epcg-input"
                    value={newLastCheckedDate}
                    onChange={(e) => setNewLastCheckedDate(e.target.value)}
                  />
                </div>

                <div className="epcg-field">
                  <label htmlFor="epcg-tracker-status">Current Follow-Up Status</label>
                  <select
                    id="epcg-tracker-status"
                    className="epcg-select"
                    value={newTrackerStatus}
                    onChange={(e) => setNewTrackerStatus(e.target.value)}
                  >
                    {TRACKER_STATUS_OPTIONS.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="epcg-field">
                <label htmlFor="epcg-tracker-notes">Non-Sensitive Follow-Up Notes (Optional)</label>
                <textarea
                  id="epcg-tracker-notes"
                  className="epcg-textarea"
                  value={newTrackerNotes}
                  placeholder="e.g., CSC biometric receipt checked; awaiting UIDAI e-KYC sync before GMS check."
                  onChange={(e) => setNewTrackerNotes(e.target.value)}
                />
              </div>

              {trackerErrors.length > 0 && (
                <div className="epcg-alert-error" role="alert">
                  <ul>
                    {trackerErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="epcg-btn-row">
                <button type="submit" className="epcg-btn epcg-btn-primary">
                  Save Masked Entry Locally
                </button>
                <button type="button" className="epcg-btn" onClick={handleLoadDemoTrackerEntry}>
                  Load [Illustrative Demo] Sample Entry
                </button>
                {evaluatedTrackerEntries.length > 0 && (
                  <button
                    type="button"
                    className="epcg-btn"
                    onClick={() =>
                      downloadFile(
                        'eshram-masked-correction-tracker.csv',
                        exportTrackerToCsv(trackerEntries, CATALOG_REFERENCE_DATE),
                        'text/csv;charset=utf-8',
                      )
                    }
                  >
                    Export Tracker (.csv)
                  </button>
                )}
              </div>
              {trackerStatusMsg && <p className="epcg-muted">{trackerStatusMsg}</p>}
            </form>

            {evaluatedTrackerEntries.length > 0 && (
              <div className="epcg-table-wrap" style={{ marginTop: '1rem' }}>
                <table className="epcg-table">
                  <thead>
                    <tr>
                      <th>Masked Tag</th>
                      <th>Channel &amp; Mismatch</th>
                      <th>Dates &amp; Status</th>
                      <th>Follow-Up Guidance</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluatedTrackerEntries.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.maskedTag}</strong>
                          {item.isIllustrativeDemo && (
                            <div>
                              <span className="epcg-badge epcg-badge-demo">
                                [Illustrative Demo]
                              </span>
                            </div>
                          )}
                        </td>
                        <td>
                          <div>{item.channelLabel}</div>
                          <div className="epcg-muted">{item.mismatchLabel}</div>
                        </td>
                        <td>
                          <div>Submitted: {item.submittedDate}</div>
                          {item.lastCheckedDate && <div>Checked: {item.lastCheckedDate}</div>}
                          <label htmlFor={`status-${item.id}`} className="epcg-muted">
                            Status
                          </label>
                          <select
                            id={`status-${item.id}`}
                            className="epcg-select"
                            value={item.status}
                            onChange={(e) => handleUpdateTrackerStatus(item.id, e.target.value)}
                          >
                            {TRACKER_STATUS_OPTIONS.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <div>{item.followupHint}</div>
                          {item.notes && <div className="epcg-muted">{item.notes}</div>}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="epcg-btn epcg-btn-danger"
                            onClick={() => handleDeleteTrackerEntry(item.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
