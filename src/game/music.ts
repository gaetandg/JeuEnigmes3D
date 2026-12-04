/**
 * Les morceaux de musique (fichiers), un par lieu, joués en douceur :
 * - deux platines qui se relaient : fondu enchaîné quand on change de lieu ;
 * - on reprend un morceau là où on l'avait quitté (si l'on revient vite) ;
 * - un morceau fini laisse place à un silence (l'ambiance seule), puis revient : il ne
 *   tourne pas en boucle sans fin ;
 * - un fichier absent ou illisible : on le signale, la musique générée prend le relais.
 */

/** Les lieux qui ont (ou auront) leur morceau. */
export type MusicPlace =
  | 'titre'
  | 'jardin'
  | 'atelier'
  | 'cloitre'
  | 'phare'
  | 'ciel'
  | 'racines'
  | 'bulle'
  | 'observatoire'
  | 'echos'
  | 'givre'
  | 'atlas'
  | 'fin';

export const MUSIC_PLACES: MusicPlace[] = ['titre', 'jardin', 'atelier', 'cloitre', 'phare', 'ciel', 'racines', 'bulle', 'observatoire', 'echos', 'givre', 'atlas', 'fin'];

/**
 * Les morceaux présents dans public/music/ (nom de fichier par lieu). Un lieu absent d'ici joue
 * la musique générée.
 */
export const MUSIC_FILES: Partial<Record<MusicPlace, string>> = {
  titre: 'titre.mp3',
  jardin: 'jardin.mp3',
  atelier: 'atelier.mp3',
  cloitre: 'cloitre.mp3',
  phare: 'phare.mp3',
  ciel: 'ciel.mp3',
  racines: 'racines.mp3',
  bulle: 'bulle.mp3',
  observatoire: 'observatoire.mp3',
  echos: 'echos.mp3',
  givre: 'givre.mp3',
  atlas: 'atlas.mp3',
  fin: 'fin.mp3',
};

/** Réglage : les morceaux (repli sur la musique générée), la musique générée seule, ou rien. */
export type MusicMode = 'morceaux' | 'generee' | 'aucune';

const FADE_IN = 5;
const FADE_OUT = 3.5;
/** silence entre deux passages d'un même morceau (secondes) */
const REST = [30, 90] as const;
/** au-delà, on reprend le morceau depuis le début (on est parti longtemps) */
const RESUME_WITHIN = 120;

interface Deck {
  el: HTMLAudioElement;
  gain: GainNode;
  place: MusicPlace | null;
  /** jeton : une fin de fondu ne coupe pas une platine reprise entre-temps */
  token: number;
}

