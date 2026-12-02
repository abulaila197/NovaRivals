import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** True while the app is open on screen (a ref, so clocks can read it every tick without re-rendering). */
export function useAppActive() {
  const active = useRef(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { active.current = s === 'active'; });
    return () => sub.remove();
  }, []);
  return active;
}
