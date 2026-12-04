/** Sauvegarde locale de la partie (navigateur). Toute erreur de stockage est ignorée. */

const KEY = 'lueur-sauvegarde-v2';

export type Quality = 'haute' | 'moyenne' | 'basse';

export interface Settings {
  volume: number;
  sensitivity: number;
  quality?: Quality;
  /** symboles sur les couleurs (daltonisme) */
  symbols?: boolean;
  /** aides discrètes quand on bloque longtemps */
  hints?: boolean;
  /** volume de la musique (0..1) */
  music?: number;
  /** quelle musique : les morceaux (repli sur la générée), la générée seule, ou aucune */
  musicMode?: 'morceaux' | 'generee' | 'aucune';
  /** champ de vision (degrés) */
  fov?: number;
  invertY?: boolean;
  bob?: boolean;
  /** colonnes de lumière au-dessus des énigmes en attente */
  guides?: boolean;
  /** son coupé (touche M) */
  muted?: boolean;
}

export interface SaveData {
  solved: string[];
  states: Record<string, number[]>;
  player?: { x: number; z: number; yaw: number };
  /** temps de jeu en secondes */
  playTime?: number;
  /** billets du gardien déjà lus */
  notes?: string[];
  /** l'Île du Ciel est montée (la suite après la fin) */
  sky?: boolean;
  /** la bascule a eu lieu : la grotte des Racines est ouverte, le phare s'est enfoncé */
  deep?: boolean;
  /** on a plongé jusqu'à la Bulle (la première plongée est une séquence) */
  bubble?: boolean;
  /** le 100 % : la barque de papier est partie au large */
  departed?: boolean;
  /** on est entré dans l'Observatoire (en haut du phare) */
  observatory?: boolean;
  /** a-t-on déjà volé jusqu'au Lac de Givre ? */
  givre?: boolean;
  /** est-on déjà passé par la lunette jusqu'à l'Atlas des étoiles ? */
  atlas?: boolean;
  /** les fins vécues (leurs mots sont dans le carnet) */
  stories?: string[];
  /** la Grotte des Échos : énigmes résolues par langage, taille choisie par alcôve */
  echo?: { counts: Record<string, number>; tiers: Record<string, number>; visited?: boolean };
  settings?: Settings;
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<SaveData> | null;
      // une sauvegarde abîmée mais lisible ne doit pas passer telle quelle (« "d1" ».includes…)
      const solved = Array.isArray(d?.solved) ? d.solved.filter((x): x is string => typeof x === 'string') : [];
      const states = d?.states && typeof d.states === 'object' && !Array.isArray(d.states) ? d.states : {};
      const p = d?.player;
      const player = p && [p.x, p.z, p.yaw].every((v) => Number.isFinite(v)) ? p : undefined;
      const settings = d?.settings && typeof d.settings === 'object' ? d.settings : undefined;
      const playTime = Number.isFinite(d?.playTime) ? d!.playTime : undefined;
      const notes = Array.isArray(d?.notes) ? d.notes.filter((x): x is string => typeof x === 'string') : [];
      const nums = (o: unknown): Record<string, number> => {
        const out: Record<string, number> = {};
        if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) if (Number.isInteger(v) && (v as number) >= 0) out[k] = v as number;
        return out;
      };
      const echo = d?.echo && typeof d.echo === 'object' ? { counts: nums(d.echo.counts), tiers: nums(d.echo.tiers), visited: d.echo.visited === true } : undefined;
      return { solved, states, player, settings, playTime, notes, sky: d?.sky === true, deep: d?.deep === true, bubble: d?.bubble === true, departed: d?.departed === true, observatory: d?.observatory === true, givre: d?.givre === true, atlas: d?.atlas === true, stories: Array.isArray(d?.stories) ? d.stories.filter((x: unknown) => typeof x === 'string') : undefined, echo };
    }
  } catch {
    /* stockage indisponible */
  }
  return { solved: [], states: {} };
}

export function writeSave(d: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* stockage indisponible */
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* stockage indisponible */
  }
}
