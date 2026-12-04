/**
 * Le récit de l'île, en douze billets pliés laissés par le dernier gardien du phare à quelqu'un
 * parti en mer. Les énigmes restent sans un mot ; ces billets sont facultatifs : on les trouve
 * près des chemins, on les lit, et le carnet (menu pause) les rassemble.
 *
 * L'île parlait à la mer de trois façons : la lumière (les signaux), le papier plié (les
 * messages confiés aux bateaux de papier) et les ombres (les histoires jouées le soir).
 * Le phare ne brûle pas d'huile : il brûle de ce qu'on a compris.
 */
export interface LoreNote {
  id: string;
  /** zone où on le trouve (pour le carnet) */
  zone: 'plage' | 'jardin' | 'atelier' | 'cloître' | 'phare' | 'secret' | 'ciel' | 'racines' | 'bulle' | 'observatoire' | 'givre' | 'atlas';
  x: number;
  z: number;
  text: string;
}

export const NOTES: LoreNote[] = [
  {
    id: 'arrivee', zone: 'plage', x: 7, z: 101,
    text: "Si tu lis ceci, tu as retrouvé l'île. Le phare est éteint depuis l'hiver. Je n'ai pas su le rallumer sans toi.",
  },
  {
    id: 'rayons', zone: 'jardin', x: -6, z: 52,
    text: "Ici, on apprenait aux enfants à parler avec la lumière. Un rayon qu'on détourne, c'est une phrase qu'on corrige.",
  },
  {
    id: 'couleurs', zone: 'jardin', x: 28, z: 45,
    text: "Le rouge et le bleu font une troisième couleur, qui n'appartient à aucun des deux. C'est ce que nous étions, toi et moi.",
  },
  {
    id: 'bateaux', zone: 'atelier', x: -34, z: -44,
    text: "Chaque soir, je pliais un bateau de papier pour toi. Chaque pli cachait un mot. La mer les a tous gardés.",
  },
  {
    id: 'cacher', zone: 'atelier', x: -60, z: -42,
    text: "Plier, c'est choisir ce qu'on montre et ce qu'on cache. Je t'ai beaucoup caché, de peur que tu partes.",
  },
  {
    id: 'fenetre', zone: 'atelier', x: -64, z: -66,
    text: "Un trou dans le papier n'est pas un défaut. C'est une fenêtre, si l'on sait où la poser.",
  },
  {
    id: 'theatre', zone: 'cloître', x: 58, z: -48,
    text: "Au cloître, on jouait des histoires avec des ombres. Je reconnais encore la tienne sur chaque mur.",
  },
  {
    id: 'objet', zone: 'cloître', x: 42, z: -64,
    text: "Une ombre dépend de la lumière autant que de l'objet. Longtemps, j'ai cru être l'objet. J'étais la lumière.",
  },
  {
    id: 'roues', zone: 'cloître', x: 59, z: -64,
    text: "On ne tourne jamais une seule chose. Tout ce qu'on bouge en entraîne une autre : c'est vrai des roues, et des gens.",
  },
  {
    id: 'huile', zone: 'phare', x: -9, z: -95,
    text: "Le phare ne brûle pas d'huile. Il brûle de ce qu'on a compris. Il s'est éteint le jour où plus personne ne venait comprendre avec moi.",
  },
  {
    id: 'mer', zone: 'phare', x: 10, z: -96,
    text: "Si tu le rallumes, regarde la mer. Je ne promets rien. Mais regarde la mer.",
  },
  {
    id: 'eclats', zone: 'secret', x: -66, z: 22,
    text: "Quand la lumière s'est éteinte, sept éclats sont tombés du phare et se sont cachés dans l'île. Réunis-les : elle retrouvera toutes ses couleurs.",
  },
  // ── l'Île du Ciel (après la fin) ──
  {
    id: 'envol', zone: 'ciel', x: 271, z: -15,
    text: "Cette île dormait sous la mer. Je l'ai fait monter, un soir, pour voir plus loin. D'ici, on voit toutes les côtes du monde.",
  },
  {
    id: 'pencher', zone: 'ciel', x: 314, z: -32,
    text: "Ici, rien ne bouge seul. On penche le monde et tout glisse ensemble. Tout l'art est de savoir où les choses s'arrêteront.",
  },
  {
    id: 'attendre', zone: 'ciel', x: 291, z: -4,
    text: "J'ai appris à attendre comme on incline un plateau : doucement, en sachant que chaque chose finira par trouver sa place.",
  },
  // ── les Racines du Phare (après la bascule) ──
  {
    id: 'chute', zone: 'racines', x: -306, z: -8,
    text: "Toi aussi, tu viens de faire une longue chute. Moi, c'est d'ici que tout est reparti, la première fois : d'en bas, là où le phare plonge ses racines.",
  },
  {
    id: 'racines', zone: 'racines', x: -348, z: -36,
    text: "La lumière du phare ne vient pas d'en haut. Elle remonte d'ici, par les racines, comme la sève. Il suffit qu'une seule s'ouvre dans le vide pour que tout s'éteigne.",
  },
  // ── la Bulle (au fond de l'océan) : cette fois, c'est l'autre qui écrit ──
  {
    id: 'reponse', zone: 'bulle', x: 94, z: 358,
    text: "Tes bateaux de papier sont tous arrivés : ils ont coulé jusqu'ici, un par soir. Je les ai gardés dans l'ordre. C'est moi, la lumière qui répondait au large.",
  },
  {
    id: 'garder', zone: 'bulle', x: 126.3, z: 374,
    text: "Je n'ai jamais été loin : juste en dessous de toi. Ici, on garde l'air comme tu gardais la lumière, en le versant d'un vase à l'autre, sans en perdre une goutte.",
  },
  {
    id: 'passer', zone: 'bulle', x: 79.3, z: 397.4,
    text: "Si quelqu'un lit ceci à ta place, c'est que tu as passé la main. Qu'il remplisse la Grande Écluse : la Bulle répondra au phare, et le phare à la Bulle, comme avant.",
  },
  // l'Observatoire, en haut du phare : la chambre du gardien, sous le verre
  {
    id: 'poids', zone: 'observatoire', x: -10.33, z: -427.64,
    text: "C'est ici que je dormais, sous le verre, avec le ciel pour couverture. Chaque soir, je pendais à ces fils ce qui m'avait pesé dans la journée, et j'attendais que tout tienne droit.",
  },
  {
    id: 'leger', zone: 'observatoire', x: 0, z: -440.6,
    text: "Le plus lourd près du fil, le plus léger au loin : c'est ainsi qu'un caillou tient une montagne. Je l'ai appris tard ; toi, tu l'as su tout de suite.",
  },
  {
    id: 'grand', zone: 'observatoire', x: 10.33, z: -427.64,
    text: "Au grand mobile, j'ai pendu tout ce qui compte : le phare, le ciel, les racines, la mer. Il penche depuis que tu es parti. S'il tient droit un jour, ce sera grâce à toi.",
  },
  {
    id: 'lunette', zone: 'observatoire', x: 7.5, z: -436.5,
    text: "Par la lunette, tout au nord, une île blanche. J'y allais en montgolfière de papier, depuis la galerie. Elle t'attend là-haut, gonflée de tout ce qu'on n'a plus besoin de porter.",
  },
  // le Lac de Givre, l'île de neige au nord
  {
    id: 'ponton', zone: 'givre', x: 46, z: -612,
    text: "Je venais ici l'hiver, quand le phare n'avait plus besoin de moi. Le lac garde tout : les pierres, les pas, même la lumière. Rien ne s'y perd, tout y glisse.",
  },
  {
    id: 'glisse', zone: 'givre', x: 9.5, z: -645.4,
    text: "Sur la glace, on ne choisit pas où l'on s'arrête : seulement d'où l'on part, et contre quoi l'on butera. Il m'a fallu des années pour aimer ça.",
  },
  {
    id: 'chant', zone: 'givre', x: 40, z: -670,
    text: "Sous la glace, quelque chose chante quand l'or trouve sa place. Je ne l'ai entendu qu'une fois. Si tu l'entends, pense à moi : j'étais là, de l'autre côté.",
  },
  // l'Atlas des étoiles, l'île de nuit, au bout de la lunette
  {
    id: 'trait', zone: 'atlas', x: -265, z: -530,
    text: "Je relevais le ciel ici, d'un seul trait, sans lever la main : c'est la seule règle que les étoiles m'ont apprise. Chaque fil une fois. Le reste, c'est de savoir d'où partir.",
  },
  {
    id: 'cometes', zone: 'atlas', x: -281.65, z: -547.5,
    text: "Les comètes ne reviennent pas sur leurs pas. Et certaines étoiles attendent leur tour : une lune, puis deux, puis trois. Comme nous, au fond.",
  },
  {
    id: 'carte', zone: 'atlas', x: -260, z: -585,
    text: "Toutes ces cartes, je les ai tracées pour toi, pour que tu retrouves le chemin de nuit. Le ciel au-dessus de l'île les garde. Quand la dernière sera tracée, il n'y aura plus de nuit noire.",
  },
  {
    id: 'remonter', zone: 'racines', x: -341, z: -1,
    text: "Quand tout sera relié, le phare remontera. Il ne t'attendra plus : c'est toi qu'il éclairera, où que tu ailles.",
  },
];

