import './FacilityAccessibilitySummary.css';

const ACCESSIBILITY_FIELDS = [
  { key: 'wheelchairAccessible', label: 'Step-free / ramp access', shortLabel: 'Ramp access' },
  { key: 'accessibleWashroom', label: 'Accessible toilet', shortLabel: 'Accessible toilet' },
  { key: 'elevatorAvailable', label: 'Lift / elevator', shortLabel: 'Lift / elevator' },
  { key: 'tactilePaving', label: 'Tactile paving', shortLabel: 'Tactile paving' },
  { key: 'parkingAvailable', label: 'Accessible parking', shortLabel: 'Accessible parking' },
];

function getFieldState(accessibility, key) {
  if (!accessibility || !Object.prototype.hasOwnProperty.call(accessibility, key)) return 'unknown';
  return accessibility[key] === true ? 'available' : accessibility[key] === false ? 'not-listed' : 'unknown';
}

export default function FacilityAccessibilitySummary({ facility }) {
  const accessibility = facility?.accessibility;
  const fields = ACCESSIBILITY_FIELDS.map((field) => ({
    ...field,
    state: getFieldState(accessibility, field.key),
  }));
  const verifiedDate = facility?.auditMetadata?.lastVerified;
  const sourceUrl = facility?.auditMetadata?.sourceUrl;
  const knownCount = fields.filter((field) => field.state !== 'unknown').length;

  return (
    <section className="facility-accessibility" aria-label={`Accessibility information for ${facility?.name || 'this facility'}`}>
      <div className="facility-accessibility__heading">
        <h4>Accessibility at a glance</h4>
        <span>{knownCount} of {fields.length} details recorded</span>
      </div>
      <dl className="facility-accessibility__grid">
        {fields.map((field) => (
          <div className={`facility-accessibility__item facility-accessibility__item--${field.state}`} key={field.key}>
            <dt>{field.label}</dt>
            <dd>
              {field.state === 'available' && <span className="facility-accessibility__status">Listed as available</span>}
              {field.state === 'not-listed' && <span className="facility-accessibility__status">Not listed as available</span>}
              {field.state === 'unknown' && <span className="facility-accessibility__status">Not yet verified</span>}
            </dd>
          </div>
        ))}
      </dl>
      {accessibility?.notes && <p className="facility-accessibility__notes">{accessibility.notes}</p>}
      <p className="facility-accessibility__provenance">
        {verifiedDate ? `Record date: ${verifiedDate}` : 'Record date: not provided'}
        {' · '}
        {sourceUrl ? 'A source is recorded; confirm it before travel.' : 'No source link is recorded for these details.'}
      </p>
      <p className="facility-accessibility__caution">
        Facility features can change. Contact the facility to confirm access arrangements before visiting.
      </p>
    </section>
  );
}
