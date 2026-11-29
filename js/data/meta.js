// Packs, solo paths, ranks and missions.
import { CARDS } from '../engine/core.js';
import { COLLECTIBLE } from './cards.js';

export const PACK_COST = 100;

export const PACKS = [
  { id: 'core', name: 'Origin Cube', blurb: 'Every card in Blockbound. 8 cards, the last one Rare or better.', arches: null, cover: 'n_titan', color: ['#4b5470', '#1c2030'] },
  { id: 'forge', name: 'Forge & Flame', blurb: 'Mostly Cinder dragons and Brick golems.', arches: ['cinder', 'brick'], cover: 'e_magma', color: ['#c8553d', '#3a201c'] },
  { id: 'tide', name: 'Tide & Halo', blurb: 'Mostly Reef sea creatures and Halo knights.', arches: ['reef', 'halo'], cover: 'l_seraph', color: ['#2f7fd8', '#1a1f38'] },
  { id: 'root', name: 'Root & Ruin', blurb: 'Mostly Moss beasts and Hex fiends.', arches: ['moss', 'hex'], cover: 'u_lich', color: ['#4f9a3e', '#2e1f4a'] },
];

const SLOT_ODDS = {
  base: [['common', 72], ['rare', 22], ['epic', 5], ['legendary', 1]],
  rare: [['rare', 75], ['epic', 20], ['legendary', 5]],
  top: [['rare', 55], ['epic', 35], ['legendary', 10]],
};

function roll(odds, r) {
  let x = r() * 100;
  for (const [k, w] of odds) { if ((x -= w) < 0) return k; }
  return odds[0][0];
}

// rand: () => [0,1). Returns 8 card ids.
export function openPack(packId, rand = Math.random) {
  const pack = PACKS.find((p) => p.id === packId) || PACKS[0];
  const slots = ['base', 'base', 'base', 'base', 'base', 'base', 'rare', 'top'];
  const out = [];
  for (const slot of slots) {
    const rar = roll(SLOT_ODDS[slot], rand);
    let pool = COLLECTIBLE.filter((id) => CARDS[id].rarity === rar);
    if (pack.arches && rand() < 0.7) {
      const focus = pool.filter((id) => pack.arches.includes(CARDS[id].arch));
      if (focus.length) pool = focus;
    }
    out.push(pool[Math.floor(rand() * pool.length)]);
  }
  return out;
}

// ------------------------------------------------------------------ solo
const L = (arch, name, title, deck, level, crystals, cards, blurb) => ({ arch, name, title, deck, level, crystals, cards, blurb });
export const SOLO = {
  cinder: {
    name: 'The Cinder Steppe', mascot: 'e_sovereign',
    stages: [
      L('cinder', 'Pell', 'Ember Scout', 'starter', 'easy', 120, ['e_whelp'], 'A young scout who thinks every problem is solved with fire.'),
      L('cinder', 'Varra', 'Kilnkeeper', 'starter', 'normal', 160, ['e_lancer'], 'She keeps the dragon kilns hot and her patience short.'),
      L('cinder', 'Osk', 'Drakewarden', 'master', 'normal', 220, ['e_magma'], 'Osk raised half the drakes on the steppe by hand.'),
      L('cinder', 'Ashka', 'Cinder Queen', 'master', 'hard', 400, ['e_sovereign'], 'The queen of the steppe. Her crown is still warm.'),
    ],
  },
  reef: {
    name: 'The Shimmering Shoals', mascot: 't_leviathan',
    stages: [
      L('reef', 'Tam', 'Tidepool Kid', 'starter', 'easy', 120, ['t_scout'], 'Tam collects shells and loses them to the tide.'),
      L('reef', 'Corla', 'Pearl Diver', 'starter', 'normal', 160, ['t_mira'], 'She can hold her breath longer than you can hold a grudge.'),
      L('reef', 'Brine', 'Captain', 'master', 'normal', 220, ['t_kraken'], 'The captain never lost a ship. He lost several crews.'),
      L('reef', 'The Choir', 'Drowned Singers', 'master', 'hard', 400, ['t_leviathan'], 'Three voices under the water, singing the grid to sleep.'),
    ],
  },
  moss: {
    name: 'The Overgrown Ruins', mascot: 'g_titan',
    stages: [
      L('moss', 'Wren', 'Seedkeeper', 'starter', 'easy', 120, ['g_fox'], 'Wren plants a seed for every duel she wins.'),
      L('moss', 'Bo', 'Thicket Ranger', 'starter', 'normal', 160, ['g_elm'], 'Bo talks to bears. The bears talk back.'),
      L('moss', 'Elder Moss', 'Grove Sage', 'master', 'normal', 220, ['g_treant'], 'Older than the ruins it grows on.'),
      L('moss', 'Ilvane', 'Head Gardener', 'master', 'hard', 400, ['g_titan'], 'The gardener prunes the world back into shape.'),
    ],
  },
  brick: {
    name: 'The Quarry Works', mascot: 's_first',
    stages: [
      L('brick', 'Dot', 'Apprentice Mason', 'starter', 'easy', 120, ['s_mason'], 'Dot has laid exactly one wall. It is a very good wall.'),
      L('brick', 'Grist', 'Foreman', 'starter', 'normal', 160, ['s_hauler'], 'Grist measures twice and stacks once.'),
      L('brick', 'Quarra', 'Architect', 'master', 'normal', 220, ['s_juggernaut'], 'She draws plans for towers that do not fall down.'),
      L('brick', 'The Builder', 'Keeper of the First Block', 'master', 'hard', 400, ['s_first'], 'Nobody remembers who placed the first block. The Builder does.'),
    ],
  },
  halo: {
    name: 'The Prism Citadel', mascot: 'l_solaris',
    stages: [
      L('halo', 'Lenn', 'Squire', 'starter', 'easy', 120, ['l_squire'], 'Lenn polishes armour he has not earned yet.'),
      L('halo', 'Aurel', 'Lantern Sister', 'starter', 'normal', 160, ['l_aegis'], 'Her lantern has never gone out. Not once.'),
      L('halo', 'Solenne', 'Knight-Captain', 'master', 'normal', 220, ['l_seraph'], 'Leads the citadel guard from the front, always.'),
      L('halo', 'Corvane', 'High Paladin', 'master', 'hard', 400, ['l_solaris'], 'The brightest blade in the citadel, and he knows it.'),
    ],
  },
  hex: {
    name: 'The Hollow Marsh', mascot: 'u_nocthex',
    stages: [
      L('hex', 'Mott', 'Grave-tender', 'starter', 'easy', 120, ['u_wisp'], 'Mott sweeps the graves. Some of them sweep back.'),
      L('hex', 'Esk', 'Marsh Witch', 'starter', 'normal', 160, ['u_nyx'], 'Esk trades in favours, and always collects.'),
      L('hex', 'Vey', 'Wraith-lord', 'master', 'normal', 220, ['u_lich'], 'Vey stopped counting how many times he has come back.'),
      L('hex', 'Nyxara', 'Eclipse Witch', 'master', 'hard', 400, ['u_nocthex'], 'When the sun goes out over the marsh, Nyxara is awake.'),
    ],
  },
};

