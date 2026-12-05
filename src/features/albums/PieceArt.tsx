import { memo, useId } from 'react';
import Svg, { ClipPath, Defs, G, Image as SvgImage, Path, Rect } from 'react-native-svg';
import type { PhotoDef } from './data';
import { cellXY, cutOf, VH, VW } from './jigsaw';

const INK = '#3A1E10';
const safeId = (s: string) => s.replace(/[^a-zA-Z0-9]/g, '');

/** One jigsaw piece, drawn with its tabs. `scale` = screen px per board unit. */
export const Piece = memo(function Piece({ photo, index, scale }: { photo: PhotoDef; index: number; scale: number }) {
  const id = `pc${safeId(useId())}`;
  const cut = cutOf(photo);
  const { x, y } = cellXY(cut, index);
  const p = cut.pad;
  const w = cut.cw + 2 * p;
  const h = cut.ch + 2 * p;
  return (
    <Svg width={w * scale} height={h * scale} viewBox={`${x - p} ${y - p} ${w} ${h}`}>
      <Defs>
        <ClipPath id={id}>
          <Path d={cut.paths[index]} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <SvgImage href={photo.src} x={0} y={0} width={VW} height={VH} preserveAspectRatio="none" />
      </G>
      <Path d={cut.paths[index]} fill="none" stroke="#FFFBF2" strokeWidth={2.2 / scale} strokeOpacity={0.95} />
      <Path d={cut.paths[index]} fill="none" stroke={INK} strokeWidth={1 / scale} strokeOpacity={0.35} />
    </Svg>
  );
});

/**
 * The board: blank paper with the empty spots as dashed outlines (Yazan 2026-12-03: no photo shadow), and the placed
 * pieces at full colour.
 * `width` is the board's width on screen.
 */
export const Board = memo(function Board({ photo, width, placed }: { photo: PhotoDef; width: number; placed: number[] }) {
  const cut = cutOf(photo);
  // A new clip id for every new set of placed pieces: Android's SVG keeps a clip it has drawn by its id and ignored
  // the new shape, so only the first placed piece showed until the page was opened again (Yazan 2026-12-05).
  const id = `bd${safeId(useId())}n${placed.length}`;
  const scale = width / VW;
  // small boards (album tiles) draw from the small copy of the photo
  const pic = width < 300 ? photo.thumb : photo.src;
  const all = placed.length === cut.paths.length;
  const on = placed.map((i) => cut.paths[i]).join('');
  const empty = cut.paths.filter((_, i) => !placed.includes(i)).join('');
  return (
    <Svg width={width} height={VH * scale} viewBox={`0 0 ${VW} ${VH}`}>
      <Defs>
        <ClipPath id={id}>
          <Path d={on || 'M0 0Z'} />
        </ClipPath>
      </Defs>
      <Rect x={0} y={0} width={VW} height={VH} fill="#EAD7B8" />
      {empty ? <Path d={empty} fill="none" stroke="#8A6A50" strokeOpacity={0.55} strokeWidth={1.6 / scale} strokeDasharray={`${5 / scale} ${4 / scale}`} /> : null}
      {on ? (
        <G clipPath={`url(#${id})`}>
          <SvgImage href={pic} x={0} y={0} width={VW} height={VH} preserveAspectRatio="none" />
        </G>
      ) : null}
      {on && !all ? <Path d={on} fill="none" stroke={INK} strokeOpacity={0.28} strokeWidth={1 / scale} /> : null}
    </Svg>
  );
});
