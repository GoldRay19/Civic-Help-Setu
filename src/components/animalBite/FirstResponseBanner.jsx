import { Link } from 'react-router-dom';
import { FIRST_RESPONSE_STEPS } from '../../data/animalBiteReferralData.js';

export default function FirstResponseBanner({ copy, lang, onOpenSources }) {
  return (
    <section className="abr-panel abr-first-response" aria-labelledby="abr-first-response-heading">
      <div className="abr-section-head">
        <span className="abr-eyebrow">{lang === 'hi' ? 'प्राथमिक कदम' : 'First-response signposting'}</span>
        <h2 id="abr-first-response-heading">
          {lang === 'hi' ? 'पशु काटने या खरोंच के तुरंत बाद' : 'Immediate steps after an animal bite or scratch'}
        </h2>
        <p>
          {lang === 'hi'
            ? 'यह सामान्य मार्गदर्शन है, चिकित्सीय सलाह नहीं। किसी भी आपातकालीन लक्षण पर तुरंत स्थानीय आपातकालीन सेवा से संपर्क करें।'
            : 'This distinguishes general first-response guidance from official authority-specific references. It is not medical diagnosis or treatment advice.'}
        </p>
      </div>

      <div className="abr-emergency-strip" role="note">
        <strong>{lang === 'hi' ? 'आपात स्थिति:' : 'Emergency notice:'}</strong>{' '}
        <span>
          {lang === 'hi'
            ? 'भारी रक्तस्राव, चेहरे/गर्दन पर काटने या गंभीर लक्षण होने पर तुरंत स्थानीय आपातकालीन चिकित्सा सेवा (जहाँ सक्रिय हो, 112) से संपर्क करें।'
            : 'For severe bleeding, head/neck bites, or urgent symptoms, contact local emergency medical services (112 where active) immediately. Confirm local ambulance availability (e.g., 108/102) with your State health authority.'}
        </span>
      </div>

      <ol className="abr-step-list">
        {FIRST_RESPONSE_STEPS.map((step) => {
          const isOfficial = step.kind === 'official_referral';
          return (
            <li key={step.id} className="abr-step-card">
              <span className="abr-step-num" aria-hidden="true">{String(step.order).padStart(2, '0')}</span>
              <div>
                <div className="abr-badge-row">
                  <span className={isOfficial ? 'abr-badge is-official' : 'abr-badge is-guidance'}>
                    {isOfficial ? copy.officialSourceBadge : copy.generalGuidanceBadge}
                  </span>
                </div>
                <h3>{step.title[lang] || step.title.en}</h3>
                <p>{step.detail[lang] || step.detail.en}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="abr-companion-box">
        <h3>{copy.companionLinksTitle}</h3>
        <div className="abr-actions abr-no-print">
          <button type="button" className="abr-btn" onClick={onOpenSources}>
            {lang === 'hi' ? 'अधिकार क्षेत्र के अनुसार आधिकारिक स्रोत देखें' : 'Browse official sources by jurisdiction'}
          </button>
          <Link to="/stray-animal-workspace" className="abr-btn secondary">
            {copy.companionAbcLabel}
          </Link>
          <Link to="/learn/municipal-stray-animal-sterilization-vaccination-contacts" className="abr-btn secondary">
            {copy.companionContactsLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}
