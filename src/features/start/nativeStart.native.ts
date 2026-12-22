import * as Updates from 'expo-updates';
import { NativeModules, TurboModuleRegistry } from 'react-native';
import { BOOT_T0, nativeMarks } from './bootLog';

/**
 * What the phone did between the tap on the icon and our first line of code (Yazan 2026-12-22: ~4 s of black before
 * NOVA, most of it before the app's code runs, where our own start marks cannot see). For the START report only:
 * - Sentry's native start times: the process start and each native start piece (libraries that start themselves, ads...)
 * - expo-updates: how long it took to pick and prepare the app version to open
 * - React Native: how long it took to get ready before running the app's code
 * Read once, after NOVA is on screen; a time the phone does not give is left out.
 */
type Span = { description?: string; start_timestamp_ms?: number; end_timestamp_ms?: number };
type AppStart = { type?: string; app_start_timestamp_ms?: number; spans?: Span[] } | null;
type SentryNative = { fetchNativeAppStart?: () => Promise<AppStart> };
type StartupTiming = { startTime?: number | null; initializeRuntimeStart?: number | null; executeJavaScriptBundleEntryPointStart?: number | null };

let done = false;
export function readNativeStart(): void {
  if (done) return;
  done = true;
  const add = (ms: number, name: string) => nativeMarks.push({ ms, name });
  // expo-updates and React Native give lengths, not clock times: listed at 0
  if (Updates.launchDuration != null) add(0, `(length) updates library ready: ${Math.round(Updates.launchDuration)} ms`);
  add(0, `(info) running ${Updates.isEmbeddedLaunch ? 'the version inside the build' : 'a downloaded update'}`);
  try {
    const t = (globalThis.performance as unknown as { rnStartupTiming?: StartupTiming }).rnStartupTiming;
    const a = t?.initializeRuntimeStart;
    const b = t?.executeJavaScriptBundleEntryPointStart;
    if (a != null && b != null) add(0, `(length) React Native getting ready + reading the app's code: ${Math.round(b - a)} ms`);
  } catch { /* not given on this phone */ }
  try {
    const native = (TurboModuleRegistry.get('RNSentry') ?? NativeModules.RNSentry) as SentryNative | null;
    native?.fetchNativeAppStart?.().then((r) => {
      if (!r?.app_start_timestamp_ms) return;
      add(r.app_start_timestamp_ms - BOOT_T0, `phone starts the app (${r.type ?? '?'} start)`);
      for (const p of r.spans ?? []) {
        if (p.start_timestamp_ms == null || p.end_timestamp_ms == null) continue;
        add(p.start_timestamp_ms - BOOT_T0, `${p.description ?? '?'}: ${Math.round(p.end_timestamp_ms - p.start_timestamp_ms)} ms`);
      }
    }).catch(() => {});
  } catch { /* no crash reporter in this build */ }
}
