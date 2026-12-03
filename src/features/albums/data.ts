import { CHAR_BY_ID, type CharId } from '@/features/characters/data';
import { STRINGS } from '@/i18n/strings';

/**
 * Puzzle photo albums (Yazan 2026-12-03, replacing Signatures). Yazan makes each photo in Flow (9:16, 768 x 1376);
 * the app cuts it into jigsaw pieces. Pieces are won in games and placed by hand; a finished photo pays Sparks and
 * moves into the card holder.
 */
type Name = { en: string; ar: string };
export type PhotoDef = {
  id: string;
  /** the photo's title: a character, a game, or the rivals it shows */
  name: Name;
  src: number;
  /** jigsaw grid: columns x rows */
  cols: number;
  rows: number;
};
export type AlbumDef = { id: string; name: Name; photos: PhotoDef[] };

/** photo picture ratio (width / height) */
export const PHOTO_AR = 768 / 1376;

const charName = (c: CharId): Name => CHAR_BY_ID[c].name;
const game = (key: 'moonCamp' | 'meteorSlash' | 'powerGrid' | 'skyTower' | 'starLinks' | 'crystalRush' | 'fuelUp' | 'crewRoute'): Name => ({ en: STRINGS.en[key], ar: STRINGS.ar[key] });

/** [id, title, picture]; grids are handed out in order from the album's size list */
type Entry = [string, Name, number];
const album = (id: string, name: Name, grids: [number, number][], entries: Entry[]): AlbumDef => {
  if (grids.length !== entries.length) throw new Error(`album ${id}: ${entries.length} photos but ${grids.length} sizes`);
  return { id, name, photos: entries.map(([pid, title, src], i) => ({ id: `${id}-${pid}`, name: title, src, cols: grids[i][0], rows: grids[i][1] })) };
};

/**
 * Albums in the order they are played (Yazan 2026-12-03): The Crew, Game worlds, Rival clashes last. Each album grows
 * in size photo by photo, 64 pieces at most.
 */
