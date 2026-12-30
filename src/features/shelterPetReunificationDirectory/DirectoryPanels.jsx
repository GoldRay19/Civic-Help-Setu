import { useState } from 'react';
import {
  BOARDING_QUESTIONS,
  CATALOG_REFERENCE_DATE,
  COMMUNITY_REPORT_CATEGORIES,
  EVACUATION_CHECKLIST,
  GLOSSARY_TERMS,
  PROVIDER_TYPE_META,
  REUNIFICATION_STEPS,
  SPECIES_LABELS,
  VERIFICATION_TIER_META,
} from './catalog.js';
import {
  buildCommunityReportDraft,
  buildSafeLostFoundDraft,
  evaluateCapacityStatus,
  evaluateFreshness,
  filterOfficialSources,
} from './engine.js';
import { detectPetSensitiveData, safeStrippedUrl } from './privacy.js';

export function SafeExternalLink({ href, label, isOnline = true }) {
  const clean = safeStrippedUrl(href);
  if (!clean) return <span className="sprd-muted">No verified official URL</span>;
  if (!isOnline) {
    return (
      <span className="sprd-offline-link" title="Requires internet access">
        {label} (offline — {clean})
      </span>
    );
  }
  return (
    <a className="sprd-link" href={clean} target="_blank" rel="noopener noreferrer">
      {label}
      <span className="sprd-sr-only"> (opens official government website in a new tab)</span>
    </a>
  );
}

export function TierBadge({ tier }) {
  const meta = VERIFICATION_TIER_META[tier] || VERIFICATION_TIER_META.unconfirmed_community;
  return (
    <span className={`sprd-badge sprd-badge--tier-${meta.tone}`}>
      <span className="sprd-badge__code">{meta.code}</span> {meta.label}
    </span>
  );
}

export function FreshnessBadge({ state }) {
  return (
    <span className={`sprd-badge sprd-badge--${state.tone}`}>
      <span className="sprd-badge__code">{state.code}</span> {state.label}
    </span>
  );
}

export function ProviderCard({ provider, isOnline = true }) {
  const freshness = evaluateFreshness(provider, CATALOG_REFERENCE_DATE);
  const capacity = evaluateCapacityStatus(provider, CATALOG_REFERENCE_DATE);
  const typeMeta = PROVIDER_TYPE_META[provider.providerType] || { label: provider.providerType };
  const isUnconfirmed = provider.verificationTier === 'unconfirmed_community';

  return (
    <article
      className={`sprd-provider-card${isUnconfirmed ? ' sprd-provider-card--unconfirmed' : ''}`}
      aria-label={provider.name}
    >
      <div className="sprd-provider-card__top">
        <div className="sprd-badge-row">
          <TierBadge tier={provider.verificationTier} />
          <FreshnessBadge state={freshness.badge} />
          <span className="sprd-badge sprd-badge--neutral">{typeMeta.label}</span>
        </div>
        <div className="sprd-meta-line">
          <span>
            <strong>Verified:</strong> {provider.lastVerifiedAt}
          </span>
          <span>
            <strong>Updated:</strong> {provider.lastUpdatedAt}
          </span>
        </div>
      </div>

      <h3>{provider.name}</h3>
      <p className="sprd-provider-card__sub">
        {provider.coarseZone} · {provider.managingBody}
      </p>

      {isUnconfirmed && (
        <div className="sprd-callout sprd-callout--unconfirmed" role="note">
          <strong>[UNCONFIRMED] Verify before acting:</strong> {provider.unconfirmedWarning}
        </div>
      )}

      <p className="sprd-body">{provider.policySummary}</p>

      <dl className="sprd-details-grid">
        <div>
          <dt>Published pet policy</dt>
          <dd>
            <strong>{provider.petPolicy.accommodationMode}</strong>
            <div className="sprd-detail-sub">{provider.petPolicy.rulesNote}</div>
            <div className="sprd-chip-row" aria-label="Accepted species">
              {provider.petPolicy.acceptedSpecies.map((species) => (
                <span key={species} className="sprd-chip">
                  {SPECIES_LABELS[species] || species}
                </span>
              ))}
            </div>
            <div className="sprd-detail-sub">
              <strong>Carrier / leash:</strong>{' '}
              {provider.petPolicy.requiresCarrierOrLeash
                ? 'Required (leash or ventilated carrier)'
                : 'Confirm with receiving site'}
            </div>
            <div className="sprd-detail-sub">
              <strong>Vaccination:</strong> {provider.petPolicy.vaccinationNotice}
            </div>
            <div className="sprd-detail-sub">
              <strong>Service animals:</strong> {provider.petPolicy.serviceAnimalNote}
            </div>
          </dd>
        </div>

        <div>
          <dt>Capacity / update status</dt>
          <dd>
            <span className={`sprd-badge sprd-badge--${capacity.meta.tone}`}>
              <span className="sprd-badge__code">{capacity.meta.code}</span> {capacity.meta.label}
            </span>
            <div className="sprd-detail-sub">{capacity.note}</div>
          </dd>
        </div>

        <div>
          <dt>Official contact</dt>
          <dd>{provider.contactChannel}</dd>
        </div>

        <div>
          <dt>Reunification &amp; privacy</dt>
          <dd>
            <div>{provider.reunificationNote}</div>
            <div className="sprd-detail-sub sprd-privacy-inline">{provider.privacyNote}</div>
          </dd>
        </div>
      </dl>

      <div className="sprd-provider-card__footer">
        <SafeExternalLink
          href={provider.sourceUrl}
          label="Open official authority reference"
          isOnline={isOnline}
        />
      </div>
    </article>
  );
}

