/**
 * src/features/nsoc26-3262-state-court-fee-stamp-duty-reference-calculator/components/CourtFeeStampDutyCalculator.jsx
 * 
 * State Court Fee and Stamp-Duty Reference Calculator component.
 * 
 * Acceptance criteria:
 * 1. Require state, instrument/proceeding type and relevant value inputs.
 * 2. Display the exact rule/table and effective date used for every estimate.
 * 3. Handle exemptions, minimums, caps and unknown categories explicitly.
 * 4. Label all outputs as estimates and link to official schedules.
 */

import { useState, useEffect } from 'react';
import {
  STATE,
  INSTRUMENT_TYPE,
  SCHEDULES,
  getScheduleEntry,
  calculateFee,
  isExempt,
  isScheduleStale,
  DEFAULT_STALENESS_THRESHOLD_DAYS,
  INSTRUMENT_TYPE_LABELS,
} from '../../models/courtFeeStampDutyModel';

// Map instrument types to their categories for display
const INSTRUMENT_CATEGORYMap = {
  [INSTRUMENT_TYPE.PLAINTIFF_FEES]: 'Judicial Court Fees',
  [INSTRUMENT_TYPE.PETITION_FEES]: 'Judicial Court Fees',
  [INSTRUMENT_TYPE.APPEAL_FEES]: 'Judicial Court Fees',
  [INSTRUMENT_TYPE.EXECUTION_FEES]: 'Judicial Court Fees',
  [INSTRUMENT_TYPE.REGISTRATION_FEES]: 'Judicial Court Fees',
  [INSTRUMENT_TYPE.PROPERTY_SALE]: 'Stamp Duty',
  [INSTRUMENT_TYPE.PROPERTY_MORTGAGE]: 'Stamp Duty',
  [INSTRUMENT_TYPE.PROPERTY_GIFT]: 'Stamp Duty',
  [INSTRUMENT_TYPE.PROPERTY_EXCHANGE]: 'Stamp Duty',
  [INSTRUMENT_TYPE.LEASE_AGREEMENT]: 'Stamp Duty',
  [INSTRUMENT_TYPE.PARTNERSHIP_DEED]: 'Stamp Duty',
  [INSTRUMENT_TYPE.MEMORANDUM_OF_ASSOCIATION]: 'Stamp Duty',
  [INSTRUMENT_TYPE.ARTICLES_OF_ASSOCIATION]: 'Stamp Duty',
  [INSTRUMENT_TYPE.POWER_OF_ATTORNEY]: 'Stamp Duty',
  [INSTRUMENT_TYPE.WILL]: 'Stamp Duty',
  [INSTRUMENT_TYPE.TRUST_DEED]: 'Stamp Duty',
  [INSTRUMENT_TYPE.BOND]: 'Stamp Duty',
  [INSTRUMENT_TYPE.INSURANCE_POLICY]: 'Stamp Duty',
  [INSTRUMENT_TYPE.COPY_CHARGE]: 'Stamp Duty',
  [INSTRUMENT_TYPE.PROTEST_CHARGE]: 'Stamp Duty',
};

const EXEMPTION_CATEGORY_OPTS = [
  { label: 'BPL Cardholders', value: 'BPL_cardholders' },
  { label: 'Women Litigants', value: 'women_litigants' },
  { label: 'Senior Citizens', value: 'senior_citizens' },
  { label: 'Agricultural Land (up to 10 acres)', value: 'agricultural_land' },
  { label: 'Transgender Persons', value: 'transgender_persons' },
  { label: 'Differently Abled', value: 'differently_abled' },
  { label: 'SC/ST Categories', value: 'SC_ST_categories' },
  { label: 'Industrial Sick Units', value: 'industrial_sick_units' },
  { label: 'Farmers', value: 'farmers' },
  { label: 'First-time Home Buyers', value: 'first_time_home_buyers' },
  { label: 'Women Buyers', value: 'women_buyers' },
  { label: 'Senior Citizens (Stamp Duty)', value: 'senior_citizens_stamp' },
];

