// The archetypes inspired by the strongest decks of the card-game world, gathered from their set
// files: the cards, the archetype list, the starter and champion decks, and the Solo paths.
import { MD_A_SET, ARCHES_A, DECKS_A, SOLO_A } from './set-md-a.js';
import { MD_B_SET, ARCHES_B, DECKS_B, SOLO_B } from './set-md-b.js';
import { MD_C_SET, ARCHES_C, DECKS_C, SOLO_C } from './set-md-c.js';
import { MD_D_SET, ARCHES_D, DECKS_D, SOLO_D } from './set-md-d.js';
import { MD_E_SET, ARCHES_E, DECKS_E, SOLO_E } from './set-md-e.js';

const PARTS = [
  { set: MD_A_SET, arches: ARCHES_A, decks: DECKS_A, solo: SOLO_A },
  { set: MD_B_SET, arches: ARCHES_B, decks: DECKS_B, solo: SOLO_B },
  { set: MD_C_SET, arches: ARCHES_C, decks: DECKS_C, solo: SOLO_C },
  { set: MD_D_SET, arches: ARCHES_D, decks: DECKS_D, solo: SOLO_D },
  { set: MD_E_SET, arches: ARCHES_E, decks: DECKS_E, solo: SOLO_E },
];

export const MD_SET = PARTS.flatMap((p) => p.set);
export const MD_ARCHES = Object.assign({}, ...PARTS.map((p) => p.arches));
// { arch: { name, mascot, blurb, main: [[id, n]], forge: [[id, n]], master: { name, extra: [[id, n]] } } }
export const MD_DECKS = Object.assign({}, ...PARTS.map((p) => p.decks));
// { arch: { name, mascot, stages: [{ name, title, deck, level, crystals, cards, blurb }] } }
export const MD_SOLO = Object.assign({}, ...PARTS.map((p) => p.solo));
