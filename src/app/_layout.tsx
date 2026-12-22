import { Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import { BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BootSplash } from '@/features/start/BootSplash';
import { CrashCatch } from '@/features/start/CrashCatch';
import { setBootGo, setBootPhase, useBootDone, useLoadPhotoReady, useNovaShown } from '@/features/start/boot';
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
import { bootMark, bootTrack } from '@/features/start/bootLog';
import { readNativeStart } from '@/features/start/nativeStart';
import { warmGames } from '@/features/start/warmGames';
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
/** NOVA shows this long, counted from when its picture is visible, even when its part is done sooner (Yazan Dec 22) */
const NOVA_MS = 2000;
/** NOVA never waits longer than this for its part (the loading page then shows anyway) */
const NOVA_MAX_MS = 4000;
/** the loading page's own limit: the intro starts this long after the page showed, even if work is still running */
const LOAD_PAGE_MAX_MS = 6000;
/** frames in a row at the phone's own speed before the loading page leaves (as a game's loading page: GameLoad WARM_GOOD) */
const CALM_FRAMES = 6;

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
  // nothing else is built or started until NOVA's picture is visible (start/boot useNovaShown)
  const nova = useNovaShown();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000', overflow: 'hidden', ...LTR }}>
      <SafeAreaProvider>
        <CrashCatch>
          <I18nProvider>
            <Reload.Provider value={() => setGen((g) => g + 1)}>
              <AppShell key={gen} loaded={loaded} nova={nova} />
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
  useEffect(() => { readNativeStart(); }, []);
  useEffect(() => { setBootGo(false); setBootPhase('splash'); return () => setBootGo(false); }, []);
  // tier 1: the splash also waits for Home's and the intro's pictures (start/preload, capped)
  const [startPics, setStartPics] = useState(false);
  useEffect(() => { bootTrack('Home + intro pictures read', preloadStart()).then(() => setStartPics(true)); }, []);
  // Dec 20 (Yazan: Home's first seconds dropped frames; nobody waits on Home for the menus): the heavy start-up work
  // happens behind the still splash picture, like a game's loading screen: all sounds read into memory and the
  // Characters, Albums + Shop pages built (menu/layers, Home is mounted under the splash), and the ads started with
  // their first ad loaded (Yazan's pick; Google's consent form, where the law asks for it, and the iPhone tracking
  // question show here). Dec 22 (Yazan, from his start-up report: the splash gave up at 3.9 s while the work still ran
  // into the intro): the splash now waits for ALL of it, then for the phone to run smoothly for a few frames (the same
  // rule as a game's loading page), so the intro plays alone.
  const [work, setWork] = useState(false);
  useEffect(() => {
    let on = true;
    // a failed piece never holds the splash (each one ends, failed or not)
    const all = Promise.all([bootTrack('menus built', menusReady).then(warmGames), bootTrack('shared sounds decoded', loadSounds()), bootTrack('ads ready (started + first ad)', adsReady())]);
    bootTrack('all start work done', all);
    all.catch(() => {}).then(() => { if (on) setWork(true); });
    return () => { on = false; };
  }, []);
  // Dec 22 (Yazan picked "split B" after trying it): NOVA shows a fixed NOVA_MS, counted from when it is drawn, and
  // holds only the light part (fonts, Home's and the intro's pictures, the loading page's photo); then the Sovereign
  // loading page (start/BootSplash) holds the rest, its bar following the real work, with its own LOAD_PAGE_MAX_MS limit.
  const photo = useLoadPhotoReady();
  // this gate mounts when NOVA is visible (AppShell), so its own start is NOVA's start
  const [novaTime, setNovaTime] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setNovaTime(true), NOVA_MS);
    return () => clearTimeout(id);
  }, []);
  const [loadAt, setLoadAt] = useState(0);
  const showPage = useCallback((why: string) => { setBootPhase('loading'); bootMark(`loading page shown${why}`); setLoadAt(Date.now()); }, []);
  const novaPart = loaded && novaTime && startPics && !!photo;
  // the page only shows if there is still work to wait for (a restart in a new language has none: NOVA goes straight
  // to the intro instead of flashing the page for a moment)
  useEffect(() => {
    if (!loadAt && novaPart && !work) showPage('');
  }, [loadAt, novaPart, work, showPage]);
  // NOVA never waits past NOVA_MAX_MS for its part (e.g. the photo could not be read)
  // counted from when this gate started (a restart in a new language mounts it again, long after the app's code began)
  const [startAt] = useState(() => Date.now());
  useEffect(() => {
    if (loadAt || (novaPart && work)) return;
    const id = setTimeout(() => showPage(' (NOVA limit)'), Math.max(0, startAt + NOVA_MAX_MS - Date.now()));
    return () => clearTimeout(id);
  }, [loadAt, novaPart, work, showPage, startAt]);
  const ready = loaded && (loadAt > 0 || novaPart) && startPics && work;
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
  // the loading page's limit, counted from when it shows (it needs the fonts at least: go waits for them)
  const [late, setLate] = useState(false);
  const left = ready && calm;
  useEffect(() => {
    if (left || !loadAt) return;
    const id = setTimeout(() => { bootMark('loading page limit reached'); setLate(true); }, Math.max(0, loadAt + LOAD_PAGE_MAX_MS - Date.now()));
    return () => clearTimeout(id);
  }, [left, loadAt]);
  const go = loaded && (left || late);
  useEffect(() => { if (loaded) bootMark('fonts loaded'); }, [loaded]);
  useEffect(() => { if (go) { bootMark('splash leaves (go)'); setBootGo(true); } }, [go]);
  const { lang } = useI18n();
  // the pictures of the first taps are read during the loading page (their list runs every game's code: not under NOVA)
  const novaLeft = loadAt > 0 || go;
  useEffect(() => { if (novaLeft) preloadPictures(lang); }, [lang, novaLeft]);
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

/**
 * nova: NOVA's picture is visible. Until then only NOVA itself is drawn: the saves, the pages, the sounds, the ads and
 * the loading page's photo all wait for it, so nothing competes with the one picture the player is waiting for.
 */
function AppShell({ loaded, nova }: { loaded: boolean; nova: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#F3E5CC' }}>
      {nova ? <BootGate loaded={loaded} /> : null}
      {nova ? (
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
      ) : null}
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