/** Mots de la fin : une lumière répond au large ; avec les sept éclats, les lanternes reviennent. */
export const ENDING = {
  /** le Grand Mobile tient droit : tout est à sa juste distance */
  mobile: "Tout tient : le phare, le ciel, les racines et la mer, chacun à sa juste distance. Rien ne pèse plus sur rien. Tu peux redescendre : la lumière tournera, et quelqu'un, en bas, la verra.",
  /** le Grand Lac : le bloc d'or sur la rune, le lac chante */
  givre: 'Le bloc d\'or a trouvé sa place : sous la glace, une lueur passe d\'une rive à l\'autre, et le lac se met à chanter. Même ici, si loin, la lumière du phare arrive.',
  /** le Grand Atlas : toutes les constellations se relient */
  atlas: "Le dernier fil est tracé : au-dessus de l'île, toutes les cartes s'allument et se rejoignent en une seule. C'est le ciel tel que je le voyais depuis la galerie, quand tu étais en mer. Tu sauras toujours rentrer.",
  answer: 'Au large, une lumière a répondu.',
  full: 'Toutes les couleurs sont revenues. Sur la mer, des dizaines de lanternes rentrent vers l\'île.',
  /** le 100 % : la barque de papier part au large, et quelqu'un, très loin, répond */
  boat: "Tout est rallumé, jusqu'au dernier éclat. Ce soir, c'est toi qui as plié le bateau de papier et qui l'as confié à la mer. Très loin, une lumière que personne ne connaît encore vient de s'allumer. Quelqu'un arrivera.",
  /** après la Grande Écluse : la Bulle répond au phare */
  bubble: "Le phare et la Bulle se répondent, d'une lumière à l'autre, à travers toute la mer. Ce n'était pas une fin : c'était une conversation, et c'est toi qui l'as rouverte.",
  /** après la Racine-mère : le post-scriptum du gardien (la « dernière lettre » ne l'était pas) */
  roots: "P.-S. Je t'ai écrit que je n'attendais plus. Ce n'était pas tout à fait vrai : j'attendais que tu descendes jusqu'ici. Le phare ne tenait que par sa lumière ; il tient maintenant par ses racines. Il ne s'éteindra plus.",
  /** après le Grand Plateau : la dernière lettre du gardien */
  final: "Tu as rallumé le phare, puis tu as trouvé le chemin du ciel. Je n'ai plus besoin d'attendre : la lumière est passée de mes mains aux tiennes. Garde-la allumée pour qui arrivera ensuite par la mer.",
};
