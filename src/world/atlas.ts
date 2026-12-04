import * as THREE from 'three';
import { ATLAS, ATLAS_PLAN, ATLAS_SCOPE, STAR_PANELS, atlasEdge } from './layout.ts';
import { heightAt } from './terrain.ts';
import { stoneMaterial } from './props.ts';
import { buildTelescope } from './observatory.ts';
import type { Colliders } from '../game/colliders.ts';
import { NOTES } from './lore.ts';
import type { AtlasPuzzle } from '../core/atlas/index.ts';

/** rayon de la grande place (dallée) */
export const ATLAS_PLAZA = 21;

/**
 * L'Atlas des étoiles : une île qui flotte dans la nuit. Une prairie bleu sombre semée de fleurs
 * qui luisent, une grande place dallée au milieu (le Grand Atlas), une masse de roche renversée
 * hérissée de cristaux, des rochers qui flottent autour, et son propre ciel : des milliers
 * d'étoiles, une voie lactée, et les constellations des cartes, qui s'allument quand on les trace.
 */
export interface AtlasIsland {
  group: THREE.Group;
  /** le ciel de l'île (étoiles, voie lactée, constellations) : son éclat (0 : jour ailleurs) */
  setNight(k: number): void;
  /** les constellations du ciel (une par carte, la dernière pour le Grand Atlas) */
  setConstellation(i: number, on: boolean): void;
  /** la fin : tout le ciel se relie (0 à 1) */
  setGlow(k: number): void;
  /** la lunette jumelle (à viser, pour rentrer) */
  scopePick: THREE.Mesh;
  update(time: number, dt: number): void;
}

