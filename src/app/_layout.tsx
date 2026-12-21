import { Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import { BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BootSplash } from '@/features/start/BootSplash';
import { CrashCatch } from '@/features/start/CrashCatch';
import { setBootGo, useBootDone } from '@/features/start/boot';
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
import { NoticeBar } from '@/features/notice/NoticeBar';
import { LevelProvider } from '@/features/level/store';
import { I18nProvider, useI18n } from '@/i18n';
import { keepPhoneLtr, LTR, phoneWasRtl } from '@/features/start/ltr';

// crash reports first, so a crash while the app starts is caught too (lib/crash)
initCrash();
// the phone never flips the app right to left; the app mirrors Arabic itself (features/start/ltr.ts)
keepPhoneLtr();

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: false });
/** The NOVA splash stays up at least this long so it is seen even on a fast start. */
const SPLASH_MIN_MS = 2200; // +1 s (Yazan 2026-12-06)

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
  useEffect(() => { setBootGo(false); return () => setBootGo(false); }, []);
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
  // question show here). The splash waits for them, never more than 1 s past its usual time.
  const [work, setWork] = useState(false);
  useEffect(() => {
    let on = true;
    // a failed piece never holds the splash: it leaves when the rest is done or at the cap
    const all = Promise.all([bootTrack('menus built', menusReady), bootTrack('sounds decoded', loadSounds()), bootTrack('ads ready (started + first ad)', adsReady())]);
    bootTrack('all start work done', all);
    Promise.race([all.catch(() => {}), new Promise((r) => setTimeout(() => { bootMark('splash wait cap reached'); r(null); }, SPLASH_MIN_MS + 1000))]).then(() => { if (on) setWork(true); });
    return () => { on = false; };
  }, []);
  const go = loaded && minDone && startPics && work;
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
