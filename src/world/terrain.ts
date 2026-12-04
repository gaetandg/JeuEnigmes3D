import * as THREE from 'three';
import { Perlin2D, clamp, lerp, smoothstep } from './noise.ts';
import { ATELIER, BUBBLE, CAVE, ECHO, FLATS, GARDEN, GARDEN_Y, LIGHTHOUSE, OBS, PATHS, PHARE, PLATEAUS, PLAZA, SKY, caveEdge, skyEdge, GALLERY, GIVRE, givreEdge, ATLAS, atlasEdge } from './layout.ts';

const noise = new Perlin2D(7);
const ISLAND_CENTER = { x: 0, z: -15 };

/** Distance d'un point à un segment. */
export function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** Distance au chemin le plus proche. */
/**
 * Les chemins, rangés par cases de 8 m : chaque case connaît les tronçons à moins de PATH_NEAR
 * d'elle. La distance est exacte en deçà de PATH_NEAR (au-delà, on n'a besoin que de savoir que
 * c'est loin) : le terrain la demande des centaines de milliers de fois au démarrage.
 */
const PATH_NEAR = 12;
const PATH_CELL = 8;
const PATH_SEGS: [number, number, number, number][] = PATHS.flatMap((path) => path.slice(0, -1).map((a, i) => [a[0], a[1], path[i + 1]![0], path[i + 1]![1]] as [number, number, number, number]));
const PATH_GRID = new Map<number, number[]>();
const pathKey = (cx: number, cz: number) => (cx + 4096) * 8192 + (cz + 4096);
PATH_SEGS.forEach(([ax, az, bx, bz], s) => {
  const x0 = Math.floor((Math.min(ax, bx) - PATH_NEAR) / PATH_CELL);
  const x1 = Math.floor((Math.max(ax, bx) + PATH_NEAR) / PATH_CELL);
  const z0 = Math.floor((Math.min(az, bz) - PATH_NEAR) / PATH_CELL);
  const z1 = Math.floor((Math.max(az, bz) + PATH_NEAR) / PATH_CELL);
  for (let cx = x0; cx <= x1; cx++) {
    for (let cz = z0; cz <= z1; cz++) {
      const k = pathKey(cx, cz);
      const list = PATH_GRID.get(k);
      if (list) list.push(s);
      else PATH_GRID.set(k, [s]);
    }
  }
});

/** Distance au chemin le plus proche (exacte jusqu'à PATH_NEAR ; au-delà, au moins PATH_NEAR). */
export function distToPath(x: number, z: number): number {
  const list = PATH_GRID.get(pathKey(Math.floor(x / PATH_CELL), Math.floor(z / PATH_CELL)));
  if (!list) return Infinity;
  let d = Infinity;
  for (const s of list) {
    const g = PATH_SEGS[s]!;
    d = Math.min(d, distToSegment(x, z, g[0], g[1], g[2], g[3]));
  }
  return d;
}

/** Altitude naturelle de l'île (sans aménagement). */
function natural(x: number, z: number): number {
  const dx = x - ISLAND_CENTER.x;
  const dz = z - ISLAND_CENTER.z;
  const ang = Math.atan2(dz, dx);
  const radius = 140 + 14 * noise.noise(Math.cos(ang) * 1.3 + 5, Math.sin(ang) * 1.3 + 5);
  const r = Math.hypot(dx, dz) / radius; // 0 au centre, 1 sur la côte
  const land = 1 - smoothstep(0.62, 1.05, r);
  let h = lerp(-7, GARDEN_Y + 1.5, land);
  h += noise.fbm(x * 0.018, z * 0.018, 4) * 7 * land;
  // colline du phare
  const lh = Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z);
  h += 24 * Math.exp(-(lh * lh) / (2 * 26 * 26));
  return h;
}

/** Masque du jardin : 1 à l'intérieur, 0 loin à l'extérieur (bord doux). */
function gardenMask(x: number, z: number): number {
  const m = 10;
  const ix = smoothstep(GARDEN.x0 - m, GARDEN.x0 + 2, x) * (1 - smoothstep(GARDEN.x1 - 2, GARDEN.x1 + m, x));
  const iz = smoothstep(GARDEN.z0 - m, GARDEN.z0 + 2, z) * (1 - smoothstep(GARDEN.z1 - 2, GARDEN.z1 + m, z));
  return ix * iz;
}

