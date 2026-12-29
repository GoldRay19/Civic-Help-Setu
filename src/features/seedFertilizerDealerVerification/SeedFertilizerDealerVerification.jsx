/**
 * @file SeedFertilizerDealerVerification.jsx
 * @description Main accessible workspace shell for Seed & Fertilizer Dealer Licence Verification,
 * Stock Disclosure & Complaint Workflow (#6449).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_REFERENCE_DATE, SCHEMA_VERSION } from './schema.js';
import { OFFICIAL_SOURCES } from './catalog.js';
import { summarizeSourceHealth } from './engine.js';
import { loadWorkspaceState, saveWorkspaceState } from './storage.js';
import {
  ComplaintWorkflowPanel,
  DealerCheckPanel,
  EscalationSourcesPanel,
  PackageInvoicePanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'dealer', label: '1. Dealer Check & Portals' },
  { id: 'package', label: '2. Stock, Package & Invoice' },
  { id: 'complaint', label: '3. Complaint & Evidence' },
  { id: 'escalation', label: '4. Escalation & Sources' },
]);

export default function SeedFertilizerDealerVerification({
  referenceDate = DEFAULT_REFERENCE_DATE,
  workspaceKey = 'default',
  sources = OFFICIAL_SOURCES,
}) {
  const initialStored = useMemo(() => loadWorkspaceState(workspaceKey), [workspaceKey]);
  const [activeTab, setActiveTab] = useState('dealer');
  const [stateCode, setStateCode] = useState(initialStored.state?.stateCode || 'ALL');
  const [inputType, setInputType] = useState(initialStored.state?.inputType || 'all');
  const [selfCheckAnswers, setSelfCheckAnswers] = useState(
    initialStored.state?.selfCheckAnswers || {},
  );
  const [checkedPackageItems, setCheckedPackageItems] = useState(
    Array.isArray(initialStored.state?.checkedPackageItems)
      ? initialStored.state.checkedPackageItems
      : [],
  );
  const [checkedEvidence, setCheckedEvidence] = useState(
    Array.isArray(initialStored.state?.checkedEvidence)
      ? initialStored.state.checkedEvidence
      : [],
  );
  const [drafts, setDrafts] = useState(
    Array.isArray(initialStored.state?.drafts) ? initialStored.state.drafts : [],
  );
  const storageMode = initialStored.storageMode || 'memory';

  const tabRefs = useRef([]);

  useEffect(() => {
    saveWorkspaceState(workspaceKey, {
      schemaVersion: SCHEMA_VERSION,
      stateCode,
      inputType,
      selfCheckAnswers,
      checkedPackageItems,
      checkedEvidence,
      drafts,
    });
  }, [workspaceKey, stateCode, inputType, selfCheckAnswers, checkedPackageItems, checkedEvidence, drafts]);

  const sourceHealth = useMemo(
    () => summarizeSourceHealth(sources, referenceDate),
    [sources, referenceDate],
  );

  function focusTabAt(index) {
    const nextTab = TABS[index];
    if (!nextTab) return;
    setActiveTab(nextTab.id);
    if (tabRefs.current[index]) {
      tabRefs.current[index].focus();
    }
  }

  function handleTabKeyDown(event, currentIndex) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusTabAt((currentIndex + 1) % TABS.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusTabAt((currentIndex - 1 + TABS.length) % TABS.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusTabAt(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusTabAt(TABS.length - 1);
    }
  }

  function handleSaveDraft(sanitizedDraft) {
    setDrafts((prev) => [sanitizedDraft, ...prev].slice(0, 20));
  }

  function handleDeleteDraft(draftId) {
    setDrafts((prev) => prev.filter((item) => item.id !== draftId));
  }

  return (
    <main className="sfdv-workspace" aria-labelledby="sfdv-page-title">
      <div className="sfdv-container">
        <nav className="sfdv-breadcrumb" aria-label="Breadcrumb">
          <Link to="/learn">All Learn tools</Link>
          <Link to="/learn/district-seed-distribution-centre-directory">
            District Seed Distribution Directory
          </Link>
        </nav>

        <header className="sfdv-header">
          <p className="sfdv-kicker">Civic Help Setu · Public Agriculture Rights Guide</p>
          <h1 id="sfdv-page-title">
            Seed &amp; Fertilizer Dealer Licence Verification, Stock Disclosure &amp; Complaint Workflow
          </h1>
          <p className="sfdv-lead">
            Understand how licensed seed and fertilizer dealers should display authorization (Form B, Form A2, Form O) and daily stock/price boards, inspect packages and Form M / e-POS receipts, prepare factual complaint drafts, and reach the right agriculture inspector or grievance portal.
          </p>
        </header>

        <div className="sfdv-callout sfdv-callout--guidance" role="region" aria-label="Scope safeguard">
          <strong>Not an official government portal — does NOT submit or legally verify:</strong>
          <p>
            This tool does not connect to live government licence servers, does not submit complaints or applications, and does not certify legal or technical eligibility. Always confirm live dealer status, stock, prices, and deadlines on the linked <code>.gov.in</code> / <code>.nic.in</code> portal or with your District Agriculture Office.
          </p>
        </div>

        <div className="sfdv-callout sfdv-callout--privacy" role="region" aria-label="Privacy notice">
          <strong>Privacy protection (local-only processing):</strong>
          <p>
            Never enter passwords, OTPs, Aadhaar, PAN, bank account numbers, UPI handles, or personal phone numbers. Any references entered into local drafts stay on this device, are masked to trailing characters, and detected sensitive identifiers are redacted automatically.
          </p>
        </div>

        {sourceHealth.needsAttention > 0 && (
          <div className="sfdv-callout sfdv-callout--warn" role="status" aria-live="polite">
            <strong>Source freshness &amp; availability check ({referenceDate}):</strong>
            <p>
              {sourceHealth.fresh} recently verified, {sourceHealth.review_due_soon} review due soon, {sourceHealth.stale} stale/overdue, {sourceHealth.unavailable} unavailable/legacy, and {sourceHealth.archived} archived reference{sourceHealth.archived === 1 ? '' : 's'} out of {sourceHealth.total} cataloged sources. Review Tab 4 for exact verification dates.
            </p>
          </div>
        )}

        <div className="sfdv-meta-strip">
          <span>
            <strong>Schema:</strong> v{SCHEMA_VERSION}
          </span>
          <span>
            <strong>Reference date:</strong> {referenceDate}
          </span>
          <span>
            <strong>Saved drafts (local):</strong> {drafts.length}
          </span>
          <span>
            <strong>Storage:</strong> {storageMode === 'localStorage' ? 'Browser local' : 'Session memory'}
          </span>
        </div>

        <div
          className="sfdv-tabs"
          role="tablist"
          aria-label="Dealer verification and complaint workflow sections"
        >
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="sfdv-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'dealer' && (
          <DealerCheckPanel
            stateCode={stateCode}
            setStateCode={setStateCode}
            inputType={inputType}
            setInputType={setInputType}
            selfCheckAnswers={selfCheckAnswers}
            setSelfCheckAnswers={setSelfCheckAnswers}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'package' && (
          <PackageInvoicePanel
            inputType={inputType}
            setInputType={setInputType}
            checkedPackageItems={checkedPackageItems}
            setCheckedPackageItems={setCheckedPackageItems}
          />
        )}

        {activeTab === 'complaint' && (
          <ComplaintWorkflowPanel
            stateCode={stateCode}
            setStateCode={setStateCode}
            inputType={inputType}
            checkedEvidence={checkedEvidence}
            setCheckedEvidence={setCheckedEvidence}
            checkedPackageItems={checkedPackageItems}
            drafts={drafts}
            onSaveDraft={handleSaveDraft}
            onDeleteDraft={handleDeleteDraft}
            storageMode={storageMode}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'escalation' && (
          <EscalationSourcesPanel
            stateCode={stateCode}
            setStateCode={setStateCode}
            inputType={inputType}
            referenceDate={referenceDate}
          />
        )}

        <footer className="sfdv-footer">
          <p>
            All sample dealer records are synthetic fixtures containing zero real personal data. Official links point only to HTTPS <code>.gov.in</code> / <code>.nic.in</code> domains checked as of {referenceDate}. Statutory forms referenced: Seeds Act 1966, Seeds (Control) Order 1983, Fertiliser (Control) Order 1985, Essential Commodities Act 1955, and Consumer Protection Act 2019.
          </p>
        </footer>
      </div>
    </main>
  );
}
