import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { LTR } from '@/features/start/ltr';
import { Text, TextInput } from '@/components/AppText';
import Svg, { Circle, Rect } from 'react-native-svg';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';
import { RANDOM_NAMES } from './data';

const MAX = 14;

/** Name sheet: type a name, or roll the dice for a random funny one. */
export function NameSheet({ k, open, initial, onSave, onClose }: { k: number; open: boolean; initial: string; onSave: (n: string) => void; onClose: () => void }) {
  const { t, lang, isRTL, titleFont, heavyFont } = useI18n();
  const [v, setV] = useState(initial);
  useEffect(() => { if (open) setV(initial); }, [open, initial]);
  const roll = () => {
    const list = RANDOM_NAMES[lang].filter((n) => n !== v);
    setV(list[Math.floor(Math.random() * list.length)]);
  };
  const name = v.trim();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(58,30,16,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 * k, ...LTR }}>
        <View style={{ width: '100%', maxWidth: 360 * k, backgroundColor: C.cream, borderRadius: 24 * k, padding: 20 * k, gap: 14 * k, boxShadow: `0px ${6 * k}px 0px #E2CDB0, 0px ${14 * k}px ${30 * k}px rgba(58,30,16,0.3)` }}>
          <Text style={{ fontFamily: titleFont, fontSize: 22 * k, lineHeight: 30 * k, color: C.brownDark, textAlign: 'center', includeFontPadding: false }}>{t('nameTitle')}</Text>
          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 * k, alignItems: 'center' }}>
            <TextInput
              value={v}
              onChangeText={(x) => setV(x.slice(0, MAX))}
              placeholder={t('namePlaceholder')}
              placeholderTextColor="#B79C82"
              maxLength={MAX}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => name && onSave(name)}
              style={{ flex: 1, minWidth: 0, height: 48 * k, borderRadius: 14 * k, backgroundColor: '#F3E5CC', paddingHorizontal: 14 * k, fontFamily: heavyFont, fontSize: 18 * k, color: C.brownDark, textAlign: isRTL ? 'right' : 'left' }}
            />
            <Pressable accessibilityRole="button" accessibilityLabel={t('randomName')} onPress={roll}
              style={({ pressed }) => ({ width: 48 * k, height: 48 * k, borderRadius: 14 * k, backgroundColor: '#F6D470', alignItems: 'center', justifyContent: 'center', boxShadow: `0px ${3 * k}px 0px #B88B26`, transform: [{ translateY: pressed ? 2 * k : 0 }] })}>
              <Svg width={26 * k} height={26 * k} viewBox="0 0 24 24">
                <Rect x={3} y={3} width={18} height={18} rx={4} fill="#FFF8EC" stroke={C.brownMid} strokeWidth={2} />
                <Circle cx={8} cy={8} r={1.6} fill={C.brownMid} /><Circle cx={16} cy={16} r={1.6} fill={C.brownMid} /><Circle cx={12} cy={12} r={1.6} fill={C.brownMid} />
                <Circle cx={16} cy={8} r={1.6} fill={C.brownMid} /><Circle cx={8} cy={16} r={1.6} fill={C.brownMid} />
              </Svg>
            </Pressable>
          </View>
          <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10 * k }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ flex: 1, height: 46 * k, borderRadius: 14 * k, backgroundColor: '#EAD6B8', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, color: C.brownMid }}>{t('cancel')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={!name} onPress={() => onSave(name)}
              style={{ flex: 1, height: 46 * k, borderRadius: 14 * k, backgroundColor: name ? '#76B761' : '#C9D9BF', alignItems: 'center', justifyContent: 'center', boxShadow: name ? `0px ${3 * k}px 0px #4F8A40` : undefined }}>
              <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, color: '#fff' }}>{t('save')}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
