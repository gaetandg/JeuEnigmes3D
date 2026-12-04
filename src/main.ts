import './style.css';
import { Game } from './game/Game.ts';
import { exposeDebugApi } from './debug/api.ts';

const params = new URLSearchParams(window.location.search);
const test = params.has('test');

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const ui = document.querySelector<HTMLElement>('#ui')!;

const splash = document.querySelector<HTMLElement>('#splash');
/** le voile s'efface une fois la première image du monde dessinée */
const hideSplash = () => {
  if (!splash) return;
  splash.classList.add('done');
  setTimeout(() => splash.remove(), 1000);
};

function boot(): void {
  try {
    const game = new Game({ canvas, ui, test });
    if (test || params.has('debug')) exposeDebugApi(game);
    void game.start().then(() => requestAnimationFrame(() => requestAnimationFrame(hideSplash)));
  } catch (e) {
    console.error(e);
    splash?.remove();
    ui.innerHTML = `<div class="overlay"><div class="panel"><h1>Lueur</h1>
    <p>Impossible de démarrer le jeu sur ce navigateur (WebGL indisponible ?).</p></div></div>`;
  }
}

if (test) {
  // tests : pas de voile, on construit tout de suite
  splash?.remove();
  boot();
} else {
  // laisser le voile s'afficher avant le gros du travail (construire le monde)
  requestAnimationFrame(() => setTimeout(boot, 0));
}
