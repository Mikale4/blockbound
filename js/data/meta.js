// Packs, solo paths, ranks and missions.
import { CARDS } from '../engine/core.js';
import { COLLECTIBLE, ARCHES, ELEMENTS } from './cards.js';
import { MD_SOLO } from './md.js';
import { NX_SOLO } from './nx.js';
import { EX_A_SET } from './set-ex-a.js';
import { ARCHES_EX_B } from './set-ex-b.js';
import { EX_C_SET } from './set-ex-c.js';
import { EX_D_SET } from './set-ex-d.js';
import { EX_E_SET } from './set-ex-e.js';
import { EX_F_SET } from './set-ex-f.js';

const EX_A_IDS = new Set(EX_A_SET.map((c) => c.id));
const EX_C_IDS = new Set(EX_C_SET.map((c) => c.id));
const EX_D_IDS = new Set(EX_D_SET.map((c) => c.id));
const EX_E_IDS = new Set(EX_E_SET.map((c) => c.id));
const EX_F_IDS = new Set(EX_F_SET.map((c) => c.id));

export const PACK_COST = 100;
export const KIT_COST = 600;

export const PACKS = [
  { id: 'originals', name: 'Blockbound Originals', blurb: 'Lanternkeep, Rustbloom, Goldseam, Ravenpost and Steepwood: the five decks built on rules found only in Blockbound.', pick: (d) => d.set === 'bb', focus: 0.85, cover: 'lk_solenne', color: ['#d9a03c', '#1c2030'] },
  { id: 'core', name: 'Origin Cube', blurb: 'Every card in Blockbound. 8 cards, the last one Rare or better.', arches: null, cover: 'n_titan', color: ['#4b5470', '#1c2030'] },
  { id: 'forge', name: 'Forge & Flame', blurb: 'Mostly Cinder dragons and Brick golems.', arches: ['cinder', 'brick'], cover: 'e_magma', color: ['#c8553d', '#3a201c'] },
  { id: 'tide', name: 'Tide & Halo', blurb: 'Mostly Reef sea creatures and Halo knights.', arches: ['reef', 'halo'], cover: 'l_seraph', color: ['#2f7fd8', '#1a1f38'] },
  { id: 'root', name: 'Root & Ruin', blurb: 'Mostly Moss beasts and Hex fiends.', arches: ['moss', 'hex'], cover: 'u_lich', color: ['#4f9a3e', '#2e1f4a'] },
  { id: 'frost', name: 'Frostfall', blurb: 'Mostly Rime snow beasts and Shard crystal guardians.', arches: ['rime', 'shard'], cover: 'r_wyrm', color: ['#5fa8cf', '#1a2f48'] },
  { id: 'storm', name: 'Stormfront', blurb: 'Mostly Dynamo machines and Tempest birds.', arches: ['dynamo', 'tempest'], cover: 'tp_thunderbird', color: ['#9fb82a', '#1a1f30'] },
  { id: 'aether', name: 'Starlit Illusions', blurb: 'Mostly Nebula star creatures and Mirage tricksters.', arches: ['nebula', 'mirage'], cover: 'nb_wyrm', color: ['#b05be6', '#1a0f2f'] },
  { id: 'wilds', name: 'Silk, Steam & Night', blurb: 'Mostly Mothkin insects, Gearwright machines and Vesper night creatures.', arches: ['mothkin', 'gear', 'vesper'], cover: 'mk_atlas', color: ['#d9a03c', '#2e1f1f'] },
  { id: 'raiders', name: 'Raiders & Recruits', blurb: 'Mostly Warband goblins, who summon from the deck, and Corsair pirates, who summon from the hand.', arches: ['warband', 'corsair'], cover: 'wb_warchief', color: ['#d8432f', '#13305a'] },
  { id: 'relics', name: 'Relics & Rifts', blurb: 'Mostly Reliquary saints, who rise from the grave, and Blink machines, who come back from banishment.', arches: ['relic', 'blink'], cover: 'rl_seraphel', color: ['#d9a03c', '#20232b'] },
  { id: 'shapers', name: 'World Shapers', blurb: 'Mostly rule-bending Terrains, and neutral cards that summon from every zone.', pick: (d) => d.sub === 'terrain' || d.set === 'fields', cover: 'n_colossus', color: ['#6a3f9a', '#1a1020'] },
  { id: 'embertide', name: 'Embers & Tides', blurb: 'Mostly Wyrmlord, Pyreborn, Rescue, Lament, Fathom and Maidwyrm cards.', arches: ['wyrmlord', 'pyreborn', 'rescue', 'lament', 'fathom', 'maidwyrm'], cover: 'wy_sovereign', color: ['#d8432f', '#1d4f8c'] },
  { id: 'rootsrock', name: 'Roots & Rocks', blurb: 'Mostly Thornwood, Plumewild, Primal, Delver, Throneborn and Magnetron cards.', arches: ['thornwood', 'plumewild', 'primal', 'delver', 'throne', 'magnetron'], cover: 'mt_valkyrion', color: ['#4f9a3e', '#5f645e'] },
  { id: 'lightfrost', name: 'Light & Frost', blurb: 'Mostly Exalted, Sisterhood, Sunforged, Bannerguard, Frostbloom and Frostblade cards.', arches: ['exalted', 'sister', 'sunforged', 'banner', 'frostbloom', 'frostblade'], cover: 'sf_ra', color: ['#d9a03c', '#2f6f8f'] },
  { id: 'shadowstorm', name: 'Shadow & Storm', blurb: 'Mostly Ashmark, Shadow Puppet, Labyrinth, Rankbreaker, Sprightling and Thunderwyrm cards.', arches: ['ashmark', 'puppet', 'labyrinth', 'rankbreaker', 'sprightling', 'thunderwyrm'], cover: 'br_mirrorjade', color: ['#5a3d8f', '#4a5a14'] },
  { id: 'signalstars', name: 'Signals & Stars', blurb: 'Mostly Codeweave, Sky Ace, Arcanum, Doodle, Melody and Riftbound cards.', arches: ['codeweave', 'skyace', 'arcanum', 'doodle', 'melody', 'riftbound'], cover: 'rf_ariseheart', color: ['#2f5fa8', '#5a1f6a'] },
  { id: 'interrupt', name: 'Interrupt Arsenal', blurb: 'Mostly hand traps: units with Flash and Ambush effects that answer your opponent from the hand.', pick: (d) => d.fx.some((e) => e.kind === 'flash' || e.kind === 'ambush'), cover: 'ht_starfall', color: ['#9b4dff', '#15101f'] },
  { id: 'spells', name: 'Spellbound Tome', blurb: 'Mostly Spells: Normal, Quick, Equip, Lasting and Terrain Spells from every archetype.', pick: (d) => d.kind === 'spell', focus: 0.85, cover: 'n_surge', color: ['#1fa39b', '#0d2b33'] },
  { id: 'traps', name: 'Trapsmith\'s Cache', blurb: 'Mostly Traps: answers set in the back row, from every archetype.', pick: (d) => d.kind === 'trap', focus: 0.85, cover: 'n_nullcube', color: ['#c2405c', '#2b0f1c'] },
  { id: 'echoes', name: 'Echoes of the Grave', blurb: 'Mostly grave cards: Echo effects, cards that work when sent to the grave, and cards that play from it.', pick: (d) => d.fx.some((e) => ['echo', 'buried', 'beyond'].includes(e.kind)) || /from your grave|in your grave|to the grave from|your deck to the grave|send the top/i.test(d.text || ''), focus: 0.8, cover: 'rl_seraphel', color: ['#5b4a8a', '#140f24'] },
  { id: 'nx_embertide', name: 'Blades & Moons', blurb: 'Mostly the newest Ember and Tide archetypes: Emberknight, Hellfuel, Calamity Kings, Six Blades, Jadewyrm, Tilewyrm, Night Parade, Genesis Wave, Virtual Realm, Mischief Kids, Serpent Rite, Moonrise and Silvertide.', arches: ['emberknight', 'hellfuel', 'calamity', 'sixblade', 'jadewyrm', 'tilewyrm', 'nightparade', 'genesis', 'vrealm', 'mischief', 'serprite', 'moonrise', 'silvertide'], cover: 'ck_dracorex', color: ['#d8432f', '#1a1f38'] },
  { id: 'nx_grovestone', name: 'Runes & Relics', blurb: 'Mostly the newest Grove and Stone archetypes: Rune Scribes, Yumtails, Wyrmtail, K-9 Corps, Dawnsworn, Hired Fur, Overlords, Fossil Lab, Alloy, Codex Engines, Quickmetal and Elder Draco.', arches: ['runescribe', 'yumtail', 'wyrmtail', 'canine', 'dawnsworn', 'furhire', 'overlord', 'fossil', 'alloy', 'codex', 'quickmetal', 'eldraco'], cover: 'gx_omega', color: ['#4f9a3e', '#3b2a1a'] },
  { id: 'nx_lumbra', name: 'Saints & Shadows', blurb: 'Mostly the newest Lumen and Umbra archetypes: Dogma Saints, Star Engines, Manna, Prophet Tomes, Starlet Idols, Ryzeal, Lovelorn, Gloomworld, Dirge, Doom Lords, Bone Servants and Lunarcats.', arches: ['dogma', 'starengine', 'manna', 'tome', 'starlet', 'ryzeal', 'lovelorn', 'gloom', 'dirge', 'doomlord', 'bone', 'lunarcat'], cover: 'se_meteonis', color: ['#ffe066', '#2e1f4a'] },
  { id: 'nx_frostvolt', name: 'Circuits & Crystals', blurb: 'Mostly the newest Frost and Volt archetypes: Prism Tuners, Zodiac Beasts, Glitchgeists, Carnival Crew, Looking-Glass, Blitz Clique, Overdrive, Starshard, Agents, Numeral Gates and Street Punks.', arches: ['prism', 'zodiac', 'glitch', 'carnival', 'glass', 'blitz', 'overdrive', 'starshard', 'agent', 'numeral', 'punk'], cover: 'sd_stardragon', color: ['#9fe3ff', '#1a1f30'] },
  { id: 'nx_aether', name: 'Crafts & Storms', blurb: 'Mostly the newest Aether archetypes: Enneacraft, Art Patrons, Radiant Typhoon, Vanquish Soul and Soundword.', arches: ['ennea', 'patron', 'typhoon', 'vsoul', 'soundword'], cover: 'sw_hope', color: ['#6a3f9a', '#140f24'] },
  { id: 'ex_a', name: 'Dawn & Dusk', blurb: 'Whitescale dragons, Duskmages and the Showpal circus, with new Puppet, Arcanum and Wyrmlord cards.', pick: (d) => EX_A_IDS.has(d.id), focus: 0.85, cover: 'ws_ultimate', color: ['#e9f2ff', '#2e1f4a'] },
  { id: 'ex_b', name: 'Iron & Ivy', blurb: 'Warstone, Ironvine, Tickblade, Cogsworn, Toolbots, Fernfolk, Gorgemaw and the Skyrig Crew.', arches: Object.keys(ARCHES_EX_B), cover: 'gm_king', color: ['#8f6a4a', '#1c2030'] },
  { id: 'ex_c', name: 'Tides of Judgment', blurb: 'Coralcode, Bistro, Oathkin, Dinobrawlers, Morphosaurs, Wayfarers and the Verdict Choir, with new cards for seven older decks.', pick: (d) => EX_C_IDS.has(d.id), focus: 0.85, cover: 'vc_archangel', color: ['#f4f8ff', '#1d3f6a'] },
  { id: 'ex_d', name: 'Shrines & Clockwork', blurb: 'Equinox, Torii Spirits, Telewarp, Tin Toys, Carapace and the Colosseum Beasts, with new Primal cards.', pick: (d) => EX_D_IDS.has(d.id), focus: 0.85, cover: 'eq_paladin', color: ['#fff6e0', '#2e1f4a'] },
  { id: 'ex_e', name: 'Mirrors & Abyss', blurb: 'Mirrorveil, Underpath, Merrow and Hollowhand, with new cards for Agents, Lament, Doodle, Prophet Tomes, Wyrmlords, Showpals and Pyreborn.', pick: (d) => EX_E_IDS.has(d.id), focus: 0.85, cover: 'mv_trident', color: ['#cff4ff', '#15101f'] },
  { id: 'ex_f', name: 'Champions\' Return', blurb: 'New cards for Zodiac Beasts, Sky Ace, Codex Engines, Sprightlings, Riftbound, Ashmark, Labyrinth, Tilewyrms, Lovelorn, Ryzeal, Looking-Glass and Frostblade.', pick: (d) => EX_F_IDS.has(d.id), focus: 0.85, cover: 'rf_emperor', color: ['#ffe066', '#1a1f30'] },
  { id: 'legacy', name: 'Legacy Reforged', blurb: 'Mostly new support for the original archetypes, from Cinder to Blink, and for the decks that came after them.', pick: (d) => d.set === 'legacy' || (d.set === 'md' && /^(wy_dustscale|wy_emberling|wy_ascendant|wy_pact|wy_retribution|lm_tidebell|lm_kallia|lm_sorrowqueen|lm_tearfall|lm_heartbreak|pw_wren|pw_owlet|pw_skyemperor|pw_greatmigration|pw_featherstorm|dv_shardseeker|dv_rockmancer|dv_crystalwyrm|dv_deepdig|dv_seismic|br_wanderer|br_cinderclaw|br_dragonemperor|br_brandofexile|br_ashretribution|ml_backbeat|ml_remixdj|ml_anthem|ml_encorecall|ml_feedbackloop|rf_shardling|rf_forgeseer|rf_zenith|rf_rupture|rf_voidlock|fa_minnow|fa_ghotieel|fa_abyssking|fa_paletrilobite|fa_opabinia|fa_dinomischus|fa_ghotiking|sf_tombwarden|sf_apophis|sf_keeper|sf_suntemple|sf_tombcurse)$/.test(d.id)), focus: 0.85, cover: 'e_infernax', color: ['#9a6a3c', '#1c2030'] },
  { id: 'vault', name: 'Monolith Vault', blurb: 'Mostly Forge cards: Monoliths and Bond units, including the generic Monoliths any deck can stack.', mono: true, arches: null, cover: 'n_omnicube', color: ['#6f7c99', '#15171f'] },
];