export const ALBUMS: AlbumDef[] = [
  // Characters screen order; all 15 calm photos first, then all 15 action photos (Yazan 2026-12-03). 9 -> 64 pieces.
  album(
    'crew',
    { en: 'The Crew', ar: 'الطاقم' },
    [[3, 3], [3, 4], [3, 5], [3, 6], [4, 5], [4, 6], [4, 7], [5, 6], [4, 8], [5, 7], [5, 7], [5, 8], [5, 8], [6, 7], [5, 9],
      [5, 9], [6, 8], [6, 8], [5, 10], [6, 9], [6, 9], [7, 8], [6, 10], [6, 10], [7, 9], [7, 9], [8, 8], [8, 8], [8, 8], [8, 8]],
    [
      ['bibo', charName('bibo'), require('../../../assets/albums/crew/bibo.webp')],
      ['linky', charName('linky'), require('../../../assets/albums/crew/linky.webp')],
      ['bloop', charName('bloop'), require('../../../assets/albums/crew/bloop.webp')],
      ['pixel', charName('pixel'), require('../../../assets/albums/crew/pixel.webp')],
      ['sprocket', charName('sprocket'), require('../../../assets/albums/crew/sprocket.webp')],
      ['kit', charName('kit'), require('../../../assets/albums/crew/kit.webp')],
      ['bulwark', charName('bulwark'), require('../../../assets/albums/crew/bulwark.webp')],
      ['vex', charName('vex'), require('../../../assets/albums/crew/vex.webp')],
      ['nimbus', charName('nimbus'), require('../../../assets/albums/crew/nimbus.webp')],
      ['ember', charName('ember'), require('../../../assets/albums/crew/ember.webp')],
      ['cortex', charName('cortex'), require('../../../assets/albums/crew/cortex.webp')],
      ['zenith', charName('zenith'), require('../../../assets/albums/crew/zenith.webp')],
      ['argo', charName('argo'), require('../../../assets/albums/crew/argo.webp')],
      ['sovereign', charName('sovereign'), require('../../../assets/albums/crew/sovereign.webp')],
      ['halo', charName('halo'), require('../../../assets/albums/crew/halo.webp')],
      ['bibo-action', charName('bibo'), require('../../../assets/albums/crew/bibo-action.webp')],
      ['linky-action', charName('linky'), require('../../../assets/albums/crew/linky-action.webp')],
      ['bloop-action', charName('bloop'), require('../../../assets/albums/crew/bloop-action.webp')],
      ['pixel-action', charName('pixel'), require('../../../assets/albums/crew/pixel-action.webp')],
      ['sprocket-action', charName('sprocket'), require('../../../assets/albums/crew/sprocket-action.webp')],
      ['kit-action', charName('kit'), require('../../../assets/albums/crew/kit-action.webp')],
      ['bulwark-action', charName('bulwark'), require('../../../assets/albums/crew/bulwark-action.webp')],
      ['vex-action', charName('vex'), require('../../../assets/albums/crew/vex-action.webp')],
      ['nimbus-action', charName('nimbus'), require('../../../assets/albums/crew/nimbus-action.webp')],
      ['ember-action', charName('ember'), require('../../../assets/albums/crew/ember-action.webp')],
      ['cortex-action', charName('cortex'), require('../../../assets/albums/crew/cortex-action.webp')],
      ['zenith-action', charName('zenith'), require('../../../assets/albums/crew/zenith-action.webp')],
      ['argo-action', charName('argo'), require('../../../assets/albums/crew/argo-action.webp')],
      ['sovereign-action', charName('sovereign'), require('../../../assets/albums/crew/sovereign-action.webp')],
      ['halo-action', charName('halo'), require('../../../assets/albums/crew/halo-action.webp')],
    ],
  ),
  // Games page order. 24 -> 64 pieces.
  album(
    'worlds',
    { en: 'Game worlds', ar: 'عوالم الألعاب' },
    [[4, 6], [5, 6], [5, 7], [5, 8], [6, 8], [6, 9], [7, 9], [8, 8]],
    [
      ['moon-camp', game('moonCamp'), require('../../../assets/albums/worlds/moon-camp.webp')],
      ['meteor-slash', game('meteorSlash'), require('../../../assets/albums/worlds/meteor-slash.webp')],
      ['power-grid', game('powerGrid'), require('../../../assets/albums/worlds/power-grid.webp')],
      ['sky-tower', game('skyTower'), require('../../../assets/albums/worlds/sky-tower.webp')],
      ['star-links', game('starLinks'), require('../../../assets/albums/worlds/star-links.webp')],
      ['crystal-rush', game('crystalRush'), require('../../../assets/albums/worlds/crystal-rush.webp')],
      ['fuel-up', game('fuelUp'), require('../../../assets/albums/worlds/fuel-up.webp')],
      ['crew-route', game('crewRoute'), require('../../../assets/albums/worlds/crew-route.webp')],
    ],
  ),
  // Photos with close colours kept apart, the whole crew last; short scene titles, not character names (Yazan 2026-12-03). 35 -> 64 pieces.
  album(
    'rivals',
    { en: 'Rival clashes', ar: 'مواجهات المنافسين' },
    [[5, 7], [5, 8], [6, 7], [5, 9], [6, 8], [6, 8], [6, 9], [6, 9], [6, 10], [7, 9], [7, 9], [8, 8], [8, 8]],
    [
      ['bibo-linky', { en: 'Heart Shield', ar: 'درع القلب' }, require('../../../assets/albums/rivals/bibo-linky.webp')],
      ['bloop-pixel', { en: 'Beach Splash', ar: 'معركة الشط' }, require('../../../assets/albums/rivals/bloop-pixel.webp')],
      ['bulwark-vex', { en: 'Thunder Strike', ar: 'ضربة الرعد' }, require('../../../assets/albums/rivals/bulwark-vex.webp')],
      ['ember-cortex', { en: 'Fire Cut', ar: 'قطع اللهب' }, require('../../../assets/albums/rivals/ember-cortex.webp')],
      ['cortex-zenith', { en: 'Moonlit Duel', ar: 'مبارزة القمر' }, require('../../../assets/albums/rivals/cortex-zenith.webp')],
      ['halo-sovereign', { en: 'Golden Dome', ar: 'القبة الذهبية' }, require('../../../assets/albums/rivals/halo-sovereign.webp')],
      ['nimbus-ember', { en: 'Storm Fire', ar: 'نار وعاصفة' }, require('../../../assets/albums/rivals/nimbus-ember.webp')],
      ['argo-sovereign', { en: 'Coin Tornado', ar: 'إعصار العملات' }, require('../../../assets/albums/rivals/argo-sovereign.webp')],
      ['pixel-linky', { en: 'Rooftop Race', ar: 'سباق الأسطح' }, require('../../../assets/albums/rivals/pixel-linky.webp')],
      ['ember-nimbus-bloop', { en: 'Island Clash', ar: 'صراع الجزيرة' }, require('../../../assets/albums/rivals/ember-nimbus-bloop.webp')],
      ['cortex-vex-zenith', { en: 'Crystal Peak', ar: 'قمة الكريستال' }, require('../../../assets/albums/rivals/cortex-vex-zenith.webp')],
      ['halo-argo-sovereign', { en: 'Palace Siege', ar: 'حصار القصر' }, require('../../../assets/albums/rivals/halo-argo-sovereign.webp')],
      ['whole-crew', { en: 'Final Charge', ar: 'الهجمة الأخيرة' }, require('../../../assets/albums/rivals/whole-crew.webp')],
    ],
  ),
];

export const ALL_PHOTOS: PhotoDef[] = ALBUMS.flatMap((a) => a.photos);
export const PHOTO_BY_ID: Record<string, PhotoDef> = Object.fromEntries(ALL_PHOTOS.map((p) => [p.id, p]));
export const pieceCount = (p: PhotoDef) => p.cols * p.rows;

/** Sparks for finishing a photo, growing with its size: 9 pieces 20 ... 64 pieces 90. */
export const finishSparks = (p: PhotoDef) => 5 * Math.round((pieceCount(p) * 1.25 + 10) / 5);

/** A repeat piece (one you already have) turns into this many Sparks. */
export const REPEAT_SPARKS = 3;
/** Chance a won piece is a repeat: 10 % on an empty photo, rising to 40 % as it fills (Yazan 2026-12-03). */
export const repeatChance = (have: number, total: number) => 0.1 + 0.3 * (total ? have / total : 0);

/** Pieces each win gives (Yazan 2026-12-03: League / Tournament / Co-op win 2, box 1 to 2). */
export const PIECES = { rivalWin: 2 } as const;
/** A Free play finish drops a piece only now and then, at random (Yazan 2026-12-03: not after a set number of games). */
export const FREE_PIECE_CHANCE = 0.35;
export const freePieces = () => (Math.random() < FREE_PIECE_CHANCE ? 1 : 0);
/** Sky Tower and Meteor Slash runs never end in a win: a run of at least this many floors / points counts as a finish. */
export const RUN_PIECE_MIN = 20;
export const rollBoxPieces = () => (Math.random() < 0.5 ? 1 : 2);
