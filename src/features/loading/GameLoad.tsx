import { gameSoundsReady, loadGameSounds } from '@/features/sound';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Text } from '@/components/AppText';
import { gamePictures } from '@/features/engine/gamePictures';
import { hold, loadImage, readyNow } from '@/features/engine/images';
import { GAMES } from '@/features/games/registry';
import { isGameId } from '@/features/games/ids';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { tapLog } from '@/lib/tapLog';
import { CoverWarm } from './coverWarm';
import { disappear } from '@/theme/motion';
import { useFrame } from '@/theme/scale';

/**
 * The game loading page (Dec 20 plan, tier 3: "a real loading page"). A game opens straight away when its drawing
 * pictures are already in memory. Only when they are not does this page show: it reads them (the bar follows the
 * real count, not a timer), stays at least MIN_MS so it never flashes, and never more than MAX_MS. Then the game is
 * built UNDER the page and draws its first frames there (the warm-up: the graphics chip prepares everything it draws
 * before you see it), and the page fades away. Nothing of the game runs before it is built here.
 * Dec 20 (no-hitch plan): building a game screen and its first drawing take 100-250 ms in one go, so the page now
 * covers that EVERY time, also when the pictures are already in memory (then only for the build, no bar loading).
 * It leaves once the screen has drawn WARM_GOOD smooth frames in a row (the build and the first drawing are over),
 * never later than WARM_MAX_MS.
 */
const MIN_MS = 1000;
const MAX_MS = 4000;
const WARM_GOOD = 4;
const WARM_MAX_MS = 1500;
/** Dec 21 (Yazan: a drop at the start of the first game after the update, iPhone): the first game of each app start
 * prepares its graphics with nothing ready yet (after an install the phone has also thrown away its own ready copies),
 * so it may take longer to run smoothly. It gets up to this long; the page still leaves as soon as frames are smooth. */
const FIRST_WARM_MAX_MS = 3000;
let warmedOnce = false;
type Phase = 'loading' | 'warm' | 'off';


export function GameLoad({ game, children }: { game: string; children: ReactNode }) {
  const you = useYou();
  const srcs = useMemo(() => gamePictures(game, you.char), [game]); // eslint-disable-line react-hooks/exhaustive-deps
  // ready = the game's pictures AND its own sounds are in memory (sound/index.ts GAME_SOUNDS)
  const [phase, setPhase] = useState<Phase>(() => (readyNow(srcs) && gameSoundsReady(game) ? 'warm' : 'loading'));
  const shown = phase !== 'off' || undefined;
  const covered = useSharedValue(1);
  useEffect(() => { if (phase === 'off') covered.value = 0; }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const fill = useSharedValue(readyNow(srcs) ? 1 : 0);

  // the game's pictures stay held while the game is open (freed a little after you leave: engine/images)
  useEffect(() => hold(srcs), [srcs]);
  useEffect(() => {
    if (phase !== 'loading') return;
    const t0 = Date.now();
    tapLog(`game load ${game}: ${srcs.length} pictures to read`);
    let live = true;
    let n = 0;
    let warm = 0;
    const go = () => { if (!live || warm) return; warm = 1; tapLog(`game load ${game}: ready in ${Date.now() - t0} ms`); setPhase('warm'); };
    const max = setTimeout(go, MAX_MS);
    Promise.all([...srcs.map((s) => loadImage(s).then(() => { n++; if (live) fill.value = withTiming(n / srcs.length, { duration: 180, easing: Easing.out(Easing.quad) }); })), loadGameSounds(game)])
      .then(() => { const left = MIN_MS - (Date.now() - t0); if (left > 0) setTimeout(go, left); else go(); });
    return () => { live = false; clearTimeout(max); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // warm-up: the game is built and draws under the page; the page fades once the screen runs smoothly again
  const good = useSharedValue(0);
  // the phone's own frame time (smallest seen): 8 ms at 120 Hz, 16.7 at 60, 33 at 30 (battery saver), so "smooth" means
  // the same thing on every phone instead of a fixed 24 ms that a 30 Hz phone could never meet
  const base = useSharedValue(1000);
  // the samples stop the moment the page starts to leave (not a frame later, when React has caught up)
  const off = useMemo(() => () => { covered.value = 0; setPhase((p) => (p === 'warm' ? 'off' : p)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const watch = useFrameCallback((f) => {
    'worklet';
    const dt = f.timeSincePreviousFrame ?? 99;
    if (dt > 4 && dt < base.value) base.value = dt;
    good.value = dt < 50 && dt < base.value * 1.5 + 4 ? good.value + 1 : 0;
    if (good.value === WARM_GOOD) scheduleOnRN(off);
  }, false);
  useEffect(() => {
    if (phase !== 'warm') { watch.setActive(false); return; }
    good.value = 0;
    base.value = 1000;
    // the watch starts on the frame after the game was handed to React, so the build's long frame counts as bad
    const raf = requestAnimationFrame(() => watch.setActive(true));
    const id = setTimeout(off, warmedOnce ? WARM_MAX_MS : FIRST_WARM_MAX_MS);
    warmedOnce = true;
    return () => { cancelAnimationFrame(raf); clearTimeout(id); watch.setActive(false); };
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {phase !== 'loading' ? <CoverWarm.Provider value={covered}>{children}</CoverWarm.Provider> : null}
      {shown ? <LoadPage game={game} fill={fill} /> : null}
    </>
  );
}

function LoadPage({ game, fill }: { game: string; fill: { value: number } }) {
  const { k } = useFrame();
  const { t, titleFont, lang } = useI18n();
  const ar = lang === 'ar';
  const def = isGameId(game) ? GAMES[game] : null;
  const barW = 220 * k;
  const barSt = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <Animated.View exiting={disappear()} style={[StyleSheet.absoluteFill, { zIndex: 900, elevation: 900, backgroundColor: def?.cardTint ?? '#F3E5CC', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }]}>
      {def ? <Image source={def.cardBg} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" transition={0} /> : null}
      <View style={{ alignItems: 'center', gap: 18 * k }}>
        {def ? <Image source={def.cardArt} style={{ width: 250 * k, height: 250 * k }} contentFit="contain" transition={0} /> : null}
        {def ? (
          <View style={{ backgroundColor: 'rgba(255,248,236,0.92)', borderRadius: 18 * k, paddingHorizontal: 22 * k, paddingVertical: 4 * k }}>
            <Text numberOfLines={1} style={{ fontFamily: titleFont, fontSize: 28 * k, lineHeight: (ar ? 44 : 36) * k, color: '#5A3420', includeFontPadding: false }}>{t(def.label)}</Text>
          </View>
        ) : null}
        {/* the line loader (never a circle); in Arabic it fills from the right */}
        <View style={{ width: barW, height: 10 * k, borderRadius: 5 * k, backgroundColor: 'rgba(90,52,32,0.25)', borderWidth: 1.5 * k, borderColor: '#FFF8EC', overflow: 'hidden', alignItems: ar ? 'flex-end' : 'flex-start' }}>
          <Animated.View style={[{ height: '100%', borderRadius: 5 * k, backgroundColor: '#FFB15C' }, barSt]} />
        </View>
      </View>
    </Animated.View>
  );
}