export function ReunificationAndBoardingPanel({ labels }) {
  const [status, setStatus] = useState('lost');
  const [species, setSpecies] = useState('dogs');
  const [coarseArea, setCoarseArea] = useState('');
  const [dateSeen, setDateSeen] = useState(CATALOG_REFERENCE_DATE);
  const [description, setDescription] = useState('');
  const [authorizationConfirmed, setAuthorizationConfirmed] = useState(false);
  const [draftResult, setDraftResult] = useState(null);
  const [copyMessage, setCopyMessage] = useState('');

  const handleGenerate = (event) => {
    event.preventDefault();
    setCopyMessage('');
    const result = buildSafeLostFoundDraft({
      status,
      species,
      coarseArea,
      dateSeen,
      description,
      authorizationConfirmed,
    });
    setDraftResult(result);
  };

  const handleCopy = async () => {
    if (!draftResult?.draftText) return;
    try {
      await navigator.clipboard.writeText(draftResult.draftText);
      setCopyMessage('Redacted summary copied locally. Nothing has been submitted.');
    } catch {
      setCopyMessage('Clipboard unavailable; select and copy the redacted text manually.');
    }
  };

  const liveDetection = detectPetSensitiveData(`${coarseArea} ${description}`, {
    max: 700,
    multiline: true,
  });

  return (
    <div className="sprd-stack">
      <section className="sprd-card">
        <h2>{labels.reunificationHeading}</h2>
        <p className="sprd-muted">{labels.reunificationIntro}</p>
        <ol className="sprd-steps">
          {REUNIFICATION_STEPS.map((step) => (
            <li key={step.id}>
              <strong>{step.title}</strong>
              <p>{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="sprd-card">
        <h2>{labels.boardingQuestionsHeading}</h2>
        <ul className="sprd-bullet-list">
          {BOARDING_QUESTIONS.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </section>

      <section className="sprd-card">
        <h2>{labels.safeLostFoundHeading}</h2>
        <p className="sprd-muted">{labels.safeLostFoundNote}</p>

        <form className="sprd-form" onSubmit={handleGenerate} noValidate>
          <div className="sprd-form-grid">
            <label className="sprd-field">
              <span>Report status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="lost">Lost companion animal</option>
                <option value="found">Found animal (coarse area only)</option>
              </select>
            </label>

            <label className="sprd-field">
              <span>Species</span>
              <select value={species} onChange={(e) => setSpecies(e.target.value)}>
                {Object.entries(SPECIES_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="sprd-field">
              <span>Date last seen / found</span>
              <input
                type="date"
                value={dateSeen}
                onChange={(e) => setDateSeen(e.target.value)}
              />
            </label>

            <label className="sprd-field">
              <span>Coarse ward, district, or landmark (no exact address)</span>
              <input
                type="text"
                value={coarseArea}
                onChange={(e) => setCoarseArea(e.target.value)}
                placeholder="e.g., East Ward / near public bus stand"
              />
            </label>
          </div>

          <label className="sprd-field">
            <span>Non-identifying public description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Species, approximate size, coat colour only — omit owner phone, microchip ID, and exact hiding location."
            />
          </label>

          {liveDetection.hasSensitiveData && (
            <div className="sprd-callout sprd-callout--warn" role="status" aria-live="polite">
              Sensitive details detected ({liveDetection.flags.join(', ')}). They will be
              automatically redacted in the draft preview.
            </div>
          )}

          <label className="sprd-checkbox">
            <input
              type="checkbox"
              checked={authorizationConfirmed}
              onChange={(e) => setAuthorizationConfirmed(e.target.checked)}
            />
            <span>
              I confirm this draft contains no private owner details or exact vulnerable-animal
              locations without authorization.
            </span>
          </label>

          <div className="sprd-actions">
            <button type="submit" className="sprd-btn sprd-btn--primary">
              Generate redacted summary draft
            </button>
          </div>
        </form>

        {draftResult && !draftResult.ok && (
          <div className="sprd-callout sprd-callout--danger" role="alert">
            <strong>Please review the following:</strong>
            <ul>
              {draftResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {draftResult && draftResult.ok && (
          <div className="sprd-draft-box" role="status" aria-live="polite">
            <div className="sprd-card__header">
              <strong>Redacted local draft preview (not submitted)</strong>
              <button type="button" className="sprd-btn" onClick={handleCopy}>
                Copy redacted draft
              </button>
            </div>
            {draftResult.redactionApplied && (
              <p className="sprd-detail-sub">
                Redaction applied for: {draftResult.redactionFlags.join(', ')}
              </p>
            )}
            <pre className="sprd-pre">{draftResult.draftText}</pre>
            {copyMessage && <p className="sprd-detail-sub">{copyMessage}</p>}
          </div>
        )}
      </section>
    </div>
  );
}

export function ChecklistPanel({ checkedIds, onToggle, note, onNoteChange, onExportTxt, onExportJson }) {
  const noteDetection = detectPetSensitiveData(note, { max: 600, multiline: true });

  return (
    <section className="sprd-card sprd-stack">
      <div>
        <h2>Pre-Evacuation Pet Readiness Checklist</h2>
        <p className="sprd-muted">
          Prepare carrier, food, and private health records in advance so evacuation is safer and
          separation is less likely. Saving is opt-in only.
        </p>
      </div>

      <ul className="sprd-checklist">
        {EVACUATION_CHECKLIST.map((item) => {
          const checked = checkedIds.includes(item.id);
          return (
            <li key={item.id} className="sprd-checklist__item">
              <label className="sprd-checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <span className="sprd-detail-sub sprd-block">{item.detail}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <label className="sprd-field">
        <span>Optional local reminder note (auto-redacted; never share private IDs)</span>
        <textarea
          rows={3}
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Example: Confirm crate bay policy with District Control Room 1077."
        />
      </label>

      {noteDetection.hasSensitiveData && (
        <div className="sprd-callout sprd-callout--warn" role="status" aria-live="polite">
          Sensitive text detected ({noteDetection.flags.join(', ')}). Saved and exported copies
          automatically mask it.
        </div>
      )}

      <div className="sprd-actions">
        <button type="button" className="sprd-btn sprd-btn--primary" onClick={onExportTxt}>
          Export redacted checklist (.txt)
        </button>
        <button type="button" className="sprd-btn" onClick={onExportJson}>
          Export redacted checklist (.json)
        </button>
      </div>
    </section>
  );
}

export function AuthoritiesPanel({ sources, labels, isOnline = true }) {
  const [category, setCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = filterOfficialSources(sources, { category, searchQuery });

  return (
    <section className="sprd-card sprd-stack">
      <div>
        <h2>{labels.authoritiesHeading}</h2>
        <p className="sprd-muted">{labels.authoritiesIntro}</p>
      </div>

      <div className="sprd-form-grid">
        <label className="sprd-field">
          <span>Category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            <option value="animal_welfare">Animal welfare</option>
            <option value="veterinary">Veterinary &amp; 1962 MVU</option>
            <option value="municipal">Municipal services</option>
            <option value="disaster">Disaster management</option>
            <option value="accessibility">Accessibility</option>
            <option value="legal">Statutory rules</option>
            <option value="escalation">Grievance &amp; RTI</option>
          </select>
        </label>

        <label className="sprd-field">
          <span>Search authorities</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Try AWBI, 1962, Kerala, MCD..."
          />
        </label>
      </div>

      <div className="sprd-source-grid">
        {filtered.map((src) => {
          const freshness = evaluateFreshness(src, CATALOG_REFERENCE_DATE);
          return (
            <article key={src.id} className="sprd-source-card">
              <div className="sprd-badge-row">
                <FreshnessBadge state={freshness.badge} />
                <span className="sprd-badge sprd-badge--neutral">{src.geography}</span>
              </div>
              <h3>{src.title}</h3>
              <p className="sprd-detail-sub">{src.authority}</p>
              <p className="sprd-body">{src.summary}</p>
              <div className="sprd-source-card__meta">
                <span>Verified: {src.lastVerifiedAt}</span>
                <span>Rule: {src.ruleVersion}</span>
              </div>
              <SafeExternalLink href={src.sourceUrl} label="Visit official portal" isOnline={isOnline} />
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function CommunityReportPanel({ labels, onDownloadDraft }) {
  const [reportType, setReportType] = useState('policy_change');
  const [coarseArea, setCoarseArea] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const built = buildCommunityReportDraft({
      reportType,
      coarseArea,
      sourceUrl: sourceUrl.trim(),
      summary,
      privacyConfirmed,
    });
    setResult(built);
  };

  const liveDetection = detectPetSensitiveData(`${coarseArea} ${summary}`, {
    max: 1100,
    multiline: true,
  });

  return (
    <section className="sprd-card sprd-stack">
      <div>
        <h2>{labels.communityReportHeading}</h2>
        <p className="sprd-muted">{labels.communityReportNote}</p>
      </div>

      <div className="sprd-callout sprd-callout--unconfirmed" role="note">
        <strong>[UNCONFIRMED] Uploads disabled &amp; local-only:</strong> Do not upload photos,
        identity documents, or private chat screenshots. Every draft generated here stays in your
        browser as an unsent JSON record for manual verification.
      </div>

      <form className="sprd-form" onSubmit={handleSubmit} noValidate>
        <div className="sprd-form-grid">
          <label className="sprd-field">
            <span>Report category</span>
            <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
              {COMMUNITY_REPORT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </label>

          <label className="sprd-field">
            <span>Coarse city, district, or ward (no street/GPS)</span>
            <input
              type="text"
              value={coarseArea}
              onChange={(e) => setCoarseArea(e.target.value)}
              placeholder="e.g., South Ward / District Relief Zone"
            />
          </label>
        </div>

        <label className="sprd-field">
          <span>Optional official HTTPS reference URL (.gov.in / .nic.in only)</span>
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://awbi.gov.in/"
          />
        </label>

        <label className="sprd-field">
          <span>Factual summary (minimum 15 characters; auto-redacted)</span>
          <textarea
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the published policy change, boarding status, or broken link without naming residents or sharing exact vulnerable-animal spots."
          />
        </label>

        {liveDetection.hasSensitiveData && (
          <div className="sprd-callout sprd-callout--warn" role="status" aria-live="polite">
            Sensitive patterns detected ({liveDetection.flags.join(', ')}). They will be scrubbed
            automatically from the generated JSON draft.
          </div>
        )}

        <label className="sprd-checkbox">
          <input
            type="checkbox"
            checked={privacyConfirmed}
            onChange={(e) => setPrivacyConfirmed(e.target.checked)}
          />
          <span>
            I confirm this unconfirmed report excludes owner private details and exact locations of
            vulnerable animals.
          </span>
        </label>

        <div className="sprd-actions">
          <button type="submit" className="sprd-btn sprd-btn--primary">
            Build unsent [UNCONFIRMED] draft
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <div className="sprd-callout sprd-callout--danger" role="alert">
          <strong>Fix the following before building the draft:</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div className="sprd-draft-box" role="status" aria-live="polite">
          <div className="sprd-card__header">
            <strong>Unsent JSON draft ({result.draft.badgeCode})</strong>
            <button
              type="button"
              className="sprd-btn"
              onClick={() => onDownloadDraft(result.draft)}
            >
              Download redacted JSON
            </button>
          </div>
          {result.draft.redactionApplied && (
            <p className="sprd-detail-sub">
              Sensitive data automatically redacted: {result.draft.redactionFlags.join(', ')}
            </p>
          )}
          <pre className="sprd-pre">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryAndPrivacyPanel() {
  return (
    <div className="sprd-stack">
      <section className="sprd-card">
        <h2>Privacy &amp; Vulnerable-Animal Protection Rules</h2>
        <ul className="sprd-bullet-list">
          <li>
            <strong>No owner private details:</strong> Names, phone numbers, emails, Aadhaar/PAN,
            bank/IFSC/UPI handles, and microchip/owner IDs are automatically masked in drafts and
            exports.
          </li>
          <li>
            <strong>No exact vulnerable-animal locations:</strong> Street/door/flat numbers and GPS
            coordinates are redacted. Only coarse wards, districts, or public landmarks are used.
          </li>
          <li>
            <strong>No file uploads or background transmission:</strong> All checklists, lost/found
            summaries, and community report drafts run strictly inside your browser.
          </li>
          <li>
            <strong>Clear verification tiers:</strong> Official references (<code>[OFFICIAL]</code>
            ), illustrative sample policies (<code>[DEMO]</code>), and unconfirmed community tips (
            <code>[UNCONFIRMED]</code>) are visually and semantically separated.
          </li>
        </ul>
      </section>

      <section className="sprd-card">
        <h2>Plain-Language Glossary</h2>
        <dl className="sprd-glossary">
          {GLOSSARY_TERMS.map((entry) => (
            <div key={entry.term}>
              <dt>{entry.term}</dt>
              <dd>{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
