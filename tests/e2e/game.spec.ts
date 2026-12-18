import { test, expect, type Page } from '@playwright/test';

import './api.ts';

const errors: string[] = [];

async function boot(page: Page, query = '?test') {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('./' + query);
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await waitFrames(page, 3);
}

async function waitFrames(page: Page, n: number) {
  const f0 = await page.evaluate(() => window.__game.frames());
  await page.waitForFunction((f) => window.__game.frames() >= f, f0 + n, { timeout: 60_000 });
}

test.beforeEach(async ({ page }) => {
  // partie neuve à chaque test
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
});

test('le jeu démarre sans erreur et seul le premier panneau est allumé', async ({ page }) => {
  await boot(page);
  const panels = await page.evaluate(() => window.__game.panels());
  expect(panels).toHaveLength(113);
  expect(panels.filter((p) => p.powered && !p.id.startsWith('eclat-')).map((p) => p.id)).toEqual(['a1']);
  await page.screenshot({ path: 'test-results/depart.png' });
  expect(errors).toEqual([]);
});

test('viser une pièce puis cliquer résout le premier panneau et ouvre la porte', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    window.__game.view('a1');
    window.__game.aim('a1', 0);
  });
  await waitFrames(page, 3);
  const hovered = await page.evaluate(() => window.__game.hovered());
  expect(hovered).toEqual({ id: 'a1', k: 0 });
  expect(await page.evaluate(() => window.__game.interact('a1', 0))).toBe('ok');
  const panels = await page.evaluate(() => window.__game.panels());
  expect(panels.find((p) => p.id === 'a1')!.solved).toBe(true);
  // l'alimentation suit le câble après un court délai
  await page.waitForFunction(() => window.__game.panels().find((p) => p.id === 'a2')!.powered, null, { timeout: 5000 });
  await page.evaluate(() => window.__game.advance(3));
  expect(await page.evaluate(() => window.__game.gateOpen('porte-plage'))).toBe(1);
  // le guide lumineux désigne la prochaine énigme (a2, plus loin)
  expect(await page.evaluate(() => window.__game.guides())).toBeGreaterThanOrEqual(1);
  await page.screenshot({ path: 'test-results/a1-resolu.png' });
  expect(errors).toEqual([]);
});

test('une porte fermée bloque le joueur, ouverte elle le laisse passer', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => window.__game.teleport(0, 89.5, 0));
  await page.evaluate(() => window.__game.move(1, 0, 3));
  expect((await page.evaluate(() => window.__game.player())).z).toBeGreaterThan(86.3);
  await page.evaluate(() => {
    window.__game.solve('a1');
    window.__game.advance(3);
  });
  await page.evaluate(() => window.__game.move(1, 0, 3));
  expect((await page.evaluate(() => window.__game.player())).z).toBeLessThan(84);
});

test('toutes les énigmes (zones 1 à 4) se résolvent dans l\'ordre et ouvrent les portes', async ({ page }) => {
  test.setTimeout(360_000);
  await boot(page);
  const solved = await page.evaluate(() => window.__game.solveAll());
  expect(solved).toHaveLength(56); // zones 1 à 4 (le ciel vient après la fin)
  await page.evaluate(() => window.__game.advance(4));
  for (const gate of ['porte-plage', 'porte-place', 'porte-nord', 'porte-sortie']) {
    expect(await page.evaluate((g) => window.__game.gateOpen(g), gate)).toBe(1);
  }
  expect(await page.evaluate(() => window.__game.ended())).toBe(true);
  for (const id of ['grand-pli', 'cadran', 'f6']) {
    await page.evaluate((i) => window.__game.view(i), id);
    await waitFrames(page, 3);
    await page.screenshot({ path: `test-results/panneau-${id}.png` });
  }
  expect(errors).toEqual([]);
});

test('les Tours-Miroirs se tournent en visant la tour', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    for (const id of ['a1', 'a2', 'a3', 'a4', 'a5', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'c1', 'c2', 'c3', 'c4', 'c5', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6']) window.__game.solve(id);
    // tour (2, 2) de la grille, en x = -8, z = -7 : pièce n° 4
    window.__game.teleport(-11, -4, Math.PI / 2);
    window.__game.aim('tours', 4);
  });
  await waitFrames(page, 3);
  const h = await page.evaluate(() => window.__game.hovered());
  expect(h?.id).toBe('tours');
  expect(await page.evaluate((k) => window.__game.interact('tours', k), h!.k)).toBe('ok');
});

const ZONE1 = ['a1', 'a2', 'a3', 'a4', 'a5', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'c1', 'c2', 'c3', 'c4', 'c5', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'tours'];

test('le Grand Pli se manipule de loin (portée propre à chaque énigme)', async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    // à 16 m devant le chevalet (bien au-delà des 5 m des pupitres)
    window.__game.teleport(-50, -40, 0);
    window.__game.aim('grand-pli', 2);
  }, [...ZONE1, 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13']);
  await waitFrames(page, 3);
  expect(await page.evaluate(() => window.__game.hovered())).toEqual({ id: 'grand-pli', k: 2 });
  await page.screenshot({ path: 'test-results/grand-pli-de-loin.png' });
  expect(errors).toEqual([]);
});

test('une feuille de pliage se plie en visant une ligne de pli', async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('p1');
    window.__game.aim('p1', 1);
  }, ZONE1);
  await waitFrames(page, 3);
  expect(await page.evaluate(() => window.__game.hovered())).toEqual({ id: 'p1', k: 1 });
  expect(await page.evaluate(() => window.__game.interact('p1', 1))).toBe('ok');
  // l'animation du pli se joue, puis la feuille est vérifiée
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'p1')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/p1-plie.png' });
  expect(errors).toEqual([]);
});

test('un mauvais pliage se déplie tout seul quand la réserve est vide', async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of [...ids, 'p1']) window.__game.solve(id);
    window.__game.view('p2');
  }, ZONE1);
  // p2 : « R . . R », un seul pli permis ; plier au premier tiers est une erreur
  expect(await page.evaluate(() => window.__game.interact('p2', 1))).toBe('ok');
  expect(await page.evaluate(() => window.__game.state('p2'))).toEqual([0, 1, -1]);
  await page.evaluate(() => window.__game.advance(1));
  // les marques fautives clignotent, puis la feuille se déplie
  expect(await page.evaluate(() => window.__game.state('p2'))).toEqual([0, 1, -1]);
  await page.evaluate(() => window.__game.advance(2));
  expect(await page.evaluate(() => window.__game.state('p2'))).toEqual([]);
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'p2')!.solved).toBe(false);
});

test('p6, leçon du clic droit : seule la moitié droite se replie sans montrer la tache', async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('p6');
  }, [...ZONE1, 'p1', 'p2', 'p3', 'p4', 'p5']);
  expect(await page.evaluate(() => window.__game.hint('p6'))).toBe(2);
  expect(await page.evaluate(() => window.__game.hintMove('p6'))).toEqual({ k: 2, reverse: true });
  // l'aide montre le pli lui-même : la moitié qui se rabat, en fantôme
  await page.evaluate(() => window.__game.advance(0.5));
  expect(await page.evaluate(() => window.__game.helpGhost('p6'))).toBe(true);
  expect(await page.evaluate(() => window.__game.interact('p6', 2))).toBe('ok');
  await page.evaluate(() => window.__game.advance(3));
  expect(await page.evaluate(() => window.__game.state('p6'))).toEqual([]);
  expect(await page.evaluate(() => window.__game.interact('p6', 2, true))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'p6')!.solved).toBe(true);
  expect(errors).toEqual([]);
});

