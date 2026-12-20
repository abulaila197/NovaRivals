import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { LTR } from '@/features/start/ltr';
import { Text } from '@/components/AppText';
import { BigButton, Sheet, SheetTitle } from '@/features/game/ui';
import { useReload } from '@/features/start/reload';
import { useI18n } from '@/i18n';
import { C } from '@/theme/colors';

/**
 * Shows the current language (EN / AR). Tapping asks first (Yazan 2026-12-05), then switches to the other one and
 * restarts the app in it (Yazan 2026-11-27).
 */
export function LangButton({ k }: { k: number }) {
  const { lang, setLang, heavyFont, t } = useI18n();
  const [ask, setAsk] = useState(false);
  const reload = useReload();
  const next = lang === 'ar' ? 'en' : 'ar';
  return (
    <>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={next === 'ar' ? 'العربية' : 'English'}
      onPress={() => setAsk(true)}
      style={({ pressed }) => ({
        width: 44 * k,
        height: 44 * k,
        borderRadius: 14 * k,
        backgroundColor: C.cream,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0px ${2 * k}px ${8 * k}px ${C.shadow}`,
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Text style={{ fontFamily: heavyFont, fontSize: 16 * k, lineHeight: 22 * k, color: C.brownMid, includeFontPadding: false }}>{lang === 'ar' ? 'AR' : 'EN'}</Text>
    </Pressable>
      {ask ? (
        <Modal transparent statusBarTranslucent animationType="none" onRequestClose={() => setAsk(false)}>
          <View style={{ flex: 1, ...LTR }}>
          <Sheet k={k} onClose={() => setAsk(false)}>
            <SheetTitle k={k}>{t('langAsk')}</SheetTitle>
            <BigButton k={k} tone="yellow" label={t('langYes')} onPress={() => { setAsk(false); setLang(next); reload(); }} />
            <BigButton k={k} tone="cream" label={t('cancel')} onPress={() => setAsk(false)} />
          </Sheet>
          </View>
        </Modal>
      ) : null}
    </>
  );
}
