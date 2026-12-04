import { test, expect } from '@playwright/test';

import './api.ts';

const solvedIds = async (page: import('@playwright/test').Page) =>
  (await page.evaluate(() => window.__game.panels())).filter((p) => p.solved).map((p) => p.id);

test('mode test : valider ce qui précède une énigme, puis jusqu\'à une autre', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });

  // le menu de triche est dans l'écran d'accueil / de pause
  await page.locator('details.cheat > summary').click();
  await page.locator('[data-cheat="target"]').selectOption('p6');
  await page.locator('[data-cheat="before"]').click();
  // tout ce qui précède p6 est résolu, p6 attend, allumée
  const s1 = await solvedIds(page);
  for (const id of ['a1', 'd6', 'tours', 'p1', 'p5']) expect(s1).toContain(id);
  expect(s1).not.toContain('p6');
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'p6')!.powered).toBe(true);
  expect(await page.evaluate(() => window.__game.gateOpen('porte-sortie'))).toBe(1);
  // le joueur est devant p6, et la progression est sauvegardée
  const pos = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(pos.x - -50, pos.z - -56)).toBeLessThan(25);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('lueur-sauvegarde-v2')!).solved.length)).toBe(s1.length);

  // retour au menu, puis « valider jusqu'ici » sur le Cadran
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.locator('.overlay')).toBeVisible();
  await page.locator('[data-cheat="target"]').selectOption('cadran');
  await page.locator('[data-cheat="upto"]').click();
  const s2 = await solvedIds(page);
  expect(s2).toContain('cadran');
  expect(s2).toContain('grand-pli');
  expect(s2).not.toContain('f1');
  expect((await page.evaluate(() => window.__game.panels())).find((p) => p.id === 'f1')!.powered).toBe(true);

  // un billet du gardien, lu d'un vrai clic : la carte s'affiche, le carnet le garde
  await page.evaluate(() => window.__game.teleport(9.4, -94, 3.14));
  // on revise à chaque vérification (un mouvement de souris résiduel peut tourner la caméra)
  const aimed = await page
    .waitForFunction(() => {
      window.__game.aimNote('mer');
      return window.__game.hoveredNote() === 'mer';
    }, null, { timeout: 15_000 })
    .then(() => true, () => false);
  expect(aimed, JSON.stringify(await page.evaluate(() => ({ p: window.__game.player(), note: window.__game.hoveredNote(), piece: window.__game.hovered(), cam: window.__game.cameraState() })))).toBe(true);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator('.note-card')).toBeVisible();
  await expect(page.locator('.note-card')).toContainText('regarde la mer');
  await page.screenshot({ path: 'test-results/billet-carte.png' });
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator('.note-card')).toBeHidden();
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.locator('.journal-count')).toHaveText('(1 / 12)');

  // la vraie fin : « valider ce qui précède » le Grand Plateau (l'île monte sans séquence),
  // puis on le résout : les lanternes montent aux étoiles
  await page.locator('[data-cheat="target"]').selectOption('grand-plateau');
  await page.locator('[data-cheat="before"]').click();
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(true);
  expect((await page.evaluate(() => window.__game.player())).y).toBeGreaterThan(100);
  await page.evaluate(() => window.__game.solve('grand-plateau'));
  expect(await page.evaluate(() => window.__game.sequences().finale)).toBe(true);
  await expect(page.locator('.journal-list')).toContainText('regarde la mer');
  expect(errors).toEqual([]);
});

test("mode test : revenir en arrière remet la progression exactement à ce point", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => sessionStorage.setItem('keep', '1'));
  // on avance jusqu'au ciel…
  await page.locator('details.cheat > summary').click();
  await page.locator('[data-cheat="target"]').selectOption('t3');
  await page.locator('[data-cheat="before"]').click();
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(true);
  // … puis on revient avant p6 : la page se recharge à ce point exact
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.locator('.overlay')).toBeVisible();
  await page.locator('details.cheat').evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await page.locator('[data-cheat="target"]').selectOption('p6');
  await Promise.all([page.waitForEvent('load'), page.locator('[data-cheat="before"]').click()]);
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  const panels = await page.evaluate(() => window.__game.panels());
  const st = (id: string) => panels.find((p) => p.id === id)!;
  expect(st('p5').solved).toBe(true);
  expect(st('p6').solved).toBe(false);
  expect(st('p6').powered).toBe(true);
  expect(st('cadran').solved).toBe(false);
  expect(st('t1').solved).toBe(false);
  expect(await page.evaluate(() => window.__game.ended())).toBe(false);
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(false);
  // devant p6 (atelier)
  const pos = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(pos.x - -50, pos.z - -56)).toBeLessThan(25);
  expect(errors).toEqual([]);
});