test("p8 : la ligne du milieu plie dans les deux sens ; seul le clic droit fait voir l'étoile par le trou", async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('p8');
  }, [...ZONE1, 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
  // l'aide désigne la ligne du milieu, avec le clic droit
  expect(await page.evaluate(() => window.__game.hint('p8'))).toBe(2);
  expect(await page.evaluate(() => window.__game.hintMove('p8'))).toEqual({ k: 2, reverse: true });
  // clic gauche : la moitié gauche se rabat, l'étoile se cache, la feuille se déplie
  expect(await page.evaluate(() => window.__game.interact('p8', 2))).toBe('ok');
  await page.evaluate(() => window.__game.advance(3));
  expect(await page.evaluate(() => window.__game.state('p8'))).toEqual([]);
  // clic droit : la moitié droite se rabat, le trou tombe sur l'étoile
  expect(await page.evaluate(() => window.__game.interact('p8', 2, true))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'p8')!.solved).toBe(true);
  expect(errors).toEqual([]);
});

const ZONE2 = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13', 'grand-pli'];

test("un objet tourne sur son plateau et son ombre épouse la silhouette", async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('o1');
    window.__game.aim('o1', 0);
  }, [...ZONE1, ...ZONE2]);
  await waitFrames(page, 3);
  expect(await page.evaluate(() => window.__game.hovered())).toEqual({ id: 'o1', k: 0 });
  // o1 commence à un quart de tour de la solution : clic droit
  expect(await page.evaluate(() => window.__game.interact('o1', 0, true))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect(await page.evaluate(() => window.__game.state('o1'))).toEqual([0]);
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'o1')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/o1-resolu.png' });
  expect(errors).toEqual([]);
});

test('une manivelle entraîne deux objets ; on rattrape le voisin avec la seconde', async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('o11');
    window.__game.aim('o11', 0);
  }, [...ZONE1, ...ZONE2, 'o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'o9', 'o10']);
  await waitFrames(page, 3);
  // on vise la manivelle, pas l'objet
  expect(await page.evaluate(() => window.__game.hovered())).toEqual({ id: 'o11', k: 0 });
  expect(await page.evaluate(() => window.__game.interact('o11', 0))).toBe('ok');
  // les deux zigzags tournent ensemble
  expect(await page.evaluate(() => window.__game.state('o11'))).toEqual([1, 1]);
  // pendant qu'ils tournent, la seconde manivelle attend
  expect(await page.evaluate(() => window.__game.interact('o11', 1, true))).toBe('denied');
  await page.evaluate(() => window.__game.advance(1));
  expect(await page.evaluate(() => window.__game.interact('o11', 1, true))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect(await page.evaluate(() => window.__game.state('o11'))).toEqual([1, 0]);
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'o11')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/o11-manivelles.png' });
  expect(errors).toEqual([]);
});

test("o10 : l'objet du fond se sélectionne en visant ses cubes, même derrière un autre objet", async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('o10');
  }, [...ZONE1, ...ZONE2, 'o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'o9']);
  // les trois objets, dont le T bleu (n° 2) placé derrière le T vert (n° 1)
  for (const k of [0, 1, 2]) {
    await page.evaluate((kk) => window.__game.aim('o10', kk), k);
    await waitFrames(page, 3);
    expect(await page.evaluate(() => window.__game.hovered())).toEqual({ id: 'o10', k });
  }
  await page.screenshot({ path: 'test-results/o10-bleu.png' });
  expect(errors).toEqual([]);
});

const ZONE3 = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'o9', 'o10', 'o11', 'o12', 'cadran'];

test("f5 : la lame entre les deux objets se sélectionne (les objets se visent par leurs cubes)", async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('f5');
  }, [...ZONE1, ...ZONE2, ...ZONE3, 'f1', 'f2', 'f3', 'f4']);
  // pièce 0 : la lame orientable ; 1 et 2 : l'anneau et le pont
  for (const k of [0, 1, 2]) {
    await page.evaluate((kk) => window.__game.aim('f5', kk), k);
    await waitFrames(page, 3);
    expect(await page.evaluate(() => window.__game.hovered())).toEqual({ id: 'f5', k });
  }
  // vue de biais, côté anneau (comme le joueur qui l'a signalé) : la lame reste sélectionnable
  // (avant, la grande boîte invisible de l'anneau la masquait sous cet angle)
  const yaw = -0.6286;
  for (const deg of [-30, -45, -60]) {
    const a = yaw + (deg * Math.PI) / 180;
    await page.evaluate(([x, z]) => {
      window.__game.teleport(x, z, 0);
      window.__game.aim('f5', 0);
    }, [-7.65 + Math.sin(a) * 1.8, -101.49 + Math.cos(a) * 1.8]);
    await waitFrames(page, 3);
    expect(await page.evaluate(() => window.__game.hovered())).toEqual({ id: 'f5', k: 0 });
  }
  expect(errors).toEqual([]);
});

test("zone finale : tourner un objet sur un panneau de lumière change l'empreinte qui arrête les rayons", async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('f1');
  }, [...ZONE1, ...ZONE2, ...ZONE3]);
  // f1 : l'anneau (pièce 0) doit faire un demi-tour
  expect(await page.evaluate(() => window.__game.interact('f1', 0))).toBe('ok');
  expect(await page.evaluate(() => window.__game.interact('f1', 0))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'f1')!.solved).toBe(true);
  expect(await page.evaluate(() => window.__game.ended())).toBe(false);
  await page.screenshot({ path: 'test-results/f1-resolu.png' });
  expect(errors).toEqual([]);
});

test('pochoir raté : les cases mal éclairées clignotent en rouge, puis la feuille se déplie', async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('f4');
  }, [...ZONE1, ...ZONE2, ...ZONE3, 'f1', 'f2', 'f3']);
  // trois plis qui ne donnent pas le motif : moitié gauche, puis moitié haute, puis moitié gauche
  for (const k of [2, 102, 3]) {
    expect(await page.evaluate((kk) => window.__game.interact('f4', kk), k)).toBe('ok');
    await page.evaluate(() => window.__game.advance(0.8));
  }
  expect(await page.evaluate(() => window.__game.state('f4'))).toHaveLength(9);
  expect(await page.evaluate(() => window.__game.lightErrors('f4'))).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/f4-erreurs.png' });
  await page.evaluate(() => window.__game.advance(3));
  expect(await page.evaluate(() => window.__game.state('f4'))).toEqual([]);
  expect(await page.evaluate(() => window.__game.lightErrors('f4'))).toBe(0);
  expect(errors).toEqual([]);
});

test("finale : les manivelles mènent les objets du panneau, le phare ne s'allume qu'après f6", async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
    window.__game.view('f4');
  }, [...ZONE1, ...ZONE2, ...ZONE3, 'f1', 'f2', 'f3']);
  // le pochoir en trois plis se résout en suivant les aides
  const folds = await page.evaluate(() => {
    const g = window.__game;
    for (let i = 0; i < 20; i++) {
      if (g.panels().find((p) => p.id === 'f4')!.solved) return i;
      const k = g.hint('f4');
      if (k === null) return -1;
      g.interact('f4', k);
      g.advance(1.2);
    }
    return -2;
  });
  expect(folds).toBe(3);
  await page.screenshot({ path: 'test-results/f4-pochoir.png' });
  await page.waitForFunction(() => window.__game.panels().find((p) => p.id === 'f5')!.powered, null, { timeout: 15_000 });
  await page.evaluate(() => {
    window.__game.solve('f5');
    window.__game.view('f6');
  });
  expect(await page.evaluate(() => window.__game.ended())).toBe(false);
  // la première manivelle (levier 0 : aucune case manipulable) tourne les deux premiers objets
  expect(await page.evaluate(() => window.__game.state('f6'))).toEqual([2, 2, 2]);
  expect(await page.evaluate(() => window.__game.interact('f6', 0))).toBe('ok');
  expect(await page.evaluate(() => window.__game.state('f6'))).toEqual([3, 3, 2]);
  expect(await page.evaluate(() => window.__game.interact('f6', 2, true))).toBe('ok');
  expect(await page.evaluate(() => window.__game.state('f6'))).toEqual([3, 3, 1]);
  // en suivant les aides, on arrive au bout
  const steps = await page.evaluate(() => {
    const g = window.__game;
    for (let i = 0; i < 40; i++) {
      if (g.panels().find((p) => p.id === 'f6')!.solved) return i;
      const k = g.hint('f6');
      if (k === null) return -1;
      g.interact('f6', k);
      g.advance(0.5);
    }
    return -2;
  });
  expect(steps).toBeGreaterThan(0);
  // l'alimentation suit le câble (court délai réel), puis le phare s'allume
  await page.waitForFunction(() => window.__game.ended(), null, { timeout: 15_000 });
  await page.screenshot({ path: 'test-results/f6-finale.png' });
  expect(errors).toEqual([]);
});

