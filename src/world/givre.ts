import * as THREE from 'three';
import { GIVRE, GIVRE_LANDING, FROST_PANELS, givreEdge } from './layout.ts';
import { heightAt } from './terrain.ts';
import { mulberry32 } from './noise.ts';
import { NOTES } from './lore.ts';
import { stoneMaterial } from './props.ts';
import type { Colliders } from '../game/colliders.ts';

export interface GivreIsland {
  group: THREE.Group;
  /** la neige tombe autour de nous, l'aurore ondule (la nuit surtout : `night` de 0 à 1) */
  update(time: number, dt: number, eye: THREE.Vector3, night: number): void;
  /** le Grand Lac résolu : une lueur court sous la glace, l'aurore brille même le jour (0 à 1) */
  setGlow(k: number): void;
}

/**
 * Le Lac de Givre : une île de neige au nord, un lac gelé au milieu (où l'on marche), des sapins
 * chargés de neige, des rochers, des cristaux de glace, un ponton pour la montgolfière ; la neige
 * qui tombe, une aurore boréale la nuit.
 */
export function buildGivre(colliders: Colliders): GivreIsland {
  const g = new THREE.Group();
  g.name = 'lac de givre';
  const rnd = mulberry32(909);

  // ── le sol : des anneaux du centre au bord, couleurs de neige et de roche ──
  const rings = 26;
  const segs = 80;
  const pos: number[] = [];
  const col: number[] = [];
  const snow = new THREE.Color('#f2f6fa');
  const snowBlue = new THREE.Color('#dfe9f2');
  const rock = new THREE.Color('#7d8790');
  const pt = (ri: number, si: number) => {
    const a = (si / segs) * Math.PI * 2;
    const edge = givreEdge(a) + 2;
    const r = (ri / rings) * edge;
    const x = GIVRE.x + Math.cos(a) * r;
    const z = GIVRE.z + Math.sin(a) * r;
    return [x, heightAt(x, z), z, r, edge] as const;
  };
  const c = new THREE.Color();
  for (let ri = 0; ri < rings; ri++)
    for (let si = 0; si < segs; si++) {
      const q = [pt(ri, si), pt(ri + 1, si), pt(ri + 1, si + 1), pt(ri, si + 1)];
      for (const tri of [[0, 1, 2], [0, 2, 3]]) {
        for (const k of tri) {
          const v = q[k]!;
          pos.push(v[0], v[1], v[2]);
          // la falaise : de la roche ; ailleurs de la neige, un peu bleutée dans les creux
          const cliff = THREE.MathUtils.smoothstep(v[3], v[4] - 6, v[4] - 2);
          c.copy(snow).lerp(snowBlue, ((ri * 7 + si * 3) % 5) / 10).lerp(rock, cliff);
          col.push(c.r, c.g, c.b);
        }
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide }));
  ground.receiveShadow = true;
  g.add(ground);

  // ── le lac gelé : une glace lisse qui luit, des fissures, des bulles prises dedans ──
  const lakeTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const x = cv.getContext('2d')!;
    const grd = x.createRadialGradient(256, 256, 20, 256, 256, 256);
    grd.addColorStop(0, '#bfe4f4');
    grd.addColorStop(0.8, '#d6eef8');
    grd.addColorStop(1, '#eef7fb');
    x.fillStyle = grd;
    x.fillRect(0, 0, 512, 512);
    x.strokeStyle = 'rgba(120,170,200,0.45)';
    x.lineWidth = 1.5;
    const r2 = mulberry32(77);
    for (let i = 0; i < 26; i++) {
      let px = 256 + (r2() - 0.5) * 380;
      let py = 256 + (r2() - 0.5) * 380;
      x.beginPath();
      x.moveTo(px, py);
      for (let k = 0; k < 5; k++) {
        px += (r2() - 0.5) * 70;
        py += (r2() - 0.5) * 70;
        x.lineTo(px, py);
      }
      x.stroke();
    }
    for (let i = 0; i < 160; i++) {
      x.fillStyle = `rgba(255,255,255,${0.3 + r2() * 0.4})`;
      x.beginPath();
      x.arc(r2() * 512, r2() * 512, 1 + r2() * 2.5, 0, Math.PI * 2);
      x.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const lakeMat = new THREE.MeshStandardMaterial({ map: lakeTex, roughness: 0.06, metalness: 0.15, emissive: '#2e5a70', emissiveIntensity: 0.12 });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(GIVRE.lake + 0.6, 64), lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(GIVRE.x, GIVRE.y - 0.33, GIVRE.z);
  lake.receiveShadow = true;
  g.add(lake);
  // le lac qui chante (le Grand Lac résolu) : des ondes de lumière partent du centre, sous la glace
  const waveMat = new THREE.MeshBasicMaterial({ color: '#9ff0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const waves = [0, 1, 2].map(() => {
    const w = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2), waveMat.clone());
    w.position.set(GIVRE.x, GIVRE.y - 0.31, GIVRE.z);
    w.visible = false;
    w.renderOrder = 3;
    g.add(w);
    return w;
  });
  let glow = 0;

  // ── des sapins sous la neige (instanciés), sur la rive et vers le bord ──
  const trees: { x: number; z: number; s: number }[] = [];
  // ni sur une table, ni sur le ponton, ni sur un billet du gardien (on doit les voir de loin)
  const spots = [...FROST_PANELS, ...NOTES.filter((n) => n.zone === 'givre')];
  const clearOf = (x: number, z: number, d: number) =>
    spots.every((p) => Math.hypot(x - p.x, z - p.z) > d) && Math.hypot(x - GIVRE_LANDING.x, z - GIVRE_LANDING.z) > d + 4;
  for (let i = 0; trees.length < 46 && i < 600; i++) {
    const a = rnd() * Math.PI * 2;
    const r = GIVRE.lake + 9 + rnd() * (givreEdge(a) - GIVRE.lake - 16);
    const x = GIVRE.x + Math.cos(a) * r;
    const z = GIVRE.z + Math.sin(a) * r;
    if (!clearOf(x, z, 4) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3)) continue;
    trees.push({ x, z, s: 0.8 + rnd() * 0.7 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.2, 6);
  const tierGeo = [new THREE.ConeGeometry(1.4, 2.0, 7), new THREE.ConeGeometry(1.05, 1.7, 7), new THREE.ConeGeometry(0.7, 1.4, 7)];
  const capGeo = [new THREE.ConeGeometry(1.15, 0.9, 7), new THREE.ConeGeometry(0.85, 0.8, 7), new THREE.ConeGeometry(0.55, 0.7, 7)];
  const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 0.9 }), trees.length);
  const tiers = tierGeo.map((tg) => new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: '#2f5a48', roughness: 0.8, flatShading: true }), trees.length));
  const caps = capGeo.map((cg) => new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ color: '#f4f8fb', roughness: 0.9, flatShading: true }), trees.length));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  trees.forEach((t, i) => {
    const y = heightAt(t.x, t.z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.1);
    sc.setScalar(t.s);
    trunk.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, y + 0.6 * t.s, t.z), q, sc));
    [1.6, 2.7, 3.7].forEach((h, k) => {
      tiers[k]!.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, y + h * t.s, t.z), q, sc));
      caps[k]!.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, y + (h + [0.6, 0.5, 0.45][k]!) * t.s, t.z), q, sc));
    });
    colliders.addCircle(t.x, t.z, 0.5 * t.s);
  });
  for (const m of [trunk, ...tiers, ...caps]) {
    m.castShadow = true;
    g.add(m);
  }

  // ── des rochers coiffés de neige, des cristaux de glace dressés ──
  const rockMat = stoneMaterial('#8b949c');
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f4f8fb', roughness: 0.9, flatShading: true });
  const iceMat = new THREE.MeshStandardMaterial({ color: '#bfe6f7', roughness: 0.1, metalness: 0.1, emissive: '#3a7a9a', emissiveIntensity: 0.25, flatShading: true });
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2;
    const r = GIVRE.lake + 6 + rnd() * (givreEdge(a) - GIVRE.lake - 10);
    const x = GIVRE.x + Math.cos(a) * r;
    const z = GIVRE.z + Math.sin(a) * r;
    if (!clearOf(x, z, 3.5)) continue;
    const s = 0.6 + rnd() * 1.3;
    const y = heightAt(x, z);
    if (i % 3 === 0) {
      // un cristal de glace
      const cr = new THREE.Mesh(new THREE.CylinderGeometry(0, 0.35 * s, 2.4 * s, 5), iceMat);
      cr.position.set(x, y + 1.1 * s, z);
      cr.rotation.set((rnd() - 0.5) * 0.4, rnd() * 6, (rnd() - 0.5) * 0.4);
      g.add(cr);
      colliders.addCircle(x, z, 0.4 * s);
      continue;
    }
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    rk.position.set(x, y + s * 0.35, z);
    rk.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    rk.scale.y = 0.7;
    rk.castShadow = true;
    g.add(rk);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(s * 0.75, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2.4), snowMat);
    cap.position.set(x, y + s * 0.62, z);
    cap.scale.y = 0.45;
    g.add(cap);
    colliders.addCircle(x, z, s * 0.8);
  }

  // ── le ponton de bois où se pose la montgolfière ──
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.3, 0.25, 12), new THREE.MeshStandardMaterial({ color: '#8a6a4a', roughness: 0.8 }));
  deck.position.set(GIVRE_LANDING.x, heightAt(GIVRE_LANDING.x, GIVRE_LANDING.z) + 0.1, GIVRE_LANDING.z);
  deck.receiveShadow = true;
  g.add(deck);

  // ── la neige qui tombe (autour de nous, quand on est là) ──
  const N = 1400;
  const flakesPos = new Float32Array(N * 3);
  const speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    flakesPos[i * 3] = (rnd() - 0.5) * 60;
    flakesPos[i * 3 + 1] = rnd() * 30;
    flakesPos[i * 3 + 2] = (rnd() - 0.5) * 60;
    speed[i] = 0.6 + rnd() * 0.9;
  }
  const flakesGeo = new THREE.BufferGeometry();
  flakesGeo.setAttribute('position', new THREE.BufferAttribute(flakesPos, 3));
  const flakes = new THREE.Points(flakesGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.85, depthWrite: false }));
  flakes.frustumCulled = false;
  g.add(flakes);

  // ── l'aurore boréale : des voiles qui ondulent au nord, la nuit ──
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.012 + uTime * 0.25) * 30.0 + sin(p.x * 0.031 - uTime * 0.4) * 12.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uNight;
      varying vec2 vUv;
      void main() {
        float band = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float rays = 0.55 + 0.45 * sin(vUv.x * 90.0 + uTime * 0.7) * sin(vUv.x * 37.0 - uTime * 0.3);
        vec3 col = mix(vec3(0.2, 1.0, 0.6), vec3(0.6, 0.35, 1.0), vUv.y);
        gl_FragColor = vec4(col, band * rays * 0.55 * uNight);
      }`,
  });
  const aurora = new THREE.Group();
  for (let k = 0; k < 2; k++) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(700, 90, 80, 1), auroraMat);
    sheet.position.set(GIVRE.x + (k - 0.5) * 120, 150 + k * 25, GIVRE.z - 260 - k * 70);
    sheet.rotation.y = (k - 0.5) * 0.3;
    aurora.add(sheet);
  }
  aurora.visible = false;
  g.add(aurora);

  return {
    group: g,
    update(time, dt, eye, night) {
      // la neige suit le regard (une boîte de 60 m autour), et retombe sans fin
      flakes.position.set(eye.x, 0, eye.z);
      const near = Math.hypot(eye.x - GIVRE.x, eye.z - GIVRE.z) < GIVRE.r + 40;
      flakes.visible = near;
      if (near) {
        for (let i = 0; i < N; i++) {
          let y = flakesPos[i * 3 + 1]! - speed[i]! * dt;
          if (y < GIVRE.y - 2) y += 30;
          flakesPos[i * 3 + 1] = y;
          flakesPos[i * 3] = flakesPos[i * 3]! + Math.sin(time * 0.7 + i) * dt * 0.3;
        }
        flakesGeo.attributes.position!.needsUpdate = true;
      }
      auroraMat.uniforms.uTime!.value = time;
      auroraMat.uniforms.uNight!.value = Math.max(0.25 + 0.75 * night, (0.45 + 0.55 * night) * glow);
      aurora.visible = near || night > 0.3 || glow > 0;
      // la lueur sous la glace, et ses ondes
      lakeMat.emissive.set(glow > 0 ? '#3f8fb0' : '#2e5a70');
      lakeMat.emissiveIntensity = 0.12 + glow * (0.35 + 0.15 * Math.sin(time * 1.7));
      waves.forEach((w, i) => {
        w.visible = glow > 0 && near;
        if (!w.visible) return;
        const u = ((time * 0.22 + i / 3) % 1 + 1) % 1;
        const r = 1 + u * (GIVRE.lake - 1);
        w.scale.set(r, 1, r);
        (w.material as THREE.MeshBasicMaterial).opacity = glow * 0.3 * Math.sin(u * Math.PI);
      });
    },
    setGlow(k) {
      glow = k;
    },
  };
}
