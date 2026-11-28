import type { CharId } from '@/features/characters/data';
import type { Voice } from '../chats';
import argo from './argo';
import bibo from './bibo';
import bloop from './bloop';
import bulwark from './bulwark';
import cortex from './cortex';
import ember from './ember';
import halo from './halo';
import kit from './kit';
import linky from './linky';
import nimbus from './nimbus';
import pixel from './pixel';
import sovereign from './sovereign';
import sprocket from './sprocket';
import vex from './vex';
import zenith from './zenith';

/** Every character's voice: its English and its Arabic lines and chats, written separately (Yazan 2026-11-28). */
export const VOICES: Record<CharId, Voice> = { argo, bibo, bloop, bulwark, cortex, ember, halo, kit, linky, nimbus, pixel, sovereign, sprocket, vex, zenith };