/** Altitude du sol en (x, z), aménagements compris. Utilisée par le rendu ET par le joueur. */
/** Altitude aménagée (jardin, plage, plateaux), sans chemins ni cercles aplanis. */
function baseHeight(x: number, z: number): number {
  let h = natural(x, z);
  // jardin : plateau légèrement ondulé
  const g = gardenMask(x, z);
  if (g > 0) h = lerp(h, GARDEN_Y + noise.fbm(x * 0.05, z * 0.05, 2) * 0.8, g);
  // plage au sud : pente douce vers la mer
  if (z > GARDEN.z1 - 4 && Math.abs(x) < 70) {
    const t = smoothstep(GARDEN.z1 - 4, 132, z);
    const beach = lerp(GARDEN_Y, -2.5, t) + noise.noise(x * 0.08, z * 0.08) * 0.3;
    const w = 1 - smoothstep(40, 70, Math.abs(x));
    h = lerp(h, beach, w);
  }
  // plateaux des autres zones
  for (const pl of PLATEAUS) {
    const d = Math.hypot(x - pl.x, z - pl.z);
    if (d < pl.r + 14) {
      const t = 1 - smoothstep(pl.r, pl.r + 14, d);
      h = lerp(h, plateauHeight(pl) + noise.fbm(x * 0.06, z * 0.06, 2) * 0.4, t);
    }
  }
  return h;
}

const plateauCache = new Map<string, number>();
function plateauHeight(pl: { x: number; z: number }): number {
  const key = `${pl.x},${pl.z}`;
  let v = plateauCache.get(key);
  if (v === undefined) {
    v = natural(pl.x, pl.z);
    plateauCache.set(key, v);
  }
  return v;
}

/** Altitude du sol en (x, z), aménagements compris. Utilisée par le rendu ET par le joueur. */
export function heightAt(x: number, z: number): number {
  return groundHeight(x, z);
}

/** Dans le sol de la grotte des Racines (sous le niveau de la mer, mais à pied sec). */
export function inCave(x: number, z: number): boolean {
  const dc = Math.hypot(x - CAVE.x, z - CAVE.z);
  return dc < CAVE.r + 8 && dc < caveEdge(Math.atan2(z - CAVE.z, x - CAVE.x));
}

/** Sous la Bulle (au fond de l'océan, mais à l'air libre). */
export function inBubble(x: number, z: number): boolean {
  return Math.hypot(x - BUBBLE.x, z - BUBBLE.z) < BUBBLE.r - 1.2;
}

export type Surface = 'grass' | 'sand' | 'path' | 'stone' | 'water' | 'snow' | 'ice';

/**
 * Ce qu'on a sous les pieds, pour le bruit des pas (même logique que les couleurs du terrain) :
 * la pierre de la grotte, des dallages (place, atelier, plateau du phare), le sable de la Bulle et
 * des plages, l'eau au bord de la mer, la terre battue des chemins, et l'herbe ailleurs.
 */
export function surfaceAt(x: number, z: number): Surface {
  if (inCave(x, z) || inEcho(x, z) || inObservatory(x, z)) return 'stone';
  if (inBubble(x, z)) return 'sand';
  if (inAtlas(x, z)) return Math.hypot(x - ATLAS.x, z - ATLAS.z) < 21 ? 'stone' : 'grass';
  const dg = Math.hypot(x - GIVRE.x, z - GIVRE.z);
  if (dg < GIVRE.r + 12) return dg < GIVRE.lake ? 'ice' : 'snow';
  const h = heightAt(x, z);
  if (h < 0.2) return 'water';
  if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + 0.5 || Math.hypot(x - ATELIER.x, z - ATELIER.z) < ATELIER.r - 2) return 'stone';
  if (Math.hypot(x - PHARE.x, z - PHARE.z) < PHARE.r) return 'stone';
  if (h > 0.5 && distToPath(x, z) < 1.7) return 'path';
  if (h < 1.2) return 'sand';
  // la plage du sud, jusqu'au mur du jardin
  if (z > GARDEN.z1 + 3 && Math.abs(x) < 50 && h < 4.5) return 'sand';
  return 'grass';
}

