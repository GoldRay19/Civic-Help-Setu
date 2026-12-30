/**
 * Main container for the Critical Public-Service Power Outage Reporting &
 * Restoration Communication Dashboard (#8349).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DASHBOARD_META,
  DEFAULT_ESCALATION_RULES,
  DEFAULT_SERVICE_IMPACT_CATEGORIES,
  INITIAL_ESSENTIAL_FACILITIES,
  INITIAL_INCIDENTS,
  INITIAL_PUBLIC_UPDATES,
  INITIAL_REPORTS,
} from './catalog.js';
import {
  acknowledgeIncident,
  advanceEscalationIfDue,
  buildPublicDashboardView,
  linkReportsToIncident,
  normalizeEscalationRules,
  submitOutageReport,
  transitionIncidentStatus,
} from './engine.js';
import { assertOutagePermission } from './permissions.js';
import {
  AssistiveSupportPanel,
  EssentialServicesPanel,
  OperationsRoutingPanel,
  PublicDashboardPanel,
  ReportOutagePanel,
} from './DashboardPanels.jsx';
import {
  clearOutageWorkspaceState,
  loadOutageWorkspaceState,
  saveOutageWorkspaceState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'dashboard', label: 'Public Dashboard' },
  { id: 'report', label: 'Report Outage' },
  { id: 'essential', label: 'Essential Services' },
  { id: 'operations', label: 'Operations & Routing' },
  { id: 'support', label: 'Assistive & Emergency Support' },
];

export default function CriticalPowerOutageDashboard({
  initialTab = 'dashboard',
  initialFacilities = INITIAL_ESSENTIAL_FACILITIES,
}) {
  const persisted = useMemo(() => loadOutageWorkspaceState(), []);
  const tabRefs = useRef([]);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [consentToSave, setConsentToSave] = useState(Boolean(persisted?.consentToSave));
  const [reports, setReports] = useState(persisted?.reports || INITIAL_REPORTS);
  const [incidents, setIncidents] = useState(persisted?.incidents || INITIAL_INCIDENTS);
  const [updates, setUpdates] = useState(persisted?.updates || INITIAL_PUBLIC_UPDATES);
  const [rules, setRules] = useState(persisted?.escalationRules || DEFAULT_ESCALATION_RULES);
  const [categories] = useState(persisted?.serviceCategories || DEFAULT_SERVICE_IMPACT_CATEGORIES);
  const [accessAuditLog, setAccessAuditLog] = useState(persisted?.accessAuditLog || []);
  const [filters, setFilters] = useState({
    areaId: 'ALL',
    verificationState: 'ALL',
    search: '',
  });

  useEffect(() => {
    if (!consentToSave) return;
    saveOutageWorkspaceState({
      consentToSave: true,
      reports,
      incidents,
      updates,
      escalationRules: rules,
      serviceCategories: categories,
      accessAuditLog,
    });
  }, [consentToSave, reports, incidents, updates, rules, categories, accessAuditLog]);

  const view = useMemo(
    () =>
      buildPublicDashboardView({
        updates,
        incidents,
        reports,
        facilities: initialFacilities,
        categories,
        rules,
        filters,
        nowIso: DASHBOARD_META.referenceAsOf,
      }),
    [updates, incidents, reports, initialFacilities, categories, rules, filters],
  );

  function handleTabKeyDown(e, index) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + delta + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleSubmitReport(draft) {
    const result = submitOutageReport({ draft, nowIso: DASHBOARD_META.referenceAsOf });
    if (result.ok && result.report) {
      setReports((prev) => [result.report, ...prev]);
    }
    return result;
  }

  function handleLinkReports({ reportIds, targetIncidentId, newIncidentDraft, actor }) {
    const result = linkReportsToIncident({
      incidents,
      reports,
      reportIds,
      targetIncidentId,
      newIncidentDraft,
      actor,
      categories,
      nowIso: DASHBOARD_META.referenceAsOf,
    });
    setIncidents(result.incidents);
    setReports(result.reports);
    return `Linked ${reportIds.length} report(s) to common incident ${result.incident.id}.`;
  }

  function handleAcknowledge(incidentId, actor) {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? acknowledgeIncident({ incident: inc, actor, nowIso: DASHBOARD_META.referenceAsOf })
          : inc,
      ),
    );
  }

  function handleAdvanceEscalation(incidentId) {
    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        return advanceEscalationIfDue({
          incident: inc,
          rules,
          categories,
          nowIso: DASHBOARD_META.referenceAsOf,
        }).incident;
      }),
    );
  }

  function handleTransitionStatus(incidentId, nextStatus, actor) {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? transitionIncidentStatus({
              incident: inc,
              nextStatus,
              actor,
              nowIso: DASHBOARD_META.referenceAsOf,
            })
          : inc,
      ),
    );
  }

  function handleSaveRules(nextRules, actor) {
    assertOutagePermission('powerOutage.configureRules', actor, { jurisdictionCode: '*' });
    const check = normalizeEscalationRules(nextRules);
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }
    setRules(check.rules);
  }

  function handleRecordAudit(entry) {
    setAccessAuditLog((prev) => [...prev, entry]);
  }

  function handleResetLocalData() {
    clearOutageWorkspaceState();
    setConsentToSave(false);
    setReports(INITIAL_REPORTS);
    setIncidents(INITIAL_INCIDENTS);
    setUpdates(INITIAL_PUBLIC_UPDATES);
    setRules(DEFAULT_ESCALATION_RULES);
    setAccessAuditLog([]);
  }

  return (
    <main className="cpod-root">
      <div className="cpod-container">
        <StandardPageHeader
          eyebrow="Public Utility Continuity & Grievance"
          badgeText="Local Preview"
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Critical Power Outage Dashboard' },
          ]}
          title="Critical Public-Service Power Outage Reporting & Restoration Dashboard"
          subtitle="Track verified outage notices, area-grouped reports, essential public-service impacts, utility routing, escalation timers, status history, and assistive-equipment emergency guidance."
        />

        <div className="cpod-callout cpod-callout--warning" role="note">
          <strong>Provenance &amp; safety notice:</strong> {DASHBOARD_META.disclaimer}
        </div>

        <section className="cpod-summary-strip" aria-label="Outage summary metrics">
          <div className="cpod-stat-card">
            <span className="cpod-stat-value">{view.stats.verifiedUpdates}</span>
            <span className="cpod-stat-label">Verified official notices</span>
          </div>
          <div className="cpod-stat-card">
            <span className="cpod-stat-value">{view.stats.activeIncidents}</span>
            <span className="cpod-stat-label">Active grouped incidents</span>
          </div>
          <div className="cpod-stat-card">
            <span className="cpod-stat-value">{view.stats.disruptedEssentialServices}</span>
            <span className="cpod-stat-label">Essential services affected</span>
          </div>
          <div className="cpod-stat-card">
            <span className="cpod-stat-value">{view.stats.overdueEscalations}</span>
            <span className="cpod-stat-label">Overdue / escalation due</span>
          </div>
        </section>

        <div className="cpod-actions cpod-no-print" style={{ justifyContent: 'space-between' }}>
          <label className="cpod-checkbox-label">
            <input
              type="checkbox"
              checked={consentToSave}
              onChange={(e) => setConsentToSave(e.target.checked)}
            />
            <span>Save sanitized preview changes in this browser</span>
          </label>
          <button type="button" className="cpod-btn" onClick={handleResetLocalData}>
            Reset demo data
          </button>
        </div>

        <div role="tablist" aria-label="Outage dashboard views" className="cpod-tablist">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[index] = el; }}
              id={`cpod-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`cpod-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="cpod-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          id={`cpod-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`cpod-tab-${activeTab}`}
        >
          {activeTab === 'dashboard' && (
            <PublicDashboardPanel
              view={view}
              categories={categories}
              filters={filters}
              onFiltersChange={setFilters}
            />
          )}
          {activeTab === 'report' && (
            <ReportOutagePanel
              categories={categories}
              onSubmitReport={handleSubmitReport}
            />
          )}
          {activeTab === 'essential' && (
            <EssentialServicesPanel
              facilities={view.facilities}
              categories={categories}
            />
          )}
          {activeTab === 'operations' && (
            <OperationsRoutingPanel
              incidents={view.allIncidents}
              reports={reports}
              rules={rules}
              categories={categories}
              accessAuditLog={accessAuditLog}
              onLinkReports={handleLinkReports}
              onAcknowledge={handleAcknowledge}
              onAdvanceEscalation={handleAdvanceEscalation}
              onTransitionStatus={handleTransitionStatus}
              onSaveRules={handleSaveRules}
              onRecordAudit={handleRecordAudit}
            />
          )}
          {activeTab === 'support' && <AssistiveSupportPanel />}
        </div>
      </div>
    </main>
  );
}
