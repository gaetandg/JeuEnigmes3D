import type * as THREE from 'three';

export type InteractResult = 'ok' | 'denied' | 'locked';

/**
 * Ce que font les deux boutons sur la pièce visée, montré discrètement dans un coin de l'écran :
 * - colors : chaque bouton plie une moitié, éclairée de sa couleur (pliage à double sens) ;
 * - sides  : clic gauche vers la gauche, clic droit vers la droite (tuyau à double sens) ;
 * - any    : les deux boutons font la même chose (tuyau à sens unique).
 */
export type GestureHint = { kind: 'colors'; main: string; alt: string } | { kind: 'sides' } | { kind: 'any' };

/** Ce que le jeu attend d'une énigme affichée (panneau ou énigme d'environnement). */
export interface PuzzleView {
  readonly id: string;
  readonly group: THREE.Group;
  readonly pickables: THREE.Mesh[];
  /** distance maximale d'interaction */
  readonly reach: number;
  /** état sérialisable (sauvegarde) */
  state: number[];
  solved: boolean;
  powered: boolean;
  onSolved: (() => void) | null;
  setPowered(on: boolean): void;
  setHover(k: number | null): void;
  interact(k: number, reverse?: boolean): InteractResult;
  applyState(s: number[], instant?: boolean): void;
  /** une solution (état) trouvée par le solveur — pour les tests */
  solution(): number[] | null;
  /**
   * Aide discrète : fait luire une pièce à changer (ou la pierre de remise à zéro).
   * Renvoie l'indice de la pièce désignée, ou null s'il n'y a rien à montrer.
   */
  hint(): number | null;
  /**
   * L'aide affichée en ce moment (pièce désignée et sens du geste : clic droit si `reverse`),
   * ou null. Le HUD montre alors la souris avec le bon bouton quand on vise cette pièce.
   */
  activeHint(): { k: number; reverse: boolean } | null;
  /**
   * Aide, premier palier : où regarder (ce qui n'est pas encore comme il faut : cristaux non
   * éclairés, creux sans leur bille, fuites…). Positions dans le monde et rayon des anneaux.
   * Sans cette méthode, l'aide montre l'énigme entière.
   */
  goalPoints?(): { pos: THREE.Vector3; r: number }[];
  /** Les deux gestes possibles sur la pièce k (null : un seul geste, rien à montrer). */
  gestureHint?(k: number): GestureHint | null;
  markSolved(): void;
  setDetail(visible: boolean): void;
  update(dt: number, time: number): void;
}
