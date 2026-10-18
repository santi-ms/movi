import { Redirect } from 'expo-router';

import { usePrefs } from '@/store/prefs';
import { homeFor, useSession } from '@/store/session';

/** Decide la primera pantalla según el estado de la cuenta del conductor. */
export default function Gate() {
  const token = useSession((s) => s.token);
  const account = useSession((s) => s.account);
  const driver = useSession((s) => s.driver);
  const seenWelcome = usePrefs((s) => s.seenWelcome);

  if (!token && !seenWelcome) return <Redirect href="/welcome" />;
  return <Redirect href={homeFor({ token, account, driver })} />;
}
