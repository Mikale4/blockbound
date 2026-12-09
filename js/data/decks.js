// Starter decks (one is chosen at the start), and the decks the AI duels with.
// Main decks hold 40 to 60 cards: starters have 40, champion decks 42.
import { MD_DECKS } from './md.js';
import { NX_DECKS } from './nx.js';
import { CARDS, DECK_MAX } from '../engine/core.js';
const CARDS_ARCH = (id, arch) => !!CARDS[id] && CARDS[id].arch === arch;
import { LEGACY_ADDS } from './set-legacy.js';
import { MDPLUS_ADDS } from './set-mdplus.js';
import { EX_A_ADDS } from './set-ex-a.js';
import { EX_C_ADDS } from './set-ex-c.js';
import { EX_D_ADDS } from './set-ex-d.js';
import { EX_E_ADDS } from './set-ex-e.js';
import { EX_F_ADDS } from './set-ex-f.js';
import { refineList, fillCounts, isPadding, isGenericFiller, planOf, RESERVE, FORGE_FIRST, FORGE_SECOND, ASHMARK_FORGE } from './deckfill.js';
const expand = (list) => {
  const out = [];
  for (const [id, n] of list) for (let i = 0; i < n; i++) out.push(id);
  return out;
};

export const STARTERS = {
  cinder: {
    name: 'Cinder Rush', arch: 'cinder', mascot: 'e_wyvern',
    blurb: 'Fast dragons and burn. Hit hard, finish with fire.',
    main: expand([
      ['e_whelp', 3], ['e_salamander', 3], ['e_drake', 3], ['e_egg', 3], ['e_lancer', 3], ['e_wyvern', 3], ['e_magma', 2], ['n_squire', 1], ['e_flashfire', 1], ['e_matriarch', 1],
      ['e_breath', 3], ['e_nest', 3], ['n_shatter', 2], ['n_banner', 1], ['n_secondwind', 1], ['e_rift', 1],
      ['e_backdraft', 3], ['n_sinkhole', 2], ['n_stonewall', 1],
    ]),
    forge: expand([['e_spire', 2], ['n_construct', 1]]),
  },
  reef: {
    name: 'Tidewall', arch: 'reef', mascot: 't_mira',
    blurb: 'Bounce threats, draw cards and hide behind shells.',
    main: expand([
      ['t_crab', 3], ['t_eel', 3], ['t_scout', 3], ['t_serpent', 3], ['t_mira', 3], ['t_turtle', 2], ['t_kraken', 2], ['t_ray', 2], ['t_siren', 1],
      ['t_riptide', 3], ['t_divers', 3], ['t_sunken', 2], ['n_shatter', 2], ['n_quickshield', 1], ['n_patch', 1],
      ['t_whirlpool', 3], ['n_stonewall', 1], ['n_recoil', 1], ['n_sinkhole', 1],
    ]),
    forge: expand([['t_citadel', 2], ['t_hydra', 1]]),
  },
  moss: {
    name: 'Wildgrowth', arch: 'moss', mascot: 'g_bear',
    blurb: 'Flood the field with Sprouts and beasts that grow together.',
    main: expand([
      ['g_seedling', 3], ['g_fox', 3], ['g_boar', 3], ['g_elm', 3], ['g_bear', 3], ['g_treant', 3], ['n_squire', 2], ['g_druid', 2],
      ['g_bloom', 3], ['g_sap', 2], ['g_call', 3], ['g_overgrown', 2], ['n_shatter', 2], ['g_bramblehide', 1],
      ['g_thorn', 3], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['g_rootmother', 2], ['n_construct', 1]]),
  },
  brick: {
    name: 'Brickwork', arch: 'brick', mascot: 's_granite',
    blurb: 'Walls of HP that stack into towering Monoliths.',
    main: expand([
      ['s_pebble', 3], ['s_mason', 3], ['s_cobble', 3], ['s_brute', 3], ['s_hauler', 3], ['s_granite', 3], ['n_sentinel', 1], ['n_cubling', 1], ['s_keystone', 2], ['s_juggernaut', 1],
      ['s_brickforge', 3], ['s_fortify', 3], ['s_quarry', 2], ['n_shatter', 2],
      ['s_avalanche', 3], ['n_sinkhole', 1], ['n_stonewall', 1], ['n_rebuild', 1], ['s_mortar', 1],
    ]),
    forge: expand([['s_bastion', 2], ['n_construct', 2], ['n_titan', 1]]),
  },
  halo: {
    name: 'Halo Vanguard', arch: 'halo', mascot: 'l_paladin',
    blurb: 'Knights who arm up with Equip Spells and charge.',
    main: expand([
      ['l_squire', 3], ['l_archer', 3], ['l_knight', 3], ['l_cleric', 3], ['l_paladin', 3], ['n_squire', 2], ['n_cubling', 1], ['l_templar', 2], ['l_seraph', 1],
      ['l_blade', 3], ['l_aegis', 2], ['l_vow', 3], ['l_nave', 2], ['n_shatter', 2], ['l_lightbringer', 1],
      ['l_glare', 3], ['n_sinkhole', 1], ['n_stonewall', 1], ['n_recoil', 1],
    ]),
    forge: expand([['l_choir', 2], ['n_construct', 1]]),
  },
  hex: {
    name: 'Hexblood', arch: 'hex', mascot: 'u_nyx',
    blurb: 'Fiends that return from the grave and empty your hand.',
    main: expand([
      ['u_imp', 3], ['u_wisp', 3], ['u_shade', 3], ['u_nyx', 3], ['u_wraith', 3], ['n_mimic', 1], ['n_squire', 2], ['u_lich', 2], ['u_collector', 1],
      ['u_gravecall', 3], ['u_wither', 3], ['u_bargain', 3], ['n_shatter', 2], ['u_hollow', 1],
      ['u_grudge', 3], ['n_sinkhole', 2], ['n_stonewall', 1], ['u_lantern', 1],
    ]),
    forge: expand([['u_behemoth', 2], ['n_construct', 1]]),
  },
  rime: {
    name: 'Frostbite Pack', arch: 'rime', mascot: 'r_wolf',
    blurb: 'Freeze their units in place, then hunt them down.',
    main: expand([
      ['r_hare', 3], ['r_kit', 3], ['r_cub', 3], ['r_owl', 3], ['r_lynx', 3], ['r_wolf', 3], ['r_yeti', 3], ['r_huntress', 2], ['r_shaman', 2], ['r_mammoth', 2], ['n_squire', 1], ['r_wyrm', 1],
      ['r_flashfreeze', 3], ['r_trail', 2], ['n_shatter', 2],
      ['r_icebind', 2], ['r_shatter', 1], ['n_sinkhole', 1],
    ]),
    forge: expand([['r_bulwark', 1], ['n_construct', 1], ['n_waystone', 1], ['n_gatekeeper', 1]]),
  },
  shard: {
    name: 'Glasswall', arch: 'shard', mascot: 'sh_warden',
    blurb: 'Crystal walls that hide behind each other and Bond into titans.',
    main: expand([
      ['sh_mote', 3], ['sh_sprite', 3], ['sh_sentry', 3], ['sh_splinter', 3], ['sh_facet', 3], ['sh_lancer', 3], ['sh_blade', 3], ['sh_mirror', 2], ['sh_warden', 2], ['sh_bulwark', 1], ['sh_titan', 1],
      ['sh_crystallize', 3], ['sh_polish', 2], ['n_shatter', 1], ['n_patch', 1], ['sh_cavern', 1], ['sh_refract', 1],
      ['sh_cage', 2], ['n_stonewall', 1], ['n_recoil', 1],
    ]),
    forge: expand([['sh_colossus', 2], ['n_construct', 1], ['n_waystone', 1], ['n_gridwarden', 1]]),
  },
  dynamo: {
    name: 'Live Wire', arch: 'dynamo', mascot: 'dy_tesla',
    blurb: 'Build up Charge on your machines, then spend it all at once.',
    main: expand([
      ['dy_sparkling', 3], ['dy_battery', 3], ['dy_capacitor', 2], ['dy_coil', 3], ['dy_engineer', 3], ['dy_lineman', 3], ['dy_hound', 3], ['dy_turbine', 3], ['dy_tesla', 3], ['n_squire', 1], ['dy_golem', 1], ['dy_reactor', 1],
      ['dy_surge', 3], ['dy_conduit', 2], ['dy_grid', 1], ['n_shatter', 1],
      ['dy_short', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['dy_core', 1], ['n_construct', 1], ['n_cinderobelisk', 1], ['n_waystone', 1]]),
  },
  tempest: {
    name: 'Skyraiders', arch: 'tempest', mascot: 'tp_hawk',
    blurb: 'Storm birds that fly over the field and hit you directly.',
    main: expand([
      ['tp_falcon', 3], ['tp_finch', 3], ['tp_sylph', 2], ['tp_petrel', 3], ['tp_rider', 3], ['tp_hawk', 3], ['tp_shrike', 3], ['tp_heron', 3], ['tp_roc', 2], ['n_squire', 1], ['tp_nimbus', 1], ['tp_thunderbird', 1],
      ['tp_tailwind', 3], ['tp_updraft', 2], ['tp_skies', 2], ['n_shatter', 1],
      ['tp_crosswind', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['tp_aerie', 1], ['tp_gryphon', 1], ['n_construct', 1], ['n_gridwarden', 1]]),
  },
  nebula: {
    name: 'Stargazers', arch: 'nebula', mascot: 'nb_gazer',
    blurb: 'Banish cards and grow stronger from everything in the void.',
    main: expand([
      ['nb_mote', 3], ['nb_star', 3], ['nb_seer', 3], ['nb_drifter', 3], ['nb_gazer', 3], ['nb_comet', 3], ['nb_warden', 2], ['nb_witch', 2], ['nb_well', 2], ['n_squire', 2], ['nb_walker', 1], ['nb_wyrm', 1],
      ['nb_portal', 2], ['nb_recall', 2], ['n_shatter', 2], ['n_secondwind', 1], ['nb_rift', 1],
      ['nb_lock', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['nb_constellation', 1], ['n_construct', 1], ['n_waystone', 1], ['n_eclipse', 1]]),
  },
  mirage: {
    name: 'Smoke Show', arch: 'mirage', mascot: 'mg_dancer',
    blurb: 'Tricks played from the hand with Flash, on your opponent\'s turn.',
    main: expand([
      ['mg_haze', 3], ['mg_echo', 3], ['mg_jester', 3], ['mg_veilweaver', 3], ['mg_dancer', 3], ['mg_specter', 3], ['mg_doppel', 2], ['mg_afterimage', 2], ['mg_trickster', 2], ['n_squire', 2], ['mg_illusionist', 1], ['mg_dragon', 1],
      ['mg_smoke', 3], ['mg_sleight', 1], ['n_shatter', 2], ['mg_vanish', 1], ['mg_curtain', 1],
      ['mg_floor', 2], ['n_sinkhole', 1], ['n_recoil', 1],
    ]),
    forge: expand([['mg_hall', 1], ['mg_chimera', 1], ['n_construct', 1], ['n_gridwarden', 1]]),
  },
  mothkin: {
    name: 'Silkspring', arch: 'mothkin', mascot: 'mk_luna',
    blurb: 'Grubs that Ascend into cocoons, then into great moths.',
    main: expand([
      ['mk_grub', 3], ['mk_larva', 3], ['mk_firefly', 3], ['mk_cocoon', 3], ['mk_beetle', 3], ['mk_mantis', 3], ['mk_dragonfly', 3], ['mk_duskwing', 3], ['mk_luna', 3], ['mk_spinner', 1], ['mk_matriarch', 1],
      ['mk_swarm', 2], ['mk_nectar', 2], ['n_shatter', 2], ['mk_metamorph', 1],
      ['mk_snare', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['mk_spire', 1], ['n_construct', 1], ['n_megalith', 1], ['n_totem', 1]]),
  },
  vesper: {
    name: 'Night Court', arch: 'vesper', mascot: 'vs_countess',
    blurb: 'Drain life with every hit and spend it on power.',
    main: expand([
      ['vs_familiar', 3], ['vs_bat', 3], ['vs_swarm', 3], ['vs_thrall', 3], ['vs_chalice', 2], ['vs_courtier', 3], ['vs_stalker', 3], ['vs_gargoyle', 3], ['vs_countess', 2], ['vs_baron', 1], ['vs_elder', 1],
      ['vs_feast', 2], ['vs_transfuse', 3], ['n_shatter', 2], ['vs_pact', 1], ['vs_moon', 1],
      ['vs_coffin', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['vs_spire', 1], ['vs_lord', 1], ['n_construct', 1], ['n_cinderobelisk', 1]]),
  },
  gear: {
    name: 'Clockwork Crew', arch: 'gear', mascot: 'gw_engineer',
    blurb: 'Machines that Bond together into great engines.',
    main: expand([
      ['gw_cog', 3], ['gw_spring', 3], ['gw_tinker', 3], ['gw_bomber', 3], ['gw_drill', 3], ['gw_clock', 3], ['gw_automaton', 3], ['gw_engineer', 2], ['gw_crane', 2], ['gw_golem', 1], ['gw_orrery', 1],
      ['gw_assembly', 3], ['gw_blueprints', 2], ['gw_oil', 2], ['n_shatter', 1], ['gw_workshop', 1],
      ['gw_jam', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['gw_cogknight', 2], ['gw_steamjack', 1], ['n_construct', 1], ['n_waystone', 1]]),
  },
  warband: {
    name: 'Goblin Warband', arch: 'warband', mascot: 'wb_banner',
    blurb: 'Every goblin that falls calls more out of the deck.',
    main: expand([
      ['wb_drummer', 3], ['wb_outrider', 3], ['wb_slinger', 3], ['wb_shaman', 3], ['wb_boar', 3], ['wb_raider', 3], ['wb_banner', 2], ['wb_captain', 3], ['wb_ogre', 2],
      ['wb_call', 3], ['wb_horn', 3], ['wb_camp', 2], ['n_shatter', 1],
      ['wb_warpath', 3], ['wb_pact', 2], ['n_sinkhole', 1],
    ]),
    forge: expand([['wb_siege', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
  corsair: {
    name: 'Saltwater Raiders', arch: 'corsair', mascot: 'cs_firstmate',
    blurb: 'Pirates who leap out of your hand mid-attack, even when discarded.',
    main: expand([
      ['cs_deckhand', 3], ['cs_parrot', 3], ['cs_gunner', 3], ['cs_bosun', 3], ['cs_monkey', 3], ['cs_stowaway', 3], ['cs_firstmate', 3], ['cs_quartermaster', 2], ['cs_kraken', 2],
      ['cs_shanty', 3], ['cs_plunder', 3], ['cs_broadside', 3], ['cs_cove', 2],
      ['cs_boarding', 3], ['n_sinkhole', 1],
    ]),
    forge: expand([['cs_maelstrom', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
  relic: {
    name: 'Undying Choir', arch: 'relic', mascot: 'rl_paladin',
    blurb: 'Fill the grave on purpose, then raise the saints back up.',
    main: expand([
      ['rl_acolyte', 3], ['rl_squire', 3], ['rl_censer', 3], ['rl_martyr', 3], ['rl_paladin', 3], ['rl_saint', 3], ['rl_phoenix', 3], ['rl_keeper', 3],
      ['rl_restore', 3], ['rl_vigil', 3], ['rl_rites', 2], ['rl_ossuary', 2],
      ['rl_rite', 3], ['rl_flame', 2], ['n_stonewall', 1],
    ]),
    forge: expand([['rl_requiem', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
  blink: {
    name: 'Flicker Squad', arch: 'blink', mascot: 'bl_engineer',
    blurb: 'Machines that blink out of danger and teleport your blockers away.',
    main: expand([
      ['bl_courier', 3], ['bl_bot', 3], ['bl_porter', 3], ['bl_drone', 3], ['bl_anchor', 3], ['bl_jumper', 3], ['bl_engineer', 3], ['bl_sentinel', 2], ['bl_overseer', 2],
      ['bl_pad', 3], ['bl_reassemble', 3], ['bl_swap', 2], ['bl_lab', 2],
      ['bl_warp', 3], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['bl_paradox', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
};

// Stronger lists for champions and high ranks.
export const MASTER = {
  cinder: {
    name: 'Cinder Inferno', arch: 'cinder',
    main: expand([
      ['e_whelp', 3], ['e_salamander', 3], ['e_drake', 3], ['e_egg', 3], ['e_lancer', 3], ['e_wyvern', 3], ['e_magma', 3], ['e_sovereign', 1], ['e_flashfire', 1], ['e_matriarch', 1],
      ['e_breath', 3], ['e_nest', 3], ['n_shatter', 2], ['n_crusher', 1], ['n_rekindle', 1], ['e_rift', 2], ['n_secondwind', 1],
      ['e_backdraft', 2], ['n_sinkhole', 2], ['n_prism', 1],
    ]),
    forge: expand([['e_spire', 2], ['e_colossus', 1], ['n_construct', 1], ['n_titan', 1]]),
  },
  reef: {
    name: 'Abyssal Tide', arch: 'reef',
    main: expand([
      ['t_crab', 3], ['t_eel', 3], ['t_scout', 3], ['t_serpent', 3], ['t_mira', 3], ['t_turtle', 3], ['t_kraken', 3], ['t_leviathan', 1], ['t_ray', 2], ['t_siren', 1],
      ['t_riptide', 3], ['t_divers', 3], ['t_sunken', 2], ['n_crusher', 1], ['n_dust', 1], ['n_secondwind', 1],
      ['t_whirlpool', 3], ['n_recoil', 1], ['n_nullcube', 1], ['n_chains', 1],
    ]),
    forge: expand([['t_citadel', 2], ['t_hydra', 2], ['n_titan', 1]]),
  },
  moss: {
    name: 'Old Growth', arch: 'moss',
    main: expand([
      ['g_seedling', 3], ['g_fox', 3], ['g_boar', 3], ['g_elm', 3], ['g_bear', 3], ['g_treant', 3], ['g_titan', 1], ['g_druid', 2],
      ['g_bloom', 3], ['g_call', 3], ['g_overgrown', 3], ['n_shatter', 2], ['n_crusher', 1], ['n_rekindle', 1], ['g_sap', 1], ['g_bramblehide', 1],
      ['g_thorn', 3], ['n_sinkhole', 2], ['n_prism', 1],
    ]),
    forge: expand([['g_rootmother', 2], ['g_worldtree', 1], ['n_titan', 1], ['n_construct', 1]]),
  },
  brick: {
    name: 'Cathedral Works', arch: 'brick',
    main: expand([
      ['s_pebble', 3], ['s_mason', 3], ['s_cobble', 3], ['s_brute', 3], ['s_hauler', 3], ['s_granite', 3], ['s_juggernaut', 2], ['s_first', 1], ['s_keystone', 2],
      ['s_brickforge', 3], ['s_fortify', 3], ['s_quarry', 2], ['n_shatter', 2], ['n_crusher', 1], ['n_rekindle', 1],
      ['s_avalanche', 3], ['n_sinkhole', 2], ['n_stonewall', 1], ['s_mortar', 1],
    ]),
    forge: expand([['s_bastion', 2], ['s_cathedral', 1], ['n_construct', 2], ['n_titan', 2]]),
  },
  halo: {
    name: 'Prism Crusade', arch: 'halo',
    main: expand([
      ['l_squire', 3], ['l_archer', 3], ['l_knight', 3], ['l_cleric', 3], ['l_paladin', 3], ['l_seraph', 3], ['l_solaris', 1], ['n_wyrmling', 2], ['l_templar', 1],
      ['l_blade', 3], ['l_aegis', 3], ['l_vow', 3], ['l_nave', 2], ['n_crusher', 1], ['n_sweep', 1], ['l_lightbringer', 1],
      ['l_glare', 3], ['n_recoil', 1], ['n_prism', 1], ['n_sinkhole', 1],
    ]),
    forge: expand([['l_choir', 2], ['l_archon', 1], ['n_titan', 1], ['n_construct', 1]]),
  },
  hex: {
    name: 'Eclipse Coven', arch: 'hex',
    main: expand([
      ['u_imp', 3], ['u_wisp', 3], ['u_shade', 3], ['u_nyx', 3], ['u_wraith', 3], ['u_lich', 3], ['u_nocthex', 1], ['n_mimic', 2], ['u_collector', 1],
      ['u_gravecall', 3], ['u_wither', 3], ['u_bargain', 3], ['u_hollow', 2], ['n_crusher', 1], ['n_tremor', 1],
      ['u_grudge', 3], ['n_sinkhole', 2], ['n_nullcube', 1], ['u_lantern', 1],
    ]),
    forge: expand([['u_behemoth', 2], ['u_tyrant', 1], ['n_titan', 1], ['n_construct', 1]]),
  },
  rime: {
    name: 'Rime Eternal', arch: 'rime',
    main: expand([
      ['r_hare', 3], ['r_kit', 3], ['r_owl', 3], ['r_lynx', 3], ['r_wolf', 3], ['r_yeti', 3], ['r_huntress', 3], ['r_shaman', 3], ['r_mammoth', 2], ['r_wyrm', 2], ['r_hiemal', 1], ['r_cub', 1],
      ['r_flashfreeze', 2], ['r_trail', 2], ['r_tundra', 1], ['r_blizzard', 1], ['n_crusher', 1],
      ['r_icebind', 2], ['r_shatter', 2], ['n_coldsnap', 1],
    ]),
    forge: expand([['r_bulwark', 2], ['r_fenrir', 1], ['n_stormglass', 1], ['n_gatekeeper', 1], ['n_titan', 1]]),
  },
  shard: {
    name: 'Crystal Throne', arch: 'shard',
    main: expand([
      ['sh_mote', 3], ['sh_sprite', 3], ['sh_sentry', 3], ['sh_splinter', 3], ['sh_facet', 3], ['sh_lancer', 3], ['sh_blade', 3], ['sh_mirror', 3], ['sh_warden', 2], ['sh_bulwark', 2], ['sh_titan', 2], ['sh_crystara', 1],
      ['sh_crystallize', 3], ['sh_cavern', 2], ['sh_refract', 1], ['sh_polish', 2],
      ['sh_cage', 2], ['sh_resonance', 1],
    ]),
    forge: expand([['sh_colossus', 2], ['sh_kaleidrake', 1], ['n_greatwall', 1], ['n_prismforge', 1], ['n_gatekeeper', 1]]),
  },
  dynamo: {
    name: 'Overload Protocol', arch: 'dynamo',
    main: expand([
      ['dy_sparkling', 3], ['dy_battery', 3], ['dy_capacitor', 3], ['dy_coil', 3], ['dy_engineer', 3], ['dy_lineman', 3], ['dy_hound', 3], ['dy_turbine', 3], ['dy_tesla', 3], ['dy_golem', 2], ['dy_reactor', 2], ['dy_voltaros', 1],
      ['dy_surge', 3], ['dy_conduit', 2], ['dy_grid', 1], ['dy_discharge', 1],
      ['dy_short', 2], ['dy_feedback', 1],
    ]),
    forge: expand([['dy_core', 2], ['dy_mech', 1], ['n_stormglass', 1], ['n_titan', 1]]),
  },
  tempest: {
    name: 'Eye of the Storm', arch: 'tempest',
    main: expand([
      ['tp_falcon', 3], ['tp_finch', 3], ['tp_sylph', 3], ['tp_petrel', 3], ['tp_rider', 3], ['tp_hawk', 3], ['tp_shrike', 3], ['tp_heron', 3], ['tp_roc', 2], ['tp_thunderbird', 2], ['tp_zephyra', 1], ['tp_nimbus', 1],
      ['tp_tailwind', 3], ['tp_updraft', 3], ['tp_skies', 2], ['tp_downburst', 1],
      ['tp_crosswind', 2], ['tp_rod', 1],
    ]),
    forge: expand([['tp_aerie', 2], ['tp_gryphon', 1], ['n_ziggurat', 1], ['n_omnicube', 1]]),
  },
  nebula: {
    name: 'Singularity', arch: 'nebula',
    main: expand([
      ['nb_mote', 3], ['nb_star', 3], ['nb_seer', 3], ['nb_drifter', 3], ['nb_gazer', 3], ['nb_comet', 3], ['nb_warden', 3], ['nb_witch', 3], ['nb_well', 2], ['nb_walker', 2], ['nb_wyrm', 2], ['nb_astraeon', 1],
      ['nb_portal', 3], ['nb_rift', 2], ['nb_supernova', 1], ['nb_recall', 2],
      ['nb_lock', 2], ['nb_fold', 1],
    ]),
    forge: expand([['nb_constellation', 2], ['nb_leviathan', 1], ['n_eclipse', 1], ['n_titan', 1]]),
  },
  mirage: {
    name: 'Grand Illusion', arch: 'mirage',
    main: expand([
      ['mg_haze', 3], ['mg_echo', 3], ['mg_jester', 3], ['mg_veilweaver', 3], ['mg_dancer', 3], ['mg_specter', 3], ['mg_trickster', 3], ['mg_doppel', 3], ['mg_afterimage', 2], ['mg_illusionist', 2], ['mg_dragon', 2], ['mg_oneira', 1], ['n_nullwisp', 1],
      ['mg_smoke', 3], ['mg_curtain', 1], ['mg_sleight', 1], ['mg_vanish', 2],
      ['mg_floor', 2], ['mg_gate', 1],
    ]),
    forge: expand([['mg_hall', 2], ['mg_chimera', 1], ['n_ziggurat', 1], ['n_omnicube', 1]]),
  },
  mothkin: {
    name: 'Silk Emperor', arch: 'mothkin',
    main: expand([
      ['mk_grub', 3], ['mk_larva', 3], ['mk_firefly', 3], ['mk_spinner', 2], ['mk_cocoon', 3], ['mk_beetle', 3], ['mk_mantis', 3], ['mk_dragonfly', 3], ['mk_duskwing', 3], ['mk_luna', 3], ['mk_matriarch', 2], ['mk_atlas', 1],
      ['mk_metamorph', 3], ['mk_canopy', 1], ['mk_swarm', 2], ['mk_nectar', 1],
      ['mk_snare', 2], ['mk_molt', 1],
    ]),
    forge: expand([['mk_spire', 2], ['mk_imago', 1], ['n_megalith', 1], ['n_gatekeeper', 1]]),
  },
  vesper: {
    name: 'Endless Night', arch: 'vesper',
    main: expand([
      ['vs_familiar', 3], ['vs_bat', 3], ['vs_swarm', 3], ['vs_thrall', 3], ['vs_chalice', 3], ['vs_courtier', 3], ['vs_stalker', 3], ['vs_gargoyle', 3], ['vs_countess', 3], ['vs_baron', 2], ['vs_elder', 2], ['vs_vesperine', 1],
      ['vs_feast', 2], ['vs_pact', 2], ['vs_moon', 1], ['vs_transfuse', 2],
      ['vs_coffin', 2], ['vs_vengeance', 1],
    ]),
    forge: expand([['vs_spire', 2], ['vs_lord', 1], ['n_eclipse', 1], ['n_titan', 1]]),
  },
  gear: {
    name: 'Perpetual Engine', arch: 'gear',
    main: expand([
      ['gw_cog', 3], ['gw_spring', 3], ['gw_tinker', 3], ['gw_bomber', 3], ['gw_drill', 3], ['gw_clock', 3], ['gw_automaton', 3], ['gw_engineer', 3], ['gw_crane', 2], ['gw_golem', 2], ['gw_orrery', 2], ['gw_artificer', 1],
      ['gw_assembly', 3], ['gw_blueprints', 2], ['gw_workshop', 1], ['gw_oil', 2],
      ['gw_jam', 2], ['gw_overhaul', 1],
    ]),
    forge: expand([['gw_cogknight', 2], ['gw_steamjack', 2], ['gw_dreadnought', 1], ['n_prismforge', 1]]),
  },
  warband: {
    name: 'Warhost of Cinders', arch: 'warband',
    main: expand([
      ['wb_drummer', 3], ['wb_outrider', 3], ['wb_slinger', 2], ['wb_shaman', 3], ['wb_boar', 3], ['wb_raider', 3], ['wb_banner', 3], ['wb_captain', 3], ['wb_ogre', 3], ['wb_warchief', 1],
      ['wb_call', 3], ['wb_horn', 3], ['wb_camp', 2], ['n_rekindle', 1], ['n_shatter', 1],
      ['wb_warpath', 3], ['wb_pact', 1], ['n_gravecall', 1],
    ]),
    forge: expand([['wb_siege', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
  corsair: {
    name: 'Dread Armada', arch: 'corsair',
    main: expand([
      ['cs_deckhand', 3], ['cs_parrot', 3], ['cs_gunner', 3], ['cs_bosun', 3], ['cs_monkey', 3], ['cs_stowaway', 3], ['cs_firstmate', 3], ['cs_quartermaster', 3], ['cs_kraken', 2], ['cs_captain', 1],
      ['cs_shanty', 3], ['cs_plunder', 3], ['cs_broadside', 3], ['cs_cove', 2],
      ['cs_boarding', 3], ['n_reinforce', 1],
    ]),
    forge: expand([['cs_maelstrom', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
  relic: {
    name: 'Eternal Reliquary', arch: 'relic',
    main: expand([
      ['rl_acolyte', 3], ['rl_squire', 3], ['rl_censer', 3], ['rl_martyr', 3], ['rl_paladin', 3], ['rl_saint', 3], ['rl_phoenix', 3], ['rl_keeper', 3], ['rl_seraphel', 1],
      ['rl_restore', 3], ['rl_vigil', 3], ['rl_rites', 3], ['rl_ossuary', 2], ['n_bonetoss', 1],
      ['rl_rite', 3], ['rl_flame', 2],
    ]),
    forge: expand([['rl_requiem', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
  blink: {
    name: 'Paradox Protocol', arch: 'blink',
    main: expand([
      ['bl_courier', 3], ['bl_bot', 3], ['bl_porter', 3], ['bl_drone', 3], ['bl_anchor', 3], ['bl_jumper', 3], ['bl_engineer', 3], ['bl_sentinel', 3], ['bl_overseer', 3], ['bl_prime', 1],
      ['bl_pad', 3], ['bl_reassemble', 3], ['bl_swap', 2], ['bl_lab', 2], ['n_wish', 1],
      ['bl_warp', 2], ['n_sinkhole', 1],
    ]),
    forge: expand([['bl_paradox', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
};

// The archetypes from md.js: each starter deck, and a champion deck that adds a few cards to it.
for (const [arch, x] of Object.entries({ ...MD_DECKS, ...NX_DECKS })) {
  STARTERS[arch] = { name: x.name, arch, mascot: x.mascot, blurb: x.blurb, main: expand(x.main), forge: expand(x.forge) };
  MASTER[arch] = { name: x.master.name, arch, main: expand([...x.main, ...x.master.extra]), forge: expand([...x.forge, ...(x.master.forge || [])]) };
}

const mergeAdds = (...maps) => { const out = {}; for (const m of maps) for (const [k, v] of Object.entries(m)) out[k] = [...(out[k] || []), ...v]; return out; };
// Legacy starters take in their new support: 2 copies of each new card (1 if it is limited to 1), in place of generic cards.
for (const [arch, adds] of Object.entries(mergeAdds(LEGACY_ADDS, MDPLUS_ADDS, EX_A_ADDS, EX_C_ADDS, EX_D_ADDS, EX_E_ADDS, EX_F_ADDS))) {
  const d = STARTERS[arch];
  if (!d) continue;
  for (const id of adds) {
    // Forge add-ons go in the Forge (1 copy), not the main deck.
    if (CARDS[id] && CARDS[id].mono) { if (!d.forge.includes(id) && d.forge.length < 20) d.forge.push(id); continue; }
    for (let k = 0; k < Math.min(2, (CARDS[id] && CARDS[id].limit) || 3); k++) {
      const i = d.main.findIndex((x) => /^(n|e|t|g|s|l|u|ht)_/.test(x) && !CARDS_ARCH(x, arch));
      if (i >= 0) d.main.splice(i, 1);
      else if (d.main.length >= 40) d.main.splice(d.main.length - 1, 1);
      d.main.push(id);
    }
  }
}


// ------------------------------------------------------------------ champion lists
// Every champion deck is tuned from its starter: the archetype's own cards at full copies, the
// starter's other support kept, then the rest filled with cards that suit the deck and hand traps
// that remove units or draw (42 cards); and a full Forge (20): the archetype's Forge units, then
// other Forge units of its kin or element, then any others the deck can summon. Champion decks are
// played by the Master AI.
import { COLLECTIBLE, cardLimit, ARCHES } from './cards.js';
const ARCH_NAMES = Object.fromEntries(Object.entries(ARCHES).map(([k, a]) => [k, a.name]));
const CHAMP_MAIN = 42, FORGE_FULL = 20;
const champCopies = (d) => (cardLimit(d.id) === 1 ? 1 : d.rarity === 'legendary' ? 2 : 3);
// Does a card definition meet a filter (as `match` would, without a duel)?
function defMatch(d, f) {
  if (!f) return true;
  if (f.kind && d.kind !== f.kind) return false;
  if (f.kin && d.kin !== f.kin) return false;
  if (f.el && d.el !== f.el) return false;
  if (f.arch && d.arch !== f.arch) return false;
  if (f.sub && d.sub !== f.sub) return false;
  if (f.mono != null && !!d.mono !== f.mono) return false;
  if (f.maxTier != null && (d.kind !== 'unit' || d.tier > f.maxTier)) return false;
  if (f.minTier != null && (d.kind !== 'unit' || d.tier < f.minTier)) return false;
  if (f.fn) { try { if (!f.fn(null, null, { flags: {} }, d)) return false; } catch { return false; } }
  return true;
}
// Can a deck with these units (defs) summon this Forge card?
function forgeFits(f, units) {
  if (f.bond) {
    const used = new Set();
    return f.bond.every((req) => { const i = units.findIndex((d, k) => !used.has(k) && d.kind === 'unit' && !d.mono && defMatch(d, req)); if (i < 0) return false; used.add(i); return true; });
  }
  if (f.stack) {
    const req = f.stack, pool = units.filter((d) => !d.mono && (!req.each || req.each(d)));
    const min = req.min || 2, max = Math.min(req.max || 5, 4);
    const walk = (start, set, sum) => {
      if (set.length >= min && sum === f.tier && (!req.some || set.some(req.some))) return true;
      if (set.length >= max || sum >= f.tier) return false;
      for (let i = start; i < pool.length; i++) if (walk(i, [...set, pool[i]], sum + pool[i].tier)) return true;
      return false;
    };
    return walk(0, [], 0);
  }
  return !!f.ascend && units.some((d) => defMatch(d, f.ascend));
}
// A Forge unit that names its own archetype in its text only works inside that archetype.
function forgeLocked(d) {
  const a = ARCH_NAMES[d.arch];
  return !!a && !!d.text && new RegExp(`\\b${a.toLowerCase()}\\b`).test(d.text.toLowerCase().replace(/^(stack|bond|ascend):[^\n]*\n/i, ''));
}
// Can this deck summon Forge card `f`, given its main-deck units and the Forge built so far?
function fitsDeck(f, units, forge) {
  if (f.ascend && f.ascend.mono) return forge.some((x) => CARDS[x].mono && CARDS[x].tier >= (f.ascend.minTier || 0));
  return forgeFits(f, units);
}

// A deck's Forge: the archetype's own Forge units first, then the generic set for its plan (going
// first: draw and protection; going second: answers to a built board), Ashmark Forge units if it
// runs Ashmark Exile Albin, and for Champions the other set, kindred Forge units of its kin and
// Element, then more copies until the Forge is full. Starters keep to a few cards and no Legendaries.
function forgeFor(arch, main, plan, { starter, base = [] }) {
  const size = starter ? Math.max(3, Math.min(6, base.filter((id) => CARDS[id].arch === arch).length + 3)) : FORGE_FULL;
  const units = main.map((id) => CARDS[id]).filter((d) => d.kind === 'unit');
  const forge = [];
  const add = (id, n) => { if (!CARDS[id]) return; for (let i = 0; i < n && forge.length < size; i++) if (forge.filter((x) => x === id).length < cardLimit(id)) forge.push(id); };
  const ok = (id) => CARDS[id] && (!starter || CARDS[id].rarity !== 'legendary') && fitsDeck(CARDS[id], units, forge);
  if (starter) for (const id of base) if (CARDS[id].arch === arch) add(id, 1);
  const own = COLLECTIBLE.filter((id) => CARDS[id].mono && CARDS[id].arch === arch && (!starter || base.includes(id))).sort((a, b) => CARDS[b].tier - CARDS[a].tier);
  if (!starter) for (const id of own) add(id, CARDS[id].rarity === 'legendary' || cardLimit(id) === 1 ? 1 : 2);
  if (main.includes('br_albin') && arch !== 'ashmark') for (const [id, n] of ASHMARK_FORGE) add(id, n);
  const mineSet = plan === 'second' ? FORGE_SECOND : FORGE_FIRST, otherSet = plan === 'second' ? FORGE_FIRST : FORGE_SECOND;
  for (const [id] of mineSet) if (ok(id) && !forge.includes(id)) add(id, 1);
  if (starter) return forge;
  for (const [id] of otherSet) if (ok(id) && !forge.includes(id)) add(id, 1);
  const kin = new Set(units.filter((d) => d.arch === arch).map((d) => d.kin)), els = new Set(units.filter((d) => d.arch === arch).map((d) => d.el));
  const kindred = COLLECTIBLE.filter((id) => CARDS[id].mono && CARDS[id].arch && CARDS[id].arch !== arch && !forge.includes(id) && kin.has(CARDS[id].kin) && els.has(CARDS[id].el) && fitsDeck(CARDS[id], units, forge) && !forgeLocked(CARDS[id]))
    .sort((a, b) => CARDS[b].atk - CARDS[a].atk);
  for (const id of kindred.slice(0, 3)) add(id, 1);
  for (const [id, n] of mineSet) if (ok(id)) add(id, n);
  for (const [id, n] of otherSet) if (ok(id)) add(id, n);
  for (const id of own) add(id, 3);
  for (const id of kindred) add(id, 1);
  // Last resort for a deck that can summon little else: other generic Forge units it can summon.
  const generic = COLLECTIBLE.filter((id) => CARDS[id].mono && !CARDS[id].arch && !forge.includes(id) && fitsDeck(CARDS[id], units, forge))
    .sort((a, b) => (CARDS[b].fx.length > 0) - (CARDS[a].fx.length > 0) || CARDS[b].atk - CARDS[a].atk);
  for (const id of generic) add(id, 1);
  return forge;
}

function championOf(arch, starter, name) {
  const plan = planOf(arch);
  const reserve = RESERVE.champion[plan];
  const count = {};
  for (const id of starter.main) count[id] = (count[id] || 0) + 1;
  const mine = COLLECTIBLE.filter((id) => CARDS[id].arch === arch && !CARDS[id].mono && !CARDS[id].token);
  for (const id of mine) count[id] = Math.max(count[id] || 0, champCopies(CARDS[id]));
  for (const id of Object.keys(count)) count[id] = Math.min(count[id], cardLimit(id));
  const total = () => Object.values(count).reduce((a, b) => a + b, 0);
  const generic = (id) => isGenericFiller(id) && CARDS[id].arch !== arch;
  // Make room for the generic cards: they come out first (and go back in by the plan), then extra
  // copies of other archetypes' cards, then archetype commons and non-units.
  const drop = (pred) => { for (const id of Object.keys(count)) { while (total() > CHAMP_MAIN - reserve && count[id] > 0 && pred(id)) { count[id]--; if (!count[id]) delete count[id]; } } };
  drop((id) => !CARDS[id].arch || generic(id));
  drop((id) => CARDS[id].arch !== arch && count[id] > 2);
  drop((id) => CARDS[id].arch === arch && CARDS[id].rarity === 'common' && count[id] > 2);
  drop((id) => CARDS[id].arch === arch && CARDS[id].kind !== 'unit' && count[id] > 2);
  const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
  for (let guard = 0; total() > CHAMP_MAIN - reserve && guard < 60; guard++) {
    const id = Object.keys(count).filter((x) => count[x] >= 3).sort((x, y) => RANK[CARDS[x].rarity] - RANK[CARDS[y].rarity])[0]
      || Object.keys(count).filter((x) => count[x] >= 2).sort((x, y) => RANK[CARDS[x].rarity] - RANK[CARDS[y].rarity])[0];
    if (!id) break;
    count[id]--;
  }
  for (const id of Object.keys(count)) if (isPadding(id)) delete count[id];
  fillCounts(arch, count, CHAMP_MAIN, { plan, reserve, allowAlbin: true });
  while (total() > CHAMP_MAIN) { const id = Object.keys(count).filter((x) => CARDS[x].arch !== arch).sort((a, b) => count[b] - count[a])[0] || Object.keys(count)[0]; count[id]--; if (!count[id]) delete count[id]; }
  const main = expand(Object.entries(count));
  return { name, arch, plan, main, forge: forgeFor(arch, main, plan, { starter: false, base: starter.forge }) };
}
// Starters: generic padding out, the archetype's cards and the generic cards for its plan in.
for (const [arch, d] of Object.entries(STARTERS)) {
  const plan = planOf(arch);
  d.plan = plan;
  d.main = refineList(arch, d.main, Math.max(40, d.main.length), { starter: true, plan, reserve: RESERVE.starter[plan] });
  d.forge = forgeFor(arch, d.main, plan, { starter: true, base: d.forge });
}
for (const arch of Object.keys(STARTERS)) MASTER[arch] = championOf(arch, STARTERS[arch], (MASTER[arch] && MASTER[arch].name) || `${STARTERS[arch].name} Elite`);

// ------------------------------------------------------------------ 60-card Pile lists
// A Pile is the champion list grown to 60 cards: every archetype card at full copies, any extra
// cards the Pile is built around (Lush Pastures mills the difference between two decks), then generic
// cards. Pick one for the CPU in a Free Duel (the deck picker's "60-card Pile" option).
const PILE_EXTRA = {
  wayfarer: [],
  delver: [['lp_pastures', 3]],
  duskmage: [],
  lament: [['lp_pastures', 3]],
};
export const PILES = {};
for (const [arch, extra] of Object.entries(PILE_EXTRA)) {
  const champ = MASTER[arch];
  if (!champ) continue;
  const count = {};
  for (const id of champ.main) count[id] = (count[id] || 0) + 1;
  for (const [id, n] of extra) if (CARDS[id]) count[id] = Math.min(n, cardLimit(id));
  for (const id of COLLECTIBLE) {
    const d = CARDS[id];
    if (d.arch === arch && !d.mono && !d.token) count[id] = Math.max(count[id] || 0, cardLimit(id));
  }
  fillCounts(arch, count, DECK_MAX, { plan: champ.plan, allowAlbin: true });
  const total = () => Object.values(count).reduce((a, b) => a + b, 0);
  while (total() > DECK_MAX) { const id = Object.keys(count).filter((x) => !CARDS[x].arch).sort((a, b) => count[b] - count[a])[0] || Object.keys(count)[0]; count[id]--; if (!count[id]) delete count[id]; }
  PILES[arch] = { name: `${STARTERS[arch].name} Pile`, arch, plan: champ.plan, main: expand(Object.entries(count)), forge: champ.forge.slice() };
}
