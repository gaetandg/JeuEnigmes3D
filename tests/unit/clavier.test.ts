import { describe, expect, it } from 'vitest';
import { isLetter } from '../../src/game/player.ts';

describe('touches-lettres (H, M) : la lettre imprimée, quel que soit le clavier', () => {
  it('QWERTY : M est à sa place', () => {
    expect(isLetter({ key: 'm', code: 'KeyM' }, 'm')).toBe(true);
    expect(isLetter({ key: 'M', code: 'KeyM' }, 'm')).toBe(true);
  });
  it('AZERTY : M est là où le QWERTY a le point-virgule ; la virgule (place du M QWERTY) ne coupe pas le son', () => {
    expect(isLetter({ key: 'm', code: 'Semicolon' }, 'm')).toBe(true);
    expect(isLetter({ key: ',', code: 'KeyM' }, 'm')).toBe(false);
  });
  it('H, sur les deux claviers', () => {
    expect(isLetter({ key: 'h', code: 'KeyH' }, 'h')).toBe(true);
    expect(isLetter({ key: 'm', code: 'KeyH' }, 'h')).toBe(false);
  });
  it('clavier sans lettres latines (cyrillique) : la place de la touche', () => {
    expect(isLetter({ key: 'ь', code: 'KeyM' }, 'm')).toBe(true);
    expect(isLetter({ key: 'р', code: 'KeyH' }, 'h')).toBe(true);
  });
});
