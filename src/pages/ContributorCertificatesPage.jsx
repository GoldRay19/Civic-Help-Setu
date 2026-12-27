import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  ShieldCheck,
  Eye,
  Scale,
  Download,
  Printer,
  FileSearch,
  AlertCircle,
  CheckCircle2,
  Lock,
  GitPullRequest,
  ArrowRight
} from 'lucide-react';
import ContributorCertificateCard from '../components/certificates/ContributorCertificateCard.jsx';
import { downloadCertificatePdf } from '../services/contributorCertificatePdf.js';
import {
  CERTIFICATE_TIERS,
  DISPLAY_PREFERENCES,
  NON_ACCREDITATION_NOTICE,
  SCORING_WEIGHTS,
  createCertificatePreview
} from '../services/contributorCertificateService.js';
import {
  SAMPLE_CONTRIBUTION_SIGNALS,
  createSampleCertificateRegistry,
  DEMO_CERTIFICATE_IDS
} from '../data/contributorCertificatesData.js';
import './ContributorCertificatesPage.css';

const TABS = [
  { id: 'preview', label: 'Preview & Download', icon: Eye },
  { id: 'tiers', label: 'Rank Thresholds & Rules', icon: Scale },
  { id: 'verify', label: 'Verify Certificate', icon: ShieldCheck },
  { id: 'disputes', label: 'Disputes & Manual Review', icon: AlertCircle }
];