// Spotlight packs: one per archetype, mostly its cards. Each unlocks once you own a card from it.
const SPOT_COVER = {
  cinder: 'e_sovereign', reef: 't_leviathan', moss: 'g_titan', brick: 's_first', halo: 'l_solaris', hex: 'u_nocthex',
  rime: 'r_hiemal', shard: 'sh_crystara', dynamo: 'dy_voltaros', tempest: 'tp_zephyra', nebula: 'nb_astraeon', mirage: 'mg_oneira',
  mothkin: 'mk_atlas', vesper: 'vs_vesperine', gear: 'gw_artificer',
  warband: 'wb_warchief', corsair: 'cs_captain', relic: 'rl_seraphel', blink: 'bl_prime',
};
for (const [arch, p] of Object.entries({ ...MD_SOLO, ...NX_SOLO })) if (!p.arch) SPOT_COVER[arch] = p.mascot;
export const SPOTLIGHT = Object.keys(ARCHES).map((arch) => ({
  id: `spot-${arch}`, name: `${ARCHES[arch].name} Spotlight`, spotlight: arch, arches: [arch], focus: 0.85,
  blurb: `Mostly ${ARCHES[arch].name} cards. ${ARCHES[arch].blurb}`,
  cover: SPOT_COVER[arch], color: [ELEMENTS[ARCHES[arch].el].color, ELEMENTS[ARCHES[arch].el].dark],
}));
export const packById = (id) => PACKS.find((p) => p.id === id) || SPOTLIGHT.find((p) => p.id === id) || PACKS[0];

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
  const pack = packById(packId);
  const slots = ['base', 'base', 'base', 'base', 'base', 'base', 'rare', 'top'];
  const out = [];
  for (const slot of slots) {
    const rar = roll(SLOT_ODDS[slot], rand);
    let pool = COLLECTIBLE.filter((id) => CARDS[id].rarity === rar);
    if (pack.arches && rand() < (pack.focus || 0.7)) {
      const focus = pool.filter((id) => pack.arches.includes(CARDS[id].arch));
      if (focus.length) pool = focus;
    }
    if (pack.pick && rand() < (pack.focus || 0.75)) {
      const focus = pool.filter((id) => pack.pick(CARDS[id]));
      if (focus.length) pool = focus;
    }
    if (pack.mono && rand() < 0.75) {
      const focus = pool.filter((id) => CARDS[id].mono);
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
  rime: {
    name: 'The Frozen Reach', mascot: 'r_hiemal',
    stages: [
      L('rime', 'Pip', 'Snow Scout', 'starter', 'easy', 120, ['r_kit'], 'Pip tracks hares across the ice and usually falls through it.'),
      L('rime', 'Bjarta', 'Yeti Herder', 'starter', 'normal', 160, ['r_shaman'], 'Her yetis are gentle. Her shaman is not.'),
      L('rime', 'Kael', 'Wolf Rider', 'master', 'normal', 220, ['r_wyrm'], 'Kael rides at the head of the pack and never looks back.'),
      L('rime', 'Hiemal', 'Queen of Rime', 'master', 'hard', 400, ['r_hiemal'], 'Every winter on the grid begins in her throne room.'),
    ],
  },
  shard: {
    name: 'The Glass Caverns', mascot: 'sh_crystara',
    stages: [
      L('shard', 'Lio', 'Gem Cutter', 'starter', 'easy', 120, ['sh_sprite'], 'Lio has cut a thousand gems and kept none of them.'),
      L('shard', 'Opal', 'Cave Warden', 'starter', 'normal', 160, ['sh_mirror'], 'She guards the caverns from behind a wall of her own reflections.'),
      L('shard', 'Facet', 'Mirror Knight', 'master', 'normal', 220, ['sh_titan'], 'His armour shows you your own mistakes as you make them.'),
      L('shard', 'Crystara', 'Glass Empress', 'master', 'hard', 400, ['sh_crystara'], 'Her throne is one flawless crystal, older than the grid.'),
    ],
  },
  dynamo: {
    name: 'The Thunder Works', mascot: 'dy_voltaros',
    stages: [
      L('dynamo', 'Zip', 'Apprentice Lineman', 'starter', 'easy', 120, ['dy_coil'], 'Zip has been shocked forty times. Zip is still smiling.'),
      L('dynamo', 'Ampere', 'Night Shift', 'starter', 'normal', 160, ['dy_tesla'], 'She keeps the works humming while the grid sleeps.'),
      L('dynamo', 'Ohmra', 'Chief Engineer', 'master', 'normal', 220, ['dy_reactor'], 'Ohmra built the reactor. She is the only one who can turn it off.'),
      L('dynamo', 'The Living Storm', 'Storm Core', 'master', 'hard', 400, ['dy_voltaros'], 'The works were built to hold it. They are not holding it.'),
    ],
  },
  tempest: {
    name: 'The Cloudspire Peaks', mascot: 'tp_zephyra',
    stages: [
      L('tempest', 'Skye', 'Kite Flyer', 'starter', 'easy', 120, ['tp_finch'], 'Skye flies kites into storms on purpose.'),
      L('tempest', 'Gale', 'Falconer', 'starter', 'normal', 160, ['tp_heron'], 'Gale whistles once and the sky fills with wings.'),
      L('tempest', 'Corwin', 'Sky Captain', 'master', 'normal', 220, ['tp_thunderbird'], 'He has never landed his airship. Nobody knows if he can.'),
      L('tempest', 'Zephyra', 'Eye of the Storm', 'master', 'hard', 400, ['tp_zephyra'], 'At the top of the peaks, the calm at the centre of every storm.'),
    ],
  },
  nebula: {
    name: 'The Starfall Observatory', mascot: 'nb_astraeon',
    stages: [
      L('nebula', 'Orla', 'Stargazer', 'starter', 'easy', 120, ['nb_seer'], 'Orla counts the stars every night. The number keeps changing.'),
      L('nebula', 'Vex', 'Comet Chaser', 'starter', 'normal', 160, ['nb_witch'], 'Vex has caught two comets. Both are very angry.'),
      L('nebula', 'Halcyon', 'Astronomer', 'master', 'normal', 220, ['nb_wyrm'], 'He opened the observatory roof and something looked back in.'),
      L('nebula', 'The Singularity', 'Void Heart', 'master', 'hard', 400, ['nb_astraeon'], 'At the bottom of the telescope, a hole where the sky should be.'),
    ],
  },
  mirage: {
    name: 'The Masquerade Hall', mascot: 'mg_oneira',
    stages: [
      L('mirage', 'Fenn', 'Street Magician', 'starter', 'easy', 120, ['mg_jester'], 'Pick a card, any card. Fenn already has it.'),
      L('mirage', 'Lisette', 'Mask Dancer', 'starter', 'normal', 160, ['mg_doppel'], 'Nobody at the masquerade has seen her real face.'),
      L('mirage', 'Marlo', 'Grand Illusionist', 'master', 'normal', 220, ['mg_dragon'], 'His greatest trick is a dragon. Or is it?'),
      L('mirage', 'Oneira', 'Mirage Sovereign', 'master', 'hard', 400, ['mg_oneira'], 'She rules a hall of mirrors where every exit is a reflection.'),
    ],
  },
  mothkin: {
    name: 'The Silkwood', mascot: 'mk_atlas',
    stages: [
      L('mothkin', 'Tilly', 'Bug Catcher', 'starter', 'easy', 120, ['mk_larva'], 'Tilly has a jar for every bug in the Silkwood.'),
      L('mothkin', 'Brin', 'Silk Farmer', 'starter', 'normal', 160, ['mk_duskwing'], 'Brin spins cloth from cocoons and lets the moths fly free.'),
      L('mothkin', 'Mother Weaver', 'Hive Keeper', 'master', 'normal', 220, ['mk_matriarch'], 'She has raised more moths than the forest has leaves.'),
      L('mothkin', 'Atlas', 'Silk Emperor', 'master', 'hard', 400, ['mk_atlas'], 'When his wings open, the whole wood goes quiet.'),
    ],
  },
  vesper: {
    name: 'The Crimson Manor', mascot: 'vs_vesperine',
    stages: [
      L('vesper', 'Hob', 'Bell Ringer', 'starter', 'easy', 120, ['vs_bat'], 'Hob rings the manor bell at midnight. The bats come home.'),
      L('vesper', 'Lady Morrow', 'Night Courtier', 'starter', 'normal', 160, ['vs_countess'], 'She hosts the finest parties. Guests rarely leave.'),
      L('vesper', 'Baron Grimsby', 'Lord of the Manor', 'master', 'normal', 220, ['vs_elder'], 'The Baron has owned the manor for three hundred years.'),
      L('vesper', 'Vesperine', 'Queen of Night', 'master', 'hard', 400, ['vs_vesperine'], 'The manor, the night and everyone in it belong to her.'),
    ],
  },
  gear: {
    name: 'The Brass Foundry', mascot: 'gw_artificer',
    stages: [
      L('gear', 'Nib', 'Apprentice Tinker', 'starter', 'easy', 120, ['gw_cog'], 'Nib builds a new gadget every day. Most of them work.'),
      L('gear', 'Rivet', 'Foundry Hand', 'starter', 'normal', 160, ['gw_crane'], 'Rivet can lift anything with the right crane.'),
      L('gear', 'Brassa', 'Chief Engineer', 'master', 'normal', 220, ['gw_orrery'], 'She keeps the great engines turning with a wrench and a glare.'),
      L('gear', 'The Grand Artificer', 'Master of the Foundry', 'master', 'hard', 400, ['gw_artificer'], 'Every machine in the foundry was once a drawing on his desk.'),
    ],
  },
  warband: {
    name: 'The Ember War Camp', mascot: 'wb_warchief',
    stages: [
      L('warband', 'Snig', 'Camp Drummer', 'starter', 'easy', 120, ['wb_drummer'], 'Snig beats the drum until the whole camp comes running.'),
      L('warband', 'Grok', 'Banner-Bearer', 'starter', 'normal', 160, ['wb_banner'], 'Where Grok plants the banner, the war party follows.'),
      L('warband', 'Captain Rusk', 'Raid Leader', 'master', 'normal', 220, ['wb_ogre'], 'Rusk never fights alone. He never fights fair, either.'),
      L('warband', 'Gorrak', 'Warchief of Cinders', 'master', 'hard', 400, ['wb_warchief'], 'A hundred goblins answer when Gorrak blows the horn.'),
    ],
  },
  corsair: {
    name: 'The Saltjaw Fleet', mascot: 'cs_captain',
    stages: [
      L('corsair', 'Pip', 'Cabin Hand', 'starter', 'easy', 120, ['cs_monkey'], 'Pip hides in barrels and jumps out at the worst moments.'),
      L('corsair', 'Brine', 'First Mate', 'starter', 'normal', 160, ['cs_firstmate'], 'Brine keeps the crew in line and the cannons loaded.'),
      L('corsair', 'Silt', 'Quartermaster', 'master', 'normal', 220, ['cs_kraken'], 'Silt counts every coin, every cannonball and every grudge.'),
      L('corsair', 'Captain Saltjaw', 'Terror of the Grid Sea', 'master', 'hard', 400, ['cs_captain'], 'Nobody sees Saltjaw\'s ship until it is already alongside.'),
    ],
  },
  relic: {
    name: 'The Hallowed Ossuary', mascot: 'rl_seraphel',
    stages: [
      L('relic', 'Brother Ash', 'Acolyte', 'starter', 'easy', 120, ['rl_acolyte'], 'Brother Ash tends the candles and dusts the bones.'),
      L('relic', 'Dame Ivory', 'Reliquary Paladin', 'starter', 'normal', 160, ['rl_paladin'], 'She has fallen in battle four times. She is still on duty.'),
      L('relic', 'The Reliquarian', 'Keeper of Bones', 'master', 'normal', 220, ['rl_keeper'], 'He remembers the name of everyone buried here, and calls them back.'),
      L('relic', 'Seraphel', 'Archsaint', 'master', 'hard', 400, ['rl_seraphel'], 'The more of her faithful who fall, the brighter she burns.'),
    ],
  },
  blink: {
    name: 'The Phase Laboratory', mascot: 'bl_prime',
    stages: [
      L('blink', 'Unit 07', 'Test Courier', 'starter', 'easy', 120, ['bl_courier'], 'Unit 07 has been teleported 4,000 times. Mostly in one piece.'),
      L('blink', 'Dr. Vanta', 'Warp Engineer', 'starter', 'normal', 160, ['bl_engineer'], 'Vanta can send anything elsewhere. Bringing it back is optional.'),
      L('blink', 'Overseer K', 'Lab Director', 'master', 'normal', 220, ['bl_overseer'], 'K watches every experiment from just outside reality.'),
      L('blink', 'Blinkstorm Prime', 'The Last Experiment', 'master', 'hard', 400, ['bl_prime'], 'It was switched on once. Nobody has been able to find it since.'),
    ],
  },
};

// The archetypes from md.js add their own paths.
// A second path for an archetype has its own key and names the archetype it duels with (`arch`).
for (const [key, p] of Object.entries({ ...MD_SOLO, ...NX_SOLO })) {
  const arch = p.arch || key;
  SOLO[key] = { name: p.name, mascot: p.mascot, ...(p.arch ? { arch } : {}), stages: p.stages.map((st) => ({ arch, ...st })) };
}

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

// Champion decks are always played by the Master AI.
for (const path of Object.values(SOLO)) for (const st of path.stages) if (st.deck === 'master') st.level = 'master';
