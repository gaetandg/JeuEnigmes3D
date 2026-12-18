import * as THREE from 'three';
import { parsePuzzle } from '../core/light/index.ts';
import { ZONE1, ZONE1_TOWERS } from '../puzzles/zone1.ts';
import { PLAZA, SECRETS, SECRET_PLAGE, SECRET_VOILE_CELL, ATELIER, CLOITRE, PHARE, CADRAN, FINAL_PANELS, SHADOW_PANELS, FOLD_PANELS, GATES, GRAND_PLI, LIGHTHOUSE, PANELS, START, TOWERS, standPoint, towerCell, SKY, SKY_PANELS, GRAND_PLATEAU, LIFT, SKY_LIFT, SKY_ARRIVAL, skyEdge, CAVE, CAVE_ARRIVAL, CAVE_LIFT, DEEP_LIFT, ROOT_PANELS, RACINE_MERE, reqIds, reqMet, BUBBLE, BUBBLE_ARRIVAL, BUBBLE_LIFT, BEACH_STONE, VASE_PANELS, GRANDE_ECLUSE, ECHO, ECHO_ARRIVAL, ECHO_EXIT, ECHO_MODULES, ECHO_MOUTH, ECHO_OUTSIDE, OBS, OBS_ARRIVAL, OBS_EXIT, OBS_BALCONY, OBS_BALCONY_IN, GALLERY_DOOR, GALLERY_ARRIVAL, MOBILE_PANELS, GRAND_MOBILE, LIGHTHOUSE_DOOR, DOOR_OUTSIDE, GIVRE, FROST_PANELS, GRAND_LAC, GIVRE_LANDING, GIVRE_ARRIVAL, GALLERY_BALLOON, GALLERY_BACK } from '../world/layout.ts';
import { buildBubble } from '../world/bubble.ts';
import type { Bubble } from '../world/bubble.ts';
import { ZONE7, ZONE7_GRANDE } from '../puzzles/zone7.ts';
import { parseVases } from '../core/vases/index.ts';
import { VaseView } from '../render/vaseView.ts';
import type { Req } from '../world/layout.ts';
import { PIT, buildCave } from '../world/cave.ts';
import type { Cave } from '../world/cave.ts';
import { ZONE6, ZONE6_MERE } from '../puzzles/zone6.ts';
import { parseRoots } from '../core/roots/index.ts';
import { RootView } from '../render/rootView.ts';
import { BASIN, buildSkyIsland } from '../world/sky.ts';
import type { SkyIsland } from '../world/sky.ts';
import { ZONE5, ZONE5_GRAND } from '../puzzles/zone5.ts';
import { parseTilt } from '../core/tilt/index.ts';
import { TiltView } from '../render/tiltView.ts';
import { ZONE2, ZONE2_GRAND_PLI } from '../puzzles/zone2.ts';
import { parseFold } from '../core/fold/index.ts';
import { FoldView } from '../render/foldView.ts';
import { buildAtelier } from '../world/atelier.ts';
import { buildCloitre } from '../world/cloitre.ts';
import { buildGardenDecor } from '../world/decor.ts';
import { buildLife } from '../world/life.ts';
import { WIND } from '../render/wind.ts';
import { addPuzzleColliders } from '../world/puzzleColliders.ts';
import { ZONE3, ZONE3_CADRAN } from '../puzzles/zone3.ts';
import { parseShadow, startState } from '../core/shadow/index.ts';
import { ShadowView } from '../render/shadowView.ts';
import { ZONE4_FOLD, ZONE4_LIGHT } from '../puzzles/zone4.ts';
import { buildTerrain, heightAt, onGallery, setWalkBlocker, surfaceAt } from '../world/terrain.ts';
import { buildGates, buildLighthouse, buildPlaza, buildVegetation, buildWalls } from '../world/props.ts';
import type { GateView } from '../world/props.ts';
import { HORIZON, SUN_GLOW, ZENITH, buildLights, buildSky, buildWater } from '../render/environment.ts';
import { applyDaylight, buildStars } from '../render/daylight.ts';
import { Sparks } from '../render/sparks.ts';
import { GuideBeams } from '../render/guides.ts';
import { GoalRings } from '../render/goalRings.ts';
import { GamepadInput } from './gamepad.ts';
import { Shards } from '../render/shards.ts';
import { ISLAND_SECRET_IDS, SECRET_FOLD, SECRET_IDS, SECRET_LIGHT, SECRET_ROOTS, SECRET_SHADOW, SECRET_TILT } from '../puzzles/secrets.ts';
import type { Lights } from '../render/environment.ts';
import { LightPanel } from '../render/panelView.ts';
import { WorldLightPuzzle } from '../render/worldPuzzle.ts';
import type { PuzzleView } from '../render/puzzleView.ts';
import { Cables } from '../render/cables.ts';
import { Colliders, type CircleCollider } from './colliders.ts';
import { DesktopInput, EYE, Player } from './player.ts';
import { TouchInput } from './touch.ts';
import { Audio } from './audio.ts';
import type { Zone } from './audio.ts';
import type { MusicMode, MusicPlace } from './music.ts';
import { clearSave, loadSave, writeSave } from './progress.ts';
import type { Quality, SaveData, Settings } from './progress.ts';
import { Hud } from '../ui/hud.ts';
import { ENDING, NOTES } from '../world/lore.ts';
import { LoreNotes, NOTE_REACH } from '../render/notes.ts';
import { SeaAnswer } from '../render/ending.ts';
import type { CheatAction, CheatList, Cinematic } from '../ui/hud.ts';
import type { MapData, MapMark, MapZone, MarkState } from '../ui/map.ts';
import { prepareMap } from '../ui/map.ts';
import { buildMapTable } from '../world/mapTable.ts';
import { BOAT_AT, FAR_LIGHT, PaperBoat } from '../render/paperBoat.ts';
import { inputMode, setInputMode } from '../render/inputIcons.ts';
import { EchoCave, isEchoId } from './echoCave.ts';
import { MobileView } from '../render/mobileView.ts';
import { parseMobile } from '../core/mobile/index.ts';
import { ZONE8, ZONE8_GRAND } from '../puzzles/zone8.ts';
import { OBS_APEX_H, buildObservatory } from '../world/observatory.ts';
import { buildGivre } from '../world/givre.ts';
import type { GivreIsland } from '../world/givre.ts';
import { SlideView } from '../render/slideView.ts';
import { PaperBalloon } from '../render/balloon.ts';
import { parseSlide } from '../core/slide/index.ts';
import { ZONE9, ZONE9_GRAND } from '../puzzles/zone9.ts';
import { galleryY } from '../world/terrain.ts';
import type { Observatory } from '../world/observatory.ts';
import type { MapTable } from '../world/mapTable.ts';
import { ATLAS, ATLAS_ARRIVAL, ATLAS_CELL, ATLAS_PLAN, ATLAS_SCOPE, GRAND_ATLAS, STAR_PANELS } from '../world/layout.ts';
import { buildAtlas } from '../world/atlas.ts';
import type { AtlasIsland } from '../world/atlas.ts';
import { AtlasView } from '../render/atlasView.ts';
import { parseAtlas } from '../core/atlas/index.ts';
import { ZONE10, ZONE10_GRAND } from '../puzzles/zone10.ts';

const REACH = 5;
/** la carte d'ombre est refaite au moins une image sur trois */
const SHADOW_EVERY = 3;
/** on pousse la barque du 100 % depuis le bord de l'eau */
const BOAT_REACH = 7;
/** temps passé devant une énigme avant de pouvoir demander de l'aide (s) */
const HELP_READY = 45;
/** au-delà, la lanterne d'aide se met à palpiter doucement (une proposition, jamais imposée) */
const HELP_OFFER = 150;
/** délai entre deux demandes d'aide (s) : juste de quoi ne pas tout dérouler d'un appui maintenu */
const HELP_COOLDOWN = 1.5;

/** Qui alimente quoi : panneaux + énigmes d'environnement. */
const POWER: { id: string; requires: Req[] }[] = [...PANELS, TOWERS, ...FOLD_PANELS, GRAND_PLI, ...SHADOW_PANELS, CADRAN, ...FINAL_PANELS, ...SKY_PANELS, GRAND_PLATEAU, ...ROOT_PANELS, RACINE_MERE, ...VASE_PANELS, GRANDE_ECLUSE, ...MOBILE_PANELS, GRAND_MOBILE, ...FROST_PANELS, GRAND_LAC, ...STAR_PANELS, GRAND_ATLAS];
const SKY_IDS = [...SKY_PANELS.map((p) => p.id), GRAND_PLATEAU.id];
const ROOT_IDS = [...ROOT_PANELS.map((p) => p.id), RACINE_MERE.id];
/** les éclats cachés dans la suite (ils apparaissent avec leur lieu) */
const VASE_IDS = [...VASE_PANELS.map((p) => p.id), GRANDE_ECLUSE.id];
const MOBILE_IDS = [...MOBILE_PANELS.map((p) => p.id), GRAND_MOBILE.id];
/** une case du Grand Lac (m) */
const LAKE_CELL = 3;
const FROST_IDS = [...FROST_PANELS.map((p) => p.id), GRAND_LAC.id];
const STAR_IDS = [...STAR_PANELS.map((p) => p.id), GRAND_ATLAS.id];
/** la nuit de l'Atlas : une lune pâle, un ciel d'encre */
const NIGHT_SKY = new THREE.Color('#6f84d6');
const NIGHT_GROUND = new THREE.Color('#1c2035');
const NIGHT_FOG = new THREE.Color('#0b1030');
const NIGHT_ZENITH = new THREE.Color('#040716');
const NIGHT_MOON = new THREE.Color('#b4c3ff');
/** le voyage par la lunette (secondes) */
const STAR_TRIP = 6;
const smooth = THREE.MathUtils.smoothstep;
/** on vise la nacelle de la montgolfière d'un peu plus loin (elle est hors de la galerie) */
const BALLOON_REACH = 7.5;
/** le vol en montgolfière (secondes) */
const FLIGHT = 16;
/** la fin de l'Observatoire : quand on sort voir la montgolfière arriver (secondes) */
const REVEAL = 13.4;
const SKY_SECRET = 'eclat-nuages';
const CAVE_SECRET = 'eclat-alcove';

/** Au-dessus d'une énigme secrète : là flotte son éclat, et c'est de là qu'il s'envole. */
function secretLure(s: (typeof SECRETS)[number]): THREE.Vector3 {
  if (s.kind === 'world-light') {
    const x = SECRET_PLAGE.x0 + 2 * SECRET_PLAGE.dx;
    const z = SECRET_PLAGE.z0 + SECRET_PLAGE.dz;
    return new THREE.Vector3(x, heightAt(x, z) + 2.6, z);
  }
  const up = s.kind === 'fold-easel' ? 6.2 : s.kind === 'shadow' ? 2.5 : 2.0;
  return new THREE.Vector3(s.x, heightAt(s.x, s.z) + up, s.z);
}
/** de combien le phare s'enfonce dans la colline pendant la bascule (m) */
const SINK_DEPTH = 22;
/** lumière de la grotte : voûte violette, sol de terre, brume sombre */
const CAVE_SKY = new THREE.Color('#a497d6');
const CAVE_GROUND = new THREE.Color('#6a5040');
const CAVE_FOG = new THREE.Color('#141019');
/** sous l'océan : une lumière bleue qui vient d'en haut, une eau profonde tout autour */
const BUBBLE_SKY = new THREE.Color('#8adfff');
const BUBBLE_GROUND = new THREE.Color('#355f68');
const BUBBLE_FOG = new THREE.Color('#0d3a55');

/** Les énigmes qui donnent chacune un quart de lumière au phare. */
/** dernière énigme : elle rallume le phare */
const FINAL_ID = 'f6';
const BEACON_STEPS = ['tours', 'grand-pli', 'cadran', FINAL_ID];

const LURE_GEO = new THREE.OctahedronGeometry(0.17, 0);
const LURE_MAT = new THREE.MeshStandardMaterial({ color: '#fbf6ff', emissive: '#d9c8ff', emissiveIntensity: 1.1, flatShading: true, roughness: 0.2 });

/** Mode test : lieux où se téléporter d'un coup, sans rien changer à la progression. */
const PLACES: { id: string; label: string; x: number; z: number; yaw: number; needs?: 'sky' | 'deep' | 'bubble' }[] = [
  { id: 'plage', label: 'La plage (départ)', x: START.x, z: START.z, yaw: START.yaw },
  { id: 'place', label: 'La place du jardin', x: PLAZA.x, z: PLAZA.z + 12, yaw: 0 },
  { id: 'tours', label: 'Le belvédère des Tours-Miroirs', x: 4, z: 1, yaw: 0 },
  { id: 'atelier', label: "L'Atelier de Papier", x: ATELIER.x, z: ATELIER.z + 10.5, yaw: 0 },
  { id: 'cloitre', label: 'Le Cloître des Ombres', x: CADRAN.x - 7, z: CADRAN.z + 10, yaw: -0.6 },
  { id: 'phare', label: 'Le pied du phare', x: LIGHTHOUSE.x + 8, z: LIGHTHOUSE.z + 17, yaw: 0.44 },
  { id: 'ciel', label: "L'Île du Ciel (une fois montée)", x: SKY_ARRIVAL.x, z: SKY_ARRIVAL.z, yaw: SKY_ARRIVAL.yaw, needs: 'sky' },
  { id: 'grotte', label: 'La grotte des Racines', x: CAVE_ARRIVAL.x, z: CAVE_ARRIVAL.z, yaw: CAVE_ARRIVAL.yaw, needs: 'deep' },
  { id: 'bulle', label: 'La Bulle, au fond de l\'océan', x: BUBBLE_ARRIVAL.x, z: BUBBLE_ARRIVAL.z, yaw: BUBBLE_ARRIVAL.yaw, needs: 'bubble' },
  { id: 'porte-phare', label: 'La porte du phare (ouverte après la Bulle)', x: DOOR_OUTSIDE.x, z: DOOR_OUTSIDE.z, yaw: DOOR_OUTSIDE.yaw + Math.PI },
  { id: 'observatoire', label: "L'Observatoire, en haut du phare", x: OBS_ARRIVAL.x, z: OBS_ARRIVAL.z, yaw: OBS_ARRIVAL.yaw },
  { id: 'galerie', label: 'La galerie du phare (la montgolfière)', x: GALLERY_BACK.x, z: GALLERY_BACK.z, yaw: GALLERY_BACK.yaw },
  { id: 'givre', label: 'Le Lac de Givre', x: GIVRE_ARRIVAL.x, z: GIVRE_ARRIVAL.z, yaw: GIVRE_ARRIVAL.yaw },
  { id: 'atlas', label: "L'Atlas des étoiles (par la lunette)", x: ATLAS_ARRIVAL.x, z: ATLAS_ARRIVAL.z, yaw: ATLAS_ARRIVAL.yaw },
  { id: 'echos-entree', label: "L'entrée de la Grotte des Échos (côte ouest)", x: ECHO_OUTSIDE.x - 2, z: ECHO_OUTSIDE.z, yaw: -Math.PI / 2 },
  { id: 'echos', label: 'La Grotte des Échos', x: ECHO_ARRIVAL.x, z: ECHO_ARRIVAL.z, yaw: ECHO_ARRIVAL.yaw },
];

/** Liens dessinés au sol (câbles lumineux). */
function cableLinks(): { from: string; ax: number; az: number; bx: number; bz: number }[] {
  const towerSrc = towerCell(0, 2);
  const towerCrystal = towerCell(3, 0);
  const outPos = new Map<string, { x: number; z: number }>([
    ...PANELS.map((p) => [p.id, p] as const),
    ...FOLD_PANELS.map((p) => [p.id, p] as const),
    ...SHADOW_PANELS.map((p) => [p.id, p] as const),
    ...FINAL_PANELS.map((p) => [p.id, p] as const),
    [TOWERS.id, towerCrystal],
    [GRAND_PLI.id, GRAND_PLI],
    [CADRAN.id, CADRAN],
  ]);
  const inPos = new Map<string, { x: number; z: number }>([
    ...outPos,
    [TOWERS.id, { x: towerSrc.x + 1.5, z: towerSrc.z }],
  ]);
  const links: { from: string; ax: number; az: number; bx: number; bz: number }[] = [];
  const targets: { id: string; requires: Req[]; pos: { x: number; z: number } | undefined }[] = [
    ...POWER.map((p) => ({ id: p.id, requires: p.requires, pos: inPos.get(p.id) })),
    ...GATES.map((g) => ({ id: g.id, requires: g.requires, pos: { x: g.x, z: g.z } })),
  ];
  for (const t of targets) {
    const to = t.pos;
    // une condition « l'une ou l'autre » : un câble depuis chacune (la première allumée suffit)
    for (const r of reqIds(t.requires)) {
      const from = outPos.get(r);
      if (from && to) links.push({ from: r, ax: from.x, az: from.z, bx: to.x, bz: to.z });
    }
  }
  return links;
}

export interface GameOptions {
  canvas: HTMLCanvasElement;
  ui: HTMLElement;
  /** mode test : pas d'écran titre, pas de verrouillage du pointeur */
  test: boolean;
}

