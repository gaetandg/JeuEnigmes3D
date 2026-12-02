# Musique de Lueur

Des morceaux doux, un par lieu, joués en fondu enchaîné quand on change de lieu. Un morceau
fini laisse place à 30 à 90 s d'ambiance seule (vent, mer, gouttes), puis revient : rien ne
tourne en boucle sans fin. Là où il n'y a pas (encore) de morceau, la musique générée du jeu
prend le relais. Réglage dans le menu : **Musique jouée** (morceaux / générée / aucune).

**État** : les 11 morceaux sont en place (`public/music/`, générés avec Google Flow Music, une
version gardée par lieu), égalisés autour de −19 LUFS ; la musique reste sous l'ambiance (vent,
mer, pas, sons des énigmes), qui joue toujours.

## 1. Générer les morceaux (Google Flow Music)

Pour chaque lieu : coller le prompt, **instrumental**, durée **2 min 30 à 3 min**, générer 2 ou 3
versions, garder la meilleure, la télécharger en **WAV** (sinon MP3) et la nommer comme indiqué.
Les prompts sont en anglais (les modèles y répondent mieux) ; tous demandent la même chose :
doux, lent, sans batterie ni voix, une fin qui s'éteint doucement.

| Fichier | Lieu | Prompt |
|---|---|---|
| `titre` | Écran titre, menu | Gentle ambient piano with a soft string pad, calm and a little mysterious, an island at dawn, slow 64 bpm, instrumental, no drums, no vocals, warm reverb, ends with a soft fade, D major |
| `jardin` | Le Jardin des Prismes (lumière) | Soft harp and celesta arpeggios over warm pads, bright morning light through prisms, peaceful garden, 70 bpm, instrumental, no drums, no vocals, gentle and luminous, ends with a soft fade, D major |
| `atelier` | L'Atelier de Papier (pliage) | Felt piano and light pizzicato strings, delicate and playful, paper and wood workshop, calm and cozy, 72 bpm, instrumental, no drums, no vocals, ends with a soft fade, G major |
| `cloitre` | Le Cloître des Ombres | Slow solo cello over a soft wordless choir pad, contemplative, stone cloister at dusk, long reverb, 60 bpm, instrumental, no drums, no vocals, ends with a soft fade, B minor |
| `phare` | Le Phare | Warm strings and a soft french horn, hopeful, sea breeze around an old lighthouse, rising gently, 66 bpm, instrumental, no drums, no vocals, ends with a soft fade, D major |
| `ciel` | L'Île du Ciel (inclinaison) | Airy flute, glass bells and wide floating pads, an island above the clouds, weightless and serene, 68 bpm, instrumental, no drums, no vocals, ends with a soft fade, A major |
| `racines` | Les Racines du Phare | Deep wooden marimba and low warm drones, underground roots and dripping echoes, mysterious but calm, 60 bpm, instrumental, no drums, no vocals, ends with a soft fade, E minor |
| `bulle` | La Bulle (sous l'océan) | Underwater ambient, soft glass harmonica and muffled pads, slow rising bubbles, deep blue calm, 58 bpm, instrumental, no drums, no vocals, ends with a soft fade, F major |
| `observatoire` | L'Observatoire (mobiles) | Music box and celesta with soft strings, gentle clockwork, a starry observatory at the top of a lighthouse, curious and tender, 70 bpm, instrumental, no drums, no vocals, ends with a soft fade, C major |
| `echos` | La Grotte des Échos | Sparse crystal bells and a soft synth pad with long echoes, glowing crystals in a quiet cave, meditative, 56 bpm, instrumental, no drums, no vocals, ends with a soft fade, D minor |
| `fin` | Les fins (le phare se rallume…) | Gentle piano and strings, emotional but soft, a lighthouse shining again over a calm sea, peaceful resolution, 66 bpm, instrumental, no drums, no vocals, ends with a long soft fade, D major |

Déposer les fichiers dans un dossier Google Drive (par exemple « Lueur musique ») : ils sont
repris de là.

## 2. Traitement (ffmpeg)

```bash
scripts/musique.sh dossier/des/fichiers
```

Pour chaque fichier nommé d'après un lieu : silences coupés au début et à la fin, volume
égalisé (−20 LUFS, doux), fondus d'entrée et de sortie, MP3 stéréo 128 kb/s (lisible partout,
iPhone compris) dans `public/music/`. Le script affiche ensuite les lignes à mettre dans
`MUSIC_FILES` (`src/game/music.ts`) : un lieu n'a son morceau que s'il y figure.

## 3. Dans le jeu

- `src/game/music.ts` : deux platines qui se relaient (fondu de 5 s), reprise là où l'on
  s'était arrêté si l'on revient dans les deux minutes, silence entre deux passages, fichier
  illisible → musique générée.
- `src/game/Game.ts` (`updateMusic`) : la fin pendant les grandes séquences (le phare qui se
  rallume, les autres fins), le menu après 2 s d'ouverture (et l'écran titre), sinon le lieu où
  l'on se trouve ; pendant les autres grands moments (l'île qui monte, la plongée…), la musique
  se met en retrait.
- Les morceaux ne se chargent qu'en arrivant dans leur lieu (2 à 3 Mo chacun).
