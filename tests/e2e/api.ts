/** API de test exposée par le jeu (window.__game), partagée par les fichiers de test. */
export type Api = {
  ready: boolean;
  frames: () => number;
  panels: () => { id: string; powered: boolean; solved: boolean }[];
  view: (id: string) => void;
  teleport: (x: number, z: number, yaw: number, pitch?: number) => void;
  solve: (id: string) => boolean;
  solveAll: () => string[];
  interact: (id: string, k: number, reverse?: boolean) => string | undefined;
  aim: (id: string, k: number) => void;
  state: (id: string) => number[];
  gateOpen: (id: string) => number;
  advance: (s: number) => void;
  player: () => { x: number; y: number; z: number };
  move: (f: number, r: number, s: number) => void;
  hovered: () => { id: string; k: number } | null;
  drawCalls: () => number;
  ended: () => boolean;
  hint: (id: string) => number | null;
  hintMove: (id: string) => { k: number; reverse: boolean } | null;
  lightErrors: (id: string) => number;
  notes: () => string[];
  hoveredNote: () => string | null;
  readNote: (id: string) => void;
  aimNote: (id: string) => void;
  cameraState: () => { x: number; y: number; z: number; dx: number; dy: number; dz: number; override: boolean; busy: boolean };
  startRise: () => void;
  skyRisen: () => boolean;
  sequences: () => { rise: boolean; lift: string | null; finale: boolean; bascule: boolean; passage: boolean; roots: boolean };
  startBascule: () => void;
  deep: () => boolean;
  pretendLocked: () => void;
  balloon: () => { visible: boolean; at: 'phare' | 'givre'; flying: boolean; hovered: boolean; givre: boolean; y: number };
  startFlight: () => void;
  startScope: (from?: 'phare' | 'atlas') => void;
  atlas: () => { visited: boolean; trip: string | null; night: number; shown: boolean; path: number[]; end: boolean; hoveredScope: boolean; stars: { x: number; z: number }[] };
  endScope: () => void;
  scope: () => boolean;
  aimBalloon: () => void;
  music: () => { mode: string; place: string | null; track: string | null; resting: boolean; generated: boolean };
  musicFiles: (files: Record<string, string>) => void;
  musicSkipRest: () => void;
  musicMode: (m: 'morceaux' | 'generee' | 'aucune') => void;
  helpGhost: (id: string) => boolean | null;
  moveState: () => { forward: number; right: number; run: boolean };
  cheat: (action: 'goto' | 'before' | 'upto' | 'all' | 'every', id: string) => void;
  boat: () => { waiting: boolean; hovered: boolean; depart: boolean; departed: boolean; everything: boolean };
  aimBoat: () => void;
  muted: () => boolean;
  echo: () => { total: number; flying: number; modules: { kind: string; tier: number; id: string | null; powered: boolean; solved: boolean; count: number; gen: number }[] };
  echoTier: (kind: string, tier: 0 | 1 | 2) => void;
  echoConsole: (kind: string) => { x: number; z: number };
  aimEcho: (kind: string, tier: number) => void;
  hoveredEcho: () => { kind: string; tier: number } | null;
  press: (reverse?: boolean) => void;
  lighthouseY: () => number;
  requestHelp: () => void;
  mapTable: () => number;
  symbols: (on: boolean) => void;
  bubble: () => { visited: boolean; dive: boolean; appel: boolean; ecluse: boolean };
  goalRings: () => boolean;
  help: (id: string, addStuck?: number) => { level: number; gesture: boolean; follow: boolean; stuck: number };
  map: () => { marks: { id: string; zone: string; state: 'solved' | 'open' | 'locked' }[]; shards: unknown[]; sky: boolean; deep: boolean; boat?: boolean; echo?: boolean; observatory?: boolean; givre?: boolean; atlas?: boolean };
  answered: () => boolean;
  homecoming: () => boolean;
  guides: () => number;
  shards: () => number;
  memory: () => { geometries: number; textures: number };
  hover: (id: string, k: number | null) => void;
};
declare global {
  interface Window {
    __game: Api;
  }
}

