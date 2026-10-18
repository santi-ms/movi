import { Redirect } from 'expo-router';

import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';

/** Decide la primera pantalla según lo que ya hizo el usuario. */
export default function Gate() {
  const token = useSession((s) => s.token);
  const user = useSession((s) => s.user);
  const seenWelcome = usePrefs((s) => s.seenWelcome);
  const askedLocation = usePrefs((s) => s.askedLocation);
  const mode = usePrefs((s) => s.mode);

  // Quien eligió manejar vuelve directo al modo conductor.
  if (mode === 'driver') return <Redirect href="/driver" />;
  if (!token && !seenWelcome) return <Redirect href="/welcome" />;
  if (token && !user?.firstName) return <Redirect href="/auth/name" />;
  if (!askedLocation) return <Redirect href="/permissions" />;
  return <Redirect href="/home" />;
}