/** Dans la Grotte des Échos (à pied sec, jusqu'à sa paroi). */
export function inEcho(x: number, z: number): boolean {
  return Math.hypot(x - ECHO.x, z - ECHO.z) < ECHO.r - 1.2;
}

/** Dans l'Observatoire (jusqu'à son mur). */
export function inObservatory(x: number, z: number): boolean {
  return Math.hypot(x - OBS.x, z - OBS.z) < OBS.r - 0.8;
}

/** Sur la galerie, en haut du phare (entre la lanterne et la rambarde). */
export function onGallery(x: number, z: number): boolean {
  const d = Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z);
  return d > GALLERY.rIn && d < GALLERY.rOut;
}

/** hauteur du plancher de la galerie (le phare est posé un demi-mètre dans le sol) */
export function galleryY(): number {
  return heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z) - 0.5 + GALLERY.floor;
}

/**
 * Le sol sous les pieds du joueur : le relief, sauf sur la galerie du phare (là, le plancher,
 * très haut ; le relief de l'île, lui, n'en sait rien).
 */
export function playerGround(x: number, z: number): number {
  return onGallery(x, z) ? galleryY() : heightAt(x, z);
}

/** des endroits interdits qui changent (les trous d'eau du Grand Lac, la glace qui a cédé) */
let walkBlocker: ((x: number, z: number) => boolean) | null = null;
export function setWalkBlocker(f: ((x: number, z: number) => boolean) | null): void {
  walkBlocker = f;
}

/** Peut-on poser le pied ici ? Pas dans la mer (la grotte et la Bulle, elles, sont à pied sec). */
export function walkable(x: number, z: number): boolean {
  if (walkBlocker && walkBlocker(x, z)) return false;
  const dObs = Math.hypot(x - OBS.x, z - OBS.z);
  if (dObs < OBS.r + 10) return dObs < OBS.r - 0.8; // tout autour, c'est le vide
  // dans l'emprise du phare : seulement la galerie (d'en bas, on n'y arrive pas : le phare bloque)
  if (Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < 7.2) return onGallery(x, z);
  return inCave(x, z) || inBubble(x, z) || inEcho(x, z) || heightAt(x, z) >= -0.3;
}

function groundHeight(x: number, z: number): number {
  // l'Atlas des étoiles : une île de nuit, très haut ; une grande place plate au milieu
  const da = Math.hypot(x - ATLAS.x, z - ATLAS.z);
  if (da < ATLAS.r + 8 && da < atlasEdge(Math.atan2(z - ATLAS.z, x - ATLAS.x))) return atlasHeight(x, z, da);
  // l'Île du Ciel : un sol presque plat, très haut ; hors de son disque, c'est le vide
  // (la mer en dessous), où le joueur ne peut pas avancer, comme au bord de l'eau
  const ds = Math.hypot(x - SKY.x, z - SKY.z);
  if (ds < SKY.r + 14 && ds < skyEdge(Math.atan2(z - SKY.z, x - SKY.x))) return skyHeight(x, z, ds);
  // la Bulle : un sol de sable presque plat, au fond de l'océan
  const db = Math.hypot(x - BUBBLE.x, z - BUBBLE.z);
  if (db < BUBBLE.r + 4) return BUBBLE.y + noise.noise(x * 0.12, z * 0.12) * 0.25 * smoothstep(6, 12, db) - Math.max(0, db - BUBBLE.r) * 0.3;
  // l'Observatoire : un plancher, tout plat
  if (Math.hypot(x - OBS.x, z - OBS.z) < OBS.r + 3) return OBS.y;
  // le Lac de Givre : un lac gelé au milieu, une rive de neige, des falaises sur la mer
  const dg = Math.hypot(x - GIVRE.x, z - GIVRE.z);
  if (dg < GIVRE.r + 12) return givreHeight(x, z, dg);
  // la Grotte des Échos : un sol de pierre presque plat
  const de = Math.hypot(x - ECHO.x, z - ECHO.z);
  if (de < ECHO.r + 3) return ECHO.y + noise.noise(x * 0.15, z * 0.15) * 0.12 * smoothstep(ECHO.r - 4, ECHO.r - 1, de);
  // la grotte des Racines : un sol de terre sous la mer ; au-delà de ses parois, le roc
  if (inCave(x, z)) {
    const dc = Math.hypot(x - CAVE.x, z - CAVE.z);
    return CAVE.y + noise.noise(x * 0.09, z * 0.09) * 0.5 * smoothstep(9, 13, dc);
  }
  let h = baseHeight(x, z);
  // chemins : légèrement adoucis
  const dp = distToPath(x, z);
  const pathW = 1 - smoothstep(1.2, 3.5, dp);
  if (pathW > 0) h = lerp(h, Math.min(h, baseHeight(x, z) - 0.05), pathW * 0.6);
  for (const f of FLATS) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < f.r + 3) {
      const t = 1 - smoothstep(f.r, f.r + 3, d);
      h = lerp(h, flatHeight(f.x, f.z), t);
    }
  }
  return h;
}