test('en suivant les aides discrètes, on résout une énigme de chaque langage', async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  const follow = async (id: string) =>
    page.evaluate(async (pid) => {
      const g = window.__game;
      for (let i = 0; i < 40; i++) {
        if (g.panels().find((p) => p.id === pid)!.solved) return i;
        const k = g.hint(pid);
        if (k === null) return -1;
        g.interact(pid, k, g.hintMove(pid)?.reverse ?? false);
        g.advance(1.2); // laisse finir les animations (plis, rotations)
      }
      return -2;
    }, id);
  await page.evaluate(() => {
    for (const id of ['a1', 'a2', 'a3', 'a4']) window.__game.solve(id);
  });
  expect(await follow('a5')).toBeGreaterThan(0);
  // (solve() remet aussi à jour l'alimentation, que le jeu fait sinon après un court délai)
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
  }, ['a5', ...ZONE1.slice(5), 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
  expect(await follow('p9')).toBeGreaterThan(0);
  await page.evaluate((ids) => {
    for (const id of ids) window.__game.solve(id);
  }, ['p9', ...ZONE2.slice(9), 'o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'o9']);
  expect(await follow('o10')).toBeGreaterThan(0);
  // les manivelles : l'aide désigne la bonne roue, même quand il faut passer par un état moins bon
  // (o10 vient d'être résolue à la main : son câble allume o11 après un court délai réel)
  await page.waitForFunction(() => window.__game.panels().find((p) => p.id === 'o11')!.powered, null, { timeout: 15_000 });
  await page.evaluate(() => {
    window.__game.solve('o11');
  });
  expect(await follow('o12')).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('les sept énigmes secrètes donnent sept éclats', async ({ page }) => {
  await boot(page);
  const ids = ['eclat-plage', 'eclat-bosquet', 'eclat-voile', 'eclat-statues', 'eclat-belvedere', 'eclat-dunes', 'eclat-gardiens'];
  // allumées dès le départ, sans câble : on peut les résoudre sans avoir fini le jeu
  const powered = await page.evaluate((list) => window.__game.panels().filter((p) => list.includes(p.id) && p.powered).length, ids);
  expect(powered).toBe(7);
  await page.evaluate((list) => {
    for (const id of list) window.__game.solve(id);
    window.__game.advance(7);
  }, ids);
  expect(await page.evaluate(() => window.__game.shards())).toBe(7);
  // les secrets n'ont pas de guide lumineux
  await page.evaluate(() => window.__game.teleport(0, 104, 0));
  expect(errors).toEqual([]);
});

test('pas de fuite de mémoire : survoler et plier ne crée pas de géométries', async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  await page.evaluate(() => {
    window.__game.solveAll();
    window.__game.view('eclat-voile');
  });
  await waitFrames(page, 2);
  const before = await page.evaluate(() => window.__game.memory().geometries);
  for (let i = 0; i < 12; i++) {
    await page.evaluate((k) => window.__game.hover('eclat-voile', k), i % 2 ? 1 : 101);
    await waitFrames(page, 1);
  }
  // plier puis remettre à plat (pierre dorée), plusieurs fois
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => {
      window.__game.interact('eclat-voile', 1);
      window.__game.advance(1);
      window.__game.interact('eclat-voile', 1000);
      window.__game.advance(0.2);
    });
    await waitFrames(page, 1);
  }
  const after = await page.evaluate(() => window.__game.memory().geometries);
  expect(after - before).toBeLessThanOrEqual(2);
});

test('un pliage en cours est sauvegardé et restauré', async ({ page }) => {
  await boot(page);
  await page.evaluate((ids) => {
    for (const id of [...ids, 'p1', 'p2', 'p3', 'p4']) window.__game.solve(id);
    sessionStorage.setItem('keep', '1');
  }, ZONE1);
  // p5 « s . R R » : deux plis permis, un seul pli laisse la feuille en cours
  expect(await page.evaluate(() => window.__game.interact('p5', 2))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  const state = await page.evaluate(() => window.__game.state('p5'));
  expect(state.length).toBe(3);
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => window.__game.state('p5'))).toEqual(state);
  // une sauvegarde abîmée ne casse rien : chaque vue retombe sur un état valide
  await page.evaluate(() => {
    const key = 'lueur-sauvegarde-v2';
    const save = JSON.parse(localStorage.getItem(key)!);
    save.states.p5 = [0, 9, 1, 7, 7, 7];
    save.states.a2 = [5, 0.5, Number.NaN];
    save.states.o1 = ['x'];
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => window.__game.state('p5'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('un billet du gardien se vise, se lit et reste lu après rechargement', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    sessionStorage.setItem('keep', '1');
    window.__game.teleport(4, 103, 0);
    window.__game.aimNote('arrivee');
  });
  await waitFrames(page, 3);
  expect(await page.evaluate(() => window.__game.hoveredNote())).toBe('arrivee');
  await page.evaluate(() => window.__game.readNote('arrivee'));
  expect(await page.evaluate(() => window.__game.notes())).toEqual(['arrivee']);
  await page.screenshot({ path: 'test-results/billet.png' });
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => window.__game.notes())).toEqual(['arrivee']);
  expect(errors).toEqual([]);
});

test('la fin : la mer répond ; avec les sept éclats, les lanternes rentrent', async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  await page.evaluate(() => window.__game.solveAll());
  await page.evaluate(() => window.__game.advance(2));
  expect(await page.evaluate(() => window.__game.ended())).toBe(true);
  expect(await page.evaluate(() => window.__game.answered())).toBe(true);
  expect(await page.evaluate(() => window.__game.homecoming())).toBe(false);
  // les éclats trouvés après la fin : les lanternes partent à leur tour
  await page.evaluate(() => {
    for (const id of ['eclat-plage', 'eclat-bosquet', 'eclat-voile', 'eclat-statues', 'eclat-belvedere', 'eclat-dunes', 'eclat-gardiens']) window.__game.solve(id);
    window.__game.advance(3);
  });
  expect(await page.evaluate(() => window.__game.homecoming())).toBe(true);
  expect(errors).toEqual([]);
});

