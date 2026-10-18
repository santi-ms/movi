import { Redirect } from 'expo-router';

import { usePrefs } from '@/driver/store/prefs';
import { homeFor, useSession } from '@/driver/store/session';

/** Decide la primera pantalla según el estado de la cuenta del conductor. */
export default function Gate() {
  const token = useSession((s) => s.token);
  const account = useSession((s) => s.account);
  const driver = useSession((s) => s.driver);
  const seenWelcome = usePrefs((s) => s.seenWelcome);

  if (!token && !seenWelcome) return <Redirect href="/driver/welcome" />;
  return <Redirect href={homeFor({ token, account, driver })} />;
}
