/**
 * @file WaterSupplyTankerMap.jsx
 * @description Main responsive, accessible page component for the Public Water
 * Supply Interruption Notice & Tanker Deployment Accountability Map (#6444).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  GUIDE_META,
  OFFICIAL_SOURCES,
  SAMPLE_CITIZEN_REPORTS,
  SAMPLE_OFFICIAL_NOTICES,
} from './catalog.js';
import {
  buildCitizenReportFromDraft,
  buildCsvExport,
  buildDashboardSummary,
  buildJsonExport,
  buildPrintableSummary,
  buildWardAccountabilityMap,
  enrichNotices,
  enrichSources,
  filterNotices,
  resolveJurisdictionContext,
} from './engine.js';
import {
  AccountabilityMapPanel,
  AuthorityGuidePanel,
  CitizenReportsPanel,
  ContextSelectors,
  DisclaimerBanner,
  ExportControlsBar,
  NoticesFeedPanel,
  SourcesAuditPanel,
  SummaryStrip,
} from './MapPanels.jsx';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearSavedState,
  loadSavedState,
  saveStateIfConsented,
} from './storage.js';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'map', label: '1. Accountability Map' },
  { id: 'notices', label: '2. Notices & Tankers' },
  { id: 'citizen', label: '3. Citizen Reports' },
  { id: 'authority', label: '4. Authority & Steps' },
  { id: 'sources', label: '5. Sources & Glossary' },
]);

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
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

export default function WaterSupplyTankerMap({
  initialViewState = 'ready',
  referenceDate = DEFAULT_REFERENCE_DATE,
  sources = OFFICIAL_SOURCES,
  officialNotices = SAMPLE_OFFICIAL_NOTICES,
  sampleCitizenReports = SAMPLE_CITIZEN_REPORTS,
}) {
  const [viewState, setViewState] = useState(initialViewState);
  const [activeTab, setActiveTab] = useState('map');
  const [viewMode, setViewMode] = useState('map');

  const [stateCode, setStateCode] = useState('DL');
  const [district, setDistrict] = useState('Central Delhi');
  const [customDistrict, setCustomDistrict] = useState('');
  const [customWard, setCustomWard] = useState('');
  const [departmentTrack, setDepartmentTrack] = useState('municipal_water_board');
  const [serviceVariation, setServiceVariation] = useState('scheduled_cut');
  const [selectedWardId, setSelectedWardId] = useState('DL-W78');

  const [noticeFilters, setNoticeFilters] = useState({
    category: 'ALL',
    lifecycleFilter: 'include_history',
    searchText: '',
  });

  const [initialSaved] = useState(() => loadSavedState());
  const [consentGiven, setConsentGiven] = useState(() => initialSaved.consentGiven);
  const [localReports, setLocalReports] = useState(() => initialSaved.localReports);
  const [checklistDoneIds, setChecklistDoneIds] = useState(() => initialSaved.checklistDoneIds);
  const [lastActionMessage, setLastActionMessage] = useState('');

  const [draft, setDraft] = useState({
    wardId: 'DL-W78',
    wardLabel: 'Ward 78 - Karol Bagh',
    reportType: 'missed_tanker',
    observedDate: referenceDate,
    complaintRef: '',
    summary: '',
  });
  const [draftErrors, setDraftErrors] = useState({});

  const [includeCitizenInExport, setIncludeCitizenInExport] = useState(false);
  const [showPrintable, setShowPrintable] = useState(false);

  const tabRefs = useRef([]);

  useEffect(() => {
    if (consentGiven) {
      saveStateIfConsented({
        consentGiven: true,
        localReports,
        checklistDoneIds,
      });
    }
  }, [consentGiven, localReports, checklistDoneIds]);

  const context = useMemo(
    () =>
      resolveJurisdictionContext({
        stateCode,
        district,
        customDistrict,
        customWard,
        departmentTrack,
        serviceVariation,
        sources,
        referenceDate,
      }),
    [stateCode, district, customDistrict, customWard, departmentTrack, serviceVariation, sources, referenceDate]
  );

  const allEnrichedSources = useMemo(
    () => enrichSources(sources, referenceDate),
    [sources, referenceDate]
  );

  const allEnrichedNotices = useMemo(
    () => enrichNotices(officialNotices, sources, referenceDate),
    [officialNotices, sources, referenceDate]
  );

  const combinedCitizenReports = useMemo(
    () => [...localReports, ...sampleCitizenReports],
    [localReports, sampleCitizenReports]
  );

  const districtNotices = useMemo(
    () =>
      filterNotices(allEnrichedNotices, {
        stateCode: context.isFallback ? 'ALL' : context.stateProfile.code,
        district: context.isFallback ? 'ALL' : context.resolvedDistrictName,
        lifecycleFilter: 'include_history',
      }),
    [allEnrichedNotices, context]
  );

  const filteredFeedNotices = useMemo(
    () =>
      filterNotices(allEnrichedNotices, {
        stateCode: context.isFallback ? 'ALL' : context.stateProfile.code,
        district: 'ALL',
        category: noticeFilters.category,
        lifecycleFilter: noticeFilters.lifecycleFilter,
        searchText: noticeFilters.searchText,
      }),
    [allEnrichedNotices, context, noticeFilters]
  );

  const mapCells = useMemo(
    () =>
      buildWardAccountabilityMap({
        wards: context.resolvedWards,
        stateCode: context.stateProfile.code,
        districtName: context.resolvedDistrictName,
        enrichedNotices: allEnrichedNotices,
        citizenReports: combinedCitizenReports,
      }),
    [context, allEnrichedNotices, combinedCitizenReports]
  );

  const summary = useMemo(
    () =>
      buildDashboardSummary({
        enrichedNotices: context.isFallback ? allEnrichedNotices : districtNotices,
        citizenReports: combinedCitizenReports.filter((r) =>
          context.isFallback ? true : r.stateCode === context.stateProfile.code
        ),
        sources,
        referenceDate,
      }),
    [allEnrichedNotices, districtNotices, combinedCitizenReports, context, sources, referenceDate]
  );

  const printableText = useMemo(
    () =>
      buildPrintableSummary({
        context,
        summary,
        enrichedNotices: districtNotices,
        referenceDate,
      }),
    [context, summary, districtNotices, referenceDate]
  );

  const handleStateChange = (nextStateCode) => {
    setStateCode(nextStateCode);
    const nextCtx = resolveJurisdictionContext({
      stateCode: nextStateCode,
      sources,
      referenceDate,
    });
    const nextDistrict = nextCtx.stateProfile.districts[0].name;
    const nextWard = nextCtx.stateProfile.districts[0].wards[0];
    setDistrict(nextDistrict);
    setDepartmentTrack(nextCtx.stateProfile.defaultDepartmentTrack);
    setSelectedWardId(nextWard.id);
    setDraft((prev) => ({
      ...prev,
      wardId: nextWard.id,
      wardLabel: nextWard.label,
    }));
  };

  const handleDistrictChange = (nextDistrict) => {
    setDistrict(nextDistrict);
    const distObj = context.stateProfile.districts.find((d) => d.name === nextDistrict);
    const firstWard = distObj?.wards?.[0];
    if (firstWard) {
      setSelectedWardId(firstWard.id);
      setDraft((prev) => ({
        ...prev,
        wardId: firstWard.id,
        wardLabel: firstWard.label,
      }));
    }
  };

  const handleCustomWardChange = (value) => {
    setCustomWard(value);
    setDraft((prev) => ({
      ...prev,
      wardId: 'OTHER-W1',
      wardLabel: value || 'Custom Ward / Habitation (Illustrative)',
    }));
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleSubmitDraft = (event) => {
    event.preventDefault();
    const resolvedWard =
      context.resolvedWards.find((w) => w.id === draft.wardId) || context.resolvedWards[0];
    const result = buildCitizenReportFromDraft(
      {
        ...draft,
        stateCode: context.stateProfile.code,
        district: context.resolvedDistrictName,
        wardId: resolvedWard?.id || 'CUSTOM-WARD',
        wardLabel: resolvedWard?.label || draft.wardLabel,
      },
      combinedCitizenReports,
      referenceDate
    );

    if (!result.ok) {
      setDraftErrors(result.errors);
      setLastActionMessage('');
      return;
    }

    setDraftErrors({});
    setLocalReports((prev) => [result.report, ...prev]);
    setDraft((prev) => ({ ...prev, complaintRef: '', summary: '' }));
    const redactionNote =
      result.report.redactionsApplied.length > 0
        ? ` Privacy redactions applied (${result.report.redactionsApplied.join(', ')}).`
        : '';
    setLastActionMessage(
      `Added unverified local observation ${result.report.id}.${redactionNote} Not submitted to any government portal.`
    );
  };

  const handleRemoveLocalReport = (id) => {
    setLocalReports((prev) => prev.filter((item) => item.id !== id));
    setLastActionMessage(`Removed local observation ${id}.`);
  };

  const handleConsentChange = (checked) => {
    setConsentGiven(checked);
    if (!checked) {
      clearSavedState();
      setLastActionMessage('Opt-in browser storage turned off and persisted copy cleared.');
    } else {
      saveStateIfConsented({
        consentGiven: true,
        localReports,
        checklistDoneIds,
      });
      setLastActionMessage('Opt-in browser storage enabled for local observations and checklist.');
    }
  };

  const handleClearSavedData = () => {
    clearSavedState();
    setConsentGiven(false);
    setLocalReports([]);
    setChecklistDoneIds([]);
    setDraftErrors({});
    setLastActionMessage('All saved local observations and checklist items were cleared.');
  };

  const handleToggleChecklist = (id) => {
    setChecklistDoneIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportJson = () => {
    const json = buildJsonExport({
      context,
      enrichedNotices: districtNotices,
      citizenReports: combinedCitizenReports,
      mapCells,
      includeCitizenReports: includeCitizenInExport,
      referenceDate,
    });
    downloadTextFile(
      `water-supply-accountability-${context.stateProfile.code.toLowerCase()}.json`,
      json,
      'application/json'
    );
    setLastActionMessage('Exported privacy-safe JSON summary.');
  };

  const handleExportCsv = () => {
    const csv = buildCsvExport({
      enrichedNotices: districtNotices,
      citizenReports: combinedCitizenReports,
      includeCitizenReports: includeCitizenInExport,
    });
    downloadTextFile(
      `water-supply-accountability-${context.stateProfile.code.toLowerCase()}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    setLastActionMessage('Exported formula-safe CSV summary.');
  };

  return (
    <main className="wsm-page" aria-label={GUIDE_META.title}>
      <StandardPageHeader
        eyebrow={GUIDE_META.eyebrow}
        badgeText={GUIDE_META.badgeText}
        badgeType="warning"
        align="left"
        title={GUIDE_META.title}
        subtitle={`Ward-level view of scheduled interruptions, emergency supply notices, tanker deployment windows, and restoration advisories. Official sources dated against ${referenceDate}.`}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Water Supply & Tanker Map' },
        ]}
      />

      <DisclaimerBanner />

      {viewState === 'loading' && (
        <LoadingState
          title="Loading water supply accountability map"
          message="Preparing official notices, freshness checks, and ward layers..."
        />
      )}

      {viewState === 'empty' && (
        <EmptyState
          title="No water supply notices loaded"
          message="No official circulars or tanker windows are currently available in this snapshot."
          provenanceNote="Missing notices never confirm normal piped water supply or drinking-water safety."
          actionLabel="Load Illustrative Sample Dataset"
          onAction={() => setViewState('ready')}
        />
      )}

      {viewState === 'error' && (
        <ErrorState
          title="Unable to load water supply source feed"
          errorCode="SOURCE_UNAVAILABLE"
          message="The official notice feed could not be reached. Do not assume water supply is normal; contact your water utility helpline directly."
          retryLabel="Switch to Offline Sample Catalog"
          onRetry={() => setViewState('ready')}
        />
      )}

      {viewState === 'ready' && (
        <>
          <ContextSelectors
            stateCode={stateCode}
            district={district}
            customDistrict={customDistrict}
            customWard={customWard}
            departmentTrack={departmentTrack}
            serviceVariation={serviceVariation}
            context={context}
            onStateChange={handleStateChange}
            onDistrictChange={handleDistrictChange}
            onCustomDistrictChange={setCustomDistrict}
            onCustomWardChange={handleCustomWardChange}
            onDepartmentChange={setDepartmentTrack}
            onServiceChange={setServiceVariation}
          />

          <SummaryStrip summary={summary} referenceDate={referenceDate} />

          <div
            className="wsm-tablist"
            role="tablist"
            aria-label="Water supply accountability sections"
          >
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`wsm-tab-${tab.id}`}
                role="tab"
                type="button"
                className="wsm-tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`wsm-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'map' && (
            <div id="wsm-panel-map" role="tabpanel" aria-labelledby="wsm-tab-map">
              <AccountabilityMapPanel
                mapCells={mapCells}
                selectedWardId={selectedWardId}
                onSelectWard={setSelectedWardId}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                enrichedNotices={allEnrichedNotices}
                citizenReports={combinedCitizenReports}
                context={context}
                onRemoveLocalReport={handleRemoveLocalReport}
              />
            </div>
          )}

          {activeTab === 'notices' && (
            <div id="wsm-panel-notices" role="tabpanel" aria-labelledby="wsm-tab-notices">
              <NoticesFeedPanel
                notices={filteredFeedNotices}
                filters={noticeFilters}
                onFiltersChange={setNoticeFilters}
              />
            </div>
          )}

          {activeTab === 'citizen' && (
            <div id="wsm-panel-citizen" role="tabpanel" aria-labelledby="wsm-tab-citizen">
              <CitizenReportsPanel
                context={context}
                citizenReports={combinedCitizenReports}
                draft={draft}
                draftErrors={draftErrors}
                consentGiven={consentGiven}
                onConsentChange={handleConsentChange}
                onDraftChange={setDraft}
                onSubmitDraft={handleSubmitDraft}
                onRemoveLocalReport={handleRemoveLocalReport}
                onClearSavedData={handleClearSavedData}
                lastActionMessage={lastActionMessage}
              />
            </div>
          )}

          {activeTab === 'authority' && (
            <div id="wsm-panel-authority" role="tabpanel" aria-labelledby="wsm-tab-authority">
              <AuthorityGuidePanel
                context={context}
                checklistDoneIds={checklistDoneIds}
                onToggleChecklist={handleToggleChecklist}
              />
            </div>
          )}

          {activeTab === 'sources' && (
            <div id="wsm-panel-sources" role="tabpanel" aria-labelledby="wsm-tab-sources">
              <SourcesAuditPanel
                enrichedSources={allEnrichedSources}
                referenceDate={referenceDate}
              />
            </div>
          )}

          <ExportControlsBar
            includeCitizenInExport={includeCitizenInExport}
            onToggleIncludeCitizen={setIncludeCitizenInExport}
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
            onTogglePrintable={() => setShowPrintable((prev) => !prev)}
            showPrintable={showPrintable}
            printableText={printableText}
          />
        </>
      )}
    </main>
  );
}