test("la suite : l'Île du Ciel surgit de la mer, le pont de lumière y mène, on y résout t1", async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  await page.evaluate(() => {
    sessionStorage.setItem('keep', '1');
    window.__game.solveAll();
    window.__game.advance(2);
  });
  expect(await page.evaluate(() => window.__game.ended())).toBe(true);
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(false);
  // la transformation : l'île monte, le pont s'allume, on revient au pied du phare
  await page.evaluate(() => {
    window.__game.startRise();
    window.__game.advance(16);
  });
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(true);
  expect(await page.evaluate(() => window.__game.sequences().rise)).toBe(false);
  // la pierre d'envol : on entre dans le rai de lumière, le pont nous emporte sur l'île
  await page.evaluate(() => {
    window.__game.teleport(0, -91, 0);
    window.__game.advance(0.2);
  });
  expect(await page.evaluate(() => window.__game.sequences().lift)).toBe('montée');
  await page.evaluate(() => window.__game.advance(7));
  const p = await page.evaluate(() => window.__game.player());
  expect(p.y).toBeGreaterThan(100);
  // t1 (allumée par f6) : ouest, puis sud
  await page.evaluate(() => window.__game.view('t1'));
  expect((await page.evaluate(() => window.__game.panels())).find((q) => q.id === 't1')!.powered).toBe(true);
  expect(await page.evaluate(() => window.__game.hint('t1'))).toBe(3);
  expect(await page.evaluate(() => window.__game.interact('t1', 3))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect(await page.evaluate(() => window.__game.interact('t1', 2))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((q) => q.id === 't1')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/ciel-t1.png' });
  // l'île reste montée après rechargement
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(true);
  // et le pont ramène au phare
  await page.evaluate(() => {
    window.__game.teleport(263, -20, 0);
    window.__game.advance(0.2);
  });
  expect(await page.evaluate(() => window.__game.sequences().lift)).toBe('descente');
  await page.evaluate(() => window.__game.advance(7));
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(80);
  expect(errors).toEqual([]);
});

test("la bascule : l'île penche, on tombe, le phare s'enfonce ; réveil dans la grotte des Racines", async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page);
  await page.evaluate(() => {
    sessionStorage.setItem('keep', '1');
    window.__game.cheat('upto', 'grand-plateau');
    window.__game.advance(1);
  });
  expect(await page.evaluate(() => window.__game.deep())).toBe(false);
  const top = await page.evaluate(() => window.__game.lighthouseY());
  // l'île bascule : on glisse vers le bord…
  await page.evaluate(() => {
    window.__game.startBascule();
    window.__game.advance(6);
  });
  expect((await page.evaluate(() => window.__game.sequences())).bascule).toBe(true);
  await page.screenshot({ path: 'test-results/bascule.png' });
  // … on tombe, le phare s'enfonce dans sa colline, on se réveille sous la mer
  await page.evaluate(() => window.__game.advance(13));
  expect((await page.evaluate(() => window.__game.sequences())).bascule).toBe(false);
  expect(await page.evaluate(() => window.__game.deep())).toBe(true);
  expect(await page.evaluate(() => window.__game.lighthouseY())).toBeLessThan(top - 20);
  const p = await page.evaluate(() => window.__game.player());
  expect(p.y).toBeLessThan(-50);
  // sous le niveau de la mer, mais à pied sec : on marche
  await page.evaluate(() => window.__game.move(1, 0, 1));
  const q = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(1.5);
  // r1 (allumé par le Grand Plateau) : on tourne les tuiles en suivant les aides
  await page.evaluate(() => window.__game.view('r1'));
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'r1')!.powered).toBe(true);
  const turns = await page.evaluate(() => {
    const g = window.__game;
    let n = 0;
    for (; n < 40; n++) {
      const k = g.hint('r1');
      if (k === null) break;
      g.interact('r1', k, g.hintMove('r1')!.reverse);
      g.advance(0.3);
    }
    return n;
  });
  expect(turns).toBeGreaterThan(0);
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'r1')!.solved).toBe(true);
  await page.waitForFunction(() => window.__game.panels().find((x) => x.id === 'r2')!.powered);
  await page.screenshot({ path: 'test-results/racines-r1.png' });
  // la grotte reste ouverte (et le phare enfoncé) après rechargement
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => window.__game.deep())).toBe(true);
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(-50);
  expect(await page.evaluate(() => window.__game.lighthouseY())).toBeLessThan(top - 20);
  // la pierre de passage remonte au pied du phare…
  await page.evaluate(() => {
    window.__game.teleport(-308, -24, 0);
    window.__game.advance(0.1);
  });
  expect((await page.evaluate(() => window.__game.sequences())).passage).toBe(true);
  await page.evaluate(() => window.__game.advance(2));
  const up = await page.evaluate(() => window.__game.player());
  expect(up.y).toBeGreaterThan(5);
  expect(Math.hypot(up.x, up.z + 103.6)).toBeLessThan(8);
  await page.screenshot({ path: 'test-results/phare-enfonce.png' });
  // … et sa sœur, au pied du phare, redescend
  await page.evaluate(() => {
    window.__game.teleport(0, -103.6, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(-50);
  // la Racine-mère reliée : le phare remonte
  await page.evaluate(() => {
    window.__game.cheat('before', 'racine-mere');
    window.__game.solve('racine-mere');
    window.__game.advance(1);
  });
  expect(await page.evaluate(() => window.__game.lighthouseY())).toBeCloseTo(top, 3);
  await page.screenshot({ path: 'test-results/racine-mere.png' });
  expect(errors).toEqual([]);
});

test('une bille tombée dans un puits : le plateau revient à son départ', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    window.__game.solveAll();
    window.__game.startRise();
    window.__game.advance(16);
    window.__game.solve('t1');
    window.__game.view('t2');
  });
  // t2 : la bille (à droite, 3e rangée) roule vers l'ouest… droit dans le puits du milieu
  const start = await page.evaluate(() => window.__game.state('t2'));
  expect(await page.evaluate(() => window.__game.interact('t2', 3))).toBe('ok');
  await page.evaluate(() => window.__game.advance(3));
  expect(await page.evaluate(() => window.__game.state('t2'))).toEqual(start);
  expect(errors).toEqual([]);
});

test('la progression est sauvegardée et restaurée', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    window.__game.solve('a1');
    window.__game.interact('a2', 0);
    sessionStorage.setItem('keep', '1');
  });
  const state = await page.evaluate(() => window.__game.state('a2'));
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  const panels = await page.evaluate(() => window.__game.panels());
  expect(panels.find((p) => p.id === 'a1')!.solved).toBe(true);
  expect(panels.find((p) => p.id === 'a2')!.powered).toBe(true);
  expect(await page.evaluate(() => window.__game.state('a2'))).toEqual(state);
  expect(await page.evaluate(() => window.__game.gateOpen('porte-plage'))).toBe(1);
});

test("l'aide se demande, par paliers : la pièce, puis le bon bouton, puis pas à pas", async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    window.__game.solve('a1');
    window.__game.view('a2');
  });
  await waitFrames(page, 2);
  // trop tôt : rien
  await page.evaluate(() => window.__game.requestHelp());
  expect(await page.evaluate(() => window.__game.goalRings())).toBe(false);
  expect((await page.evaluate(() => window.__game.help('a2'))).level).toBe(0);
  // après un moment devant l'énigme, le premier appui aide déjà : la pièce à toucher (et des
  // anneaux sur ce qui reste à faire)
  await page.evaluate(() => {
    window.__game.help('a2', 60);
    window.__game.requestHelp();
  });
  expect(await page.evaluate(() => window.__game.goalRings())).toBe(true);
  expect(await page.evaluate(() => window.__game.help('a2'))).toMatchObject({ level: 1, gesture: false, follow: false });
  expect(await page.evaluate(() => window.__game.hintMove('a2'))).not.toBeNull();
  // pas deux demandes d'un seul appui maintenu
  await page.evaluate(() => window.__game.requestHelp());
  expect((await page.evaluate(() => window.__game.help('a2'))).level).toBe(1);
  // deuxième appui : le bon bouton en plus
  await page.evaluate(() => {
    window.__game.advance(2);
    window.__game.requestHelp();
  });
  expect(await page.evaluate(() => window.__game.help('a2'))).toMatchObject({ level: 2, gesture: true, follow: false });
  // troisième : pas à pas ; après le geste montré, l'aide montre aussitôt le suivant
  await page.evaluate(() => {
    window.__game.advance(2);
    window.__game.requestHelp();
  });
  expect(await page.evaluate(() => window.__game.help('a2'))).toMatchObject({ level: 3, follow: true });
  const m = (await page.evaluate(() => window.__game.hintMove('a2')))!;
  expect(m).not.toBeNull();
  expect(await page.evaluate((m) => window.__game.interact('a2', m.k, m.reverse), m)).toBe('ok');
  const solved = await page.evaluate(() => window.__game.panels().find((p) => p.id === 'a2')!.solved);
  if (!solved) {
    await page.evaluate(() => window.__game.advance(1));
    await page.waitForFunction(() => window.__game.hintMove('a2') !== null, null, { timeout: 10_000 });
  }
  expect(errors).toEqual([]);
});

