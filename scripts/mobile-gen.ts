/**
 * Générateur des Mobiles (l'Observatoire) : structures et solutions tirées au hasard, gardées si la
 * solution est unique. Affiche les énigmes au format du jeu, des plus riches aux plus simples.
 *
 *   BARS=2 DEPTH=2 HMIN=2 HMAX=3 REACH=3 MAXW=3 FIXED=1 MINFREE=3 TRIES=3000 TOP=4 SEED=1 node scripts/mobile-gen.ts
 */
import { generateMobile } from '../src/core/mobile/index.ts';
import type { MobilePuzzleDef } from '../src/core/mobile/index.ts';

const env = (k: string, d: number) => Number(process.env[k] ?? d);
let seed = env('SEED', 1);
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const opts = {
  bars: env('BARS', 2), depth: env('DEPTH', 2), hooks: [env('HMIN', 2), env('HMAX', 3)] as [number, number],
  reach: env('REACH', 3), maxW: env('MAXW', 3), fixedMax: env('FIXED', 1), minFree: env('MINFREE', 3),
};
const out: { def: MobilePuzzleDef; free: number; hooks: number }[] = [];
for (let t = 0; t < env('TRIES', 3000); t++) {
  const def = generateMobile(rnd, opts);
  if (!def) continue;
  const key = JSON.stringify(def);
  if (out.some((o) => JSON.stringify(o.def) === key)) continue;
  const free = def.stones.filter((st) => !st.fixed).length;
  if (free > env('MAXFREE', 99)) continue;
  if (new Set(def.stones.map((st) => st.w)).size < env('DISTINCT', 1)) continue;
  if (def.bars.reduce((a, b) => a + b.hooks.length, 0) - def.stones.length < env('EMPTY', 0)) continue;
  out.push({ def, free: def.stones.filter((s) => !s.fixed).length, hooks: def.bars.reduce((a, b) => a + b.hooks.length, 0) });
}
out.sort((a, b) => b.free - a.free || b.hooks - a.hooks);
for (const o of out.slice(0, env('TOP', 4))) {
  console.log(`libres ${o.free}  crochets ${o.hooks}`);
  console.log(`  bars: ${JSON.stringify(o.def.bars)},\n  stones: ${JSON.stringify(o.def.stones)},\n`);
}
console.log('candidats', out.length);
