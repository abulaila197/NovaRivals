import { LiveView, useLive, type Live } from '@/features/engine/live';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Path } from 'react-native-svg';
import { appear, disappear } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { HelperButton } from '@/features/game/helpers';
import { AdBadge, AdBreak, BigButton, HeartIcon, HELPER_ART, Sheet, SheetTitle } from '@/features/game/ui';
import { useWallet, type HelperId } from '@/features/game/wallet';
import type { GamePlayProps, MatchFeed } from '@/features/games/types';
import { useYou } from '@/features/versus/you';
import { buzz, play } from '@/features/sound';
import { NewThingBanner, useNewThings } from '@/features/games/NewThing';
import { useI18n } from '@/i18n';
import { HUD_GAP, HUD_HEARTS_W, HUD_PILL_W } from '@/features/game/GameHeader';
import { C } from '@/theme/colors';
import { useFrame } from '@/theme/scale';
import { bladeOf } from './blades';
import { type EngineEvent } from './engine';
import { SlashHost } from './host';
import { Field } from './Field';
import type { SlashLevel } from './levels';
import { HEARTS } from './tune';
import { SLASH_REGULAR, SLASH_TIPS } from './tips';

/** Meteor Slash's helpers (Yazan 2026-12-02): Slow-mo, Blast, Shield. */
export const SLASH_HELPERS: HelperId[] = ['slow', 'blast', 'shield'];

/** Sounds for a batch of engine events (shared by matches, Free play and How to play). */
export function soundOf(ev: EngineEvent[], last: { cut: number }) {
  const now = Date.now();
  for (const e of ev) {
    if (e.type === 'cut') {
      if (now - last.cut > 70) { last.cut = now; play('slice'); }
      // each special rock's own sound on top of the swish (Yazan 2026-12-14)
      const k = e.kind === 'ice' ? 'msIce' : e.kind === 'iron' ? 'msIron' : e.kind === 'gold' ? 'msGold' : e.kind === 'fire' ? 'msFire' : null;
      if (k) play(k);
    }
    else if (e.type === 'mine') { play('boom'); buzz('error'); }
    else if (e.type === 'rush') { play('go'); buzz('medium'); }
    else if (e.type === 'tick') play(e.n > 1 ? 'tick' : 'tickLast');
    else if (e.type === 'blocked' || e.type === 'power') play('helper');
    else if (e.type === 'heart') play('heart');
    else if (e.type === 'combo') { play('msCombo'); buzz('light'); }
  }
}

/**
 * The 3 helpers under the field and what they do: Slow-mo (everything at half speed for 6 s), Blast (cuts every meteor
 * on screen, never a mine), Shield (the next mine does nothing). Out of one: watch an ad for it.
 */
export function useSlashHelpers(engine: SlashHost, onUsed: (h: HelperId) => void) {
  const { t } = useI18n();
  const { wallet, spendHelper, addHelper } = useWallet();
  const [sheet, setSheet] = useState<null | { kind: 'helperAd'; h: HelperId } | { kind: 'ad'; h: HelperId }>(null);
  // new-thing tips: the first time each new thing shows up the game pauses on its card (Yazan 2026-12-06)
  const tips = useNewThings('slash', false, SLASH_REGULAR);
  const seen = (ev: EngineEvent[]) => { const w = ev.flatMap((e) => (e.type === 'seen' ? [e.what as string] : [])); if (w.length) tips.show(w); };
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [shield, setShield] = useState(false);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1700);
    return () => clearTimeout(id);
  }, [toast]);
  const say = (text: string) => setToast({ id: Date.now(), text });
  const run = (h: HelperId): boolean => {
    if (h === 'slow') { engine.slowMo(); play('helper'); return true; }
    if (h === 'blast') {
      if (!engine.blast()) { say(t('msNothing')); return false; }
      play('boom');
      buzz('medium');
      return true;
    }
    if (engine.shield) { say(t('msShieldHas')); return false; }
    engine.shieldOn();
    setShield(true);
    say(t('msShieldOn'));
    play('helper');
    return true;
  };
  const press = (h: HelperId, free = false) => {
    buzz('light');
    if (free) { if (run(h)) onUsed(h); return; }
    if (wallet.helpers[h] <= 0) { setSheet({ kind: 'helperAd', h }); return; }
    if (run(h)) { spendHelper(h); onUsed(h); }
  };
  const sheetEl = (k: number) => (
    <>
      <NewThingBanner k={k} tips={tips} things={SLASH_TIPS} />
      {    sheet?.kind === 'helperAd' ? (
      <Sheet k={k} onClose={() => setSheet(null)}>
        <SheetTitle k={k}>{t(sheet.h)}</SheetTitle>
        <Image source={HELPER_ART[sheet.h]} style={{ width: 96 * k, height: 96 * k, alignSelf: 'center' }} contentFit="contain" />
        <BigButton k={k} tone="yellow" label={t('helperForAd')} icon={<AdBadge k={k} />} onPress={() => setSheet({ kind: 'ad', h: sheet.h })} />
        <BigButton k={k} tone="cream" label={t('close')} onPress={() => setSheet(null)} />
      </Sheet>
    ) : sheet?.kind === 'ad' ? (
      <AdBreak k={k} onDone={(ok) => { const h = sheet.h; setSheet(null); if (!ok) return; if (run(h)) onUsed(h); else addHelper(h, 1); }} />
    ) : null}
    </>
  );
  return { wallet, press, sheet, busy: !!sheet, seen, sheetEl, toast, shield, setShield };
}