test("la Bulle : la pierre de la plage, la plongée, les vases, et la pierre du retour", async ({ page }) => {
  test.setTimeout(300_000);
  await boot(page);
  await page.evaluate(() => {
    sessionStorage.setItem('keep', '1');
    window.__game.cheat('upto', 'racine-mere');
    window.__game.teleport(7, 101, 0);
    window.__game.advance(0.1);
  });
  // la plongée : une bulle nous emporte au fond de l'océan
  expect((await page.evaluate(() => window.__game.bubble())).dive).toBe(true);
  await page.evaluate(() => window.__game.advance(8));
  await page.screenshot({ path: 'test-results/bulle-plongee.png' });
  await page.evaluate(() => window.__game.advance(5));
  const b = await page.evaluate(() => window.__game.bubble());
  expect(b.dive).toBe(false);
  expect(b.visited).toBe(true);
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(-40);
  // sous la Bulle, à pied sec : on marche
  const p0 = await page.evaluate(() => window.__game.player());
  await page.evaluate(() => window.__game.move(1, 0, 1));
  const p1 = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(p1.x - p0.x, p1.z - p0.z)).toBeGreaterThan(1.5);
  // un billet de la Bulle se vise et se lit (il manquait à la liste des billets visables)
  await page.evaluate(() => window.__game.teleport(94, 361, Math.PI));
  const aimed = await page
    .waitForFunction(() => {
      window.__game.aimNote('reponse');
      return window.__game.hoveredNote() === 'reponse';
    }, null, { timeout: 15_000 })
    .then(() => true, () => false);
  expect(aimed).toBe(true);
  await page.evaluate(() => window.__game.readNote('reponse'));
  expect(await page.evaluate(() => window.__game.notes())).toContain('reponse');
  // v1 : verser le grand tube dans le petit
  await page.evaluate(() => window.__game.view('v1'));
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'v1')!.powered).toBe(true);
  // gauche et droite comme on les voit : vu de face, le grand tube (plein) est à gauche, le petit
  // à droite ; le clic droit envoie l'eau vers la droite, le gauche vers la gauche (rien à verser)
  expect(await page.evaluate(() => window.__game.interact('v1', 0))).toBe('denied');
  expect(await page.evaluate(() => window.__game.hintMove('v1'))).toBeNull();
  await page.evaluate(() => window.__game.hint('v1'));
  expect(await page.evaluate(() => window.__game.hintMove('v1'))).toEqual({ k: 0, reverse: true });
  expect(await page.evaluate(() => window.__game.interact('v1', 0, true))).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'v1')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/bulle-v1.png' });
  // un tuyau à sens unique (doré, trois flèches) verse d'un clic comme de l'autre, dans son sens
  await page.evaluate(() => window.__game.cheat('before', 'v5'));
  const v5 = await page.evaluate(() => window.__game.panels().find((x) => x.id === 'v5')!);
  expect(v5.powered).toBe(true);
  expect(await page.evaluate(() => window.__game.interact('v5', 2))).toBe('ok');
  // la pierre du retour ramène sur la plage ; la suivante plonge d'un fondu
  await page.evaluate(() => {
    window.__game.teleport(107, 353, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  expect((await page.evaluate(() => window.__game.player())).y).toBeGreaterThan(1);
  await page.evaluate(() => {
    window.__game.teleport(7, 101, 0);
    window.__game.advance(0.1);
  });
  expect((await page.evaluate(() => window.__game.bubble())).dive).toBe(false);
  await page.evaluate(() => window.__game.advance(2));
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(-40);
  // la Grande Écluse (via le mode test) : la Bulle s'illumine
  await page.evaluate(() => {
    window.__game.cheat('before', 'grande-ecluse');
    window.__game.solve('grande-ecluse');
    window.__game.advance(1);
  });
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'grande-ecluse')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/bulle-ecluse.png' });
  expect(errors).toEqual([]);
});

