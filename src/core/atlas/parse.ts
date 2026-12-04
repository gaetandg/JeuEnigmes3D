import type { AtlasPuzzle, AtlasStar, AtlasThread } from './engine.ts';

/**
 * Format texte :
 * - `stars` : une carte, une ligne = une rangée, cases séparées par des espaces ; une lettre
 *   minuscule (a, b, c…) est une étoile, « . » le vide ;
 * - `threads` : les fils, séparés par des espaces : « ab » un fil, « a>b » une comète (de a vers b
 *   seulement), « a=b » un fil double (deux passages) ;
 * - `order` (facultatif) : les étoiles marquées, dans leur ordre d'allumage (« c e a »).
 */
export interface AtlasPuzzleDef {
  id: string;
  note?: string;
  stars: string;
  threads: string;
  order?: string;
}

export function parseAtlas(def: AtlasPuzzleDef): AtlasPuzzle {
  const rows = def.stars.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split(/\s+/));
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const found: [string, AtlasStar][] = [];
  rows.forEach((row, y) =>
    row.forEach((t, x) => {
      if (t === '.') return;
      if (!/^[a-z]$/.test(t)) throw new Error(`${def.id} : case inconnue « ${t} » en (${x},${y})`);
      if (found.some(([n]) => n === t)) throw new Error(`${def.id} : deux étoiles « ${t} »`);
      found.push([t, { x, y, order: 0 }]);
    }),
  );
  found.sort((a, b) => a[0].localeCompare(b[0]));
  const names = found.map(([n]) => n);
  const stars = found.map(([, s]) => s);
  const at = (n: string) => {
    const i = names.indexOf(n);
    if (i < 0) throw new Error(`${def.id} : pas d'étoile « ${n} »`);
    return i;
  };
  const threads: AtlasThread[] = [];
  for (const tok of def.threads.split(/\s+/).filter(Boolean)) {
    const m = /^([a-z])([>=]?)([a-z])$/.exec(tok);
    if (!m) throw new Error(`${def.id} : fil illisible « ${tok} »`);
    const a = at(m[1]!);
    const b = at(m[3]!);
    if (a === b) throw new Error(`${def.id} : fil d'une étoile à elle-même « ${tok} »`);
    if (threads.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a))) throw new Error(`${def.id} : deux fils entre ${m[1]} et ${m[3]}`);
    threads.push({ a, b, oneWay: m[2] === '>', times: m[2] === '=' ? 2 : 1 });
  }
  (def.order ?? '').split(/\s+/).filter(Boolean).forEach((n, k) => {
    const s = stars[at(n)]!;
    if (s.order) throw new Error(`${def.id} : « ${n} » deux fois dans l'ordre`);
    s.order = k + 1;
  });
  const adj = stars.map(() => [] as number[]);
  threads.forEach((t, i) => {
    adj[t.a]!.push(i);
    adj[t.b]!.push(i);
  });
  adj.forEach((l, i) => {
    if (!l.length) throw new Error(`${def.id} : l'étoile « ${names[i]} » n'a aucun fil`);
  });
  const orders = Math.max(0, ...stars.map((s) => s.order));
  return { id: def.id, width, height, stars, threads, adj, orders };
}

/** Écrit une énigme au format texte (générateur, Grotte des Échos). */
export function writeAtlas(p: AtlasPuzzle): Omit<AtlasPuzzleDef, 'id'> {
  const name = (i: number) => String.fromCharCode(97 + i);
  const grid: string[][] = Array.from({ length: p.height }, () => Array.from({ length: p.width }, () => '.'));
  p.stars.forEach((s, i) => (grid[s.y]![s.x] = name(i)));
  const threads = p.threads.map((t) => `${name(t.a)}${t.oneWay ? '>' : t.times === 2 ? '=' : ''}${name(t.b)}`).join(' ');
  const order = p.stars.map((s, i) => [s.order, i] as const).filter(([o]) => o > 0).sort((a, b) => a[0] - b[0]).map(([, i]) => name(i)).join(' ');
  return { stars: grid.map((r) => r.join(' ')).join('\n'), threads, ...(order ? { order } : {}) };
}