test('mode test : voir une cinématique sans toucher à la progression', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  const before = await page.evaluate(() => window.__game.player());
  await page.locator('details.cheat > summary').click();
  await page.locator('[data-cheat="cinematic"]').selectOption('ile');
  await page.locator('[data-cheat="watch"]').click();
  expect(await page.evaluate(() => window.__game.sequences().rise)).toBe(true);
  await page.evaluate(() => window.__game.advance(16));
  // la séquence est finie : rien n'a changé
  expect(await page.evaluate(() => window.__game.sequences().rise)).toBe(false);
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(false);
  expect((await page.evaluate(() => window.__game.panels())).filter((p) => p.solved)).toHaveLength(0);
  const after = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(0.5);

  // la vraie fin : l'île monte le temps de la séquence, la lettre s'affiche, puis tout redevient comme avant
  await page.evaluate(() => document.exitPointerLock());
  await expect(page.locator('.overlay').first()).toBeVisible();
  await page.locator('details.cheat').evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await page.locator('[data-cheat="cinematic"]').selectOption('vraie');
  await page.locator('[data-cheat="watch"]').click();
  expect(await page.evaluate(() => window.__game.sequences().finale)).toBe(true);
  // plus de message à valider : la séquence s'achève d'elle-même
  await page.evaluate(() => window.__game.advance(20));
  await expect(page.locator('.finale')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game.sequences().finale)).toBe(false);
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(false);
  expect(await page.evaluate(() => window.__game.ended())).toBe(false);

  // la bascule : l'île penche, on tombe, réveil dans la grotte… puis retour, sans rien changer
  await page.evaluate(() => document.exitPointerLock());
  await page.locator('details.cheat').evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await page.locator('[data-cheat="cinematic"]').selectOption('bascule');
  await page.locator('[data-cheat="watch"]').click();
  expect(await page.evaluate(() => window.__game.sequences().bascule)).toBe(true);
  await page.evaluate(() => window.__game.advance(19));
  expect(await page.evaluate(() => window.__game.sequences().bascule)).toBe(false);
  expect(await page.evaluate(() => window.__game.deep())).toBe(false);
  expect(await page.evaluate(() => window.__game.skyRisen())).toBe(false);
  const back = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(back.x - before.x, back.z - before.z)).toBeLessThan(0.5);
  expect(errors).toEqual([]);
});

test('mode test : se téléporter sans rien changer à la progression, et ressortir de la grotte', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('details.cheat > summary').click();
  // l'atelier
  await page.locator('[data-cheat="place"]').selectOption('atelier');
  await page.locator('[data-cheat="tp"]').click();
  const p = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(p.x - -50, p.z - -45.5)).toBeLessThan(1);
  expect((await page.evaluate(() => window.__game.panels())).filter((q) => q.solved)).toHaveLength(0);
  // l'Île du Ciel n'est pas montée : on ne bouge pas
  await page.evaluate(() => document.exitPointerLock());
  await page.locator('details.cheat').evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await page.locator('[data-cheat="place"]').selectOption('ciel');
  await page.locator('[data-cheat="tp"]').click();
  expect(Math.hypot((await page.evaluate(() => window.__game.player())).x - p.x, 0)).toBeLessThan(1);
  // la grotte : on y va, et sa pierre de passage ramène au pied du phare
  await page.evaluate(() => document.exitPointerLock());
  await page.locator('details.cheat').evaluate((d) => ((d as HTMLDetailsElement).open = true));
  await page.locator('[data-cheat="place"]').selectOption('grotte');
  await page.locator('[data-cheat="tp"]').click();
  expect((await page.evaluate(() => window.__game.player())).y).toBeLessThan(-50);
  expect(await page.evaluate(() => window.__game.deep())).toBe(false);
  await page.evaluate(() => {
    window.__game.teleport(-308, -24, 0);
    window.__game.advance(0.1);
    window.__game.advance(2);
  });
  expect((await page.evaluate(() => window.__game.player())).y).toBeGreaterThan(5);
  expect((await page.evaluate(() => window.__game.panels())).filter((q) => q.solved)).toHaveLength(0);
  expect(errors).toEqual([]);
});