test("la Grotte des Échos : un rocher creux, des énigmes tirées au hasard, sans fin", async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  await page.evaluate(() => sessionStorage.setItem('keep', '1'));
  const mod = async (kind: string) => (await page.evaluate(() => window.__game.echo())).modules.find((m) => m.kind === kind)!;
  // au début, aucun langage maîtrisé : les alcôves sont éteintes
  expect((await page.evaluate(() => window.__game.echo())).modules.every((m) => m.id === null)).toBe(true);
  // l'ouverture du rocher, sur la côte ouest, mène à la salle
  await page.evaluate(() => {
    window.__game.teleport(-100.5, -10, -Math.PI / 2, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(-50);
  // découverte : la carte du gardien montrera son entrée
  expect((await page.evaluate(() => window.__game.map())).echo).toBe(true);
  // le jardin fini (les Tours-Miroirs) : l'alcôve de la lumière s'allume, une énigme s'y forme
  await page.evaluate(() => window.__game.cheat('upto', 'tours'));
  await page.waitForFunction(() => window.__game.echo().modules.find((m) => m.kind === 'lumiere')!.id === 'echo-lumiere', null, { timeout: 20_000 });
  expect((await mod('lumiere')).powered).toBe(true);
  expect((await mod('pliage')).id).toBeNull();
  await page.evaluate(() => {
    window.__game.view('echo-lumiere');
    window.__game.advance(0.2);
  });
  await page.screenshot({ path: 'test-results/echos-lumiere.png' });
  // résolue : un cristal de plus, puis une nouvelle énigme
  await page.evaluate(() => window.__game.solve('echo-lumiere'));
  await page.evaluate(() => window.__game.advance(0.5));
  expect(await mod('lumiere')).toMatchObject({ solved: true, count: 1 });
  expect((await page.evaluate(() => window.__game.echo())).total).toBe(1);
  // le cristal gagné : il se forme au-dessus de l'énigme, s'envole, va se planter dans la paroi
  expect((await page.evaluate(() => window.__game.echo())).flying).toBe(1);
  await page.evaluate(() => window.__game.advance(0.9));
  await page.screenshot({ path: 'test-results/echos-cristal-vol.png' });
  await page.evaluate(() => window.__game.advance(3));
  expect((await page.evaluate(() => window.__game.echo())).flying).toBe(0);
  await page.waitForFunction(() => {
    const m = window.__game.echo().modules.find((x) => x.kind === 'lumiere')!;
    return m.id !== null && !m.solved;
  }, null, { timeout: 20_000 });
  // au pied de l'énigme, trois boutons de taille : on vise le grand, on clique
  await page.waitForFunction(() => window.__game.echo().modules.find((x) => x.kind === 'lumiere')!.gen >= 2, null, { timeout: 20_000 });
  const g0 = (await mod('lumiere')).gen;
  await page.evaluate(() => {
    window.__game.view('echo-lumiere');
    window.__game.advance(0.2);
  });
  const aimed = await page
    .waitForFunction(() => {
      window.__game.aimEcho('lumiere', 2);
      const h = window.__game.hoveredEcho();
      return !!h && h.kind === 'lumiere' && h.tier === 2;
    }, null, { timeout: 15_000 })
    .then(() => true, () => false);
  expect(aimed).toBe(true);
  await page.screenshot({ path: 'test-results/echos-boutons.png' });
  await page.evaluate(() => window.__game.press());
  await page.waitForFunction((g) => window.__game.echo().modules.find((x) => x.kind === 'lumiere')!.gen === g + 1, g0, { timeout: 20_000 });
  expect(await mod('lumiere')).toMatchObject({ tier: 2, count: 1, solved: false });
  // le même bouton encore : une autre énigme de la même taille (rien n'est compté comme résolu)
  await page.waitForFunction(() => {
    window.__game.aimEcho('lumiere', 2);
    return window.__game.hoveredEcho()?.tier === 2;
  }, null, { timeout: 15_000 });
  await page.evaluate(() => window.__game.press());
  await page.waitForFunction((g) => window.__game.echo().modules.find((x) => x.kind === 'lumiere')!.gen === g + 2, g0, { timeout: 20_000 });
  expect(await mod('lumiere')).toMatchObject({ tier: 2, count: 1, solved: false });
  // ce n'est pas la progression : le 100 % et le bilan n'en tiennent pas compte
  expect((await page.evaluate(() => window.__game.boat())).everything).toBe(false);
  // gardé : après rechargement, le compte et la taille choisie
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await mod('lumiere')).toMatchObject({ count: 1, tier: 2 });
  // la pierre du retour ramène devant le rocher
  await page.evaluate(() => {
    window.__game.teleport(-300 + 3.2, 260 + 10.2, 0, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  const out = await page.evaluate(() => window.__game.player());
  expect(out.y).toBeGreaterThan(0);
  expect(Math.hypot(out.x - -104.5, out.z - -10)).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test("l'Observatoire : la porte du phare s'ouvre après la Bulle, les mobiles se tiennent droits", async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  const panel = async (id: string) => (await page.evaluate(() => window.__game.panels())).find((p) => p.id === id)!;
  // avant la Grande Écluse : la porte est fermée, on n'entre pas
  const door = { x: Math.sin(Math.PI / 8) * 7.7, z: -112 + Math.cos(Math.PI / 8) * 7.7 };
  await page.evaluate((d) => {
    window.__game.teleport(d.x, d.z, Math.PI / 8, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  }, door);
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(100);
  // la Bulle a répondu : la porte s'ouvre, elle mène en haut du phare
  await page.evaluate(() => {
    window.__game.cheat('before', 'm1');
    window.__game.advance(3);
  });
  expect((await panel('m1')).powered).toBe(true);
  await page.evaluate((d) => {
    window.__game.teleport(d.x, d.z, Math.PI / 8, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  }, door);
  expect((await page.evaluate(() => window.__game.player())).y).toBeGreaterThan(140);
  expect((await page.evaluate(() => window.__game.map())).observatory).toBe(true);
  // m1 : prendre une pierre, l'accrocher ; clic droit : on la repose
  await page.evaluate(() => {
    window.__game.view('m1');
    window.__game.advance(0.3);
  });
  // l'aide montre le geste : une pierre fantôme va du panier à son crochet
  expect(await page.evaluate(() => window.__game.helpGhost('m1'))).toBe(false);
  await page.evaluate(() => {
    window.__game.hint('m1');
    window.__game.advance(0.6);
  });
  expect(await page.evaluate(() => window.__game.helpGhost('m1'))).toBe(true);
  await page.screenshot({ path: 'test-results/aide-mobile-fantome.png' });
  expect(await page.evaluate(() => window.__game.interact('m1', 1))).toBe('ok'); // prendre la pierre de 2
  expect(await page.evaluate(() => window.__game.interact('m1', 1, true))).toBe('ok'); // la reposer
  expect(await page.evaluate(() => window.__game.interact('m1', 2 + 1))).toBe('denied'); // le crochet est vide, on ne tient rien
  expect(await page.evaluate(() => window.__game.interact('m1', 1))).toBe('ok');
  expect(await page.evaluate(() => window.__game.interact('m1', 2 + 1))).toBe('ok'); // au crochet +1 : ça penche
  await page.evaluate(() => window.__game.advance(1));
  await page.screenshot({ path: 'test-results/mobile-penche.png' });
  expect((await panel('m1')).solved).toBe(false);
  expect(await page.evaluate(() => window.__game.interact('m1', 0))).toBe('ok'); // la pierre de 1…
  expect(await page.evaluate(() => window.__game.interact('m1', 2 + 0))).toBe('ok'); // … au crochet -2 : droit
  await page.evaluate(() => window.__game.advance(2));
  expect((await panel('m1')).solved).toBe(true);
  await page.screenshot({ path: 'test-results/mobile-droit.png' });
  expect((await panel('m2')).powered).toBe(true);
  // le Grand Mobile (via le mode test)
  await page.evaluate(() => {
    window.__game.cheat('before', 'grand-mobile');
    window.__game.solve('grand-mobile');
    window.__game.advance(1);
  });
  expect((await panel('grand-mobile')).solved).toBe(true);
  await page.evaluate(() => {
    window.__game.view('grand-mobile');
    window.__game.advance(0.5);
  });
  await page.screenshot({ path: 'test-results/grand-mobile.png' });
  // la lunette : on y regarde, l'île de givre au loin ; on en sort en bougeant, ou tout seul
  await page.evaluate(() => {
    window.__game.startScope();
    window.__game.advance(1);
  });
  expect(await page.evaluate(() => window.__game.scope())).toBe(true);
  await page.screenshot({ path: 'test-results/lunette.png' });
  await page.evaluate(() => window.__game.advance(11));
  expect(await page.evaluate(() => window.__game.scope())).toBe(false);
  // la porte-fenêtre du nord : dehors, sur la galerie du phare, toute l'île d'en haut
  await page.evaluate(() => {
    window.__game.teleport(0, -430 - 10.6, 0, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  const top = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(top.x, top.z + 112)).toBeLessThan(4.1);
  expect(top.y).toBeGreaterThan(50);
  expect(top.y).toBeLessThan(100);
  await page.evaluate(() => window.__game.advance(0.5));
  await page.screenshot({ path: 'test-results/galerie-du-phare.png' });
  // on fait le tour sans tomber : la rambarde et la lanterne bornent la galerie
  await page.evaluate(() => window.__game.move(1, 0.6, 3));
  const round = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(round.x, round.z + 112)).toBeGreaterThan(2.3);
  expect(Math.hypot(round.x, round.z + 112)).toBeLessThan(4.1);
  expect(round.y).toBeGreaterThan(50);
  // la porte de la lanterne ramène dans la salle, devant la porte-fenêtre
  await page.evaluate(() => {
    window.__game.teleport(Math.sin((7 * Math.PI) / 8) * 2.55, -112 + Math.cos((7 * Math.PI) / 8) * 2.55, 0, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  const back = await page.evaluate(() => window.__game.player());
  expect(back.y).toBeGreaterThan(140);
  expect(Math.hypot(back.x, back.z + 430 + 8.4)).toBeLessThan(1);
  // la porte de la salle ramène au pied du phare
  await page.evaluate(() => {
    window.__game.teleport(2.6, -430 + 10.9, 0, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  const out = await page.evaluate(() => window.__game.player());
  expect(out.y).toBeLessThan(100);
  expect(Math.hypot(out.x - Math.sin(Math.PI / 8) * 10.5, out.z - (-112 + Math.cos(Math.PI / 8) * 10.5))).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test('le Lac de Givre : la montgolfière de la galerie, une table de glisse, et le retour', async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  await page.evaluate(() => sessionStorage.setItem('keep', '1'));
  // avant la fin de l'Observatoire, pas de montgolfière
  expect((await page.evaluate(() => window.__game.balloon())).visible).toBe(false);
  await page.evaluate(() => window.__game.cheat('upto', 'grand-mobile'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  // sur la galerie du phare : la montgolfière est amarrée, on la vise
  await page.evaluate(() => {
    window.__game.teleport(-1.2, -112 - 3.4, 0, 0);
    window.__game.advance(0.2);
  });
  const aimed = await page
    .waitForFunction(() => {
      window.__game.aimBalloon();
      return window.__game.balloon().hovered;
    }, null, { timeout: 15_000 })
    .then(() => true, () => false);
  expect(aimed).toBe(true);
  expect((await page.evaluate(() => window.__game.balloon())).at).toBe('phare');
  // le vol : on s'élève, on traverse la mer, on se pose sur l'île
  await page.evaluate(() => {
    window.__game.startFlight();
    window.__game.advance(8);
  });
  expect((await page.evaluate(() => window.__game.balloon())).flying).toBe(true);
  await page.screenshot({ path: 'test-results/givre-vol.png' });
  await page.evaluate(() => window.__game.advance(9));
  const b = await page.evaluate(() => window.__game.balloon());
  expect(b).toMatchObject({ flying: false, at: 'givre', givre: true });
  // la carte du gardien a désormais son médaillon du Lac de Givre, avec ses huit lanternes
  const map = await page.evaluate(() => window.__game.map());
  expect(map.givre).toBe(true);
  expect(map.marks.filter((m) => m.zone === 'givre')).toHaveLength(9);
  const p = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(p.x - 40, p.z + 640)).toBeLessThan(40);
  // g1 : la pierre dorée vers l'est (jusqu'au pilier), puis vers le bas : sur l'anneau
  await page.evaluate(() => {
    window.__game.view('g1');
    window.__game.advance(0.3);
  });
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'g1')!.powered).toBe(true);
  await page.screenshot({ path: 'test-results/givre-g1.png' });
  expect(await page.evaluate(() => window.__game.interact('g1', 101))).toBe('denied'); // aucune pierre choisie
  expect(await page.evaluate(() => window.__game.interact('g1', 0))).toBe('ok'); // la pierre dorée
  expect(await page.evaluate(() => window.__game.interact('g1', 101))).toBe('ok'); // vers l'est
  await page.evaluate(() => window.__game.advance(1));
  expect(await page.evaluate(() => window.__game.state('g1'))).toEqual([2, 0]);
  expect(await page.evaluate(() => window.__game.interact('g1', 0))).toBe('ok');
  expect(await page.evaluate(() => window.__game.interact('g1', 102))).toBe('ok'); // vers le bas
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'g1')!.solved).toBe(true);
  // g2 (le courant arrive par le câble) : l'aide montre la glissade (une pierre fantôme)
  await page.waitForFunction(() => window.__game.panels().find((x) => x.id === 'g2')!.powered, null, { timeout: 15_000 });
  await page.evaluate(() => {
    window.__game.view('g2');
    window.__game.advance(0.5);
  });
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'g2')!.powered).toBe(true);
  expect(await page.evaluate(() => window.__game.hint('g2'))).toBe(1); // d'abord la pierre d'appui
  expect(await page.evaluate(() => window.__game.helpGhost('g2'))).toBe(true);
  // le retour : la montgolfière ramène à la galerie du phare
  await page.evaluate(() => {
    window.__game.startFlight();
    window.__game.advance(17);
  });
  const home = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(home.x, home.z + 112)).toBeLessThan(4.1);
  expect(home.y).toBeGreaterThan(50);
  expect((await page.evaluate(() => window.__game.balloon())).at).toBe('phare');
  expect(errors).toEqual([]);
});

test('le Grand Lac : de gros blocs sur la glace, qu’on pousse à pied en se tenant derrière', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page);
  await page.evaluate(() => window.__game.cheat('before', 'grand-lac'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => {
    window.__game.view('grand-lac');
    window.__game.advance(0.3);
  });
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'grand-lac')!.powered).toBe(true);
  await page.screenshot({ path: 'test-results/grand-lac.png' });
  // le plateau : 7 × 7 cases de 3 m, centré sur le lac ; la rangée 0 au nord
  const at = (x: number, y: number) => ({ x: 40 + (x - 3) * 3, z: -640 + (y - 3) * 3 });
  const YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const push = async (stone: number, dir: number) => {
    const st = (await page.evaluate(() => window.__game.state('grand-lac')))!;
    const cell = st[stone]!;
    const p = at((cell % 7) - DX[dir]!, Math.floor(cell / 7) - DY[dir]!);
    await page.evaluate(([x, z, yaw]) => window.__game.teleport(x!, z!, yaw!, -0.3), [p.x, p.z, YAW[dir]!]);
    const r = await page.evaluate((k) => window.__game.interact('grand-lac', k), stone);
    await page.evaluate(() => window.__game.advance(1.2));
    return r;
  };
  // pas de quoi se tenir derrière le bloc B (un trou d'eau) : on ne peut pas le pousser vers l'ouest
  expect(await push(2, 3)).toBe('denied');
  // on ne marche pas dans un trou d'eau
  await page.evaluate(() => {
    window.__game.teleport(34, -643, -Math.PI / 2, 0);
    window.__game.move(1, 0, 2);
  });
  expect((await page.evaluate(() => window.__game.player())).x).toBeLessThan(39);
  // la solution (13 poussées), chaque fois depuis la case derrière le bloc
  const moves = [[0, 2], [0, 3], [2, 0], [2, 3], [2, 3], [2, 0], [2, 1], [2, 2], [0, 1], [0, 0], [0, 1], [0, 2], [0, 3]];
  for (const [stone, dir] of moves) expect(await push(stone!, dir!)).toBe('ok');
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'grand-lac')!.solved).toBe(true);
  const map = await page.evaluate(() => window.__game.map());
  expect(map.marks.find((m) => m.id === 'grand-lac')).toMatchObject({ zone: 'givre', state: 'solved', big: true });
  expect(errors).toEqual([]);
});

test('la Grotte des Échos : le Grand Lac résolu, l’alcôve de la glisse s’allume, ses tables se renouvellent', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page);
  await page.evaluate(() => window.__game.cheat('upto', 'grand-lac'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__game.echo().modules.find((m) => m.kind === 'glisse')!.id === 'echo-glisse', null, { timeout: 20_000 });
  expect((await page.evaluate(() => window.__game.echo())).modules).toHaveLength(11);
  await page.evaluate(() => {
    window.__game.view('echo-glisse');
    window.__game.advance(0.3);
  });
  await page.screenshot({ path: 'test-results/echos-glisse.png' });
  // la table se joue comme celles du lac : une pierre, puis sa flèche
  expect(await page.evaluate(() => window.__game.hint('echo-glisse'))).not.toBeNull();
  await page.evaluate(() => window.__game.solve('echo-glisse'));
  await page.evaluate(() => window.__game.advance(0.5));
  expect((await page.evaluate(() => window.__game.echo())).modules.find((m) => m.kind === 'glisse')).toMatchObject({ solved: true, count: 1 });
  await page.evaluate(() => window.__game.advance(3));
  await page.waitForFunction(() => {
    const m = window.__game.echo().modules.find((x) => x.kind === 'glisse')!;
    return m.id !== null && !m.solved;
  }, null, { timeout: 20_000 });
  expect(errors).toEqual([]);
});

test('l’Atlas des étoiles : par la lunette, une île de nuit ; un pupitre se trace d’un seul trait ; et le retour', async ({ page }) => {
  test.setTimeout(240_000);
  await boot(page);
  await page.evaluate(() => sessionStorage.setItem('keep', '1'));
  await page.evaluate(() => window.__game.cheat('upto', 'grand-lac'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  // dans la lunette du phare : d'abord l'île de givre, puis le regard monte vers l'île de nuit…
  await page.evaluate(() => {
    window.__game.teleport(1.5, -112, 0, 0);
    window.__game.startScope('phare');
    window.__game.advance(4);
  });
  expect(await page.evaluate(() => window.__game.scope())).toBe(true);
  await page.screenshot({ path: 'test-results/atlas-lunette.png' });
  // … et l'on s'y envole, sans fondu
  await page.evaluate(() => window.__game.advance(2.4));
  expect((await page.evaluate(() => window.__game.atlas())).trip).toBe('atlas');
  await page.evaluate(() => window.__game.advance(3));
  await page.screenshot({ path: 'test-results/atlas-envol.png' });
  await page.evaluate(() => window.__game.advance(3.5));
  const a = await page.evaluate(() => window.__game.atlas());
  expect(a).toMatchObject({ visited: true, trip: null, night: 1 });
  const p = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(p.x + 260, p.z + 527)).toBeLessThan(1);
  expect(p.y).toBeGreaterThan(195);
  await page.screenshot({ path: 'test-results/atlas-arrivee.png' });
  // la carte du gardien : le médaillon de l'Atlas, huit pupitres et le Grand Atlas
  const map = await page.evaluate(() => window.__game.map());
  expect(map.atlas).toBe(true);
  expect(map.marks.filter((m) => m.zone === 'atlas')).toHaveLength(9);
  // e1 : partir de a, c'est se perdre ; le tracé rougit puis se défait
  await page.evaluate(() => {
    window.__game.view('e1');
    window.__game.advance(0.3);
  });
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'e1')!.powered).toBe(true);
  for (const k of [4, 0, 1]) expect(await page.evaluate((k) => window.__game.interact('e1', k), k)).toBe('ok');
  expect(await page.evaluate(() => window.__game.interact('e1', 4))).toBe('denied'); // pas de fil b—e
  await page.evaluate(() => window.__game.advance(2));
  expect(await page.evaluate(() => window.__game.state('e1'))).toEqual([]);
  // clic droit : on revient d'un fil
  for (const k of [1, 0]) await page.evaluate((k) => window.__game.interact('e1', k), k);
  await page.evaluate(() => window.__game.interact('e1', 0, true));
  expect(await page.evaluate(() => window.__game.state('e1'))).toEqual([1]);
  // l'aide montre une étoile ; puis le bon tracé, d'un seul trait
  expect(await page.evaluate(() => window.__game.hint('e1'))).not.toBeNull();
  for (const k of [0, 4, 3, 2, 0, 3]) expect(await page.evaluate((k) => window.__game.interact('e1', k), k)).toBe('ok');
  await page.evaluate(() => window.__game.advance(1));
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'e1')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/atlas-e1.png' });
  // les lunes : une étoile marquée ne s'allume qu'à son tour (e6 : f, puis e)
  await page.evaluate(() => {
    window.__game.cheat('before', 'e6');
    window.__game.view('e6');
  });
  expect(await page.evaluate(() => window.__game.interact('e6', 4))).toBe('denied');
  // la lunette jumelle ramène sur la galerie du phare, et le jour revient
  await page.evaluate(() => {
    window.__game.startScope('atlas');
    window.__game.advance(4);
  });
  expect((await page.evaluate(() => window.__game.atlas())).trip).toBe('phare');
  await page.evaluate(() => window.__game.advance(6.5));
  const back = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(back.x, back.z + 112)).toBeLessThan(4.5);
  expect(back.y).toBeGreaterThan(50);
  expect((await page.evaluate(() => window.__game.atlas())).night).toBe(0);
  expect(errors).toEqual([]);
});

