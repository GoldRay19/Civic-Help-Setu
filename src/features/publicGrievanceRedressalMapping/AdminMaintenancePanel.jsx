/**
 * @file AdminMaintenancePanel.jsx
 * @description Local browser-sandbox administrator experience for maintaining
 * versioned jurisdiction mappings, validating official provenance, rolling
 * back snapshots, and exporting JSON patches for maintainer review (#7307).
 */

import { useState } from 'react';
import {
  COMPLAINT_CATEGORIES,
  STATE_PROFILES,
} from './catalog.js';
import { bumpMinorVersion, exportMappingPatchJson } from './engine.js';
import { StatusBadge } from './NavigatorPanels.jsx';
import { DATA_STATUSES, LOCALITY_TYPES } from './schema.js';
import { LOCALITY_LABELS } from './translations.js';

export function AdminMaintenancePanel({
  activeVersion,
  rules,
  history,
  referenceDate,
  onApplyRuleUpdate,
  onRollbackVersion,
  onResetFactory,
}) {
  const [form, setForm] = useState({
    id: 'rule-water-urban-ka',
    categoryId: 'water_supply',
    stateId: 'karnataka',
    localityTypes: ['urban_ulb'],
    jurisdiction: 'Karnataka — Urban Local Body (Janaspandana)',
    department: 'BWSSB / Municipal Water Supply Wing',
    localAuthority: 'Assistant Executive Engineer (Water Supply)',
    portalUrl: 'https://ipgrs.karnataka.gov.in/',
    sourceUrl: 'https://ipgrs.karnataka.gov.in/',
    lastVerifiedDate: referenceDate,
    dataStatus: 'verified',
    feeInfo: 'Not verified — check official Janaspandana portal.',
    deadlineInfo: 'Not verified — verify current Sakala / agency timeline.',
    priority: '100',
    expectedVersion: bumpMinorVersion(activeVersion),
    changeNote: '',
  });
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [exportJson, setExportJson] = useState('');

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const toggleLocality = (loc) => {
    setForm((prev) => {
      const exists = prev.localityTypes.includes(loc);
      return {
        ...prev,
        localityTypes: exists
          ? prev.localityTypes.filter((item) => item !== loc)
          : [...prev.localityTypes, loc],
      };
    });
  };

  const handleLoadExistingRule = (rule) => {
    setForm({
      id: rule.id,
      categoryId: rule.categoryId,
      stateId: rule.stateId,
      localityTypes: [...(rule.localityTypes || [])],
      jurisdiction: rule.jurisdiction || '',
      department: rule.department || '',
      localAuthority: rule.localAuthority || '',
      portalUrl: rule.portalUrl || '',
      sourceUrl: rule.sourceUrl || '',
      lastVerifiedDate: rule.lastVerifiedDate || '',
      dataStatus: rule.dataStatus || 'verified',
      feeInfo: rule.feeInfo || '',
      deadlineInfo: rule.deadlineInfo || '',
      priority: String(rule.priority ?? 100),
      expectedVersion: bumpMinorVersion(activeVersion),
      changeNote: '',
    });
    setErrors({});
    setStatusMessage(`Loaded rule "${rule.id}" into editor for revision.`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onApplyRuleUpdate({
      ...form,
      priority: Number(form.priority),
    });
    if (!res.ok) {
      setErrors(res.errors || {});
      setStatusMessage('');
      return;
    }
    setErrors({});
    setStatusMessage(
      `Published local version v${res.nextVersion} (${res.action} rule "${form.id}"). Citizen navigator routes updated immediately.`,
    );
    setForm((prev) => ({
      ...prev,
      expectedVersion: bumpMinorVersion(res.nextVersion),
      changeNote: '',
    }));
  };

  return (
    <section className="pgrem-panel" aria-labelledby="admin-heading">
      <h2 id="admin-heading">Administrator Mapping Maintenance (Local Preview Sandbox)</h2>
      <div className="pgrem-alert pgrem-alert--warning" role="note">
        <strong>Sandbox notice:</strong> Changes made here persist only in your local browser so you can
        test versioned routing, conflict flags, and rollbacks. They do not modify production server data.
        Use <em>Export JSON Patch</em> below to prepare maintainer PR updates.
      </div>

      {statusMessage && (
        <div className="pgrem-alert pgrem-alert--success" role="status">
          {statusMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <h3>Add or Update Jurisdiction Mapping Rule</h3>
        <div className="pgrem-grid">
          <div className="pgrem-field">
            <label htmlFor="adm-id">Rule ID *</label>
            <input
              id="adm-id"
              type="text"
              value={form.id}
              onChange={(e) => updateField('id', e.target.value)}
              aria-invalid={Boolean(errors.id)}
            />
            {errors.id && <p className="pgrem-error-text">{errors.id}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-category">Complaint Category *</label>
            <select
              id="adm-category"
              value={form.categoryId}
              onChange={(e) => updateField('categoryId', e.target.value)}
              aria-invalid={Boolean(errors.categoryId)}
            >
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            {errors.categoryId && <p className="pgrem-error-text">{errors.categoryId}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-state">State / UT Scope *</label>
            <select
              id="adm-state"
              value={form.stateId}
              onChange={(e) => updateField('stateId', e.target.value)}
              aria-invalid={Boolean(errors.stateId)}
            >
              <option value="*">All States / National Fallback (*)</option>
              {STATE_PROFILES.filter((s) => s.id !== 'unmapped').map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            {errors.stateId && <p className="pgrem-error-text">{errors.stateId}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-status">Verification Status *</label>
            <select
              id="adm-status"
              value={form.dataStatus}
              onChange={(e) => updateField('dataStatus', e.target.value)}
              aria-invalid={Boolean(errors.dataStatus)}
            >
              {DATA_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            {errors.dataStatus && <p className="pgrem-error-text">{errors.dataStatus}</p>}
          </div>
        </div>

        <fieldset className="pgrem-panel" style={{ marginBottom: '0.9rem' }}>
          <legend style={{ fontWeight: 600 }}>Applicable Locality Types *</legend>
          <div className="pgrem-grid">
            {LOCALITY_TYPES.filter((l) => l !== 'unmapped').map((loc) => (
              <label key={loc} className="pgrem-checkbox-row">
                <input
                  type="checkbox"
                  checked={form.localityTypes.includes(loc)}
                  onChange={() => toggleLocality(loc)}
                />
                <span>{LOCALITY_LABELS[loc]}</span>
              </label>
            ))}
          </div>
          {errors.localityTypes && <p className="pgrem-error-text">{errors.localityTypes}</p>}
        </fieldset>

        <div className="pgrem-grid">
          <div className="pgrem-field">
            <label htmlFor="adm-department">Department Name *</label>
            <input
              id="adm-department"
              type="text"
              value={form.department}
              onChange={(e) => updateField('department', e.target.value)}
              aria-invalid={Boolean(errors.department)}
            />
            {errors.department && <p className="pgrem-error-text">{errors.department}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-authority">Local Authority / Role *</label>
            <input
              id="adm-authority"
              type="text"
              value={form.localAuthority}
              onChange={(e) => updateField('localAuthority', e.target.value)}
              aria-invalid={Boolean(errors.localAuthority)}
            />
            {errors.localAuthority && <p className="pgrem-error-text">{errors.localAuthority}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-jurisdiction">Jurisdiction Label *</label>
            <input
              id="adm-jurisdiction"
              type="text"
              value={form.jurisdiction}
              onChange={(e) => updateField('jurisdiction', e.target.value)}
              aria-invalid={Boolean(errors.jurisdiction)}
            />
            {errors.jurisdiction && <p className="pgrem-error-text">{errors.jurisdiction}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-version">Target Rule Version</label>
            <input
              id="adm-version"
              type="text"
              value={form.expectedVersion}
              onChange={(e) => updateField('expectedVersion', e.target.value)}
              aria-invalid={Boolean(errors.expectedVersion)}
            />
            {errors.expectedVersion && <p className="pgrem-error-text">{errors.expectedVersion}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-portal">Official Portal URL (https://)</label>
            <input
              id="adm-portal"
              type="url"
              value={form.portalUrl}
              onChange={(e) => updateField('portalUrl', e.target.value)}
              aria-invalid={Boolean(errors.portalUrl)}
            />
            {errors.portalUrl && <p className="pgrem-error-text">{errors.portalUrl}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-source">Official Source URL (https://)</label>
            <input
              id="adm-source"
              type="url"
              value={form.sourceUrl}
              onChange={(e) => updateField('sourceUrl', e.target.value)}
              aria-invalid={Boolean(errors.sourceUrl)}
            />
            {errors.sourceUrl && <p className="pgrem-error-text">{errors.sourceUrl}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-verified">Last Verified Date (YYYY-MM-DD)</label>
            <input
              id="adm-verified"
              type="date"
              value={form.lastVerifiedDate}
              onChange={(e) => updateField('lastVerifiedDate', e.target.value)}
              aria-invalid={Boolean(errors.lastVerifiedDate)}
            />
            {errors.lastVerifiedDate && <p className="pgrem-error-text">{errors.lastVerifiedDate}</p>}
          </div>
          <div className="pgrem-field">
            <label htmlFor="adm-priority">Rule Priority (1–200)</label>
            <input
              id="adm-priority"
              type="number"
              min="1"
              max="200"
              value={form.priority}
              onChange={(e) => updateField('priority', e.target.value)}
            />
          </div>
        </div>

        <div className="pgrem-field">
          <label htmlFor="adm-note">Change Reason / Verification Summary *</label>
          <textarea
            id="adm-note"
            value={form.changeNote}
            onChange={(e) => updateField('changeNote', e.target.value)}
            placeholder="Describe which official notification or portal update justified this rule version."
            aria-invalid={Boolean(errors.changeNote)}
          />
          {errors.changeNote && <p className="pgrem-error-text">{errors.changeNote}</p>}
        </div>

        <div className="pgrem-btn-row">
          <button type="submit" className="pgrem-btn pgrem-btn--primary">
            Save Versioned Rule (Local Preview)
          </button>
          <button
            type="button"
            className="pgrem-btn"
            onClick={() => setExportJson(exportMappingPatchJson(activeVersion, rules, history))}
          >
            Export JSON Patch
          </button>
          <button
            type="button"
            className="pgrem-btn"
            onClick={() => {
              onResetFactory();
              setStatusMessage('Reset local mapping catalog to factory seed v2.1.0.');
              setExportJson('');
            }}
          >
            Reset Factory Catalog
          </button>
        </div>
      </form>

      {exportJson && (
        <div style={{ marginTop: '0.85rem' }}>
          <h3>Exported Mapping Patch JSON</h3>
          <pre className="pgrem-code-box" aria-label="Exported mapping patch JSON">{exportJson}</pre>
        </div>
      )}

      <h3>Version History & Rollback ({history.length} snapshots)</h3>
      <div className="pgrem-table-wrap">
        <table className="pgrem-table">
          <thead>
            <tr>
              <th>Version</th>
              <th>Effective Date</th>
              <th>Rules</th>
              <th>Change Note</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {[...history].reverse().map((snap) => (
              <tr key={`${snap.version}-${snap.effectiveDate}-${snap.changedRuleId || 'seed'}`}>
                <td>
                  <strong>v{snap.version}</strong>
                  {snap.version === activeVersion && (
                    <div><StatusBadge status="verified" /></div>
                  )}
                </td>
                <td>{snap.effectiveDate}</td>
                <td>{snap.ruleCount}</td>
                <td>{snap.changeNote}</td>
                <td>
                  {snap.version !== activeVersion ? (
                    <button
                      type="button"
                      className="pgrem-btn"
                      onClick={() => {
                        const res = onRollbackVersion(snap.version);
                        if (res.ok) {
                          setStatusMessage(`Rolled back active mapping to v${snap.version}.`);
                        }
                      }}
                    >
                      Rollback to v{snap.version}
                    </button>
                  ) : (
                    <span className="pgrem-hint">Active</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Active Rules ({rules.length})</h3>
      <div className="pgrem-table-wrap">
        <table className="pgrem-table">
          <thead>
            <tr>
              <th>Rule ID</th>
              <th>Scope</th>
              <th>Department</th>
              <th>Status</th>
              <th>Edit</th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td><code>{r.id}</code> (v{r.version})</td>
                <td>{r.stateId === '*' ? 'All (*)' : r.stateId} / {r.categoryId}</td>
                <td>{r.department}</td>
                <td><StatusBadge status={r.dataStatus} /></td>
                <td>
                  <button
                    type="button"
                    className="pgrem-btn"
                    onClick={() => handleLoadExistingRule(r)}
                  >
                    Load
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