test("la carte du gardien : une table qui sort du sol à la fin du jardin, des lanternes sans texte", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?test');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  // au départ, la table est enfouie
  expect(await page.evaluate(() => window.__game.mapTable())).toBe(0);
  // on avance jusqu'à p5, puis on laisse p5 de côté : p6 et p7 s'allument quand même
  await page.evaluate(() => {
    window.__game.cheat('before', 'p5');
    window.__game.solve('p6');
  });
  expect(await page.evaluate(() => window.__game.mapTable())).toBe(1);
  const marks = await page.evaluate(() => window.__game.map().marks);
  const st = (id: string) => marks.find((m) => m.id === id)!.state;
  expect(st('a1')).toBe('solved');
  expect(st('p5')).toBe('open');
  expect(st('p6')).toBe('solved');
  expect(st('p7')).toBe('open');
  expect(st('p8')).toBe('open');
  expect(st('p9')).toBe('locked');
  expect(marks.filter((m) => m.zone === 'ciel')).toHaveLength(9);
  // devant la table, sur la place
  await page.evaluate(() => {
    window.__game.teleport(-3.7 + 1.1, 38 - 3.7 + 1.1, Math.PI / 4, -0.55);
    window.__game.advance(0.5);
  });
  const f0 = await page.evaluate(() => window.__game.frames());
  await page.waitForFunction((f) => window.__game.frames() > f + 3, f0);
  await page.screenshot({ path: 'test-results/carte-table.png' });
  // plus de carte dans le menu
  expect(await page.locator('details.carte').count()).toBe(0);
  expect(errors).toEqual([]);
});

test("le 100 % : une barque de papier attend sur la plage, on la pousse au large, une lumière répond", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  // avant le 100 %, pas de barque
  expect((await page.evaluate(() => window.__game.boat())).waiting).toBe(false);
  await page.locator('details.cheat > summary').click();
  await page.locator('[data-cheat="every"]').click();
  // tout est résolu, éclats compris : la barque attend au bord de l'eau, et l'on est devant
  const b = await page.evaluate(() => window.__game.boat());
  expect(b.everything).toBe(true);
  expect(b.waiting).toBe(true);
  expect(await page.evaluate(() => window.__game.shards())).toBe(9);
  // la carte du gardien la montre aussi
  expect((await page.evaluate(() => window.__game.map())).boat).toBe(true);
  // on la vise, on clique : elle part
  const aimed = await page
    .waitForFunction(() => {
      window.__game.aimBoat();
      return window.__game.boat().hovered;
    }, null, { timeout: 15_000 })
    .then(() => true, () => false);
  expect(aimed).toBe(true);
  await page.screenshot({ path: 'test-results/barque-visee.png' });
  await page.evaluate(() => window.__game.press());
  expect((await page.evaluate(() => window.__game.boat())).depart).toBe(true);
  await page.evaluate(() => window.__game.advance(12));
  await page.screenshot({ path: 'test-results/barque-au-large.png' });
  // plus de message à valider : la séquence s'achève d'elle-même, ses mots vont au carnet
  await page.evaluate(() => window.__game.advance(5));
  await expect(page.locator('.finale')).toHaveCount(0);
  await expect(page.locator('.journal-list')).toContainText('bateau de papier');
  const after = await page.evaluate(() => window.__game.boat());
  expect(after.depart).toBe(false);
  expect(after.departed).toBe(true);
  expect(after.waiting).toBe(false);
  expect((await page.evaluate(() => window.__game.map())).boat).toBe(false);
  // c'est gardé : après rechargement, la barque est partie (la lumière lointaine reste)
  await page.evaluate(() => sessionStorage.setItem('keep', '1'));
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  const kept = await page.evaluate(() => window.__game.boat());
  expect(kept.departed).toBe(true);
  expect(kept.waiting).toBe(false);
  // revenir en arrière (avant r3, dans la grotte) : la barque n'est plus partie, la Bulle plus visitée
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => window.__game.cheat('before', 'r3'))]);
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  const back = await page.evaluate(() => window.__game.boat());
  expect(back.departed).toBe(false);
  expect(back.everything).toBe(false);
  expect((await page.evaluate(() => window.__game.bubble())).visited).toBe(false);
  expect(await page.evaluate(() => window.__game.deep())).toBe(true);
  expect(errors).toEqual([]);
});

