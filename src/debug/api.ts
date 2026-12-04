import * as THREE from 'three';
import { ECHO_MODULES, echoConsole } from '../world/layout.ts';
import type { EchoLang } from '../world/layout.ts';
import type { Game } from '../game/Game.ts';
import { CADRAN, FINAL_PANELS, FOLD_PANELS, GRAND_PLI, PANELS, SHADOW_PANELS, TOWERS } from '../world/layout.ts';

/** API exposée sur window.__game pour les tests de bout en bout (Playwright). */
export function exposeDebugApi(game: Game): void {
  const api = {
    ready: false,
    frames: () => game.frames,
    panels: () =>
      [...game.panels.values()].map((p) => ({ id: p.id, powered: p.powered, solved: p.solved })),
    view: (id: string) => game.view(id),
    teleport: (x: number, z: number, yaw: number, pitch = 0) => game.player.place(x, z, yaw, pitch),
    /** Résout un panneau puis applique immédiatement les conséquences (alimentation, portes). */
    solve: (id: string) => {
      const ok = game.solvePanel(id);
      game.forceUpdatePower();
      return ok;
    },
    /** Résout tous les panneaux dans l'ordre où ils s'allument. */
    solveAll: () => {
      let progress = true;
      while (progress) {
        progress = false;
        for (const spot of [...PANELS, TOWERS, ...FOLD_PANELS, GRAND_PLI, ...SHADOW_PANELS, CADRAN, ...FINAL_PANELS]) {
          if (game.solvePanel(spot.id)) {
            game.forceUpdatePower();
            progress = true;
          }
        }
      }
      return game.save.solved.slice();
    },
    interact: (id: string, k: number, reverse = false) => game.interactPanel(id, k, reverse),
    aim: (id: string, k: number) => game.aimAt(id, k),
    /** la souris comme si elle était verrouillée sur le jeu (les tests n'obtiennent pas toujours le verrou) */
    pretendLocked: () => game.pretendLocked(),
    /** ce que les commandes demandent au joueur (avancer, aller de côté, courir) */
    moveState: () => ({ ...game.player.move }),
    state: (id: string) => game.panels.get(id)?.state.slice(),
    gateOpen: (id: string) => game.gates.get(id)?.open ?? -1,
    advance: (s: number) => game.advance(s),
    player: () => ({ x: game.player.position.x, y: game.player.position.y, z: game.player.position.z }),
    move: (forward: number, right: number, seconds: number) => {
      game.player.move.forward = forward;
      game.player.move.right = right;
      const steps = Math.ceil(seconds / 0.02);
      for (let i = 0; i < steps; i++) game.player.update(0.02);
      game.player.move.forward = 0;
      game.player.move.right = 0;
    },
    info: () => game.renderer.info.render,
    /** le démarrage : durée de la précompilation des shaders, nombre de programmes */
    boot: () => ({ compileMs: game.compileMs, programs: game.renderer.info.programs?.length ?? 0 }),
    camera: (px: number, py: number, pz: number, tx: number, ty: number, tz: number) => {
      game.cameraOverride = { pos: new THREE.Vector3(px, py, pz), target: new THREE.Vector3(tx, ty, tz) };
    },
    freeCamera: () => (game.cameraOverride = null),
    /** où regarde la caméra, et pourquoi (diagnostic des tests) */
    cameraState: () => {
      const c = game.camera.position;
      const d = game.camera.getWorldDirection(new THREE.Vector3());
      return { x: c.x, y: c.y, z: c.z, dx: d.x, dy: d.y, dz: d.z, override: !!game.cameraOverride, busy: game.busy };
    },
    hovered: () => game.hoveredPiece(),
    drawCalls: () => game.lastDrawCalls,
    ended: () => game.ended,
    hint: (id: string) => game.showHint(id),
    /** aide graduée : demander (comme la touche H), et le temps passé devant une énigme */
    requestHelp: () => game.requestHelp(),
    goalRings: () => game.goalRings.active,
    help: (id: string, addStuck = 0) => game.debugHelp(id, addStuck),
    /** l'aide affichée : pièce désignée et sens du geste (clic droit si reverse) */
    hintMove: (id: string) => game.panels.get(id)?.activeHint() ?? null,
    /** l'aide montre-t-elle le geste en fantôme (pli qui se rabat, pierre qui va à son crochet) ? */
    helpGhost: (id: string) => (game.panels.get(id) as unknown as { ghostShown?: () => boolean } | undefined)?.ghostShown?.() ?? null,
    /** pochoir raté : nombre de cases marquées en rouge */
    lightErrors: (id: string) => {
      const p = game.panels.get(id) as unknown as { lightErrorCount?: number } | undefined;
      return p?.lightErrorCount ?? 0;
    },
    /** billets du gardien : lus, survolé, lire, viser */
    notes: () => (game.save.notes ?? []).slice(),
    hoveredNote: () => game.hoveredNote,
    readNote: (id: string) => game.readNote(id),
    aimNote: (id: string) => game.aimAtNote(id),
    /** la fin : la mer a répondu ? les lanternes rentrent ? */
    /** la suite : l'Île du Ciel */
    startRise: () => game.startRise(),
    skyRisen: () => game.skyRisen,
    sequences: () => ({
      rise: !!game.rise, lift: game.lift ? (game.lift.up ? 'montée' : 'descente') : null, finale: !!game.finale,
      bascule: !!game.bascule, passage: !!game.passage, roots: !!game.rootsEnd,
    }),
    /** la suite de la suite : la bascule et la grotte des Racines */
    startBascule: () => game.startBascule(),
    deep: () => !!game.save.deep,
    cheat: (action: 'goto' | 'before' | 'upto' | 'all', id: string) => game.cheat(action, id),
    lighthouseY: () => game.lighthouseTop(),
    /** la carte du gardien : états des lanternes */
    map: () => game.mapData(),
    /** la table d'orientation : 0 enfouie, 1 sortie */
    mapTable: () => game.mapRaise,
    /** option daltonisme : symboles des couleurs */
    symbols: (on: boolean) => game.setSymbols(on),
    /** la Bulle : plongée faite, séquences */
    bubble: () => ({ visited: !!game.save.bubble, dive: !!game.dive, appel: !!game.appel, ecluse: !!game.ecluse }),
    /** la Grotte des Échos : alcôves allumées, énigme en cours de chacune, total résolu */
    echo: () => ({
      total: game.echo.total,
      flying: game.echo.world.flying(),
      modules: ECHO_MODULES.map((m) => {
        const v = game.echo.view(m.kind);
        return { kind: m.kind, tier: game.echo.tierOf(m.kind), id: v?.id ?? null, powered: !!v?.powered, solved: !!v?.solved, count: game.echo.save.counts[m.kind] ?? 0, gen: game.echo.gens.get(m.kind) ?? 0 };
      }),
    }),
    echoTier: (kind: EchoLang, tier: 0 | 1 | 2) => game.echo.setTier(kind, tier),
    /** où est le pupitre des tailles d'une alcôve (au pied de son énigme) */
    echoConsole: (kind: EchoLang) => echoConsole(ECHO_MODULES.find((m) => m.kind === kind)!),
    /** viser un bouton de taille (0 petit, 1 moyen, 2 grand) */
    aimEcho: (kind: EchoLang, tier: number) => game.aimAtEchoButton(kind, tier),
    /** le bouton de taille visé (null : aucun) */
    hoveredEcho: () => (game.hoveredEcho ? { kind: game.hoveredEcho.userData.echo as string, tier: game.hoveredEcho.userData.tier as number } : null),
    /** la montgolfière : visible, où elle attend, en vol, survolée ; partir */
    balloon: () => ({ visible: game.balloon.group.visible, at: game.balloonAt, flying: !!game.flight, hovered: game.hoveredBalloon, givre: !!game.save.givre, y: game.balloon.group.position.y }),
    startFlight: () => game.startFlight(),
    /** la lunette : y regarder, en sortir, savoir si l'on y est */
    startScope: (from: 'phare' | 'atlas' = 'phare') => game.startScope(from),
    endScope: () => game.endScope(),
    scope: () => !!game.scope,
    /** l'Atlas : visité, en voyage par la lunette, nuit, tracé du Grand Atlas, constellations */
    atlas: () => game.atlasInfo(),
    aimBalloon: () => game.aimAtBalloon(),
    /** la musique : réglage, lieu, morceau entendu, silence entre deux passages, musique générée */
    music: () => game.audio.musicState(),
    /** tests : les morceaux disponibles (lieu → fichier dans music/) */
    musicFiles: (files: Record<string, string>) => game.audio.setMusicFiles(files),
    /** tests : écourter le silence entre deux passages */
    musicSkipRest: () => game.audio.tracks.skipRest(),
    musicMode: (m: 'morceaux' | 'generee' | 'aucune') => game.audio.setMusicMode(m),
    /** le son est-il coupé (touche M) ? */
    muted: () => game.audio.muted,
    /** la barque du 100 % : là, visée, en route, partie */
    boat: () => ({ waiting: game.boat.waiting, hovered: game.hoveredBoat, depart: !!game.depart, departed: !!game.save.departed, everything: game.everything }),
    aimBoat: () => game.aimAtBoat(),
    /** un clic du joueur (gauche, ou droit avec `reverse`) sur ce qui est visé */
    press: (reverse = false) => game.press(reverse),
    answered: () => game.answer.answered,
    homecoming: () => game.answer.homecoming,
    guides: () => game.guides.mesh.count,
    shards: () => game.stats().shards,
    memory: () => ({ ...game.renderer.info.memory }),
    /** diagnostic : masquer / montrer un groupe de premier niveau (par son nom) */
    showGroup: (name: string, on: boolean) => {
      for (const top of game.scene.children) if ((top.name || top.type) === name) top.visible = on;
    },
    /** diagnostic : lumières de la scène, par type (visibles / toutes) */
    lightStats: () => {
      const out: Record<string, string> = {};
      const n: Record<string, [number, number]> = {};
      game.scene.traverse((o) => {
        if (!(o as THREE.Light).isLight) return;
        let vis = true;
        for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) vis = false;
        const e = (n[o.type] ??= [0, 0]);
        e[1]++;
        if (vis) e[0]++;
      });
      for (const [k, [v, t]] of Object.entries(n)) out[k] = `${v}/${t}`;
      return out;
    },
    /** diagnostic : les maillages visibles d'un groupe, par géométrie et matériau (combien de chaque) */
    inspect: (name: string) => {
      const out: Record<string, number> = {};
      for (const top of game.scene.children) {
        if ((top.name || top.type) !== name) continue;
        top.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh && !(o as THREE.Sprite).isSprite) return;
          const mats = Array.isArray(m.material) ? m.material.map((x) => x.type).join('+') : (m.material as THREE.Material).type;
          const key = `${(m as THREE.InstancedMesh).isInstancedMesh ? 'inst ' : ''}${m.geometry?.type ?? ''} ${mats}`;
          out[key] = (out[key] ?? 0) + 1;
        });
      }
      return out;
    },
    /** diagnostic : nombre de maillages visibles par groupe de premier niveau de la scène */
    sceneStats: () => {
      const out: Record<string, number> = {};
      for (const top of game.scene.children) {
        if (!top.visible) continue;
        let n = 0;
        top.traverseVisible((o) => {
          if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) n++;
        });
        const key = top.name || top.type;
        out[key] = (out[key] ?? 0) + n;
      }
      return out;
    },
    hover: (id: string, k: number | null) => game.panels.get(id)?.setHover(k),
  };
  (window as unknown as { __game: typeof api }).__game = api;
  api.ready = true;
}