/** Sol de l'Île du Ciel : une place plate au centre (le Grand Plateau), de douces ondulations autour. */
/** le relief du Lac de Givre : le lac plat, la rive qui monte, quelques bosses, la falaise */
export function givreHeight(x: number, z: number, d: number): number {
  const lakeY = GIVRE.y - 0.35;
  if (d < GIVRE.lake) return lakeY;
  const edge = givreEdge(Math.atan2(z - GIVRE.z, x - GIVRE.x));
  const bumps = noise.noise(x * 0.07, z * 0.07) * 1.6 + Math.max(0, noise.noise(x * 0.03 + 5, z * 0.03) * 4);
  const shore = smoothstep(GIVRE.lake, GIVRE.lake + 3, d);
  const land = GIVRE.y + bumps * smoothstep(GIVRE.lake + 4, GIVRE.lake + 12, d);
  const h = lakeY + (land - lakeY) * shore;
  // la falaise : on tombe dans la mer
  return h - smoothstep(edge - 5, edge, d) * (h + 2.5);
}

/** le relief de l'Atlas : la grande place plate, une prairie qui ondule à peine autour */
function atlasHeight(x: number, z: number, d: number): number {
  return ATLAS.y + (noise.noise(x * 0.08, z * 0.08) * 0.45 + 0.25) * smoothstep(21, 26, d);
}

/** Sur l'île de l'Atlas (jusqu'à son bord). */
export function inAtlas(x: number, z: number): boolean {
  const d = Math.hypot(x - ATLAS.x, z - ATLAS.z);
  return d < ATLAS.r + 8 && d < atlasEdge(Math.atan2(z - ATLAS.z, x - ATLAS.x));
}

function skyHeight(x: number, z: number, ds: number): number {
  const wave = noise.noise(x * 0.07, z * 0.07) * 0.6 + noise.noise(x * 0.2, z * 0.2) * 0.12;
  return SKY.y + wave * smoothstep(11, 16, ds);
}

const flatCache = new Map<string, number>();
function flatHeight(x: number, z: number): number {
  const key = `${x},${z}`;
  let v = flatCache.get(key);
  if (v === undefined) {
    v = baseHeight(x, z);
    flatCache.set(key, v);
  }
  return v;
}

// ── maillage ─────────────────────────────────────────────────────────────

const C_SAND = new THREE.Color('#f2d69c');
const C_SAND_WET = new THREE.Color('#c7a874');
const C_GRASS = new THREE.Color('#8fbf5a');
const C_GRASS2 = new THREE.Color('#6fa84a');
const C_ROCK = new THREE.Color('#b9ad9d');
const C_PATH = new THREE.Color('#cdb88f');
const C_SEABED = new THREE.Color('#5aa7a0');

function colorAt(x: number, z: number, h: number, slope: number, out: THREE.Color): THREE.Color {
  if (h < -0.6) out.copy(C_SEABED).lerp(C_SAND_WET, clamp((h + 4) / 3.4, 0, 1));
  else if (h < 1.2) out.copy(C_SAND_WET).lerp(C_SAND, clamp((h + 0.6) / 1.8, 0, 1));
  else {
    const n = noise.noise(x * 0.07, z * 0.07) * 0.5 + 0.5;
    out.copy(C_GRASS).lerp(C_GRASS2, n);
    if (h < 2.2 && z > GARDEN.z1) out.lerp(C_SAND, clamp((2.2 - h) / 1.0, 0, 1));
  }
  // plage du sud : du sable jusqu'au mur du jardin
  if (z > GARDEN.z1 + 1 && h > -0.6) {
    const w = (1 - smoothstep(45, 65, Math.abs(x))) * smoothstep(GARDEN.z1 + 1, GARDEN.z1 + 7, z);
    out.lerp(C_SAND, w * clamp((5.5 - h) / 2, 0, 1));
  }
  if (slope > 0.55) out.lerp(C_ROCK, clamp((slope - 0.55) * 3, 0, 1));
  const dp = distToPath(x, z);
  if (dp < 2.2 && h > 0.5) out.lerp(C_PATH, 1 - smoothstep(1.2, 2.2, dp));
  return out;
}

