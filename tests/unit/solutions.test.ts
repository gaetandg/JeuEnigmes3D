import { describe, expect, it } from 'vitest';
import { allSolutions } from '../../src/game/solutions.ts';

describe('menu triche : les solutions de toutes les énigmes, en texte', () => {
  it('chaque énigme de l\'histoire a une solution écrite, sans « aucune solution »', () => {
    const t0 = performance.now();
    const groups = allSolutions();
    const ms = performance.now() - t0;
    const items = groups.flatMap((g) => g.items);
    expect(items.length).toBeGreaterThan(90);
    for (const it of items) {
      expect(it.steps.length, it.id).toBeGreaterThan(0);
      expect(it.steps.join(' '), it.id).not.toContain('aucune solution');
    }
    // calculé à la demande, dans le menu : quelques secondes au plus
    expect(ms).toBeLessThan(8000);
    console.log(`${items.length} énigmes en ${Math.round(ms)} ms`);
    for (const g of groups) console.log(`\n## ${g.group}\n${g.legend}\n` + g.items.map((i) => `${i.label} : ${i.steps.join(' ; ')}`).join('\n'));
  });
});