// ------------------------------------------------------------------ ranked
export const RANKS = [
  { name: 'Pebble', color: '#b9b4a6', level: 'easy', pool: 'starter', reward: 150 },
  { name: 'Cobble', color: '#8f958c', level: 'normal', pool: 'starter', reward: 200 },
  { name: 'Iron', color: '#9aa3b5', level: 'normal', pool: 'mix', reward: 250 },
  { name: 'Gold', color: '#ffd24a', level: 'normal', pool: 'master', reward: 300 },
  { name: 'Diamond', color: '#7cf0ff', level: 'hard', pool: 'master', reward: 400 },
  { name: 'Obsidian', color: '#9b4dff', level: 'hard', pool: 'master', reward: 0 },
];
export const STARS_PER_RANK = 5;
export const RIVAL_NAMES = [
  'Kestrel', 'Mabry', 'Quill', 'Tansy', 'Orrin', 'Juno', 'Pike', 'Sable', 'Wick', 'Indra', 'Bramble', 'Cass', 'Dov', 'Fenna',
  'Grell', 'Hollis', 'Iver', 'Jessa', 'Korr', 'Lumi', 'Merrow', 'Nell', 'Osric', 'Perrin', 'Rook', 'Sorrel', 'Tamsin', 'Ulla', 'Vash', 'Yara',
];

// ------------------------------------------------------------------ missions
export const MISSIONS = [
  { id: 'win2', text: 'Win 2 duels', stat: 'wins', goal: 2, reward: 120 },
  { id: 'play3', text: 'Play 3 duels', stat: 'duels', goal: 3, reward: 80 },
  { id: 'summon10', text: 'Summon 10 units', stat: 'summons', goal: 10, reward: 60 },
  { id: 'destroy8', text: 'Destroy 8 of your opponents\' units', stat: 'destroyed', goal: 8, reward: 70 },
  { id: 'traps4', text: 'Activate 4 Traps', stat: 'traps', goal: 4, reward: 60 },
  { id: 'spells8', text: 'Activate 8 Spells', stat: 'spells', goal: 8, reward: 60 },
  { id: 'stack2', text: 'Stack Summon 2 Monoliths', stat: 'stacks', goal: 2, reward: 90 },
  { id: 'damage8k', text: 'Deal 8000 damage', stat: 'damage', goal: 8000, reward: 80 },
  { id: 'offer4', text: 'Offer 4 units to summon bigger ones', stat: 'offerings', goal: 4, reward: 60 },
];
