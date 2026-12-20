import { NativeModules, TurboModuleRegistry } from 'react-native';
import * as Updates from 'expo-updates';
import { SENTRY_DSN } from './keys';

/**
 * Crash reports (Sentry, Yazan 2026-12-13): native crashes (the app closing) and JS errors from testers' phones, with
 * the exact place in the code. Off until SENTRY_DSN is set. The native part only exists from build 1.0.2 on; on older
 * builds (and in updates sent to them) nothing is loaded, so this is safe to ship over the air.
 */
type S = typeof import('@sentry/react-native');
let sentry: S | null = null;

const hasNative = () => {
  try { return !!(TurboModuleRegistry.get('RNSentry') ?? NativeModules.RNSentry); } catch { return false; }
};

export function initCrash() {
  if (sentry || !SENTRY_DSN || !hasNative()) return;
  try {
    const s = require('@sentry/react-native') as S;
    s.init({
      dsn: SENTRY_DSN,
      enableNative: true,
      enableNativeCrashHandling: true,
      tracesSampleRate: 0,
      sendDefaultPii: false,
      environment: Updates.channel || (__DEV__ ? 'dev' : 'production'),
      dist: Updates.updateId ?? 'embedded',
    });
    sentry = s;
  } catch {
    sentry = null;
  }
}

/** an error we caught ourselves (a game's crash guard, the app's error page) */
export function reportError(e: unknown, where?: string) {
  if (!sentry) return;
  try { sentry.captureException(e, where ? { tags: { where } } : undefined); } catch { /* never let reporting break the app */ }
}
