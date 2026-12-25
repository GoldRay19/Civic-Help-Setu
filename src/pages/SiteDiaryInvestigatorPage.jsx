import ContractTrace from '../components/contractTrace/ContractTrace';
import { useContext, useEffect } from 'react';
import { ClipboardCheck } from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import SiteDiaryInvestigator from '../components/siteDiary/SiteDiaryInvestigator';
import { SITE_DIARY_SCENARIO_PACK } from '../data/siteDiaryScenarios';
import { LanguageContext } from '../context/LanguageContext';
import { useNetwork } from '../context/NetworkContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import './SiteDiaryInvestigatorPage.css';

/**
 * Public Works Site Diary Investigator Page (#3552)
 *
 * Routes:
 * - /site-diary-investigator
 * - /public-works-investigator
 * - /site-diary-game
 */
export default function SiteDiaryInvestigatorPage({
  scenarioPack = SITE_DIARY_SCENARIO_PACK,
  loading = false,
  error = null,
  onRetry = null,
  referenceDate = null,
  reducedMotion = null,
}) {
  const languageCtx = useContext(LanguageContext);
  const t = languageCtx?.t || ((_key, fallback) => fallback);
  const isPlainLanguage = languageCtx?.isPlainLanguage ?? false;
  const togglePlainLanguage = languageCtx?.togglePlainLanguage || null;
  const { isOnline } = useNetwork();
  const [systemReducedMotion] = useReducedMotion();
  const effectiveReducedMotion =
    reducedMotion !== null ? reducedMotion : systemReducedMotion;

  useEffect(() => {
    document.title = 'Public Works Site Diary Investigator | Civic Help Setu';
  }, []);

  return (
    <div className="sdi-page section">
      <div className="container">
        <ContractTrace />

        <StandardPageHeader
          eyebrow={t('siteDiary.eyebrow', 'Civic Audit & Evidence Literacy')}
          eyebrowIcon={<ClipboardCheck size={16} />}
          badgeText={t('siteDiary.badge', 'Synthetic • Untimed • Non-Competitive')}
          badgeType="accent"
          title={t(
            'siteDiary.pageTitle',
            'Public Works Site Diary Investigator'
          )}
          subtitle={t(
            'siteDiary.pageSubtitle',
            'Compare dated site photos, measurement sheets, contractor updates, and citizen observations to build an accurate chronology and flag gaps without making unsupported allegations.'
          )}
        />

        <SiteDiaryInvestigator
          scenarioPack={scenarioPack}
          isPlainLanguage={isPlainLanguage}
          onTogglePlainLanguage={togglePlainLanguage}
          isOnline={isOnline}
          reducedMotion={effectiveReducedMotion}
          loading={loading}
          error={error}
          onRetry={onRetry}
          t={t}
          referenceDate={referenceDate}
        />
      </div>
    </div>
  );
}
