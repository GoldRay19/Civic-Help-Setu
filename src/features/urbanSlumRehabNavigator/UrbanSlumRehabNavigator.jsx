/**
 * @file UrbanSlumRehabNavigator.jsx
 * @description Accessible, privacy-conscious Urban Slum Rehabilitation Survey,
 * Objection and Allotment Record Navigator (#6439).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATALOG_REFERENCE_DATE,
  DOCUMENT_CHECKLIST_ITEMS,
  JURISDICTION_CATALOG,
  NON_AUTHORITY_DISCLAIMER,
  PRIVACY_NOTICE,
  SYNTHETIC_SAMPLE_CASES,
  VERSIONED_NOTICES,
  WARD_DIRECTORY,
} from './catalog.js';
import {
  buildSegregatedExport,
  filterJurisdictions,
  filterNotices,
  filterWardLinks,
  summarizeFreshnessCounts,
} from './engine.js';
import {
  AuthoritiesPanel,
  ChecklistPanel,
  ExportPanel,
  JourneyPanel,
  NoticesPanel,
  ObjectionsPanel,
} from './NavigatorPanels.jsx';
import { detectSensitiveInfo } from './privacy.js';
import { createEmptyDraft, validateUserReferenceEntry } from './schemas.js';
import {
  clearNavigatorDraft,
  loadNavigatorDraft,
  saveNavigatorDraft,
} from './storage.js';
import './navigator.css';

const TABS = [
  { id: 'journey', label: '1. Step-by-Step Guide' },
  { id: 'authorities', label: '2. Authorities & Ward Links' },
  { id: 'notices', label: '3. Versioned Notices' },
  { id: 'checklist', label: '4. Document Checklist' },
  { id: 'objections', label: '5. Objections & Private Log' },
  { id: 'export', label: '6. Export & Print' },
];

const EMPTY_FORM = {
  label: '',
  projectKey: '',
  referenceCode: '',
  recordType: 'draft_list',
  stageId: 'draft_list',
  state: '',
  wardLabel: '',
  eventDate: '',
  deadlineDate: '',
  noticeUrl: '',
  eligibilityNote: '',
};

function getInitialOfflineState() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export default function UrbanSlumRehabNavigator() {
  const initialLoad = useMemo(() => loadNavigatorDraft(CATALOG_REFERENCE_DATE), []);
  const [draft, setDraft] = useState(initialLoad.draft);
  const [storageNotice, setStorageNotice] = useState(initialLoad.warning);
  const [activeTab, setActiveTab] = useState('journey');
  const [checklistStageFilter, setChecklistStageFilter] = useState('all');
  const [checklistTrackFilter, setChecklistTrackFilter] = useState('all');
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [isOffline, setIsOffline] = useState(getInitialOfflineState);
  const [sourceCheckError, setSourceCheckError] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef([]);
  const draftRef = useRef(initialLoad.draft);

  const applyDraftUpdate = (updater) => {
    const next = typeof updater === 'function' ? updater(draftRef.current) : updater;
    draftRef.current = next;
    const result = saveNavigatorDraft(next);
    setDraft(next);
    if (result.warning) {
      setStorageNotice(result.warning);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      setIsOffline(false);
      setAnnouncement('Back online. Cached official source metadata remains available.');
    };
    const handleOffline = () => {
      setIsOffline(true);
      setAnnouncement('You appear to be offline. Local guidance and notes remain usable.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const announce = (msg) => {
    setAnnouncement(msg);
  };

  const piiWarningCategories = useMemo(
    () =>
      detectSensitiveInfo(
        [
          formState.label,
          formState.projectKey,
          formState.referenceCode,
          formState.wardLabel,
          formState.eligibilityNote,
        ].join(' '),
      ),
    [formState],
  );

  const filteredJurisdictions = useMemo(
    () => filterJurisdictions(JURISDICTION_CATALOG, draft.filters, CATALOG_REFERENCE_DATE),
    [draft.filters],
  );

  const filteredWards = useMemo(
    () => filterWardLinks(WARD_DIRECTORY, draft.filters, CATALOG_REFERENCE_DATE),
    [draft.filters],
  );

  const filteredNotices = useMemo(
    () => filterNotices(VERSIONED_NOTICES, draft.filters, CATALOG_REFERENCE_DATE),
    [draft.filters],
  );

  const noticeCounts = useMemo(
    () => summarizeFreshnessCounts(VERSIONED_NOTICES, CATALOG_REFERENCE_DATE),
    [],
  );

  const exportPayload = useMemo(
    () =>
      buildSegregatedExport({
        asOfDate: CATALOG_REFERENCE_DATE,
        filters: draft.filters,
        jurisdictions: filteredJurisdictions,
        wards: filteredWards,
        notices: filteredNotices,
        checklistItems: DOCUMENT_CHECKLIST_ITEMS,
        checkedDocIds: draft.checkedDocIds,
        userEntries: draft.userEntries,
      }),
    [draft.filters, draft.checkedDocIds, draft.userEntries, filteredJurisdictions, filteredWards, filteredNotices],
  );

  const updateFilter = (key, value) => {
    applyDraftUpdate((prev) => ({
      ...prev,
      filters: {
        ...prev.filters,
        [key]: value,
      },
    }));
  };

  const resetFilters = () => {
    applyDraftUpdate((prev) => ({
      ...prev,
      filters: {
        state: 'all',
        district: 'all',
        department: 'all',
        serviceTrack: 'all',
        ward: 'all',
        stageId: 'all',
        ruleTier: 'all',
        freshness: 'all',
        includeSuperseded: false,
        query: '',
      },
    }));
    announce('All filters cleared.');
  };

  const handleToggleDoc = (docId) => {
    applyDraftUpdate((prev) => {
      const exists = prev.checkedDocIds.includes(docId);
      const checkedDocIds = exists
        ? prev.checkedDocIds.filter((id) => id !== docId)
        : [...prev.checkedDocIds, docId];
      return { ...prev, checkedDocIds };
    });
  };

  const handleClearChecked = () => {
    applyDraftUpdate((prev) => ({ ...prev, checkedDocIds: [] }));
    announce('Cleared all checklist ticks.');
  };

  const handleUpdateCalc = (key, value) => {
    applyDraftUpdate((prev) => ({
      ...prev,
      objectionCalc: {
        ...prev.objectionCalc,
        [key]: value,
      },
    }));
  };

  const handleUpdateForm = (key, value) => {
    setFormState((prev) => ({ ...prev, [key]: value }));
    if (formErrors[key]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmitEntry = (event) => {
    event.preventDefault();
    const check = validateUserReferenceEntry(formState);
    if (!check.valid) {
      setFormErrors(check.fieldErrors);
      announce('Please fix the highlighted fields before saving your private reference.');
      return;
    }

    const newEntry = {
      id: `user-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      createdAt: CATALOG_REFERENCE_DATE,
      isSyntheticSample: false,
      ...check.sanitized,
    };

    applyDraftUpdate((prev) => ({
      ...prev,
      userEntries: [newEntry, ...prev.userEntries],
    }));
    setFormState(EMPTY_FORM);
    setFormErrors({});
    announce(
      check.piiCategories.length > 0
        ? 'Private reference saved locally with sensitive text redacted.'
        : 'Private reference saved locally.',
    );
  };

  const handleDeleteEntry = (entryId) => {
    applyDraftUpdate((prev) => ({
      ...prev,
      userEntries: prev.userEntries.filter((entry) => entry.id !== entryId),
    }));
    announce('Removed private reference entry.');
  };

  const handleLoadSamples = () => {
    applyDraftUpdate((prev) => {
      const existingIds = new Set(prev.userEntries.map((item) => item.id));
      const missing = SYNTHETIC_SAMPLE_CASES.filter((sample) => !existingIds.has(sample.id));
      if (missing.length === 0) return prev;
      return {
        ...prev,
        sampleLoaded: true,
        userEntries: [...missing, ...prev.userEntries],
      };
    });
    announce('Loaded synthetic sample records (no real personal data).');
  };

  const handleClearAllLocalData = () => {
    clearNavigatorDraft();
    const empty = createEmptyDraft(CATALOG_REFERENCE_DATE);
    draftRef.current = empty;
    setDraft(empty);
    setFormState(EMPTY_FORM);
    setFormErrors({});
    setStorageNotice('All local notes and checklist ticks have been cleared.');
    announce('Cleared all local data.');
  };

  const handleRetrySourceRefresh = () => {
    if (isOffline) {
      setSourceCheckError('Still offline. Showing cached static reference metadata.');
      announce('Still offline; cached reference remains displayed.');
      return;
    }
    setSourceCheckError('');
    announce(
      `Cached source snapshot dated ${CATALOG_REFERENCE_DATE}. Visit official .gov.in/.nic.in portals directly for live updates.`,
    );
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleDownload = (filename, content, mimeType) => {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      announce(`Downloaded ${filename}.`);
    } catch {
      setSourceCheckError('Download failed in this browser environment. Use Print or copy the preview text.');
      announce('Download failed.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const workspaceClass = draft.preferences.lowBandwidth
    ? 'usrn-workspace usrn-low-bandwidth'
    : 'usrn-workspace';

  return (
    <div className={workspaceClass}>
      <div className="container">
        <nav className="usrn-skip-links usrn-no-print" aria-label="Skip links">
          <a href="#usrn-tablist">Skip to workflow tabs</a>
          <a href="#usrn-active-panel">Skip to active section</a>
        </nav>

        <header className="usrn-header">
          <p className="usrn-kicker">
            Urban Housing Reference · Snapshot Verified {CATALOG_REFERENCE_DATE}
          </p>
          <h1>Urban Slum Rehabilitation Survey, Objection &amp; Allotment Record Navigator</h1>
          <p className="usrn-lead">
            Plain-language reference for rehabilitation surveys, eligibility records, draft lists, objection windows, versioned notices, document checklists, and ward-wise official government links.
          </p>
        </header>

        <div className="usrn-callout usrn-callout--disclaimer" role="note">
          <strong>Independent Reference Notice:</strong> {NON_AUTHORITY_DISCLAIMER}
        </div>

        <div className="usrn-callout usrn-callout--privacy" role="note">
          <strong>Privacy Protection:</strong> {PRIVACY_NOTICE}
        </div>

        {noticeCounts.needsAttention > 0 && (
          <div className="usrn-callout usrn-callout--warn" role="status">
            <strong>Source Freshness Notice:</strong> {noticeCounts.needsAttention} of{' '}
            {noticeCounts.total} notice entries are flagged <code>stale</code> ({noticeCounts.stale}),{' '}
            <code>unavailable</code> ({noticeCounts.unavailable}), <code>conflicting</code> (
            {noticeCounts.conflicting}), or <code>unverified</code> ({noticeCounts.unverified}). They stay visible so residents can verify live official circulars instead of trusting outdated dates.{' '}
            <button
              type="button"
              className="usrn-btn"
              onClick={() => {
                setActiveTab('notices');
                announce('Opened Versioned Notices tab.');
              }}
            >
              Inspect Notices
            </button>
          </div>
        )}

        {(isOffline || sourceCheckError) && (
          <div className="usrn-callout usrn-callout--error" role="alert">
            <strong>{isOffline ? 'Offline mode:' : 'Notice:'}</strong>{' '}
            {sourceCheckError ||
              'You appear to be offline. Local guidance, document checklists, and saved notes stay usable; verify official links once connected.'}{' '}
            <button type="button" className="usrn-btn" onClick={handleRetrySourceRefresh}>
              Retry source check
            </button>
          </div>
        )}

        {storageNotice && (
          <div className="usrn-callout usrn-callout--warn" role="status">
            {storageNotice}
          </div>
        )}

        <div className="usrn-controls-bar usrn-no-print">
          <div className="usrn-toggle-group">
            <label className="usrn-toggle-label">
              <input
                type="checkbox"
                checked={draft.preferences.sessionOnly}
                onChange={(e) => {
                  const checked = e.target.checked;
                  applyDraftUpdate((prev) => ({
                    ...prev,
                    preferences: { ...prev.preferences, sessionOnly: checked },
                  }));
                  announce(
                    checked
                      ? 'Session-only mode enabled. Browser storage cleared.'
                      : 'Local browser persistence enabled.',
                  );
                }}
              />
              Session-only mode (do not save to browser storage)
            </label>

            <label className="usrn-toggle-label">
              <input
                type="checkbox"
                checked={draft.preferences.lowBandwidth}
                onChange={(e) =>
                  applyDraftUpdate((prev) => ({
                    ...prev,
                    preferences: { ...prev.preferences, lowBandwidth: e.target.checked },
                  }))
                }
              />
              Low-bandwidth display
            </label>
          </div>

          <button
            type="button"
            className="usrn-btn usrn-btn--danger"
            onClick={handleClearAllLocalData}
          >
            Clear Local Data
          </button>
        </div>

        <div
          id="usrn-tablist"
          className="usrn-tablist usrn-no-print"
          role="tablist"
          aria-label="Urban slum rehabilitation navigator sections"
        >
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`usrn-tab-${tab.id}`}
              type="button"
              role="tab"
              className="usrn-tab"
              aria-selected={activeTab === tab.id}
              aria-controls="usrn-active-panel"
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <main
          id="usrn-active-panel"
          className="usrn-panel"
          role="tabpanel"
          aria-labelledby={`usrn-tab-${activeTab}`}
        >
          {activeTab === 'journey' && (
            <JourneyPanel
              activeStageId={draft.activeStageId}
              onSelectStage={(stageId) =>
                applyDraftUpdate((prev) => ({ ...prev, activeStageId: stageId }))
              }
              onJumpToTab={(tabId) => {
                setActiveTab(tabId);
                announce(`Switched to ${tabId} section.`);
              }}
            />
          )}

          {activeTab === 'authorities' && (
            <AuthoritiesPanel
              allJurisdictions={JURISDICTION_CATALOG}
              filteredJurisdictions={filteredJurisdictions}
              filteredWards={filteredWards}
              filters={draft.filters}
              onUpdateFilter={updateFilter}
              onResetFilters={resetFilters}
            />
          )}

          {activeTab === 'notices' && (
            <NoticesPanel
              filteredNotices={filteredNotices}
              filters={draft.filters}
              onUpdateFilter={updateFilter}
              onResetFilters={resetFilters}
            />
          )}

          {activeTab === 'checklist' && (
            <ChecklistPanel
              items={DOCUMENT_CHECKLIST_ITEMS}
              checkedDocIds={draft.checkedDocIds}
              stageFilter={checklistStageFilter}
              trackFilter={checklistTrackFilter}
              onChangeStageFilter={setChecklistStageFilter}
              onChangeTrackFilter={setChecklistTrackFilter}
              onToggleDoc={handleToggleDoc}
              onClearChecked={handleClearChecked}
            />
          )}

          {activeTab === 'objections' && (
            <ObjectionsPanel
              objectionCalc={draft.objectionCalc}
              onUpdateCalc={handleUpdateCalc}
              userEntries={draft.userEntries}
              formState={formState}
              formErrors={formErrors}
              piiWarningCategories={piiWarningCategories}
              onUpdateForm={handleUpdateForm}
              onSubmitEntry={handleSubmitEntry}
              onDeleteEntry={handleDeleteEntry}
              onLoadSamples={handleLoadSamples}
              allJurisdictions={JURISDICTION_CATALOG}
            />
          )}

          {activeTab === 'export' && (
            <ExportPanel
              exportPayload={exportPayload}
              onDownload={handleDownload}
              onPrint={handlePrint}
            />
          )}
        </main>

        <div className="usrn-sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </div>
      </div>
    </div>
  );
}
