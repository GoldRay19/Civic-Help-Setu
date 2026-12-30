import { useMemo, useState } from 'react';
import {
  DISTRICTS,
  GLOSSARY_ITEMS,
  NAVIGATOR_META,
  SAFETY_FLAG_OPTIONS,
} from './catalog.js';
import {
  buildSourceCorrectionDraft,
  filterOfficialSources,
  summarizeDistrictCoverage,
} from './engine.js';

export function StatusBadge({ variant = 'neutral', label }) {
  return <span className={`parn-badge parn-badge--${variant}`}>{label}</span>;
}

export function ProvenanceStrip({ sources }) {
  if (!Array.isArray(sources) || sources.length === 0) return null;
  return (
    <div className="parn-provenance">
      <strong>Source verification:</strong>
      <ul className="parn-list">
        {sources.map((src) => (
          <li key={src.id}>
            <StatusBadge variant={src.freshness.status} label={src.freshness.badge} />{' '}
            {src.dataKind === 'illustrative_demo' && (
              <StatusBadge variant="demo" label="EXAMPLE / DEMO" />
            )}{' '}
            {src.safeUrl ? (
              <a
                href={src.safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="parn-link"
              >
                {src.title}
              </a>
            ) : (
              <span>{src.title}</span>
            )}{' '}
            <span>(Verified: {src.lastVerifiedAt})</span>
            {src.freshness.warning && (
              <div style={{ marginTop: '0.15rem' }}>{src.freshness.warning}</div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SafetyRoutingPanel({ safetyFlags, onToggleFlag, safetyResult }) {
  return (
    <section
      className={`parn-card${safetyResult.isUrgent ? ' parn-card--danger' : ''}`}
      aria-labelledby="parn-safety-heading"
    >
      <div className="parn-badge-row">
        <StatusBadge
          variant={safetyResult.isUrgent ? safetyResult.severity : 'verified'}
          label={safetyResult.isUrgent ? `URGENT SUPPORT: ${safetyResult.severity.toUpperCase()}` : 'SAFETY CHECK'}
        />
      </div>
      <h2 id="parn-safety-heading">Step 1: Urgent Safety Check</h2>
      <p>
        Tick any urgent concern below to immediately see the right official 24x7 support helpline.
        Do not wait on a directory form during danger or a medical crisis.
      </p>

      <div className="parn-checkbox-grid">
        {SAFETY_FLAG_OPTIONS.map((opt) => (
          <label key={opt.id} className="parn-checkbox-row">
            <input
              type="checkbox"
              checked={safetyFlags.includes(opt.id)}
              onChange={() => onToggleFlag(opt.id)}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>

      {safetyResult.isUrgent && (
        <div className="parn-alert parn-alert--error" role="alert">
          <strong>Route to official support now:</strong>
          <ul className="parn-list">
            {safetyResult.recommendedHelplines.map((h) => (
              <li key={h.id}>
                <a href={h.telHref} className="parn-link">
                  <strong>{h.number}</strong>
                </a>{' '}
                — {h.label} ({h.availability})
              </li>
            ))}
          </ul>
          <ul className="parn-list">
            {safetyResult.actions.map((action, idx) => (
              <li key={idx}>{action}</li>
            ))}
          </ul>
          <p style={{ margin: '0.35rem 0 0' }}>{safetyResult.disclaimer}</p>
        </div>
      )}
    </section>
  );
}

export function ServiceCard({ service, isSelected, onToggleSelect, isFallback = false }) {
  const availabilityVariant =
    service.availabilityStatus === 'active'
      ? 'active'
      : service.availabilityStatus === 'limited'
        ? 'limited'
        : service.availabilityStatus === 'unavailable'
          ? 'unavailable'
          : 'unverified';

  const cardClass = isFallback
    ? 'parn-card parn-card--fallback'
    : service.availabilityStatus === 'unavailable' || service.hasSourceWarning
      ? 'parn-card parn-card--warning'
      : 'parn-card';

  return (
    <article className={cardClass} data-testid={`service-card-${service.id}`}>
      <div className="parn-badge-row">
        <StatusBadge
          variant={availabilityVariant}
          label={service.availabilityStatus.toUpperCase()}
        />
        <StatusBadge variant="neutral" label={service.category} />
        {service.isRemote && <StatusBadge variant="info" label="PAN-INDIA REMOTE" />}
        {isFallback && <StatusBadge variant="info" label="RECOMMENDED FALLBACK" />}
        {service.transferAlert && (
          <StatusBadge variant="high" label="TRANSFER / NOC REQUIRED" />
        )}
        {service.dataKind === 'illustrative_demo' && (
          <StatusBadge variant="demo" label="ILLUSTRATIVE ENTRY" />
        )}
      </div>

      <h3>{service.name}</h3>
      <p>
        <strong>Operator:</strong> {service.operatorType} · <strong>Coverage:</strong>{' '}
        {service.coverageLabel}
      </p>
      <p>
        <strong>Availability note:</strong> {service.availabilityNote}
      </p>

      <p><strong>Eligibility requirements (carefully confirm with authority):</strong></p>
      <ul className="parn-list">
        {service.eligibilityRequirements.map((req, idx) => (
          <li key={idx}>{req}</li>
        ))}
      </ul>

      <p><strong>Referral requirements:</strong></p>
      <ul className="parn-list">
        {service.referralRequirements.map((req, idx) => (
          <li key={idx}>{req}</li>
        ))}
      </ul>

      <p>
        <strong>Cross-jurisdiction rule:</strong> {service.crossJurisdictionNote}
      </p>
      <p>
        <strong>Official / public channel:</strong> {service.publicChannelLabel}
      </p>
      <p style={{ fontSize: '0.84rem' }}>
        <strong>Confidentiality note:</strong> {service.confidentialityNote}
      </p>

      {onToggleSelect && (
        <div className="parn-btn-row">
          <button
            type="button"
            className={`parn-btn${isSelected ? ' parn-btn--primary' : ''}`}
            aria-pressed={isSelected}
            onClick={() => onToggleSelect(service.id)}
          >
            {isSelected ? 'Added to Referral Brief ✓' : 'Include in Referral Brief'}
          </button>
        </div>
      )}

      <ProvenanceStrip sources={service.sources} />
    </article>
  );
}

export function CrossJurisdictionPanel({ crossContext, nocChecked, onToggleNoc }) {
  return (
    <section
      className={`parn-card${crossContext.riskLevel === 'high' ? ' parn-card--warning' : ''}`}
      aria-labelledby="parn-cross-heading"
    >
      <div className="parn-badge-row">
        <StatusBadge
          variant={crossContext.isCrossJurisdiction ? crossContext.riskLevel : 'verified'}
          label={crossContext.relationLabel}
        />
        {crossContext.transferRequired && (
          <StatusBadge variant="info" label="FORMAL APPROVAL NEEDED" />
        )}
      </div>

      <h2 id="parn-cross-heading">Cross-Jurisdiction Referral Check</h2>
      <p>
        <strong>Home / ordering district:</strong> {crossContext.homeDistrict.name},{' '}
        {crossContext.homeDistrict.stateName} → <strong>Current district:</strong>{' '}
        {crossContext.currentDistrict.name}, {crossContext.currentDistrict.stateName}
      </p>
      <p>{crossContext.summary}</p>
      <p><strong>Support-type rule:</strong> {crossContext.categoryNote}</p>

      <label className="parn-checkbox-row" style={{ marginTop: '0.75rem' }}>
        <input type="checkbox" checked={nocChecked} onChange={onToggleNoc} />
        <span>I already have a written transfer order / NOC (or am checking steps once issued).</span>
      </label>

      <h3>Recommended steps</h3>
      <ul className="parn-list">
        {crossContext.requiredSteps.map((step, idx) => (
          <li key={idx}>{step}</li>
        ))}
      </ul>

      <h3>Authorities to coordinate with</h3>
      <ul className="parn-list">
        {crossContext.bridgingAuthorities.map((auth, idx) => (
          <li key={idx}>{auth}</li>
        ))}
      </ul>

      <div className="parn-alert parn-alert--status">
        <strong>Immediate pan-India bridge support:</strong>{' '}
        Call <a href="tel:14416" className="parn-link">14416</a> (Tele-MANAS),{' '}
        <a href="tel:14446" className="parn-link">14446</a> (De-addiction), or{' '}
        <a href="tel:15100" className="parn-link">15100</a> (NALSA / DLSA) while a formal transfer is pending.
      </div>
    </section>
  );
}

export function DistrictCoveragePanel({ onSelectDistrict }) {
  const rows = useMemo(
    () => summarizeDistrictCoverage(NAVIGATOR_META.referenceDate),
    [],
  );

  return (
    <section className="parn-card" aria-labelledby="parn-coverage-heading">
      <h2 id="parn-coverage-heading">District Coverage & Gap Summary</h2>
      <p>
        District coverage distinguishes verified national statutory frameworks from illustrative
        regional listings. Districts showing gaps or unavailable local services automatically
        surface pan-India remote helplines and DLSA fallbacks.
      </p>

      <div className="parn-table-wrap">
        <table className="parn-table">
          <thead>
            <tr>
              <th>District / State</th>
              <th>Status</th>
              <th>Active</th>
              <th>Limited</th>
              <th>Unavailable / Unverified</th>
              <th>Category Gaps</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.district.id}>
                <td>
                  <strong>{row.district.name}</strong>
                  <div>{row.district.stateName} ({row.district.regionType})</div>
                </td>
                <td>
                  <StatusBadge variant={row.freshness.status} label={row.freshness.badge} />
                </td>
                <td>{row.activeCount}</td>
                <td>{row.limitedCount}</td>
                <td>{row.unavailableCount + row.unverifiedCount}</td>
                <td>
                  {row.missingCategories.length === 0
                    ? 'None listed'
                    : row.missingCategories.join(', ')}
                </td>
                <td>
                  <button
                    type="button"
                    className="parn-btn"
                    onClick={() => onSelectDistrict(row.district.id)}
                  >
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SourcesAndVerificationPanel({ defaultDistrictId }) {
  const [query, setQuery] = useState('');
  const [freshness, setFreshness] = useState('all');
  const [dataKind, setDataKind] = useState('all');
  const [districtId, setDistrictId] = useState(defaultDistrictId);
  const [issueType, setIssueType] = useState('outdated_notice');
  const [details, setDetails] = useState('');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [draftResult, setDraftResult] = useState(null);

  const { items, health } = useMemo(
    () =>
      filterOfficialSources({
        query,
        freshness,
        dataKind,
        referenceDate: NAVIGATOR_META.referenceDate,
      }),
    [query, freshness, dataKind],
  );

  const handleBuildDraft = (e) => {
    e.preventDefault();
    const res = buildSourceCorrectionDraft({
      districtId,
      issueType,
      details,
      suggestedUrl,
    });
    setDraftResult(res);
  };

  return (
    <div>
      <section className="parn-card" aria-labelledby="parn-sources-heading">
        <h2 id="parn-sources-heading">Source Verification & Freshness Monitor</h2>
        <div className="parn-kpi-row">
          <div className="parn-kpi"><div className="parn-kpi__value">{health.total}</div><div className="parn-kpi__label">Total Sources</div></div>
          <div className="parn-kpi"><div className="parn-kpi__value">{health.verified}</div><div className="parn-kpi__label">Verified (&le;180d)</div></div>
          <div className="parn-kpi"><div className="parn-kpi__value">{health.outdated}</div><div className="parn-kpi__label">Outdated</div></div>
          <div className="parn-kpi"><div className="parn-kpi__value">{health.unavailable}</div><div className="parn-kpi__label">Unavailable</div></div>
          <div className="parn-kpi"><div className="parn-kpi__value">{health.demo}</div><div className="parn-kpi__label">Illustrative Demo</div></div>
        </div>

        <div className="parn-toolbar">
          <div className="parn-field">
            <label htmlFor="parn-src-search">Search sources</label>
            <input
              id="parn-src-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Tele-MANAS, Probation, NALSA"
            />
          </div>
          <div className="parn-field">
            <label htmlFor="parn-src-freshness">Verification state</label>
            <select id="parn-src-freshness" value={freshness} onChange={(e) => setFreshness(e.target.value)}>
              <option value="all">All states</option>
              <option value="verified">Verified</option>
              <option value="outdated">Outdated</option>
              <option value="unavailable">Unavailable</option>
              <option value="incomplete">Incomplete</option>
            </select>
          </div>
          <div className="parn-field">
            <label htmlFor="parn-src-kind">Record type</label>
            <select id="parn-src-kind" value={dataKind} onChange={(e) => setDataKind(e.target.value)}>
              <option value="all">All types</option>
              <option value="official_reference">Official statutory reference</option>
              <option value="illustrative_demo">Illustrative demo notice</option>
            </select>
          </div>
        </div>

        <div className="parn-table-wrap">
          <table className="parn-table">
            <thead>
              <tr>
                <th>Source & Authority</th>
                <th>Scope</th>
                <th>Status</th>
                <th>Verified Date</th>
              </tr>
            </thead>
            <tbody>
              {items.map((src) => (
                <tr key={src.id}>
                  <td>
                    {src.safeUrl ? (
                      <a href={src.safeUrl} target="_blank" rel="noopener noreferrer" className="parn-link">
                        <strong>{src.title}</strong>
                      </a>
                    ) : (
                      <strong>{src.title}</strong>
                    )}
                    <div>{src.authority}</div>
                    <div>{src.notes}</div>
                  </td>
                  <td>{src.jurisdictionScope}</td>
                  <td>
                    <StatusBadge variant={src.freshness.status} label={src.freshness.badge} />
                    {src.dataKind === 'illustrative_demo' && (
                      <div style={{ marginTop: '0.25rem' }}>
                        <StatusBadge variant="demo" label="DEMO NOTICE" />
                      </div>
                    )}
                  </td>
                  <td>{src.lastVerifiedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="parn-card" aria-labelledby="parn-corr-heading">
        <h2 id="parn-corr-heading">Draft a Public Source Correction (Local Only, Never Sent)</h2>
        <p>
          Spotted a moved office, closed centre, or newer government circular? Prepare a non-identifying
          correction draft locally. Do not include personal names, case IDs, or phone numbers.
        </p>
        <form onSubmit={handleBuildDraft}>
          <div className="parn-toolbar">
            <div className="parn-field">
              <label htmlFor="parn-corr-district">District</label>
              <select id="parn-corr-district" value={districtId} onChange={(e) => setDistrictId(e.target.value)}>
                {DISTRICTS.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}, {d.stateName}</option>
                ))}
              </select>
            </div>
            <div className="parn-field">
              <label htmlFor="parn-corr-type">Issue type</label>
              <select id="parn-corr-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                <option value="outdated_notice">Outdated circular or posting</option>
                <option value="unavailable_service">Service closed or unavailable</option>
                <option value="missing_district">Missing district office</option>
                <option value="broken_official_link">Broken official .gov.in/.nic.in link</option>
              </select>
            </div>
            <div className="parn-field">
              <label htmlFor="parn-corr-url">Official .gov.in / .nic.in URL (optional)</label>
              <input
                id="parn-corr-url"
                type="url"
                value={suggestedUrl}
                onChange={(e) => setSuggestedUrl(e.target.value)}
                placeholder="https://example.gov.in/"
              />
            </div>
          </div>

          <div className="parn-field">
            <label htmlFor="parn-corr-details">Public listing correction details (no personal info)</label>
            <textarea
              id="parn-corr-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Example: District office moved to a new public circular date; please confirm latest hours."
            />
          </div>

          <div className="parn-btn-row">
            <button type="submit" className="parn-btn parn-btn--primary">
              Create Unsent Local Draft
            </button>
          </div>
        </form>

        {draftResult && !draftResult.ok && (
          <div className="parn-alert parn-alert--error" role="alert">
            {draftResult.error}
          </div>
        )}
        {draftResult && draftResult.ok && (
          <div role="status">
            <div className="parn-alert parn-alert--status">
              Local correction draft created (not transmitted anywhere).
            </div>
            <pre className="parn-pre">{JSON.stringify(draftResult.draft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function GlossaryAndRightsPanel() {
  return (
    <div className="parn-grid">
      <section className="parn-card" aria-labelledby="parn-glossary-heading">
        <h2 id="parn-glossary-heading">Plain-Language Glossary</h2>
        <dl style={{ margin: 0 }}>
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term} style={{ marginBottom: '0.85rem' }}>
              <dt><strong>{item.term}</strong></dt>
              <dd style={{ margin: '0.2rem 0 0', lineHeight: 1.5 }}>{item.plainMeaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="parn-card" aria-labelledby="parn-privacy-guide-heading">
        <h2 id="parn-privacy-guide-heading">How This Navigator Protects Sensitive Details</h2>
        <ul className="parn-list">
          <li><strong>Session-Only by default:</strong> Zero bytes are saved in your browser unless you explicitly tick consent.</li>
          <li><strong>No uploads or credentials:</strong> No document upload inputs, no Aadhaar/PAN/FIR/prisoner-ID fields, no login required.</li>
          <li><strong>Automatic privacy blocking:</strong> Notes containing phone numbers, emails, Aadhaar, OTPs, passwords, FIR/CNR/JJB/prison refs, or GPS coordinates are blocked without repeating them back.</li>
          <li><strong>No server transmission:</strong> Referral briefs and correction drafts are built strictly in browser memory.</li>
          <li><strong>Official boundaries:</strong> Only courts, DPOs, CWC/DCPU, DLSA, and authorised centres can confirm eligibility or issue referrals.</li>
        </ul>
      </section>
    </div>
  );
}
