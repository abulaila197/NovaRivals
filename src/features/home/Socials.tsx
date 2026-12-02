import * as Linking from 'expo-linking';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type Id = 'youtube' | 'tiktok' | 'instagram' | 'facebook';
const LINKS: Record<Id, string> = {
  youtube: 'https://www.youtube.com/@nova_verse4',
  tiktok: 'https://www.tiktok.com/@nova_verse9',
  instagram: 'https://www.instagram.com/nova_verse4',
  facebook: 'https://www.facebook.com/share/19dfKYrn9e/',
};
const BRAND: Record<Id, string> = { youtube: '#E5362E', tiktok: '#1E1A1A', instagram: '#D6457A', facebook: '#3A68C9' };
const ORDER: Id[] = ['youtube', 'tiktok', 'instagram', 'facebook'];

function Glyph({ id, s, fg, bg }: { id: Id; s: number; fg: string; bg: string }) {
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      {id === 'youtube' ? (<><Rect x={2} y={5} width={20} height={14} rx={4.5} fill={fg} /><Path d="M10 8.8 L15.6 12 L10 15.2 Z" fill={bg} /></>) : null}
      {id === 'instagram' ? (<><Rect x={3.2} y={3.2} width={17.6} height={17.6} rx={5.2} stroke={fg} strokeWidth={2.2} fill="none" /><Circle cx={12} cy={12} r={4} stroke={fg} strokeWidth={2.2} fill="none" /><Circle cx={17.2} cy={6.8} r={1.3} fill={fg} /></>) : null}
      {id === 'facebook' ? <Path d="M13.6 21v-7.2h2.5l.4-3h-2.9V9c0-.9.3-1.5 1.5-1.5h1.6V4.8c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H8.1v3h2.5V21z" fill={fg} /> : null}
      {id === 'tiktok' ? <Path d="M13.4 3h3c.3 2.1 1.7 3.6 3.8 3.8v3c-1.4 0-2.7-.4-3.8-1.1v6.4a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.1a2.5 2.5 0 1 0 1.7 2.4z" fill={fg} /> : null}
    </Svg>
  );
}

/**
 * Nova Verse socials at the bottom of Home, kept above the phone's own buttons / gesture bar (bottom from insets).
 * Each icon in its own brand colour (Yazan 2026-12-02).
 */
export function Socials({ k, bottom }: { k: number; bottom: number }) {
  const d = 38 * k;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom, flexDirection: 'row', justifyContent: 'center', gap: 14 * k }}>
      {ORDER.map((id) => {
        const bg = BRAND[id];
        return (
          <Pressable key={id} accessibilityRole="link" accessibilityLabel={id} onPress={() => Linking.openURL(LINKS[id])}
            style={({ pressed }) => ({ width: d, height: d, borderRadius: d / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }],
              shadowColor: '#5A3418', shadowOpacity: 0.18, shadowRadius: 4 * k, shadowOffset: { width: 0, height: 2 * k }, elevation: 2 })}>
            <Glyph id={id} s={20 * k} fg="#FFFFFF" bg={bg} />
          </Pressable>
        );
      })}
    </View>
  );
}
