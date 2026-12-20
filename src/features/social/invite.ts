import { Platform, Share } from 'react-native';
import { track } from '@/features/quests/bus';
import { SITE } from './links';

/**
 * Invite a friend (Yazan 2026-12-06): the share menu with the Nova Rivals page (it opens the store). Counts for the
 * invite missions once the player picks where to send it (the phone can't see whether the friend installs).
 */
export async function shareInvite(t: (k: 'inviteMsg' | 'invite') => string) {
  const msg = t('inviteMsg').replace('{url}', SITE);
  try {
    const r = await Share.share(Platform.OS === 'ios' ? { message: msg } : { message: msg, title: t('invite') });
    if (r.action === Share.sharedAction) track({ t: 'invite' });
  } catch { /* closed */ }
}
