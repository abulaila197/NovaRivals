"""Writes src/features/sound/lengths.ts: each effect's real length in ms, read from its wav (run after any sound changes).
The sound system takes a voice as free again once its sound has ended, without asking the player (see sound/index.ts)."""
import os, re, wave

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src = open(os.path.join(ROOT, 'src/features/sound/index.ts')).read()
table = src[src.index('const SOURCES = {'):src.index('export type SoundName')]
out = []
for name, path in re.findall(r"^\s*(\w+): require\('../../../(assets/sounds/[^']+\.wav)'\)", table, re.M):
    w = wave.open(os.path.join(ROOT, path))
    out.append(f'  {name}: {round(1000 * w.getnframes() / w.getframerate())},')
body = '\n'.join(out)
open(os.path.join(ROOT, 'src/features/sound/lengths.ts'), 'w').write(
    '/** Each effect\'s length in ms, from its wav file (made by tools/sounds/lengths.py; run it again after a sound changes). */\n'
    f'export const LENGTH_MS: Record<string, number> = {{\n{body}\n}};\n')
print(len(out), 'sounds')
