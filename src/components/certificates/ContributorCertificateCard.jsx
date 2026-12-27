import { useMemo } from 'react';
import {
  Award,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Eye,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { buildQrMatrix } from '../../services/profileQrService.js';
import {
  CERTIFICATE_STATUS,
  NON_ACCREDITATION_NOTICE,
  PROJECT_NAME,
  getCertificateTierById
} from '../../services/contributorCertificateService.js';
import './ContributorCertificateCard.css';

const STATUS_META = Object.freeze({
  [CERTIFICATE_STATUS.VALID]: {
    label: 'Verified Valid',
    icon: CheckCircle2,
    className: 'cc-status-valid'
  },
  [CERTIFICATE_STATUS.REVOKED]: {
    label: 'Revoked — No Longer Valid',
    icon: XCircle,
    className: 'cc-status-revoked'
  },
  [CERTIFICATE_STATUS.SUPERSEDED]: {
    label: 'Superseded — Corrected Record',
    icon: RefreshCw,
    className: 'cc-status-superseded'
  },
  [CERTIFICATE_STATUS.DRAFT]: {
    label: 'Preview Draft — Not Yet Published',
    icon: Eye,
    className: 'cc-status-draft'
  }
});

/**
 * Accessible, responsive, print-ready Contributor Certificate card.
 * Reuses `buildQrMatrix` to render a crisp vector QR SVG without raw HTML injection.
 */
export default function ContributorCertificateCard({
  certificate,
  verificationUrl = '',
  showQr = true
}) {
  const tier = getCertificateTierById(certificate?.tierId);
  const statusInfo = STATUS_META[certificate?.status] || STATUS_META[CERTIFICATE_STATUS.VALID];
  const StatusIcon = statusInfo.icon;

  const resolvedVerifyUrl = useMemo(() => {
    if (verificationUrl) return verificationUrl;
    const origin = typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://civic-help-setu.org';
    return `${origin}/verify-certificate/${encodeURIComponent(certificate?.certificateId || '')}`;
  }, [certificate?.certificateId, verificationUrl]);

  const qrMatrix = useMemo(() => {
    if (!showQr || !certificate?.certificateId) return null;
    try {
      return buildQrMatrix(resolvedVerifyUrl);
    } catch {
      return null;
    }
  }, [showQr, certificate?.certificateId, resolvedVerifyUrl]);

  if (!certificate) return null;

  const accentStyle = {
    '--cc-accent':
      certificate.status === CERTIFICATE_STATUS.REVOKED
        ? '#b91c1c'
        : certificate.status === CERTIFICATE_STATUS.SUPERSEDED
          ? '#b45309'
          : tier?.accentHex || '#0369a1',
    '--cc-badge-bg':
      certificate.status === CERTIFICATE_STATUS.REVOKED
        ? '#fee2e2'
        : certificate.status === CERTIFICATE_STATUS.SUPERSEDED
          ? '#fef3c7'
          : tier?.badgeBgHex || '#e0f2fe',
    '--cc-badge-text':
      certificate.status === CERTIFICATE_STATUS.REVOKED
        ? '#7f1d1d'
        : certificate.status === CERTIFICATE_STATUS.SUPERSEDED
          ? '#78350f'
          : tier?.badgeTextHex || '#0c4a6e'
  };

  const displayName = certificate.displayName || `@${certificate.githubUsername}`;
  const isCustomDisplay = displayName !== `@${certificate.githubUsername}`;
  const githubUrl = certificate.githubProfileUrl || `https://github.com/${encodeURIComponent(certificate.githubUsername)}`;

  return (
    <article
      className={`cc-certificate cc-state-${String(certificate.status || 'VALID').toLowerCase()}`}
      style={accentStyle}
      aria-label={`${certificate.projectName || PROJECT_NAME} ${certificate.rankLabel} certificate for ${displayName}`}
    >
      <div className="cc-ribbon" aria-hidden="true" />

      <div className="cc-inner">
        {/* Non-valid watermarks / banners */}
        {certificate.status !== CERTIFICATE_STATUS.VALID && (
          <div className={`cc-banner ${statusInfo.className}`} role="status">
            <StatusIcon size={16} aria-hidden="true" />
            <span>
              {statusInfo.label}
              {certificate.status === CERTIFICATE_STATUS.SUPERSEDED && certificate.supersededBy
                ? ` (Replaced by ${certificate.supersededBy})`
                : ''}
            </span>
          </div>
        )}

        {/* Header */}
        <header className="cc-header">
          <div className="cc-brand">
            <span className="cc-brand-icon" aria-hidden="true">
              <ShieldCheck size={22} />
            </span>
            <div>
              <p className="cc-project-name">{certificate.projectName || PROJECT_NAME}</p>
              <p className="cc-project-sub">Open-Source Community Recognition</p>
            </div>
          </div>

          <span className={`cc-status-chip ${statusInfo.className}`}>
            <StatusIcon size={14} aria-hidden="true" />
            <span>{statusInfo.label.split(' — ')[0]}</span>
          </span>
        </header>

        {/* Main certificate body */}
        <div className="cc-body">
          <h2 className="cc-title">Certificate of Contribution</h2>

          <div className="cc-rank-badge">
            <Award size={16} aria-hidden="true" />
            <span>{certificate.rankLabel}</span>
          </div>

          <p className="cc-presented">This certificate is awarded to</p>

          <p className="cc-recipient">{displayName}</p>

          <p className="cc-handle-row">
            {isCustomDisplay ? 'Public GitHub identity: ' : 'Verified GitHub identity: '}
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cc-handle-link"
            >
              @{certificate.githubUsername}
              <ExternalLink size={13} aria-hidden="true" />
            </a>
            <span className="cc-sep" aria-hidden="true">·</span>
            <span>Cycle {certificate.cycleId}</span>
          </p>

          <p className="cc-statement">{certificate.recognitionStatement}</p>

          {Array.isArray(certificate.verifiedBadges) && certificate.verifiedBadges.length > 0 && (
            <ul className="cc-badges-list" aria-label="Verified badges earned">
              {certificate.verifiedBadges.map((badge) => (
                <li key={badge} className="cc-badge-pill">{badge}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer metadata & QR */}
        <footer className="cc-footer">
          <dl className="cc-meta-grid">
            <div>
              <dt>Certificate ID</dt>
              <dd className="cc-mono">{certificate.certificateId}</dd>
            </div>
            <div>
              <dt>Issue Date</dt>
              <dd>{certificate.issueDate}</dd>
            </div>
            <div>
              <dt>Verified Record</dt>
              <dd>
                {certificate.score} pts · {certificate.qualifyingMergedPRs} merged PR(s)
              </dd>
            </div>
            <div>
              <dt>Integrity Digest</dt>
              <dd className="cc-mono cc-digest" title={certificate.digest}>
                {String(certificate.digest || '').slice(0, 26)}…
              </dd>
            </div>
          </dl>

          {qrMatrix && (
            <div className="cc-qr-box">
              <svg
                className="cc-qr-svg"
                viewBox={`0 0 ${qrMatrix.size} ${qrMatrix.size}`}
                role="img"
                aria-label={`QR code linking to verification page for certificate ${certificate.certificateId}`}
              >
                <rect width={qrMatrix.size} height={qrMatrix.size} fill="#ffffff" />
                <path d={qrMatrix.path} fill="#0f172a" />
              </svg>
              <span className="cc-qr-caption">Scan to verify</span>
            </div>
          )}
        </footer>

        <p className="cc-disclaimer">
          {certificate.nonAccreditationNotice || NON_ACCREDITATION_NOTICE}
        </p>
      </div>
    </article>
  );
}
