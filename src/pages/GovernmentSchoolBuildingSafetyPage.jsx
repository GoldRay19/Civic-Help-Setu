import { useContext, useEffect, useMemo, useState } from 'react';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import { LanguageContext } from '../context/LanguageContext.jsx';
import { createSchoolBuildingSafetyApiClient } from '../services/governmentSchoolBuildingSafetyClient.js';
import GovernmentSchoolBuildingChecklist from '../features/government-school-building-safety/components/GovernmentSchoolBuildingChecklist.jsx';

export default function GovernmentSchoolBuildingSafetyPage({
  apiClient: injectedClient = null,
  initialViewState = 'ready',
  initialTab = 'directory',
  referenceDate,
}) {
  const auth = useOptionalAuth();
  const langCtx = useContext(LanguageContext);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const accountScope = auth?.user?.id ? `user_${auth.user.id}` : 'guest-device';
  const getToken = auth?.getSessionToken || null;
  const apiClient = useMemo(
    () => injectedClient || createSchoolBuildingSafetyApiClient({ getToken }),
    [injectedClient, getToken]
  );

  return (
    <GovernmentSchoolBuildingChecklist
      accountScope={accountScope}
      initialViewState={initialViewState}
      initialTab={initialTab}
      referenceDate={referenceDate}
      language={langCtx?.language || 'en'}
      isOnline={isOnline}
      t={langCtx?.t || ((_key, fallback) => fallback || _key)}
      apiClient={apiClient}
    />
  );
}
