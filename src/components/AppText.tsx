import { forwardRef, useRef, useState, type ReactNode } from 'react';
import { Dimensions, Platform, StyleSheet, Text as RNText, TextInput as RNTextInput, type NativeSyntheticEvent, type StyleProp, type TextInputProps, type TextLayoutEventData, type TextProps, type TextStyle } from 'react-native';
import { F } from '@/theme/fonts';

/**
 * Every text in the app comes from here (Yazan 2026-12-06, text was cut off):
 * - it ignores the phone's font size setting (as in MedNova): the art and boxes around it are sized to the screen, not
 *   to that setting, so a bigger setting cut titles off;
 * - Arabic letters are taller than Latin ones, so an Arabic line always gets at least 1.6x its font size (a line height
 *   written for English clipped the tops and bottoms of Arabic words).
 */
export const MAX_FONT_SCALE = 1;
const AR_FONTS = new Set<string>([F.arBody, F.arHeavy]);
const AR_LINE = 1.6;

function roomy(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const s = StyleSheet.flatten(style);
  if (!s?.fontFamily || !AR_FONTS.has(s.fontFamily) || !s.fontSize || !s.lineHeight) return style;
  return s.lineHeight >= s.fontSize * AR_LINE ? style : [style, { lineHeight: s.fontSize * AR_LINE }];
}

export const Text = forwardRef<RNText, TextProps>(function Text({ style, ...props }, ref) {
  if (Platform.OS === 'android' && props.adjustsFontSizeToFit) return <FitText ref={ref} {...props} style={style} />;
  return <RNText ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} style={roomy(style)} />;
});

/** the words of a Text's children, to notice when they change */
function wordsOf(c: ReactNode): string {
  if (c === null || c === undefined || typeof c === 'boolean') return '';
  if (typeof c === 'string' || typeof c === 'number') return String(c);
  if (Array.isArray(c)) return c.map(wordsOf).join('');
  return '?';
}

/**
 * Android's own adjustsFontSizeToFit ignores minimumFontScale and sizes against the line height, so with our roomy
 * Arabic line heights it shrank labels to a tiny size or drew nothing at all (Yazan 2026-12-13, Home mode buttons).
 * This one fits the words itself: it lays them out without a line limit and searches for the biggest size whose
 * words fit in the allowed lines, never under minimumFontScale. The first fit is hidden for the frames it takes;
 * later changes (a clock, a score) are measured again from full size.
 *
 * Dec 20 (names cut, e.g. "مخيم" for "مخيم القمر"): the old version took the widest wrapped line as the room. A
 * two-word name wraps into two one-word lines, so the room looked one word wide, the font dropped to the minimum and
 * the name was still cut. Android reports a wrapped text's width as its widest line, not the space it had, so the
 * space is not known from one layout. The search keeps two sizes instead: the biggest known to fit and the smallest
 * known to overflow. The first try is the safe guess (all the words in the widest line's room), then it halves the
 * gap, 3 or 4 tries at most.
 * iOS keeps its own fitting (it works there); web has none.
 */
const STEP_DONE = 0.025;
/**
 * Dec 20 (menus plan, step E): the size found for the same words in the same font, size and screen is kept, so the
 * next time (another visit to Characters, Albums, a result sheet) it takes ONE check instead of 3-4 layouts. The kept
 * size is still checked once; if the words don't fit there (a narrower box), the normal search runs.
 */
const fitCache = new Map<string, { fit: number; over: number }>();
const FitText = forwardRef<RNText, TextProps>(function FitText({ style, numberOfLines = 1, minimumFontScale = 0.5, adjustsFontSizeToFit: _a, onTextLayout, children, ...props }, ref) {
  const base = StyleSheet.flatten(roomy(style)) ?? {};
  const fs = base.fontSize ?? 14;
  const words = wordsOf(children);
  const key = `${words}|${base.fontFamily ?? ''}|${fs}|${numberOfLines}|${minimumFontScale}|${String(base.width ?? '')}|${String(base.maxWidth ?? '')}|${Math.round(Dimensions.get('window').width)}`;
  const kept = fitCache.get(key);
  const [scale, setScale] = useState(kept ? kept.fit : 1);
  const [fitted, setFitted] = useState(false);
  // hidden only until the very first fit
  const [shown, setShown] = useState(false);
  // the search: biggest scale seen to fit, smallest seen to overflow
  const range = useRef({ fit: 0, over: kept ? kept.over : Infinity });
  const seen = useRef(words);
  // new words: measure again from full size (without the line limit); words that fit show at once, so a clock or a
  // score never blinks
  if (seen.current !== words) {
    seen.current = words;
    const k2 = fitCache.get(key);
    range.current = { fit: 0, over: k2 ? k2.over : Infinity };
    if (fitted) setFitted(false);
    const start = k2 ? k2.fit : 1;
    if (scale !== start) setScale(start);
  }
  const done = (sc: number) => {
    if (sc !== scale) setScale(sc);
    setFitted(true); setShown(true);
    if (fitCache.size > 400) fitCache.clear();
    fitCache.set(key, { fit: sc, over: sc >= 1 ? Infinity : Math.min(range.current.over, sc + STEP_DONE * 0.9) });
  };
  const textLayout = (e: NativeSyntheticEvent<TextLayoutEventData>) => {
    onTextLayout?.(e);
    if (fitted) return;
    const lines = e.nativeEvent.lines;
    const r = range.current;
    const min = minimumFontScale;
    if (lines.length <= numberOfLines) {
      r.fit = scale;
      // fits at full size, or the gap above is small enough: this size it is
      if (scale >= 1 || r.over - scale < STEP_DONE) { done(scale); return; }
      setScale((scale + Math.min(1, r.over)) / 2);
      return;
    }
    r.over = Math.min(r.over, scale);
    if (scale <= min + 1e-3) { done(min); return; }
    if (r.fit > 0) {
      // a fitting size is known: settle on it once the gap is small, otherwise try halfway
      if (r.over - r.fit < STEP_DONE) { done(r.fit); return; }
      setScale((r.fit + r.over) / 2);
      return;
    }
    // first overflow: the safe guess. The space is at least the widest line, so all the words at need/room size fit.
    const room = Math.max(1, ...lines.map((l) => l.width)) * numberOfLines;
    const need = lines.reduce((a, l) => a + l.width, 0);
    setScale(Math.max(min, Math.min(scale * 0.95, scale * (room / need) * 0.97)));
  };
  const sized: TextStyle = { fontSize: fs * scale };
  if (base.lineHeight) sized.lineHeight = base.lineHeight * scale;
  return (
    <RNText
      ref={ref}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...props}
      numberOfLines={fitted ? numberOfLines : undefined}
      onTextLayout={textLayout}
      style={[base, sized, shown ? null : { opacity: 0 }]}
    >
      {children}
    </RNText>
  );
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(props, ref) {
  return <RNTextInput ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />;
});
