import Disclosure from '../components/disclosure/Disclosure';
import { useContext, useEffect } from 'react';
import { FileSearch } from 'lucide-react';
import RecordsTracker from '../components/recordsTracker/RecordsTracker';
import StandardPageHeader from '../components/common/StandardPageHeader';
import RtiRequestDesignStudio from '../components/rtiStudio/RtiRequestDesignStudio';
import { RTI_STUDIO_SCENARIO_PACK } from '../data/rtiStudioScenarios';
import { LanguageContext } from '../context/LanguageContext';
import { useNetwork } from '../context/NetworkContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import './RtiRequestDesignStudioPage.css';

/**
 * RTI Request Design Studio Page (#3550)
 *
 * Routes:
 * - /rti-request-design-studio
 * - /rti-design-studio
 * - /rti-studio
 */
export default function RtiRequestDesignStudioPage({
  scenarioPack = RTI_STUDIO_SCENARIO_PACK,
  loading = false,
  error = null,
  onRetry = null,
  referenceDate = null,
}) {
  const languageCtx = useContext(LanguageContext);
  const t = languageCtx?.t || ((_key, fallback) => fallback);
  const isPlainLanguage = languageCtx?.isPlainLanguage ?? false;
  const { isOnline } = useNetwork();
  const [reducedMotion] = useReducedMotion();

  useEffect(() => {
    document.title = 'RTI Request Design Studio | Civic Help Setu';
  }, []);

  return (
    <div className="rti-page section">
      <div className="container">
        <Disclosure />
        <StandardPageHeader
          eyebrow={t('rtiStudio.eyebrow', 'Civic Record-Seeking Practice Lab')}
          eyebrowIcon={<FileSearch size={16} />}
          badgeText={t(
            'rtiStudio.badge',
            'Synthetic • Untimed • Record-Seeking Training'
          )}
          badgeType="accent"
          title={t('rtiStudio.pageTitle', 'RTI Request Design Studio')}
          subtitle={t(
            'rtiStudio.pageSubtitle',
            'Practise framing narrow, record-seeking RTI applications, routing to the likely custodian PIO, protecting personal privacy under Section 10, and avoiding requests that ask authorities to invent explanations.'
          )}
        />

        <RecordsTracker />

        <RtiRequestDesignStudio
          scenarioPack={scenarioPack}
          isPlainLanguage={isPlainLanguage}
          isOnline={isOnline}
          reducedMotion={reducedMotion}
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
