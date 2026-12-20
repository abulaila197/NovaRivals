import { Image } from 'expo-image';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/AppText';
import { gamePictures } from '@/features/engine/gamePictures';
import { hold, loadImage, readyNow } from '@/features/engine/images';
import { GAMES } from '@/features/games/registry';
import { isGameId } from '@/features/games/ids';
import { useYou } from '@/features/versus/you';
import { useI18n } from '@/i18n';
import { tapLog } from '@/lib/tapLog';
import { disappear } from '@/theme/motion';
import { useFrame } from '@/theme/scale';

/**
 * The game loading page (Dec 20 plan, tier 3: "a real loading page"). A game opens straight away when its drawing
 * pictures are already in memory. Only when they are not does this page show: it reads them (the bar follows the
 * real count, not a timer), stays at least MIN_MS so it never flashes, and never more than MAX_MS. Then the game is
 * built UNDER the page and draws its first frames there (the warm-up: the graphics chip prepares everything it draws
 * before you see it), and the page fades away. Nothing of the game runs before it is built here.
 */
const MIN_MS = 1000;
const MAX_MS = 4000;
const WARM_MS = 160;
type Phase = 'loading' | 'warm' | 'off';

export function GameLoad({ game, children }: { game: string; children: ReactNode }) {
  const you = useYou();
  const srcs = useMemo(() => gamePictures(game, you.char), [game]); // eslint-disable-line react-hooks/exhaustive-deps
  const [phase, setPhase] = useState<Phase>(() => (readyNow(srcs) ? 'off' : 'loading'));
  const shown = phase !== 'off' || undefined;
  const fill = useSharedValue(0);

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
    Promise.all(srcs.map((s) => loadImage(s).then(() => { n++; if (live) fill.value = withTiming(n / srcs.length, { duration: 180, easing: Easing.out(Easing.quad) }); })))
      .then(() => { const left = MIN_MS - (Date.now() - t0); if (left > 0) setTimeout(go, left); else go(); });
    return () => { live = false; clearTimeout(max); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // warm-up: the game is built and draws under the page for two frames and a moment, then the page fades
  useEffect(() => {
    if (phase !== 'warm') return;
    let id: ReturnType<typeof setTimeout> | undefined;
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { id = setTimeout(() => setPhase('off'), WARM_MS); }); });
    return () => { cancelAnimationFrame(raf); if (id) clearTimeout(id); };
  }, [phase]);

  return (
    <>
      {phase !== 'loading' ? children : null}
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
