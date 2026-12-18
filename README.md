# Lueur — jeu d'énigmes visuelles en 3D

Une île silencieuse, des ruines de pierre blanche, un phare éteint. Des langages
d'énigmes à comprendre **sans un seul mot** : la lumière, le pliage, les ombres… et d'autres,
qu'on ne découvre qu'après avoir cru finir.

**Le jeu est complet** : 9 zones, 94 énigmes (et 9 éclats secrets), cinq fins, et une récompense pour le 100 %.

| Zone | Langage | Contenu |
|---|---|---|
| Le Jardin des Prismes | Lumière | 22 panneaux + les Tours-Miroirs |
| L'Atelier de Papier | Pliage | 13 pupitres + le Grand Pli |
| Le Cloître des Ombres | Ombres | 12 théâtres d'ombres (dont 2 à manivelles couplées) + le Cadran |
| Le Phare | Combinaisons | 6 panneaux (dont la finale à manivelles), puis le phare se rallume |
| L'Île du Ciel *(après la fin)* | Inclinaison | 8 plateaux à billes + le Grand Plateau, puis la vraie fin |
| Les Racines du Phare *(après la vraie fin)* | Racines | 6 pupitres de tuiles à tourner + la Racine-mère |
| La Bulle *(au fond de l'océan)* | Vases | 6 tables de tubes à verser + la Grande Écluse |
| L'Observatoire *(en haut du phare)* | Équilibre | 6 mobiles à équilibrer + le Grand Mobile ; une galerie fait le tour du sommet du phare (toute l'île d'en haut) |
| Le Lac de Givre *(en montgolfière, depuis la galerie)* | Glissade | 8 tables de glace : une pierre glisse jusqu'à buter ; déflecteurs, trous d'eau, glace fêlée (la grande énigme, à pied sur le lac, arrive) |

Et **sept éclats** à trouver : des énigmes secrètes cachées hors des chemins, sans câble ni
guide (un scintillement furtif trahit leur présence). Chaque éclat rejoint le phare ; les sept
réunis l'irisent de toutes les couleurs.

**▶ Jouer : https://gaetandg.github.io/JeuEnigmes3D/** (PC ou mobile, navigateur récent)

**Jamais bloqué** : au-delà des premières leçons, chaque énigme s'allume dès que l'une des deux
précédentes est résolue ; on peut laisser une énigme de côté et revenir plus tard. La **carte du
gardien**, une table de pierre qui sort du sol sur la place quand le jardin est fini, montre ce qui
est résolu et ce qui reste à faire (sans un mot : des lanternes, et un anneau qui se remplit).

## Contrôles

| Action | Touche |
|---|---|
| Regarder | souris |
| Se déplacer | ZQSD / WASD / flèches |
| Courir | Maj |
| Courir tout droit (tout à la souris) | maintenir la molette enfoncée |
| Interagir | clic gauche (clic droit : sens inverse) |
| Aide | H |
| Couper / remettre le son | M |
| Pause | Échap |

Sur **téléphone / tablette** : pouce gauche = joystick (pousser loin pour courir),
glisser à droite = regarder, toucher = agir, appui long = agir en sens inverse,
bouton ❚❚ = pause, petit haut-parleur en haut à gauche = couper / remettre le son. La qualité graphique passe en « basse » automatiquement.

**Réglages** : volume, musique (des morceaux doux, un par lieu, en fondu enchaîné ; la musique générée, une tonalité par zone, là où il n'y en a pas ; ou aucune, voir [docs/MUSIQUE.md](docs/MUSIQUE.md)), sensibilité, qualité graphique (haute / moyenne / basse),
symboles des couleurs pour les personnes daltoniennes (▲ rouge, ■ vert, ● bleu, ✚ jaune ; sur les panneaux de lumière et sur les billes et leurs creux),
aide à la demande (après un moment devant une énigme, une lanterne apparaît ; touche H, bouton Y ou
toucher la lanterne : la pièce à toucher, puis le bon bouton, puis pas à pas),
guide lumineux (colonnes au-dessus des énigmes en attente), champ de vision, inversion de l'axe
vertical, balancement de la marche. **Manette** : stick gauche marcher, stick droit regarder,
A agir, B ou X sens inverse, Y aide, Select couper le son, Start pause.

## Le récit

Vingt et un **billets** sont cachés près des chemins (dix-huit du gardien, et trois réponses) : on les vise et on clique pour les lire,
et le **carnet** (menu pause) les rassemble. À la fin, regardez la mer… et avec les sept éclats,
encore plus. Tout résoudre, les neuf éclats compris, fait apparaître quelque chose au bord de
l'eau, sur la plage du départ.

Et pour ne jamais manquer d'énigmes : un **rocher creux**, quelque part sur la côte ouest, mène à
la **Grotte des Échos**. Chaque langage maîtrisé (les deux jeux du Phare compris : la lumière et ses objets,
le pochoir) y allume une alcôve où se forment, sans fin, des
énigmes tirées au hasard (trois boutons au pied de chacune : petite, moyenne ou grande ; un clic en
fait former une autre) ; chaque énigme résolue fait pousser un cristal aux parois.

## Mode test (triche)

Dans l'écran d'accueil ou de pause (Échap), la section **Mode test (triche)** permet de choisir
une énigme puis :
- **Y aller** : se téléporter devant ;
- **Valider ce qui précède** : résoudre tout ce qui vient avant dans l'ordre du jeu, portes et
  câbles compris, puis y aller ;
- **Valider jusqu'ici** : idem, en résolvant aussi cette énigme ;
- **Tout résoudre** ;
- **Voir la cinématique** : rejouer le phare qui se rallume, l'île qui surgit de la mer ou la vraie
  fin, sans toucher à la progression.

« Valider ce qui précède / jusqu'ici » place la progression **exactement** à ce point, en avant comme
en arrière : si l'on est déjà plus loin, les énigmes suivantes repartent de zéro (la page se
recharge). La progression est sauvegardée. « Recommencer depuis le début » (dans Réglages) remet tout à zéro.

## Développement

```bash
npm install
npm run dev        # serveur local
npm test           # tests unitaires : moteurs, validation de toutes les énigmes, navigation
npm run e2e        # tests de bout en bout (Playwright) avec captures d'écran
npm run build      # version de production dans dist/
```

Conception : [docs/DESIGN.md](docs/DESIGN.md) · Courbe de difficulté mesurée : [docs/DIFFICULTE.md](docs/DIFFICULTE.md)
(`node scripts/difficulty.ts`).

Projet développé de façon autonome par Claude (Claude Code), à partir d'une idée de gaetandg.
