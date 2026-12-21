import { useEffect, useRef, useState, type ComponentType } from 'react';
import { AppState, BackHandler, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BigButton, Sheet, SheetTitle, SettingsSheet } from '@/features/game/ui';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

/**
 * Game time (Yazan 2026-12-02): a clock that stops while the game is paused or the app is in the background. Effects,
 * cut-ins and their timers run on it, so pausing (or a phone call) never skips or shortens a special effect, and that
 * time never counts as play.
 */
export function useGameClock(paused: boolean) {
  const st = useRef({ sum: 0, from: null as number | null, timers: [] as { due: number; fn: () => void }[] });
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const active = useRef(AppState.currentState === 'active' || AppState.currentState === 'unknown');
  const api = useRef({
    /** game milliseconds so far */
    now: () => { const s = st.current; return s.sum + (s.from === null ? 0 : Date.now() - s.from); },
    /** runs fn after ms of game time (stops while paused) */
    after: (ms: number, fn: () => void) => { st.current.timers.push({ due: api.current.now() + ms, fn }); },
    /** drops every waiting timer (a new board, a new round) */
    clear: () => { st.current.timers = []; },
  });
  useEffect(() => {
    const sync = () => {
      const s = st.current;
      const run = !pausedRef.current && active.current;
      if (run && s.from === null) s.from = Date.now();
      if (!run && s.from !== null) { s.sum += Date.now() - s.from; s.from = null; }
      if (!run) return;
      const now = api.current.now();
      const due = s.timers.filter((x) => x.due <= now);
      if (!due.length) return;
      s.timers = s.timers.filter((x) => x.due > now);
      due.forEach((x) => x.fn());
    };
    const sub = AppState.addEventListener('change', (a) => { active.current = a === 'active'; sync(); });
    sync();
    const id = setInterval(sync, 50);
    return () => { clearInterval(id); sub.remove(); };
  }, []);
  // a pause starts or ends: settle the clock at once
  useEffect(() => {
    const s = st.current;
    const run = !paused && active.current;
    if (run && s.from === null) s.from = Date.now();
    if (!run && s.from !== null) { s.sum += Date.now() - s.from; s.from = null; }
  }, [paused]);
  return api.current;
}

/** Leaving the app in the middle of a board (a call, another app) opens the pause sheet (Yazan 2026-12-02). */
export function useAutoPause(onLeave: () => void, enabled: boolean) {
  const on = useRef(enabled);
  on.current = enabled;
  const cb = useRef(onLeave);
  cb.current = onLeave;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (a) => { if (a !== 'active' && on.current) cb.current(); });
    return () => sub.remove();
  }, []);
}

/**
 * The pause sheet (Yazan 2026-12-02): one button in the game header opens it. The board is covered while paused so it
 * cannot be planned on. Quit (and the back arrow, `askQuit`) always asks first (Yazan 2026-12-02); outside free play
 * (`quitWarn`) a line says it counts as a loss.
 */
export function PauseSheet({ k, onContinue, onRestart, onQuit, quitWarn, askQuit, howTo: HowTo }: { k: number; onContinue: () => void; onRestart?: () => void; onQuit: () => void; quitWarn?: boolean; askQuit?: boolean; howTo?: ComponentType<{ onDone: () => void; onBack?: () => void }> }) {
  const { t, heavyFont, lang } = useI18n();
  // askQuit: opened by the back arrow, straight to the quit question (Yazan 2026-12-02: back asks like Quit)
  const [view, setView] = useState<'menu' | 'settings' | 'quit' | 'howTo'>(askQuit ? 'quit' : 'menu');
  // Android back on this sheet does what its own Back buttons do (Dec 21: back in a game now opens this sheet, so a
  // second back must close it, not open it again). Registered last, so it runs before the game header's.
  const back = useRef(() => {});
  back.current = () => {
    if (view === 'menu') onContinue();
    else if (view === 'quit') { if (askQuit) onContinue(); else setView('menu'); }
    else setView('menu');
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back.current(); return true; });
    return () => sub.remove();
  }, [view]);
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#F3E5CC', zIndex: 120 }}>
      {view === 'settings' ? <SettingsSheet k={k} onClose={() => setView('menu')} /> : null}
      {/* How to play (Yazan 2026-12-03): the game's tutorial on its own practice board; the game stays paused under it */}
      {view === 'howTo' && HowTo ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><HowTo onDone={() => setView('menu')} onBack={() => setView('menu')} /></View> : null}
      {view === 'menu' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('paused')}</SheetTitle>
          <BigButton k={k} tone="yellow" label={t('continue')} onPress={onContinue} />
          {onRestart ? <BigButton k={k} tone="cream" label={t('restart')} onPress={onRestart} /> : null}
          {HowTo ? <BigButton k={k} tone="cream" label={t('howToPlay')} onPress={() => setView('howTo')} /> : null}
          <BigButton k={k} tone="cream" label={t('settings')} onPress={() => setView('settings')} />
          <BigButton k={k} tone="cream" label={t('quit')} onPress={() => setView('quit')} />
        </Sheet>
      ) : null}
      {view === 'quit' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('quit')}</SheetTitle>
          {quitWarn ? (
            // Yazan 2026-12-02: the loss warning is red and clear
            <View style={{ backgroundColor: '#FCE3E1', borderRadius: 14 * k, paddingVertical: 8 * k, paddingHorizontal: 12 * k, borderWidth: 1.5 * k, borderColor: '#E8A39C' }}>
              <Text style={{ fontFamily: heavyFont, fontSize: 18 * k, lineHeight: (lang === 'ar' ? 30 : 24) * k, color: '#C62828', textAlign: 'center' }}>{t('quitLoss')}</Text>
            </View>
          ) : null}
          <BigButton k={k} tone="yellow" label={t('back')} onPress={() => (askQuit ? onContinue() : setView('menu'))} />
          <BigButton k={k} tone="cream" label={t('quit')} onPress={onQuit} />
        </Sheet>
      ) : null}
    </View>
  );
}