test('touche M : couper et remettre le son, sans passer par les réglages', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('[data-action="start"]').click();
  expect(await page.evaluate(() => window.__game.muted())).toBe(false);
  await expect(page.locator('.sound')).toBeHidden();
  // M : le son est coupé ; un haut-parleur barré passe au milieu, un petit reste dans un coin
  await page.keyboard.press('KeyM');
  expect(await page.evaluate(() => window.__game.muted())).toBe(true);
  await expect(page.locator('.sound')).toBeVisible();
  await expect(page.locator('.sound')).toHaveClass(/muted/);
  // (le haut-parleur du milieu ne passe qu'un instant : on vérifie qu'il montre bien « coupé »)
  await expect(page.locator('.sound-flash')).toHaveClass(/muted/);
  await page.screenshot({ path: 'test-results/son-coupe.png' });
  // gardé après rechargement
  await page.evaluate(() => sessionStorage.setItem('keep', '1'));
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__game.muted())).toBe(true);
  // M de nouveau : le son revient, le petit haut-parleur s'en va
  await page.locator('[data-action="start"]').click();
  await page.keyboard.press('KeyM');
  expect(await page.evaluate(() => window.__game.muted())).toBe(false);
  // sur un clavier AZERTY : la touche M (à la place du point-virgule QWERTY) coupe le son,
  // la virgule (à la place du M QWERTY) non
  const azerty = (key: string, code: string) =>
    page.evaluate(([key, code]) => window.dispatchEvent(new KeyboardEvent('keydown', { key, code })), [key, code] as const);
  await azerty(',', 'KeyM');
  expect(await page.evaluate(() => window.__game.muted())).toBe(false);
  await azerty('m', 'Semicolon');
  expect(await page.evaluate(() => window.__game.muted())).toBe(true);
  await azerty('m', 'Semicolon');
  expect(await page.evaluate(() => window.__game.muted())).toBe(false);
  await expect(page.locator('.sound')).toBeHidden();
  expect(errors).toEqual([]);
});

test("les deux gestes, discrets dans un coin : pliage à double sens, tuyaux à double et à sens unique", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('[data-action="start"]').click();
  const hint = page.locator('.gesture-hint');
  // viser une pièce, jusqu'à ce que le jeu la survole
  const aim = (id: string, k: number) =>
    page.waitForFunction(([id, k]) => {
      window.__game.aim(id as string, k as number);
      const h = window.__game.hovered();
      return h?.id === id && h.k === k;
    }, [id, k] as const, { timeout: 20_000 });
  // p6 : la ligne du milieu plie dans les deux sens ; rien sur la feuille, deux gestes dans le coin
  await page.evaluate(() => {
    sessionStorage.setItem('keep', '1');
    window.__game.cheat('before', 'p6');
  });
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  if (await page.locator('[data-action="start"]').isVisible()) await page.locator('[data-action="start"]').click();
  await page.evaluate(() => window.__game.view('p6'));
  await aim('p6', 2);
  await expect(hint).toBeVisible();
  await expect(hint.locator('.g-chip')).toHaveCount(2);
  await expect(hint.locator('.g-swatch')).toHaveCount(2);
  const box = (await hint.boundingBox())!;
  const vp = page.viewportSize()!;
  // petit, dans le coin en bas à droite
  expect(box.x).toBeGreaterThan(vp.width * 0.8);
  expect(box.y).toBeGreaterThan(vp.height * 0.8);
  expect(box.width * box.height).toBeLessThan(vp.width * vp.height * 0.01);
  // l'aide désigne le clic droit : son geste s'allume dans le coin
  await page.evaluate(() => window.__game.hint('p6'));
  await expect(hint.locator('.g-chip.on')).toHaveCount(1);
  await expect(hint.locator('.g-chip').nth(1)).toHaveClass(/on/);
  await page.screenshot({ path: 'test-results/geste-coin-pliage.png' });
  // en visant une ligne qui ne plie que d'un côté, plus rien
  await aim('p6', 1).catch(() => undefined);
  if ((await page.evaluate(() => window.__game.hovered()))?.k === 1) await expect(hint).toBeHidden();
  // la Bulle, v6 : le tuyau 0-1 à double sens (une flèche de chaque côté), 0>3 à sens unique (une seule souris)
  await page.evaluate(() => window.__game.cheat('before', 'v6'));
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  if (await page.locator('[data-action="start"]').isVisible()) await page.locator('[data-action="start"]').click();
  await page.evaluate(() => window.__game.view('v6'));
  await aim('v6', 0);
  await expect(hint.locator('.g-chip')).toHaveCount(2);
  await expect(hint).toHaveAttribute('aria-label', /gauche.*droite/);
  await page.screenshot({ path: 'test-results/geste-coin-tuyau.png' });
  await aim('v6', 3);
  await expect(hint.locator('.g-chip')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('tout à la souris : la molette enfoncée fait courir tout droit, relâchée on s’arrête', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('[data-action="start"]').click();
  // sur la plage du départ, face au chemin
  await page.evaluate(() => {
    window.__game.teleport(0, 89.5, 0);
    window.__game.pretendLocked();
  });
  const canvas = page.locator('canvas').first();
  const p0 = await page.evaluate(() => window.__game.player());
  await canvas.dispatchEvent('mousedown', { button: 1 });
  expect(await page.evaluate(() => window.__game.moveState())).toEqual({ forward: 1, right: 0, run: true });
  // droit devant (vers -z), en courant
  await page.waitForFunction((z0) => window.__game.player().z < z0 - 2, p0.z, { timeout: 20_000 });
  // relâchée : on s'arrête
  await page.evaluate(() => document.dispatchEvent(new MouseEvent('mouseup', { button: 1 })));
  expect(await page.evaluate(() => window.__game.moveState())).toEqual({ forward: 0, right: 0, run: false });
  expect(errors).toEqual([]);
});

test('menu triche : les solutions de toutes les énigmes, en texte, l’énigme choisie surlignée', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('details.cheat > summary').click();
  await page.locator('[data-cheat="target"]').selectOption('p6');
  await page.locator('details.solutions > summary').click();
  const list = page.locator('.sol-list');
  await expect(list.locator('.sol-item')).toHaveCount(113, { timeout: 15_000 });
  await expect(list.locator('h4')).toHaveCount(11);
  await expect(list.locator('.sol-item[data-id="p6"]')).toContainText('rabattre la droite sur la gauche (clic droit)');
  await expect(list.locator('.sol-item.current')).toHaveAttribute('data-id', 'p6');
  await page.locator('[data-cheat="target"]').selectOption('m1');
  await expect(list.locator('.sol-item.current')).toHaveAttribute('data-id', 'm1');
  await expect(list.locator('.sol-item.current')).toContainText('barre du haut : blanc | bleu / rien');
  await page.screenshot({ path: 'test-results/triche-solutions.png' });
  expect(errors).toEqual([]);
});

