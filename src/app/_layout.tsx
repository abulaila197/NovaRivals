import { Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import { BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BootSplash } from '@/features/start/BootSplash';
import { CrashCatch } from '@/features/start/CrashCatch';
import { novaShown, setBootGo, setBootPhase, useBootDone, useLoadPageMode, useLoadPhotoReady } from '@/features/start/boot';
import { preloadIdle, preloadPictures, preloadStart } from '@/features/start/preload';
import { Reload } from '@/features/start/reload';
import { AlbumsProvider } from '@/features/albums/store';
import { PlayerProvider } from '@/features/characters/store';
import { WalletProvider } from '@/features/game/wallet';
import { QuestsProvider } from '@/features/quests/store';
import { SparksProvider } from '@/features/game/sparks';
import { Reminders } from '@/features/game/Reminders';
import { FpsMeter } from '@/features/admin/FpsMeter';
import { RootCover } from '@/features/loading/ModeLoading';
import { SparkleLayer } from '@/features/engine/Sparkles';
import { ShopProvider } from '@/features/shop/store';
import { adsReady } from '@/lib/ads';
import { loadSounds } from '@/features/sound';
import { menusReady } from '@/features/menu/layers';
import { tapLog } from '@/lib/tapLog';
import { initCrash } from '@/lib/crash';
import { startQuietChecks } from '@/lib/updates';
import { BOOT_T0, bootMark, bootTrack } from '@/features/start/bootLog';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { NoticeBar } from '@/features/notice/NoticeBar';
import { LevelProvider } from '@/features/level/store';
import { I18nProvider, useI18n } from '@/i18n';
import { keepPhoneLtr, LTR, phoneWasRtl } from '@/features/start/ltr';

// crash reports first, so a crash while the app starts is caught too (lib/crash)
initCrash();
// the phone never flips the app right to left; the app mirrors Arabic itself (features/start/ltr.ts)
keepPhoneLtr();

SplashScreen.preventAutoHideAsync().catch(() => {});
// No fade when the phone's own splash leaves (Dec 22, Yazan's video: NOVA appeared dim, then bright ~0.6 s later).
// On Android expo-splash-screen ignores `fade` and always fades its black cover out over `duration` (default 400 ms)
// on top of our NOVA splash; with start-up work running that fade showed as 1-2 stepped frames. duration 0 = cut.
SplashScreen.setOptions({ fade: false, duration: 0 });
/** The NOVA splash stays up at least this long so it is seen even on a fast start. */
const SPLASH_MIN_MS = 2200; // +1 s (Yazan 2026-12-06)
/** the splash never stays longer than this from the app's start, even if the start-up work isn't done (Dec 22) */
const SPLASH_MAX_MS = 6000;
/** frames in a row at the phone's own speed before the splash leaves (as a game's loading page: GameLoad WARM_GOOD) */
const CALM_FRAMES = 6;
/** TEST loading page (start/boot): NOVA's part lasts at least this, the page itself at most LOAD_PAGE_MAX_MS */
const LOAD_SPLASH_MS = 2000;
const LOAD_PAGE_MAX_MS = 6000;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    LilitaOne_400Regular,
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    BalooBhaijaan2_700Bold,
    BalooBhaijaan2_800ExtraBold,
  });
  // A font that fails falls back to the system font instead of holding the splash forever.
  const loaded = fontsLoaded || !!fontError;
  // Bumping gen remounts the whole app under the providers: a full restart from the splash, in the new language.
  const [gen, setGen] = useState(0);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000', overflow: 'hidden', ...LTR }}>
      <SafeAreaProvider>
        <CrashCatch>
          <I18nProvider>
            <Reload.Provider value={() => setGen((g) => g + 1)}>
              <AppShell key={gen} loaded={loaded} />
            </Reload.Provider>
          </I18nProvider>
        </CrashCatch>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Start-up: decides when the NOVA splash leaves (go). Its own small component (renders nothing), so its waiting states
 * never re-render the app under it; go is handed out through a store (start/boot).
 */