test('le Grand Atlas : on touche une pierre, puis l’on marche de pierre en pierre le long des fils', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page);
  await page.evaluate(() => window.__game.cheat('before', 'grand-atlas'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  const stars = (await page.evaluate(() => window.__game.atlas())).stars;
  expect(stars).toHaveLength(13);
  await page.evaluate(() => {
    window.__game.view('grand-atlas');
    window.__game.advance(0.3);
  });
  await page.screenshot({ path: 'test-results/grand-atlas-plan.png' });
  const near = async (i: number) => {
    await page.evaluate(([x, z]) => {
      window.__game.teleport(x! + 0.9, z! + 0.4, 0, -0.2);
      window.__game.advance(0.15);
    }, [stars[i]!.x, stars[i]!.z]);
  };
  // h (la première lune) : on la touche pour commencer
  await near(7);
  expect(await page.evaluate(() => window.__game.interact('grand-atlas', 7))).toBe('ok');
  // marcher jusqu'à une pierre sans fil ne trace rien
  await near(4);
  expect((await page.evaluate(() => window.__game.atlas())).path).toEqual([7]);
  const path = [7, 8, 9, 5, 2, 3, 4, 6, 3, 2, 5, 1, 0, 7, 10, 11, 12, 8, 5];
  for (const i of path.slice(1)) await near(i);
  expect((await page.evaluate(() => window.__game.atlas())).path).toEqual(path);
  expect((await page.evaluate(() => window.__game.panels())).find((x) => x.id === 'grand-atlas')!.solved).toBe(true);
  await page.screenshot({ path: 'test-results/grand-atlas-trace.png' });
  expect(errors).toEqual([]);
});

