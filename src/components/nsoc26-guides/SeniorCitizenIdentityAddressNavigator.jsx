import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CORRECTION_TYPES,
  INDIAN_STATES_AND_UTS,
  JURISDICTION_LEVELS,
  TEXT_SIZE_OPTIONS,
} from '../../data/nsoc26-guides/senior-citizen-identity-address-record-correction-navigator.js';
import {
  buildPrintableChecklist,
  detectSensitiveData,
  evaluateSourceFreshness,
  filterCorrectionRecords,
  getNextTabId,
  sanitizeOfficialUrl,
  sortRecordsByOrder,
  validatePreparationPlan,
} from './seniorCitizenRecordCorrectionHelpers.js';
import './senior-citizen-identity-address-record-correction-navigator.css';

const TABS = [
  { id: 'navigator', label: 'Step-by-step guide' },
  { id: 'checklist', label: 'My printable list' },
  { id: 'authorities', label: 'Which authority handles what?' },
  { id: 'safety', label: 'Help & safety' },
];
const TAB_IDS = TABS.map((tab) => tab.id);

const STATUS_FILTERS = [
  { id: 'all', label: 'All source statuses' },
  { id: 'verified', label: 'Verified' },
  { id: 'jurisdiction-specific', label: 'State / UT rules vary' },
  { id: 'outdated', label: 'Outdated — re-verify' },
  { id: 'unavailable', label: 'Unavailable locally' },
  { id: 'needs-recheck', label: 'Needs re-check' },
];

