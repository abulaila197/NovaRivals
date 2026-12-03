import type { CharId } from '@/features/characters/data';

/**
 * Puzzle photo albums (Yazan 2026-12-03, replacing Signatures). Yazan makes each photo in Flow (9:16, 768 x 1376);
 * the app cuts it into jigsaw pieces. Pieces are won in games and placed by hand; a finished photo pays Sparks and
 * moves into the card holder.
 */
export type PhotoDef = {
  id: string;
  /** the character the photo shows (its name is the photo's title) */
  char: CharId;
  src: number;
  /** jigsaw grid: columns x rows */
  cols: number;
  rows: number;
};
export type AlbumDef = { id: string; name: { en: string; ar: string }; photos: PhotoDef[] };

/** photo picture ratio (width / height) */
export const PHOTO_AR = 768 / 1376;

const crew = (char: CharId, cols: number, rows: number, src: number): PhotoDef => ({ id: `crew-${char}`, char, src, cols, rows });

/**
 * Albums in the order they are played. The crew album follows the Characters screen order (Yazan 2026-12-03) and
 * grows from 9 pieces to 64 (Yazan: 64 at most).
 */
export const ALBUMS: AlbumDef[] = [
  {
    id: 'crew',
    name: { en: 'The Crew', ar: 'الطاقم' },
    photos: [
      crew('bibo', 3, 3, require('../../../assets/albums/crew/bibo.webp')),
      crew('linky', 3, 4, require('../../../assets/albums/crew/linky.webp')),
      crew('bloop', 3, 5, require('../../../assets/albums/crew/bloop.webp')),
      crew('pixel', 3, 6, require('../../../assets/albums/crew/pixel.webp')),
      crew('sprocket', 4, 5, require('../../../assets/albums/crew/sprocket.webp')),
      crew('kit', 4, 6, require('../../../assets/albums/crew/kit.webp')),
      crew('bulwark', 4, 7, require('../../../assets/albums/crew/bulwark.webp')),
      crew('vex', 4, 8, require('../../../assets/albums/crew/vex.webp')),
      crew('nimbus', 5, 7, require('../../../assets/albums/crew/nimbus.webp')),
      crew('ember', 5, 8, require('../../../assets/albums/crew/ember.webp')),
      crew('cortex', 5, 9, require('../../../assets/albums/crew/cortex.webp')),
      crew('zenith', 6, 8, require('../../../assets/albums/crew/zenith.webp')),
      crew('argo', 6, 9, require('../../../assets/albums/crew/argo.webp')),
      crew('sovereign', 6, 10, require('../../../assets/albums/crew/sovereign.webp')),
      crew('halo', 8, 8, require('../../../assets/albums/crew/halo.webp')),
    ],
  },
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