function BootGate({ loaded }: { loaded: boolean }) {
  useEffect(() => { setBootGo(false); setBootPhase('splash'); return () => setBootGo(false); }, []);
  const [minDone, setMinDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMinDone(true), SPLASH_MIN_MS);
    return () => clearTimeout(id);
  }, []);
  // tier 1: the splash also waits for Home's and the intro's pictures (start/preload, capped)
  const [startPics, setStartPics] = useState(false);
  useEffect(() => { bootTrack('Home + intro pictures read', preloadStart()).then(() => setStartPics(true)); }, []);
  // Dec 20 (Yazan: Home's first seconds dropped frames; nobody waits on Home for the menus): the heavy start-up work
  // happens behind the still splash picture, like a game's loading screen: all sounds read into memory and the
  // Characters, Albums + Shop pages built (menu/layers, Home is mounted under the splash), and the ads started with
  // their first ad loaded (Yazan's pick; Google's consent form, where the law asks for it, and the iPhone tracking
  // question show here). Dec 22 (Yazan, from his start-up report: the splash gave up at 3.9 s while the work still ran
  // into the intro): the splash now waits for ALL of it, then for the phone to run smoothly for a few frames (the same
  // rule as a game's loading page), so the intro plays alone. Safety limit: SPLASH_MAX_MS after the app's code began.
  const [work, setWork] = useState(false);
  useEffect(() => {
    let on = true;
    // a failed piece never holds the splash (each one ends, failed or not)
    const all = Promise.all([bootTrack('menus built', menusReady), bootTrack('shared sounds decoded', loadSounds()), bootTrack('ads ready (started + first ad)', adsReady())]);
    bootTrack('all start work done', all);
    all.catch(() => {}).then(() => { if (on) setWork(true); });
    return () => { on = false; };
  }, []);
  // TEST loading page (start/boot, Admin switch): NOVA leaves for it once its own part is done (B: ~2 s, fonts and
  // pictures; A: also the menus), the page then holds the rest and has its own 6 s limit
  const mode = useLoadPageMode();
  const photo = useLoadPhotoReady();
  const [menusDone, setMenusDone] = useState(false);
  useEffect(() => { menusReady.then(() => setMenusDone(true)); }, []);
  const [b2, setB2] = useState(false);
  // NOVA stays a full LOAD_SPLASH_MS on screen, counted from when it is drawn (Yazan Dec 22: it left so fast it felt useless)
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    let on = true;
    novaShown.then(() => { if (on) id = setTimeout(() => setB2(true), LOAD_SPLASH_MS); });
    return () => { on = false; if (id) clearTimeout(id); };
  }, []);
  const [loadAt, setLoadAt] = useState(0);
  const splashPart = loaded && b2 && startPics && photo && (mode === 'B' || menusDone);
  useEffect(() => {
    if (mode === 'off' || loadAt || !splashPart) return;
    setBootPhase('loading'); bootMark(`loading page shown (split ${mode})`); setLoadAt(Date.now());
  }, [mode, splashPart, loadAt]);
  // NOVA never stays past the old safety limit waiting for its part (e.g. the photo could not be read)
  useEffect(() => {
    if (mode === 'off' || loadAt) return;
    const id = setTimeout(() => { if (!loadAt) { setBootPhase('loading'); bootMark(`loading page shown (split ${mode}, NOVA limit)`); setLoadAt(Date.now()); } }, Math.max(0, SPLASH_MAX_MS - (Date.now() - BOOT_T0)));
    return () => clearTimeout(id);
  }, [mode, loadAt]);
  const ready = loaded && (mode === 'off' ? minDone : loadAt > 0) && startPics && work;
  // calm: after everything is done, the splash leaves once CALM_FRAMES frames in a row ran at the phone's own speed
  const [calm, setCalm] = useState(false);
  const good = useSharedValue(0);
  const base = useSharedValue(1000);
  const calmDone = useMemo(() => () => { bootMark('phone calm'); setCalm(true); }, []);
  const watch = useFrameCallback((f) => {
    'worklet';
    const dt = f.timeSincePreviousFrame ?? 99;
    if (dt > 4 && dt < base.value) base.value = dt;
    good.value = dt < 50 && dt < base.value * 1.5 + 4 ? good.value + 1 : 0;
    if (good.value === CALM_FRAMES) scheduleOnRN(calmDone);
  }, false);
  useEffect(() => {
    if (!ready || calm) return;
    good.value = 0;
    const raf = requestAnimationFrame(() => watch.setActive(true));
    return () => { cancelAnimationFrame(raf); watch.setActive(false); };
  }, [ready, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  // the safety limit: never a splash longer than SPLASH_MAX_MS from the app's start (needs the fonts at least)
  const [late, setLate] = useState(false);
  const left = ready && calm;
  useEffect(() => {
    if (left) return; // already gone: no safety limit needed
    if (mode !== 'off' && !loadAt) return; // the loading page's limit counts from when it shows
    const end = mode === 'off' ? BOOT_T0 + SPLASH_MAX_MS : loadAt + LOAD_PAGE_MAX_MS;
    const id = setTimeout(() => { bootMark(mode === 'off' ? 'splash safety limit reached' : 'loading page limit reached'); setLate(true); }, Math.max(0, end - Date.now()));
    return () => clearTimeout(id);
  }, [left, mode, loadAt]);
  const go = loaded && (left || late);
  useEffect(() => { if (loaded) bootMark('fonts loaded'); }, [loaded]);
  useEffect(() => { if (minDone) bootMark('splash minimum time'); }, [minDone]);
  useEffect(() => { if (go) { bootMark('splash leaves (go)'); setBootGo(true); } }, [go]);
  const { lang } = useI18n();
  // the pictures of the first taps are read during the splash
  useEffect(() => { preloadPictures(lang); }, [lang]);
  // update checks happen quietly once Home is up, never before the splash (lib/updates)
  useEffect(() => { if (go) startQuietChecks(); }, [go]);
  // tier 2, idle: the album tiles, once the sounds are in (start/preload)
  useEffect(() => {
    if (!go) return;
    const id = setTimeout(() => { bootMark('album pictures read starts'); preloadIdle(); }, 6000);
    return () => clearTimeout(id);
  }, [go]);
  return null;
}

/** shows its children once the splash has left */
function AfterSplash({ children }: { children: ReactNode }) {
  return useBootDone() ? <>{children}</> : null;
}

function AppShell({ loaded }: { loaded: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#F3E5CC' }}>
      <BootGate loaded={loaded} />
      <PlayerProvider>
        <WalletProvider>
        <ShopProvider>
        <AlbumsProvider>
        <LevelProvider>
        <QuestsProvider>
        <SparksProvider>
          <StatusBar style="dark" />
          <Reminders />
          <PageLog />
          <FpsMeter />
          {loaded ? (
              <View style={{ flex: 1 }}>
                {/* freezeOnBlur (as in MedNova): pages under the open one stop redrawing, so Sparks ticks and game timers no
                    longer redraw home and the mode pages behind a game (2026-12-05: lag going back to home). */}
                <Stack screenOptions={{ headerShown: false, animation: 'fade', freezeOnBlur: true, contentStyle: { backgroundColor: '#F3E5CC' } }}>
                  {/* the mode pages open and close with no cross-fade (Yazan 2026-12-06: going back to Home showed the
                      mode page fading over Home like an in-between screen); their own loading page covers the way in */}
                  {['free', 'league/index', 'tournament/index', 'coop/index'].map((name) => <Stack.Screen key={name} name={name} options={{ animation: 'none' }} />)}
                  {/* game screens: no edge swipe-back (Yazan 2026-12-21: a board swipe near the edge closed the game). Back
                      goes through the game's own Back (pause + "Quit?"), Android back too (GameHeader) */}
                  {GAME_ROUTES.map((name) => <Stack.Screen key={name} name={name} options={{ gestureEnabled: false, fullScreenGestureEnabled: false }} />)}
                </Stack>
              </View>
          ) : null}
          {/* the app's one sparkle layer (stamps, celebrations): over every page, drawn on the UI thread */}
          {loaded ? <SparkleLayer /> : null}
          {/* the loading page on the way into a mode, laid over Home until complete, then the mode page opens under it */}
          {loaded ? <RootCover /> : null}
          <AfterSplash><NoticeBar /></AfterSplash>
        </SparksProvider>
        </QuestsProvider>
        </LevelProvider>
        </AlbumsProvider>
        </ShopProvider>
        </WalletProvider>
      </PlayerProvider>
      {/* outside the save data (as in MedNova): the NOVA splash draws even if loading a save goes wrong */}
      <BootSplash />
    </View>
  );
}

/** every route that is a game (a board, a run, a puzzle): see the Stack above */
const GAME_ROUTES = ['moon-camp', 'star-links', 'fuel-up', 'meteor-slash', 'crystal-rush', 'sky-tower', 'power-grid', 'crew-route', 'jet-hop', 'first', 'c', 'coop/[game]', 'albums/[photo]'];
// League and Tournament tier pages are a hub (swipe-back stays) with the match inside: Match turns the swipe off itself

/** writes each page change to the tap log (lib/tapLog.ts), so a game that took two taps to open shows where it waited */
function PageLog() {
  const path = usePathname();
  useEffect(() => { tapLog(`page ${path}`); }, [path]);
  useEffect(() => { if (phoneWasRtl) tapLog('phone started right to left (fixed from the next start)'); }, []);
  return null;
}
