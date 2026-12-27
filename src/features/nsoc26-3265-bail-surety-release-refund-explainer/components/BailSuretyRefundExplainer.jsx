/**
 * src/features/nsoc26-3265-bail-surety-release-refund-explainer/components/BailSuretyRefundExplainer.jsx
 * 
 * Main explainer component for Bail Surety Release and Bond-Deposit Refund Process.
 * 
 * Features three distinct pathways:
 * 1. Surety Discharge
 * 2. Cash Deposit Refund
 * 3. Property-Bond Release
 * 
 * Includes:
 * - Likely court registry records to inquire about
 * - Official court/registry contact discovery
 * - Printable enquiry checklist
 * - Jurisdiction and case-status caveats
 * - Prominent legal advice disclaimer
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  COURT_REGISTRY_RECORDS,
  PATHWAY_DESCRIPTIONS,
  LIKELY_REGISTRY_RECORDS,
  COURT_CONTACTS,
  ENQUIRY_CHECKLIST,
  CAVEATS,
} from '../models/bailSuretyRefundModel.js';

// Tab navigation
const tabs = [
  { key: 'surety', label: 'Surety Discharge' },
  { key: 'cash', label: 'Cash Deposit Refund' },
  { key: 'property', label: 'Property-Bond Release' },
  { key: 'checklist', label: 'Enquiry Checklist' },
  { key: 'contacts', label: 'Court Contacts' },
  { key: 'caveats', label: 'Important Caveats' },
];

function formatDescription(description) {
  return description
    .split('\n')
    .map((line) => <p key={line} className="pathway-desc">{line}</p>);
}

function renderRecordList(records) {
  return (
    <ul className="registry-records-list">
      {records.map((record) => (
        <li key={record.name} className="registry-record-item">
          <strong>{record.name}</strong>
          <p>{record.description}</p>
        </li>
      ))}
    </ul>
  );
}

function renderChecklistItem(item) {
  const statusClass = item.required ? 'checklist-required' : 'checklist-optional';
  return (
    <div key={item.id} className="checklist-item">
      <div className="checklist-item-label">
        <span className="checklist-item-id">{item.id}</span>
        <span className="checklist-item-question">
          {item.question}
        </span>
      </div>
      <div className="checklist-item-status">
        <label>
          <input type="radio" name={`checklist-${item.id}`} value="yes" />
          Yes
        </label>
        <label>
          <input type="radio" name={`checklist-${item.id}`} value="no" />
          No
        </label>
        <label>
          <input type="radio" name={`checklist-${item.id}`} value="na" />
          N/A
        </label>
      </div>
    </div>
  );
}

function renderCourtContacts(contacts) {
  return (
    <div className="court-contacts-section">
      <h2>{contacts.generalEnquiry.label}</h2>
      <p>
        {contacts.generalEnquiry.note}
      </p>
      {contacts.dlsa && (
        <div className="contact-subsection">
          <h3>{contacts.dlsa.label}</h3>
          <p>{contacts.dlsa.description}</p>
        </div>
      )}
      {contacts.legalAid && (
        <div className="contact-subsection">
          <h3>{contacts.legalAid.label}</h3>
          <p>{contacts.legalAid.description}</p>
        </div>
      )}
    </div>
  );
}

function renderCaveats(caveats) {
  const sections = [];

  // Add each pathway's caveats
  Object.entries(caveats).forEach(([key, caveat]) => {
    if (key === 'universalImportant') return; // Handle separately
    sections.push(
      <div key={key} className="caveat-section">
        <h3>{caveat.title}</h3>
        <ul>
          {caveat.items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </div>
    );
  });

  // Add universal caveats
  sections.push(
    <div key="universal" className="caveat-section">
      <h3>{CAVEATS.universalImportant.title}</h3>
      <ul>
        {CAVEATS.universalImportant.items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );

  return <div className="caveats-container">{sections}</div>;
}

const BailSuretyRefundExplainer = () => {
  const [activeTab, setActiveTab] = useState('surety');

  return (
    <div
      role="region"
      aria-label="Bail surety release and bond-deposit refund explainer"
      className="bail-surety-refund-explainer"
    >
      <header className="explainer-header">
        <h1>
          Bail Surety Release &amp; Bond-Deposit Refund Process Explainer
        </h1>
        <p className="explainer-subtitle">
          Information about enquiring into the release of surety obligations or
          the return of deposited bond amounts after a relevant court order.
          {'' /* NOTE: This is for informational purposes only - see caveats below */}
        </p>
      </header>

      {/* Tab navigation */}
      <nav className="tab-navigation">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={
              activeTab === tab.key
                ? 'tab-active'
                : 'tab-inactive'
            }
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Tab content */}
      <main className="tab-content">
        {activeTab === 'surety' && (
          <section className="pathway-section">
            <h2>{PATHWAY_DESCRIPTIONS[COURT_REGISTRY_RECORDS.SURETY_DISCHARGE].title}</h2>
            <div className="pathway-description">
              {formatDescription(
                PATHWAY_DESCRIPTIONS[COURT_REGISTRY_RECORDS.SURETY_DISCHARGE].description
              )}
            </div>
            <h3>Likely Court Registry Records</h3>
            <renderRecordList
              records={LIKELY_REGISTRY_RECORDS.filter(
                (r) =>
                  r.name.includes('Surety') || r.name.includes('Discharge') || r.name.includes('Bond')
              )}
            />
            <CaveatSection
              title={CAVEATS.suretyDischarge.title}
              items={CAVEATS.suretyDischarge.items}
            />
          </section>
        )}

        {activeTab === 'cash' && (
          <section className="pathway-section">
            <h2>{PATHWAY_DESCRIPTIONS[COURT_REGISTRY_RECORDS.CASH_DEPOSIT_REFUND].title}</h2>
            <div className="pathway-description">
              {formatDescription(
                PATHWAY_DESCRIPTIONS[COURT_REGISTRY_RECORDS.CASH_DEPOSIT_REFUND].description
              )}
            </div>
            <h3>Likely Court Registry Records</h3>
            <renderRecordList
              records={LIKELY_REGISTRY_RECORDS.filter(
                (r) => r.name.includes('Cash') || r.name.includes('Deposit') || r.name.includes('Refund')
              )}
            />
            <CaveatSection
              title={CAVEATS.cashDepositRefund.title}
              items={CAVEATS.cashDepositRefund.items}
            />
          </section>
        )}

        {activeTab === 'property' && (
          <section className="pathway-section">
            <h2>{PATHWAY_DESCRIPTIONS[COURT_REGISTRY_RECORDS.PROPERTY_BOND_RELEASE].title}</h2>
            <div className="pathway-description">
              {formatDescription(
                PATHWAY_DESCRIPTIONS[COURT_REGISTRY_RECORDS.PROPERTY_BOND_RELEASE].description
              )}
            </div>
            <h3>Likely Court Registry Records</h3>
            <renderRecordList
              records={LIKELY_REGISTRY_RECORDS.filter(
                (r) => r.name.includes('Property') || r.name.includes('Lien') || r.name.includes('Charge')
              )}
            />
            <CaveatSection
              title={CAVEATS.propertyBondRelease.title}
              items={CAVEATS.propertyBondRelease.items}
            />
          </section>
        )}

        {activeTab === 'checklist' && (
          <section className="checklist-section">
            <h2>{ENQUIRY_CHECKLIST.heading}</h2>
            <p className="checklist-instructions">
              {ENQUIRY_CHECKLIST.instructions}
            </p>
            <form className="enquiry-checklist-form">
              {ENQUIRY_CHECKLIST.items.map(renderChecklistItem)}
            </form>
            <button
              type="button"
              className="btn-print-checklist"
              onClick={() => window.print()}
            >
              Print Checklist
            </button>
          </section>
        )}

        {activeTab === 'contacts' && (
          <section className="contacts-section">
            <h2>Official Court / Registry Contact Discovery</h2>
            <renderCourtContacts contacts={COURT_CONTACTS} />
            <p className="contact-note">
              Always verify contact details with the specific court where your case
              was heard, as registries and helplines vary by jurisdiction.
            </p>
          </section>
        )}

        {activeTab === 'caveats' && (
          <section className="caveats-section">
            <h2>Jurisdiction and Case-Status Caveats</h2>
            <renderCaveats caveats={CAVEATS} />
          </section>
        )}
      </main>

      {/* Footer disclaimer */}
      <footer className="explainer-footer">
        <p>
          <strong>Important:</strong> This explainer is for informational purposes only
          and does not constitute legal advice. Requirements for surety discharge,
          cash deposit refund, and property-bond release vary significantly by
          jurisdiction, court level, and case type. Always follow the specific
          terms of the court order that concluded your case. If any aspect of the
          release or refund is disputed, seek qualified legal advice before
          proceeding. The civic-help-setu platform provides guidance only; users
          must verify all steps with the relevant court registry and/or legal
          counsel.
        </p>
      </footer>
    </div>
  );
};