// State abbreviation labels for display
const STATE_LABELS = {
  [STATE.ANDHRA_PRADESH]: 'Andhra Pradesh (AP)',
  [STATE.ARUNACHAL_PRADESH]: 'Arunachal Pradesh (AR)',
  [STATE.ASSAM]: 'Assam (AS)',
  [STATE.BIHAR]: 'Bihar (BR)',
  [STATE.CHHATTISGARH]: 'Chhattisgarh (CG)',
  [STATE.GOA]: 'Goa (GA)',
  [STATE.GUJARAT]: 'Gujarat (GJ)',
  [STATE.HARYANA]: 'Haryana (HR)',
  [STATE.HIMACHAL_PRADESH]: 'Himachal Pradesh (HP)',
  [STATE.JHARKHAND]: 'Jharkhand (JH)',
  [STATE.KARNATAKA]: 'Karnataka (KA)',
  [STATE.KERALA]: 'Kerala (KL)',
  [STATE.MADHYA_PRADESH]: 'Madhya Pradesh (MP)',
  [STATE.MAHARASHTRA]: 'Maharashtra (MH)',
  [STATE.MANIPUR]: 'Manipur (MN)',
  [STATE.MEGHALAYA]: 'Meghalaya (ML)',
  [STATE.MIZORAM]: 'Mizoram (MZ)',
  [STATE.NAGALAND]: 'Nagaland (NL)',
  [STATE.ODISHA]: 'Odisha (OD)',
  [STATE.PUNJAB]: 'Punjab (PB)',
  [STATE.RAJASTHAN]: 'Rajasthan (RJ)',
  [STATE.SIKKIM]: 'Sikkim (SK)',
  [STATE.TAMIL_NADU]: 'Tamil Nadu (TN)',
  [STATE.TELANGANA]: 'Telangana (TS)',
  [STATE.TRIPURA]: 'Tripura (TR)',
  [STATE.UTTAR_PRADESH]: 'Uttar Pradesh (UP)',
  [STATE.UTTARAKHAND]: 'Uttarakhand (UK)',
  [STATE.WEST_BENGAL]: 'West Bengal (WB)',
};