/** une petite étoile douce (les points du ciel) */
function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** le dallage de la place : des anneaux de pierre taillée, des rayons, une rose gravée au centre */
function plazaTexture(): THREE.Texture {
  const N = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const R = N / 2;
  let seed = 3;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  g.fillStyle = '#2f3556';
  g.fillRect(0, 0, N, N);
  // les dalles : des couronnes coupées en secteurs, chacune d'une teinte un peu différente
  const rings = [0, 0.16, 0.3, 0.44, 0.58, 0.72, 0.86, 1];
  for (let i = 0; i < rings.length - 1; i++) {
    const n = Math.max(6, Math.round(8 + i * 7));
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + i * 0.3;
      const a1 = ((k + 1) / n) * Math.PI * 2 + i * 0.3;
      const l = 19 + rnd() * 7;
      g.fillStyle = `hsl(${228 + rnd() * 10}, ${22 + rnd() * 8}%, ${l}%)`;
      g.beginPath();
      g.arc(R, R, rings[i + 1]! * R, a0, a1);
      g.arc(R, R, rings[i]! * R, a1, a0, true);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(10,12,30,0.75)';
      g.lineWidth = 3;
      g.stroke();
    }
  }
  // la rose gravée : huit pointes de laiton terni
  g.save();
  g.translate(R, R);
  for (let k = 0; k < 8; k++) {
    const long = k % 2 === 0;
    g.rotate(Math.PI / 4);
    g.beginPath();
    g.moveTo(0, -(long ? 0.15 : 0.1) * R);
    g.lineTo(0.025 * R, 0);
    g.lineTo(-0.025 * R, 0);
    g.closePath();
    g.fillStyle = long ? 'rgba(201,164,92,0.55)' : 'rgba(201,164,92,0.32)';
    g.fill();
  }
  g.restore();
  // les graduations du bord
  g.strokeStyle = 'rgba(201,164,92,0.35)';
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * Math.PI * 2;
    const r0 = R * (k % 10 === 0 ? 0.9 : 0.94);
    g.lineWidth = k % 10 === 0 ? 4 : 2;
    g.beginPath();
    g.moveTo(R + Math.cos(a) * r0, R + Math.sin(a) * r0);
    g.lineTo(R + Math.cos(a) * R * 0.985, R + Math.sin(a) * R * 0.985);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** un point de la voûte (rayon r autour de l'île), selon l'azimut et la hauteur */
function dome(az: number, el: number, r: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(ATLAS.x + Math.cos(az) * Math.cos(el) * r, ATLAS.y + Math.sin(el) * r, ATLAS.z + Math.sin(az) * Math.cos(el) * r);
}

export function buildAtlas(colliders: Colliders, charts: AtlasPuzzle[]): AtlasIsland {
  const group = new THREE.Group();
  group.name = 'atlas des étoiles';
  let seed = 17;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

  // ── dessus : la place dallée et la prairie (relief de heightAt) ──
  const rings = 16;
  const segs = 80;
  const pos: number[] = [];
  const col: number[] = [];
  const grass = [new THREE.Color('#2d4b5a'), new THREE.Color('#345867'), new THREE.Color('#284452')];
  const slabs = [new THREE.Color('#3b4062'), new THREE.Color('#42476a'), new THREE.Color('#363b5a')];
  const pt = (ri: number, si: number) => {
    const a = (si / segs) * Math.PI * 2;
    const r = ri === 0 ? 0 : (ri / rings) * (atlasEdge(a) - 0.3);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    return [ATLAS.x + x, heightAt(ATLAS.x + x, ATLAS.z + z), ATLAS.z + z] as const;
  };
  for (let ri = 0; ri < rings; ri++)
    for (let si = 0; si < segs; si++) {
      const q = [pt(ri, si), pt(ri + 1, si), pt(ri + 1, si + 1), pt(ri, si + 1)];
      // (dans ce sens, les faces regardent le ciel)
      for (const t of [[0, 2, 1], [0, 3, 2]]) {
        const mid = Math.hypot(q[t[1]!]![0] - ATLAS.x, q[t[1]!]![2] - ATLAS.z);
        const c = mid < 21.5 ? slabs[(ri * 5 + si * 3 + t[1]!) % 3]! : grass[(ri * 7 + si * 3 + t[1]!) % 3]!;
        for (const v of t) {
          pos.push(...q[v]!);
          col.push(c.r, c.g, c.b);
        }
      }
    }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  topGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  topGeo.computeVertexNormals();
  const top = new THREE.Mesh(topGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  top.receiveShadow = true;
  group.add(top);
  // la place : un disque dallé posé sur le relief (plat jusqu'à ATLAS_PLAZA)
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(ATLAS_PLAZA, 96),
    new THREE.MeshStandardMaterial({ map: plazaTexture(), roughness: 0.9 }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(ATLAS.x, ATLAS.y + 0.015, ATLAS.z);
  plaza.receiveShadow = true;
  group.add(plaza);
  // le liseré de la place : un anneau de laiton terni, gravé de graduations
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ATLAS_PLAZA, 0.12, 6, 96), new THREE.MeshStandardMaterial({ color: '#9c8456', metalness: 0.7, roughness: 0.45 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.set(ATLAS.x, ATLAS.y + 0.04, ATLAS.z);
  group.add(ring);

  // ── dessous : la roche renversée, hérissée de cristaux ──
  const cone = new THREE.ConeGeometry(ATLAS.r + 1, 70, 40, 6, true);
  cone.rotateX(Math.PI);
  const cp = cone.attributes.position!;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i);
    const e = atlasEdge(Math.atan2(cp.getZ(i), cp.getX(i))) / (ATLAS.r + 1);
    cp.setX(i, cp.getX(i) * e);
    cp.setZ(i, cp.getZ(i) * e);
    if (y > 34) continue;
    const k = 1 + (rnd() - 0.5) * 0.25;
    cp.setX(i, cp.getX(i) * k);
    cp.setZ(i, cp.getZ(i) * k);
    cp.setY(i, y + (rnd() - 0.5) * 4);
  }
  cone.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({ color: '#3d3754', roughness: 1, flatShading: true });
  const rock = new THREE.Mesh(cone, rockMat);
  rock.position.set(ATLAS.x, ATLAS.y - 0.5 - 35, ATLAS.z);
  group.add(rock);
  const crystalMat = new THREE.MeshStandardMaterial({ color: '#b9a8ff', emissive: '#7a62ff', emissiveIntensity: 0.9, roughness: 0.2, flatShading: true });
  const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), crystalMat, 26);
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const e4 = new THREE.Euler();
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const depth = 4 + rnd() * 40;
    const r = (atlasEdge(a) + 1) * (1 - depth / 70) - 1;
    e4.set(rnd() - 0.5, rnd() * 3, Math.PI / 2 + (rnd() - 0.5) * 0.8);
    q4.setFromEuler(e4);
    const s = 1 + rnd() * 2.2;
    m4.compose(new THREE.Vector3(ATLAS.x + Math.cos(a) * r, ATLAS.y - depth, ATLAS.z + Math.sin(a) * r), q4, new THREE.Vector3(s * 0.6, s * 1.8, s * 0.6));
    crystals.setMatrixAt(i, m4);
  }
  group.add(crystals);

  // ── rochers qui flottent autour, un cristal sur le dos ──
  const floaters: THREE.Group[] = [];
  const fMat = new THREE.MeshStandardMaterial({ color: '#4a4462', roughness: 1, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.5;
    const f = new THREE.Group();
    const s = 1.6 + rnd() * 3;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), fMat);
    m.scale.y = 0.6;
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(s * 0.35, 0), crystalMat);
    cr.position.y = s * 0.55;
    cr.scale.y = 1.8;
    f.add(m, cr);
    f.position.set(ATLAS.x + Math.cos(a) * (ATLAS.r + 12 + rnd() * 16), ATLAS.y - 6 - rnd() * 26, ATLAS.z + Math.sin(a) * (ATLAS.r + 12 + rnd() * 16));
    f.userData = { y0: f.position.y, phase: rnd() * 6 };
    group.add(f);
    floaters.push(f);
  }

  // ── bordure de pierres, et des fleurs qui luisent dans la prairie ──
  const RIM = 100;
  const rim = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.6, 0), stoneMaterial('#5a5878'), RIM);
  for (let i = 0; i < RIM; i++) {
    const a = (i / RIM) * Math.PI * 2;
    const r = atlasEdge(a) - 0.9;
    const x = ATLAS.x + Math.cos(a) * r;
    const z = ATLAS.z + Math.sin(a) * r;
    const s = 0.6 + rnd() * 0.8;
    m4.compose(new THREE.Vector3(x, heightAt(x, z) + 0.15, z), q4.setFromEuler(e4.set(rnd() * 3, rnd() * 3, rnd() * 3)), new THREE.Vector3(s, s * 0.7, s));
    rim.setMatrixAt(i, m4);
  }
  rim.receiveShadow = true;
  group.add(rim);
  // les fleurs : loin des pupitres, des billets, de la place et de la lunette
  const spots = [...STAR_PANELS, ...NOTES.filter((n) => n.zone === 'atlas'), ATLAS_SCOPE, ATLAS_PLAN];
  const FLOWERS = 220;
  const flowerMat = new THREE.MeshBasicMaterial({ color: '#cfe0ff', toneMapped: false });
  const flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), flowerMat, FLOWERS);
  const tints = [new THREE.Color('#cfe0ff'), new THREE.Color('#ffe2a8'), new THREE.Color('#c9b8ff'), new THREE.Color('#a8ffe0')];
  let placed = 0;
  for (let k = 0; k < FLOWERS * 6 && placed < FLOWERS; k++) {
    const a = rnd() * Math.PI * 2;
    const r = ATLAS_PLAZA + 1.5 + rnd() * (atlasEdge(a) - ATLAS_PLAZA - 3.5);
    const x = ATLAS.x + Math.cos(a) * r;
    const z = ATLAS.z + Math.sin(a) * r;
    if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 2.2)) continue;
    m4.compose(new THREE.Vector3(x, heightAt(x, z) + 0.12, z), q4.identity(), new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + rnd() * 0.8));
    flowers.setMatrixAt(placed, m4);
    flowers.setColorAt(placed, tints[placed % tints.length]!);
    placed++;
  }
  flowers.count = placed;
  group.add(flowers);

  // ── la lunette jumelle, au bord sud, tournée vers le phare ──
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a45c', metalness: 0.8, roughness: 0.3 });
  const scope = buildTelescope(brass);
  const sy = heightAt(ATLAS_SCOPE.x, ATLAS_SCOPE.z);
  scope.position.set(ATLAS_SCOPE.x, sy, ATLAS_SCOPE.z);
  // le phare est au sud-est, loin en dessous
  scope.rotation.y = Math.atan2(-(0 - ATLAS_SCOPE.x), -(-112 - ATLAS_SCOPE.z)) + Math.PI;
  group.add(scope);
  const scopePick = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.8, 1.3), new THREE.MeshBasicMaterial({ visible: false }));
  scopePick.position.set(ATLAS_SCOPE.x, sy + 1.5, ATLAS_SCOPE.z);
  scopePick.userData = { scope: true };
  group.add(scopePick);
  colliders.addCircle(ATLAS_SCOPE.x, ATLAS_SCOPE.z, 0.7);

  // ── le ciel de l'île ──
  const sky = new THREE.Group();
  sky.name = 'ciel de l\'atlas';
  const dot = dotTexture();
  const starPts = (n: number, size: number, band: boolean) => {
    const p = new Float32Array(n * 3);
    const c = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    const tint = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let az = rnd() * Math.PI * 2;
      let el = Math.asin(rnd() * 1.1 - 0.1);
      if (band) {
        // la voie lactée : un grand cercle penché
        const u = rnd() * Math.PI * 2;
        const off = (rnd() + rnd() + rnd() - 1.5) * 0.12;
        const x = Math.cos(u);
        const y = Math.sin(u) * Math.cos(0.9) + off;
        const z = Math.sin(u) * Math.sin(0.9);
        az = Math.atan2(z, x) + 0.4;
        el = Math.asin(Math.max(-0.1, Math.min(1, y)));
      }
      dome(az, el, 380, v);
      p.set([v.x, v.y, v.z], i * 3);
      tint.setHSL(0.58 + (rnd() - 0.5) * 0.15, 0.4, 0.75 + rnd() * 0.25);
      c.set([tint.r, tint.g, tint.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({
      size, map: dot, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    pts.frustumCulled = false;
    return pts;
  };
  const skyLayers = [starPts(1600, 2.2, false), starPts(260, 4.5, false), starPts(2600, 1.6, true)];
  sky.add(...skyLayers);
  // les constellations : chaque carte dessinée dans le ciel, au-dessus de son pupitre
  interface Constellation { stars: THREE.Points; lines: THREE.LineSegments; on: number; want: number }
  const consts: Constellation[] = [];
  charts.forEach((p, ci) => {
    const grand = ci === charts.length - 1;
    const spot = STAR_PANELS[ci];
    const az = grand ? Math.PI * 1.5 : Math.atan2(spot!.z - ATLAS.z, spot!.x - ATLAS.x);
    const el0 = grand ? 1.2 : 0.55 + (ci % 2) * 0.16;
    const span = grand ? 0.085 : 0.07;
    const at = (i: number) => {
      const s = p.stars[i]!;
      const dx = (s.x - (p.width - 1) / 2) * span;
      const dy = ((p.height - 1) / 2 - s.y) * span;
      return dome(az - dx / Math.cos(el0), el0 + dy, 360);
    };
    const sp = new Float32Array(p.stars.length * 3);
    p.stars.forEach((_, i) => sp.set(at(i).toArray(), i * 3));
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: grand ? 9 : 7, map: dot, color: '#fff1c8', sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    stars.frustumCulled = false;
    const lp: number[] = [];
    for (const th of p.threads) lp.push(...at(th.a).toArray(), ...at(th.b).toArray());
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    lines.frustumCulled = false;
    sky.add(stars, lines);
    consts.push({ stars, lines, on: 0, want: 0 });
  });
  group.add(sky);

  let night = 0;
  let glow = 0;
  const applyNight = () => {
    sky.visible = night > 0.01;
    (skyLayers[0]!.material as THREE.PointsMaterial).opacity = night * 0.9;
    (skyLayers[1]!.material as THREE.PointsMaterial).opacity = night;
    (skyLayers[2]!.material as THREE.PointsMaterial).opacity = night * 0.55;
  };
  applyNight();

  return {
    group,
    scopePick,
    setNight(k: number) {
      night = k;
      applyNight();
    },
    setConstellation(i: number, on: boolean) {
      const c = consts[i];
      if (c) c.want = on ? 1 : 0;
    },
    setGlow(k: number) {
      glow = k;
    },
    update(time: number, dt: number) {
      for (const f of floaters) {
        f.position.y = f.userData.y0 + Math.sin(time * 0.4 + f.userData.phase) * 1.2;
        f.rotation.y += dt * 0.05;
      }
      crystalMat.emissiveIntensity = 0.7 + 0.3 * Math.sin(time * 0.8) + glow * 1.5;
      if (!sky.visible) return;
      consts.forEach((c, i) => {
        c.on += Math.sign(c.want - c.on) * Math.min(Math.abs(c.want - c.on), dt * 0.6);
        const tw = 0.85 + 0.15 * Math.sin(time * 1.7 + i);
        const k = Math.max(c.on, glow);
        (c.stars.material as THREE.PointsMaterial).opacity = night * (0.35 + 0.65 * k) * tw;
        (c.lines.material as THREE.LineBasicMaterial).opacity = night * k * 0.75 * tw;
      });
    },
  };
}
