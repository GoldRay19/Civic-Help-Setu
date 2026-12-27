import WaterDirectory from '../features/waterDirectory/WaterDirectory';
import { useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import StandardPageHeader from '../components/common/StandardPageHeader';
import WaterTankerFilters from '../components/waterTanker/WaterTankerFilters';
import WaterTankerAuthorityCard from '../components/waterTanker/WaterTankerAuthorityCard';
import WaterTankerRequestModal from '../components/waterTanker/WaterTankerRequestModal';
import WaterTankerChecklistModal from '../components/waterTanker/WaterTankerChecklistModal';
import WaterTankerEscalationModal from '../components/waterTanker/WaterTankerEscalationModal';
import WaterTankerReportModal from '../components/waterTanker/WaterTankerReportModal';
import WaterTankerEmptyState from '../components/waterTanker/WaterTankerEmptyState';
import WaterTankerSkeleton from '../components/waterTanker/WaterTankerSkeleton';
import WaterTankerErrorState from '../components/waterTanker/WaterTankerErrorState';
import WaterSupplyTransparencyBoard from '../features/3838-water-supply-notice-tanker-board/WaterSupplyTransparencyBoard';
import { VERIFIED_WATER_TANKER_AUTHORITIES } from '../data/waterTankerAuthorities';
import { WORKFLOW_AUTHORITY_MAP } from '../constants/waterTanker.js';
import {
  searchAndSortWaterAuthorities,
  getAvailableStates,
  getAvailableCities,
  getAvailableWards,
  getAvailableCategories,
  getIllustrativeWardTransparencySummary,
} from '../services/waterTankerService';
import { Droplets, ShieldCheck, BarChart3, GitBranch, Info, ClipboardList } from 'lucide-react';

const INITIAL_FILTERS = {
  state: 'All',
  city: 'All',
  ward: 'All',
  supplyType: 'all',
  category: 'all',
  freshness: 'all',
  sortBy: 'relevance',
  search: '',
};

const TABS = [
  { id: 'authorities', label: 'Authorities & Schedules', icon: Droplets },
  { id: 'board', label: 'Interruption Notices & Transparency Board', icon: ClipboardList },
  { id: 'transparency', label: 'Ward-Level Transparency', icon: BarChart3 },
  { id: 'workflow', label: 'Workflow & Authority Map', icon: GitBranch },
];

export default function WaterTankerTracker({ initialTab = 'authorities' }) {
  const [activeTab, setActiveTab] = useState(
    TABS.some((tab) => tab.id === initialTab) ? initialTab : 'authorities'
  );
  const tabRefs = useRef([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [selectedAuthorityForRequest, setSelectedAuthorityForRequest] = useState(null);
  const [selectedAuthorityForChecklist, setSelectedAuthorityForChecklist] = useState(null);
  const [selectedAuthorityForEscalation, setSelectedAuthorityForEscalation] = useState(null);
  const [selectedAuthorityForReport, setSelectedAuthorityForReport] = useState(null);
  const [isLoading] = useState(false);

  const states = useMemo(() => getAvailableStates(VERIFIED_WATER_TANKER_AUTHORITIES), []);
  const cities = useMemo(
    () => getAvailableCities(VERIFIED_WATER_TANKER_AUTHORITIES, filters.state),
    [filters.state]
  );
  const wards = useMemo(
    () => getAvailableWards(VERIFIED_WATER_TANKER_AUTHORITIES, filters.city),
    [filters.city]
  );
  const categories = useMemo(
    () => getAvailableCategories(VERIFIED_WATER_TANKER_AUTHORITIES),
    []
  );

  const { filteredAuthorities, matchMeta, loadError } = useMemo(() => {
    try {
      const { results, matchMeta: meta } = searchAndSortWaterAuthorities(
        VERIFIED_WATER_TANKER_AUTHORITIES,
        filters
      );
      return {
        filteredAuthorities: results,
        matchMeta: meta,
        loadError: null,
      };
    } catch (err) {
      return {
        filteredAuthorities: [],
        matchMeta: {},
        loadError: err,
      };
    }
  }, [filters]);

  const wardTransparency = useMemo(() => getIllustrativeWardTransparencySummary(), []);

  const handleStateChange = (state) => {
    setFilters((prev) => ({
      ...prev,
      state,
      city: 'All',
      ward: 'All',
    }));
  };

  const handleCityChange = (city) => {
    setFilters((prev) => ({
      ...prev,
      city,
      ward: 'All',
    }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="section" style={{ padding: '2rem 1rem', overflowX: 'clip' }}>
      <div className="container" style={{ maxWidth: '1120px', margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
        {/* Header */}
        <StandardPageHeader
          eyebrow="Civic Water Supply & Logistics"
          eyebrowIcon={<Droplets size={16} style={{ color: 'var(--primary, #1d4ed8)' }} />}
          title="Municipal Water-Tanker Allocation & Delivery Transparency Tracker"
          subtitle="Inspect published tanker schedules, official request channels, statutory rate caps, delivery prep checklists, missed-delivery observation reporting, and ward-level transparency."
          badgeText="Source-Linked Records"
          badgeType="accent"
        />

        {/* Anti-Hallucination, Privacy & Translation Safeguards Banner */}
        <div
          role="note"
          aria-label="Important information regarding water tanker data policies"
          style={{
            backgroundColor: 'var(--surface-raised, #f8fafc)',
            border: '1px solid var(--border-color, #e2e8f0)',
            borderRadius: '0.75rem',
            padding: '1rem 1.2rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
          }}
        >
          <ShieldCheck size={20} style={{ color: 'var(--primary, #1d4ed8)', flexShrink: 0, marginTop: '0.15rem' }} aria-hidden="true" />
          <div style={{ fontSize: '0.84rem', color: 'var(--text, #0f172a)', lineHeight: 1.5 }}>
            <strong>Safeguards &amp; Boundaries:</strong> Live vehicle GPS tracking and speculative wait-time estimates are prohibited without authenticated municipal telemetry. Reports filed here are <em>reported observations</em> — never verified findings or submitted government complaints. Personal requests and checklists stay on your device without requiring an account, with exact street addresses masked. Only official English source circulars should be treated as authoritative (do not rely on machine translations for legal or procedural rules).{' '}
            <Link to="/water-notices" style={{ color: 'var(--primary, #1d4ed8)', fontWeight: 600, textDecoration: 'underline' }}>
              View standalone Water Interruption Notices
            </Link>
          </div>
        </div>

        <WaterDirectory />
        {/* Accessible Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Water tanker tracker views"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            marginBottom: '1.5rem',
            borderBottom: '1px solid var(--border-color, #e2e8f0)',
            paddingBottom: '0.75rem',
          }}
        >
          {TABS.map((tab, index) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`tanker-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`tanker-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.55rem 1rem',
                  borderRadius: '0.5rem',
                  border: `1px solid ${isSelected ? 'var(--primary, #1d4ed8)' : 'var(--border-color, #cbd5e1)'}`,
                  backgroundColor: isSelected ? 'var(--primary, #1d4ed8)' : 'var(--surface, #ffffff)',
                  color: isSelected ? '#ffffff' : 'var(--text, #0f172a)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Authorities & Schedules */}
        {activeTab === 'authorities' && (
          <div
            id="tanker-panel-authorities"
            role="tabpanel"
            aria-labelledby="tanker-tab-authorities"
          >
            <WaterTankerFilters
              states={states}
              cities={cities}
              wards={wards}
              categories={categories}
              selectedState={filters.state}
              onStateChange={handleStateChange}
              selectedCity={filters.city}
              onCityChange={handleCityChange}
              selectedWard={filters.ward}
              onWardChange={(ward) => setFilters((prev) => ({ ...prev, ward }))}
              selectedSupplyType={filters.supplyType}
              onSupplyTypeChange={(supplyType) => setFilters((prev) => ({ ...prev, supplyType }))}
              selectedCategory={filters.category}
              onCategoryChange={(category) => setFilters((prev) => ({ ...prev, category }))}
              selectedFreshness={filters.freshness}
              onFreshnessChange={(freshness) => setFilters((prev) => ({ ...prev, freshness }))}
              sortBy={filters.sortBy}
              onSortChange={(sortBy) => setFilters((prev) => ({ ...prev, sortBy }))}
              searchQuery={filters.search}
              onSearchChange={(search) => setFilters((prev) => ({ ...prev, search }))}
              onResetFilters={handleResetFilters}
              resultCount={filteredAuthorities.length}
            />

            {loadError ? (
              <WaterTankerErrorState error={loadError} onRetry={handleResetFilters} />
            ) : isLoading ? (
              <WaterTankerSkeleton />
            ) : filteredAuthorities.length === 0 ? (
              <WaterTankerEmptyState onResetFilters={handleResetFilters} />
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
                  gap: '1.25rem',
                }}
              >
                {filteredAuthorities.map((authority) => (
                  <WaterTankerAuthorityCard
                    key={authority.id}
                    authority={authority}
                    matchInfo={matchMeta[authority.id] || null}
                    onLogRequest={(auth) => setSelectedAuthorityForRequest(auth)}
                    onOpenChecklist={(auth) => setSelectedAuthorityForChecklist(auth)}
                    onOpenEscalation={(auth) => setSelectedAuthorityForEscalation(auth)}
                    onOpenReport={(auth) => setSelectedAuthorityForReport(auth)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Interruption Notices & Transparency Board (#3838) */}
        {activeTab === 'board' && (
          <div
            id="tanker-panel-board"
            role="tabpanel"
            aria-labelledby="tanker-tab-board"
          >
            <WaterSupplyTransparencyBoard />
          </div>
        )}

        {/* Tab 3: Ward-Level Transparency (Advisory / Illustrative) */}
        {activeTab === 'transparency' && (
          <section
            id="tanker-panel-transparency"
            role="tabpanel"
            aria-labelledby="tanker-tab-transparency"
            style={{
              borderRadius: '1rem',
              border: '1px solid var(--border-color, #e2e8f0)',
              backgroundColor: 'var(--surface, #ffffff)',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div>
              <h2 style={{ margin: '0 0 0.35rem 0', fontSize: '1.2rem', color: 'var(--text, #0f172a)' }}>
                {wardTransparency.title}
              </h2>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary, #475569)' }}>
                {wardTransparency.summary}
              </p>
            </div>

            <div
              role="note"
              style={{
                borderRadius: '0.5rem',
                border: '1px solid rgba(37, 99, 235, 0.3)',
                backgroundColor: 'rgba(37, 99, 235, 0.08)',
                padding: '0.75rem 0.9rem',
                fontSize: '0.8rem',
                color: 'var(--text, #0f172a)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.5rem',
              }}
            >
              <Info size={16} style={{ color: 'var(--primary, #1d4ed8)', flexShrink: 0, marginTop: '0.1rem' }} aria-hidden="true" />
              <span>
                <strong>Illustrative Sample (Not Live Data):</strong> {wardTransparency.notice}
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '0.85rem',
                  minWidth: '580px',
                }}
              >
                <caption style={{ textAlign: 'left', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text, #0f172a)' }}>
                  {wardTransparency.table.caption}
                </caption>
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-raised, #f8fafc)' }}>
                    {wardTransparency.table.columns.map((col) => (
                      <th
                        key={col}
                        scope="col"
                        style={{
                          textAlign: 'left',
                          padding: '0.65rem 0.75rem',
                          borderBottom: '2px solid var(--border-color, #cbd5e1)',
                          color: 'var(--text, #0f172a)',
                          fontWeight: 600,
                        }}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {wardTransparency.table.rows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: '0.6rem 0.75rem',
                            borderBottom: '1px solid var(--border-color, #e2e8f0)',
                            color: 'var(--text, #0f172a)',
                          }}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {wardTransparency.notices?.length > 0 && (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #475569)' }}>
                <strong>Data Quality Notices:</strong>
                <ul style={{ margin: '0.35rem 0 0 1.25rem', padding: 0 }}>
                  {wardTransparency.notices.map((n, idx) => (
                    <li key={idx}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Tab 3: End-to-End Workflow & Authority Map */}
        {activeTab === 'workflow' && (
          <section
            id="tanker-panel-workflow"
            role="tabpanel"
            aria-labelledby="tanker-tab-workflow"
            style={{
              borderRadius: '1rem',
              border: '1px solid var(--border-color, #e2e8f0)',
              backgroundColor: 'var(--surface, #ffffff)',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <div>
              <h2 style={{ margin: '0 0 0.35rem 0', fontSize: '1.2rem', color: 'var(--text, #0f172a)' }}>
                End-to-End User Journey &amp; Responsible Authority Map
              </h2>
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary, #475569)' }}>
                Each step maps to its responsible central, state, district, municipal, or institutional authority, along with clear feature boundaries.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {WORKFLOW_AUTHORITY_MAP.map((item) => (
                <div
                  key={item.step}
                  style={{
                    borderRadius: '0.75rem',
                    border: '1px solid var(--border-color, #e2e8f0)',
                    backgroundColor: 'var(--surface-raised, #f8fafc)',
                    padding: '0.9rem 1rem',
                    display: 'grid',
                    gap: '0.3rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <strong style={{ fontSize: '0.95rem', color: 'var(--text, #0f172a)' }}>
                      Step {item.step}: {item.stage}
                    </strong>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        padding: '0.15rem 0.55rem',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(37, 99, 235, 0.1)',
                        color: 'var(--primary, #1d4ed8)',
                      }}
                    >
                      {item.levelLabel}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text, #0f172a)' }}>
                    <strong>Authority:</strong> {item.responsibleBody}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #475569)' }}>
                    <strong>Boundary:</strong> {item.boundary}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Modals */}
        <WaterTankerRequestModal
          isOpen={Boolean(selectedAuthorityForRequest)}
          onClose={() => setSelectedAuthorityForRequest(null)}
          authority={selectedAuthorityForRequest}
        />

        <WaterTankerChecklistModal
          isOpen={Boolean(selectedAuthorityForChecklist)}
          onClose={() => setSelectedAuthorityForChecklist(null)}
          authority={selectedAuthorityForChecklist}
        />

        <WaterTankerEscalationModal
          isOpen={Boolean(selectedAuthorityForEscalation)}
          onClose={() => setSelectedAuthorityForEscalation(null)}
          authority={selectedAuthorityForEscalation}
        />

        <WaterTankerReportModal
          isOpen={Boolean(selectedAuthorityForReport)}
          onClose={() => setSelectedAuthorityForReport(null)}
          authority={selectedAuthorityForReport}
        />
      </div>
    </div>
  );
}