test('la Grotte des Échos : les deux jeux du Phare, la lumière et ses objets (f6), le pochoir (f4)', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page);
  const mod = async (kind: string) => (await page.evaluate(() => window.__game.echo())).modules.find((m) => m.kind === kind)!;
  // le pochoir en trois plis résolu : son alcôve s'allume, pas encore celle des objets
  await page.evaluate(() => window.__game.cheat('upto', 'f4'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__game.echo().modules.find((m) => m.kind === 'pochoir')!.id === 'echo-pochoir', null, { timeout: 20_000 });
  expect((await mod('phare')).id).toBeNull();
  // puis la finale du phare : l'alcôve des objets en cubes
  await page.evaluate(() => window.__game.cheat('upto', 'f6'));
  await page.waitForFunction(() => window.__game.echo().modules.find((m) => m.kind === 'phare')!.id === 'echo-phare', null, { timeout: 20_000 });
  for (const kind of ['phare', 'pochoir']) {
    const id = `echo-${kind}`;
    await page.evaluate((v) => {
      window.__game.view(v);
      window.__game.advance(0.3);
    }, id);
    await page.screenshot({ path: `test-results/echos-${kind}.png` });
    expect(await page.evaluate((v) => window.__game.hint(v), id)).not.toBeNull();
    await page.evaluate((v) => window.__game.solve(v), id);
    await page.evaluate(() => window.__game.advance(0.5));
    expect(await mod(kind)).toMatchObject({ solved: true, count: 1 });
    await page.evaluate(() => window.__game.advance(3));
    await page.waitForFunction((k) => {
      const m = window.__game.echo().modules.find((x) => x.kind === k)!;
      return m.id !== null && !m.solved;
    }, kind, { timeout: 20_000 });
  }
  expect(errors).toEqual([]);
});

test('la Grotte des Échos : le Grand Atlas tracé, l’alcôve de l’Atlas s’allume, ses cartes se renouvellent', async ({ page }) => {
  test.setTimeout(180_000);
  await boot(page);
  await page.evaluate(() => window.__game.cheat('upto', 'grand-atlas'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__game.echo().modules.find((m) => m.kind === 'atlas')!.id === 'echo-atlas', null, { timeout: 20_000 });
  await page.evaluate(() => {
    window.__game.view('echo-atlas');
    window.__game.advance(0.3);
  });
  await page.screenshot({ path: 'test-results/echos-atlas.png' });
  expect(await page.evaluate(() => window.__game.hint('echo-atlas'))).not.toBeNull();
  await page.evaluate(() => window.__game.solve('echo-atlas'));
  await page.evaluate(() => window.__game.advance(0.5));
  expect((await page.evaluate(() => window.__game.echo())).modules.find((m) => m.kind === 'atlas')).toMatchObject({ solved: true, count: 1 });
  await page.evaluate(() => window.__game.advance(3));
  await page.waitForFunction(() => {
    const m = window.__game.echo().modules.find((x) => x.kind === 'atlas')!;
    return m.id !== null && !m.solved;
  }, null, { timeout: 20_000 });
  expect(errors).toEqual([]);
});