export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly colliders = new Colliders();
  readonly player: Player;
  readonly panels = new Map<string, PuzzleView>();
  readonly gates = new Map<string, GateView & { open: number; opening: boolean }>();
  readonly audio = new Audio();
  readonly cables = new Cables(cableLinks());
  readonly save: SaveData;
  private lights: Lights;
  private water: ReturnType<typeof buildWater>;
  private input: DesktopInput | null = null;
  private hud: Hud | null = null;
  private raycaster = new THREE.Raycaster();
  private hovered: { panel: PuzzleView; k: number } | null = null;
  private timer = new THREE.Timer();
  private time = 0;
  private saveTimer = 0;
  /** le joueur est en jeu (menus fermés) — vrai aussi sur mobile, sans verrouillage du pointeur */
  private playing = false;
  /** aides discrètes : temps passé (s) près de chaque énigme non résolue */
  private stuck = new Map<string, number>();
  private stuckClock = 0;
  hintsOn = true;
  private anchors = new Map<string, THREE.Vector3[]>();
  private plazaCrystal: THREE.Mesh;
  readonly lighthouseLamp: THREE.Mesh;
  /** rais de lumière vers le phare, un par zone terminée */
  private shafts: { id: string; mesh: THREE.Mesh; on: number }[] = [];
  private atelierUpdate: (t: number) => void = () => undefined;
  private decorUpdate: (t: number) => void = () => undefined;
  private lifeUpdate: (t: number, dt: number) => void = () => undefined;
  /** heure du jour : 0 (après-midi) → 4 (crépuscule), suit la progression */
  private day = 0;
  private dayTarget = 0;
  private stars: THREE.Points;
  readonly sparks = new Sparks();
  readonly guides = new GuideBeams();
  guidesOn = true;
  private gamepad: GamepadInput | null = null;
  private shards!: Shards;
  private glintClock = 0;
  private refreshEnv: () => void;
  /** séquence de fin (caméra qui s'élève au-dessus de l'île) */
  private cinematic: { t: number; a0: number } | null = null;
  private beacon: THREE.Group;
  /** la partie est terminée (phare rallumé) */
  ended = false;
  frames = 0;
  lastDrawCalls = 0;
  running = false;
  /** caméra imposée (vues d'ensemble des tests) */
  cameraOverride: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

  constructor(private opts: GameOptions) {
    const { canvas } = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    // tone mapping « neutre » : garde la saturation des rayons colorés
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // la carte d'ombre n'est pas refaite à chaque image (voir SHADOW_EVERY)
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 1500);
    // aux vases, gauche et droite se comptent depuis le regard du joueur
    VaseView.viewer = this.camera;
    this.scene.fog = new THREE.Fog(HORIZON, 90, 420);
    this.scene.background = HORIZON.clone();

    // ciel + reflets d'environnement
    const sky = buildSky();
    this.skyDome = sky;
    this.scene.add(sky);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.add(buildSky());
    let envRT = pmrem.fromScene(envScene, 0.02);
    this.scene.environment = envRT.texture;
    this.refreshEnv = () => {
      // libérer l'ancienne cible de rendu (sinon chaque crépuscule en laisse une)
      const next = pmrem.fromScene(envScene, 0.02);
      this.scene.environment = next.texture;
      envRT.dispose();
      envRT = next;
    };
    this.stars = buildStars();
    this.scene.add(this.stars);
    this.scene.add(this.sparks.points);
    this.scene.add(this.guides.mesh);
    this.scene.add(this.goalRings.group);
    this.scene.environmentIntensity = 0.6;

    this.lights = buildLights(this.scene);
    const terrain = buildTerrain();
    this.water = buildWater(terrain.shore);
    this.scene.add(this.water.mesh);
    this.scene.add(terrain.mesh);
    this.scene.add(buildVegetation(this.colliders));
    const decor = buildGardenDecor(this.colliders);
    this.decorUpdate = decor.update;
    this.scene.add(decor.group);
    const life = buildLife(decor.beds);
    this.lifeUpdate = life.update;
    this.scene.add(life.group);
    this.scene.add(buildWalls(this.colliders));
    const plaza = buildPlaza(this.colliders);
    this.plazaCrystal = plaza.crystal;
    this.scene.add(plaza.group);
    // la carte du gardien : une table d'orientation qui sort du sol quand le jardin est fini
    this.mapTable = buildMapTable(this.colliders);
    this.scene.add(this.mapTable.group);
    const lh = buildLighthouse(this.colliders);
    this.lighthouseLamp = lh.lamp;
    this.setLighthouseDoor = lh.setDoor;
    this.lighthouse = lh.group;
    this.lighthouseY = lh.group.position.y;
    this.scene.add(lh.group);
    this.scene.add(this.cables.group);

    this.save = loadSave();
    for (const gv of buildGates(this.colliders, (id) => (this.gates.get(id)?.open ?? 0) > 0.6)) {
      this.gates.set(gv.id, { ...gv, open: 0, opening: false });
      this.scene.add(gv.group);
    }

    // panneaux
    for (const spot of PANELS) {
      const def = ZONE1.find((d) => d.id === spot.id);
      if (!def) throw new Error(`énigme ${spot.id} introuvable`);
      const panel = new LightPanel(parsePuzzle(def), spot);
      panel.onSolved = () => this.onPanelSolved(panel);
      panel.onCrystal = (c) => this.audio.crystal(c);
      this.panels.set(spot.id, panel);
      this.scene.add(panel.group);
    }
    addPuzzleColliders(this.colliders);
    const towers = new WorldLightPuzzle(parsePuzzle(ZONE1_TOWERS), this.colliders);
    towers.onSolved = () => this.onPanelSolved(towers);
    this.panels.set(TOWERS.id, towers);
    this.scene.add(towers.group);

    // zone 2 : l'Atelier de Papier
    const atelier = buildAtelier(this.colliders);
    this.atelierUpdate = atelier.update;
    this.scene.add(atelier.group);
    for (const spot of FOLD_PANELS) {
      const def = ZONE2.find((d) => d.id === spot.id)!;
      const view = new FoldView(parseFold(def), { x: spot.x, z: spot.z, yaw: spot.yaw, cell: 0.36, kind: 'desk' });
      this.addFoldView(view);
    }
    const grand = new FoldView(parseFold(ZONE2_GRAND_PLI), { x: GRAND_PLI.x, z: GRAND_PLI.z, yaw: GRAND_PLI.yaw, cell: GRAND_PLI.cell, kind: 'easel' });
    this.addFoldView(grand);

    // zone 3 : le Cloître des Ombres
    this.scene.add(buildCloitre(this.colliders));
    for (const spot of SHADOW_PANELS) {
      const def = ZONE3.find((d) => d.id === spot.id)!;
      const view = new ShadowView(parseShadow(def), { x: spot.x, z: spot.z, yaw: spot.yaw, voxel: 0.2, stageY: 0.8 }, startState(def));
      this.addShadowView(view);
    }
    {
      const cad = new ShadowView(parseShadow(ZONE3_CADRAN), { x: CADRAN.x, z: CADRAN.z, yaw: CADRAN.yaw, voxel: CADRAN.voxel, stageY: 0.5 }, startState(ZONE3_CADRAN));
      this.addShadowView(cad);
    }

    // zone 4 : le pied du phare
    for (const spot of FINAL_PANELS) {
      if (spot.kind === 'light') {
        const def = ZONE4_LIGHT.find((d) => d.id === spot.id)!;
        const panel = new LightPanel(parsePuzzle(def), spot);
        panel.onSolved = () => this.onPanelSolved(panel);
        panel.onCrystal = (c) => this.audio.crystal(c);
        this.panels.set(spot.id, panel);
        this.scene.add(panel.group);
      } else {
        const def = ZONE4_FOLD.find((d) => d.id === spot.id)!;
        this.addFoldView(new FoldView(parseFold(def), { x: spot.x, z: spot.z, yaw: spot.yaw, cell: 0.34, kind: 'desk' }));
      }
    }
    // les Éclats : énigmes secrètes, allumées dès le départ, sans câble ni guide
    for (const s of SECRETS) {
      let view: PuzzleView;
      if (s.kind === 'world-light') {
        view = new WorldLightPuzzle(parsePuzzle(SECRET_LIGHT.find((d) => d.id === s.id)!), this.colliders, SECRET_PLAGE);
      } else if (s.kind === 'light') {
        const panel = new LightPanel(parsePuzzle(SECRET_LIGHT.find((d) => d.id === s.id)!), s);
        panel.onCrystal = (c) => this.audio.crystal(c);
        view = panel;
      } else if (s.kind === 'shadow') {
        const def = SECRET_SHADOW.find((d) => d.id === s.id)!;
        const sv = new ShadowView(parseShadow(def), { x: s.x, z: s.z, yaw: s.yaw, voxel: 0.2, stageY: 0.8 }, startState(def));
        sv.onTurn = () => this.audio.click();
        view = sv;
      } else if (s.kind === 'tilt') {
        const tv = new TiltView(parseTilt(SECRET_TILT.find((d) => d.id === s.id)!), { x: s.x, z: s.z, yaw: s.yaw, cell: 0.24, kind: 'table' });
        tv.onRoll = (dur) => this.audio.roll(dur);
        tv.onLand = (end) => (end === 'home' ? this.audio.home() : end === 'pit' ? this.audio.pit() : this.audio.bump());
        tv.onFail = () => this.audio.denied();
        view = tv;
      } else if (s.kind === 'roots') {
        const { puzzle, start } = parseRoots(SECRET_ROOTS.find((d) => d.id === s.id)!);
        const rv = new RootView(puzzle, { x: s.x, z: s.z, yaw: s.yaw, cell: 0.2, kind: 'lectern' }, start);
        rv.onCrystal = (n) => this.audio.crystal(((n - 1) % 7) + 1);
        view = rv;
      } else {
        const def = SECRET_FOLD.find((d) => d.id === s.id)!;
        const fv = new FoldView(parseFold(def), s.kind === 'fold-easel'
          ? { x: s.x, z: s.z, yaw: s.yaw, cell: SECRET_VOILE_CELL, kind: 'easel' }
          : { x: s.x, z: s.z, yaw: s.yaw, cell: 0.34, kind: 'desk' });
        fv.onFoldSound = () => this.audio.fold();
        fv.onFailSound = () => this.audio.denied();
        view = fv;
      }
      view.onSolved = () => this.onPanelSolved(view);
      view.setPowered(true);
      this.panels.set(view.id, view);
      this.scene.add(view.group);
      // un petit éclat flotte au-dessus tant qu'elle n'est pas résolue : « il y a quelque chose ici »
      const lure = new THREE.Mesh(LURE_GEO, LURE_MAT);
      lure.position.copy(secretLure(s));
      lure.scale.y = 1.6;
      this.scene.add(lure);
      this.lures.push({ id: s.id, mesh: lure, y0: lure.position.y });
    }

    // faisceau tournant du phare (fin du jeu)
    this.beacon = new THREE.Group();
    this.beacon.position.set(LIGHTHOUSE.x, heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z) + 28.6, LIGHTHOUSE.z);
    for (const s of [1, -1]) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(9, 140, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: '#fff4c8', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      );
      cone.rotation.z = (s * Math.PI) / 2;
      cone.position.x = s * 70;
      cone.rotation.y = 0;
      this.beacon.add(cone);
    }
    this.beacon.visible = false;
    this.beaconY = this.beacon.position.y;
    this.scene.add(this.beacon);
    // la position du faisceau elle-même (pas une copie) : les éclats suivent le phare s'il s'enfonce
    this.shards = new Shards(this.beacon.position, SECRET_IDS.length);
    this.scene.add(this.shards.group);
    // le récit : les billets du gardien, et la réponse de la mer à la fin
    this.notes = new LoreNotes(NOTES.filter((n) => !['ciel', 'racines', 'bulle', 'observatoire', 'givre', 'atlas'].includes(n.zone)), this.save.notes ?? []);
    this.skyNotes = new LoreNotes(NOTES.filter((n) => n.zone === 'ciel'), this.save.notes ?? []);
    this.scene.add(this.skyNotes.group);
    // la suite : l'Île du Ciel, qui dort sous la mer jusqu'à la transformation
    this.sky = buildSkyIsland(this.colliders);
    this.scene.add(this.sky.group);
    for (const spot of SKY_PANELS) {
      const def = ZONE5.find((d) => d.id === spot.id)!;
      this.addTiltView(new TiltView(parseTilt(def), { x: spot.x, z: spot.z, yaw: spot.yaw, cell: 0.24, kind: 'table' }));
      this.colliders.addCircle(spot.x, spot.z, 0.75);
    }
    {
      // au fond du bassin (l'île pose elle-même la barrière autour)
      const grand = new TiltView(parseTilt(ZONE5_GRAND), { x: GRAND_PLATEAU.x, z: GRAND_PLATEAU.z, yaw: GRAND_PLATEAU.yaw, cell: GRAND_PLATEAU.cell, kind: 'plaza', sink: BASIN.depth });
      this.addTiltView(grand);
    }
    this.setSkyRisen(!!this.save.sky);
    // la suite de la suite : la grotte des Racines, sous la mer, où l'on tombe après la bascule
    this.cave = buildCave(this.colliders);
    this.scene.add(this.cave.group);
    // une seule lampe chaude au-dessus de la fosse ; dehors, elle n'existe pas pour le rendu (sinon
    // chaque pixel de l'île la calculerait). On n'entre et ne sort de la grotte que pendant un fondu
    // au noir : le changement de nombre de lumières (recompilation des matériaux) ne se voit pas.
    this.caveLight = new THREE.PointLight('#ffc98a', 0, 75, 1.5);
    this.caveLight.visible = false;
    this.caveLight.position.set(CAVE.x, CAVE.y + 7, CAVE.z);
    this.scene.add(this.caveLight);
    for (const spot of ROOT_PANELS) {
      const { puzzle, start } = parseRoots(ZONE6.find((d) => d.id === spot.id)!);
      this.addRootView(new RootView(puzzle, { x: spot.x, z: spot.z, yaw: spot.yaw, cell: 0.2, kind: 'lectern' }, start));
      this.colliders.addCircle(spot.x, spot.z, 0.6);
    }
    {
      const { puzzle, start } = parseRoots(ZONE6_MERE);
      this.addRootView(new RootView(puzzle, { x: RACINE_MERE.x, z: RACINE_MERE.z, yaw: RACINE_MERE.yaw, cell: RACINE_MERE.cell, kind: 'pit', sink: PIT.depth }, start));
    }
    this.caveNotes = new LoreNotes(NOTES.filter((n) => n.zone === 'racines'), this.save.notes ?? []);
    this.scene.add(this.caveNotes.group);
    // et plus loin encore : la Bulle, au fond de l'océan, sous la lumière qui répondait au large
    this.bubble = buildBubble(this.colliders);
    this.scene.add(this.bubble.group);
    for (const spot of VASE_PANELS) {
      const def = ZONE7.find((d) => d.id === spot.id)!;
      this.addVaseView(new VaseView(parseVases(def), { x: spot.x, z: spot.z, yaw: spot.yaw, unit: 0.11, kind: 'station' }));
      this.colliders.addCircle(spot.x, spot.z, 0.9);
    }
    this.addVaseView(new VaseView(parseVases(ZONE7_GRANDE), { x: GRANDE_ECLUSE.x, z: GRANDE_ECLUSE.z, yaw: GRANDE_ECLUSE.yaw, unit: GRANDE_ECLUSE.unit, kind: 'grand' }));
    this.colliders.addCircle(GRANDE_ECLUSE.x, GRANDE_ECLUSE.z, 6.5);
    this.bubbleNotes = new LoreNotes(NOTES.filter((n) => n.zone === 'bulle'), this.save.notes ?? []);
    this.scene.add(this.bubbleNotes.group);
    // et tout en haut du phare : l'Observatoire du gardien, ses mobiles
    this.observatory = buildObservatory(this.colliders);
    this.scene.add(this.observatory.group);
    for (const spot of MOBILE_PANELS) {
      const def = ZONE8.find((d) => d.id === spot.id)!;
      this.addMobileView(new MobileView(parseMobile(def), { x: spot.x, z: spot.z, yaw: spot.yaw, unit: 0.2, top: 2.15, drop: 0.55, kind: 'station' }));
      this.colliders.addCircle(spot.x, spot.z, 0.75);
    }
    this.addMobileView(new MobileView(parseMobile(ZONE8_GRAND), { x: GRAND_MOBILE.x, z: GRAND_MOBILE.z, yaw: GRAND_MOBILE.yaw, unit: 0.42, top: 7.2, drop: 1.25, kind: 'grand', ceiling: OBS_APEX_H }));
    this.colliders.addCircle(GRAND_MOBILE.x, GRAND_MOBILE.z + 3.2, 0.5);
    // le Lac de Givre : l'île gelée du nord, ses tables de glisse, et la montgolfière qui y mène
    this.givre = buildGivre(this.colliders);
    this.scene.add(this.givre.group);
    for (const spot of FROST_PANELS) {
      const def = ZONE9.find((d) => d.id === spot.id)!;
      this.addSlideView(new SlideView(parseSlide(def), { x: spot.x, z: spot.z, yaw: spot.yaw, cell: 0.3 }));
    }
    // le Grand Lac : de gros blocs à même la glace, qu'on pousse à pied
    this.lake = new SlideView(parseSlide(ZONE9_GRAND), { x: GRAND_LAC.x, z: GRAND_LAC.z, yaw: GRAND_LAC.yaw, cell: LAKE_CELL, kind: 'lake' });
    this.addSlideView(this.lake);
    SlideView.viewer = this.camera;
    const obstacles = this.lake.obstacles();
    for (const c of obstacles.circles) this.colliders.addCircle(c.x, c.z, c.r);
    for (const sg of obstacles.segments) this.colliders.addSegment({ ...sg, r: 0.25 });
    this.lakeBlocks = Array.from({ length: this.lake.stoneCount }, () => this.colliders.addCircle(0, 0, LAKE_CELL * 0.4));
    // pas de baignade dans les trous d'eau, ni sur la glace qui a cédé
    setWalkBlocker((x, z) => Math.abs(x - GRAND_LAC.x) < 12 && Math.abs(z - GRAND_LAC.z) < 12 && this.lake.waterAt(x, z));
    this.scene.add(this.balloon.group);
    this.obsNotes = new LoreNotes(NOTES.filter((n) => n.zone === 'observatoire'), this.save.notes ?? []);
    this.scene.add(this.obsNotes.group);
    this.givreNotes = new LoreNotes(NOTES.filter((n) => n.zone === 'givre'), this.save.notes ?? []);
    this.scene.add(this.givreNotes.group);
    // l'Atlas des étoiles : l'île de nuit, ses pupitres, et le Grand Atlas à même la place
    const charts = ZONE10.map((d) => parseAtlas(d));
    this.atlas = buildAtlas(this.colliders, [...charts, parseAtlas(ZONE10_GRAND)]);
    this.scene.add(this.atlas.group);
    STAR_PANELS.forEach((spot, i) => {
      this.addAtlasView(new AtlasView(charts[i]!, { x: spot.x, z: spot.z, yaw: spot.yaw, cell: 0.3 }));
      this.colliders.addCircle(spot.x, spot.z, 0.45);
    });
    this.grandAtlas = new AtlasView(parseAtlas(ZONE10_GRAND), { x: GRAND_ATLAS.x, z: GRAND_ATLAS.z, yaw: GRAND_ATLAS.yaw, cell: ATLAS_CELL, kind: 'ground', y: ATLAS.y });
    this.addAtlasView(this.grandAtlas);
    for (const c of this.grandAtlas.obstacles()) this.colliders.addCircle(c.x, c.z, c.r);
    // son plan, en petit, au bord de la place : on y lit tout le tracé d'un coup d'œil
    this.atlasPlan = new AtlasView(parseAtlas(ZONE10_GRAND), { x: ATLAS_PLAN.x, z: ATLAS_PLAN.z, yaw: 0, cell: 0.26 });
    this.scene.add(this.atlasPlan.group);
    this.colliders.addCircle(ATLAS_PLAN.x, ATLAS_PLAN.z, 0.45);
    this.atlasNotes = new LoreNotes(NOTES.filter((n) => n.zone === 'atlas'), this.save.notes ?? []);
    this.scene.add(this.atlasNotes.group);
    this.scene.add(this.notes.group);
    for (const n of NOTES) this.colliders.addCircle(n.x, n.z, 0.3);
    this.answer = new SeaAnswer();
    this.scene.add(this.answer.group);
    this.scene.add(this.boat.group);
    // la Grotte des Échos : des énigmes sans fin, une alcôve par langage maîtrisé
    this.echo = new EchoCave({
      addView: (v) => this.registerView(v),
      removeView: (id) => this.unregisterView(id),
      isSolved: (id) => this.isSolved(id),
      celebrate: (v) => {
        const at = v.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.4, 0));
        this.sparks.burst(at, new THREE.Color('#d9c8ff'), 90, 1);
        this.audio.solved();
        navigator.vibrate?.([30, 50, 70]);
      },
      chime: (v) => {
        // la nouvelle énigme se forme dans une poussière d'étincelles
        const at = v.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.1, 0));
        this.sparks.burst(at, new THREE.Color('#bfa8ff'), 40, 0.7);
        this.audio.power();
      },
      eye: () => this.camera.position.clone(),
      planted: (at, color) => {
        this.sparks.burst(at, new THREE.Color(color), 28, 0.45);
        this.audio.plant();
      },
      persist: () => this.persist(),
    }, (this.save.echo ??= { counts: {}, tiers: {} }), this.colliders);
    this.scene.add(this.echo.world.outside, this.echo.world.interior);
    this.echo.world.interior.visible = false; // dessinée seulement de près

    // rais de lumière jusqu'au phare (visibles une fois chaque zone finie)
    const crystal = towerCell(3, 0);
    this.addShaft(TOWERS.id, new THREE.Vector3(crystal.x, heightAt(crystal.x, crystal.z) + TOWERS.beamY + 0.3, crystal.z), '#ff8de6');
    this.addShaft(CADRAN.id, new THREE.Vector3(CADRAN.x, heightAt(CADRAN.x, CADRAN.z) + 4.5, CADRAN.z), '#8ad7ff');
    this.addShaft(GRAND_PLI.id, new THREE.Vector3(GRAND_PLI.x, heightAt(GRAND_PLI.x, GRAND_PLI.z) + 8.5, GRAND_PLI.z - 2), '#ffd98a');

    this.player = new Player(this.camera, this.colliders);
    this.player.onStep = () => this.audio.step(surfaceAt(this.player.position.x, this.player.position.z));
    this.restore();
    this.applyDeep();
    this.echo.refreshUnlocks();
    this.snapCave = true;

    window.addEventListener('resize', () => this.resize());

    if (!opts.test) {
      this.setupInput();
      prepareMap(); // le relief de la carte, calculé quand le jeu ne fait rien
    }
    // en test (rendu logiciel lent) : ombres plus légères
    if (opts.test) this.lights.sun.shadow.mapSize.set(1024, 1024);
  }

  private addShaft(id: string, a: THREE.Vector3, color: string): void {
    const b = new THREE.Vector3(LIGHTHOUSE.x, heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z) + 28.6, LIGHTHOUSE.z);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, a.distanceTo(b), 8, 1, true),
      new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    mesh.visible = false;
    this.scene.add(mesh);
    this.shafts.push({ id, mesh, on: 0 });
  }

  /** Positions de référence d'une énigme (pour savoir si le joueur est devant). */
  private anchorsOf(p: PuzzleView): THREE.Vector3[] {
    let a = this.anchors.get(p.id);
    if (!a) {
      p.group.updateMatrixWorld(true);
      a = p instanceof WorldLightPuzzle ? p.pickables.map((m) => m.getWorldPosition(new THREE.Vector3())) : [p.group.position.clone()];
      // le Grand Lac est vaste : on y est dès qu'on marche sur la glace
      if (p instanceof SlideView && p.lake) for (const dx of [-7, 0, 7]) for (const dz of [-7, 0, 7]) if (dx || dz) a.push(p.group.position.clone().add(new THREE.Vector3(dx, 0, dz)));
      // le Grand Atlas couvre toute la place : on y est dès qu'on est près d'une pierre
      if (p instanceof AtlasView && p.ground) a = Array.from({ length: p.starCount }, (_, i) => p.starWorld(i));
      this.anchors.set(p.id, a);
    }
    return a;
  }

  /** Le lieu, pour les morceaux : comme les zones, plus l'Observatoire et la Grotte des Échos. */
  private musicPlaceAt(x: number, z: number): MusicPlace {
    if (Math.hypot(x - ATLAS.x, z - ATLAS.z) < ATLAS.r + 60 && this.player.position.y > ATLAS.y - 60) return 'atlas';
    if (Math.hypot(x - GIVRE.x, z - GIVRE.z) < GIVRE.r + 60) return 'givre';
    if (Math.hypot(x - OBS.x, z - OBS.z) < OBS.r + 15) return 'observatoire';
    if (Math.hypot(x - ECHO.x, z - ECHO.z) < ECHO.r + 15) return 'echos';
    return this.zoneAt(x, z);
  }

  /** a-t-on déjà commencé à jouer ? (avant : l'écran titre a son morceau) */
  private everStarted = false;
  /** depuis combien de temps le menu est ouvert (le morceau du menu ne vient qu'après 2 s) */
  private menuFor = 0;
  private musicClock = 0;

  /** Quel morceau : la fin pendant les grandes séquences, le menu, ou le lieu où l'on est. */
  private updateMusic(dt: number): void {
    const menu = !!this.hud?.menuOpen;
    this.menuFor = menu ? this.menuFor + dt : 0;
    const ending = !!(this.cinematic || this.finale || this.rootsEnd || this.obsEnd || this.givreEnd || this.atlasEnd || this.depart) || !!this.hud?.endingOpen;
    const pos = this.player.position;
    const place: MusicPlace = ending ? 'fin' : menu && (!this.everStarted || this.menuFor > 2) ? 'titre' : this.musicPlaceAt(pos.x, pos.z);
    this.audio.setMusicPlace(place);
    // les autres grands moments (l'île qui monte, la plongée…) : la musique en retrait
    this.audio.setMusicDuck(this.busy && !ending ? 0.4 : 1);
  }

  /** Zone où se trouve le joueur (pour la musique). */
  private zoneAt(x: number, z: number): Zone {
    if (Math.hypot(x - ATLAS.x, z - ATLAS.z) < ATLAS.r + 60 && this.player.position.y > ATLAS.y - 60) return 'atlas';
    if (Math.hypot(x - GIVRE.x, z - GIVRE.z) < GIVRE.r + 60) return 'givre';
    if (Math.hypot(x - BUBBLE.x, z - BUBBLE.z) < BUBBLE.r + 30) return 'bulle';
    if (Math.hypot(x - CAVE.x, z - CAVE.z) < CAVE.r + 15) return 'racines';
    // l'Observatoire : la voix du phare
    if (Math.hypot(x - OBS.x, z - OBS.z) < OBS.r + 15) return 'phare';
    // la Grotte des Échos : la voix des grottes
    if (Math.hypot(x - ECHO.x, z - ECHO.z) < ECHO.r + 15) return 'racines';
    if (Math.hypot(x - SKY.x, z - SKY.z) < SKY.r + 10) return 'ciel';
    if (Math.hypot(x - ATELIER.x, z - ATELIER.z) < ATELIER.r + 15) return 'atelier';
    if (Math.abs(x - CLOITRE.x) < CLOITRE.half + 12 && Math.abs(z - CLOITRE.z) < CLOITRE.half + 12) return 'cloitre';
    if (Math.hypot(x - PHARE.x, z - PHARE.z) < PHARE.r + 12) return 'phare';
    return 'jardin';
  }

  private updateGuides(): void {
    const pos = this.player.position;
    const pts: THREE.Vector3[] = [];
    for (const p of this.panels.values()) {
      if (!p.powered || p.solved || SECRET_IDS.includes(p.id) || isEchoId(p.id) || !p.group.visible) continue;
      const a = this.anchorsOf(p)[0]!;
      if (Math.hypot(a.x - pos.x, a.z - pos.z) < 9) continue;
      pts.push(new THREE.Vector3(a.x, heightAt(a.x, a.z) + 2.2, a.z));
    }
    this.guides.set(pts);
  }

  private updateStuck(dt: number): void {
    const pos = this.player.position;
    this.audio.setZone(this.zoneAt(pos.x, pos.z));
    this.updateGuides();
    if (!this.hintsOn || !this.playing || this.busy) {
      this.hud?.setHelp('none');
      return;
    }
    for (const p of this.panels.values()) {
      if (!p.powered || p.solved) continue;
      const near = this.anchorsOf(p).some((a) => Math.hypot(a.x - pos.x, a.z - pos.z) < p.reach + 2.5);
      if (near) this.stuck.set(p.id, (this.stuck.get(p.id) ?? 0) + dt);
    }
    // l'aide ne s'impose jamais : une lanterne apparaît, puis palpite si l'on reste longtemps
    const target = this.helpTarget();
    const t = target ? this.stuck.get(target.id) ?? 0 : 0;
    this.hud?.setHelp(!target || t < HELP_READY ? 'none' : t < HELP_OFFER ? 'ready' : 'offer');
    this.hud?.setHelpLevel(target ? this.helpLevel.get(target.id) ?? 0 : 0);
  }

  // ── aide graduée, demandée par le joueur (touche H, bouton Y, lanterne au toucher) ──

  /**
   * Paliers déjà donnés par énigme (0 à 3). Chaque appui aide vraiment (retour de jeu : « ça
   * allume juste un halo, ça n'aide pas ») : 1 la pièce à toucher (et des anneaux sur ce qui
   * reste à faire), 2 la pièce et le bon bouton, 3 pas à pas jusqu'au bout.
   */
  private helpLevel = new Map<string, number>();
  /** énigmes dont l'aide montre aussi le bon bouton (souris dessinée) */
  private gestureHelp = new Set<string>();
  /** énigmes guidées pas à pas : après chaque geste, l'aide montre le suivant */
  private followHelp = new Set<string>();
  private followClock = 0;
  private helpCooldown = 0;
  readonly goalRings = new GoalRings();

  /** L'énigme visée, sinon la plus proche (allumée, non résolue) à portée. */
  private helpTarget(): PuzzleView | null {
    if (this.hovered) return this.hovered.panel;
    const pos = this.player.position;
    let best: PuzzleView | null = null;
    let bd = Infinity;
    for (const p of this.panels.values()) {
      if (!p.powered || p.solved || !p.group.visible) continue;
      const d = Math.min(...this.anchorsOf(p).map((a) => Math.hypot(a.x - pos.x, a.z - pos.z)));
      if (d < p.reach + 2.5 && d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** Le joueur demande de l'aide : un palier de plus (la pièce → le bon bouton → pas à pas). */
  requestHelp(): void {
    if (!this.hintsOn || this.busy) return;
    const p = this.helpTarget();
    if (!p) return;
    if ((this.stuck.get(p.id) ?? 0) < HELP_READY || this.time < this.helpCooldown) {
      this.audio.denied();
      return;
    }
    const level = Math.min(3, (this.helpLevel.get(p.id) ?? 0) + 1);
    // toujours : ce qui reste à faire (anneaux) et la pièce à toucher maintenant
    this.showGoal(p);
    p.hint();
    if (level >= 2) this.gestureHelp.add(p.id);
    if (level >= 3) this.followHelp.add(p.id);
    this.helpLevel.set(p.id, level);
    this.hud?.setHelpLevel(level);
    this.helpCooldown = this.time + HELP_COOLDOWN;
    this.audio.crystal(4);
  }

  /** Pas à pas : dès que la pièce montrée a été jouée, montrer la suivante. */
  private updateFollowHelp(dt: number): void {
    if (!this.followHelp.size) return;
    this.followClock += dt;
    if (this.followClock < 0.4) return;
    this.followClock = 0;
    for (const id of this.followHelp) {
      const p = this.panels.get(id);
      if (!p || p.solved) {
        this.followHelp.delete(id);
        continue;
      }
      if (p.powered && p.activeHint() === null) p.hint();
    }
  }

  /** Premier palier : des anneaux sur ce qui n'est pas encore comme il faut. */
  private showGoal(p: PuzzleView): void {
    const pts = p.goalPoints?.() ?? [];
    if (!pts.length) {
      // l'énigme entière
      const a = this.anchorsOf(p)[0]!;
      pts.push({ pos: new THREE.Vector3(a.x, heightAt(a.x, a.z) + 1.2, a.z), r: 0.8 });
    }
    this.goalRings.show(pts, this.time);
  }

  /** Tests : temps passé devant une énigme, et où en est son aide. */
  debugHelp(id: string, addStuck = 0): { level: number; gesture: boolean; follow: boolean; stuck: number } {
    if (addStuck) this.stuck.set(id, (this.stuck.get(id) ?? 0) + addStuck);
    return { level: this.helpLevel.get(id) ?? 0, gesture: this.gestureHelp.has(id), follow: this.followHelp.has(id), stuck: this.stuck.get(id) ?? 0 };
  }

  /** Aide complète tout de suite (tests) : la pièce et le geste. */
  showHint(id: string): number | null {
    const p = this.panels.get(id);
    if (!p) return null;
    this.gestureHelp.add(id);
    return p.hint();
  }

  private applyDay(): void {
    applyDaylight(this.day, { scene: this.scene, lights: this.lights, renderer: this.renderer, sunGlow: SUN_GLOW, stars: this.stars, starBoost: this.starBoost });
    // sous terre : plus de soleil, une voûte violette, une brume sombre et proche, la lampe de la fosse
    const k = this.caveMix;
    const fog = this.scene.fog as THREE.Fog;
    fog.near = 90 + (14 - 90) * k;
    fog.far = this.scope || this.starTrip ? 2400 : this.fogFar + (80 - this.fogFar) * k;
    this.caveLight.intensity = 160 * k;
    this.caveLight.visible = k > 0;
    // sous terre, on ne dessine que la grotte : l'île est loin (au-delà de la vue courte), la mer, le
    // ciel et les étoiles sont au-dessus de la voûte, et le soleil ne projette plus d'ombres
    // (ces bascules n'ont lieu qu'au moment d'entrer ou de sortir, pendant un fondu au noir)
    const under = k > 0;
    const far = under ? 140 : 1500;
    if (this.camera.far !== far) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
    this.water.mesh.visible = !under;
    this.skyDome.visible = !under;
    this.lights.sun.castShadow = !under;
    if (under) this.stars.visible = false;
    this.scene.environmentIntensity = 0.6 * (1 - 0.75 * k);
    this.applyAtlasNight();
    if (k <= 0) return;
    const L = this.lights;
    const sea = this.underKind === 'bubble';
    L.sun.intensity *= 1 - 0.95 * k;
    L.hemi.intensity += ((sea ? 1.15 : 1.0) - L.hemi.intensity) * k;
    L.hemi.color.lerp(sea ? BUBBLE_SKY : CAVE_SKY, k);
    L.hemi.groundColor.lerp(sea ? BUBBLE_GROUND : CAVE_GROUND, k);
    fog.color.lerp(sea ? BUBBLE_FOG : CAVE_FOG, k);
    if (this.scene.background instanceof THREE.Color) this.scene.background.lerp(sea ? BUBBLE_FOG : CAVE_FOG, k);
    this.renderer.toneMappingExposure += (1.1 - this.renderer.toneMappingExposure) * k;
  }

  /**
   * La nuit de l'Atlas : une lune pâle au lieu du soleil, un ciel d'encre, une brume bleu nuit,
   * les étoiles partout (celles de la voûte, et le ciel propre à l'île).
   */
  private applyAtlasNight(): void {
    const n = this.atlasMix;
    this.atlas?.setNight(n);
    if (n <= 0) return;
    const L = this.lights;
    L.sun.intensity *= 1 - 0.78 * n;
    L.sun.color.lerp(NIGHT_MOON, n);
    L.hemi.intensity += (1.25 - L.hemi.intensity) * n;
    L.hemi.color.lerp(NIGHT_SKY, n);
    L.hemi.groundColor.lerp(NIGHT_GROUND, n);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.lerp(NIGHT_FOG, n);
    if (this.scene.background instanceof THREE.Color) this.scene.background.lerp(NIGHT_FOG, n);
    ZENITH.lerp(NIGHT_ZENITH, n);
    HORIZON.lerp(NIGHT_FOG, n);
    SUN_GLOW.lerp(NIGHT_MOON, n).multiplyScalar(1 - 0.5 * n);
    this.renderer.toneMappingExposure += (1.08 - this.renderer.toneMappingExposure) * n;
    this.scene.environmentIntensity *= 1 - 0.7 * n;
    const m = this.stars.material as THREE.PointsMaterial;
    m.opacity = Math.max(m.opacity, 0.9 * n);
    this.stars.visible = m.opacity > 0.01;
  }

  /** 0 : dehors ; 1 : dans la grotte (lumière, brume, son de la mer) */
  private caveMix = 0;
  private skyDome!: THREE.Object3D;
  /** passer d'un coup à l'ambiance du lieu (téléportation, chargement) */
  private snapCave = false;
  private fogFar = 420;
  /** grotte (lampe chaude) ou fond de l'océan (lumière bleue) */
  private underKind: 'cave' | 'bubble' | 'echo' = 'cave';
  /** sous la surface, autour de la Bulle (en plongée ou dedans) */
  private inDeep(p: THREE.Vector3): boolean {
    return p.y < -1 && Math.hypot(p.x - BUBBLE.x, p.z - BUBBLE.z) < 320;
  }
  /** dans la Grotte des Échos (sous la mer, loin au sud-ouest) */
  private inEchoCave(p: THREE.Vector3): boolean {
    return p.y < ECHO.y + 25 && Math.hypot(p.x - ECHO.x, p.z - ECHO.z) < ECHO.r + 10;
  }
  /** la salle des Échos est-elle assez près pour être dessinée ? */
  private nearEcho = false;

  private inCave(p: THREE.Vector3): boolean {
    return p.y < CAVE.y + 30 && Math.hypot(p.x - CAVE.x, p.z - CAVE.z) < CAVE.r + 20;
  }

  private updateCaveMix(dt: number): void {
    const cam = this.camera.position;
    const deep = this.inDeep(cam);
    const echo = this.inEchoCave(cam);
    const target = deep || echo || this.inCave(cam) ? 1 : 0;
    // grotte, Échos ou fond de l'océan : la même lampe, déplacée et recolorée (le nombre de
    // lumières ne change pas, donc pas de recompilation des matériaux en passant de l'un à l'autre)
    const kind = deep ? 'bubble' : echo ? 'echo' : 'cave';
    if (kind !== this.underKind) {
      this.underKind = kind;
      if (deep) {
        this.caveLight.position.set(BUBBLE.x, BUBBLE.y + 16, BUBBLE.z);
        this.caveLight.color.set('#bff0ff');
      } else if (echo) {
        this.caveLight.position.set(ECHO.x, ECHO.y + 6.5, ECHO.z);
        this.caveLight.color.set('#e2d4ff');
      } else {
        this.caveLight.position.set(CAVE.x, CAVE.y + 7, CAVE.z);
        this.caveLight.color.set('#ffc98a');
      }
      this.applyDay();
      this.audio.setUnderground(this.caveMix, deep);
    }
    const next = this.snapCave ? target : this.caveMix + Math.sign(target - this.caveMix) * Math.min(Math.abs(target - this.caveMix), dt * 1.5);
    this.snapCave = false;
    // l'intérieur de la grotte n'est dessiné que de près (il est sous la mer, loin à l'ouest)
    // la Bulle aussi : on ne la dessine que de près (elle est loin au large, au fond)
    const nearBubble = Math.hypot(cam.x - BUBBLE.x, cam.z - BUBBLE.z) < 260;
    if (this.bubble.interior.visible !== nearBubble) {
      this.bubble.interior.visible = nearBubble;
      this.bubbleNotes.group.visible = nearBubble;
      for (const id of VASE_IDS) this.panels.get(id)!.group.visible = nearBubble;
    }
    // la salle des Échos aussi, et ses énigmes
    const nearEcho = Math.hypot(cam.x - ECHO.x, cam.z - ECHO.z) < 200;
    if (this.nearEcho !== nearEcho) {
      this.nearEcho = nearEcho;
      this.echo.world.interior.visible = nearEcho;
      for (const [id, p] of this.panels) if (isEchoId(id)) p.group.visible = nearEcho;
    }
    const near = Math.hypot(cam.x - CAVE.x, cam.z - CAVE.z) < 200;
    if (this.cave.interior.visible !== near) {
      this.cave.interior.visible = near;
      this.caveNotes.group.visible = near;
      for (const id of [...ROOT_IDS, CAVE_SECRET]) this.panels.get(id)!.group.visible = near;
    }
    if (next !== this.caveMix) {
      this.caveMix = next;
      this.applyDay();
      this.audio.setUnderground(next, this.underKind === 'bubble');
    }
  }

  /** Fait avancer l'heure et la séquence de fin. */
  private updateDay(dt: number): void {
    if (Math.abs(this.day - this.dayTarget) > 1e-3) {
      // une étape prend une dizaine de secondes : on voit le soleil descendre
      this.day += Math.sign(this.dayTarget - this.day) * Math.min(Math.abs(this.dayTarget - this.day), dt * 0.1);
      this.applyDay();
      if (Math.abs(this.day - this.dayTarget) <= 1e-3) this.refreshEnv();
    }
    if (this.cinematic) {
      const c = this.cinematic;
      c.t += dt;
      const k = Math.min(1, c.t / 14);
      const e = k * k * (3 - 2 * k);
      const a = c.a0 + e * Math.PI * 0.9;
      const R = 30 + e * 70;
      const h = heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z) + 8 + e * 55;
      this.cameraOverride = {
        pos: new THREE.Vector3(LIGHTHOUSE.x + Math.cos(a) * R, h, LIGHTHOUSE.z + Math.sin(a) * R),
        target: new THREE.Vector3(LIGHTHOUSE.x, heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z) + 22 - e * 18, LIGHTHOUSE.z + e * 40),
      };
      // la mer répond, au loin, dans l'axe du dernier plan
      if (c.t >= 7 && !this.answer.answered && this.ended) this.answer.start(this.allSecrets());
      if (c.t >= 18 && !this.hudEndingShown) {
        this.hudEndingShown = true;
        this.addStory('answer');
        if (this.allSecrets()) this.addStory('full');
        this.finishSoon();
      }
    }
  }

  private hudEndingShown = false;

  /** la fin d'une séquence : le retour au joueur (et ce qui s'enchaîne : l'île qui monte…) */
  private finishSequence: () => void = () => undefined;
  /** dans un instant : fondu au noir, puis on enchaîne (plus de message à valider) */
  private finishAt = -1;
  private finishSoon(): void {
    this.hud?.fade(1, 600);
    this.finishAt = this.time + 0.8;
  }
  private updateFinish(): void {
    if (this.finishAt < 0 || this.time < this.finishAt) return;
    this.finishAt = -1;
    this.finishSequence();
    this.hud?.fade(0, 900);
  }

  /** Les mots d'une fin rejoignent le carnet (on ne les affiche plus à l'écran). */
  private addStory(key: keyof typeof ENDING): void {
    const list = (this.save.stories ??= []);
    if (!list.includes(key)) {
      list.push(key);
      this.refreshJournal();
      this.persist();
    }
  }
  sky!: SkyIsland;
  skyNotes!: LoreNotes;
  /** éclat des étoiles (la vraie fin les rallume) */
  private starBoost = 1;
  /** séquence : l'Île du Ciel surgit de la mer */
  rise: { t: number } | null = null;
  /** séquence : le pont de lumière emporte le joueur (vers l'île, ou vers le phare) */
  lift: { t: number; up: boolean } | null = null;
  /** séquence : la vraie fin (le Grand Plateau résolu) */
  finale: { t: number } | null = null;
  /** séquence : l'île bascule, on glisse, on tombe ; le phare s'enfonce ; réveil dans la grotte */
  bascule: { t: number; lx: number; lz: number; last: THREE.Vector3; fall: THREE.CatmullRomCurve3 | null; switched: boolean; faded: boolean } | null = null;
  /** passage d'une pierre à l'autre (grotte ↔ pied du phare) */
  passage: { t: number; down: boolean; moved: boolean; dest?: 'bubble' | 'beach' | 'echo' | 'echo-out' | 'obs' | 'obs-out' | 'gallery' | 'gallery-in' } | null = null;
  /** séquence : la Racine-mère reliée, la lumière remonte, le phare sort de la colline */
  rootsEnd: { t: number; switched: boolean; shown: boolean } | null = null;
  cave!: Cave;
  caveNotes!: LoreNotes;
  private caveLight!: THREE.PointLight;
  private lighthouse!: THREE.Group;
  private lighthouseY = 0;
  private beaconY = 0;
  /** 0 : le phare à sa place ; 1 : enfoncé dans la colline */
  private lhSink = 0;

  /** les éclats qui flottent au-dessus des énigmes secrètes non résolues */
  private lures: { id: string; mesh: THREE.Mesh; y0: number }[] = [];

  private updateLures(time: number): void {
    for (const l of this.lures) {
      const v = this.panels.get(l.id)!;
      l.mesh.visible = !v.solved && v.group.visible;
      if (!l.mesh.visible) continue;
      l.mesh.position.y = l.y0 + Math.sin(time * 1.4 + l.y0) * 0.15;
      l.mesh.rotation.y = time * 1.2;
    }
  }

  /** une séquence est en cours (le joueur ne marche pas, pas de menu pause) */
  get busy(): boolean {
    return !!(this.cinematic || this.rise || this.lift || this.finale || this.bascule || this.passage || this.rootsEnd || this.appel || this.dive || this.ecluse || this.depart || this.obsEnd || this.givreEnd || this.flight || this.scope || this.starTrip || this.atlasEnd);
  }

  /** La transformation : la terre tremble, l'île monte de la mer jusqu'au ciel, le pont s'allume. */
  startRise(): void {
    this.rise = { t: 0 };
    this.audio.finale();
  }

  private updateRise(dt: number): void {
    const r = this.rise!;
    r.t += dt;
    const k = THREE.MathUtils.smoothstep(r.t, 1.5, 11);
    this.sky.setRise(k);
    this.sky.setBridge(THREE.MathUtils.smoothstep(r.t, 11.2, 13.2));
    // la mer bouillonne au pied de l'île qui sort de l'eau
    if (k > 0.02 && k < 0.6 && Math.random() < 0.5) {
      const a = Math.random() * Math.PI * 2;
      this.sparks.burst(new THREE.Vector3(SKY.x + Math.cos(a) * SKY.r, 0.5, SKY.z + Math.sin(a) * SKY.r), new THREE.Color('#ffffff'), 18, 6);
    }
    const shake = k > 0.02 && k < 0.97 ? 0.35 : 0;
    const j = () => (Math.random() - 0.5) * shake;
    const target = r.t < 11
      ? new THREE.Vector3(SKY.x, 10 + k * (SKY.y - 25), SKY.z)
      : this.sky.bridgeCurve.getPoint(THREE.MathUtils.clamp((r.t - 11) / 3, 0, 1) * 0.5 + 0.25);
    this.cameraOverride = { pos: new THREE.Vector3(130 + j(), 34 + j(), 40 + j()), target };
    if (r.t >= 11.2 && r.t - dt < 11.2) this.audio.solved();
    if (r.t >= 14.5) {
      this.rise = null;
      this.cameraOverride = null;
      if (this.replaying) {
        this.endReplay();
        return;
      }
      this.save.sky = true;
      this.setSkyRisen(true);
      this.dayTarget = 5;
      this.refreshJournal();
      // retour au pied du phare, face à la pierre d'envol
      this.player.place(LIFT.x, LIFT.z + 4, 0, -0.1);
      this.persist();
    }
  }

  /** Le pont de lumière : vers l'île (up) ou vers le phare. */
  private updateLift(dt: number): void {
    const l = this.lift!;
    l.t += dt;
    const u = THREE.MathUtils.smoothstep(l.t, 0, 6);
    const at = (v: number) => this.sky.bridgeCurve.getPoint(THREE.MathUtils.clamp(l.up ? v : 1 - v, 0, 1));
    this.cameraOverride = { pos: at(u).add(new THREE.Vector3(0, 1.6, 0)), target: at(Math.min(1, u + 0.06)).add(new THREE.Vector3(0, 1.4, 0)) };
    if (l.t >= 6.2) {
      this.lift = null;
      this.cameraOverride = null;
      if (l.up) this.player.place(SKY_ARRIVAL.x, SKY_ARRIVAL.z, SKY_ARRIVAL.yaw, 0);
      else this.player.place(LIFT.x, LIFT.z + 4, 0, -0.1);
    }
  }

  /** On entre dans le rai de lumière d'une pierre d'envol. */
  private checkLift(): void {
    if (!this.save.sky || this.busy) return;
    const p = this.player.position;
    const onSky = p.y > SKY.y - 20;
    const stone = onSky ? SKY_LIFT : LIFT;
    if (Math.hypot(p.x - stone.x, p.z - stone.z) < 1.3) {
      this.lift = { t: 0, up: !onSky };
      this.audio.solved();
    }
  }

  /** La vraie fin : la nuit retombe, les lanternes montent de la mer jusqu'aux étoiles. */
  private startFinale(): void {
    this.finale = { t: 0 };
    this.dayTarget = 4;
    this.answer.ascend();
    this.audio.finale();
  }

  private updateFinale(dt: number): void {
    const f = this.finale!;
    f.t += dt;
    const k = THREE.MathUtils.smoothstep(f.t, 0, 16);
    this.starBoost = 1 + 2 * k;
    this.applyDay();
    this.cameraOverride = {
      pos: new THREE.Vector3(SKY_LIFT.x + 6, SKY.y + 9, SKY_LIFT.z + 16),
      target: new THREE.Vector3(40, 25 + k * 220, -10),
    };
    if (f.t >= 18 && !this.finaleShown) {
      this.finaleShown = true;
      this.addStory('final');
      this.finishSoon();
    }
  }
  private finaleShown = false;

  /** Après la carte de la vraie fin : retour sur l'île, l'aube revient. */
  private endFinale(): void {
    this.finale = null;
    this.cameraOverride = null;
    this.dayTarget = 5;
  }

  // ── la bascule : ce qu'on croyait la fin n'en était pas une ──

  private basculeWait = 0;

  /** Grand Plateau résolu, grotte pas encore ouverte : quand on est sur l'île, elle bascule. */
  private checkBascule(dt: number): void {
    if (!this.hud || this.save.deep || !this.isSolved(GRAND_PLATEAU.id) || this.busy || !this.playing || this.player.position.y < SKY.y - 20) {
      this.basculeWait = 0;
      return;
    }
    this.basculeWait += dt;
    if (this.basculeWait > 2) this.startBascule();
  }

  /** ce qui bascule avec l'île : ses énigmes et ses billets */
  private skyGroups(): THREE.Object3D[] {
    return [...[...SKY_IDS, SKY_SECRET].map((id) => this.panels.get(id)!.group), this.skyNotes.group];
  }

  startBascule(): void {
    if (this.busy) return;
    const p = this.player.position;
    const onSky = p.y > SKY.y - 20;
    const lx = onSky ? p.x - SKY.x : -12;
    const lz = onSky ? p.z - SKY.z : 6;
    this.bascule = { t: 0, lx, lz, last: p.clone(), fall: null, switched: false, faded: false };
    this.audio.rumble();
    this.hud?.closeNote();
    this.noteAt = null;
    // les positions de référence des énigmes, avant qu'elles ne changent de repère
    for (const id of [...SKY_IDS, SKY_SECRET]) this.anchorsOf(this.panels.get(id)!);
    for (const g of this.skyGroups()) this.sky.pivot.attach(g);
  }

  private updateBascule(dt: number): void {
    const b = this.bascule!;
    b.t += dt;
    const t = b.t;
    const S = THREE.MathUtils.smoothstep;
    if (!b.switched) {
      // un frémissement, puis l'île entière penche vers l'ouest, comme un plateau
      this.sky.setTilt(0.05 * S(t, 0, 2.5) + 0.95 * S(t, 2.5, 7));
      this.sky.setBridge(1 - S(t, 1, 4));
      if (t >= 2.5 && t - dt < 2.5) this.audio.rumble();
    }
    if (t < 7.6) {
      // on glisse vers le bord, de plus en plus vite, en contournant le bassin, les arbres et les
      // rochers (avec assez de marge pour ne pas traverser un feuillage)
      const u = THREE.MathUtils.clamp((t - 3) / 4.6, 0, 1);
      const s = u * u;
      const edge = -skyEdge(Math.PI) + 0.6;
      const free = this.colliders.resolve(SKY.x + b.lx + (edge - b.lx) * s, SKY.z + b.lz * (1 - 0.5 * s) + 0.01, 2.2);
      const x = free.x - SKY.x;
      const z = free.z - SKY.z;
      const frame = this.sky.frame;
      frame.updateWorldMatrix(true, false);
      const g = heightAt(SKY.x + x, SKY.z + z);
      const shake = 0.05 + 0.1 * S(t, 2, 4);
      const j = () => (Math.random() - 0.5) * shake;
      const pos = frame.localToWorld(new THREE.Vector3(x + j(), g + 1.5 + j(), z + j()));
      const target = frame.localToWorld(new THREE.Vector3(x - 8, g + 1.2 - 1.5 * u, z * 0.9));
      b.last.copy(pos);
      this.cameraOverride = { pos, target };
      return;
    }
    const lhGround = heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z);
    if (t < 13.1) {
      // on tombe du ciel, vers la mer ; au loin, le phare s'enfonce dans sa colline
      if (!b.fall) {
        const e = b.last.clone();
        b.fall = new THREE.CatmullRomCurve3([
          e,
          e.clone().add(new THREE.Vector3(-14, -7, 0)),
          new THREE.Vector3(170, 48, -55),
          new THREE.Vector3(85, 14, -82),
          new THREE.Vector3(48, 0.6, -94),
        ]);
      }
      const u = THREE.MathUtils.clamp((t - 7.6) / 5.5, 0, 1);
      const pos = b.fall.getPointAt(u ** 1.5);
      const sink = S(t, 8.6, 12.4);
      if (t >= 8.6 && t - dt < 8.6) {
        this.audio.rumble();
        this.beacon.visible = false;
      }
      this.setLighthouseSink(Math.max(this.lhSink, sink));
      if (sink > 0.02 && sink < 0.98 && Math.random() < 0.6) {
        const a = Math.random() * Math.PI * 2;
        this.sparks.burst(new THREE.Vector3(LIGHTHOUSE.x + Math.cos(a) * 7.5, lhGround + 0.6, LIGHTHOUSE.z + Math.sin(a) * 7.5), new THREE.Color('#d9c7a6'), 14, 3);
      }
      const lh = new THREE.Vector3(LIGHTHOUSE.x, lhGround + 16 - 12 * sink, LIGHTHOUSE.z);
      const ahead = b.fall.getPointAt(Math.min(1, u ** 1.5 + 0.05));
      this.cameraOverride = { pos, target: ahead.lerp(lh, S(t, 7.6, 9)) };
      if (t >= 12.5 && !b.faded) {
        b.faded = true;
        this.hud?.fade(1, 500);
      }
      return;
    }
    const A = CAVE_ARRIVAL;
    if (!b.switched) {
      b.switched = true;
      this.sky.setTilt(0);
      for (const g of this.skyGroups()) this.scene.attach(g);
      this.sky.setBridge(1);
      if (!this.replaying) {
        this.save.deep = true;
        this.applyDeep();
        this.player.place(A.x, A.z, A.yaw, 0);
        this.refreshJournal();
        this.persist();
      }
      this.snapCave = true;
    }
    // réveil : allongé, on voit la voûte et les racines du phare ; puis on se relève
    if (t >= 13.4 && t - dt < 13.4) this.hud?.fade(0, 2600);
    const w = S(t, 13.8, 16.8);
    const fwd = new THREE.Vector3(-Math.sin(A.yaw), 0, -Math.cos(A.yaw));
    const pos = new THREE.Vector3(A.x, heightAt(A.x, A.z) + 0.35 + 1.25 * w, A.z);
    const target = pos.clone().addScaledVector(fwd, 0.4 + 4 * w).add(new THREE.Vector3(0, 5 * (1 - w) - 0.35 * w, 0));
    this.cameraOverride = { pos, target };
    if (t >= 17.2) {
      this.bascule = null;
      this.cameraOverride = null;
      if (this.replaying) {
        this.endReplay();
        return;
      }
      this.player.place(A.x, A.z, A.yaw, -0.08);
    }
  }

  /** hauteur actuelle du sommet du phare (tests) */
  lighthouseTop(): number {
    return this.lighthouse.position.y + 32;
  }

  /** La grotte ouverte (ou non) et le phare enfoncé tant que la Racine-mère n'est pas reliée. */
  private applyDeep(): void {
    const deep = !!this.save.deep;
    this.cave.setOpen(deep);
    const mere = this.isSolved(RACINE_MERE.id);
    this.setLighthouseSink(deep && !mere ? 1 : 0);
    this.cave.setGlow(mere ? 1 : 0);
    // la Bulle illuminée une fois la Grande Écluse remplie
    this.bubble.setGlow(this.isSolved(GRANDE_ECLUSE.id) ? 1 : 0);
    this.givre.setGlow(this.isSolved(GRAND_LAC.id) ? 1 : 0);
    this.applyAtlasSky();
  }

  /** les constellations de l'Atlas : une par carte tracée ; tout le ciel relié après le Grand Atlas */
  private applyAtlasSky(): void {
    STAR_IDS.forEach((id, i) => this.atlas.setConstellation(i, this.isSolved(id)));
    this.atlas.setGlow(this.isSolved(GRAND_ATLAS.id) ? 1 : 0);
  }

  /** Le phare s'enfonce dans la colline (1) ou se tient à sa place (0) ; son faisceau le suit. */
  private setLighthouseSink(k: number): void {
    this.lhSink = k;
    this.lighthouse.position.y = this.lighthouseY - SINK_DEPTH * k;
    this.beacon.position.y = this.beaconY - SINK_DEPTH * k;
    if (k > 0.05) this.beacon.visible = false;
    else if (this.ended && !this.bascule) this.beacon.visible = true;
    // les rais de lumière visent la lanterne : ils ne reviennent qu'avec le phare
    for (const s of this.shafts) s.mesh.visible = k < 0.01 && this.isSolved(s.id);
  }

  /** On marche sur une pierre de passage : fondu, et l'on se retrouve à l'autre. */
  private checkPassage(): void {
    if (!(this.save.deep || this.caveVisit) || this.busy) return;
    const p = this.player.position;
    const down = !this.inCave(p);
    const stone = down ? DEEP_LIFT : CAVE_LIFT;
    if (Math.hypot(p.x - stone.x, p.z - stone.z) < 1.3) {
      this.passage = { t: 0, down, moved: false };
      this.audio.power();
      this.hud?.fade(1, 700);
    }
  }

  private updatePassage(dt: number): void {
    const q = this.passage!;
    q.t += dt;
    if (!q.moved && q.t >= 0.8) {
      q.moved = true;
      if (q.dest === 'bubble') this.player.place(BUBBLE_ARRIVAL.x, BUBBLE_ARRIVAL.z, BUBBLE_ARRIVAL.yaw, -0.05);
      else if (q.dest === 'echo') {
        this.player.place(ECHO_ARRIVAL.x, ECHO_ARRIVAL.z, ECHO_ARRIVAL.yaw, -0.05);
        this.echo.save.visited = true;
      }
      else if (q.dest === 'echo-out') this.player.place(ECHO_OUTSIDE.x, ECHO_OUTSIDE.z, ECHO_OUTSIDE.yaw, 0);
      else if (q.dest === 'obs') {
        this.player.place(OBS_ARRIVAL.x, OBS_ARRIVAL.z, OBS_ARRIVAL.yaw, 0.08);
        if (!this.save.observatory) {
          this.save.observatory = true;
          this.refreshJournal();
        }
      } else if (q.dest === 'obs-out') this.player.place(DOOR_OUTSIDE.x, DOOR_OUTSIDE.z, DOOR_OUTSIDE.yaw, 0);
      // la galerie, en haut du phare : toute l'île, d'en haut
      else if (q.dest === 'gallery') this.player.place(GALLERY_ARRIVAL.x, GALLERY_ARRIVAL.z, GALLERY_ARRIVAL.yaw, -0.18);
      else if (q.dest === 'gallery-in') this.player.place(OBS_BALCONY_IN.x, OBS_BALCONY_IN.z, OBS_BALCONY_IN.yaw, 0);
      else if (q.dest === 'beach') this.player.place(BEACH_STONE.x - 3, BEACH_STONE.z - 4, Math.atan2(-3, -4), -0.1);
      else if (q.down) this.player.place(CAVE_ARRIVAL.x, CAVE_ARRIVAL.z, CAVE_ARRIVAL.yaw, -0.08);
      // à côté de la pierre (pas devant), face au phare enfoncé
      else this.player.place(DEEP_LIFT.x + 4.5, DEEP_LIFT.z + 4.1, 0.33, 0.1);
      this.snapCave = true;
      this.hud?.fade(0, 900);
    }
    if (q.t >= 1.7) this.passage = null;
  }

  /** La Racine-mère est reliée : la lumière remonte les racines, le phare sort de la colline. */
  private startRoots(): void {
    this.rootsEnd = { t: 0, switched: false, shown: false };
    this.audio.finale();
    this.hud?.closeNote();
    this.noteAt = null;
  }

  private updateRoots(dt: number): void {
    const r = this.rootsEnd!;
    r.t += dt;
    const t = r.t;
    const S = THREE.MathUtils.smoothstep;
    if (t < 5.2) {
      // la lumière part de la fosse et monte le long des racines jusqu'à la voûte
      this.cave.setGlow(S(t, 0.3, 4));
      const k = S(t, 0, 5.2);
      this.cameraOverride = {
        pos: new THREE.Vector3(CAVE.x + 15 - 3 * k, CAVE.y + 2.5 + 4 * k, CAVE.z + 9 - 2 * k),
        target: new THREE.Vector3(CAVE.x, CAVE.y - 1.5 + 16 * k, CAVE.z),
      };
      if (t >= 4.4 && t - dt < 4.4) this.hud?.fade(1, 700);
      return;
    }
    const ground = heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z);
    if (!r.switched) {
      r.switched = true;
      this.snapCave = true;
      this.hud?.fade(0, 1400);
      this.setLighthouseSink(1);
    }
    // dehors, au lever du jour : le phare remonte de la colline
    const k = S(t, 6, 12.5);
    if (t >= 6 && t - dt < 6) this.audio.rumble();
    if (t >= 9 && t - dt < 9) this.audio.rumble();
    this.setLighthouseSink(1 - k);
    if (k > 0.02 && k < 0.98 && Math.random() < 0.6) {
      const a = Math.random() * Math.PI * 2;
      this.sparks.burst(new THREE.Vector3(LIGHTHOUSE.x + Math.cos(a) * 7.5, ground + 0.6, LIGHTHOUSE.z + Math.sin(a) * 7.5), new THREE.Color('#d9c7a6'), 14, 3);
    }
    if (t >= 12.6 && t - dt < 12.6) {
      this.audio.finale();
      this.sparks.burst(this.beacon.position.clone(), new THREE.Color('#ffe9b0'), 220, 4);
    }
    const a = 0.45 - 0.7 * S(t, 5.2, 17);
    const R = 40 + 8 * S(t, 11, 17);
    this.cameraOverride = {
      pos: new THREE.Vector3(LIGHTHOUSE.x + Math.sin(a) * R, ground + 5 + 9 * S(t, 10, 17), LIGHTHOUSE.z + Math.cos(a) * R),
      target: new THREE.Vector3(LIGHTHOUSE.x, ground + 8 + 14 * k, LIGHTHOUSE.z),
    };
    if (t >= 17.5 && !r.shown) {
      r.shown = true;
      this.addStory('roots');
      this.finishSoon();
    }
  }

  /** Après la carte : on se retrouve au pied du phare, face à lui. */
  private endRoots(): void {
    this.rootsEnd = null;
    this.cameraOverride = null;
    this.applyDeep();
    // face au phare, à l'écart de la pierre d'envol
    this.player.place(LIGHTHOUSE.x + 8, LIGHTHOUSE.z + 17, 0.44, 0.15);
    this.snapCave = true;
    this.persist();
    // … et ce n'est toujours pas la fin : le phare montre la mer
    if (this.hud) this.startAppel();
  }

  // ── la Bulle : l'annonce, la plongée, la fin de l'Écluse ──

  bubble!: Bubble;
  bubbleNotes!: LoreNotes;
  /** après les Racines : le phare montre la mer, et la pierre qui s'allume sur la plage du départ */
  appel: { t: number } | null = null;
  /** la plongée : une bulle nous emporte de la plage au fond de l'océan */
  dive: { t: number; curve: THREE.CatmullRomCurve3; moved: boolean } | null = null;
  /** la fin de la Bulle : la Grande Écluse remplie, la lumière remonte et répond au phare */
  ecluse: { t: number; shown: boolean } | null = null;
  /** mode test : la Bulle visitée sans avoir relié la Racine-mère */
  private bubbleVisit = false;
  private diveSphere: THREE.Mesh | null = null;

  /** la pierre de la plage est allumée : la Racine-mère est reliée (ou mode test) */
  private get bubbleOpen(): boolean {
    return this.isSolved(RACINE_MERE.id) || this.bubbleVisit;
  }

  private startAppel(): void {
    this.appel = { t: 0 };
    this.audio.rumble();
  }

  private updateAppel(dt: number): void {
    const a = this.appel!;
    a.t += dt;
    const t = a.t;
    const S = THREE.MathUtils.smoothstep;
    const lh = new THREE.Vector3(LIGHTHOUSE.x, heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z) + 34, LIGHTHOUSE.z + 6);
    const sea = new THREE.Vector3(BUBBLE.x, 2, BUBBLE.z);
    const stone = new THREE.Vector3(BEACH_STONE.x, heightAt(BEACH_STONE.x, BEACH_STONE.z) + 1, BEACH_STONE.z);
    // au large, des bulles montent là où la lumière avait répondu
    if (t < 7 && Math.random() < 0.5) this.sparks.burst(new THREE.Vector3(BUBBLE.x + (Math.random() - 0.5) * 6, 1, BUBBLE.z + (Math.random() - 0.5) * 6), new THREE.Color('#dff6ff'), 10, 4);
    const k = S(t, 4, 8.5);
    const pos = lh.clone().lerp(new THREE.Vector3(stone.x + 7, stone.y + 6, stone.z - 9), k);
    const target = sea.clone().lerp(stone, S(t, 4.5, 8.5));
    this.cameraOverride = { pos, target };
    if (t >= 9.5) {
      this.appel = null;
      this.cameraOverride = null;
      if (this.replaying) {
        this.endReplay();
        return;
      }
      // sur la plage du départ, face à la pierre qui s'est allumée
      this.player.place(BEACH_STONE.x - 3, BEACH_STONE.z - 4, Math.atan2(-3, -4), -0.15);
      this.persist();
    }
  }

  /** On monte sur la pierre de la plage : la première fois, la plongée ; ensuite, un fondu. */
  private checkBubbleStones(): void {
    if (!this.bubbleOpen || this.busy) return;
    const p = this.player.position;
    if (this.inDeep(p)) {
      if (Math.hypot(p.x - BUBBLE_LIFT.x, p.z - BUBBLE_LIFT.z) < 1.3) {
        this.passage = { t: 0, down: false, moved: false, dest: 'beach' };
        this.audio.power();
        this.hud?.fade(1, 700);
      }
      return;
    }
    if (Math.hypot(p.x - BEACH_STONE.x, p.z - BEACH_STONE.z) < 1.3) {
      if (this.save.bubble) {
        this.passage = { t: 0, down: true, moved: false, dest: 'bubble' };
        this.audio.power();
        this.hud?.fade(1, 700);
      } else this.startDive();
    }
  }

  /** Le rocher creux de la côte ouest mène à la Grotte des Échos ; la pierre du retour, dehors. */
  private checkEchoPassage(): void {
    if (this.busy) return;
    const p = this.player.position;
    if (this.inEchoCave(p)) {
      if (Math.hypot(p.x - ECHO_EXIT.x, p.z - ECHO_EXIT.z) < 1.3) {
        this.passage = { t: 0, down: false, moved: false, dest: 'echo-out' };
        this.audio.power();
        this.hud?.fade(1, 700);
      }
      return;
    }
    if (Math.hypot(p.x - ECHO_MOUTH.x, p.z - ECHO_MOUTH.z) < 1.5 && p.y > -5) {
      this.passage = { t: 0, down: true, moved: false, dest: 'echo' };
      this.audio.power();
      this.hud?.fade(1, 700);
    }
  }

  startDive(): void {
    const from = this.camera.position.clone();
    const curve = new THREE.CatmullRomCurve3([
      from,
      new THREE.Vector3(from.x + 10, 7, from.z + 50),
      new THREE.Vector3((from.x + BUBBLE.x) / 2, 6, (from.z + BUBBLE.z) / 2),
      new THREE.Vector3(BUBBLE.x, 4, BUBBLE.z - 70),
      new THREE.Vector3(BUBBLE.x, -14, BUBBLE.z - 52),
      new THREE.Vector3(BUBBLE.x, BUBBLE.y + 22, BUBBLE.z - 34),
      new THREE.Vector3(BUBBLE.x, BUBBLE.y + 6, BUBBLE.z - 26),
      new THREE.Vector3(BUBBLE_ARRIVAL.x, heightAt(BUBBLE_ARRIVAL.x, BUBBLE_ARRIVAL.z) + 1.6, BUBBLE_ARRIVAL.z),
    ]);
    this.dive = { t: 0, curve, moved: false };
    this.audio.power();
    this.hud?.closeNote();
    this.noteAt = null;
    if (!this.diveSphere) {
      this.diveSphere = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16), new THREE.MeshStandardMaterial({ color: '#dff6ff', transparent: true, opacity: 0.16, roughness: 0, metalness: 0.4, side: THREE.BackSide, depthWrite: false }));
      this.scene.add(this.diveSphere);
    }
    this.diveSphere.visible = true;
  }

  private updateDive(dt: number): void {
    const d = this.dive!;
    d.t += dt;
    const T = 11;
    const u = THREE.MathUtils.smoothstep(d.t, 0.8, T);
    const pos = d.curve.getPointAt(u);
    const ahead = d.curve.getPointAt(Math.min(1, u + 0.04));
    // au bout du voyage, on regarde le centre de la Bulle
    const look = u > 0.9 ? ahead.lerp(new THREE.Vector3(BUBBLE.x, BUBBLE.y + 2, BUBBLE.z), (u - 0.9) * 10) : ahead;
    this.cameraOverride = { pos, target: look };
    const grow = THREE.MathUtils.smoothstep(d.t, 0, 0.8) * (1 + THREE.MathUtils.smoothstep(d.t, T, T + 0.6) * 3);
    this.diveSphere!.position.copy(pos);
    this.diveSphere!.scale.setScalar(Math.max(0.01, grow));
    (this.diveSphere!.material as THREE.MeshStandardMaterial).opacity = 0.16 * (1 - THREE.MathUtils.smoothstep(d.t, T, T + 0.6));
    // des bulles derrière nous, sous l'eau
    if (pos.y < 0 && Math.random() < 0.6) this.sparks.burst(pos.clone().add(new THREE.Vector3(0, -1, 0)), new THREE.Color('#dff6ff'), 6, 1);
    if (d.t >= T + 0.6) {
      this.dive = null;
      this.cameraOverride = null;
      this.diveSphere!.visible = false;
      this.player.place(BUBBLE_ARRIVAL.x, BUBBLE_ARRIVAL.z, BUBBLE_ARRIVAL.yaw, -0.05);
      if (!this.save.bubble) {
        this.save.bubble = true;
        this.refreshJournal();
        this.persist();
      }
    }
  }

  private startEcluse(): void {
    this.ecluse = { t: 0, shown: false };
    this.audio.finale();
    this.hud?.closeNote();
    this.noteAt = null;
  }

  private updateEcluse(dt: number): void {
    const e = this.ecluse!;
    e.t += dt;
    const t = e.t;
    const S = THREE.MathUtils.smoothstep;
    this.bubble.setGlow(S(t, 0.5, 5));
    if (t < 5 && Math.random() < 0.6) this.sparks.burst(new THREE.Vector3(BUBBLE.x + (Math.random() - 0.5) * 10, BUBBLE.y + 6 + Math.random() * 8, BUBBLE.z + (Math.random() - 0.5) * 10), new THREE.Color('#bff6ff'), 12, 3);
    // dedans, on lève les yeux ; puis on remonte avec la lumière jusqu'à la surface, face au phare
    const k = S(t, 4.5, 12);
    const inside = new THREE.Vector3(BUBBLE.x + 14, BUBBLE.y + 3, BUBBLE.z + 14);
    const above = new THREE.Vector3(BUBBLE.x + 40, 9, BUBBLE.z + 40);
    const pos = inside.lerp(above, k);
    const look = new THREE.Vector3(BUBBLE.x, BUBBLE.y + 20 + 40 * k, BUBBLE.z).lerp(new THREE.Vector3(LIGHTHOUSE.x, 40, LIGHTHOUSE.z), S(t, 11, 15));
    this.cameraOverride = { pos, target: look };
    if (t >= 16 && !e.shown) {
      e.shown = true;
      this.addStory('bubble');
      this.finishSoon();
    }
  }

  private endEcluse(): void {
    this.ecluse = null;
    this.cameraOverride = null;
    this.bubble.setGlow(1);
    this.player.place(GRANDE_ECLUSE.x, GRANDE_ECLUSE.z - 12, 0, 0.25);
    this.snapCave = true;
    this.persist();
  }

  readonly boat = new PaperBoat();
  hoveredBoat = false;
  /** un bouton de taille de la Grotte des Échos, visé */
  hoveredEcho: THREE.Mesh | null = null;
  private shadowAge = SHADOW_EVERY;
  depart: { t: number; shown: boolean } | null = null;

  /** Le 100 % : toutes les énigmes, éclats compris. */
  get everything(): boolean {
    return [...this.panels.keys()].every((id) => isEchoId(id) || this.isSolved(id));
  }

  /** On pousse la barque : elle part au large, et au loin une autre lumière s'allume. */
  startDepart(): void {
    if (this.depart) return;
    this.depart = { t: 0, shown: false };
    this.hoveredBoat = false;
    this.boat.setHover(false);
    this.audio.solved();
    this.hud?.closeNote();
    this.noteAt = null;
    this.dayTarget = 4;
  }

  private updateDepart(dt: number): void {
    const d = this.depart!;
    d.t += dt;
    const t = d.t;
    const S = THREE.MathUtils.smoothstep;
    const k = S(t, 1.2, 14);
    const far = S(t, 6, 8.5);
    this.boat.sail(k, far);
    if (t < 1.2 && Math.random() < 0.5) this.sparks.burst(this.boat.position.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Color('#ffd98a'), 10, 1.2);
    if (t - dt < 6.4 && t >= 6.4) this.audio.farAnswer();
    // depuis la plage, on la regarde partir ; puis le regard file vers la lumière lointaine
    const pos = new THREE.Vector3(BOAT_AT.x + 3, 2.6 + 1.5 * S(t, 2, 12), BOAT_AT.z - 9);
    const look = this.boat.position.clone().setY(0.8).lerp(FAR_LIGHT, S(t, 7, 13) * 0.6);
    this.cameraOverride = { pos, target: look };
    if (t >= 15 && !d.shown) {
      d.shown = true;
      this.addStory('boat');
      this.finishSoon();
    }
  }

  private endDepart(): void {
    this.depart = null;
    this.cameraOverride = null;
    this.save.departed = true;
    this.boat.set(false, true);
    this.player.place(BOAT_AT.x + 3, BOAT_AT.z - 9, Math.atan2(-(FAR_LIGHT.x - BOAT_AT.x), -(FAR_LIGHT.z - BOAT_AT.z)), 0.02);
    this.updatePower(false);
    this.persist();
  }

  notes!: LoreNotes;
  answer!: SeaAnswer;
  /** billet visé (lecture au clic) */
  hoveredNote: string | null = null;

  /** Les sept éclats sont-ils réunis ? (au chargement, avant que les éclats ne soient recomptés) */
  private allSecrets(): boolean {
    return ISLAND_SECRET_IDS.every((id) => this.isSolved(id));
  }

  /** Lit un billet du gardien : carte à l'écran, carnet et sauvegarde. */
  readNote(id: string): void {
    const i = NOTES.findIndex((n) => n.id === id);
    if (i < 0) return;
    const notes = (this.save.notes ??= []);
    const first = !notes.includes(id);
    if (first) notes.push(id);
    this.notes.markRead(id);
    this.skyNotes.markRead(id);
    this.caveNotes.markRead(id);
    this.bubbleNotes.markRead(id);
    this.obsNotes.markRead(id);
    this.givreNotes.markRead(id);
    this.atlasNotes.markRead(id);
    this.audio.click();
    this.hud?.showNote(NOTES[i]!.text, `billet ${i + 1} sur ${NOTES.length}${first ? '' : ' · déjà lu'}`);
    this.noteAt = this.player.position.clone();
    this.refreshJournal();
    writeSave(this.save);
  }
  private noteAt: THREE.Vector3 | null = null;

  mapTable!: MapTable;
  /** 0 : enfouie ; 1 : sortie (la table d'orientation) */
  mapRaise = 0;
  private mapRaiseTarget = 0;
  private mapDrawClock = 0;

  /** La table sort du sol (4 s), puis sa carte se redessine quand on est assez près pour la lire. */
  private updateMapTable(dt: number): void {
    if (this.mapRaise < this.mapRaiseTarget) {
      this.mapRaise = Math.min(1, this.mapRaise + dt / 4);
      this.mapTable.setRaise(THREE.MathUtils.smoothstep(this.mapRaise, 0, 1));
      if (Math.random() < 0.4) {
        const a = Math.random() * Math.PI * 2;
        const c = this.mapTable.center;
        this.sparks.burst(new THREE.Vector3(c.x + Math.cos(a) * 1.1, c.y - 1, c.z + Math.sin(a) * 1.1), new THREE.Color('#d9c7a6'), 8, 1.5);
      }
    }
    if (this.mapRaise <= 0) return;
    this.mapDrawClock -= dt;
    if (this.mapDrawClock <= 0 && this.camera.position.distanceTo(this.mapTable.center) < 16) {
      this.mapDrawClock = 0.15;
      this.mapTable.redraw(this.mapData(), this.time);
    }
  }

  /** Données de la carte du gardien : chaque énigme principale et son état, éclats, billets, nous. */
  mapData(): MapData {
    const towers = towerCell(1.5, 1);
    const zones: [MapZone, { id: string; x: number; z: number }[], string | null][] = [
      ['jardin', [...PANELS, { id: TOWERS.id, ...towers }], TOWERS.id],
      ['atelier', [...FOLD_PANELS, GRAND_PLI], GRAND_PLI.id],
      ['cloitre', [...SHADOW_PANELS, CADRAN], CADRAN.id],
      ['phare', FINAL_PANELS, FINAL_ID],
      ['ciel', [...SKY_PANELS, GRAND_PLATEAU], GRAND_PLATEAU.id],
      ['racines', [...ROOT_PANELS, RACINE_MERE], RACINE_MERE.id],
      ['bulle', [...VASE_PANELS, GRANDE_ECLUSE], GRANDE_ECLUSE.id],
      ['observatoire', [...MOBILE_PANELS, GRAND_MOBILE], GRAND_MOBILE.id],
      ['givre', [...FROST_PANELS, GRAND_LAC], GRAND_LAC.id],
      ['atlas', [...STAR_PANELS, GRAND_ATLAS], GRAND_ATLAS.id],
    ];
    const marks: MapMark[] = zones.flatMap(([zone, spots, big]) => spots.map((p) => {
      const v = this.panels.get(p.id)!;
      const state: MarkState = this.isSolved(p.id) ? 'solved' : v.powered ? 'open' : 'locked';
      return { id: p.id, x: p.x, z: p.z, zone, state, big: p.id === big };
    }));
    const pos = this.player.position;
    return {
      marks,
      shards: SECRETS.filter((s) => this.isSolved(s.id)).map((s) => ({
        ...(s.kind === 'world-light' ? { x: SECRET_PLAGE.x0 + 8, z: SECRET_PLAGE.z0 + 6 } : { x: s.x, z: s.z }),
        zone: s.kind === 'tilt' ? 'ciel' as const : s.kind === 'roots' ? 'racines' as const : null,
      })),
      shardsTotal: SECRETS.length,
      notes: new Set(this.save.notes ?? []).size,
      notesTotal: NOTES.length,
      player: { x: pos.x, y: pos.y, z: pos.z, yaw: this.player.yaw },
      sky: !!this.save.sky,
      deep: !!this.save.deep,
      bubble: !!this.save.bubble,
      observatory: !!this.save.observatory,
      givre: !!this.save.givre,
      atlas: !!this.save.atlas,
      boat: this.boat.waiting,
      echo: !!this.echo.save.visited,
    };
  }

  /**
   * Le carnet : les billets lus, et la place de ceux qui restent — seulement pour les lieux déjà
   * découverts (sinon il trahirait l'Île du Ciel, la grotte ou la Bulle avant l'heure).
   */
  private refreshJournal(): void {
    const read = new Set(this.save.notes ?? []);
    const labels: Record<string, string> = {
      plage: 'sur la plage', jardin: 'dans le jardin', atelier: 'à l\'atelier', 'cloître': 'au cloître', phare: 'au pied du phare',
      secret: 'quelque part, caché', ciel: 'sur l\'Île du Ciel', racines: 'dans la grotte', bulle: 'dans la Bulle', observatoire: 'à l\'Observatoire', givre: 'au Lac de Givre', atlas: 'dans l\'Atlas',
    };
    const known = (z: string) => (z === 'ciel' ? !!this.save.sky : z === 'racines' ? !!this.save.deep : z === 'bulle' ? !!this.save.bubble : z === 'observatoire' ? !!this.save.observatory : z === 'givre' ? !!this.save.givre : z === 'atlas' ? !!this.save.atlas : true);
    // les mots des fins vécues, d'abord (on ne les affiche plus à l'écran)
    const endings: Record<string, string> = {
      answer: 'fin : le phare se rallume', full: 'fin : les lanternes rentrent', final: 'fin : la dernière lettre', roots: 'fin : le phare sort de la colline',
      bubble: 'fin : la Bulle répond', mobile: 'fin : tout tient', boat: 'fin : la barque de papier', givre: 'fin : le lac chante', atlas: 'fin : le ciel se relie',
    };
    const stories = (this.save.stories ?? []).filter((k): k is keyof typeof ENDING => k in ENDING).map((k) => ({ zone: endings[k] ?? 'fin', text: ENDING[k] }));
    this.hud?.setJournal([...stories, ...NOTES.filter((n) => read.has(n.id) || known(n.zone)).map((n) => ({ zone: labels[n.zone] ?? n.zone, text: read.has(n.id) ? n.text : null }))]);
  }

  /** Vise un bouton de taille de la Grotte des Échos (tests). */
  aimAtEchoButton(kind: string, tier: number): void {
    const b = this.echo.world.buttons.find((x) => x.userData.echo === kind && x.userData.tier === tier);
    if (!b) throw new Error(`bouton ${kind}/${tier} introuvable`);
    const d = b.getWorldPosition(new THREE.Vector3()).sub(this.player.position);
    this.player.place(this.player.position.x, this.player.position.z, Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z)));
  }

  /** Vise la barque du 100 % (tests). */
  aimAtBoat(): void {
    const d = this.boat.position.clone().setY(1).sub(this.player.position);
    this.player.place(this.player.position.x, this.player.position.z, Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z)));
  }

  /** Un clic du joueur (tests). */
  press(reverse = false): void {
    this.click(reverse);
  }

  /** Vise un billet (tests). */
  aimAtNote(id: string): void {
    const a = this.notes.anchor(id) ?? this.skyNotes.anchor(id) ?? this.caveNotes.anchor(id) ?? this.bubbleNotes.anchor(id) ?? this.obsNotes.anchor(id) ?? this.givreNotes.anchor(id) ?? this.atlasNotes.anchor(id);
    if (!a) throw new Error(`billet ${id} introuvable`);
    a.y += 0.25;
    const d = a.sub(this.player.position);
    this.player.place(this.player.position.x, this.player.position.z, Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z)));
  }

  /** Un scintillement furtif près des secrets non trouvés, quand on passe à proximité. */
  private glintSecrets(): void {
    const pos = this.player.position;
    for (const s of SECRETS) {
      const v = this.panels.get(s.id);
      if (!v || v.solved) continue;
      const a = this.sparkAt(v).at;
      const d = Math.hypot(a.x - pos.x, a.z - pos.z);
      if (d < 35 && d > 6) this.sparks.burst(a, new THREE.Color('#ffffff'), 10, 0.5);
    }
  }

  /** Bilan affiché à la fin. */
  stats(): { solved: number; total: number; minutes: number; shards: number; shardsTotal: number; notes: number; notesTotal: number; story: string } {
    const main = [...this.panels.keys()].filter((id) => !SECRET_IDS.includes(id) && !isEchoId(id));
    return {
      notes: new Set(this.save.notes ?? []).size,
      notesTotal: NOTES.length,
      story: this.allSecrets() ? `${ENDING.answer} ${ENDING.full}` : ENDING.answer,
      solved: main.filter((id) => this.isSolved(id)).length,
      total: main.length,
      minutes: Math.round((this.save.playTime ?? 0) / 60),
      shards: SECRET_IDS.filter((id) => this.isSolved(id)).length,
      shardsTotal: SECRET_IDS.length,
    };
  }

  echo!: EchoCave;
  /** couper ou remettre le son (touche M, Select, le haut-parleur au toucher) */
  toggleMute: () => void = () => undefined;
  observatory!: Observatory;
  obsNotes!: LoreNotes;
  givreNotes!: LoreNotes;
  atlasNotes!: LoreNotes;
  private setLighthouseDoor: (k: number) => void = () => undefined;
  /** la porte du phare : 0 fermée, 1 ouverte (elle s'ouvre quand la Bulle a répondu) */
  private doorOpen = 0;
  /** la fin de l'Observatoire (le Grand Mobile tient droit) */
  obsEnd: { t: number; shown: boolean; dark?: boolean; out?: boolean } | null = null;

  private addMobileView(view: MobileView): void {
    view.onSolved = () => this.onPanelSolved(view);
    view.onPick = () => this.audio.click();
    view.onPlace = (w) => this.audio.placeStone(w);
    view.onBalance = (n) => this.audio.crystal(((n - 1) % 7) + 1);
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  /** La porte du phare s'ouvre (en deux secondes) quand la Bulle a répondu. */
  private updateLighthouseDoor(dt: number): void {
    const target = this.isSolved(GRANDE_ECLUSE.id) ? 1 : 0;
    if (this.doorOpen === target) return;
    const was = this.doorOpen;
    this.doorOpen = this.snapDoor ? target : THREE.MathUtils.clamp(this.doorOpen + Math.sign(target - this.doorOpen) * dt / 2, 0, 1);
    this.snapDoor = false;
    this.setLighthouseDoor(THREE.MathUtils.smoothstep(this.doorOpen, 0, 1));
    if (was === 0 && target === 1 && this.doorOpen < 1) this.audio.rumble();
  }
  /** au chargement, la porte est déjà dans son état */
  private snapDoor = true;

  /** Dans la salle, l'île derrière les murs n'est pas dessinée ; de loin, la salle non plus. */
  private obsHidden: THREE.Object3D[] | null = null;
  private nearObs = true;
  private updateObsView(): void {
    const cam = this.camera.position;
    const near = Math.hypot(cam.x - OBS.x, cam.z - OBS.z) < 200 && cam.y > OBS.y - 60;
    if (near !== this.nearObs) {
      this.nearObs = near;
      this.observatory.group.visible = near;
      this.obsNotes.group.visible = near;
      for (const id of MOBILE_IDS) this.panels.get(id)!.group.visible = near;
    }
    const inside = this.inObs(cam);
    if (inside === (this.obsHidden !== null)) return;
    if (inside) {
      const keep = new Set<THREE.Object3D>([this.skyDome, this.stars, this.observatory.group, this.obsNotes.group, this.sparks.points, this.goalRings.group, ...MOBILE_IDS.map((id) => this.panels.get(id)!.group)]);
      // les lumières restent (sinon les matériaux se recompilent)
      this.obsHidden = this.scene.children.filter((o) => o.visible && !keep.has(o) && !(o as THREE.Light).isLight);
      for (const o of this.obsHidden) o.visible = false;
    } else {
      for (const o of this.obsHidden!) o.visible = true;
      this.obsHidden = null;
    }
  }

  /** dans l'Observatoire (très haut, loin de tout) */
  private inObs(p: THREE.Vector3): boolean {
    return p.y > OBS.y - 20 && Math.hypot(p.x - OBS.x, p.z - OBS.z) < OBS.r + 12;
  }

  /** La porte du phare mène à l'Observatoire ; la porte de la salle, dehors. */
  private checkObsPassage(): void {
    if (this.busy) return;
    const p = this.player.position;
    // les portes de l'Observatoire : on passe, comme par une porte (sans fondu au noir)
    const go = (dest: 'obs' | 'obs-out' | 'gallery' | 'gallery-in') => {
      this.audio.click();
      if (dest === 'obs') {
        this.player.place(OBS_ARRIVAL.x, OBS_ARRIVAL.z, OBS_ARRIVAL.yaw, 0.08);
        if (!this.save.observatory) {
          this.save.observatory = true;
          this.refreshJournal();
        }
      } else if (dest === 'obs-out') this.player.place(DOOR_OUTSIDE.x, DOOR_OUTSIDE.z, DOOR_OUTSIDE.yaw, 0);
      else if (dest === 'gallery') this.player.place(GALLERY_ARRIVAL.x, GALLERY_ARRIVAL.z, GALLERY_ARRIVAL.yaw, 0);
      else this.player.place(OBS_BALCONY_IN.x, OBS_BALCONY_IN.z, OBS_BALCONY_IN.yaw, 0);
      this.updateObsView();
    };
    if (this.inObs(p)) {
      if (Math.hypot(p.x - OBS_EXIT.x, p.z - OBS_EXIT.z) < 1.1) go('obs-out');
      // la porte-fenêtre : dehors, sur la galerie
      else if (Math.hypot(p.x - OBS_BALCONY.x, p.z - OBS_BALCONY.z) < 1.1) go('gallery');
      return;
    }
    // la galerie : la porte de la lanterne ramène dans la salle
    if (onGallery(p.x, p.z) && Math.hypot(p.x - GALLERY_DOOR.x, p.z - GALLERY_DOOR.z) < 0.65) {
      go('gallery-in');
      return;
    }
    if (this.doorOpen > 0.9 && Math.hypot(p.x - LIGHTHOUSE_DOOR.x, p.z - LIGHTHOUSE_DOOR.z) < 1.4) go('obs');
  }

  /** Le Grand Mobile tient droit : la salle s'embrase, le mobile tourne, on lève les yeux. */
  private startObsEnd(): void {
    this.obsEnd = { t: 0, shown: false };
    this.audio.finale();
    this.hud?.closeNote();
    this.noteAt = null;
  }

  private updateObsEnd(dt: number): void {
    const e = this.obsEnd!;
    e.t += dt;
    const t = e.t;
    const S = THREE.MathUtils.smoothstep;
    this.observatory.setGlow(S(t, 0.5, 4));
    if (t < 6 && Math.random() < 0.5) {
      const a = Math.random() * Math.PI * 2;
      this.sparks.burst(new THREE.Vector3(OBS.x + Math.cos(a) * 3, OBS.y + 4 + Math.random() * 4, OBS.z + Math.sin(a) * 3), new THREE.Color(['#ffd36b', '#9a8cff', '#7fe0b0', '#6cc8ff'][Math.floor(Math.random() * 4)]!), 14, 2);
    }
    // on recule vers le mur, et le regard monte le long du mobile jusqu'au ciel, par le dôme
    if (t < REVEAL) {
      const k = S(t, 0.5, 11);
      const pos = new THREE.Vector3(OBS.x, OBS.y + 1.6 + 1.2 * k, OBS.z + 6 + 3.5 * k);
      const look = new THREE.Vector3(OBS.x, OBS.y + 4 + 9 * S(t, 4, 13), OBS.z);
      this.cameraOverride = { pos, target: look };
      if (t >= REVEAL - 0.6 && !e.dark) {
        e.dark = true;
        this.hud?.fade(1, 500);
      }
    } else {
      // dehors, au sommet du phare : la montgolfière monte d'en dessous et vient s'amarrer
      if (!e.out) {
        e.out = true;
        this.hud?.fade(0, 800);
        this.audio.power();
      }
      const moor = this.balloonMooring('phare');
      const k = S(t, REVEAL + 0.3, REVEAL + 5.5);
      const pos = new THREE.Vector3(LIGHTHOUSE.x + 11 - 3 * k, moor.y + 2 + 1.5 * k, LIGHTHOUSE.z - 17 + 2 * k);
      this.cameraOverride = { pos, target: moor.clone().add(new THREE.Vector3(0, 2.2 - 6 * (1 - k), 0)) };
    }
    if (t >= REVEAL + 7 && !e.shown) {
      e.shown = true;
      this.addStory('mobile');
      this.finishSoon();
    }
  }

  private endObsEnd(): void {
    this.obsEnd = null;
    this.cameraOverride = null;
    this.observatory.setGlow(1);
    // on reprend sur la galerie, face à la montgolfière : on part quand on veut
    this.player.place(GALLERY_BACK.x, GALLERY_BACK.z, GALLERY_BACK.yaw, 0.12);
    this.persist();
  }

  // ── la lunette de l'Observatoire (et sa jumelle, sur l'Atlas) ────────────
  /**
   * On regarde dans la lunette : au loin, l'île de givre. Une fois que le lac a chanté, le regard
   * monte ensuite vers une île de nuit, très haut, et l'on s'y envole. Depuis l'Atlas, la lunette
   * jumelle montre le phare, tout en bas, et ramène sur sa galerie.
   */
  scope: { t: number; fov: number; from: 'phare' | 'atlas' } | null = null;
  hoveredScope = false;
  /** quelle lunette est visée */
  private scopeFrom: 'phare' | 'atlas' = 'phare';

  /** l'Atlas s'ouvre quand le Grand Lac a chanté */
  private atlasOpen(): boolean {
    return this.isSolved(GRAND_LAC.id);
  }

  startScope(from: 'phare' | 'atlas' = 'phare'): void {
    if (this.busy) return;
    this.scope = { t: 0, fov: this.camera.fov, from };
    this.hoveredScope = false;
    this.audio.click();
    this.camera.fov = 9;
    this.camera.updateProjectionMatrix();
    this.hud?.setScope(true);
    this.applyDay();
  }

  /** l'œil de la lunette du phare (au sommet, au-dessus de la montgolfière amarrée) */
  private scopeEye(): THREE.Vector3 {
    return new THREE.Vector3(LIGHTHOUSE.x + 1.5, galleryY() + 9.5, LIGHTHOUSE.z - 3);
  }

  private updateScope(dt: number): void {
    const s = this.scope!;
    s.t += dt;
    let eye: THREE.Vector3;
    let target: THREE.Vector3;
    let leave = 10;
    if (s.from === 'atlas') {
      // de l'Atlas : le phare, tout en bas, loin au sud-est
      // (l'œil un peu en avant de la lunette, au-delà du bord : rien ne cache la vue)
      const dir = new THREE.Vector3(LIGHTHOUSE.x - ATLAS_SCOPE.x, 0, LIGHTHOUSE.z - ATLAS_SCOPE.z).normalize();
      eye = new THREE.Vector3(ATLAS_SCOPE.x, heightAt(ATLAS_SCOPE.x, ATLAS_SCOPE.z) + 1.7, ATLAS_SCOPE.z).addScaledVector(dir, 8);
      target = new THREE.Vector3(LIGHTHOUSE.x + Math.sin(s.t * 0.3) * 3, galleryY() + Math.sin(s.t * 0.5), LIGHTHOUSE.z);
      leave = 3.5;
    } else {
      // depuis le sommet du phare, le regard porte loin au nord, et dérive à peine ; si le lac a
      // chanté, il monte ensuite vers l'île de nuit
      eye = this.scopeEye();
      target = new THREE.Vector3(GIVRE.x + Math.sin(s.t * 0.25) * 6, 3 + Math.sin(s.t * 0.4) * 1.5, GIVRE.z);
      if (this.atlasOpen()) {
        const k = smooth(s.t, 2, 5);
        target.lerp(new THREE.Vector3(ATLAS.x, ATLAS.y - 6, ATLAS.z), k);
        leave = 6;
      }
    }
    this.cameraOverride = { pos: eye, target };
    const m = this.player.move;
    if (s.t > 0.4 && (m.forward !== 0 || m.right !== 0)) this.endScope();
    else if (s.t > leave) {
      if (s.from === 'atlas' || this.atlasOpen()) this.startStarTrip(s.from === 'atlas' ? 'phare' : 'atlas', eye, target);
      else this.endScope();
    }
  }

  endScope(): void {
    if (!this.scope) return;
    this.camera.fov = this.scope.fov;
    this.camera.updateProjectionMatrix();
    this.scope = null;
    this.cameraOverride = null;
    this.hud?.setScope(false);
    this.applyDay();
  }

  /** à pied, sur le Grand Atlas : arriver près d'une pierre voisine trace son fil */
  private walkAtlas(): void {
    if (this.busy || !this.grandAtlas.powered || this.grandAtlas.solved) return;
    const p = this.player.position;
    if (!this.onAtlas(p)) return;
    if (this.grandAtlas.walk(p.x, p.z) === 'denied') this.audio.denied();
  }

  /** la fin de l'Atlas (le dernier fil du Grand Atlas) */
  atlasEnd: { t: number; shown: boolean; notes: number } | null = null;

  private startAtlasEnd(): void {
    this.atlasEnd = { t: 0, shown: false, notes: 0 };
    this.audio.finale();
  }

  private updateAtlasEnd(dt: number): void {
    const e = this.atlasEnd!;
    e.t += dt;
    const t = e.t;
    // toutes les constellations s'allument et se rejoignent ; les pierres tintent l'une après l'autre
    this.atlas.setGlow(smooth(t, 1, 7));
    if (t > 1 && t < 9 && t > 1 + e.notes * 0.55) {
      e.notes++;
      this.audio.starNote(e.notes);
      const i = (e.notes * 5) % this.grandAtlas.starCount;
      this.sparks.burst(this.grandAtlas.starWorld(i), new THREE.Color(['#ffd36b', '#ff86a8', '#7fd8ff', '#c39bff'][e.notes % 4]!));
    }
    // la caméra s'élève au-dessus de la place, puis lève les yeux vers le ciel relié
    const k = smooth(t, 0, 9);
    const pos = new THREE.Vector3(ATLAS.x + 8 * Math.sin(t * 0.1), ATLAS.y + 5 + 26 * k, ATLAS.z + 30 - 8 * k);
    const up = smooth(t, 4, 11);
    const look = new THREE.Vector3(ATLAS.x, ATLAS.y + 150 * up, ATLAS.z - 70 * up);
    this.cameraOverride = { pos, target: look };
    if (t >= 12.5 && !e.shown) {
      e.shown = true;
      this.addStory('atlas');
      this.finishSoon();
    }
  }

  private endAtlasEnd(): void {
    this.atlasEnd = null;
    this.cameraOverride = null;
    this.atlas.setGlow(1);
    // on reprend au bord de la place, face au nord : le ciel est relié
    this.player.place(ATLAS.x, ATLAS.z + 25, 0, 0.25);
    this.persist();
  }

  // ── le voyage par la lunette ──────────────────────────────────────────
  /** on tombe dans la lunette : le regard file jusqu'à l'autre île (sans fondu) */
  starTrip: { t: number; to: 'atlas' | 'phare'; from: THREE.Vector3; look: THREE.Vector3; fov: number } | null = null;
  atlas!: AtlasIsland;
  grandAtlas!: AtlasView;
  /** le plan du Grand Atlas (ne se touche pas : il recopie le tracé fait à pied) */
  private atlasPlan!: AtlasView;
  /** 0 : le ciel du jour ; 1 : la nuit de l'Atlas */
  private atlasMix = 0;
  /** l'Atlas (île, pupitres, billets) est-il dessiné ? */
  private atlasShown = true;

  private startStarTrip(to: 'atlas' | 'phare', from: THREE.Vector3, look: THREE.Vector3): void {
    const fov = this.scope?.fov ?? 70;
    this.scope = null;
    this.hud?.setScope(false);
    this.starTrip = { t: 0, to, from: from.clone(), look: look.clone(), fov };
    this.audio.power();
  }

  /** où l'on arrive : l'œil du joueur et ce qu'il regarde */
  private tripDest(to: 'atlas' | 'phare'): { eye: THREE.Vector3; look: THREE.Vector3 } {
    if (to === 'atlas') {
      const y = heightAt(ATLAS_ARRIVAL.x, ATLAS_ARRIVAL.z) + EYE;
      return { eye: new THREE.Vector3(ATLAS_ARRIVAL.x, y, ATLAS_ARRIVAL.z), look: new THREE.Vector3(ATLAS.x, y - 1.5, ATLAS.z) };
    }
    const y = galleryY() + EYE;
    return { eye: new THREE.Vector3(GALLERY_BACK.x, y, GALLERY_BACK.z), look: new THREE.Vector3(GALLERY_BACK.x, y - 0.5, GALLERY_BACK.z - 20) };
  }

  private updateStarTrip(dt: number): void {
    const tr = this.starTrip!;
    tr.t += dt;
    const k = smooth(tr.t, 0, STAR_TRIP);
    const d = this.tripDest(tr.to);
    // une courbe : on monte un peu au-dessus de la ligne droite (on file parmi les étoiles)
    const pos = tr.from.clone().lerp(d.eye, k);
    pos.y += Math.sin(k * Math.PI) * 40;
    const look = tr.look.clone().lerp(d.look, smooth(tr.t, STAR_TRIP * 0.45, STAR_TRIP));
    this.cameraOverride = { pos, target: look };
    const fov = 9 + (tr.fov - 9) * smooth(tr.t, 0.6, STAR_TRIP * 0.8);
    if (Math.abs(this.camera.fov - fov) > 1e-3) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    if (tr.t >= STAR_TRIP) this.endStarTrip();
  }

  private endStarTrip(): void {
    const tr = this.starTrip;
    if (!tr) return;
    this.starTrip = null;
    this.cameraOverride = null;
    this.camera.fov = tr.fov;
    this.camera.updateProjectionMatrix();
    if (tr.to === 'atlas') {
      this.player.place(ATLAS_ARRIVAL.x, ATLAS_ARRIVAL.z, ATLAS_ARRIVAL.yaw, -0.05);
      if (!this.save.atlas) {
        this.save.atlas = true;
        this.refreshJournal();
      }
    } else this.player.place(GALLERY_BACK.x, GALLERY_BACK.z, GALLERY_BACK.yaw, 0);
    this.persist();
    this.updateAtlasMix();
    this.applyDay();
    // les reflets du ciel suivent (la nuit là-haut, le jour en bas)
    this.refreshEnv();
  }

  /** la nuit de l'Atlas : on y est (ou on y vole) ; l'île n'est dessinée que de près */
  private updateAtlasMix(): void {
    const cam = this.camera.position;
    const near = Math.hypot(cam.x - ATLAS.x, cam.z - ATLAS.z) < ATLAS.r + 90 && cam.y > ATLAS.y - 90;
    const tr = this.starTrip;
    const mix = tr ? (tr.to === 'atlas' ? smooth(tr.t, 0.4, STAR_TRIP) : 1 - smooth(tr.t, 0, STAR_TRIP - 0.4)) : near ? 1 : 0;
    // (aux bouts, on va jusqu'au bout : la nuit pleine, ou le jour plein)
    if (Math.abs(mix - this.atlasMix) > 1e-4 || (mix !== this.atlasMix && (mix === 0 || mix === 1))) {
      this.atlasMix = mix;
      this.applyDay();
    }
    const shown = !!tr || !!this.scope || Math.hypot(cam.x - ATLAS.x, cam.z - ATLAS.z) < 320 || !!this.atlasEnd;
    if (shown !== this.atlasShown) {
      this.atlasShown = shown;
      this.atlas.group.visible = shown;
      this.atlasNotes.group.visible = shown;
      for (const id of STAR_IDS) this.panels.get(id)!.group.visible = shown;
      this.atlasPlan.group.visible = shown;
    }
  }

  private addAtlasView(view: AtlasView): void {
    view.onSolved = () => this.onPanelSolved(view);
    view.onTrace = (n) => this.audio.starNote(n);
    view.onUnravel = () => this.audio.starUnravel();
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  /** tests : l'état de l'Atlas */
  atlasInfo(): { visited: boolean; trip: string | null; night: number; shown: boolean; path: number[]; end: boolean; hoveredScope: boolean; stars: { x: number; z: number }[] } {
    const stars = Array.from({ length: this.grandAtlas.starCount }, (_, i) => {
      const w = this.grandAtlas.starWorld(i);
      return { x: w.x, z: w.z };
    });
    return { visited: !!this.save.atlas, trip: this.starTrip?.to ?? null, night: this.atlasMix, shown: this.atlasShown, path: this.grandAtlas.path, end: !!this.atlasEnd, hoveredScope: this.hoveredScope, stars };
  }

  /** sur l'île de l'Atlas ? */
  private onAtlas(p: THREE.Vector3): boolean {
    return Math.hypot(p.x - ATLAS.x, p.z - ATLAS.z) < ATLAS.r + 10 && p.y > ATLAS.y - 20;
  }

  // ── le Lac de Givre ─────────────────────────────────────────────────────
  givre!: GivreIsland;
  readonly balloon = new PaperBalloon();
  /** où attend la montgolfière : amarrée au phare, ou posée sur l'île */
  balloonAt: 'phare' | 'givre' = 'phare';
  hoveredBalloon = false;
  /** le vol : de la galerie du phare au ponton de l'île, ou l'inverse */
  flight: { t: number; to: 'phare' | 'givre'; from: THREE.Vector3; dest: THREE.Vector3 } | null = null;

  private addSlideView(view: SlideView): void {
    view.onSolved = () => this.onPanelSolved(view);
    view.onSlide = (dur) => this.audio.slideIce(dur);
    view.onStop = () => this.audio.stoneKnock();
    view.onCrack = () => this.audio.iceCrack();
    view.onSplash = () => this.audio.splash();
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  /** le Grand Lac (ses blocs bougent : leurs collisions suivent) */
  lake!: SlideView;
  private lakeBlocks: CircleCollider[] = [];
  private lakeAt = new THREE.Vector3();
  private updateLakeBlocks(): void {
    this.lakeBlocks.forEach((c, i) => {
      const p = this.lake.stoneWorld(i, this.lakeAt);
      c.x = p.x;
      c.z = p.z;
    });
  }

  /** la fin du Lac de Givre (le bloc d'or sur l'anneau) */
  givreEnd: { t: number; shown: boolean; notes: number } | null = null;

  /** Le bloc d'or est en place : une lueur court sous la glace, le lac chante, l'aurore s'allume. */
  private startGivreEnd(): void {
    this.givreEnd = { t: 0, shown: false, notes: 0 };
    this.audio.finale();
    this.hud?.closeNote();
    this.noteAt = null;
  }

  private updateGivreEnd(dt: number): void {
    const e = this.givreEnd!;
    e.t += dt;
    const t = e.t;
    const S = THREE.MathUtils.smoothstep;
    this.givre.setGlow(S(t, 0.8, 6));
    const lakeY = heightAt(GIVRE.x, GIVRE.z);
    // le lac chante : une note à chaque vague de lumière
    if (t > 1 && t < 9 && Math.floor((t - 1) / 0.9) >= e.notes) {
      e.notes++;
      this.audio.crystal(((e.notes * 3) % 7) + 1);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * GIVRE.lake * 0.8;
      this.sparks.burst(new THREE.Vector3(GIVRE.x + Math.cos(a) * r, lakeY + 0.3, GIVRE.z + Math.sin(a) * r), new THREE.Color(['#bff3ff', '#7fe0b0', '#9a8cff', '#ffd36b'][e.notes % 4]!), 18, 2.5);
    }
    // on s'élève au-dessus du lac, puis le regard monte vers l'aurore, au nord
    const k = S(t, 0.3, 8);
    const pos = new THREE.Vector3(GIVRE.x + 6 * Math.sin(t * 0.12), lakeY + 4 + 16 * k, GIVRE.z + 26 - 6 * k);
    const look = new THREE.Vector3(GIVRE.x, lakeY + 40 * S(t, 5, 11), GIVRE.z - 60 * S(t, 5, 11));
    this.cameraOverride = { pos, target: look };
    if (t >= 12 && !e.shown) {
      e.shown = true;
      this.addStory('givre');
      this.finishSoon();
    }
  }

  private endGivreEnd(): void {
    this.givreEnd = null;
    this.cameraOverride = null;
    this.givre.setGlow(1);
    // on reprend au bord du lac, face au bloc d'or
    this.player.place(GRAND_LAC.x, GRAND_LAC.z + 14, 0, -0.2);
    this.persist();
  }

  /** la nacelle à son amarre : contre la galerie, ou sur le ponton de l'île */
  private balloonMooring(at: 'phare' | 'givre'): THREE.Vector3 {
    if (at === 'phare') return new THREE.Vector3(GALLERY_BALLOON.x, galleryY() + 0.85, GALLERY_BALLOON.z);
    return new THREE.Vector3(GIVRE_LANDING.x, heightAt(GIVRE_LANDING.x, GIVRE_LANDING.z) + 1.05, GIVRE_LANDING.z);
  }

  /** La montgolfière n'est là qu'une fois l'Observatoire achevé ; elle attend où l'on est. */
  private updateBalloon(time: number): void {
    const ready = this.isSolved(GRAND_MOBILE.id);
    this.balloon.group.visible = ready;
    if (!ready) return;
    if (this.obsEnd) {
      // la fin de l'Observatoire : elle monte d'en dessous, la flamme ravivée, et s'amarre
      const k = THREE.MathUtils.smoothstep(this.obsEnd.t, REVEAL + 0.3, REVEAL + 5.5);
      this.balloonAt = 'phare';
      this.balloon.group.position.copy(this.balloonMooring('phare')).add(new THREE.Vector3(1.5 * (1 - k), -26 * (1 - k), 2 * (1 - k)));
      this.balloon.burn = 0.95 - 0.7 * k;
    } else if (!this.flight) {
      const p = this.player.position;
      this.balloonAt = Math.hypot(p.x - GIVRE.x, p.z - GIVRE.z) < GIVRE.r + 60 ? 'givre' : 'phare';
      this.balloon.group.position.copy(this.balloonMooring(this.balloonAt));
      this.balloon.group.position.y += Math.sin(time * 0.9) * 0.06;
      this.balloon.burn = 0.2;
    }
    // tant qu'on n'est jamais parti, la porte-fenêtre de l'Observatoire appelle
    this.observatory.setBalconyCall(!this.save.givre);
    this.balloon.update(time);
  }

  /** tests : viser la nacelle */
  aimAtBalloon(): void {
    const target = this.balloon.group.position.clone().add(new THREE.Vector3(0, 0.3, 0));
    const d = target.sub(this.player.position);
    this.player.place(this.player.position.x, this.player.position.z, Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z)));
  }

  /** On monte dans la nacelle : la flamme grandit, on s'élève, on traverse la mer. */
  startFlight(): void {
    if (this.busy) return;
    const to = this.balloonAt === 'phare' ? 'givre' : 'phare';
    this.flight = { t: 0, to, from: this.balloonMooring(this.balloonAt), dest: this.balloonMooring(to) };
    this.hoveredBalloon = false;
    this.balloon.setHover(false);
    this.audio.power();
    this.hud?.closeNote();
    this.noteAt = null;
  }

  private updateFlight(dt: number): void {
    const f = this.flight!;
    f.t += dt;
    const S = THREE.MathUtils.smoothstep;
    const k = S(f.t, 1.5, FLIGHT - 1.5);
    // une courbe : on monte, on file au-dessus de la mer, on redescend sur l'amarre
    const dir = f.dest.clone().sub(f.from).setY(0).normalize();
    const p1 = f.from.clone().addScaledVector(dir, 60).setY(Math.max(f.from.y, f.dest.y) + 45);
    const p2 = f.dest.clone().addScaledVector(dir, -60).setY(Math.max(f.from.y, f.dest.y) + 35);
    const u = 1 - k;
    const pos = f.from.clone().multiplyScalar(u * u * u).addScaledVector(p1, 3 * u * u * k).addScaledVector(p2, 3 * u * k * k).addScaledVector(f.dest, k * k * k);
    this.balloon.group.position.copy(pos);
    this.balloon.burn = f.t < 2 ? 0.3 + 0.7 * S(f.t, 0, 1.5) : k < 0.85 ? 0.55 : 0.25;
    // la caméra suit, un peu en arrière et au-dessus, le regard vers la destination
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const camPos = pos.clone().addScaledVector(dir, -9).addScaledVector(side, 4).add(new THREE.Vector3(0, 4.5, 0));
    const look = pos.clone().addScaledVector(dir, 25).add(new THREE.Vector3(0, -6 * k, 0)).lerp(f.dest, S(f.t, FLIGHT - 5, FLIGHT));
    this.cameraOverride = { pos: camPos, target: look };
    if (f.t >= FLIGHT) {
      this.flight = null;
      this.cameraOverride = null;
      this.balloonAt = f.to;
      if (f.to === 'givre') {
        this.player.place(GIVRE_ARRIVAL.x, GIVRE_ARRIVAL.z, GIVRE_ARRIVAL.yaw, -0.05);
        if (!this.save.givre) {
          this.save.givre = true;
          this.refreshJournal();
        }
      } else this.player.place(GALLERY_BACK.x, GALLERY_BACK.z, GALLERY_BACK.yaw, 0);
      this.updatePower(true);
      this.persist();
    }
  }

  /** Inscrit une énigme (Grotte des Échos) : le bon branchement selon son langage. */
  private registerView(view: PuzzleView): void {
    if (view instanceof TiltView) this.addTiltView(view);
    else if (view instanceof VaseView) this.addVaseView(view);
    else if (view instanceof RootView) this.addRootView(view);
    else if (view instanceof ShadowView) this.addShadowView(view);
    else if (view instanceof FoldView) this.addFoldView(view);
    else if (view instanceof MobileView) this.addMobileView(view);
    else if (view instanceof SlideView) this.addSlideView(view);
    else if (view instanceof AtlasView) this.addAtlasView(view);
    else if (view instanceof LightPanel) {
      view.onSolved = () => this.onPanelSolved(view);
      view.onCrystal = (c) => this.audio.crystal(c);
      this.panels.set(view.id, view);
      this.scene.add(view.group);
    }
    view.group.visible = this.nearEcho;
  }

  /** Retire une énigme de la grotte (une nouvelle prend sa place) et libère sa mémoire. */
  private unregisterView(id: string): void {
    const v = this.panels.get(id);
    if (!v) return;
    if (this.hovered?.panel === v) {
      v.setHover(null);
      this.hovered = null;
    }
    this.panels.delete(id);
    this.anchors.delete(id);
    this.stuck.delete(id);
    this.helpLevel.delete(id);
    this.gestureHelp.delete(id);
    this.followHelp.delete(id);
    v.group.removeFromParent();
    v.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
        for (const t of Object.values(mat)) if (t instanceof THREE.Texture) t.dispose();
      }
    });
  }

  private addTiltView(view: TiltView): void {
    view.onSolved = () => this.onPanelSolved(view);
    const big = view.place.kind === 'plaza';
    view.onRoll = (dur) => this.audio.roll(dur, big);
    view.onLand = (end) => (end === 'home' ? this.audio.home() : end === 'pit' ? this.audio.pit() : this.audio.bump(big));
    view.onFail = () => this.audio.denied();
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  private addVaseView(view: VaseView): void {
    view.onSolved = () => this.onPanelSolved(view);
    view.onPour = (amount) => this.audio.pour(amount);
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  private addRootView(view: RootView): void {
    view.onSolved = () => this.onPanelSolved(view);
    view.onCrystal = (n) => this.audio.crystal(((n - 1) % 7) + 1);
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  /** L'Île du Ciel à sa place (ou encore sous la mer) : île, pont de lumière, énigmes, billets. */
  private setSkyRisen(on: boolean): void {
    this.sky.setRise(on ? 1 : 0);
    this.sky.setBridge(on ? 1 : 0);
    this.skyNotes.group.visible = on;
    for (const id of [...SKY_IDS, SKY_SECRET]) this.panels.get(id)!.group.visible = on;
  }

  get skyRisen(): boolean {
    return !!this.save.sky;
  }

  private addShadowView(view: ShadowView): void {
    view.onSolved = () => this.onPanelSolved(view);
    view.onTurn = () => this.audio.click();
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  private addFoldView(view: FoldView): void {
    view.onSolved = () => this.onPanelSolved(view);
    view.onFoldSound = () => this.audio.fold();
    view.onFailSound = () => this.audio.denied();
    this.panels.set(view.id, view);
    this.scene.add(view.group);
  }

  private setupInput(): void {
    const touch = TouchInput.supported();
    setInputMode(touch ? 'touch' : 'mouse');
    const settings: Settings = {
      volume: 0.7, sensitivity: 0.0022, quality: touch ? 'basse' : 'haute', symbols: false, hints: true, ...this.save.settings,
    };
    const saveSettings = (patch: Partial<Settings>) => {
      this.save.settings = { ...settings, ...this.save.settings, ...patch };
      writeSave(this.save);
    };
    this.audio.setVolume(settings.volume);
    this.audio.setMuted(!!settings.muted);
    // M (clavier), Select (manette), le petit haut-parleur (au toucher) : couper ou remettre le son
    const toggleMute = () => {
      const on = !this.audio.muted;
      this.audio.setMuted(on);
      this.hud?.setMuted(on);
      saveSettings({ muted: on });
    };
    this.toggleMute = toggleMute;
    this.audio.setMusicVolume(settings.music ?? 0.5);
    this.audio.setMusicMode(settings.musicMode === 'generee' || settings.musicMode === 'aucune' ? settings.musicMode : 'morceaux');
    // l'écran titre a son morceau : le son s'éveille au premier geste, même avant « Commencer »
    const wake = () => {
      if (!this.everStarted) this.audio.start();
    };
    window.addEventListener('pointerdown', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
    this.player.sensitivity = settings.sensitivity;
    this.applyQuality(settings.quality ?? 'haute');
    this.setSymbols(!!settings.symbols);
    this.hintsOn = settings.hints !== false;
    this.applyComfort(settings);
    this.input = new DesktopInput(this.opts.canvas, this.player);
    // le joystick est ajouté à l'interface APRÈS sa construction (qui remplace son contenu)
    let touchInput: TouchInput | null = null;
    this.hud = new Hud(this.opts.ui, {
      onStart: () => {
        this.audio.start();
        this.everStarted = true;
        if (touchInput) {
          touchInput.enabled = true;
          this.playing = true;
          this.hud!.hideTitle();
          document.documentElement.requestFullscreen?.().catch(() => undefined);
        } else this.input!.requestLock();
      },
      onPause: () => {
        if (touchInput) touchInput.enabled = false;
        this.playing = false;
        this.hud!.showTitle(true);
        this.persist();
      },
      onVolume: (v) => {
        this.audio.setVolume(v);
        saveSettings({ volume: v });
        // toucher au volume remet le son
        if (this.audio.muted) toggleMute();
      },
      onMute: () => toggleMute(),
      onSensitivity: (v) => {
        this.player.sensitivity = v;
        saveSettings({ sensitivity: v });
      },
      onQuality: (q) => {
        this.applyQuality(q);
        saveSettings({ quality: q });
      },
      onSymbols: (on) => {
        this.setSymbols(on);
        saveSettings({ symbols: on });
      },
      onComfort: (patch) => {
        this.applyComfort(patch);
        saveSettings(patch);
      },
      onMusicMode: (m: MusicMode) => {
        this.audio.setMusicMode(m);
        saveSettings({ musicMode: m });
      },
      onMusic: (v) => {
        this.audio.setMusicVolume(v);
        saveSettings({ music: v });
      },
      onHints: (on) => {
        this.hintsOn = on;
        saveSettings({ hints: on });
      },
      onReset: () => this.reset(),
      onCheat: (action, id) => this.cheat(action, id),
      onCinematic: (which) => this.replay(which),
      onTeleport: (place) => this.teleportTo(place),
      onHelp: () => this.requestHelp(),
    }, settings, this.save.solved.length > 0, touch, this.cheatList(), PLACES.map((p) => ({ id: p.id, label: p.label })));
    if (settings.muted) this.hud.setMuted(true, false);
    this.refreshJournal();
    if (touch) {
      touchInput = new TouchInput(this.opts.canvas, this.opts.ui, this.player);
      touchInput.onTap = (reverse) => {
        setInputMode('touch');
        this.click(reverse);
      };
    }
    this.finishSequence = () => {
      // fin de la séquence : retour au joueur
      this.cinematic = null;
      this.cameraOverride = null;
      // … mais la lumière ne s'arrête pas là : l'Île du Ciel surgit de la mer
      if (this.replaying) this.endReplay();
      else if (this.ended && !this.save.sky && !this.rise) this.startRise();
      if (this.finale && this.finale.t >= 18 && !this.replaying) this.endFinale();
      if (this.rootsEnd?.shown) this.endRoots();
      if (this.ecluse?.shown) this.endEcluse();
      if (this.obsEnd?.shown) this.endObsEnd();
      if (this.givreEnd?.shown) this.endGivreEnd();
      if (this.atlasEnd?.shown) this.endAtlasEnd();
      if (this.depart?.shown) this.endDepart();
      if (touchInput) {
        touchInput.enabled = true;
        this.playing = true;
      } else if (this.input!.locked) this.playing = true;
      // la souris s'est libérée entre-temps (Échap) : le menu, comme une pause
      else if (!this.busy) this.hud!.showTitle(true);
    };
    this.input.onLockChange = (locked) => {
      this.playing = locked;
      if (locked) this.hud!.hideTitle();
      // pendant une séquence (fin, île qui monte, pont de lumière, vraie fin), pas de menu pause
      else if (!this.busy) {
        this.hud!.showTitle(true);
        this.persist();
      }
    };
    this.input.onClick = (button) => {
      setInputMode('mouse');
      this.click(button === 2);
    };
    this.input.onHelp = () => this.requestHelp();
    this.input.onMute = () => toggleMute();
    // manette : démarre sans verrouillage de la souris
    this.gamepad = new GamepadInput(this.player);
    this.gamepad.onAct = (reverse) => {
      setInputMode('pad');
      this.click(reverse);
    };
    this.gamepad.onHelp = () => this.requestHelp();
    this.gamepad.onMute = () => this.toggleMute();
    this.gamepad.onStart = () => {
      if (this.playing) {
        this.playing = false;
        this.hud!.showTitle(true);
        this.persist();
      } else {
        this.audio.start();
        this.everStarted = true;
        this.playing = true;
        this.hud!.hideTitle();
      }
    };
  }

  /** Réglages de confort (champ de vision, axe vertical, balancement, guide lumineux). */
  applyComfort(s: Partial<Settings>): void {
    if (s.fov !== undefined) {
      this.camera.fov = s.fov;
      this.camera.updateProjectionMatrix();
    }
    if (s.invertY !== undefined) this.player.invertY = s.invertY;
    if (s.bob !== undefined) this.player.bobOn = s.bob;
    if (s.guides !== undefined) this.guidesOn = s.guides;
  }

  /** Qualité graphique : finesse de l'image, des ombres et distance de vue. */
  applyQuality(q: Quality): void {
    const ratio = { haute: 1.75, moyenne: 1.25, basse: 0.85 }[q];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, ratio));
    const size = { haute: 2048, moyenne: 1024, basse: 512 }[q];
    const shadow = this.lights.sun.shadow;
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size);
      shadow.map?.dispose();
      shadow.map = null;
      this.shadowAge = SHADOW_EVERY; // nouvelle carte : la dessiner dès l'image suivante
    }
    this.fogFar = { haute: 420, moyenne: 340, basse: 260 }[q];
    this.applyDay();
    this.resize();
  }

  /** Symboles des couleurs sur les panneaux de lumière (daltonisme). */
  setSymbols(on: boolean): void {
    for (const p of this.panels.values()) if (p instanceof LightPanel || p instanceof TiltView) p.setSymbols(on);
  }

  /** Applique la sauvegarde (ou l'état de départ). */
  private restore(): void {
    const solved = new Set(this.save.solved);
    this.restoring = true;
    for (const [id, panel] of this.panels) {
      const st = this.save.states[id];
      if (Array.isArray(st)) panel.applyState(st, true); // chaque vue valide son état (les plis ont une longueur variable)
      if (solved.has(id)) panel.markSolved();
    }
    this.restoring = false;
    this.updatePower(true);
    for (const id of SECRET_IDS) if (this.isSolved(id)) this.shards.add(null);
    this.boat.set(this.everything, !!this.save.departed);
    const p = this.save.player;
    if (p) this.player.place(p.x, p.z, p.yaw);
    else this.player.place(START.x, START.z, START.yaw);
  }

  isSolved(id: string): boolean {
    return this.save.solved.includes(id);
  }

  /** Allume les panneaux et ouvre les portes dont les conditions sont remplies. */
  private updatePower(instant: boolean): void {
    for (const spot of POWER) {
      const panel = this.panels.get(spot.id)!;
      const on = reqMet(spot.requires, (r) => this.isSolved(r));
      if (on && !panel.powered) {
        panel.setPowered(true);
        if (!instant) this.audio.power();
      }
    }
    for (const g of GATES) {
      const gv = this.gates.get(g.id)!;
      if (!gv.opening && reqMet(g.requires, (r) => this.isSolved(r))) {
        gv.opening = true;
        if (instant) {
          gv.open = 1;
          gv.setOpen(1);
        } else this.audio.rumble();
      }
    }
    let newCable = false;
    for (const id of this.save.solved) newCable = this.cables.light(id, instant) || newCable;
    if (newCable && !instant) this.audio.cable();
    // le jardin fini : la table d'orientation sort du sol
    if (this.isSolved(TOWERS.id) && this.mapRaiseTarget < 1) {
      this.mapRaiseTarget = 1;
      if (instant) {
        this.mapRaise = 1;
        this.mapTable.setRaise(1);
      } else this.audio.rumble();
    }
    const allees = ['a5', 'b6', 'c5', 'd6', 'tours'].filter((id) => this.isSolved(id)).length;
    const m = this.plazaCrystal.material as THREE.MeshStandardMaterial;
    m.emissive.set('#ffd98a').multiplyScalar(allees * 0.25);
    // chaque zone terminée donne un quart de lumière au phare ; le dernier panneau l'allume
    const steps = BEACON_STEPS.filter((id) => this.isSolved(id)).length;
    // après la transformation, l'aube se lève sur l'Île du Ciel (la vraie fin ramène la nuit)
    // … et après le départ de la barque, c'est le soir pour de bon : les lumières se voient
    this.dayTarget = this.finale || this.depart || this.save.departed ? 4 : this.save.sky ? 5 : steps;
    if (instant) {
      this.day = steps;
      this.applyDay();
    }
    const lamp = this.lighthouseLamp.material as THREE.MeshStandardMaterial;
    lamp.emissive.set('#ffe9b0').multiplyScalar((steps / 4) * (steps === 4 ? 2.5 : 1));
    if (this.isSolved(FINAL_ID) && !this.ended) {
      this.ended = true;
      this.beacon.visible = this.lhSink < 0.05;
      if (!instant) {
        this.audio.finale();
        if (this.hud) {
          // la caméra quitte le joueur et s'élève autour du phare pendant que la nuit tombe
          const p = this.player.position;
          this.cinematic = { t: 0, a0: Math.atan2(p.z - LIGHTHOUSE.z, p.x - LIGHTHOUSE.x) };
          this.hud.closeNote(); // un billet ouvert ne doit pas masquer la séquence
          this.noteAt = null;
        }
      }
      // sans séquence (chargement, tests) : la mer a déjà répondu
      if (!this.cinematic) this.answer.start(this.allSecrets(), true);
    }
    for (const s of this.shafts) {
      if (this.isSolved(s.id) && !s.mesh.visible && this.lhSink < 0.01) {
        s.mesh.visible = true;
        s.on = instant ? 1 : 0;
      }
    }
  }

  /** Où faire jaillir les étincelles d'une énigme résolue. */
  private sparkAt(p: PuzzleView): { at: THREE.Vector3; big: boolean } {
    const sec = SECRETS.find((q) => q.id === p.id);
    if (sec) return { at: secretLure(sec), big: false };
    if (p instanceof WorldLightPuzzle) {
      const c = towerCell(3, 0);
      return { at: new THREE.Vector3(c.x, heightAt(c.x, c.z) + TOWERS.beamY + 1, c.z), big: true };
    }
    const big = (p instanceof FoldView && p.place.kind === 'easel') || (p instanceof ShadowView && p.place.voxel > 0.5) || (p instanceof RootView && p.place.kind === 'pit');
    return { at: p.group.position.clone().add(new THREE.Vector3(0, big ? 5 : 1.4, 0)), big };
  }

  private restoring = false;

  private onPanelSolved(panel: PuzzleView): void {
    const id = panel.id;
    // la Grotte des Échos : rien ne s'ajoute à la progression ; un cristal pousse, et la suite
    if (isEchoId(id)) {
      this.echo.onSolved(panel);
      // le regard se relève un peu, pour voir le cristal aller se planter dans la paroi d'en face
      this.player.guideUp(0.35, 0.6, 1.8);
      this.stuck.delete(id);
      this.helpLevel.delete(id);
      this.gestureHelp.delete(id);
      this.followHelp.delete(id);
      this.persist();
      return;
    }
    // pendant le chargement, une feuille déjà résolue se signale : on la note sans fête ni
    // sauvegarde (sauvegarder ici écraserait les états des panneaux pas encore restaurés)
    if (this.restoring) {
      if (!this.save.solved.includes(id)) this.save.solved.push(id);
      return;
    }
    // le Grand Plateau : la vraie fin
    if (id === GRAND_PLATEAU.id && !this.save.solved.includes(id) && this.hud) this.startFinale();
    // la Racine-mère : le phare remonte
    if (id === RACINE_MERE.id && !this.save.solved.includes(id) && this.hud) this.startRoots();
    // le Grand Mobile : tout tient
    if (id === GRAND_MOBILE.id && !this.save.solved.includes(id)) {
      if (this.hud) this.startObsEnd();
      else this.observatory.setGlow(1);
    }
    // le Grand Lac : le lac chante
    if (id === GRAND_LAC.id && !this.save.solved.includes(id)) {
      if (this.hud) this.startGivreEnd();
      else this.givre.setGlow(1);
    }
    // une carte du ciel tracée : sa constellation s'allume au-dessus de l'île
    const star = STAR_IDS.indexOf(id);
    if (star >= 0) this.atlas.setConstellation(star, true);
    // le Grand Atlas : tout le ciel se relie
    if (id === GRAND_ATLAS.id && !this.save.solved.includes(id)) {
      if (this.hud) this.startAtlasEnd();
      else this.atlas.setGlow(1);
    }
    // la Grande Écluse : la Bulle répond au phare
    if (id === GRANDE_ECLUSE.id && !this.save.solved.includes(id)) {
      if (this.hud) this.startEcluse();
      else this.bubble.setGlow(1);
    }
    if (this.save.solved.includes(id) === false && SECRET_IDS.includes(id)) {
      this.shards.add(this.sparkAt(panel).at);
      this.audio.finale();
      // le dernier éclat trouvé après la fin : les lanternes partent à leur tour
      if (this.answer.answered && ISLAND_SECRET_IDS.includes(id) && ISLAND_SECRET_IDS.every((s) => s === id || this.isSolved(s))) this.answer.bringLanterns();
    }
    if (this.save.solved.includes(id) === false) {
      const s = this.sparkAt(panel);
      this.sparks.burst(s.at, new THREE.Color('#ffaa2e'), s.big ? 220 : 70, s.big ? 3 : 0.7);
      navigator.vibrate?.([30, 50, 70]);
    }
    const was = this.everything;
    if (!this.save.solved.includes(id)) this.save.solved.push(id);
    // le 100 % : la barque de papier attend sur la plage
    if (!was && this.everything && !this.save.departed) {
      this.boat.set(true, false);
      window.setTimeout(() => this.audio.boatReady(), 2600);
    }
    this.helpLevel.delete(id);
    this.gestureHelp.delete(id);
    this.followHelp.delete(id);
    // sans la séquence (tests) : le phare remonte aussitôt
    if (id === RACINE_MERE.id && !this.rootsEnd) this.applyDeep();
    this.audio.solved();
    // l'ouverture des portes et l'allumage suivent le câble
    window.setTimeout(() => this.updatePower(false), 900);
    this.echo.refreshUnlocks();
    this.persist();
  }

  private persist(): void {
    if (this.rewinding) return;
    for (const [id, panel] of this.panels) if (!isEchoId(id)) this.save.states[id] = panel.state;
    this.save.player = { x: this.player.position.x, z: this.player.position.z, yaw: this.player.yaw };
    writeSave(this.save);
  }

  private reset(): void {
    clearSave();
    window.location.reload();
  }

  private click(reverse: boolean): void {
    // un billet ouvert se range au clic suivant
    if (this.hud?.noteOpen) {
      this.hud.closeNote();
      this.noteAt = null;
      return;
    }
    if (this.hoveredNote) {
      this.readNote(this.hoveredNote);
      return;
    }
    if (this.hoveredBoat) {
      this.startDepart();
      return;
    }
    if (this.hoveredBalloon) {
      this.startFlight();
      return;
    }
    if (this.scope) {
      this.endScope();
      return;
    }
    if (this.hoveredScope) {
      this.startScope(this.scopeFrom);
      return;
    }
    if (this.hoveredEcho) {
      this.audio.click();
      this.echo.press(this.hoveredEcho);
      return;
    }
    if (!this.hovered) return;
    this.interactPanel(this.hovered.panel.id, this.hovered.k, reverse);
  }

  /** Action sur une pièce (clic du joueur ou test automatisé). */
  interactPanel(id: string, k: number, reverse = false): string {
    const panel = this.panels.get(id);
    if (!panel) return 'locked';
    const r = panel.interact(k, reverse);
    if (r === 'ok') {
      this.audio.click();
      navigator.vibrate?.(8);
      this.save.states[id] = panel.state;
      writeSave(this.save);
    } else if (r === 'denied') this.audio.denied();
    return r;
  }

  /** Oriente le regard du joueur vers une pièce d'un panneau (tests). */
  aimAt(id: string, k: number): void {
    const panel = this.panels.get(id);
    const pick = panel?.pickables.find((p) => p.userData.k === k);
    if (!pick) throw new Error(`pièce ${id}/${k} introuvable`);
    panel!.group.updateMatrixWorld(true);
    const aim = pick.userData.aim as THREE.Vector3 | undefined;
    const target = aim ? pick.localToWorld(aim.clone()) : pick.getWorldPosition(new THREE.Vector3());
    const d = target.sub(this.player.position);
    const yaw = Math.atan2(-d.x, -d.z);
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    this.player.place(this.player.position.x, this.player.position.z, yaw, pitch);
  }

  /** portée de la plus grande énigme (calculée une fois) */
  private maxReach = 0;

  private updateHover(): void {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    // chaque énigme a sa portée (les grandes, Grand Pli et Cadran, se manipulent de loin)
    this.maxReach ||= Math.max(REACH, BALLOON_REACH, ...[...this.panels.values()].map((p) => p.reach));
    this.raycaster.far = this.maxReach;
    const candidates: THREE.Object3D[] = [];
    for (const p of this.panels.values()) {
      if (!p.powered || p.solved) continue;
      if (p instanceof LightPanel && p.group.position.distanceToSquared(this.camera.position) > 25) continue;
      candidates.push(...p.pickables);
    }
    // la première pièce touchée qui est à portée de son énigme
    const hit = candidates.length
      ? this.raycaster.intersectObjects(candidates, false).find((h) => h.distance <= (h.object.userData.panel as PuzzleView).reach)
      : undefined;
    // un billet du gardien, plus proche qu'une pièce d'énigme ?
    const notePicks = [...this.notes.pickables, ...(this.save.sky ? this.skyNotes.pickables : []), ...(this.save.deep ? this.caveNotes.pickables : []), ...(this.save.bubble ? this.bubbleNotes.pickables : []), ...(this.save.observatory ? this.obsNotes.pickables : []), ...(this.save.givre ? this.givreNotes.pickables : []), ...(this.save.atlas ? this.atlasNotes.pickables : [])];
    const noteHit = this.raycaster.intersectObjects(notePicks, false)[0];
    const note = noteHit && noteHit.distance <= NOTE_REACH && (!hit || noteHit.distance < hit.distance) ? (noteHit.object.userData.note as string) : null;
    if (note !== this.hoveredNote) {
      this.hoveredNote = note;
      for (const n of [this.notes, this.skyNotes, this.caveNotes, this.bubbleNotes, this.obsNotes, this.givreNotes, this.atlasNotes]) n.setHover(note);
    }
    // la barque du 100 %, au bord de l'eau
    const boatHit = this.boat.waiting && !this.busy ? this.raycaster.intersectObject(this.boat.pick, false)[0] : undefined;
    const boat = !!boatHit && boatHit.distance <= BOAT_REACH && !note && (!hit || boatHit.distance < hit.distance);
    if (boat !== this.hoveredBoat) {
      this.hoveredBoat = boat;
      this.boat.setHover(boat);
    }
    // la lunette de l'Observatoire
    // (ou sa jumelle, au bord de l'Atlas)
    const onAtlas = this.onAtlas(this.player.position);
    this.scopeFrom = onAtlas ? 'atlas' : 'phare';
    const scopeHit = !this.busy && (this.inObs(this.player.position) || onAtlas) && !boat ? this.raycaster.intersectObject(onAtlas ? this.atlas.scopePick : this.observatory.scopePick, false)[0] : undefined;
    this.hoveredScope = !!scopeHit && scopeHit.distance <= 3.5 && !note && (!hit || scopeHit.distance < hit.distance);
    // la montgolfière (à la galerie du phare, ou sur l'île de givre)
    const balloonHit = this.balloon.group.visible && !this.busy && !boat ? this.raycaster.intersectObject(this.balloon.pick, false)[0] : undefined;
    const balloon = !!balloonHit && balloonHit.distance <= BALLOON_REACH && !note && (!hit || balloonHit.distance < hit.distance);
    if (balloon !== this.hoveredBalloon) {
      this.hoveredBalloon = balloon;
      this.balloon.setHover(balloon);
    }
    // les boutons de taille de la Grotte des Échos (ceux des alcôves allumées)
    let echoBtn: THREE.Mesh | null = null;
    if (this.nearEcho && !this.busy && !note && !boat) {
      const live = this.echo.world.buttons.filter((b) => b.parent!.parent!.visible);
      const eh = this.raycaster.intersectObjects(live, false)[0];
      if (eh && eh.distance <= 3.5 && (!hit || eh.distance < hit.distance)) echoBtn = eh.object as THREE.Mesh;
    }
    if (echoBtn !== this.hoveredEcho) {
      this.hoveredEcho = echoBtn;
      this.echo.world.hoverButton(echoBtn);
    }
    const next = hit && !note && !boat && !echoBtn && !this.hoveredBalloon && !this.hoveredScope ? { panel: hit.object.userData.panel as PuzzleView, k: hit.object.userData.k as number } : null;
    if (this.hovered && (!next || next.panel !== this.hovered.panel || next.k !== this.hovered.k)) {
      this.hovered.panel.setHover(null);
    }
    this.hovered = next;
    if (next) next.panel.setHover(next.k);
    this.hud?.setCrosshairActive(!!next || !!note || boat || !!echoBtn || this.hoveredBalloon || this.hoveredScope);
    // la carte d'un billet se range quand on s'éloigne
    if (this.noteAt && this.hud?.noteOpen && this.noteAt.distanceTo(this.player.position) > 3) {
      this.hud.closeNote();
      this.noteAt = null;
    }
    // l'aide désigne la pièce visée : montrer le bon bouton
    const help = next && this.gestureHelp.has(next.panel.id) ? next.panel.activeHint() : null;
    this.hud?.setMouseHint(help && help.k === next!.k ? (help.reverse ? 'right' : 'left') : null);
    // dans un coin : ce que font les deux boutons sur la pièce visée (pliage ou tuyau à double sens)
    const gesture = next?.panel.gestureHint?.(next.k) ?? null;
    this.hud?.setGestureHint(gesture, inputMode(), help && help.k === next!.k ? (help.reverse ? 'alt' : 'main') : null);
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /**
   * Démarre la boucle. Avant, les shaders de tout le monde (toutes les îles) se compilent en
   * parallèle, sans geler la page, pendant que le voile du démarrage s'anime : plus d'à-coup à la
   * première image, ni en arrivant dans une nouvelle zone. Au plus quelques secondes : au-delà,
   * on démarre quand même (le reste se compilera en chemin).
   */
  async start(): Promise<void> {
    this.running = true;
    if (!this.opts.test && this.renderer.extensions.has('KHR_parallel_shader_compile')) {
      const t0 = performance.now();
      await Promise.race([this.renderer.compileAsync(this.scene, this.camera), new Promise((r) => setTimeout(r, 5000))]).catch(() => undefined);
      this.compileMs = Math.round(performance.now() - t0);
    }
    this.renderer.setAnimationLoop(() => this.frame());
  }
  /** durée de la précompilation des shaders (diagnostic) */
  compileMs = 0;

  private frame(): void {
    this.timer.update();
    const dt = Math.min(0.05, this.timer.getDelta());
    this.time += dt;
    if (!this.rise && !this.lift && !this.finale && !this.bascule && !this.passage && !this.rootsEnd && !this.appel && !this.dive && !this.ecluse && !this.depart && !this.obsEnd && !this.givreEnd && !this.flight && !this.starTrip && !this.atlasEnd) this.player.update(dt);
    if (this.cameraOverride) {
      this.camera.position.copy(this.cameraOverride.pos);
      this.camera.lookAt(this.cameraOverride.target);
    }
    // la passe d'ombre redessine tout ce qui projette une ombre (20 à 35 % des appels de dessin) :
    // refaite aussitôt quand la zone d'ombre suit le joueur ou que le soleil bouge, sinon une image
    // sur SHADOW_EVERY (ce qui bouge de soi-même, pièces, portes, plateaux, reste fluide à l'œil)
    const shadowMoved = this.lights.follow(this.cameraOverride ? this.cameraOverride.target : this.player.position);
    if (shadowMoved || ++this.shadowAge >= SHADOW_EVERY) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowAge = 0;
    }
    this.water.update(this.time);
    this.cables.update(dt);
    for (const p of this.panels.values()) {
      const lectern = p instanceof RootView && p.place.kind === 'lectern';
      const small = p instanceof LightPanel || (p instanceof FoldView && p.place.kind === 'desk') || (p instanceof ShadowView && p.place.voxel < 0.5) || lectern;
      if (!small) {
        p.update(dt, this.time);
        continue;
      }
      const d2 = p.group.position.distanceToSquared(this.camera.position);
      // pupitres des racines : beaucoup de tuiles, détail seulement de près
      if (lectern) {
        p.setDetail(d2 < 26 * 26);
        if (d2 < 26 * 26) p.update(dt, this.time);
        continue;
      }
      if (p instanceof LightPanel) p.setLevel(d2 < 32 * 32 ? 2 : d2 < 70 * 70 ? 1 : 0);
      else p.setDetail(d2 < 55 * 55);
      if (d2 < 55 * 55) p.update(dt, this.time);
    }
    for (const g of this.gates.values()) {
      if (g.opening && g.open < 1) {
        g.open = Math.min(1, g.open + dt / 2.5);
        g.setOpen(g.open);
      }
    }
    this.plazaCrystal.rotation.y += dt * 0.2;
    if (this.beacon.visible) this.beacon.rotation.y += dt * 0.35;
    this.shards.update(dt);
    this.notes.update(this.time);
    this.skyNotes.update(this.time);
    this.caveNotes.update(this.time);
    this.sky.update(this.time);
    this.cave.update(this.time);
    if (this.rise) this.updateRise(dt);
    if (this.lift) this.updateLift(dt);
    if (this.finale) this.updateFinale(dt);
    if (this.bascule) this.updateBascule(dt);
    if (this.passage) this.updatePassage(dt);
    if (this.rootsEnd) this.updateRoots(dt);
    if (this.appel) this.updateAppel(dt);
    if (this.dive) this.updateDive(dt);
    if (this.ecluse) this.updateEcluse(dt);
    if (this.obsEnd) this.updateObsEnd(dt);
    if (this.givreEnd) this.updateGivreEnd(dt);
    if (this.depart) this.updateDepart(dt);
    if (this.flight) this.updateFlight(dt);
    if (this.scope) this.updateScope(dt);
    if (this.starTrip) this.updateStarTrip(dt);
    if (this.atlasEnd) this.updateAtlasEnd(dt);
    this.walkAtlas();
    this.updateFinish();
    this.boat.update(this.time, this.camera.position);
    this.checkLift();
    this.checkPassage();
    this.checkBubbleStones();
    this.checkEchoPassage();
    this.checkObsPassage();
    this.updateLighthouseDoor(dt);
    this.updateBalloon(this.time);
    this.updateLakeBlocks();
    // la neige tombe, l'aurore ondule (la nuit surtout)
    this.givre.update(this.time, dt, this.camera.position, THREE.MathUtils.clamp((this.day - 3.6) / 1.4, 0, 1));
    this.observatory.update(this.time);
    if (this.atlasShown) {
      this.atlas.update(this.time, dt);
      this.atlasPlan.mirror(this.grandAtlas);
      this.atlasPlan.update(dt, this.time);
    }
    this.obsNotes.update(this.time);
    this.givreNotes.update(this.time);
    this.atlasNotes.update(this.time);
    this.echo.update(dt, this.time);
    this.bubble.setOpen(this.bubbleOpen);
    this.bubble.update(this.time);
    this.bubbleNotes.update(this.time);
    this.checkBascule(dt);
    if (this.cameraOverride) {
      // la caméra des séquences a pu bouger pendant la mise à jour
      this.camera.position.copy(this.cameraOverride.pos);
      this.camera.lookAt(this.cameraOverride.target);
    }
    this.updateCaveMix(dt);
    this.updateAtlasMix();
    this.updateObsView();
    this.answer.update(dt, this.time);
    if (this.shards.complete) {
      const hue = (this.time * 0.05) % 1;
      for (const c of this.beacon.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHSL(hue, 0.7, 0.75);
      (this.plazaCrystal.material as THREE.MeshStandardMaterial).emissive.setHSL((hue + 0.5) % 1, 0.8, 0.5);
    }
    this.glintClock += dt;
    if (this.glintClock > 3.5) {
      this.glintClock = 0;
      this.glintSecrets();
    }
    this.sparks.update(dt);
    this.goalRings.update(this.time);
    this.updateFollowHelp(dt);
    this.updateLures(this.time);
    this.updateMapTable(dt);
    this.updateDay(dt);
    // après la fin du phare, le guide revient pour les zones de la suite (ciel, racines)
    this.guides.update(this.time, this.guidesOn && (!this.ended || !!this.save.sky) && !this.busy);
    this.gamepad?.poll(dt, this.playing);
    if (this.playing) this.save.playTime = (this.save.playTime ?? 0) + dt;
    this.atelierUpdate(this.time);
    this.decorUpdate(this.time);
    this.lifeUpdate(this.time, dt);
    WIND.uWindTime.value = this.time;
    for (const s of this.shafts) {
      if (!s.mesh.visible) continue;
      s.on = Math.min(1, s.on + dt * 0.4);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 * s.on * (0.85 + 0.15 * Math.sin(this.time * 3));
    }
    this.updateHover();
    this.audio.setSeaProximity(this.caveMix > 0.5 ? 0.15 : 1 - Math.min(1, Math.max(0, (this.player.position.y - 2) / 6)));
    this.musicClock += dt;
    if (this.musicClock >= 0.5) {
      this.updateMusic(this.musicClock);
      this.musicClock = 0;
    }
    this.stuckClock += dt;
    if (this.stuckClock >= 1) {
      this.updateStuck(this.stuckClock);
      this.stuckClock = 0;
    }
    this.saveTimer += dt;
    if (this.saveTimer > 5 && this.playing) {
      this.saveTimer = 0;
      this.persist();
    }
    this.renderer.info.reset();
    this.renderer.render(this.scene, this.camera);
    this.lastDrawCalls = this.renderer.info.render.calls;
    this.frames++;
  }

  // ── outils pour les tests automatisés ───────────────────────────────────

  /** Place le joueur devant un panneau. */
  view(id: string): void {
    // l'Atlas : devant un pupitre, le regard sur la carte du ciel ; le Grand Atlas, depuis le bord
    const starSpot = STAR_PANELS.find((p) => p.id === id);
    if (starSpot) {
      const st = standPoint(starSpot, 1.5);
      this.player.place(st.x, st.z, starSpot.yaw, -0.15);
      return;
    }
    if (id === GRAND_ATLAS.id) {
      // devant son plan, au bord de la place : le plan en bas, les pierres au-delà
      this.player.place(ATLAS_PLAN.x, ATLAS_PLAN.z + 2.4, 0, -0.24);
      return;
    }
    // le Lac de Givre : devant une table de glisse, le regard plongé dessus
    const frostSpot = FROST_PANELS.find((p) => p.id === id);
    if (frostSpot) {
      const st = standPoint(frostSpot, 1.45);
      this.player.place(st.x, st.z, frostSpot.yaw, -0.62);
      return;
    }
    // le Grand Lac : au bord sud, face au lac
    if (id === GRAND_LAC.id) {
      this.player.place(GRAND_LAC.x, GRAND_LAC.z + 14, 0, -0.35);
      return;
    }
    // l'Observatoire : devant un mobile, ou face au Grand Mobile (on lève les yeux)
    const mobileSpot = MOBILE_PANELS.find((p) => p.id === id);
    if (mobileSpot) {
      const st = standPoint(mobileSpot, 1.7);
      this.player.place(st.x, st.z, mobileSpot.yaw, 0.05);
      return;
    }
    if (id === GRAND_MOBILE.id) {
      this.player.place(GRAND_MOBILE.x, GRAND_MOBILE.z + 5.5, 0, 0.45);
      return;
    }
    // une alcôve de la Grotte des Échos : devant son module, à la bonne distance
    const echoSpot = ECHO_MODULES.find((m) => `echo-${m.kind}` === id);
    if (echoSpot) {
      const [d, pitch] = ({ lumiere: [1.6, -0.55], pliage: [1.5, -0.6], ombres: [2.3, -0.25], inclinaison: [1.5, -0.6], racines: [1.5, -0.6], vases: [2.6, -0.05], mobiles: [1.7, 0.05], glisse: [1.45, -0.62], atlas: [1.5, -0.2], phare: [2.0, -0.5], pochoir: [1.5, -0.6] } as const)[echoSpot.kind];
      const st = standPoint(echoSpot, d);
      this.player.place(st.x, st.z, echoSpot.yaw, pitch);
      return;
    }
    const vaseSpot = VASE_PANELS.find((p) => p.id === id);
    if (vaseSpot) {
      const s = standPoint(vaseSpot, 2.6);
      this.player.place(s.x, s.z, vaseSpot.yaw, -0.05);
      return;
    }
    if (id === GRANDE_ECLUSE.id) {
      this.player.place(GRANDE_ECLUSE.x, GRANDE_ECLUSE.z + 15, 0, 0.18);
      return;
    }
    const rootSpot = ROOT_PANELS.find((p) => p.id === id);
    if (rootSpot) {
      const s = standPoint(rootSpot, 1.5);
      this.player.place(s.x, s.z, rootSpot.yaw, -0.6);
      return;
    }
    if (id === RACINE_MERE.id) {
      // au bord de la fosse, on regarde la Racine-mère en contrebas
      this.player.place(CAVE.x + 9.5, CAVE.z + 3, Math.PI / 2 - 0.305, -0.42);
      return;
    }
    const tiltSpot = SKY_PANELS.find((p) => p.id === id);
    if (tiltSpot) {
      const s = standPoint(tiltSpot, 1.5);
      this.player.place(s.x, s.z, tiltSpot.yaw, -0.6);
      return;
    }
    if (id === GRAND_PLATEAU.id) {
      this.player.place(GRAND_PLATEAU.x, GRAND_PLATEAU.z + 11, 0, -0.6);
      return;
    }
    if (id === GRAND_PLI.id) {
      this.player.place(GRAND_PLI.x, GRAND_PLI.z + 10.5, 0, 0.12);
      return;
    }
    if (id === CADRAN.id) {
      this.player.place(CADRAN.x - 7, CADRAN.z + 10, -0.6, -0.1);
      return;
    }
    const sec = SECRETS.find((p) => p.id === id);
    if (sec) {
      if (sec.kind === 'world-light') this.player.place(SECRET_PLAGE.x0 + 8, SECRET_PLAGE.z0 + 13, 0, -0.35);
      else if (sec.kind === 'fold-easel') {
        const d = 6.5;
        this.player.place(sec.x + Math.sin(sec.yaw) * d, sec.z + Math.cos(sec.yaw) * d, sec.yaw, 0.05);
      } else if (sec.kind === 'tilt' || sec.kind === 'roots') {
        const st = standPoint(sec, 1.5);
        this.player.place(st.x, st.z, sec.yaw, -0.6);
      } else if (sec.kind === 'shadow') {
        const yaw = sec.yaw - 0.4;
        this.player.place(sec.x + Math.sin(yaw) * 2.3, sec.z + Math.cos(yaw) * 2.3, yaw, -0.22);
      } else {
        const st = standPoint(sec, 1.55);
        this.player.place(st.x, st.z, sec.yaw, -0.5);
      }
      return;
    }
    const fin = FINAL_PANELS.find((p) => p.id === id);
    if (fin) {
      const s = standPoint(fin, fin.kind === 'fold' ? 1.55 : 1.55);
      this.player.place(s.x, s.z, fin.yaw, -0.5);
      return;
    }
    const shadow = SHADOW_PANELS.find((p) => p.id === id);
    if (shadow) {
      // de trois quarts : on voit l'objet et les deux murs
      const yaw = shadow.yaw - 0.4;
      this.player.place(shadow.x + Math.sin(yaw) * 2.3, shadow.z + Math.cos(yaw) * 2.3, yaw, -0.22);
      return;
    }
    const fold = FOLD_PANELS.find((p) => p.id === id);
    if (fold) {
      const s = standPoint(fold, 1.55);
      this.player.place(s.x, s.z, fold.yaw, -0.55);
      return;
    }
    if (id === TOWERS.id) {
      // belvédère : devant la dernière allée, regard vers les tours
      this.player.place(4, 1, 0, 0.02);
      return;
    }
    const spot = PANELS.find((p) => p.id === id);
    if (!spot) throw new Error(`panneau ${id} inconnu`);
    const s = standPoint(spot, 1.55);
    this.player.place(s.x, s.z, spot.yaw, -0.5);
  }

  /** Résout un panneau avec la solution du solveur (s'il est alimenté). */
  solvePanel(id: string): boolean {
    const panel = this.panels.get(id);
    if (!panel || !panel.powered || panel.solved) return false;
    const sol = panel.solution();
    if (!sol) return false;
    panel.applyState(sol);
    return panel.solved;
  }

  /** mode test : la grotte visitée sans la bascule (ses pierres de passage marchent quand même) */
  private caveVisit = false;

  /** Mode test : aller à un lieu, sans rien résoudre ni changer (la grotte s'ouvre pour l'occasion). */
  teleportTo(id: string): void {
    const p = PLACES.find((q) => q.id === id);
    if (!p) return;
    if (p.needs === 'sky' && !this.save.sky) {
      this.hud?.notify("L'Île du Ciel n'est pas encore montée.");
      return;
    }
    // la grotte n'a pas d'autre accès que la bascule : on ouvre ses pierres de passage pour pouvoir
    // en ressortir, sans toucher au phare ni à la sauvegarde
    if (p.needs === 'deep' && !this.save.deep) {
      this.cave.setOpen(true);
      this.caveVisit = true;
    }
    if (p.needs === 'bubble') this.bubbleVisit = true;
    this.player.place(p.x, p.z, p.yaw, 0);
    this.snapCave = true;
  }

  /** Énigmes du mode test, groupées par zone, dans l'ordre de progression. */
  private cheatList(): CheatList {
    const named: Record<string, string> = { tours: 'Tours-Miroirs', 'grand-pli': 'Grand Pli', cadran: 'Cadran', [FINAL_ID]: `${FINAL_ID} (finale)` };
    const item = (id: string) => ({ id, label: named[id] ?? id });
    return [
      { group: 'Zone 1 · Lumière', items: [...PANELS.map((p) => p.id), TOWERS.id].map(item) },
      { group: 'Zone 2 · Pliage', items: [...FOLD_PANELS.map((p) => p.id), GRAND_PLI.id].map(item) },
      { group: 'Zone 3 · Ombres', items: [...SHADOW_PANELS.map((p) => p.id), CADRAN.id].map(item) },
      { group: 'Zone 4 · Phare', items: FINAL_PANELS.map((p) => item(p.id)) },
      { group: 'Zone 5 · Ciel', items: SKY_IDS.map((id) => ({ id, label: id === GRAND_PLATEAU.id ? 'Grand Plateau (vraie fin ?)' : id })) },
      { group: 'Zone 6 · Racines', items: ROOT_IDS.map((id) => ({ id, label: id === RACINE_MERE.id ? 'Racine-mère' : id })) },
      { group: 'Zone 7 · Bulle', items: VASE_IDS.map((id) => ({ id, label: id === GRANDE_ECLUSE.id ? 'Grande Écluse' : id })) },
      { group: 'Zone 8 · Observatoire', items: MOBILE_IDS.map((id) => ({ id, label: id === GRAND_MOBILE.id ? 'Grand Mobile' : id })) },
      { group: 'Zone 9 · Lac de Givre', items: FROST_IDS.map((id) => ({ id, label: id })) },
      { group: 'Zone 10 · Atlas des étoiles', items: STAR_IDS.map((id) => ({ id, label: id === GRAND_ATLAS.id ? 'Grand Atlas' : id })) },
      { group: 'Éclats (secrets)', items: SECRET_IDS.map((id) => ({ id, label: `Éclat : ${id.replace('eclat-', '')}` })) },
    ];
  }

  /**
   * Mode test : résout dans l'ordre de progression ce qui précède l'énigme choisie (« before »),
   * ou jusqu'à elle incluse (« upto »), ou tout (« all »), puis place le joueur devant.
   * Sans fanfare ni étincelles ; portes, câbles et lumière du jour suivent, et l'on sauvegarde.
   */
  cheat(action: CheatAction, id: string): void {
    // les énigmes du ciel : l'île monte d'abord (sans la séquence)
    // … et pour les Racines, la grotte est ouverte (sans la bascule)
    const all = action === 'all' || action === 'every';
    // tout résoudre, c'est aussi la Bulle : on la compte comme visitée (sa carte, ses billets)
    const bubbleTarget = all || VASE_IDS.includes(id) || MOBILE_IDS.includes(id) || FROST_IDS.includes(id) || STAR_IDS.includes(id);
    const deepTarget = all || ROOT_IDS.includes(id) || bubbleTarget;
    const skyTarget = deepTarget || SKY_IDS.includes(id);
    // revenir en arrière : si des énigmes au-delà du point choisi sont déjà résolues, on réécrit
    // la sauvegarde exactement à ce point et on recharge (le plus sûr pour tout remettre à zéro)
    if (action === 'before' || action === 'upto') {
      const order = POWER.map((p) => p.id);
      const at = order.indexOf(id);
      if (at >= 0) {
        const keep = order.slice(0, action === 'before' ? at : at + 1);
        const later = order.slice(keep.length);
        if (later.some((t) => this.isSolved(t))) {
          this.rewind(keep, skyTarget, deepTarget, bubbleTarget, id);
          return;
        }
      }
    }
    if (skyTarget && !this.save.sky) {
      this.save.sky = true;
      this.setSkyRisen(true);
      this.dayTarget = 5;
    }
    if (deepTarget && !this.save.deep) {
      this.save.deep = true;
      this.applyDeep();
    }
    // la Bulle : on y va directement (sans la plongée)
    if (bubbleTarget && !this.save.bubble) this.save.bubble = true;
    // l'Atlas : on y est passé par la lunette (sa carte, ses billets)
    if ((all || STAR_IDS.includes(id)) && !this.save.atlas) this.save.atlas = true;
    if (action !== 'goto') {
      const order = POWER.map((p) => p.id);
      const at = order.indexOf(id);
      const until = all ? order.length : at < 0 ? 0 : action === 'before' ? at : at + 1;
      const targets = new Set(order.slice(0, until));
      // le 100 % : les éclats aussi
      const shardsBefore = SECRET_IDS.filter((s) => this.isSolved(s)).length;
      if (action === 'every') for (const s of SECRET_IDS) targets.add(s);
      // un Éclat ne dépend de rien : « jusqu'ici » le résout seul (avec son éclat qui s'envole)
      if (at < 0 && action === 'upto' && SECRET_IDS.includes(id)) this.solvePanel(id);
      this.restoring = true;
      for (let progress = true; progress; ) {
        progress = false;
        for (const t of targets) {
          if (this.solvePanel(t)) {
            this.updatePower(true);
            progress = true;
          }
        }
      }
      this.restoring = false;
      this.updatePower(true);
      this.applyDeep();
      // les éclats résolus d'un coup rejoignent la lampe
      for (let i = SECRET_IDS.filter((s) => this.isSolved(s)).length - shardsBefore; i > 0; i--) this.shards.add(null);
      if (this.answer.answered && this.allSecrets()) this.answer.bringLanterns();
      this.boat.set(this.everything, !!this.save.departed);
      this.persist();
    }
    this.echo.refreshUnlocks();
    if (action === 'every') this.player.place(BOAT_AT.x + 2, BOAT_AT.z - 6, Math.atan2(2, -6), 0);
    else this.view(action === 'all' ? FINAL_ID : id);
    this.snapCave = true;
    this.refreshJournal();
  }

  /**
   * Mode test, retour en arrière : la progression devient exactement `keep` (les Éclats trouvés
   * restent), les énigmes suivantes repartent de zéro, l'île du ciel redescend si l'on revient
   * avant la finale, et l'on se retrouve devant l'énigme choisie après rechargement.
   */
  private rewind(keep: string[], skyTarget: boolean, deepTarget: boolean, bubbleTarget: boolean, id: string): void {
    const kept = new Set(keep);
    const save = this.save;
    save.solved = save.solved.filter((s) => kept.has(s) || SECRET_IDS.includes(s));
    for (const k of keep) if (!save.solved.includes(k)) save.solved.push(k);
    for (const sid of Object.keys(save.states)) if (!kept.has(sid) && !SECRET_IDS.includes(sid)) delete save.states[sid];
    // les énigmes gardées : on enregistre leur état résolu
    for (const k of keep) {
      const sol = this.panels.get(k)?.solution();
      if (sol) save.states[k] = sol;
    }
    save.sky = skyTarget || (kept.has(FINAL_ID) && !!save.sky);
    save.deep = deepTarget || (kept.has(GRAND_PLATEAU.id) && !!save.deep);
    // la Bulle ne reste « visitée » que si l'on revient après la Racine-mère ; la barque repart à zéro
    save.bubble = bubbleTarget || (kept.has(RACINE_MERE.id) && !!save.bubble);
    // l'Atlas reste « visité » si l'on revient vers l'une de ses cartes, ou après le Grand Lac
    save.atlas = STAR_IDS.includes(id) || (kept.has(GRAND_LAC.id) && !!save.atlas);
    save.departed = false;
    this.view(id);
    save.player = { x: this.player.position.x, z: this.player.position.z, yaw: this.player.yaw };
    writeSave(save);
    this.rewinding = true;
    window.location.reload();
  }
  /** un retour en arrière recharge la page : plus de sauvegarde automatique d'ici là */
  private rewinding = false;

  /** Mode test : une séquence rejouée, et de quoi tout remettre comme avant. */
  replaying: { which: Cinematic; sky: boolean; x: number; z: number; yaw: number; beacon: boolean } | null = null;

  /** Rejoue une cinématique sans toucher à la progression. */
  replay(which: Cinematic): void {
    if (this.busy) return;
    const p = this.player.position;
    this.replaying = { which, sky: !!this.save.sky, x: p.x, z: p.z, yaw: this.player.yaw, beacon: this.beacon.visible };
    if (which === 'phare') {
      // le phare se rallume : faisceau, caméra qui s'élève, carte de fin
      this.beacon.visible = true;
      this.hudEndingShown = false;
      this.cinematic = { t: 0, a0: Math.atan2(p.z - LIGHTHOUSE.z, p.x - LIGHTHOUSE.x) };
      this.audio.finale();
    } else if (which === 'ile') {
      // l'île repart sous la mer, puis remonte
      this.setSkyRisen(false);
      this.startRise();
    } else if (which === 'bascule') {
      this.setSkyRisen(true);
      this.startBascule();
    } else if (which === 'appel') {
      this.startAppel();
    } else if (which === 'ecluse') {
      this.bubble.setGlow(0);
      this.startEcluse();
    } else if (which === 'mobile') {
      this.observatory.setGlow(0);
      this.startObsEnd();
    } else if (which === 'givre') {
      this.givre.setGlow(0);
      this.startGivreEnd();
    } else if (which === 'atlas') {
      this.atlas.setGlow(0);
      this.startAtlasEnd();
    } else if (which === 'barque') {
      this.boat.set(true, false);
      this.startDepart();
    } else if (which === 'racines') {
      // la grotte éteinte et le phare enfoncé, puis tout se relie
      this.cave.setGlow(0);
      this.setLighthouseSink(1);
      this.startRoots();
    } else {
      // la vraie fin : il faut l'île à sa place pour la regarder
      this.setSkyRisen(true);
      this.finaleShown = false;
      this.startFinale();
    }
  }

  /** Fin d'une séquence rejouée : île, phare, joueur et heure du jour comme avant. */
  private endReplay(): void {
    const r = this.replaying!;
    this.replaying = null;
    this.cinematic = null;
    this.finale = null;
    this.rootsEnd = null;
    this.appel = null;
    this.ecluse = null;
    if (this.obsEnd) {
      this.obsEnd = null;
      this.observatory.setGlow(this.isSolved(GRAND_MOBILE.id) ? 1 : 0);
    }
    if (this.givreEnd) {
      this.givreEnd = null;
      this.givre.setGlow(this.isSolved(GRAND_LAC.id) ? 1 : 0);
    }
    if (this.atlasEnd) {
      this.atlasEnd = null;
      this.applyAtlasSky();
    }
    if (this.depart) {
      this.depart = null;
      this.boat.set(this.everything, !!this.save.departed);
    }
    if (this.bascule) {
      this.bascule = null;
      this.sky.setTilt(0);
      for (const g of this.skyGroups()) if (g.parent !== this.scene) this.scene.attach(g);
    }
    this.hud?.fade(0, 300);
    this.cameraOverride = null;
    this.setSkyRisen(r.sky);
    this.beacon.visible = r.beacon;
    this.applyDeep();
    this.snapCave = true;
    if (!this.ended) this.answer.group.visible = false;
    this.player.place(r.x, r.z, r.yaw);
    this.starBoost = 1;
    this.updatePower(true);
  }

  /** Avance la simulation sans rendu (pour les tests). */
  advance(seconds: number): void {
    const steps = Math.ceil(seconds / 0.05);
    for (let i = 0; i < steps; i++) {
      this.time += 0.05;
      this.cables.update(0.05);
      for (const p of this.panels.values()) p.update(0.05, this.time);
      this.answer.update(0.05, this.time);
      this.sky.update(this.time);
      if (this.rise) this.updateRise(0.05);
      if (this.lift) this.updateLift(0.05);
      if (this.finale) this.updateFinale(0.05);
      if (this.bascule) this.updateBascule(0.05);
      if (this.passage) this.updatePassage(0.05);
      if (this.rootsEnd) this.updateRoots(0.05);
      if (this.appel) this.updateAppel(0.05);
      if (this.dive) this.updateDive(0.05);
      if (this.ecluse) this.updateEcluse(0.05);
      if (this.obsEnd) this.updateObsEnd(0.05);
      if (this.givreEnd) this.updateGivreEnd(0.05);
      if (this.depart) this.updateDepart(0.05);
      if (this.flight) this.updateFlight(0.05);
      if (this.scope) this.updateScope(0.05);
      if (this.starTrip) this.updateStarTrip(0.05);
      if (this.atlasEnd) this.updateAtlasEnd(0.05);
      this.walkAtlas();
      this.atlas.update(this.time, 0.05);
      this.atlasPlan.mirror(this.grandAtlas);
      this.atlasPlan.update(0.05, this.time);
      this.updateAtlasMix();
      this.updateFinish();
      this.updateBalloon(this.time);
      this.updateLakeBlocks();
      this.checkLift();
      this.checkPassage();
      this.checkBubbleStones();
      this.checkEchoPassage();
      this.checkObsPassage();
      this.updateLighthouseDoor(0.05);
      this.echo.update(0.05, this.time);
      this.bubble.setOpen(this.bubbleOpen);
      this.cave.update(this.time);
      this.updateDay(0.05);
      this.sparks.update(0.05);
      this.shards.update(0.05);
      this.updateMapTable(0.05);
      for (const g of this.gates.values()) {
        if (g.opening && g.open < 1) {
          g.open = Math.min(1, g.open + 0.05 / 2.5);
          g.setOpen(g.open);
        }
      }
    }
    this.updateGuides();
  }

  /** tests : les clics et la molette arrivent au jeu comme si la souris était verrouillée */
  pretendLocked(): void {
    if (this.input) this.input.locked = true;
  }

  hoveredPiece(): { id: string; k: number } | null {
    return this.hovered ? { id: this.hovered.panel.id, k: this.hovered.k } : null;
  }

  forceUpdatePower(): void {
    this.updatePower(false);
  }

  groundAt(x: number, z: number): number {
    return heightAt(x, z);
  }
}