test('musique : un morceau par lieu, fondu, silence entre deux passages, repli sur la musique générée', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // des morceaux de test (une note de 2 s) ; « absent » n'existe pas
  await page.route('**/music/test.mp3', (r) => r.fulfill({ path: 'tests/fixtures/musique-test.mp3', contentType: 'audio/mpeg' }));
  await page.route('**/music/absent.mp3', (r) => r.fulfill({ status: 404, body: '' }));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.evaluate(() => window.__game.musicFiles({ titre: 'test.mp3', jardin: 'test.mp3', atelier: 'test.mp3', cloitre: 'absent.mp3' }));
  const music = () => page.evaluate(() => window.__game.music());
  // (en cas d'échec, l'état de la musique accompagne le message)
  const until = async (f: (m: Awaited<ReturnType<typeof music>>) => boolean, what: string) => {
    let last: Awaited<ReturnType<typeof music>> | null = null;
    try {
      await expect.poll(async () => f((last = await music())), { timeout: 30_000 }).toBe(true);
    } catch {
      throw new Error(`${what} : ${JSON.stringify(last)}`);
    }
  };
  // l'écran titre : son morceau, dès le premier geste
  await page.locator('details > summary').first().click();
  await until((m) => m.place === 'titre' && m.track === 'titre' && !m.generated, 'le morceau de l\'écran titre');
  // on joue, au départ (le jardin) : fondu vers son morceau
  await page.locator('[data-action="start"]').click();
  await until((m) => m.place === 'jardin' && m.track === 'jardin', 'le morceau du jardin');
  // à l'atelier : le sien
  await page.evaluate(() => window.__game.view('p1'));
  await until((m) => m.place === 'atelier' && m.track === 'atelier', 'le morceau de l\'atelier');
  // fini (2 s) : un silence, l'ambiance seule… puis il revient
  await until((m) => m.resting && m.track === null && !m.generated, 'un silence après le morceau');
  await page.evaluate(() => window.__game.musicSkipRest());
  await until((m) => m.track === 'atelier' && !m.resting, 'le morceau revient');
  // le cloître : fichier absent, la musique générée prend le relais
  await page.evaluate(() => window.__game.view('o1'));
  await until((m) => m.place === 'cloitre' && m.track === null && m.generated, 'repli sur la musique générée');
  // réglage « générée » : plus aucun morceau, même là où il y en a
  await page.evaluate(() => {
    window.__game.musicMode('generee');
    window.__game.view('p1');
  });
  await until((m) => m.place === 'atelier' && m.track === null && m.generated, 'musique générée seule');
  // « aucune » : ni l'une ni l'autre
  await page.evaluate(() => window.__game.musicMode('aucune'));
  await until((m) => m.track === null && !m.generated, 'pas de musique');
  expect(errors).toEqual([]);
});

