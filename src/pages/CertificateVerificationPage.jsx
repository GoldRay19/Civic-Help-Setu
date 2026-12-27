import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  RefreshCw,
  HelpCircle,
  Download,
  Printer,
  ArrowLeft,
  AlertTriangle
} from 'lucide-react';
import ContributorCertificateCard from '../components/certificates/ContributorCertificateCard.jsx';
import { downloadCertificatePdf } from '../services/contributorCertificatePdf.js';
import {
  NON_ACCREDITATION_NOTICE
} from '../services/contributorCertificateService.js';
import {
  createSampleCertificateRegistry,
  DEMO_CERTIFICATE_IDS
} from '../data/contributorCertificatesData.js';
import './CertificateVerificationPage.css';

const STATUS_HEADINGS = Object.freeze({
  VALID: {
    title: 'Certificate Verified (Valid)',
    className: 'cv-banner-valid',
    icon: CheckCircle2
  },
  REVOKED: {
    title: 'Certificate Revoked (Invalid)',
    className: 'cv-banner-revoked',
    icon: XCircle
  },
  SUPERSEDED: {
    title: 'Certificate Superseded (Corrected)',
    className: 'cv-banner-superseded',
    icon: RefreshCw
  },
  UNKNOWN: {
    title: 'Certificate Not Found',
    className: 'cv-banner-unknown',
    icon: HelpCircle
  }
});

