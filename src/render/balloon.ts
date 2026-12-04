import * as THREE from 'three';

/** Fuseaux de papier : bandes verticales crème, ocre et bleu passé, un liseré entre chaque. */
function paperTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  const colors = ['#f1e7d0', '#d9a24e', '#f1e7d0', '#8fb3c9'];
  const n = 16;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i % colors.length]!;
    g.fillRect((i / n) * 512, 0, 512 / n + 1, 128);
    g.fillStyle = 'rgba(90,70,50,0.35)';
    g.fillRect((i / n) * 512, 0, 2, 128);
  }
  // une couture horizontale, comme un ruban
  g.fillStyle = 'rgba(120,80,40,0.45)';
  g.fillRect(0, 84, 512, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/**
 * La montgolfière de papier : une enveloppe à fuseaux (un tour de profil), une nacelle d'osier,
 * des cordes, un brûleur dont la flamme vacille. On la vise et on clique pour partir.
 */
export class PaperBalloon {
  readonly group = new THREE.Group();
  /** la nacelle (à viser) */
  readonly pick: THREE.Mesh;
  private flame: THREE.Mesh;
  private flameMat: THREE.MeshBasicMaterial;
  private envelope: THREE.Mesh;
  private envMat: THREE.MeshStandardMaterial;
  private hovered = false;
  /** gonflée (1) ou à demi (0.6, posée) */
  private inflate = 1;
  /** brûleur : 0 veilleuse, 1 plein feu */
  burn = 0.2;

  constructor() {
    // le profil de l'enveloppe : une goutte renversée, la bouche en bas
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const a = t * Math.PI;
      const r = Math.sin(a) * (1 - 0.35 * (1 - t) * (1 - t)) * 2.6 + (t < 0.1 ? 0.5 * (1 - t / 0.1) : 0);
      prof.push(new THREE.Vector2(Math.max(0.45 * (1 - t), r), 1.6 + t * 5.2 - (t > 0.9 ? (t - 0.9) * 2 : 0)));
    }
    prof.push(new THREE.Vector2(0, 6.75));
    this.envMat = new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: 0.85, side: THREE.DoubleSide, emissive: '#000000' });
    this.envelope = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), this.envMat);
    this.envelope.castShadow = true;
    this.group.add(this.envelope);
    // la nacelle d'osier
    const wicker = new THREE.MeshStandardMaterial({ color: '#a77b4f', roughness: 0.9, emissive: '#000000' });
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), wicker);
    basket.position.y = -0.4;
    basket.castShadow = true;
    this.group.add(basket);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 1.18), new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 0.8 }));
    rim.position.y = 0.02;
    this.group.add(rim);
    // les cordes, des coins de la nacelle à la bouche de l'enveloppe
    const pts: THREE.Vector3[] = [];
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [0.55, 0.55], [-0.55, 0.55]] as const) {
      pts.push(new THREE.Vector3(x, 0.05, z), new THREE.Vector3(x * 1.3, 1.75, z * 1.3));
    }
    this.group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#4a3a2a' })));
    // le brûleur et sa flamme
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 10), new THREE.MeshStandardMaterial({ color: '#3a3532', metalness: 0.6, roughness: 0.4 }));
    burner.position.y = 1.0;
    this.group.add(burner);
    this.flameMat = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 10), this.flameMat);
    this.flame.position.y = 1.35;
    this.group.add(this.flame);
    // la zone à viser : la nacelle et le bas de l'enveloppe
    this.pick = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.4, 1.8), new THREE.MeshBasicMaterial({ visible: false }));
    this.pick.position.y = 0.9;
    this.pick.userData = { balloon: true };
    this.group.add(this.pick);
  }

  setHover(on: boolean): void {
    this.hovered = on;
  }

  /** gonflée (1) ou à demi affaissée (posée, sans voyageur) */
  setInflate(k: number): void {
    this.inflate = k;
  }

  update(time: number): void {
    const flick = 0.8 + 0.2 * Math.sin(time * 23) * Math.sin(time * 7.3);
    const b = this.burn;
    this.flame.scale.set(0.6 + b * 0.7, (0.4 + b * 1.6) * flick, 0.6 + b * 0.7);
    this.flameMat.opacity = 0.5 + 0.5 * b;
    // l'enveloppe respire un peu ; à demi gonflée, elle s'affaisse
    const k = this.inflate;
    this.envelope.scale.set(0.75 + 0.25 * k + 0.01 * Math.sin(time * 1.3), 0.55 + 0.45 * k, 0.75 + 0.25 * k + 0.01 * Math.sin(time * 1.3));
    // la lueur du brûleur dans le papier ; au survol, l'osier s'éclaire
    this.envMat.emissive.set('#ff9a3c').multiplyScalar(0.05 + 0.25 * b * flick);
    if (this.hovered) this.envMat.emissive.add(new THREE.Color('#3a2a10'));
  }
}