/** The hearts (top right, Yazan 2026-12-13), the shield chip under them and the helper toast, over the field. Hearts
 * redraw on their own (engine/live), never the field. */
export function SlashHud({ k, W, y, toast, shield, hearts }: { k: number; W: number; y: number; toast: { id: number; text: string } | null; shield: boolean; hearts?: Live<number> }) {
  const { heavyFont, lang, isRTL } = useI18n();
  // the score sits on the start side, so hearts and the shield chip take the other one
  const side = isRTL ? 'left' : 'right';
  return (
    <>
      {hearts ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: y + 4 * k, [side]: 14 * k, flexDirection: 'row', gap: 5 * k }}>
          <LiveView live={hearts}>{(n) => Array.from({ length: HEARTS }, (_, i) => <HeartIcon key={i} k={k} on={i < n} size={24} />)}</LiveView>
        </View>
      ) : null}
      {shield ? (
        <Animated.View entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: y + (hearts ? 32 : 0) * k, [side]: 14 * k, width: 40 * k, height: 40 * k, borderRadius: 20 * k, backgroundColor: 'rgba(191,230,255,0.9)', alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px ${12 * k}px #4FB3E8` }}>
          <Image source={HELPER_ART.shield} style={{ width: 32 * k, height: 32 * k }} contentFit="contain" transition={0} />
        </Animated.View>
      ) : null}
      {toast ? (
        <Animated.View key={toast.id} entering={appear()} exiting={disappear()} pointerEvents="none" style={{ position: 'absolute', top: y + 48 * k, alignSelf: 'center', left: 24 * k, right: 24 * k, alignItems: 'center' }}>
          <View style={{ maxWidth: W - 48 * k, backgroundColor: C.brownMid, borderRadius: 14 * k, paddingHorizontal: 14 * k, paddingVertical: 5 * k }}>
            <Text numberOfLines={2} style={{ fontFamily: heavyFont, fontSize: 15 * k, lineHeight: (lang === 'ar' ? 26 : 21) * k, color: C.cream, textAlign: 'center' }}>{toast.text}</Text>
          </View>
        </Animated.View>
      ) : null}
    </>
  );
}

/** The score pill on the header's hearts line (Meteor Slash has no hearts): a gold star and your points; in a timed
 * round also the rival's points (who leads shows all through), in Co-op "points / target" and a line that fills. */
