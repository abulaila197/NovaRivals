import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { track } from '@/features/quests/bus';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { appear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameHeader, HEARTS, useTopY } from '@/features/game/GameHeader';
import { useSparks } from '@/features/game/sparks';
import { AdBadge, AdBreak, BigButton, HeartIcon, Sheet, SheetTitle } from '@/features/game/ui';
import { BackToGames } from '@/features/game/ui';
import { PauseSheet, useAutoPause, useGameClock } from '@/features/games/pause';
import { GAMES } from '@/features/games/registry';
import type { BaseLevel } from '@/features/games/types';
import { play } from '@/features/sound';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { clockText, type Challenge } from './links';
import { ChallengePill, ShareRow, useShareKit } from './share';
import { GameGuard } from '@/features/game/GameGuard';

const BACKDROP = require('../../../assets/images/backdrop.webp');
type Over = null | { kind: 'hearts' } | { kind: 'ad' } | { kind: 'done'; secs: number };

/**
 * A friend's board challenge (Yazan 2026-12-03): the same board they cleared, beat their time. It is a side game: no
 * rank, score, level or rival changes, no rival cut-in, no power. Hearts and helpers work as in Free play.
 */
export function ChallengeGame({ ch }: { ch: Extract<Challenge, { l: number }> }) {
  const game = GAMES[ch.g];
  const PlayArea = game.PlayArea;
  const { k, W, H } = useFrame();
  const insets = useSafeAreaInsets();
  const { t, heavyFont, lang } = useI18n();
  const topY = useTopY(k);
  const lv: BaseLevel = useMemo(() => game.getLevel(ch.l), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [hearts, setHearts] = useState(HEARTS);
  const [attempt, setAttempt] = useState(0);
  const [over, setOver] = useState<Over>(null);
  const [paused, setPaused] = useState(false);
  const [askQuit, setAskQuit] = useState(false);
  const gc = useGameClock(paused || !!over);
  const start = useRef(0);
  const kit = useShareKit();
  useAutoPause(() => setPaused(true), !over);
  const areaTop = topY + 96 * k;
  const bottomPad = Math.max(24 * k, insets.bottom + 14 * k);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // a friend's challenge is free the first time; each try after that is a new game and costs Sparks (Yazan 2026-12-03)
  const { pay } = useSparks();
  const again = () => pay(() => { setHearts(HEARTS); setOver(null); setPaused(false); start.current = gc.now(); setAttempt((a) => a + 1); });
  const won = over?.kind === 'done' && over.secs < ch.t;
  // a friend's challenge beaten counts for the challenge missions (once per win)
  useEffect(() => { if (won) track({ t: 'chWin' }); }, [won]);

  return (
    <View style={s.root}>
      <Image source={BACKDROP} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top right" transition={0} />
      <GameHeader k={k} title={t('chTitle')} hearts={game.hearts ? hearts : undefined} onBack={() => { if (over) { if (over.kind !== 'ad') leave(); return; } setAskQuit(true); setPaused(true); }} onPause={() => { if (!over) setPaused(true); }} />
      <ChallengePill k={k} y={topY + 62 * k} text={t('chTarget').replace('{name}', ch.name).replace('{time}', clockText(ch.t))} />
      <GameGuard game={game.id}><PlayArea
        key={attempt}
        noPower
        k={k}
        W={W}
        top={areaTop}
        height={H - areaTop - bottomPad}
        level={lv}
        hearts={hearts}
        setHearts={setHearts}
        locked={paused || !!over}
        onSolved={() => { const secs = (gc.now() - start.current) / 1000; setTimeout(() => setOver({ kind: 'done', secs }), 650); }}
        onOutOfHearts={() => setOver({ kind: 'hearts' })}
      /></GameGuard>
      {over?.kind === 'hearts' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{t('outOfHearts')}</SheetTitle>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 * k }}>
            {Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={false} size={34} />)}
          </View>
          <BigButton k={k} tone="yellow" label={t('heartForAd')} icon={<AdBadge k={k} />} onPress={() => setOver({ kind: 'ad' })} />
          <BigButton k={k} tone="cream" label={t('chTryAgain')} onPress={again} />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {over?.kind === 'ad' ? <AdBreak k={k} onDone={(ok) => { if (!ok) { setOver({ kind: 'hearts' }); return; } play('heart'); setHearts(1); setOver(null); }} /> : null}
      {over?.kind === 'done' ? (
        <Sheet k={k}>
          <SheetTitle k={k}>{won ? t('chWin') : t('chLose').replace('{name}', ch.name)}</SheetTitle>
          <Animated.View entering={appear()} style={{ alignItems: 'center' }}>
            <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 54 * k, lineHeight: 62 * k, color: won ? '#E08A1E' : C.brownDark }}>{clockText(over.secs)}</Text>
            <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.brownSoft }}>{t('chTarget').replace('{name}', ch.name).replace('{time}', clockText(ch.t))}</Text>
          </Animated.View>
          {won ? null : <BigButton k={k} label={t('chTryAgain')} onPress={again} />}
          <ShareRow
            k={k}
            onShare={() => kit.shareCard({ game, line: t('shareLevel').replace('{n}', String(lv.number)), big: clockText(over.secs) })}
            onChallenge={() => kit.shareChallenge({ g: ch.g, name: kit.you.name[lang], l: ch.l, t: over.secs }, game)}
          />
          <BackToGames k={k} />
        </Sheet>
      ) : null}
      {paused ? <PauseSheet k={k} howTo={game.Tutorial} askQuit={askQuit} onContinue={() => { setPaused(false); setAskQuit(false); }} onRestart={again} onQuit={leave} /> : null}
      {kit.host}
    </View>
  );
}

const s = StyleSheet.create({ root: { flex: 1, backgroundColor: '#F3E5CC', overflow: 'hidden' } });
