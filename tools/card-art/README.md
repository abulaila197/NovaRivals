# Game card art

`assets/images/cards/<game>.webp` is each game's `CardArt` component baked to one picture (741 px, the art itself is
the middle 570 px; the rest is room for its tilt and shadow). Pages show the picture, never the component.

To bake again after changing a `CardArt`:
1. Copy `zz-art.tsx` from this folder to `src/app/zz-art.tsx` (never commit it there).
2. `EXPO_PUBLIC_SHOTS=1 npx expo export -p web --output-dir /tmp/webx`, copy
   `node_modules/canvaskit-wasm/bin/full/canvaskit.wasm` into it and serve it as a single-page app.
3. Run `node bake.js` (Playwright): it opens `/zz-art?g=<game>` for every game and saves a clear PNG.
4. Convert each to webp (quality 88) into `assets/images/cards/`.