export default function ContributorCertificatesPage({ registryOverride = null }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('preview');

  const registry = useMemo(
    () => registryOverride || createSampleCertificateRegistry(),
    [registryOverride]
  );

  // Preview-before-publish state
  const [selectedSampleUser, setSelectedSampleUser] = useState(
    SAMPLE_CONTRIBUTION_SIGNALS[0].githubUsername
  );
  const [displayPreference, setDisplayPreference] = useState(DISPLAY_PREFERENCES.GITHUB_USERNAME);
  const [preferredDisplayName, setPreferredDisplayName] = useState('');
  const [consentToPublishName, setConsentToPublishName] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  // Quick verification lookup state
  const [lookupId, setLookupId] = useState('');

  // Dispute / manual review state
  const [disputeUser, setDisputeUser] = useState('');
  const [disputeCertId, setDisputeCertId] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeEvidenceUrl, setDisputeEvidenceUrl] = useState('');
  const [disputeStatus, setDisputeStatus] = useState(null);
  const [submittedDisputes, setSubmittedDisputes] = useState([]);

  const activeSignals = useMemo(
    () =>
      SAMPLE_CONTRIBUTION_SIGNALS.find((s) => s.githubUsername === selectedSampleUser) ||
      SAMPLE_CONTRIBUTION_SIGNALS[0],
    [selectedSampleUser]
  );

  const previewResult = useMemo(
    () =>
      createCertificatePreview(activeSignals, {
        displayPreference,
        preferredDisplayName,
        consentToPublishName,
        issueDate: '2026-12-27',
        verifiedBadges: activeSignals.verifiedBadges
      }),
    [activeSignals, displayPreference, preferredDisplayName, consentToPublishName]
  );

  const handleDownloadPreviewPdf = () => {
    if (!previewResult.preview) return;
    const filename = downloadCertificatePdf(previewResult.preview);
    setActionNotice(`Downloaded print-ready preview PDF: ${filename}`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleVerifySubmit = (event) => {
    event.preventDefault();
    const cleaned = lookupId.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/verify-certificate/${encodeURIComponent(cleaned)}`);
  };

  const handleDisputeSubmit = (event) => {
    event.preventDefault();
    try {
      const record = registry.submitDispute({
        githubUsername: disputeUser,
        certificateId: disputeCertId || undefined,
        reason: disputeReason,
        evidenceLinks: disputeEvidenceUrl ? [disputeEvidenceUrl] : []
      });
      setSubmittedDisputes((prev) => [record, ...prev]);
      setDisputeStatus({
        type: 'success',
        message: `Manual review request ${record.disputeId} recorded for @${record.githubUsername}. Issued certificates are never silently altered.`
      });
      setDisputeUser('');
      setDisputeCertId('');
      setDisputeReason('');
      setDisputeEvidenceUrl('');
    } catch (error) {
      setDisputeStatus({
        type: 'error',
        message: error?.message || 'Unable to submit dispute request.'
      });
    }
  };

  const publicCertificates = useMemo(() => registry.listPublicCertificates(), [registry]);

  return (
    <main className="ccp-page">
      <div className="ccp-container">
        <header className="ccp-hero ccp-no-print">
          <div className="ccp-eyebrow">
            <Award size={16} aria-hidden="true" />
            <span>CIVIC HELP SETU · CONTRIBUTOR RECOGNITION</span>
          </div>
          <h1>Rank-Based Contributor Certificates</h1>
          <p>
            Meaningful, verifiable recognition tied to merged pull requests and approved
            participation signals — never raw commit counts alone. Every certificate defaults
            to your public GitHub username and includes a permanent verification ID.
          </p>
          <div className="ccp-hero-actions">
            <Link to="/verify-certificate" className="ccp-btn ccp-btn-primary">
              <ShieldCheck size={17} aria-hidden="true" />
              Verify a Certificate
            </Link>
            <Link to="/open-source" className="ccp-btn ccp-btn-secondary">
              Open Source Community Hub
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </header>

        {/* Accessible Tabs */}
        <div className="ccp-tabs ccp-no-print" role="tablist" aria-label="Contributor certificate sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`ccp-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`ccp-panel-${tab.id}`}
                className={`ccp-tab ${selected ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: Preview & Download */}
        {activeTab === 'preview' && (
          <section
            role="tabpanel"
            id="ccp-panel-preview"
            aria-labelledby="ccp-tab-preview"
            className="ccp-panel"
          >
            <div className="ccp-controls-card ccp-no-print">
              <div className="ccp-controls-header">
                <h2>Preview Before Publication</h2>
                <p>
                  Choose a sample verified record and configure your privacy preference before
                  any certificate is published.
                </p>
              </div>

              <div className="ccp-form-grid">
                <div className="ccp-field">
                  <label htmlFor="ccp-sample-select">Sample Contributor Record</label>
                  <select
                    id="ccp-sample-select"
                    value={selectedSampleUser}
                    onChange={(e) => setSelectedSampleUser(e.target.value)}
                  >
                    {SAMPLE_CONTRIBUTION_SIGNALS.map((sample) => (
                      <option key={sample.githubUsername} value={sample.githubUsername}>
                        @{sample.githubUsername} ({sample.mergedFeaturePRs + sample.mergedBugfixPRs + sample.mergedDocPRs} merged PRs)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ccp-field">
                  <label htmlFor="ccp-display-pref">Name Display Preference</label>
                  <select
                    id="ccp-display-pref"
                    value={displayPreference}
                    onChange={(e) => {
                      setDisplayPreference(e.target.value);
                      if (e.target.value === DISPLAY_PREFERENCES.GITHUB_USERNAME) {
                        setConsentToPublishName(false);
                      }
                    }}
                  >
                    <option value={DISPLAY_PREFERENCES.GITHUB_USERNAME}>
                      GitHub Username Only (Default &amp; Recommended)
                    </option>
                    <option value={DISPLAY_PREFERENCES.CUSTOM_NAME}>
                      Preferred Display Name (Opt-In)
                    </option>
                    <option value={DISPLAY_PREFERENCES.LEGAL_NAME}>
                      Legal Name (Explicit Opt-In Only)
                    </option>
                  </select>
                </div>
              </div>

              {displayPreference !== DISPLAY_PREFERENCES.GITHUB_USERNAME && (
                <div className="ccp-privacy-optin">
                  <div className="ccp-field">
                    <label htmlFor="ccp-display-name-input">
                      Name to print on certificate (never inferred; email addresses rejected)
                    </label>
                    <input
                      id="ccp-display-name-input"
                      type="text"
                      value={preferredDisplayName}
                      onChange={(e) => setPreferredDisplayName(e.target.value)}
                      placeholder="Enter your chosen display name"
                      maxLength={80}
                    />
                  </div>
                  <label className="ccp-checkbox">
                    <input
                      type="checkbox"
                      checked={consentToPublishName}
                      onChange={(e) => setConsentToPublishName(e.target.checked)}
                    />
                    <span>
                      I explicitly consent to publishing this name on the public certificate
                      and verification page.
                    </span>
                  </label>
                </div>
              )}

              <div className="ccp-eligibility-box" role="status">
                <CheckCircle2 size={18} aria-hidden="true" />
                <div>
                  <strong>Eligibility Calculation:</strong> {previewResult.eligibility.reason}
                  <span className="ccp-raw-note">
                    Raw commit count ({activeSignals.rawCommits}) is shown for transparency only and is excluded from ranking.
                  </span>
                </div>
              </div>

              <div className="ccp-action-row">
                <button
                  type="button"
                  className="ccp-btn ccp-btn-primary"
                  onClick={handleDownloadPreviewPdf}
                  disabled={!previewResult.preview}
                >
                  <Download size={16} aria-hidden="true" />
                  Download Print-Ready PDF
                </button>
                <button
                  type="button"
                  className="ccp-btn ccp-btn-secondary"
                  onClick={handlePrint}
                  disabled={!previewResult.preview}
                >
                  <Printer size={16} aria-hidden="true" />
                  Print Certificate
                </button>
                {actionNotice && (
                  <span className="ccp-notice" role="status">{actionNotice}</span>
                )}
              </div>
            </div>

            {previewResult.preview && (
              <div className="ccp-cert-stage">
                <ContributorCertificateCard certificate={previewResult.preview} />
              </div>
            )}
          </section>
        )}

        {/* TAB 2: Rank Thresholds & Rules */}
        {activeTab === 'tiers' && (
          <section
            role="tabpanel"
            id="ccp-panel-tiers"
            aria-labelledby="ccp-tab-tiers"
            className="ccp-panel"
          >
            <div className="ccp-card">
              <h2>Transparent Certificate Tiers &amp; Eligibility Rules</h2>
              <p className="ccp-muted-text">
                Built directly on <code>contributorRankingService.js</code>. Thresholds below are
                transparent defaults pending final maintainer sign-off before each issuance cycle.
              </p>

              <div className="ccp-table-wrap">
                <table className="ccp-table">
                  <thead>
                    <tr>
                      <th scope="col">Certificate Tier</th>
                      <th scope="col">Score Range</th>
                      <th scope="col">Minimum Verified PRs</th>
                      <th scope="col">Ranking Engine Mapping</th>
                      <th scope="col">Criteria Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...CERTIFICATE_TIERS].reverse().map((tier) => (
                      <tr key={tier.id}>
                        <td><strong>{tier.label}</strong></td>
                        <td>
                          {tier.maxScore === null ? `${tier.minScore}+ pts` : `${tier.minScore}–${tier.maxScore} pts`}
                        </td>
                        <td>
                          {tier.id === 'contributor'
                            ? '1 merged PR or 1 approved signal'
                            : `${tier.minMergedPRs} merged PRs`}
                        </td>
                        <td><code>{tier.rankingTier}</code></td>
                        <td>{tier.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className="ccp-subheading">Multi-Signal Scoring Weights &amp; Anti-Gaming Caps</h3>
              <ul className="ccp-rules-grid">
                <li><GitPullRequest size={16} aria-hidden="true" /> <strong>Merged Feature PR:</strong> +{SCORING_WEIGHTS.MERGED_FEATURE_PR} pts</li>
                <li><GitPullRequest size={16} aria-hidden="true" /> <strong>Merged Bugfix PR:</strong> +{SCORING_WEIGHTS.MERGED_BUGFIX_PR} pts</li>
                <li><GitPullRequest size={16} aria-hidden="true" /> <strong>Documentation PR:</strong> +{SCORING_WEIGHTS.MERGED_DOC_PR} pts (capped at 50 pts)</li>
                <li><CheckCircle2 size={16} aria-hidden="true" /> <strong>Constructive Review:</strong> +{SCORING_WEIGHTS.CONSTRUCTIVE_CODE_REVIEW} pts (capped at 80 pts)</li>
                <li><ShieldCheck size={16} aria-hidden="true" /> <strong>Test Suite Contribution:</strong> +{SCORING_WEIGHTS.TEST_SUITE_CONTRIBUTION} pts</li>
                <li><AlertCircle size={16} aria-hidden="true" /> <strong>Valid Issue Triage:</strong> +{SCORING_WEIGHTS.VALID_ISSUE_TRIAGE} pts (capped at 30 pts)</li>
              </ul>

              <div className="ccp-privacy-summary">
                <Lock size={18} aria-hidden="true" />
                <div>
                  <h3>Privacy, Fairness &amp; Pagination Guarantees</h3>
                  <ul>
                    <li>Automated bots (<code>dependabot</code>, <code>renovate</code>, <code>github-actions</code>, <code>[bot]</code>) are excluded.</li>
                    <li>Raw commit count alone never qualifies a contributor for a certificate.</li>
                    <li>GitHub syncing paginates through all pages (<code>per_page=100</code> + <code>Link</code> header) and flags rate-limit interruptions as incomplete rather than skipping contributors.</li>
                    <li>Legal names, emails, and private activity are never inferred or published.</li>
                    <li>Issued certificates are immutable: corrections create a new ID and mark the old record <code>SUPERSEDED</code>; revocations record an auditable tombstone reason.</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: Verify Certificate */}
        {activeTab === 'verify' && (
          <section
            role="tabpanel"
            id="ccp-panel-verify"
            aria-labelledby="ccp-tab-verify"
            className="ccp-panel"
          >
            <div className="ccp-card">
              <h2>Public Certificate Verification</h2>
              <p className="ccp-muted-text">
                Look up any certificate ID to validate its authenticity and inspect only approved public metadata.
              </p>

              <form className="ccp-inline-search" onSubmit={handleVerifySubmit}>
                <label htmlFor="ccp-lookup-id" className="sr-only">Certificate ID</label>
                <input
                  id="ccp-lookup-id"
                  type="text"
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value)}
                  placeholder="CHS-CERT-2026-A1B2C3D4"
                />
                <button type="submit" className="ccp-btn ccp-btn-primary">
                  <FileSearch size={16} aria-hidden="true" />
                  Verify
                </button>
              </form>

              <h3 className="ccp-subheading">Sample Public Registry Records (Synthetic Demo Data)</h3>
              <div className="ccp-table-wrap">
                <table className="ccp-table">
                  <thead>
                    <tr>
                      <th scope="col">Certificate ID</th>
                      <th scope="col">Display Name</th>
                      <th scope="col">Rank</th>
                      <th scope="col">Status</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {publicCertificates.map((cert) => (
                      <tr key={cert.certificateId}>
                        <td><code>{cert.certificateId}</code></td>
                        <td>{cert.displayName}</td>
                        <td>{cert.rankLabel}</td>
                        <td>
                          <span className={`ccp-pill ccp-pill-${cert.status.toLowerCase()}`}>
                            {cert.status}
                          </span>
                        </td>
                        <td>
                          <Link
                            to={`/verify-certificate/${encodeURIComponent(cert.certificateId)}`}
                            className="ccp-verify-link"
                          >
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td><code>{DEMO_CERTIFICATE_IDS.UNKNOWN}</code></td>
                      <td>—</td>
                      <td>—</td>
                      <td><span className="ccp-pill ccp-pill-unknown">UNKNOWN</span></td>
                      <td>
                        <Link
                          to={`/verify-certificate/${encodeURIComponent(DEMO_CERTIFICATE_IDS.UNKNOWN)}`}
                          className="ccp-verify-link"
                        >
                          Test Unknown
                        </Link>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: Disputes & Manual Review */}
        {activeTab === 'disputes' && (
          <section
            role="tabpanel"
            id="ccp-panel-disputes"
            aria-labelledby="ccp-tab-disputes"
            className="ccp-panel"
          >
            <div className="ccp-card">
              <h2>Contribution Record Dispute &amp; Manual Review</h2>
              <p className="ccp-muted-text">
                Believe a merged PR, review, or participation signal was missed? Submit a manual
                review request using only your public GitHub username and public GitHub links.
                Do not share email addresses, legal IDs, or private information.
              </p>

              <form className="ccp-dispute-form" onSubmit={handleDisputeSubmit}>
                <div className="ccp-form-grid">
                  <div className="ccp-field">
                    <label htmlFor="ccp-dispute-user">Public GitHub Username *</label>
                    <input
                      id="ccp-dispute-user"
                      type="text"
                      required
                      value={disputeUser}
                      onChange={(e) => setDisputeUser(e.target.value)}
                      placeholder="octocat"
                    />
                  </div>
                  <div className="ccp-field">
                    <label htmlFor="ccp-dispute-cert">Certificate ID (optional)</label>
                    <input
                      id="ccp-dispute-cert"
                      type="text"
                      value={disputeCertId}
                      onChange={(e) => setDisputeCertId(e.target.value)}
                      placeholder="CHS-CERT-2026-..."
                    />
                  </div>
                </div>

                <div className="ccp-field">
                  <label htmlFor="ccp-dispute-url">Public GitHub PR or Issue Link (optional)</label>
                  <input
                    id="ccp-dispute-url"
                    type="url"
                    value={disputeEvidenceUrl}
                    onChange={(e) => setDisputeEvidenceUrl(e.target.value)}
                    placeholder="https://github.com/GoldRay19/Civic-Help-Setu/pull/..."
                  />
                </div>

                <div className="ccp-field">
                  <label htmlFor="ccp-dispute-reason">Describe the discrepancy *</label>
                  <textarea
                    id="ccp-dispute-reason"
                    rows={4}
                    required
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    placeholder="Explain which merged contribution or approved signal should be re-evaluated (min 15 characters)."
                  />
                </div>

                <button type="submit" className="ccp-btn ccp-btn-primary">
                  Submit for Manual Review
                </button>
              </form>

              {disputeStatus && (
                <div
                  className={`ccp-feedback ccp-feedback-${disputeStatus.type}`}
                  role={disputeStatus.type === 'error' ? 'alert' : 'status'}
                >
                  {disputeStatus.message}
                </div>
              )}

              {submittedDisputes.length > 0 && (
                <div className="ccp-dispute-list">
                  <h3>Submitted Requests (Current Session)</h3>
                  <ul>
                    {submittedDisputes.map((d) => (
                      <li key={d.disputeId}>
                        <strong>{d.disputeId}</strong> · @{d.githubUsername} · <span>{d.status}</span>
                        <p>{d.reason}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        <footer className="ccp-footer-note ccp-no-print">
          <p>{NON_ACCREDITATION_NOTICE}</p>
        </footer>
      </div>
    </main>
  );
}