export default function CertificateVerificationPage({ registryOverride = null }) {
  const { certificateId: routeCertId = '' } = useParams();
  const navigate = useNavigate();

  const registry = useMemo(
    () => registryOverride || createSampleCertificateRegistry(),
    [registryOverride]
  );

  const [inputValue, setInputValue] = useState(routeCertId || '');
  const [queriedId, setQueriedId] = useState(routeCertId || '');
  const [downloadMessage, setDownloadMessage] = useState('');

  const verification = useMemo(() => {
    const target = (routeCertId || queriedId || '').trim();
    if (!target) return null;
    return registry.verifyCertificate(target);
  }, [registry, routeCertId, queriedId]);

  const handleSearch = (event) => {
    event.preventDefault();
    const cleaned = inputValue.trim().toUpperCase();
    setDownloadMessage('');
    setQueriedId(cleaned);
    if (cleaned) {
      navigate(`/verify-certificate/${encodeURIComponent(cleaned)}`);
    }
  };

  const handleQuickLookup = (id) => {
    setInputValue(id);
    setQueriedId(id);
    setDownloadMessage('');
    navigate(`/verify-certificate/${encodeURIComponent(id)}`);
  };

  const handleDownloadPdf = () => {
    if (!verification?.certificate) return;
    const filename = downloadCertificatePdf(verification.certificate);
    setDownloadMessage(`Downloaded ${filename}`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const meta = verification ? STATUS_HEADINGS[verification.verificationStatus] || STATUS_HEADINGS.UNKNOWN : null;
  const MetaIcon = meta?.icon || HelpCircle;

  return (
    <main className="cv-page">
      <div className="cv-container">
        <div className="cv-no-print">
          <Link to="/contributor-certificates" className="cv-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Contributor Certificates
          </Link>

          <header className="cv-header">
            <div className="cv-eyebrow">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>PUBLIC CERTIFICATE VERIFICATION</span>
            </div>
            <h1>Verify a Civic Help Setu Certificate</h1>
            <p>
              Enter a certificate ID to check whether it is valid, revoked, corrected/superseded,
              or unknown. Verification displays only approved public information.
            </p>
          </header>

          <form className="cv-search-form" onSubmit={handleSearch} role="search" aria-label="Verify certificate ID">
            <label htmlFor="cv-cert-id-input" className="cv-label">
              Certificate ID
            </label>
            <div className="cv-input-row">
              <input
                id="cv-cert-id-input"
                type="text"
                className="cv-input"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="CHS-CERT-2026-A1B2C3D4"
                autoComplete="off"
                spellCheck="false"
              />
              <button type="submit" className="cv-btn cv-btn-primary">
                <Search size={16} aria-hidden="true" />
                Verify ID
              </button>
            </div>
          </form>

          <div className="cv-samples" aria-label="Sample verification IDs">
            <span className="cv-samples-label">Try sample records:</span>
            <button type="button" className="cv-chip" onClick={() => handleQuickLookup(DEMO_CERTIFICATE_IDS.VALID_OUTSTANDING)}>
              Valid (Outstanding)
            </button>
            <button type="button" className="cv-chip" onClick={() => handleQuickLookup(DEMO_CERTIFICATE_IDS.VALID_CORE)}>
              Valid (Opt-in Name)
            </button>
            <button type="button" className="cv-chip" onClick={() => handleQuickLookup(DEMO_CERTIFICATE_IDS.SUPERSEDED_ORIGINAL)}>
              Superseded
            </button>
            <button type="button" className="cv-chip" onClick={() => handleQuickLookup(DEMO_CERTIFICATE_IDS.REVOKED)}>
              Revoked
            </button>
            <button type="button" className="cv-chip" onClick={() => handleQuickLookup(DEMO_CERTIFICATE_IDS.UNKNOWN)}>
              Unknown
            </button>
          </div>
        </div>

        {verification && (
          <section
            className="cv-result"
            aria-live="polite"
            role={verification.verificationStatus === 'VALID' ? 'status' : 'alert'}
          >
            <div className={`cv-status-banner ${meta.className}`}>
              <MetaIcon size={22} aria-hidden="true" />
              <div>
                <h2>{meta.title}</h2>
                <p>{verification.message}</p>
                {verification.verificationStatus === 'SUPERSEDED' && verification.certificate?.supersededBy && (
                  <button
                    type="button"
                    className="cv-replacement-btn"
                    onClick={() => handleQuickLookup(verification.certificate.supersededBy)}
                  >
                    View replacement certificate: {verification.certificate.supersededBy}
                  </button>
                )}
                {verification.verificationStatus === 'REVOKED' && verification.certificate?.revocationReason && (
                  <p className="cv-detail-note">
                    <strong>Recorded reason:</strong> {verification.certificate.revocationReason}
                  </p>
                )}
              </div>
            </div>

            {verification.certificate && (
              <>
                <div className="cv-actions cv-no-print">
                  <button type="button" className="cv-btn cv-btn-primary" onClick={handleDownloadPdf}>
                    <Download size={16} aria-hidden="true" />
                    Download PDF
                  </button>
                  <button type="button" className="cv-btn cv-btn-secondary" onClick={handlePrint}>
                    <Printer size={16} aria-hidden="true" />
                    Print Certificate
                  </button>
                  {downloadMessage && (
                    <span className="cv-download-status" role="status">{downloadMessage}</span>
                  )}
                </div>

                <ContributorCertificateCard certificate={verification.certificate} />

                {verification.auditSummary.length > 0 && (
                  <section className="cv-audit cv-no-print" aria-label="Certificate audit trail">
                    <h3>Public Audit History</h3>
                    <ol className="cv-audit-list">
                      {verification.auditSummary.map((entry, idx) => (
                        <li key={`${entry.action}-${entry.timestamp}-${idx}`}>
                          <span className="cv-audit-action">{entry.action}</span>
                          <span className="cv-audit-date">{String(entry.timestamp || '').slice(0, 10)}</span>
                          <p>{entry.note}</p>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
              </>
            )}
          </section>
        )}

        <aside className="cv-disclaimer-box cv-no-print" aria-label="Scope and non-accreditation notice">
          <AlertTriangle size={18} aria-hidden="true" />
          <p>{NON_ACCREDITATION_NOTICE}</p>
        </aside>
      </div>
    </main>
  );
}
