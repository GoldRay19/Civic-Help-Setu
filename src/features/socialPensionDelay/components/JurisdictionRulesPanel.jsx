import { useState } from 'react';
import { areas, DEFAULT_STALE_DAYS } from '../directory.js';
import { offices, steps } from '../case.js';
import ProvenanceBadge from './ProvenanceBadge.jsx';
import SectionCard from './SectionCard.jsx';

export default function JurisdictionRulesPanel({
  area,
  rules,
  today,
  onChangeArea,
  onSaveCustomRules,
  onResetCustomRules,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [label, setLabel] = useState(() => rules.label || '');
  const [staleAfterDays, setStaleAfterDays] = useState(() => String(rules.staleAfterDays || DEFAULT_STALE_DAYS));
  const [stageOffices, setStageOffices] = useState(() => ({
    application: rules.stageAuthorities?.application?.office || 'Application counter',
    verification: rules.stageAuthorities?.verification?.office || 'Verification office',
    decision: rules.stageAuthorities?.decision?.office || 'District welfare office',
    payment: rules.stageAuthorities?.payment?.office || 'Payment office',
  }));
  const [docList, setDocList] = useState(() => (rules.documentCategories || []).join(', '));
  const [srcTitle, setSrcTitle] = useState('');
  const [srcAuthority, setSrcAuthority] = useState('');
  const [srcScope, setSrcScope] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcPublished, setSrcPublished] = useState('');
  const [srcEffective, setSrcEffective] = useState('');
  const [srcChecked, setSrcChecked] = useState(today);
  const [srcGuidance, setSrcGuidance] = useState('');
  const [escTitle, setEscTitle] = useState('');
  const [escUrl, setEscUrl] = useState('');
  const [escInstructions, setEscInstructions] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  function syncDraftFromRules(targetRules) {
    setLabel(targetRules.label || '');
    setStaleAfterDays(String(targetRules.staleAfterDays || DEFAULT_STALE_DAYS));
    setStageOffices({
      application: targetRules.stageAuthorities?.application?.office || 'Application counter',
      verification: targetRules.stageAuthorities?.verification?.office || 'Verification office',
      decision: targetRules.stageAuthorities?.decision?.office || 'District welfare office',
      payment: targetRules.stageAuthorities?.payment?.office || 'Payment office',
    });
    setDocList((targetRules.documentCategories || []).join(', '));
  }

  function handleAreaSelect(nextArea) {
    setError('');
    setStatusMessage('');
    onChangeArea(nextArea);
    const base = areas[nextArea] || areas.other;
    syncDraftFromRules(base);
  }

  function handleSave(event) {
    event.preventDefault();
    setError('');
    setStatusMessage('');

    const stageAuthorities = {};
    for (const key of Object.keys(steps)) {
      stageAuthorities[key] = {
        office: stageOffices[key],
        roleNote: rules.stageAuthorities?.[key]?.roleNote || '',
      };
    }

    const customSources = [...(rules.customSources || [])];
    if (srcTitle.trim() || srcUrl.trim() || srcAuthority.trim()) {
      customSources.push({
        id: 'custom-' + (customSources.length + 1),
        title: srcTitle,
        authority: srcAuthority,
        scope: srcScope || label || rules.label,
        url: srcUrl,
        published: srcPublished || null,
        effective: srcEffective || null,
        checked: srcChecked,
        guidance: srcGuidance,
      });
    }

    const payload = {
      label: label.trim() || rules.label,
      staleAfterDays: Number(staleAfterDays),
      stageAuthorities,
      documentCategories: docList
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean),
      customSources,
      ...(escTitle.trim() || escUrl.trim() || escInstructions.trim()
        ? {
            escalationRoute: {
              exists: true,
              title: escTitle || 'Configured official escalation route',
              authority: label.trim() || rules.label,
              url: escUrl,
              instructions: escInstructions,
            },
          }
        : {}),
    };

    try {
      onSaveCustomRules(payload);
      setSrcTitle('');
      setSrcAuthority('');
      setSrcScope('');
      setSrcUrl('');
      setSrcPublished('');
      setSrcEffective('');
      setSrcGuidance('');
      setEscTitle('');
      setEscUrl('');
      setEscInstructions('');
      setStatusMessage('Jurisdiction rules updated locally as user-configured rules.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <SectionCard
      id="spd-jurisdiction-heading"
      kicker="00 · Jurisdiction & configurable rules"
      title="Select or configure jurisdiction rules"
      badge={<ProvenanceBadge tone={rules.isCustom ? 'user_configured' : 'official'} />}
    >
      <div className="spd-jurisdiction-bar">
        <label className="spd-field">
          <span>Scheme / jurisdiction profile</span>
          <select value={area} onChange={(e) => handleAreaSelect(e.target.value)}>
            {Object.entries(areas).map(([key, spec]) => (
              <option key={key} value={key}>
                {spec.label}
              </option>
            ))}
          </select>
        </label>

        <div className="spd-inline-actions">
          <button
            type="button"
            className="spd-btn-secondary"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((prev) => !prev)}
          >
            {isOpen ? 'Hide custom rule settings' : 'Configure jurisdiction rules'}
          </button>
          {rules.isCustom && (
            <button
              type="button"
              className="spd-btn-secondary"
              onClick={() => {
                onResetCustomRules();
                syncDraftFromRules(areas[area] || areas.other);
                setError('');
                setStatusMessage('Restored built-in jurisdiction defaults.');
              }}
            >
              Reset to official defaults
            </button>
          )}
        </div>
      </div>

      <p className="spd-muted" role="status" aria-live="polite">
        Active rule basis: <strong>{rules.provenanceLabel}</strong>
        {statusMessage ? ` · ${statusMessage}` : ''}
      </p>

      {isOpen && (
        <form className="spd-config-form" onSubmit={handleSave}>
          <p className="spd-alert spd-alert--info" role="note">
            Custom rules and links stay in this browser and are labeled as <strong>User-configured (unverified)</strong> until you confirm them against an official notice. Never enter IDs, phone numbers, or credentials.
          </p>

          <div className="spd-fields">
            <label className="spd-field">
              <span>Configured jurisdiction / scheme label</span>
              <input
                type="text"
                maxLength={140}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. State Social Security Pension · District office"
              />
            </label>

            <label className="spd-field">
              <span>Source stale warning threshold (days, 7–365)</span>
              <input
                type="number"
                min={7}
                max={365}
                value={staleAfterDays}
                onChange={(e) => setStaleAfterDays(e.target.value)}
              />
            </label>

            {Object.entries(steps).map(([stageKey, spec]) => (
              <label key={stageKey} className="spd-field">
                <span>Responsible office for {spec.title}</span>
                <select
                  value={stageOffices[stageKey]}
                  onChange={(e) =>
                    setStageOffices((curr) => ({ ...curr, [stageKey]: e.target.value }))
                  }
                >
                  {offices.map((office) => (
                    <option key={office} value={office}>
                      {office}
                    </option>
                  ))}
                </select>
              </label>
            ))}

            <label className="spd-field spd-wide">
              <span>Required document categories (comma-separated, non-sensitive)</span>
              <input
                type="text"
                maxLength={400}
                value={docList}
                onChange={(e) => setDocList(e.target.value)}
                placeholder="Application copy and dated receipt, Age evidence, Residence evidence"
              />
            </label>
          </div>

          <fieldset className="spd-fieldset">
            <legend>Add an official source record for this jurisdiction (optional)</legend>
            <div className="spd-fields">
              <label className="spd-field">
                <span>Official title</span>
                <input
                  type="text"
                  maxLength={160}
                  value={srcTitle}
                  onChange={(e) => setSrcTitle(e.target.value)}
                  placeholder="e.g. State Old Age Pension Operational Guidelines"
                />
              </label>
              <label className="spd-field">
                <span>Issuing authority</span>
                <input
                  type="text"
                  maxLength={160}
                  value={srcAuthority}
                  onChange={(e) => setSrcAuthority(e.target.value)}
                  placeholder="e.g. Department of Social Justice"
                />
              </label>
              <label className="spd-field">
                <span>Jurisdiction scope</span>
                <input
                  type="text"
                  maxLength={120}
                  value={srcScope}
                  onChange={(e) => setSrcScope(e.target.value)}
                  placeholder="e.g. State / District"
                />
              </label>
              <label className="spd-field">
                <span>Official URL (https://...)</span>
                <input
                  type="url"
                  maxLength={300}
                  value={srcUrl}
                  onChange={(e) => setSrcUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>
              <label className="spd-field">
                <span>Publication date</span>
                <input type="date" value={srcPublished} onChange={(e) => setSrcPublished(e.target.value)} />
              </label>
              <label className="spd-field">
                <span>Effective date</span>
                <input type="date" value={srcEffective} onChange={(e) => setSrcEffective(e.target.value)} />
              </label>
              <label className="spd-field">
                <span>Last-verified date</span>
                <input type="date" value={srcChecked} onChange={(e) => setSrcChecked(e.target.value)} />
              </label>
              <label className="spd-field spd-wide">
                <span>Non-sensitive procedural summary from source</span>
                <input
                  type="text"
                  maxLength={320}
                  value={srcGuidance}
                  onChange={(e) => setSrcGuidance(e.target.value)}
                  placeholder="Summarize official instructions without inventing deadlines or fees."
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="spd-fieldset">
            <legend>Configure documented escalation route (optional)</legend>
            <div className="spd-fields">
              <label className="spd-field">
                <span>Escalation channel title</span>
                <input
                  type="text"
                  maxLength={120}
                  value={escTitle}
                  onChange={(e) => setEscTitle(e.target.value)}
                  placeholder="e.g. District Social Welfare Grievance Desk"
                />
              </label>
              <label className="spd-field">
                <span>Official escalation URL</span>
                <input
                  type="url"
                  maxLength={300}
                  value={escUrl}
                  onChange={(e) => setEscUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>
              <label className="spd-field spd-wide">
                <span>Documented route instructions</span>
                <input
                  type="text"
                  maxLength={260}
                  value={escInstructions}
                  onChange={(e) => setEscInstructions(e.target.value)}
                  placeholder="Describe the published escalation step only."
                />
              </label>
            </div>
          </fieldset>

          {error && (
            <p className="spd-alert spd-alert--error" role="alert">
              {error}
            </p>
          )}

          <div className="spd-inline-actions">
            <button type="submit">Save jurisdiction rules</button>
          </div>
        </form>
      )}
    </SectionCard>
  );
}