/** Maillage low-poly à facettes (une couleur par triangle). */
/**
 * Carte des hauts-fonds pour la mer : l'altitude du sol près du niveau de l'eau, en niveaux de
 * gris (0 = 3 m sous l'eau ou plus, 1 = 1 m au-dessus ou plus). Réutilise les altitudes déjà
 * calculées pour le maillage du terrain : aucun coût au démarrage.
 */
export interface ShoreMap {
  texture: THREE.DataTexture;
  /** coin (x, z) et côté (m) de la zone couverte */
  x0: number;
  z0: number;
  size: number;
}
export const SHORE_MIN = -3;
export const SHORE_RANGE = 4;

export function buildTerrain(size = 320, segments = 160): { mesh: THREE.Mesh; shore: ShoreMap } {
  const step = size / segments;
  const half = size / 2;
  const cz = ISLAND_CENTER.z;
  const hs: number[] = [];
  for (let j = 0; j <= segments; j++) {
    for (let i = 0; i <= segments; i++) {
      const x = -half + i * step;
      const z = cz - half + j * step;
      hs.push(heightAt(x, z));
    }
  }
  const H = (i: number, j: number) => hs[j * (segments + 1) + i]!;
  const positions = new Float32Array(segments * segments * 6 * 3);
  const colors = new Float32Array(segments * segments * 6 * 3);
  const col = new THREE.Color();
  let p = 0;
  // pente et couleur calculées par CARRÉ (les deux triangles partagent la même teinte de
  // base) : sinon la diagonale alternée dessine un damier sur les pentes
  let quadSlope = 0;
  const pushTri = (pts: [number, number, number][]) => {
    const [a, b, c] = pts;
    const cx = (a![0] + b![0] + c![0]) / 3;
    const czz = (a![2] + b![2] + c![2]) / 3;
    const ch = (a![1] + b![1] + c![1]) / 3;
    colorAt(cx, czz, ch, quadSlope, col);
    // légère variation par triangle pour l'aspect « facettes »
    const v = 0.96 + ((Math.sin(cx * 12.9898 + czz * 78.233) * 43758.5453) % 1 + 1) % 1 * 0.08;
    for (const pt of pts) {
      positions[p] = pt[0];
      positions[p + 1] = pt[1];
      positions[p + 2] = pt[2];
      colors[p] = col.r * v;
      colors[p + 1] = col.g * v;
      colors[p + 2] = col.b * v;
      p += 3;
    }
  };
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const x0 = -half + i * step;
      const z0 = cz - half + j * step;
      const x1 = x0 + step;
      const z1 = z0 + step;
      const a: [number, number, number] = [x0, H(i, j), z0];
      const b: [number, number, number] = [x1, H(i + 1, j), z0];
      const c: [number, number, number] = [x0, H(i, j + 1), z1];
      const d: [number, number, number] = [x1, H(i + 1, j + 1), z1];
      quadSlope = (Math.max(a[1], b[1], c[1], d[1]) - Math.min(a[1], b[1], c[1], d[1])) / (step * Math.SQRT2);
      if ((i + j) % 2 === 0) {
        pushTri([a, c, b]);
        pushTri([b, c, d]);
      } else {
        pushTri([a, c, d]);
        pushTri([a, d, b]);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  // carte des hauts-fonds (même grille que le maillage)
  const n = segments + 1;
  const data = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) data[k] = Math.round(THREE.MathUtils.clamp((hs[k]! - SHORE_MIN) / SHORE_RANGE, 0, 1) * 255);
  const texture = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { mesh, shore: { texture, x0: -half, z0: cz - half, size } };
}