test('les vrais morceaux : au départ, celui du jardin se joue (et se charge sans erreur)', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  await page.addInitScript(() => localStorage.clear());
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('[data-action="start"]').click();
  await expect.poll(async () => (await page.evaluate(() => window.__game.music())).track, { timeout: 30_000 }).toBe('jardin');
  expect((await page.evaluate(() => window.__game.music())).generated).toBe(false);
  expect(failed.filter((u) => u.includes('/music/'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('la fin du Grand Mobile : la montgolfière monte s’amarrer à la galerie, et l’on reprend à côté d’elle', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('[data-action="start"]').click();
  // tout jusqu'au Grand Mobile, puis on le résout : la fin de l'Observatoire se joue
  await page.evaluate(() => {
    window.__game.cheat('before', 'grand-mobile');
    window.__game.solve('grand-mobile');
  });
  await page.evaluate(() => window.__game.advance(13.6));
  const low = await page.evaluate(() => window.__game.balloon());
  expect(low.visible).toBe(true);
  await page.evaluate(() => window.__game.advance(3));
  await page.screenshot({ path: 'test-results/montgolfiere-arrive.png' });
  await page.evaluate(() => window.__game.advance(4));
  const moored = await page.evaluate(() => window.__game.balloon());
  expect(moored.y - low.y).toBeGreaterThan(15);
  expect(moored.at).toBe('phare');
  // plus de message : on enchaîne, sur la galerie, face à la nacelle ; « Tout tient » est au carnet
  await page.evaluate(() => window.__game.advance(2));
  await expect(page.locator('.finale')).toHaveCount(0);
  await expect(page.locator('.journal-list')).toContainText('Tout tient');
  const p = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(p.x, p.z + 112)).toBeLessThan(4.1);
  expect(p.y).toBeGreaterThan(50);
  expect(errors).toEqual([]);
});

test('la fin du Grand Lac : le lac chante, l’aurore s’allume, et l’on reprend au bord du lac', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('[data-action="start"]').click();
  await page.evaluate(() => {
    window.__game.cheat('before', 'grand-lac');
    window.__game.solve('grand-lac');
  });
  await page.evaluate(() => window.__game.advance(6));
  await page.screenshot({ path: 'test-results/grand-lac-fin.png' });
  await page.evaluate(() => window.__game.advance(8));
  await expect(page.locator('.finale')).toHaveCount(0);
  await expect(page.locator('.journal-list')).toContainText('le lac se met à chanter');
  const p = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(p.x - 40, p.z + 626)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('la fin de l’Atlas : le ciel se relie au-dessus de l’île, et l’on reprend au bord de la place', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('keep')) localStorage.clear();
  });
  await page.goto('./?debug');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await page.locator('[data-action="start"]').click();
  await page.evaluate(() => {
    window.__game.cheat('before', 'grand-atlas');
    window.__game.solve('grand-atlas');
  });
  expect((await page.evaluate(() => window.__game.atlas())).end).toBe(true);
  await page.evaluate(() => window.__game.advance(9));
  await page.screenshot({ path: 'test-results/atlas-fin.png' });
  await page.evaluate(() => window.__game.advance(6));
  expect((await page.evaluate(() => window.__game.atlas())).end).toBe(false);
  await expect(page.locator('.finale')).toHaveCount(0);
  await expect(page.locator('.journal-list')).toContainText('toutes les cartes');
  const p = await page.evaluate(() => window.__game.player());
  expect(Math.hypot(p.x + 260, p.z + 535)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test('au démarrage, un voile animé tout de suite, qui s’efface une fois le monde dessiné', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./?debug', { waitUntil: 'commit' });
  await expect(page.locator('#splash')).toHaveCount(1, { timeout: 10_000 });
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60_000 });
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator('[data-action="start"]')).toBeVisible();
});