export default function CourtFeeStampDutyCalculator() {
  const [state, setState] = useState(STATE.MAHARASHTRA);
  const [instrumentType, setInstrumentType] = useState(INSTRUMENT_TYPE.PROPERTY_SALE);
  const [value, setValue] = useState(0);
  const [exemptionCategory, setExemptionCategory] = useState('');
  const [result, setResult] = useState(null);

  // Calculate result when inputs change
  useEffect(() => {
    const entry = getScheduleEntry(state, instrumentType);
    if (!entry) {
      setResult({
        entry: null,
        calculatedFee: {
          fee: null,
          calculation: 'No schedule found for the selected state and instrument type.',
        },
        staleness: { isStale: true, daysOld: 0, reason: 'No schedule available' },
      });
      return;
    }

    const calculatedFee = calculateFee(entry, value);
    const exemptionCheck = isExempt(state, instrumentType, exemptionCategory || undefined);
    const schedule = SCHEDULES.find(s => s.state === state);
    const staleness = isScheduleStale(schedule);

    setResult({
      entry,
      calculatedFee,
      exemptionCheck,
      staleness,
    });
  }, [state, instrumentType, value, exemptionCategory]);

  const handleCalculate = () => {
    const entry = getScheduleEntry(state, instrumentType);
    if (!entry) {
      setResult({
        entry: null,
        calculatedFee: {
          fee: null,
          calculation: 'No schedule found for the selected state and instrument type.',
        },
        staleness: { isStale: true, daysOld: 0, reason: 'No schedule available' },
      });
      return;
    }

    const calculatedFee = calculateFee(entry, value);
    const exemptionCheck = isExempt(state, instrumentType, exemptionCategory || undefined);

    setResult({
      entry,
      calculatedFee,
      exemptionCheck,
      staleness: isScheduleStale(SCHEDULES.find(s => s.state === state)),
    });
  };

  const handleReset = () => {
    setState(STATE.MAHARASHTRA);
    setInstrumentType(INSTRUMENT_TYPE.PROPERTY_SALE);
    setValue(0);
    setExemptionCategory('');
    setResult(null);
  };

  return (
    <div className="calculator-container">
      <header className="calculator-header">
        <h1>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 7v6l4 2-4 2v-6c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5v-6l-4-2 4-2zM12 3V1h6v6H12V3zm0 4v2h6v2H12v-2zm0 10v2h2v2h2v-2h2v-2h2v-2h2v-2h2v-2h2v2h-2v2h-2v-2h-2v-2h-2v2h-2zm6-8c0-1.1-.9-2-2-2s-2 .9-2 2v4c0 1.1.9 2 2 2s2-.9 2-2v-4z" />
          </svg>
          State Court Fee and Stamp-Duty Reference Calculator
        </h1>
        <p className="calculator-subtitle">
          Informational calculator for court fees and selected stamp-duty categories using
          jurisdiction-specific, effective-dated schedules.{' '}
          <span className="disclaimer">
            Not a substitute for the court registry's assessment.
          </span>
        </p>
      </header>

      <section className="calculator-form">
        <form onSubmit={e => {
          e.preventDefault();
          handleCalculate();
        }}>
          <div className="form-row">
            <label htmlFor="state-select">State</label>
            <select id="state-select" value={state} onChange={e => setState(e.target.value)}>
              <option value="" disabled>
                Select a state
              </option>
              {Object.values(STATE).map((s) => (
                <option key={s} value={s}>
                  {STATE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="instrument-type-select">Instrument/Proceeding Type</label>
            <select
              id="instrument-type-select"
              value={instrumentType}
              onChange={e => setInstrumentType(e.target.value)}
            >
              <option value="" disabled>
                Select instrument/type
              </option>
              {Object.values(INSTRUMENT_TYPE).map((it) => (
                <option key={it} value={it}>
                  {INSTRUMENT_CATEGORYMap[it]} - {INSTRUMENT_TYPE_LABELS[it]?.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <label htmlFor="value-input">Value (in ₹)</label>
            <input
              type="number"
              id="value-input"
              value={value}
              onChange={e => setValue(Math.max(0, Number(e.target.value) || 0))}
              min="0"
              placeholder="Enter value"
              step="100"
              required
            />
          </div>

          {result && result.entry && result.entry.exemptionsAvailable && (
            <div className="form-row exemption-row">
              <label htmlFor="exemption-select">Exemption Category (optional)</label>
              <select
                id="exemption-select"
                value={exemptionCategory}
                onChange={e => setExemptionCategory(e.target.value)}
              >
                <option value="">Select exemption category</option>
                {EXEMPTION_CATEGORY_OPTS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button type="submit" className="calc-btn">
            Calculate Fee
          </button>
          <button type="button" onClick={handleReset} className="reset-btn">
            Reset
          </button>
        </form>
      </section>

      {result && (
        <section className="calculator-results">
          <div className="result-summary">
            <h2>Fee Estimate Result</h2>

            {/* Display the rule/table and effective date used */}
            {result.entry && (
              <div className="rule-info">
                <details>
                  <summary>
                    <strong>Rule/Table:</strong> {INSTRUMENT_CATEGORYMap[result.entry.category]} &
                    {result.entry.category.startsWith('property') || result.entry.category.startsWith('LEASE') || result.entry.category.startsWith('PARTNERSHIP') || result.entry.category.startsWith('POWER') || result.entry.category.startsWith('MEMORANDUM') || result.entry.category.startsWith('ARTICLES') || result.entry.category.startsWith('WILL') || result.entry.category.startsWith('TRUST') || result.entry.category.startsWith('BOND') || result.entry.category.startsWith('INSURANCE') || result.entry.category.startsWith('COPY') || result.entry.category.startsWith('PROTEST')
                      ? 'Stamp Duty Schedule'
                      : 'Court Fees Schedule'}
                  </summary>
                  <div className="rule-details">
                    <p>
                      <strong>Effective Date:</strong> {' '}
                      {result.entry.effectiveDate ? (
                        <span>
                          {result.entry.effectiveDate}
                          {result.staleness.isStale && (
                            <span className="staleness-warning">
                              (⚠️ Data may be stale - {result.staleness.daysOld} days old)
                            </span>
                          )}
                        </span>
                      ) : (
                        'Not available'
                      )}
                      </p>
                    <p>
                      <strong>Source:</strong> {' '}
                      {result.entry.sourceUrl ? (
                        <a
                          href={result.entry.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {result.entry.sourceUrl}
                        </a>
                      ) : (
                        'Not specified'
                      )}
                    </p>
                    {result.entry.exemptionsAvailable && (
                      <p>
                        <strong>Exemptions:</strong> Available{' '}
                        {result.entry.exemptedCategories &&
                        result.entry.exemptedCategories.length > 0 && (
                          <span>
                            Categories that may qualify:{' '}
                            {result.entry.exemptedCategories.map(
                              (cat, idx) => (
                                <span key={idx}>
                                  {cat}
                                  {idx < result.entry.exemptedCategories.length - 1 &&
                                    ', '}
                                </span>
                              )
                            )}
                          </span>
                        )}
                      </p>
                    )}
                    {!result.entry.exemptionsAvailable && (
                      <p>
                        <strong>Exemptions:</strong> Not available for this category.
                      </p>
                    )}
                  </div>
                </details>
              </div>
            )}

            {/* Display the calculated fee */}
            {result.calculatedFee.fee !== null && result.calculatedFee.fee !== undefined && (
              <div className="calculated-fee">
                <strong>Estimated Fee:</strong> ₹{' '}
                {result.calculatedFee.fee.toLocaleString()}
                {result.calculatedFee.fee === 0 && (
                  <span className="zero-fee-note">(No fee applicable)</span>
                )}
              </div>
            )}

            {/* Display the calculation details */}
            {result.calculatedFee.calculation && (
              <p className="calculation-details">
                <strong>Calculation:</strong> {result.calculatedFee.calculation}
              </p>
            )}

            {/* Display exemption status */}
            {result.exemptionCheck && (
              <div className="exemption-status">
                {result.exemptionCheck.isExempt ? (
                  <p>
                    <strong>Exemption Status:</strong> This category is exempt from fees in{' '}
                    {STATE_LABELS[state]}. {result.exemptionCheck.reason}
                  </p>
                ) : (
                  <p>
                    <strong>Exemption Status:</strong> This category is not exempt from fees.
                    {result.exemptionCheck.reason}
                  </p>
                )}
              </div>
            )}

            {/* Staleness warning */}
            {result.staleness.isStale && (
              <div className="staleness-warning-banner">
                ⚠️{' '}
                <strong>Schedule Staleness Warning:</strong> The schedule data is {result.staleness.daysOld}
                days old (threshold: {DEFAULT_STALENESS_THRESHOLD_DAYS} days). Please verify
                with the official source for the most current rates.
              </div>
            )}
          </div>

          {/* Link to official schedules */}
          <div className="official-links">
            <h3>Official Schedule Links</h3>
            <p>
              All calculations are estimates. For official assessments, please consult
              the{' '}
              <a
                href="https://www.indiacode.gov.in"
                target="_blank"
                rel="noopener noreferrer"
              >
                Indian Code (Court Fees Act, 1870)
              </a>
              and{' '}
              <a
                href={result.entry?.sourceUrl || 'https://www.indiacode.gov.in'}
                target="_blank"
                rel="noopener noreferrer"
              >
                {result.entry?.sourceUrl || 'State Official Portal'}
              </a>
            </p>
            <p className="estimate-label">
              {' '}
              <strong>All outputs are estimates and must not be treated as official
              assessments from court registries or stamp duty offices.</strong>
            </p>
          </div>
        </section>
      )}

      {!result && (
        <section className="calculator-results">
          <p>Select state, instrument type, and enter a value to calculate the fee estimate.</p>
        </section>
      )}
    </div>
  );
}
