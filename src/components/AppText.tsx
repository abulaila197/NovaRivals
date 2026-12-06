import { forwardRef } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type StyleProp, type TextInputProps, type TextProps, type TextStyle } from 'react-native';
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
  return <RNText ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} style={roomy(style)} />;
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(props, ref) {
  return <RNTextInput ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />;
});