/** the score pill of a timed match round: the rival's points come from the match's clock (only this pill redraws) */
function FeedScorePill({ feed, ...p }: { k: number; W: number; mid: number; score: number; feed: MatchFeed }) {
  const [rival, setRival] = useState(feed.rivalScore());
  useEffect(() => feed.subscribe(() => setRival(feed.rivalScore())), [feed]);
  return <ScorePill {...p} rival={rival} />;
}
export function ScorePill({ k, W, mid, score, target, rival }: { k: number; W: number; mid: number; score: number; target?: number; rival?: number }) {
  const { t, heavyFont, isRTL, lang } = useI18n();
  const w = (HUD_PILL_W + HUD_GAP + HUD_HEARTS_W) * k;
  const h = 30 * k;
  const ahead = rival === undefined || score >= rival;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: mid - h / 2, left: W / 2 - w / 2, width: w, height: h, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 6 * k }}>
      <Svg width={20 * k} height={20 * k} viewBox="0 0 24 24">
        <Path d="M12 2.2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="#F5B82E" stroke="#C9821A" strokeWidth={1.4} strokeLinejoin="round" />
      </Svg>
      <Text numberOfLines={1} style={{ fontFamily: heavyFont, fontSize: 11 * k, lineHeight: (lang === 'ar' ? 18 : 14) * k, color: C.brownSoft }}>{t('score')}</Text>
      {rival !== undefined ? (
        // separate pieces in a fixed row, so Arabic never swaps the numbers
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 * k }}>
          <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 19 * k, lineHeight: 23 * k, color: ahead ? '#2E9A4E' : C.brownDark }}>{`${score}`}</Text>
          <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 13 * k, lineHeight: 23 * k, color: C.brownSoft }}>{'vs'}</Text>
          <Text style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 19 * k, lineHeight: 23 * k, color: ahead ? C.brownDark : '#E5484D' }}>{`${rival}`}</Text>
        </View>
      ) : (
        <View style={{ width: 130 * k, gap: 2 * k }}>
          <View style={{ flexDirection: 'row' }}>
            {[`${Math.min(score, target ?? score)}`, target ? ' / ' : '', target ? `${target}` : ''].map((x, i) => <Text key={i} style={{ fontFamily: 'LilitaOne_400Regular', fontSize: 14 * k, lineHeight: 17 * k, color: C.brownDark }}>{x}</Text>)}
          </View>
          {target ? (
            <View style={{ height: 5 * k, borderRadius: 3 * k, backgroundColor: 'rgba(120,80,40,0.18)', overflow: 'hidden', flexDirection: isRTL ? 'row-reverse' : 'row' }}>
              <View style={{ width: `${Math.min(100, (100 * score) / target)}%`, height: '100%', borderRadius: 3 * k, backgroundColor: '#F0A030' }} />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

/**
 * One Meteor Slash round in a match or Co-op. A match round is timed (Yazan 2026-12-06: 45 s, most points wins, the
 * engine runs the clock and onTimeUp ends it); Co-op races to the board's target score. The whole screen is the
 * field; the mode's header and strip sit on top. In a timed round a mine takes one of 3 hearts and the last one ends
 * your round early with the points you have (Yazan 2026-12-13); in Co-op a mine costs 10 points. Rival effects
 * play over the field and you can keep cutting through them, except Argo's freeze.
 */
export function SlashPlayArea({ k, W, top, hudY, height, level, locked, paused, boardFx, onSolved, onAction, assistTick, feed, onTimeUp, onBusy }: GamePlayProps<SlashLevel>) {
  const { H } = useFrame();
  const { t, isRTL } = useI18n();
  const you = useYou();
  const blade = useMemo(() => bladeOf(you.char), [you.char]);
  const timed = !!onTimeUp;
  const engine = useMemo(() => new SlashHost({
    seed: level.seed, mode: { kind: 'match', n: level.n, secs: timed ? level.secs : undefined },
    ...(timed && level.secs ? { secs: level.secs, hearts: true } : {}),
  }), [level]); // eslint-disable-line react-hooks/exhaustive-deps
  // points change on every cut: only the score pill redraws (engine/live)
  const score = useLive(0);
  const hearts = useLive(HEARTS);
  const scoreRef = useRef(0);
  const solved = useRef(false);
  const mistakes = useRef(0);
  const snd = useRef({ cut: 0 });
  const helpers = useSlashHelpers(engine, (h) => onAction?.({ kind: 'helper', helper: h }));
  useEffect(() => { onBusy?.(helpers.busy); }, [helpers.busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const onEvents = (ev: EngineEvent[]) => {
    helpers.seen(ev);
    soundOf(ev, snd.current);
    for (const e of ev) {
      if (e.type === 'score' && !solved.current) {
        // each point is a piece in the chase (a mine takes 10 back)
        const before = scoreRef.current;
        scoreRef.current = e.total;
        const n = timed ? e.total - before : Math.min(e.total, level.target) - Math.min(before, level.target);
        for (let i = 0; i < Math.abs(n); i++) onAction?.({ kind: n > 0 ? 'place' : 'unplace' });
        score.set(scoreRef.current);
        if (!timed && scoreRef.current >= level.target) {
          solved.current = true;
          play('levelDone');
          onSolved({ mistakes: mistakes.current });
        }
      } else if (e.type === 'mine' && !solved.current) {
        mistakes.current += 1;
        onAction?.({ kind: 'wrong' });
      } else if (e.type === 'hearts') hearts.set(e.n);
      else if (e.type === 'out' && !solved.current) {
        // no hearts left: your round ends now with the points you have; the rival plays on to the end of its clock
        solved.current = true;
        timeUp.current?.(scoreRef.current, true);
      } else if (e.type === 'blocked') helpers.setShield(false);
    }
  };

  // Co-op: the teammate's laser cuts one meteor, from alternate sides
  const side = useRef(false);
  useEffect(() => {
    if (!assistTick || solved.current) return;
    side.current = !side.current;
    engine.mateShot(side.current);
  }, [assistTick]); // eslint-disable-line react-hooks/exhaustive-deps

  const running = !paused && !helpers.busy && !(locked && !boardFx);
  const canCut = running && !solved.current && boardFx?.id !== 'freeze';
  const helpH = 66 * k;
  const helpY = top + height - helpH;
  // the match runs the round's clock; the engine follows it (for the final rush and the last-second ticks)
  // (read on each tick of the match, without re-drawing this screen)
  const timeUp = useRef(onTimeUp);
  timeUp.current = onTimeUp;
  useEffect(() => {
    if (!timed || !feed) return;
    return feed.subscribe(() => {
      const left = feed.timeLeft();
      if (left === null || solved.current) return;
      if (left <= 0) { solved.current = true; timeUp.current?.(scoreRef.current); return; }
      engine.setClock(left);
    });
  }, [feed, engine]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Field host={engine} W={W} H={H} oy={top} k={k} blade={blade} running={running} canCut={canCut} fx={boardFx} onEvents={onEvents}>
      <LiveView live={score}>{(sc) => (timed && feed ? <FeedScorePill k={k} W={W} mid={hudY ?? top + 20 * k} score={sc} feed={feed} /> : <ScorePill k={k} W={W} mid={hudY ?? top + 20 * k} score={sc} target={level.target} />)}</LiveView>
      <SlashHud k={k} W={W} y={top + 2 * k} toast={helpers.toast} shield={helpers.shield} hearts={timed ? hearts : undefined} />
      <HelperRow k={k} y={helpY} h={helpH} isRTL={isRTL} counts={helpers.wallet.helpers} label={(h) => t(h)} onPress={(h) => { if (canCut) helpers.press(h); }} />
      {helpers.sheetEl(k)}
    </Field>
  );
}

/** Slow-mo, Blast, Shield in a row at the bottom of the screen. */
export function HelperRow({ k, y, h, isRTL, counts, label, onPress, pulse, dim }: { k: number; y: number; h: number; isRTL: boolean; counts: Record<HelperId, number>; label: (h: HelperId) => string; onPress: (h: HelperId) => void; pulse?: HelperId; dim?: boolean }) {
  return (
    <View style={{ position: 'absolute', top: y, left: 0, right: 0, height: h, flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'center', alignItems: 'center', gap: 24 * k }}>
      {SLASH_HELPERS.map((x) => <HelperButton key={x} k={k} h={x} count={counts[x]} label={label(x)} isRTL={isRTL} onPress={() => onPress(x)} pulse={pulse === x} dim={dim && pulse !== x} />)}
    </View>
  );
}
