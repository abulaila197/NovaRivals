import { forwardRef, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, Text as RNText, TextInput as RNTextInput, type NativeSyntheticEvent, type StyleProp, type TextInputProps, type TextLayoutEventData, type TextProps, type TextStyle } from 'react-native';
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
 * This one fits the words itself: it lays them out without a line limit, and if they need more lines than allowed it
 * scales the font (and its line height) down by how much they overflow, never under minimumFontScale. The first fit
 * is hidden for the frame it takes; later changes (a clock, a score) are measured again from full size.
 * iOS keeps its own fitting (it works there); web has none.
 */
const FitText = forwardRef<RNText, TextProps>(function FitText({ style, numberOfLines = 1, minimumFontScale = 0.5, adjustsFontSizeToFit: _a, onTextLayout, children, ...props }, ref) {
  const base = StyleSheet.flatten(roomy(style)) ?? {};
  const fs = base.fontSize ?? 14;
  const [scale, setScale] = useState(1);
  const [fitted, setFitted] = useState(false);
  // hidden only until the very first fit
  const [shown, setShown] = useState(false);
  const words = wordsOf(children);
  const seen = useRef(words);
  // new words: measure again from full size (without the line limit); words that fit show at once, so a clock or a
  // score never blinks
  if (seen.current !== words) { seen.current = words; if (fitted) setFitted(false); if (scale !== 1) setScale(1); }
  const textLayout = (e: NativeSyntheticEvent<TextLayoutEventData>) => {
    onTextLayout?.(e);
    if (fitted) return;
    const lines = e.nativeEvent.lines;
    if (lines.length <= numberOfLines || scale <= minimumFontScale + 1e-3) { setFitted(true); setShown(true); return; }
    // how much too long: all the words' width over the room of the allowed lines (the widest wrapped line = the room)
    const room = Math.max(1, ...lines.map((l) => l.width)) * numberOfLines;
    const need = lines.reduce((a, l) => a + l.width, 0);
    setScale(Math.max(minimumFontScale, scale * Math.min(0.95, (room / need) * 0.97)));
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
