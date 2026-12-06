import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { CHARACTERS } from '@/features/characters/data';
import { SPARKS_MAX, useWallet } from '@/features/game/wallet';
import { useQuests } from '@/features/quests/store';
import { useShop } from '@/features/shop/store';
import { getPrefs } from '@/features/sound';
import { useI18n } from '@/i18n';
import { askNotify, clearReminders, notifyAvailable, scheduleReminders } from '@/lib/notify';
import { planReminders } from './reminderPlan';

const ASKED = 'nr.notify.asked.v1';

/**
 * Phone reminders (no screen of its own). Opening the app clears the planned ones; going to the background plans them
 * again from the real Sparks, quests and rewards. The phone's permission is asked once, on Home, after the player's
 * first reward box (about 5 games in), never in the middle of a game.
 */
export function Reminders() {
  const { t, lang } = useI18n();
  const { wallet, refillMs } = useWallet();
  const { claimable } = useQuests();
  const { unlimited } = useShop();
  const path = usePathname();
  const live = useRef({ wallet, refillMs, claimable, unlimited, t, lang });
  live.current = { wallet, refillMs, claimable, unlimited, t, lang };

  useEffect(() => {
    if (!notifyAvailable()) return;
    clearReminders();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') { clearReminders(); return; }
      if (st !== 'background') return;
      const L = live.current;
      if (!getPrefs().notify) { clearReminders(); return; }
      const rival = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].name[L.lang];
      scheduleReminders(planReminders({
        now: Date.now(),
        sparks: L.wallet.sparks, max: SPARKS_MAX, refillAt: L.wallet.refillAt, refillMs: L.refillMs, unlimited: L.unlimited,
        claimable: L.claimable,
        text: {
          sparks: [L.t('nSparksTitle'), L.t('nSparksBody').replace('{n}', String(SPARKS_MAX))],
          daily: [L.t('nDailyTitle'), L.t('nDailyBody')],
          ready: [L.t('nReadyTitle'), L.t('nReadyBody')],
          back: [L.t('nBackTitle'), L.t('nBackBody').replace('{name}', rival)],
        },
      }));
    });
    return () => sub.remove();
  }, []);

  // the one-time ask: on Home, once the first reward box came
  useEffect(() => {
    if (!notifyAvailable() || path !== '/' || !wallet.firstBox || !getPrefs().notify) return;
    AsyncStorage.getItem(ASKED).then((v) => {
      if (v) return;
      AsyncStorage.setItem(ASKED, '1').catch(() => {});
      askNotify();
    }).catch(() => {});
  }, [path, wallet.firstBox]);
  return null;
}