/** Un WAV muet très court : de quoi « débloquer » chaque platine au premier geste (iPhone). */
function silentWav(): string {
  const n = 64;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 16000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * 2, true);
  let s = '';
  new Uint8Array(buf).forEach((b) => (s += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(s)}`;
}

export class TrackPlayer {
  /** les fichiers disponibles (modifiable pour les tests) */
  files: Partial<Record<MusicPlace, string>> = { ...MUSIC_FILES };
  /** un fichier n'a pas pu être lu : la musique générée reprend la main */
  onFail: (() => void) | null = null;
  /** le lieu voulu (null : aucun morceau) */
  place: MusicPlace | null = null;
  /** un silence entre deux passages */
  resting = false;
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private decks: Deck[] = [];
  private active = 0;
  private failed = new Set<MusicPlace>();
  private left = new Map<MusicPlace, { at: number; when: number }>();
  private restTimer = 0;
  private volume = 0.5;
  private duck = 1;
  private base = '';

  constructor(base = '') {
    this.base = base;
  }

  /** Branche les platines sur le son du jeu (au premier geste du joueur). */
  attach(ctx: AudioContext, out: AudioNode): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = this.level();
    this.bus.connect(out);
    const silent = silentWav();
    for (let i = 0; i < 2; i++) {
      const el = new Audio();
      el.preload = 'auto';
      el.src = silent;
      let gain: GainNode;
      try {
        const src = ctx.createMediaElementSource(el);
        gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(gain).connect(this.bus);
      } catch {
        return;
      }
      const deck: Deck = { el, gain, place: null, token: 0 };
      el.addEventListener('ended', () => this.onEnded(deck));
      el.addEventListener('error', () => this.onError(deck));
      // au premier geste : chaque platine joue un instant, ensuite le navigateur la laisse jouer
      void el.play().then(() => el.pause(), () => undefined);
      this.decks.push(deck);
    }
  }

  /** Ce lieu a-t-il un morceau jouable ? */
  has(place: MusicPlace | null): boolean {
    return !!place && !!this.files[place] && !this.failed.has(place);
  }

  /** Le morceau qu'on entend (ou qu'on attend, pendant un silence). */
  get playing(): MusicPlace | null {
    const d = this.decks[this.active];
    return d && d.place && !d.el.paused ? d.place : null;
  }

  setVolume(v: number): void {
    this.volume = v;
    this.applyLevel();
  }

  /** Pendant les grands moments : la musique se met en retrait (1 : normal). */
  setDuck(k: number): void {
    if (k === this.duck) return;
    this.duck = k;
    this.applyLevel();
  }

  private level(): number {
    // sous l'ambiance (vent, mer, pas, sons des énigmes) : la musique accompagne, elle ne couvre pas
    return this.volume * 0.75 * this.duck;
  }

  private applyLevel(): void {
    if (!this.ctx || !this.bus) return;
    const t = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(this.level(), t, 0.6);
  }

  /** Le lieu change : fondu vers son morceau, ou vers le silence (null). */
  want(place: MusicPlace | null): void {
    if (place === this.place) return;
    this.place = place;
    clearTimeout(this.restTimer);
    this.resting = false;
    if (!this.ctx || !this.decks.length) return;
    const cur = this.decks[this.active]!;
    if (cur.place && !cur.el.paused) {
      this.left.set(cur.place, { at: cur.el.currentTime, when: this.ctx.currentTime });
      this.fadeOut(cur);
    }
    if (place && this.has(place)) {
      const back = this.left.get(place);
      const at = back && this.ctx.currentTime - back.when < RESUME_WITHIN ? back.at : 0;
      this.start(place, at);
    }
  }

  private start(place: MusicPlace, at: number): void {
    const ctx = this.ctx!;
    this.active = 1 - this.active;
    const deck = this.decks[this.active]!;
    deck.token++;
    deck.place = place;
    const url = this.base + this.files[place]!;
    const seek = () => {
      try {
        deck.el.currentTime = at;
      } catch {
        // pas encore lisible : on part du début
      }
    };
    if (deck.el.getAttribute('src') !== url) {
      deck.el.src = url;
      if (at > 0) deck.el.addEventListener('loadedmetadata', seek, { once: true });
    } else seek();
    const g = deck.gain.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(1, t + FADE_IN);
    void deck.el.play().catch((e: unknown) => {
      // bloqué par le navigateur (pas encore de geste) : on réessaiera au prochain lieu
      if (e instanceof DOMException && e.name === 'NotAllowedError') return;
      if (deck.place === place) this.onError(deck);
    });
  }

  private fadeOut(deck: Deck): void {
    const ctx = this.ctx!;
    const g = deck.gain.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + FADE_OUT);
    const token = ++deck.token;
    window.setTimeout(() => {
      if (deck.token === token) deck.el.pause();
    }, FADE_OUT * 1000 + 100);
  }

  /** Fini : un silence, puis le morceau revient (si l'on est toujours là). */
  private onEnded(deck: Deck): void {
    const place = deck.place;
    if (!place || deck !== this.decks[this.active] || place !== this.place) return;
    this.left.delete(place);
    this.resting = true;
    const wait = REST[0] + Math.random() * (REST[1] - REST[0]);
    this.restTimer = window.setTimeout(() => {
      if (this.place !== place || !this.resting) return;
      this.resting = false;
      this.start(place, 0);
    }, wait * 1000);
  }

  private onError(deck: Deck): void {
    const place = deck.place;
    if (!place) return;
    this.failed.add(place);
    deck.place = null;
    if (place === this.place) {
      this.place = null;
      this.onFail?.();
    }
  }

  /** Redemander le lieu courant (après le branchement, ou si la liste des fichiers change). */
  retry(): void {
    const p = this.place;
    this.place = null;
    this.want(p);
  }

  /** tests : écourter le silence entre deux passages */
  skipRest(): void {
    if (!this.resting || !this.place) return;
    clearTimeout(this.restTimer);
    this.resting = false;
    this.start(this.place, 0);
  }
}
