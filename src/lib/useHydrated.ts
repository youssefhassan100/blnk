import { useEffect, useState } from 'react';

/** Persisted client state (the cart) must not render during SSR, or React reports a hydration mismatch. */
export function useHydrated() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}
