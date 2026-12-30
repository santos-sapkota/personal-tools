import { useEffect, useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  addEventListener('hashchange', onChange);
  return () => removeEventListener('hashchange', onChange);
}

/** Where we are in the app: "#/money/people/Hari" gives ["money", "people", "Hari"]. */
export function usePlace(): string[] {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  useEffect(() => {
    scrollTo(0, 0);
  }, [hash]);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decode);
}

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}
