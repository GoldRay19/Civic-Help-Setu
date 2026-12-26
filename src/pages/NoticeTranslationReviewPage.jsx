/**
 * Public Notice Plain-Language Translation Review and Legal-Term Consistency System
 * Main Page (#3857)
 *
 * Provides the workflow for:
 * - Side-by-side official and translated notice comparison
 * - Bilingual human review and approval
 * - Glossary term consistency checking
 * - Stale translation detection
 * - Audit trail preservation
 * - Privacy controls and role-based access
 */

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import CircularReview from '../components/circularReview/CircularReview.jsx';
import NoticeConsistency from '../components/noticeConsistency/NoticeConsistency.jsx';
import NoticeTranslationSideBySide from '../components/NoticeTranslationSideBySide.jsx';
import {
  submitTranslationProposal,
  getAllTranslationProposals,
} from '../services/civicNoticeTranslationService.js';
import {
  detectStaleTranslation,
  addStaleTranslationCacheEntry,
} from '../services/civicNoticeTranslationService.js';
const SAFE_BG = 'var(--surface, transparent)';
const SAFE_BORDER = '1px solid var(--border-light)';

/**
 * Main notice translation review page.
 * Handles the complete workflow for plain-language translation review.
 */

export default function NoticeTranslationReviewPage() {
  const { user } = useAuth();
  const [noticeId, setNoticeId] = useState('');
  const [languageCode, setLanguageCode] = useState('en');
  const [revision, refresh] = useState(0);
  const [showNewProposalForm, setShowNewProposalForm] = useState(false);
  const [newProposalPayload, setNewProposalPayload] = useState({
    noticeId: '',
    languageCode: 'en',
    translatedText: '',
    proposedBy: user?.id || 'anonymous_user',
    sourceReference: '',
  });
  const [recentProposals, setRecentProposals] = useState([]);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Load recent/proposals when component mounts or notice/language changes
  useEffect(() => {
    const loadRecentProposals = async () => {
      if (!noticeId || !languageCode) {
        setRecentProposals([]);
        return;
      }

      try {
        const proposals = await getAllTranslationProposals();
        const filtered = proposals.filter(
          (p) => p.noticeId === noticeId && p.languageCode === languageCode
        );
        setRecentProposals(filtered);
      } catch {
        setRecentProposals([]);
      }
    };

    loadRecentProposals();
  }, [noticeId, languageCode, revision]);

  // Detect stale translations when proposals change
  useEffect(() => {
    if (recentProposals.length > 0) {
      const detection = detectStaleTranslation(recentProposals[0].id, undefined);
      // Add to cache for audit trail
      addStaleTranslationCacheEntry(detection.staleDetection, undefined);
    }
  }, [recentProposals]);

  // Handle offline/online status
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Handle new proposal submission
  const handleSubmitNewProposal = useCallback(async (e) => {
    e.preventDefault();

    setError('');
    setLoading(true);

    const result = await submitTranslationProposal({
      noticeId: newProposalPayload.noticeId.trim(),
      languageCode: newProposalPayload.languageCode.trim(),
      translatedText: newProposalPayload.translatedText.trim(),
      proposedBy: newProposalPayload.proposedBy.trim(),
      sourceReference: newProposalPayload.sourceReference.trim(),
    });

    setLoading(false);

    if (result.ok) {
      setShowNewProposalForm(false);
      setNewProposalPayload({
        noticeId: '',
        languageCode: 'en',
        translatedText: '',
        proposedBy: user?.id || 'anonymous_user',
        sourceReference: '',
      });
      // Re-fetch recent proposals
      refresh(value => value + 1);
      // Detect stale translations
      if (recentProposals.length > 0) {
        detectStaleTranslation(recentProposals[0].id, undefined);
      }
    } else {
      setError(result.error || 'Failed to submit translation proposal.');
    }
  }, [newProposalPayload, user, recentProposals]);

  // Handle offline notice display
  const offlineNotice = isOffline && noticeId && languageCode ? (
    <div style={{ padding: '0.75rem', background: 'rgba(254, 226, 51, 0.1)', border: '1px solid rgba(254, 226, 51, 0.3)', borderRadius: '0.375rem', marginBottom: '1rem' }}>
      <p style={{ color: 'var(--text-primary)' }}>
        Offline mode: searching cached official notice snapshots. Some data may be stale.
      </p>
    </div>
  ) : null;

  return (
    <div className="section" aria-busy={loading} style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div className="container" style={{ maxWidth: '1200px' }}>
        <header style={{ marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-light)' }}>
          <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>
            Public Notice Plain-Language Translation Review
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9375rem' }}>
            Select a notice ID and language for translation review, or compare published internship and fellowship notices below.
          </p>
        </header>

        {/* Offline indicator */}
        {isOffline && offlineNotice}
        <CircularReview offline={isOffline} />

        {/* Search and notice selection section */}
        <section style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            {/* Notice ID input */}
            <div style={{ flex: '1', minWidth: '280px' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', color: 'var(--text-primary)' }}>
                Notice ID
              </label>
              <input
                style={{
                  width: '100%',
                  padding: '0.625rem 1rem',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.375rem',
                  background: SAFE_BG,
                  color: 'var(--text-primary)',
                  fontSize: '0.875rem',
                }}
                value={noticeId}
                onChange={(e) => setNoticeId(e.target.value)}
                placeholder="e.g. not_dl_tax_2026_v2"
                ariaLabel="Notice ID"
              />
            </div>

            {/* Language selector */}
            <div style={{ flex: '0' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500', color: 'var(--text-primary)' }}>
                Language
              </label>
              <select
                style={{
                  padding: '0.625rem 1.5rem 0.625rem 1rem',
                  border: '1px solid var(--border-light)',
                  borderRadius: '0.375rem',
                  background: SAFE_BG,
                  color: 'var(--text-primary)',
                  fontSize: '0.875rem',
                  appearance: 'none',
                  backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%2724%27%20height=%2724%27%20viewBox=%270%200%2024%2024%27%20%3E%3Cpath%20fill=%27none%27%20stroke=%27currentColor%27%20stroke-width=%272%27%20d=%27M5%2015l7-7 7%207%20-3%205-10%203z%27/%3E%3C/svg%27)"',
                  paddingRight: '2.5rem',
                }}
                value={languageCode}
                onChange={(e) => setLanguageCode(e.target.value)}
                ariaLabel="Target language for translation"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="bn">Bangla</option>
                <option value="ta">Tamil</option>
              </select>
            </div>

            {/* Search button */}
            <button
              style={{
                padding: '0.625rem 1.25rem',
                border: '1px solid var(--accent-main)',
                borderRadius: '0.375rem',
                background: 'var(--accent-main)',
                color: '#000000',
                fontWeight: '600',
                fontSize: '0.875rem',
                cursor: 'pointer',
              }}
              onClick={() => {
                // Trigger search/fetch
              }}
              disabled={!noticeId || !languageCode}
            >
              Go
            </button>
          </div>
        </section>

        {/* Error state */}
        {error && (
          <div style={{ padding: '0.75rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '0.375rem', marginBottom: '1rem' }}>
            <p style={{ color: 'var(--text-primary)' }}>{error}</p>
          </div>
        )}

        {/* New translation proposal form - shown when user has appropriate role */}
        {user && (user.role === 'admin' || user.role === 'editor' || user.role === 'reviewer') && (
          <section style={{ marginBottom: '2rem' }}>
            {showNewProposalForm ? (
              <div style={{ padding: '1rem', background: SAFE_BG, border: SAFE_BORDER, borderRadius: '0.5rem', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '0.875rem', marginBottom: '0.75rem' }}>
                  Submit New Translation Proposal
                </h3>
                <form onSubmit={handleSubmitNewProposal}>
                  <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem' }}>
                        Notice ID
                      </label>
                      <input
                        type="text"
                        value={newProposalPayload.noticeId}
                        onChange={(e) =>
                          setNewProposalPayload({ ...newProposalPayload, noticeId: e.target.value })
                        }
                        style={{
                          width: '100%',
                          padding: '0.375rem 0.5rem',
                          border: '1px solid var(--border-light)',
                          borderRadius: '0.25rem',
                          background: SAFE_BG,
                          color: 'var(--text-primary)',
                          fontSize: '0.75rem',
                        }}
                        placeholder="e.g. not_dl_tax_2026_v2"
                        ariaLabel="Notice ID for new proposal"
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem' }}>
                        Language
                      </label>
                      <select
                        style={{
                          width: '100%',
                          padding: '0.375rem 0.5rem',
                          border: '1px solid var(--border-light)',
                          borderRadius: '0.25rem',
                          background: SAFE_BG,
                          color: 'var(--text-primary)',
                          fontSize: '0.75rem',
                        }}
                        value={newProposalPayload.languageCode}
                        onChange={(e) =>
                          setNewProposalPayload({
                            ...newProposalPayload,
                            languageCode: e.target.value,
                          })
                        }
                        ariaLabel="Target language"
                        >
                        <option value="en">English</option>
                        <option value="hi">Hindi</option>
                        <option value="bn">Bangla</option>
                        <option value="ta">Tamil</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem' }}>
                          Translated Text
                        </label>
                        <textarea
                          rows={4}
                          style={{
                            width: '100%',
                            padding: '0.375rem 0.5rem',
                            border: '1px solid var(--border-light)',
                            borderRadius: '0.25rem',
                            background: SAFE_BG,
                            color: 'var(--text-primary)',
                            fontSize: '0.75rem',
                            resize: 'vertical',
                          }}
                          value={newProposalPayload.translatedText}
                          onChange={(e) =>
                            setNewProposalPayload({
                              ...newProposalPayload,
                              translatedText: e.target.value,
                            })
                          }
                          ariaLabel="Translated notice text"
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.75rem' }}>
                          Source Reference (optional)
                        </label>
                        <input
                          type="text"
                          value={newProposalPayload.sourceReference}
                          onChange={(e) =>
                            setNewProposalPayload({
                              ...newProposalPayload,
                              sourceReference: e.target.value,
                            })
                          }
                          style={{
                            width: '100%',
                            padding: '0.375rem 0.5rem',
                            border: '1px solid var(--border-light)',
                            borderRadius: '0.25rem',
                            background: SAFE_BG,
                            color: 'var(--text-primary)',
                            fontSize: '0.75rem',
                          }}
                          ariaLabel="Source reference for translation"
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                        <button
                          type="submit"
                          style={{
                            flex: 1,
                            padding: '0.5rem 1rem',
                            border: '1px solid var(--accent-main)',
                            borderRadius: '0.375rem',
                            background: 'var(--accent-main)',
                            color: '#000000',
                            fontWeight: '600',
                            fontSize: '0.875rem',
                          }}
                          disabled={!newProposalPayload.noticeId || !newProposalPayload.translatedText}
                        >
                          Submit for Review
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowNewProposalForm(false)}
                          style={{
                            padding: '0.5rem 1rem',
                            border: '1px solid var(--border-light)',
                            borderRadius: '0.375rem',
                            background: 'var(--glass-bg)',
                            color: 'var(--text-primary)',
                            fontSize: '0.875rem',
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                  </div>
                </form>
              </div>
            ) : (
              <div style={{ padding: '0.5rem 1rem', background: SAFE_BG, border: SAFE_BORDER, borderRadius: '0.375rem', cursor: 'pointer', marginBottom: '1rem' }} onClick={() => setShowNewProposalForm(true)}>
                <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>+ Submit New Translation Proposal</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>({user?.role || 'viewer'})</span>
              </div>
            )}
          </section>
        )}

        {/* No notice/language selected state */}
        {!noticeId || !languageCode ? (
          <section style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>
              Select a Notice and Language
            </h2>
            <p>
              Enter a Notice ID (e.g., <code>not_dl_tax_2026_v2</code>) and select a language
              to begin the plain-language translation review workflow.
            </p>
            <p style={{ marginTop: '1rem', fontSize: '0.875rem' }}>
              Approved civic glossary terms are available for <code>en</code>, <code>hi</code>,
              <code>bn</code>, and <code>ta</code> languages.
            </p>
          </section>
        ) : (
          <NoticeTranslationSideBySide noticeId={noticeId} languageCode={languageCode} />
        )}
        <NoticeConsistency reviewer={['admin', 'editor', 'reviewer'].includes(user?.role)} />
      </div>
    </div>
  );
}