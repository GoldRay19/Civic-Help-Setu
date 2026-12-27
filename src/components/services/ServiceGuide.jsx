import SessionDocumentReadinessChecklist from './SessionDocumentReadinessChecklist';
import { Sparkles, AlertCircle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import FocusModeToggle from '../common/FocusModeToggle';
import CopyServiceInstructions from './CopyServiceInstructions';
import OfficialSourcesList from './OfficialSourcesList';
import ContactDirectory from './ContactDirectory';
import BottleneckFeedbackPrompt from '../feedback/BottleneckFeedbackPrompt';
import NextStepGuide from './NextStepGuide';
import { findJargonTerms } from '../../data/civicGlossary';
import FormFieldExplainer from '../glossary/FormFieldExplainer';
import TermExplainer from '../TermExplainer';
import RequirementNote from '../RequirementNote';
import { getDocumentRequirements } from '../../services/requirementTypes';
import ContentTypeBadge from './ContentTypeBadge';
import SchemeEligibilityExplanationPanel from './SchemeEligibilityExplanationPanel';
import './ServiceGuide.documents.css';

const hasItems = (list) => Array.isArray(list) && list.length > 0;
const getBenefitItems = (value) => {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string' && item.trim());
  return typeof value === 'string' && value.trim() ? [value.trim()] : [];
};

/**
 * Build the list of sections that actually appear for this service.
 * The `id` values must stay in sync with the id attributes rendered below.
 */
export const buildGuideSections = (service) => {
  const sections = [];
  if (hasItems(service.warnings)) sections.push({ id: 'guide-warnings', label: 'Before you apply' });
  if (hasItems(service.eligibility)) sections.push({ id: 'guide-eligibility', label: 'Who can apply' });
  if (getBenefitItems(service.benefits).length > 0) sections.push({ id: 'guide-benefits', label: 'Benefits' });
  if (hasItems(service.documents)) sections.push({ id: 'guide-documents', label: 'Documents you need' });
  if (hasItems(service.steps)) sections.push({ id: 'guide-steps', label: 'Application steps' });
  if (service.fees || service.processingTime) sections.push({ id: 'guide-fees', label: 'Fees and time' });
  if (hasItems(service.dateGuidance)) sections.push({ id: 'guide-dates', label: 'Important dates' });
  if (service.validityNote) sections.push({ id: 'guide-validity', label: 'Validity and use' });
  sections.push({ id: 'guide-sources', label: 'Official sources' });
  return sections;
};

// Full application guide for a service. The same content renders in both
// layouts; focus mode only swaps the presentation class.
const ServiceGuide = ({ service, focusMode = false, onToggleFocusMode, onMakeChecklist }) => {
  if (!service || typeof service !== 'object') {
    return (
      <section className="service-guide service-guide--unavailable" role="alert" aria-labelledby="service-guide-unavailable-title" style={{ display: 'grid', gap: '0.75rem', padding: '1.25rem', border: '1px solid var(--border-main)', borderRadius: '0.85rem', background: 'var(--glass-bg)' }}>
        <style>{`

.service-guide--unavailable{box-sizing:border-box;display:grid;gap:.75rem;min-width:0;max-width:100%;overflow-wrap:anywhere}
.service-guide--unavailable h2{font-size:clamp(1.05rem,2.5vw,1.25rem);line-height:1.35;color:var(--text-primary);overflow-wrap:anywhere}
.service-guide--unavailable p{max-width:70ch;font-size:.94rem;line-height:1.6}
.service-guide--unavailable a{display:inline-flex;align-items:center;gap:.45rem;min-height:2.75rem;white-space:normal;touch-action:manipulation}
.service-guide--unavailable a:hover{border-color:var(--accent-main)}
.service-guide--unavailable a:active{transform:translateY(1px)}
.service-guide--unavailable a:focus-visible{outline:3px solid var(--accent-main);outline-offset:3px}
@media(max-width:560px){.service-guide--unavailable{padding:.9rem!important}.service-guide--unavailable a{width:100%;justify-content:center}}
@media(max-width:380px){.service-guide--unavailable h2{font-size:1rem}.service-guide--unavailable p{font-size:.88rem}}
@media(prefers-reduced-motion:reduce){.service-guide--unavailable *{transition:none!important;animation:none!important}}
@media(prefers-contrast:more){.service-guide--unavailable{border-width:2px}}
@media(forced-colors:active){.service-guide--unavailable{border:1px solid CanvasText;background:Canvas;color:CanvasText}.service-guide--unavailable a{border:1px solid LinkText}}

      
.service-guide--unavailable{box-sizing:border-box;display:grid;gap:.75rem;min-width:0;max-width:100%;overflow-wrap:anywhere}
.service-guide--unavailable h2{font-size:clamp(1.05rem,2.5vw,1.25rem);line-height:1.35;color:var(--text-primary);overflow-wrap:anywhere}
.service-guide--unavailable p{max-width:70ch;font-size:.94rem;line-height:1.6}
.service-guide--unavailable a{display:inline-flex;align-items:center;gap:.45rem;min-height:2.75rem;white-space:normal;touch-action:manipulation}
.service-guide--unavailable a:hover{border-color:var(--accent-main)}
.service-guide--unavailable a:active{transform:translateY(1px)}
.service-guide--unavailable a:focus-visible{outline:3px solid var(--accent-main);outline-offset:3px}
@media(max-width:560px){.service-guide--unavailable{padding:.9rem!important}.service-guide--unavailable a{width:100%;justify-content:center}}
@media(max-width:380px){.service-guide--unavailable h2{font-size:1rem}.service-guide--unavailable p{font-size:.88rem}}
@media(prefers-reduced-motion:reduce){.service-guide--unavailable *{transition:none!important;animation:none!important}}
@media(prefers-contrast:more){.service-guide--unavailable{border-width:2px}}
@media(forced-colors:active){.service-guide--unavailable{border:1px solid CanvasText;background:Canvas;color:CanvasText}.service-guide--unavailable a{border:1px solid LinkText}}

.service-guide--unavailable{margin-block:1rem}
.service-guide--unavailable h2{overflow-wrap:anywhere}
.service-guide--unavailable p{margin:0}
.service-guide--unavailable a{width:fit-content}
.service-guide--unavailable a svg{flex:0 0 auto}
@media(max-width:560px){.service-guide--unavailable a{width:100%}}
@media(prefers-reduced-motion:reduce){.service-guide--unavailable a{transform:none!important}}
@media(forced-colors:active){.service-guide--unavailable a{border:1px solid LinkText}}
`}</style>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <AlertCircle size={20} aria-hidden="true" color="var(--warning, #d97706)" />
          <p style={{margin:0,fontSize:'.82rem',color:'var(--text-secondary)',lineHeight:1.55}}>
            If you reached this page from a saved link, the service directory can help you locate
            the current guide. Do not rely on an incomplete or blank page to make an application decision.
          </p>
          <h2 id="service-guide-unavailable-title" style={{ margin: 0 }}>This service guide is temporarily unavailable</h2>
        </div>
        <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6 }}>The guide content could not be displayed. This does not mean the service has been withdrawn or that you are ineligible. Return to the directory to choose another guide or try this page again later.</p>
        <p style={{margin:0,fontSize:'.82rem',color:'var(--text-secondary)'}}>No application or eligibility decision can be made from this unavailable page.</p>
        <p style={{margin:0,fontSize:'.82rem',color:'var(--text-secondary)'}}>The directory link below is the safe next step when this content cannot be loaded.</p>
        <p style={{margin:0,fontSize:'.82rem',color:'var(--text-secondary)'}}>Please do not treat the absence of a guide as confirmation that an application route is closed.
          Check the responsible department's current official portal for updated instructions.
          The directory is the starting point for locating available service guidance.
          Try again later if the guide is temporarily unavailable.</p>
        <Link to="/services" className="btn btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', width: 'fit-content' }}><ArrowLeft size={15} aria-hidden="true" /> Back to services</Link>
      </section>
    );
  }
  const { eligibility, documents, steps, fees, processingTime, warnings, dateGuidance, validityNote } = service;
  const benefitItems = getBenefitItems(service.benefits);
  const requirements = getDocumentRequirements(service);

  return (
    <section
      className={`service-guide${focusMode ? ' service-guide--focus' : ''}`}
      aria-labelledby="service-guide-heading"
      aria-describedby="service-guide-introduction"
    >
      <div className="service-guide__header">
        <h2 id="service-guide-heading">How to apply</h2>
        <FocusModeToggle enabled={focusMode} onToggle={onToggleFocusMode} />
      </div>

      <CopyServiceInstructions service={service} />

      {hasItems(warnings) && (
        <div
          id="guide-warnings"
          className="service-guide__warnings"
          role="note"
          aria-label="Important notes"
          tabIndex="-1"
        >
          <h3>Before you apply</h3>
          <ContentTypeBadge type="official" />
          <ul>
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {hasItems(eligibility) ? (
        <div id="guide-eligibility" className="service-guide__block" tabIndex="-1">
          <SchemeEligibilityExplanationPanel service={service} />
        </div>
      ) : null}

      {benefitItems.length > 0 && (
        <div id="guide-benefits" className="service-guide__block service-guide__benefits" tabIndex="-1">
          <h3>Benefits</h3>
          <ContentTypeBadge type="official" />
          <ul>
            {benefitItems.map((benefit, index) => <li key={index}>{benefit}</li>)}
          </ul>
        </div>
      )}

      {hasItems(documents) && (
        <div id="guide-documents" className="service-guide__block" tabIndex="-1">
          <SessionDocumentReadinessChecklist service={service} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <h3 style={{ margin: 0 }}>Documents you need</h3>
            {onMakeChecklist && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onMakeChecklist(service)}
                style={{
                  fontSize: '0.82rem',
                  padding: '0.35rem 0.75rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <Sparkles size={14} color="var(--accent-main)" />
                Make checklist
              </button>
            )}
          </div>
          <ContentTypeBadge type="official" />
          <p className="req-intro service-guide__document-list-intro">
            Each item is labelled as an official requirement, a conditional
            requirement, an optional suggestion, or not verified.
          </p>
          <ul className="service-guide__documents">
            {documents.map((item, i) => {
              const terms = findJargonTerms(item);
              const topTerm = terms[0];
              return (
                <li key={i} className="service-guide__document-item">
                  <div className="service-guide__document-main">
                    <span className="service-guide__document-text">{item}</span>
                  </div>
                  <RequirementNote requirement={requirements[i]} />
                  {topTerm && (
                    <>
                      <FormFieldExplainer
                        term={topTerm.term}
                        label="What is this?"
                        variant="inline"
                      />
                      <TermExplainer
                        term={topTerm.term}
                        label="Explain this term"
                        variant="inline"
                        serviceContext={{
                          serviceName: service.name,
                          serviceDescription: service.description || service.shortDescription || '',
                          section: 'Documents you need',
                        }}
                      />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {hasItems(steps) && (
        <div id="guide-steps" className="service-guide__block" tabIndex="-1">
          <h3>Steps</h3>
          <ContentTypeBadge type="guidance" />
          <ol className="service-guide__steps">
            {steps.map((step, i) => (
              <li key={i}>
                <strong>{step.title}</strong>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {(fees || processingTime) && (
        <div id="guide-fees" className="service-guide__block" tabIndex="-1">
          <h3>Fees and time</h3>
          <ContentTypeBadge type="official" />
          <dl className="service-guide__facts">
            {fees && (
              <div>
                <dt>Official fees</dt>
                <dd>{fees}</dd>
              </div>
            )}
            {processingTime && (
              <div>
                <dt>Processing time</dt>
                <dd>{processingTime}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {hasItems(dateGuidance) && (
        <div id="guide-dates" className="service-guide__block" tabIndex="-1">
          <h3>Important dates to keep track of</h3>
          <ContentTypeBadge type="official" />
          <dl className="service-guide__facts">
            {dateGuidance.map((item, i) => (
              <div key={item.label || i}>
                <dt>{item.label}</dt>
                <dd>{item.description}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {validityNote && (
        <div id="guide-validity" className="service-guide__block" role="note" aria-label="Certificate validity" tabIndex="-1">
          <h3>Validity and use</h3>
          <ContentTypeBadge type="guidance" />
          <p>{validityNote}</p>
        </div>
      )}

      <div id="guide-sources" tabIndex="-1">
        <OfficialSourcesList service={service} />
      </div>

      <ContactDirectory service={service} />

      <NextStepGuide service={service} />

      <BottleneckFeedbackPrompt serviceId={service.id} serviceName={service.name} />
    </section>
  );
};

export default ServiceGuide;
