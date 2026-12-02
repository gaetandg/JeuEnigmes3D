/** Avec quoi joue-t-on ? (la dernière commande utilisée) */
export type InputMode = 'mouse' | 'touch' | 'pad';

let mode: InputMode = 'mouse';

/** La commande utilisée a changé (clic, toucher, manette) : l'aide gestuelle suit. */
export function setInputMode(m: InputMode): void {
  mode = m;
}

export function inputMode(): InputMode {
  return mode;
}