export default function SeniorCitizenIdentityAddressNavigator({ guide, referenceDate }) {
  const [mountDate] = useState(() => referenceDate ?? new Date());
  const effectiveDate = referenceDate ?? mountDate;

  const records = useMemo(
    () => (Array.isArray(guide?.records) ? sortRecordsByOrder(guide.records) : []),
    [guide]
  );
  const supportChannels = useMemo(
    () => (Array.isArray(guide?.supportChannels) ? guide.supportChannels : []),
    [guide]
  );
  const scenarios = useMemo(
    () => (Array.isArray(guide?.scenarios) ? guide.scenarios : []),
    [guide]
  );

  const [activeTab, setActiveTab] = useState('navigator');
  const [textSizeId, setTextSizeId] = useState(TEXT_SIZE_OPTIONS[0].id);
  const [query, setQuery] = useState('');
  const [correctionType, setCorrectionType] = useState('all');
  const [jurisdictionLevel, setJurisdictionLevel] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stateUt, setStateUt] = useState('');
  const [selectedIds, setSelectedIds] = useState(() =>
    records.filter((r) => ['aadhaar', 'voter-id'].includes(r.id)).map((r) => r.id)
  );
  const [completedStepIds, setCompletedStepIds] = useState([]);
  const [notes, setNotes] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const tabRefs = useRef({});

  const textScale = TEXT_SIZE_OPTIONS.find((opt) => opt.id === textSizeId)?.scale ?? 1;

  const filteredRecords = useMemo(
    () =>
      filterCorrectionRecords(records, {
        query,
        correctionType,
        jurisdictionLevel,
        statusFilter,
        referenceDate: effectiveDate,
      }),
    [records, query, correctionType, jurisdictionLevel, statusFilter, effectiveDate]
  );

  const selectedRecords = useMemo(
    () => sortRecordsByOrder(records.filter((record) => selectedIds.includes(record.id))),
    [records, selectedIds]
  );

  const totalChecklistSteps = useMemo(
    () => selectedRecords.reduce((sum, record) => sum + (record.steps?.length || 0), 0),
    [selectedRecords]
  );

  const completedCount = useMemo(() => {
    const validIds = new Set(selectedRecords.flatMap((record) => (record.steps || []).map((s) => s.id)));
    return completedStepIds.filter((id) => validIds.has(id)).length;
  }, [selectedRecords, completedStepIds]);

  const progressPercent = totalChecklistSteps
    ? Math.round((completedCount / totalChecklistSteps) * 100)
    : 0;

  const sensitiveFindings = useMemo(() => detectSensitiveData(notes), [notes]);
  const validation = useMemo(
    () => validatePreparationPlan({ selectedIds, notes, stateUt }),
    [selectedIds, notes, stateUt]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableChecklist({
        guideTitle: guide?.title,
        selectedRecords,
        completedStepIds,
        stateUt,
        correctionGoal: correctionType,
        notes,
        supportChannels,
        referenceDate: effectiveDate,
      }),
    [guide?.title, selectedRecords, completedStepIds, stateUt, correctionType, notes, supportChannels, effectiveDate]
  );

  function announce(message) {
    setActionError('');
    setStatusMessage(message);
  }

  function handleTabKeyDown(event, tabId) {
    const nextTabId = getNextTabId(tabId, event.key, TAB_IDS);
    if (!nextTabId) return;
    event.preventDefault();
    setActiveTab(nextTabId);
    tabRefs.current[nextTabId]?.focus();
  }

  function toggleRecordSelection(record) {
    setActionError('');
    setSelectedIds((current) => {
      const exists = current.includes(record.id);
      const next = exists ? current.filter((id) => id !== record.id) : [...current, record.id];
      setStatusMessage(
        exists
          ? `Removed ${record.name} from your printable list.`
          : `Added ${record.name} to your printable list.`
      );
      return next;
    });
  }

  function toggleStep(stepId) {
    setCompletedStepIds((current) =>
      current.includes(stepId) ? current.filter((id) => id !== stepId) : [...current, stepId]
    );
  }

  function clearFilters() {
    setQuery('');
    setCorrectionType('all');
    setJurisdictionLevel('all');
    setStatusFilter('all');
    announce('All filters cleared.');
  }

  function handleSelectVisible() {
    const visibleIds = filteredRecords.map((r) => r.id);
    setSelectedIds((current) => [...new Set([...current, ...visibleIds])]);
    announce(`Added ${visibleIds.length} visible service(s) to your printable list.`);
  }

  function handlePrint() {
    if (!validation.valid) {
      setActionError(validation.errors.join(' '));
      setActiveTab('checklist');
      return;
    }
    try {
      if (typeof window === 'undefined' || typeof window.print !== 'function') {
        throw new Error('Print is unavailable in this browser.');
      }
      window.print();
      announce('Opened print preview for your preparation list.');
    } catch {
      setActionError(
        'Could not open the print dialog in this browser. Use "Download checklist (.txt)" instead.'
      );
    }
  }

  async function handleCopySummary() {
    if (!validation.valid) {
      setActionError(validation.errors.join(' '));
      return;
    }
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable.');
      }
      await navigator.clipboard.writeText(printableSummary);
      announce('Preparation list copied to your clipboard.');
    } catch {
      setActionError(
        'Clipboard access is unavailable here. Use "Download checklist (.txt)" instead.'
      );
    }
  }

  function handleDownloadSummary() {
    if (!validation.valid) {
      setActionError(validation.errors.join(' '));
      return;
    }
    try {
      const blob = new Blob([printableSummary], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'senior-record-correction-checklist.txt';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      announce('Downloaded senior-record-correction-checklist.txt to your device.');
    } catch {
      setActionError(
        'Could not download the file automatically. Try using the Print button or copying the checklist.'
      );
    }
  }

  function handleResetSession() {
    setQuery('');
    setCorrectionType('all');
    setJurisdictionLevel('all');
    setStatusFilter('all');
    setStateUt('');
    setSelectedIds([]);
    setCompletedStepIds([]);
    setNotes('');
    announce('Cleared all selections, ticks, and notes for this session.');
  }

  return (
    <article
      className="scn-root"
      style={{ '--scn-scale': textScale }}
      aria-labelledby="scn-page-title"
    >
      <nav className="scn-breadcrumb" aria-label="Breadcrumb">
        <Link to="/nsoc26-guides">← All service guides</Link>
      </nav>

      <header className="scn-hero">
        <div>
          <span className="scn-eyebrow">Senior citizen preparation guide</span>
          <h1 id="scn-page-title">
            {guide?.title || 'Senior Citizen Identity and Address Record Correction Navigator'}
          </h1>
          <p>
            {guide?.summary ||
              'Step-by-step plain-language guidance showing which authority handles identity or address corrections, official links, last-verified dates, and printable checklists.'}
          </p>
          <div className="scn-meta-row">
            <span className="scn-chip">Guide last reviewed: {guide?.lastVerified || 'Unconfirmed'}</span>
            <span className="scn-chip">Keyboard &amp; mobile friendly</span>
            <span className="scn-chip">Session-only · Nothing sent</span>
          </div>
        </div>

        <fieldset className="scn-text-size">
          <legend>Text size</legend>
          <div className="scn-size-options">
            {TEXT_SIZE_OPTIONS.map((option) => (
              <label key={option.id} className="scn-size-option">
                <input
                  type="radio"
                  name="scn-text-size"
                  value={option.id}
                  checked={textSizeId === option.id}
                  onChange={() => {
                    setTextSizeId(option.id);
                    announce(`Text size changed to ${option.label}.`);
                  }}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </header>

      <aside className="scn-notice" role="note" aria-label="Accuracy, privacy, and no-guarantee notice">
        <strong>Before you start — privacy and limits</strong>
        <p>
          This tool helps you prepare. It does not submit any government application, verify your
          records, or guarantee approval, fees, or timelines. Please do <strong>not</strong> enter
          your name, Aadhaar number, PAN, PPO number, bank account, phone number, or OTP here.
          Updating one document does not automatically update other departments.
        </p>
      </aside>

      {actionError && (
        <div className="scn-alert" role="alert">
          {actionError}
        </div>
      )}

      <div className="scn-status-bar scn-no-print">
        <p className="scn-muted" role="status" aria-live="polite">
          {statusMessage ||
            `${selectedRecords.length} service(s) in your printable list · ${completedCount} of ${totalChecklistSteps} step(s) ticked.`}
        </p>
        <div className="scn-actions">
          <button
            type="button"
            className="scn-btn"
            onClick={() => {
              setActiveTab('checklist');
              announce('Opened your printable preparation list.');
            }}
          >
            Open printable list ({selectedRecords.length})
          </button>
          <button type="button" className="scn-btn scn-btn-secondary" onClick={handlePrint}>
            Print list
          </button>
        </div>
      </div>

      <div className="scn-tablist" role="tablist" aria-label="Guide sections">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`scn-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`scn-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              className="scn-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
            >
              {tab.label}
              {tab.id === 'checklist' ? ` (${selectedRecords.length})` : ''}
            </button>
          );
        })}
      </div>

      {activeTab === 'navigator' && (
        <section
          className="scn-panel"
          role="tabpanel"
          id="scn-panel-navigator"
          aria-labelledby="scn-tab-navigator"
        >
          <div className="scn-panel-head">
            <div>
              <h2>Step-by-step service guide</h2>
              <p className="scn-muted">
                Filter by what you need to fix, check which authority handles it, and add the
                services you need to your printable preparation list.
              </p>
            </div>
            <div className="scn-actions">
              <button
                type="button"
                className="scn-btn scn-btn-secondary"
                onClick={handleSelectVisible}
                disabled={filteredRecords.length === 0}
              >
                Add visible ({filteredRecords.length})
              </button>
              <button type="button" className="scn-btn scn-btn-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          </div>

          <div className="scn-filters" aria-label="Filter public services">
            <label className="scn-field" htmlFor="scn-search">
              <span>Search service or authority</span>
              <input
                id="scn-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="e.g., Aadhaar, Form 8, Pension, Ration"
              />
            </label>

            <label className="scn-field" htmlFor="scn-correction-type">
              <span>What do you want to correct?</span>
              <select
                id="scn-correction-type"
                value={correctionType}
                onChange={(event) => setCorrectionType(event.target.value)}
              >
                {CORRECTION_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="scn-field" htmlFor="scn-jurisdiction">
              <span>Authority level</span>
              <select
                id="scn-jurisdiction"
                value={jurisdictionLevel}
                onChange={(event) => setJurisdictionLevel(event.target.value)}
              >
                {JURISDICTION_LEVELS.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="scn-field" htmlFor="scn-status-filter">
              <span>Source verification status</span>
              <select
                id="scn-status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                {STATUS_FILTERS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="scn-field" htmlFor="scn-state-ut">
              <span>Your State / UT (optional)</span>
              <select
                id="scn-state-ut"
                value={stateUt}
                onChange={(event) => setStateUt(event.target.value)}
              >
                <option value="">Not sure / National services</option>
                {INDIAN_STATES_AND_UTS.map((stateName) => (
                  <option key={stateName} value={stateName}>
                    {stateName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {stateUt && (
            <div className="scn-notice" role="note">
              <strong>State / UT note for {stateUt}</strong>
              <p>
                Local portal links, fees, office timings, and paper forms for {stateUt} are not
                stored here. Do not assume another State’s rules apply — confirm directly on the
                official authority portal listed below.
              </p>
            </div>
          )}

          <p className="scn-muted" aria-live="polite">
            Showing {filteredRecords.length} of {records.length} services.
          </p>

          {filteredRecords.length === 0 ? (
            <div className="scn-empty">
              <h3>No matching public services</h3>
              <p className="scn-muted">
                {records.length === 0
                  ? 'Service guidance data is currently unavailable. Please check official portals such as https://services.india.gov.in/ or call Elderline 14567.'
                  : 'Try clearing your search words or selecting "All corrections" and "All authorities".'}
              </p>
              {records.length > 0 && (
                <button type="button" className="scn-btn" onClick={clearFilters}>
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="scn-card-grid">
              {filteredRecords.map((record) => {
                const freshness = evaluateSourceFreshness(record, effectiveDate);
                const isSelected = selectedIds.includes(record.id);
                return (
                  <section
                    key={record.id}
                    className={`scn-card${isSelected ? ' scn-card-selected' : ''}`}
                    aria-labelledby={`scn-card-title-${record.id}`}
                  >
                    <div>
                      <div className="scn-badges">
                        <span className="scn-badge">{record.jurisdictionLabel}</span>
                        <span className={`scn-badge scn-badge-${freshness.status}`}>
                          {freshness.label}
                        </span>
                      </div>

                      <h3 id={`scn-card-title-${record.id}`} style={{ marginTop: '0.6rem' }}>
                        {record.order}. {record.name}
                      </h3>
                      <p className="scn-card-authority">Handled by: {record.authority}</p>
                      <p>{record.shortSummary}</p>

                      <p>
                        <strong>Official source: </strong>
                        {freshness.safeUrl ? (
                          <a
                            className="scn-official-link"
                            href={freshness.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {freshness.safeUrl}
                          </a>
                        ) : (
                          <span>Unavailable / link withheld — confirm locally</span>
                        )}
                      </p>
                      <p className="scn-muted">
                        <strong>Last verified:</strong>{' '}
                        {record.lastVerified || 'Not verified (unavailable)'} · {freshness.detail}
                      </p>
                    </div>

                    <div>
                      <details className="scn-details">
                        <summary>View step-by-step guide &amp; cautions</summary>
                        <div className="scn-details-body">
                          <div>
                            <strong>Online vs in-person</strong>
                            <p style={{ margin: '0.2rem 0 0' }}>{record.channelSummary}</p>
                          </div>
                          <div>
                            <strong>Steps</strong>
                            <ol>
                              {(record.steps || []).map((step) => (
                                <li key={step.id}>{step.text}</li>
                              ))}
                            </ol>
                          </div>
                          <div>
                            <strong>Common documents to check (not universal)</strong>
                            <ul>
                              {(record.documentsToCheck || []).map((doc) => (
                                <li key={doc}>{doc}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <strong>Fees</strong>
                            <p style={{ margin: '0.2rem 0 0' }}>{record.feeNote}</p>
                          </div>
                          <div>
                            <strong>Unavailable or State/UT-dependent details</strong>
                            <p style={{ margin: '0.2rem 0 0' }}>{record.unavailableOrConditional}</p>
                          </div>
                          <div>
                            <strong>Senior citizen &amp; accessibility support</strong>
                            <p style={{ margin: '0.2rem 0 0' }}>{record.seniorSupportNote}</p>
                          </div>
                          <div>
                            <strong>If something goes wrong</strong>
                            <p style={{ margin: '0.2rem 0 0' }}>{record.escalationRoute}</p>
                          </div>
                          <div>
                            <strong>Watch out for</strong>
                            <p style={{ margin: '0.2rem 0 0' }}>{record.caution}</p>
                          </div>
                          {Array.isArray(record.secondarySources) &&
                            record.secondarySources.length > 0 && (
                              <div>
                                <strong>Additional official links</strong>
                                <ul>
                                  {record.secondarySources.map((src) => {
                                    const safeHref = sanitizeOfficialUrl(src.url);
                                    const secFresh = evaluateSourceFreshness(
                                      {
                                        officialUrl: src.url,
                                        lastVerified: src.lastVerified,
                                        availabilityStatus: 'available',
                                      },
                                      effectiveDate
                                    );
                                    return (
                                      <li key={`${record.id}-${src.label}`}>
                                        {safeHref ? (
                                          <a
                                            className="scn-official-link"
                                            href={safeHref}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                          >
                                            {src.label}
                                          </a>
                                        ) : (
                                          <span>{src.label} (invalid link withheld)</span>
                                        )}{' '}
                                        <span className="scn-muted">
                                          ({secFresh.needsRecheck ? `re-check · last verified ${src.lastVerified || 'unknown'}` : `verified ${src.lastVerified}`})
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            )}
                        </div>
                      </details>

                      <div className="scn-actions" style={{ marginTop: '0.8rem' }}>
                        <button
                          type="button"
                          className={`scn-btn${isSelected ? ' scn-btn-pressed' : ''}`}
                          aria-pressed={isSelected}
                          onClick={() => toggleRecordSelection(record)}
                        >
                          {isSelected ? '✓ In printable list' : '+ Add to printable list'}
                        </button>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'checklist' && (
        <section
          className="scn-panel"
          role="tabpanel"
          id="scn-panel-checklist"
          aria-labelledby="scn-tab-checklist"
        >
          <div className="scn-panel-head">
            <div>
              <h2>My printable preparation list</h2>
              <p className="scn-muted">
                Tick steps as you prepare, then print or download a plain-language sheet to take to
                the office or share with a trusted family member.
              </p>
            </div>
            <div className="scn-actions scn-no-print">
              <button type="button" className="scn-btn" onClick={handlePrint}>
                Print checklist
              </button>
              <button
                type="button"
                className="scn-btn scn-btn-secondary"
                onClick={handleDownloadSummary}
              >
                Download checklist (.txt)
              </button>
              <button
                type="button"
                className="scn-btn scn-btn-secondary"
                onClick={handleCopySummary}
              >
                Copy list
              </button>
              <button
                type="button"
                className="scn-btn scn-btn-danger"
                onClick={handleResetSession}
              >
                Reset session
              </button>
            </div>
          </div>

          <div className="scn-progress-wrap">
            <strong>
              Progress: {completedCount} of {totalChecklistSteps} steps ticked ({progressPercent}%)
            </strong>
            <div
              className="scn-progress-track"
              role="progressbar"
              aria-label="Preparation checklist progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
            >
              <div className="scn-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>

          <div className="scn-print-only">
            <p>
              <strong>State / UT:</strong> {stateUt || 'Not specified — confirm locally'}
            </p>
            <p>
              <strong>Reminder:</strong> Do not write Aadhaar, PAN, PPO, bank numbers, PINs, or
              OTPs on printed copies shared with others.
            </p>
          </div>

          {validation.warnings.length > 0 && (
            <div className="scn-notice" role="note">
              <strong>Helpful reminder</strong>
              <p>{validation.warnings.join(' ')}</p>
            </div>
          )}

          {selectedRecords.length === 0 ? (
            <div className="scn-empty">
              <h3>Your printable list is empty</h3>
              <p className="scn-muted">
                Choose at least one service from the step-by-step guide to build your printable
                preparation checklist.
              </p>
              <button
                type="button"
                className="scn-btn"
                onClick={() => setActiveTab('navigator')}
              >
                Choose services
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {selectedRecords.map((record, index) => {
                const freshness = evaluateSourceFreshness(record, effectiveDate);
                return (
                  <article key={record.id} className="scn-print-card">
                    <div className="scn-panel-head">
                      <div>
                        <span className="scn-badge">{record.jurisdictionLabel}</span>{' '}
                        <span className={`scn-badge scn-badge-${freshness.status}`}>
                          {freshness.label}
                        </span>
                        <h3 style={{ marginTop: '0.45rem' }}>
                          {index + 1}. {record.name}
                        </h3>
                        <p className="scn-muted">
                          <strong>Authority:</strong> {record.authority}
                        </p>
                        <p className="scn-muted">
                          <strong>Official link:</strong>{' '}
                          {freshness.safeUrl ? (
                            <a
                              className="scn-official-link"
                              href={freshness.safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {freshness.safeUrl}
                            </a>
                          ) : (
                            'Unavailable / link withheld'
                          )}{' '}
                          · <strong>Last verified:</strong> {record.lastVerified || 'Unavailable'}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="scn-btn scn-btn-secondary scn-no-print"
                        onClick={() => toggleRecordSelection(record)}
                      >
                        Remove
                      </button>
                    </div>

                    <ul className="scn-check-list">
                      {(record.steps || []).map((step) => (
                        <li key={step.id}>
                          <label className="scn-check-item">
                            <input
                              type="checkbox"
                              checked={completedStepIds.includes(step.id)}
                              onChange={() => toggleStep(step.id)}
                            />
                            <span>{step.text}</span>
                          </label>
                        </li>
                      ))}
                    </ul>

                    <p className="scn-muted">
                      <strong>Verify documents directly with the office:</strong>{' '}
                      {(record.documentsToCheck || []).join(' ')}
                    </p>
                    <p className="scn-muted">
                      <strong>Limits / unavailable details:</strong> {record.unavailableOrConditional}
                    </p>
                  </article>
                );
              })}
            </div>
          )}

          <div className="scn-field">
            <label htmlFor="scn-notes">
              Personal reminders (do NOT enter Aadhaar, PAN, PPO, phone numbers, bank accounts, or
              OTPs)
            </label>
            <textarea
              id="scn-notes"
              maxLength={600}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Example: Call local post office about ramp access; carry reading glasses."
            />
            <div className="scn-actions scn-no-print">
              <span className="scn-muted">{notes.length} / 600 characters</span>
              {notes && (
                <button
                  type="button"
                  className="scn-btn scn-btn-secondary"
                  onClick={() => {
                    setNotes('');
                    announce('Personal notes cleared.');
                  }}
                >
                  Clear notes
                </button>
              )}
            </div>
          </div>

          {sensitiveFindings.length > 0 && (
            <div className="scn-alert" role="alert">
              Possible sensitive information detected in your notes:{' '}
              {sensitiveFindings.map((item) => item.label).join(', ')}. Printing, copying, and
              downloading are paused until you remove it so personal identifiers are not leaked.
            </div>
          )}
        </section>
      )}

      {activeTab === 'authorities' && (
        <section
          className="scn-panel"
          role="tabpanel"
          id="scn-panel-authorities"
          aria-labelledby="scn-tab-authorities"
        >
          <h2>Which authority handles each correction?</h2>
          <p className="scn-muted">
            Each public record is maintained by a separate office. Check this table to avoid going
            to the wrong counter or paying unofficial intermediaries.
          </p>

          <div className="scn-table-scroll">
            <table className="scn-table">
              <caption>Public record correction authorities and verification status</caption>
              <thead>
                <tr>
                  <th scope="col">Record</th>
                  <th scope="col">Responsible authority</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Official portal</th>
                  <th scope="col">Last verified</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const freshness = evaluateSourceFreshness(record, effectiveDate);
                  return (
                    <tr key={record.id}>
                      <th scope="row">{record.name}</th>
                      <td>{record.authority}</td>
                      <td>{record.jurisdictionLabel}</td>
                      <td>
                        {freshness.safeUrl ? (
                          <a
                            className="scn-official-link"
                            href={freshness.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {freshness.safeUrl}
                          </a>
                        ) : (
                          <span>Unavailable / link withheld</span>
                        )}
                      </td>
                      <td>
                        <span className={`scn-badge scn-badge-${freshness.status}`}>
                          {freshness.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'safety' && (
        <section
          className="scn-panel"
          role="tabpanel"
          id="scn-panel-safety"
          aria-labelledby="scn-tab-safety"
        >
          <h2>Official helplines, safety, and common questions</h2>

          <div className="scn-notice" role="note">
            <strong>Protect yourself from scams and unnecessary data sharing</strong>
            <p>
              No government office, bank, or helper needs your OTP, ATM PIN, netbanking password, or
              CVV over the phone to correct a record. Always verify fees on the official portal and
              ask for a printed or SMS acknowledgement slip.
            </p>
          </div>

          <h3>Official support channels</h3>
          <div className="scn-card-grid">
            {supportChannels.map((channel) => {
              const safeHref = sanitizeOfficialUrl(channel.url);
              const chFresh = evaluateSourceFreshness(
                {
                  officialUrl: channel.url,
                  lastVerified: channel.lastVerified,
                  availabilityStatus: 'available',
                },
                effectiveDate
              );
              return (
                <article key={channel.name} className="scn-card">
                  <div>
                    <h3>{channel.name}</h3>
                    <p className="scn-card-authority">{channel.contact}</p>
                    <p className="scn-muted">{channel.scope}</p>
                    <p>
                      {safeHref ? (
                        <a
                          className="scn-official-link"
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {safeHref}
                        </a>
                      ) : (
                        <span>Unavailable / link withheld</span>
                      )}
                    </p>
                    <span className={`scn-badge scn-badge-${chFresh.status}`}>
                      {chFresh.label}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <div>
            <h3>How this guide handles missing, old, or local details</h3>
            <p className="scn-muted">
              Sources checked more than 180 days ago are flagged <strong>Outdated</strong> so you
              know to re-check before travelling. Services with State/UT-specific portals or no
              single national card (such as Ration Cards or Senior Citizen Identity Cards) are
              labelled <strong>State/UT-specific</strong> or <strong>Unavailable</strong> instead
              of inventing fees, forms, or URLs.
            </p>
          </div>

          <div>
            <h3>Common situations</h3>
            {scenarios.map((scenario) => (
              <details key={scenario.title} className="scn-faq">
                <summary>{scenario.title}</summary>
                <p className="scn-muted">{scenario.response}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
