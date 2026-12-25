/**
 * src/features/nsoc26-3735-accessible-housing-modification-scheme-directory/components/SchemeCard.jsx
 *
 * Card component displaying a single accessible housing modification scheme.
 * Accessible: keyboard-focusable, screen-reader friendly, high-contrast badges,
 * scalable text, mobile-responsive.
 *
 * Every claim is traceable to an official source URL.
 * Status labels transparently show verified/expired/paused/unavailable/unverified.
 */
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'; // placeholder - using regular DOM
import { safeHttpUrl } from '../../utils/safeContent.js';

// Using regular DOM elements for Web React, not RN

function SchemeCard({ scheme }) {
  const { id, name, authority, modificationType, eligibleApplicants,
    propertyTenure, approvedWorks, inspectionRequired,
    inspectionDescription, reimbursementProcess,
    effectiveDate, jurisdiction, isActive,
    lastVerifiedAt, sourceUrl, synthetic, verification, statusLabel } = scheme;

  // Format dates
  const formatDate = (dateStr) => {
    if (!dateStr) return 'Not set';
    try {
      return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div
      style={{
        border: '1px solid var(--border-main)',
        borderRadius: '12px',
        padding: '1rem',
        background: 'var(--surface)',
        minHeight: '320px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      aria-labelledby={`card-title-${id}`}
    >
      {/* Header: scheme name and status badge */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <h3 id={`card-title-${id}`} style={{ margin: 0, fontSize: '1.1rem', flex: 1 }}>
          {name}
        </h3>
        <span style={statusBadge(statusLabel)}>
          {statusLabel}
        </span>
      </div>

      {/* Authority */}
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
        <div>Authority: {authority}</div>
        {sourceUrl && safeHttpUrl(sourceUrl) && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--link)', textDecoration: 'underline', fontSize: '0.8rem' }}
            aria-label="Open official source in new tab"
          >
            Official source
          </a>
        )}
      </div>

      {/* Modification type */}
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
        <div>Type: {modificationType}</div>
      </div>

      {/* Eligible applicants */}
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
        <div>Eligible: {eligibleApplicants.join(', ')}</div>
      </div>

      {/* Property tenure */}
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
        <div>Tenure: {propertyTenure}</div>
      </div>

      {/* Approved works */}
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
        <div>Approved works: {approvedWorks.join(', ')}</div>
      </div>

      {/* Inspection */}
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
        <div>Inspection: {inspectionRequired ? 'Required' : 'Not required'}</div>
        {inspectionDescription && (
          <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>
            {inspectionDescription}
          </div>
        )}
      </div>

      {/* Reimbursement process */}
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', flex: 1 }}>
        <div>Reimbursement: {reimbursementProcess}</div>
      </div>

      {/* Effective date and jurisdiction */}
      <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: 'auto' }}>
        <div>Effective: {formatDate(effectiveDate)}</div>
        <div>Jurisdiction: {jurisdiction}</div>
        {lastVerifiedAt && (
          <div>
            <div>Last verified: {new Date(lastVerifiedAt).toLocaleDateString('en-GB')}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
              {verification} ({statusLabel})
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SchemeCard;