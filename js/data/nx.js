// The newest archetypes (set 'nx'), gathered from their set files by Element: the cards, the
// archetype list, the starter and champion decks, and the Solo paths.
import { NX_EMBER_SET, ARCHES_EMBER, DECKS_EMBER, SOLO_EMBER } from './set-nx-ember.js';
import { NX_TIDE_SET, ARCHES_TIDE, DECKS_TIDE, SOLO_TIDE, EXACT_TIDE } from './set-nx-tide.js';
import { NX_GROVE_SET, ARCHES_GROVE, DECKS_GROVE, SOLO_GROVE } from './set-nx-grove.js';
import { NX_STONE_SET, ARCHES_STONE, DECKS_STONE, SOLO_STONE } from './set-nx-stone.js';
import { NX_LUMEN_SET, ARCHES_LUMEN, DECKS_LUMEN, SOLO_LUMEN } from './set-nx-lumen.js';
import { NX_UMBRA_SET, ARCHES_UMBRA, DECKS_UMBRA, SOLO_UMBRA } from './set-nx-umbra.js';
import { NX_FROST_SET, ARCHES_FROST, DECKS_FROST, SOLO_FROST } from './set-nx-frost.js';
import { NX_VOLT_SET, ARCHES_VOLT, DECKS_VOLT, SOLO_VOLT } from './set-nx-volt.js';
import { NX_AETHER_SET, ARCHES_AETHER, DECKS_AETHER, SOLO_AETHER } from './set-nx-aether.js';
import { EX_A_SET, ARCHES_EX_A, DECKS_EX_A, SOLO_EX_A } from './set-ex-a.js';
import { EX_B_SET, ARCHES_EX_B, DECKS_EX_B, SOLO_EX_B } from './set-ex-b.js';
import { EX_C_SET, ARCHES_EX_C, DECKS_EX_C, SOLO_EX_C } from './set-ex-c.js';
import { EX_D_SET, ARCHES_EX_D, DECKS_EX_D, SOLO_EX_D } from './set-ex-d.js';
import { EX_E_SET, ARCHES_EX_E, DECKS_EX_E, SOLO_EX_E } from './set-ex-e.js';
import { EX_F_SET } from './set-ex-f.js';
import { BB_SET, ARCHES_BB, DECKS_BB, SOLO_BB } from './set-bb.js';
import { CX_A_SET, ARCHES_CX_A, DECKS_CX_A, SOLO_CX_A, EXACT_CX_A } from './set-cx-a.js';
import { CX_B_SET, SOLO_CX_B, EXACT_CX_B } from './set-cx-b.js';
import { CX_C_SET, ARCHES_CX_C, DECKS_CX_C, SOLO_CX_C, EXACT_CX_C } from './set-cx-c.js';
import { CX_D_SET, ARCHES_CX_D, DECKS_CX_D, SOLO_CX_D, EXACT_CX_D } from './set-cx-d.js';
import { CX_E_SET, SOLO_CX_E, EXACT_CX_E } from './set-cx-e.js';
import { CX_F_SET, SOLO_CX_F, EXACT_CX_F } from './set-cx-f.js';
import { CX_G_SET, SOLO_CX_G, EXACT_CX_G } from './set-cx-g.js';

const PARTS = [
  // Blockbound Originals (set 'bb'): the five decks a new player chooses from.
  { set: BB_SET, arches: ARCHES_BB, decks: DECKS_BB, solo: SOLO_BB },
  { set: NX_EMBER_SET, arches: ARCHES_EMBER, decks: DECKS_EMBER, solo: SOLO_EMBER },
  { set: NX_TIDE_SET, arches: ARCHES_TIDE, decks: DECKS_TIDE, solo: SOLO_TIDE, exact: EXACT_TIDE },
  { set: NX_GROVE_SET, arches: ARCHES_GROVE, decks: DECKS_GROVE, solo: SOLO_GROVE },
  { set: NX_STONE_SET, arches: ARCHES_STONE, decks: DECKS_STONE, solo: SOLO_STONE },
  { set: NX_LUMEN_SET, arches: ARCHES_LUMEN, decks: DECKS_LUMEN, solo: SOLO_LUMEN },
  { set: NX_UMBRA_SET, arches: ARCHES_UMBRA, decks: DECKS_UMBRA, solo: SOLO_UMBRA },
  { set: NX_FROST_SET, arches: ARCHES_FROST, decks: DECKS_FROST, solo: SOLO_FROST },
  { set: NX_VOLT_SET, arches: ARCHES_VOLT, decks: DECKS_VOLT, solo: SOLO_VOLT },
  { set: NX_AETHER_SET, arches: ARCHES_AETHER, decks: DECKS_AETHER, solo: SOLO_AETHER },
  // Expansions (set 'ex'): new archetypes, and new cards for older ones.
  { set: EX_A_SET, arches: ARCHES_EX_A, decks: DECKS_EX_A, solo: SOLO_EX_A },
  { set: EX_B_SET, arches: ARCHES_EX_B, decks: DECKS_EX_B, solo: SOLO_EX_B },
  { set: EX_C_SET, arches: ARCHES_EX_C, decks: DECKS_EX_C, solo: SOLO_EX_C },
  { set: EX_D_SET, arches: ARCHES_EX_D, decks: DECKS_EX_D, solo: SOLO_EX_D },
  { set: EX_E_SET, arches: ARCHES_EX_E, decks: DECKS_EX_E, solo: SOLO_EX_E },
  { set: EX_F_SET, arches: {}, decks: {}, solo: {} },
  // Combo expansion (set 'cx'): new archetypes, and new support for older ones, with exact lists.
  { set: CX_A_SET, arches: ARCHES_CX_A, decks: DECKS_CX_A, solo: SOLO_CX_A, exact: EXACT_CX_A },
  { set: CX_B_SET, arches: {}, decks: {}, solo: SOLO_CX_B, exact: EXACT_CX_B },
  { set: CX_C_SET, arches: ARCHES_CX_C, decks: DECKS_CX_C, solo: SOLO_CX_C, exact: EXACT_CX_C },
  { set: CX_D_SET, arches: ARCHES_CX_D, decks: DECKS_CX_D, solo: SOLO_CX_D, exact: EXACT_CX_D },
  { set: CX_E_SET, arches: {}, decks: {}, solo: SOLO_CX_E, exact: EXACT_CX_E },
  { set: CX_F_SET, arches: {}, decks: {}, solo: SOLO_CX_F, exact: EXACT_CX_F },
  { set: CX_G_SET, arches: {}, decks: {}, solo: SOLO_CX_G, exact: EXACT_CX_G },
];

export const NX_SET = PARTS.flatMap((p) => p.set);
export const NX_ARCHES = Object.assign({}, ...PARTS.map((p) => p.arches));
export const NX_DECKS = Object.assign({}, ...PARTS.map((p) => p.decks));
export const NX_SOLO = Object.assign({}, ...PARTS.map((p) => p.solo));
// Exact Starter and Champion lists for combo decks: { arch: { starter: { main, forge }, champion: { name, main, forge } } }.
export const NX_EXACT = Object.assign({}, ...PARTS.map((p) => p.exact || {}));
