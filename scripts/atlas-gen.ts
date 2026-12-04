/**
 * Générateur de cartes d'étoiles (l'Atlas) : tire des cartes au hasard, garde celles où chaque
 * règle compte, et les classe par difficulté (la chance qu'un tracé au hasard aille au bout).
 *
 *   W=5 H=4 STARS=7 MIN=7 MAX=9 COMETS=0 DOUBLES=0 ORDERS=0 TRIES=3000 npx tsx scripts/atlas-gen.ts
 */
import { generateAtlas } from '../src/core/atlas/index.ts';

const n = (k: string, d: number) => Number(process.env[k] ?? d);
let seed = n('SEED', 1);
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const found: { stars: string; threads: string; order?: string; success: number; solutions: number; starts: number }[] = [];
for (let i = 0; i < n('TRIES', 3000); i++) {
  const r = generateAtlas(rnd, {
    w: n('W', 5), h: n('H', 4), stars: n('STARS', 7), threads: [n('MIN', 7), n('MAX', 9)],
    comets: n('COMETS', 0), doubles: n('DOUBLES', 0), orders: n('ORDERS', 0), maxSuccess: n('SUCCESS', 0.5),
  });
  if (!r) continue;
  if (found.some((f) => f.stars === r.def.stars && f.threads === r.def.threads)) continue;
  found.push({ stars: r.def.stars, threads: r.def.threads, order: r.def.order, success: r.success, solutions: r.solutions, starts: 0 });
}
found.sort((a, b) => a.success - b.success || a.solutions - b.solutions);
console.log(`${found.length} trouvées`);
for (const f of found.slice(0, n('SHOW', 4))) {
  console.log(`\n— hasard ${(f.success * 100).toFixed(1)} %, ${f.solutions} solutions`);
  console.log(f.stars);
  console.log(`threads: '${f.threads}'${f.order ? `, order: '${f.order}'` : ''}`);
}
