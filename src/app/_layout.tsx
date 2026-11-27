import { Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import { BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { LilitaOne_400Regular } from '@expo-google-fonts/lilita-one';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BootSplash } from '@/features/start/BootSplash';
import { BootDone } from '@/features/start/boot';
import { PlayerProvider } from '@/features/characters/store';
import { I18nProvider } from '@/i18n';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ fade: false });
/** The NOVA splash stays up at least this long so it is seen even on a fast start. */
const SPLASH_MIN_MS = 1200;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    LilitaOne_400Regular,
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    BalooBhaijaan2_700Bold,
    BalooBhaijaan2_800ExtraBold,
  });
  // A font that fails falls back to the system font instead of holding the splash forever.
  const loaded = fontsLoaded || !!fontError;
  const [minDone, setMinDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setMinDone(true), SPLASH_MIN_MS);
    return () => clearTimeout(id);
  }, []);
  const go = loaded && minDone;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: go ? '#F3E5CC' : '#000000' }}>
      <SafeAreaProvider>
        <I18nProvider>
          <PlayerProvider>
          <StatusBar style="dark" />
          {loaded ? (
            <BootDone.Provider value={go}>
              <View style={{ flex: 1 }}>
                <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#F3E5CC' } }} />
              </View>
            </BootDone.Provider>
          ) : null}
          <BootSplash hide={go} />
          </PlayerProvider>
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