/* Caveat section reusable component */
const CaveatSection = ({ title, items }) => {
  return (
    <div className="caveat-section">
      <h3>{title}</h3>
      <ul>
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
};

/* CSS styles (embedded for standalone use) */
const styles = `
  .bail-surety-refund-explainer {
    max-width: 800px;
    margin: 0 auto;
    padding: 1.5rem;
    font-family: system-ui, -apple-system, sans-serif;
    line-height: 1.6;
  }

  .explainer-header {
    margin-bottom: 2rem;
    padding-bottom: 1rem;
    border-bottom: 2px solid #e2e8f0;
  }

  .explainer-header h1 {
    font-size: 1.8rem;
    margin-bottom: 0.5rem;
  }

  .explainer-subtitle {
    color: #64748b;
    font-size: 0.95rem;
  }

  .tab-navigation {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 1.5rem;
    background: #f8fafc;
    padding: 0.5rem;
    border-radius: 6px;
  }

  .tab-navigation button {
    flex: 1;
    padding: 0.5rem 1rem;
    border: none;
    background: transparent;
    color: #64748b;
    font-size: 0.9rem;
    cursor: pointer;
    border-radius: 4px;
    transition: background 0.2s;
  }

  .tab-navigation button:hover {
    background: #e2e8f0;
  }

  .tab-navigation button.tab-active {
    background: #3b82f6;
    color: white;
  }

  .tab-content {
    background: #f8fafc;
    padding: 1.5rem;
    border-radius: 8px;
    min-height: 400px;
  }

  .pathway-section {
    margin-bottom: 2rem;
  }

  .pathway-section h2 {
    color: #1e293b;
    margin-top: 0;
    font-size: 1.4rem;
  }

  .pathway-description {
    color: #334155;
    margin-bottom: 1.5rem;
    font-size: 0.95rem;
  }

  .pathway-description p {
    margin-bottom: 0.5rem;
  }

  .registry-records-list {
    margin: 1rem 0 1.5rem 1.5rem;
    padding: 0.5rem;
    background: #f1f5f9;
    border-radius: 6px;
  }

  .registry-record-item {
    margin-bottom: 0.5rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid #cbd5e1;
  }

  .registry-record-item:last-child {
    border-bottom: none;
  }

  .checklist-section {
    margin-bottom: 2rem;
  }

  .checklist-section h2 {
    color: #1e293b;
    margin-top: 0;
    font-size: 1.4rem;
  }

  .checklist-instructions {
    color: #334155;
    margin-bottom: 1.5rem;
    font-size: 0.95rem;
  }

  .enquiry-checklist-form {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .checklist-item {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.5rem;
    background: white;
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    margin-bottom: 0.5rem;
  }

  .checklist-item-label {
    flex: 1;
    font-size: 0.9rem;
    color: #334155;
  }

  .checklist-item-status {
    display: flex;
    gap: 0.75rem;
    font-size: 0.85rem;
    color: #64748b;
  }

  .court-contacts-section {
    margin-bottom: 2rem;
  }

  .court-contacts-section h2 {
    color: #1e293b;
    margin-top: 0;
    font-size: 1.4rem;
  }

  .contact-subsection {
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid #e2e8f0;
  }

  .contact-subsection h3 {
    color: #3b82f6;
    margin: 0 0 0.5rem 0;
    font-size: 1.1rem;
  }

  .caveats-container {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .caveat-section {
    background: #f8fafc;
    padding: 1rem;
    border-radius: 6px;
  }

  .caveat-section h3 {
    color: #1e293b;
    margin: 0 0 0.5rem 0;
    font-size: 1.1rem;
  }

  .caveat-section ul {
    margin: 0;
    padding-left: 1.5rem;
  }

  .caveat-section li {
    margin-bottom: 0.25rem;
    color: #334155;
    font-size: 0.9rem;
  }

  .explainer-footer {
    margin-top: 2rem;
    padding-top: 1rem;
    border-top: 2px solid #e2e8f0;
    color: #64748b;
    font-size: 0.85rem;
  }

  .btn-print-checklist {
    margin-top: 1rem;
    padding: 0.5rem 1rem;
    background: #3b82f6;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.9rem;
  }

  .btn-print-checklist:hover {
    background: #2563eb;
  }
`;

export default BailSuretyRefundExplainer;