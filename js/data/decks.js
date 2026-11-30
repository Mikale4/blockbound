// Starter decks (one is chosen at the start), and the decks the AI duels with.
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
      ['e_whelp', 3], ['e_salamander', 3], ['e_drake', 3], ['e_egg', 2], ['e_lancer', 2], ['e_wyvern', 2], ['e_magma', 1], ['n_squire', 1],
      ['e_breath', 2], ['e_nest', 2], ['n_shatter', 2], ['n_banner', 1], ['n_secondwind', 1],
      ['e_backdraft', 2], ['n_sinkhole', 2], ['n_stonewall', 1],
    ]),
    forge: expand([['e_spire', 2], ['n_construct', 1]]),
  },
  reef: {
    name: 'Tidewall', arch: 'reef', mascot: 't_mira',
    blurb: 'Bounce threats, draw cards and hide behind shells.',
    main: expand([
      ['t_crab', 3], ['t_eel', 3], ['t_scout', 3], ['t_serpent', 3], ['t_mira', 2], ['t_turtle', 1], ['t_kraken', 1],
      ['t_riptide', 2], ['t_divers', 2], ['t_sunken', 1], ['n_shatter', 2], ['n_quickshield', 1],
      ['t_whirlpool', 2], ['n_patch', 1], ['n_stonewall', 1], ['n_recoil', 1], ['n_sinkhole', 1],
    ]),
    forge: expand([['t_citadel', 2], ['t_hydra', 1]]),
  },
  moss: {
    name: 'Wildgrowth', arch: 'moss', mascot: 'g_bear',
    blurb: 'Flood the field with Sprouts and beasts that grow together.',
    main: expand([
      ['g_seedling', 3], ['g_fox', 3], ['g_boar', 3], ['g_elm', 2], ['g_bear', 2], ['g_treant', 1], ['n_squire', 2],
      ['g_bloom', 3], ['g_sap', 1], ['g_call', 2], ['g_overgrown', 1], ['n_shatter', 2],
      ['g_thorn', 3], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['g_rootmother', 2], ['n_construct', 1]]),
  },
  brick: {
    name: 'Brickwork', arch: 'brick', mascot: 's_granite',
    blurb: 'Walls of DEF that stack into towering Monoliths.',
    main: expand([
      ['s_pebble', 3], ['s_mason', 3], ['s_cobble', 2], ['s_brute', 3], ['s_hauler', 2], ['s_granite', 2], ['n_sentinel', 1], ['n_cubling', 1],
      ['s_brickforge', 3], ['s_fortify', 2], ['s_quarry', 1], ['n_shatter', 2],
      ['s_avalanche', 2], ['n_sinkhole', 1], ['n_stonewall', 1], ['n_rebuild', 1],
    ]),
    forge: expand([['s_bastion', 2], ['n_construct', 2], ['n_titan', 1]]),
  },
  halo: {
    name: 'Halo Vanguard', arch: 'halo', mascot: 'l_paladin',
    blurb: 'Knights who arm up with Equip Spells and charge.',
    main: expand([
      ['l_squire', 3], ['l_archer', 3], ['l_knight', 3], ['l_cleric', 2], ['l_paladin', 2], ['n_squire', 2], ['n_cubling', 1],
      ['l_blade', 3], ['l_aegis', 1], ['l_vow', 2], ['l_nave', 1], ['n_shatter', 2],
      ['l_glare', 2], ['n_sinkhole', 1], ['n_stonewall', 1], ['n_recoil', 1],
    ]),
    forge: expand([['l_choir', 2], ['n_construct', 1]]),
  },
  hex: {
    name: 'Hexblood', arch: 'hex', mascot: 'u_nyx',
    blurb: 'Fiends that return from the grave and empty your hand.',
    main: expand([
      ['u_imp', 3], ['u_wisp', 3], ['u_shade', 3], ['u_nyx', 2], ['u_wraith', 2], ['n_mimic', 1], ['n_squire', 2], ['u_lich', 1],
      ['u_gravecall', 2], ['u_wither', 2], ['u_bargain', 2], ['n_shatter', 2],
      ['u_grudge', 2], ['n_sinkhole', 2], ['n_stonewall', 1],
    ]),
    forge: expand([['u_behemoth', 2], ['n_construct', 1]]),
  },
  rime: {
    name: 'Frostbite Pack', arch: 'rime', mascot: 'r_wolf',
    blurb: 'Freeze their units in place, then hunt them down.',
    main: expand([
      ['r_hare', 2], ['r_kit', 3], ['r_cub', 2], ['r_owl', 3], ['r_lynx', 2], ['r_wolf', 3], ['r_yeti', 2], ['r_huntress', 1], ['r_shaman', 1], ['r_mammoth', 1], ['n_squire', 1],
      ['r_flashfreeze', 2], ['r_trail', 1], ['n_shatter', 2],
      ['r_icebind', 2], ['r_shatter', 1], ['n_sinkhole', 1],
    ]),
    forge: expand([['r_bulwark', 1], ['n_construct', 1], ['n_waystone', 1], ['n_gatekeeper', 1]]),
  },
  shard: {
    name: 'Glasswall', arch: 'shard', mascot: 'sh_warden',
    blurb: 'Crystal walls that hide behind each other and Bond into titans.',
    main: expand([
      ['sh_mote', 2], ['sh_sprite', 2], ['sh_sentry', 3], ['sh_splinter', 3], ['sh_facet', 3], ['sh_lancer', 3], ['sh_blade', 3], ['sh_mirror', 1], ['sh_warden', 1],
      ['sh_crystallize', 2], ['sh_polish', 1], ['n_shatter', 1], ['n_patch', 1],
      ['sh_cage', 2], ['n_stonewall', 1], ['n_recoil', 1],
    ]),
    forge: expand([['sh_colossus', 2], ['n_construct', 1], ['n_waystone', 1], ['n_gridwarden', 1]]),
  },
  dynamo: {
    name: 'Live Wire', arch: 'dynamo', mascot: 'dy_tesla',
    blurb: 'Build up Charge on your machines, then spend it all at once.',
    main: expand([
      ['dy_sparkling', 2], ['dy_battery', 2], ['dy_capacitor', 1], ['dy_coil', 3], ['dy_engineer', 2], ['dy_lineman', 3], ['dy_hound', 3], ['dy_turbine', 2], ['dy_tesla', 2], ['n_squire', 1],
      ['dy_surge', 2], ['dy_conduit', 1], ['dy_grid', 1], ['n_shatter', 1],
      ['dy_short', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['dy_core', 1], ['n_construct', 1], ['n_cinderobelisk', 1], ['n_waystone', 1]]),
  },
  tempest: {
    name: 'Skyraiders', arch: 'tempest', mascot: 'tp_hawk',
    blurb: 'Storm birds that fly over the field and hit you directly.',
    main: expand([
      ['tp_falcon', 2], ['tp_finch', 3], ['tp_sylph', 1], ['tp_petrel', 3], ['tp_rider', 2], ['tp_hawk', 3], ['tp_shrike', 3], ['tp_heron', 2], ['tp_roc', 1], ['n_squire', 1],
      ['tp_tailwind', 2], ['tp_updraft', 1], ['tp_skies', 1], ['n_shatter', 1],
      ['tp_crosswind', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['tp_aerie', 1], ['tp_gryphon', 1], ['n_construct', 1], ['n_gridwarden', 1]]),
  },
  nebula: {
    name: 'Stargazers', arch: 'nebula', mascot: 'nb_gazer',
    blurb: 'Banish cards and grow stronger from everything in the void.',
    main: expand([
      ['nb_mote', 2], ['nb_star', 2], ['nb_seer', 3], ['nb_drifter', 3], ['nb_gazer', 3], ['nb_comet', 3], ['nb_warden', 1], ['nb_witch', 1], ['nb_well', 1], ['n_squire', 2],
      ['nb_portal', 1], ['nb_recall', 1], ['n_shatter', 2], ['n_secondwind', 1],
      ['nb_lock', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['nb_constellation', 1], ['n_construct', 1], ['n_waystone', 1], ['n_eclipse', 1]]),
  },
  mirage: {
    name: 'Smoke Show', arch: 'mirage', mascot: 'mg_dancer',
    blurb: 'Tricks played from the hand with Flash, on your opponent\'s turn.',
    main: expand([
      ['mg_haze', 2], ['mg_echo', 2], ['mg_jester', 3], ['mg_veilweaver', 3], ['mg_dancer', 3], ['mg_specter', 3], ['mg_doppel', 1], ['mg_afterimage', 1], ['mg_trickster', 1], ['n_squire', 2],
      ['mg_smoke', 2], ['mg_sleight', 1], ['n_shatter', 2],
      ['mg_floor', 2], ['n_sinkhole', 1], ['n_recoil', 1],
    ]),
    forge: expand([['mg_hall', 1], ['mg_chimera', 1], ['n_construct', 1], ['n_gridwarden', 1]]),
  },
  mothkin: {
    name: 'Silkspring', arch: 'mothkin', mascot: 'mk_luna',
    blurb: 'Grubs that Ascend into cocoons, then into great moths.',
    main: expand([
      ['mk_grub', 3], ['mk_larva', 3], ['mk_firefly', 2], ['mk_cocoon', 3], ['mk_beetle', 2], ['mk_mantis', 3], ['mk_dragonfly', 2], ['mk_duskwing', 2], ['mk_luna', 2],
      ['mk_swarm', 1], ['mk_nectar', 1], ['n_shatter', 2],
      ['mk_snare', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['mk_spire', 1], ['n_construct', 1], ['n_megalith', 1], ['n_totem', 1]]),
  },
  vesper: {
    name: 'Night Court', arch: 'vesper', mascot: 'vs_countess',
    blurb: 'Drain life with every hit and spend it on power.',
    main: expand([
      ['vs_familiar', 2], ['vs_bat', 3], ['vs_swarm', 3], ['vs_thrall', 3], ['vs_chalice', 1], ['vs_courtier', 3], ['vs_stalker', 3], ['vs_gargoyle', 2], ['vs_countess', 1],
      ['vs_feast', 1], ['vs_transfuse', 2], ['n_shatter', 2],
      ['vs_coffin', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['vs_spire', 1], ['vs_lord', 1], ['n_construct', 1], ['n_cinderobelisk', 1]]),
  },
  gear: {
    name: 'Clockwork Crew', arch: 'gear', mascot: 'gw_engineer',
    blurb: 'Machines that Bond together into great engines.',
    main: expand([
      ['gw_cog', 3], ['gw_spring', 3], ['gw_tinker', 2], ['gw_bomber', 3], ['gw_drill', 3], ['gw_clock', 2], ['gw_automaton', 3], ['gw_engineer', 1], ['gw_crane', 1],
      ['gw_assembly', 2], ['gw_blueprints', 1], ['gw_oil', 1], ['n_shatter', 1],
      ['gw_jam', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['gw_cogknight', 2], ['gw_steamjack', 1], ['n_construct', 1], ['n_waystone', 1]]),
  },
  warband: {
    name: 'Goblin Warband', arch: 'warband', mascot: 'wb_banner',
    blurb: 'Every goblin that falls calls more out of the deck.',
    main: expand([
      ['wb_drummer', 3], ['wb_outrider', 3], ['wb_slinger', 2], ['wb_shaman', 2], ['wb_boar', 3], ['wb_raider', 3], ['wb_banner', 1], ['wb_captain', 2], ['wb_ogre', 1],
      ['wb_call', 3], ['wb_horn', 2], ['wb_camp', 1], ['n_shatter', 1],
      ['wb_warpath', 2], ['wb_pact', 1], ['n_sinkhole', 1],
    ]),
    forge: expand([['wb_siege', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
  corsair: {
    name: 'Saltwater Raiders', arch: 'corsair', mascot: 'cs_firstmate',
    blurb: 'Pirates who leap out of your hand mid-attack, even when discarded.',
    main: expand([
      ['cs_deckhand', 3], ['cs_parrot', 3], ['cs_gunner', 3], ['cs_bosun', 3], ['cs_monkey', 2], ['cs_stowaway', 2], ['cs_firstmate', 2], ['cs_quartermaster', 1], ['cs_kraken', 1],
      ['cs_shanty', 2], ['cs_plunder', 3], ['cs_broadside', 2], ['cs_cove', 1],
      ['cs_boarding', 2], ['n_sinkhole', 1],
    ]),
    forge: expand([['cs_maelstrom', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
  relic: {
    name: 'Undying Choir', arch: 'relic', mascot: 'rl_paladin',
    blurb: 'Fill the grave on purpose, then raise the saints back up.',
    main: expand([
      ['rl_acolyte', 3], ['rl_squire', 3], ['rl_censer', 3], ['rl_martyr', 3], ['rl_paladin', 3], ['rl_saint', 2], ['rl_phoenix', 2], ['rl_keeper', 1],
      ['rl_restore', 2], ['rl_vigil', 3], ['rl_rites', 1], ['rl_ossuary', 1],
      ['rl_rite', 2], ['rl_flame', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['rl_requiem', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
  blink: {
    name: 'Flicker Squad', arch: 'blink', mascot: 'bl_engineer',
    blurb: 'Machines that blink out of danger and teleport your blockers away.',
    main: expand([
      ['bl_courier', 2], ['bl_bot', 3], ['bl_porter', 3], ['bl_drone', 3], ['bl_anchor', 2], ['bl_jumper', 3], ['bl_engineer', 2], ['bl_sentinel', 1], ['bl_overseer', 1],
      ['bl_pad', 3], ['bl_reassemble', 2], ['bl_swap', 1], ['bl_lab', 1],
      ['bl_warp', 2], ['n_sinkhole', 1], ['n_stonewall', 1],
    ]),
    forge: expand([['bl_paradox', 2], ['n_construct', 1], ['n_waystone', 1]]),
  },
};

// Stronger lists for champions and high ranks.
export const MASTER = {
  cinder: {
    name: 'Cinder Inferno', arch: 'cinder',
    main: expand([
      ['e_whelp', 3], ['e_salamander', 2], ['e_drake', 3], ['e_egg', 3], ['e_lancer', 2], ['e_wyvern', 2], ['e_magma', 2], ['e_sovereign', 1],
      ['e_breath', 3], ['e_nest', 2], ['n_shatter', 2], ['n_crusher', 1], ['n_rekindle', 1], ['e_rift', 1], ['n_secondwind', 1],
      ['e_backdraft', 2], ['n_sinkhole', 2], ['n_prism', 1],
    ]),
    forge: expand([['e_spire', 2], ['e_colossus', 1], ['n_construct', 1], ['n_titan', 1]]),
  },
  reef: {
    name: 'Abyssal Tide', arch: 'reef',
    main: expand([
      ['t_crab', 2], ['t_eel', 3], ['t_scout', 3], ['t_serpent', 3], ['t_mira', 3], ['t_turtle', 2], ['t_kraken', 2], ['t_leviathan', 1],
      ['t_riptide', 2], ['t_divers', 3], ['t_sunken', 1], ['n_crusher', 1], ['n_dust', 1], ['n_secondwind', 1],
      ['t_whirlpool', 3], ['n_recoil', 1], ['n_nullcube', 1], ['n_chains', 1],
    ]),
    forge: expand([['t_citadel', 2], ['t_hydra', 2], ['n_titan', 1]]),
  },
  moss: {
    name: 'Old Growth', arch: 'moss',
    main: expand([
      ['g_seedling', 3], ['g_fox', 3], ['g_boar', 3], ['g_elm', 2], ['g_bear', 3], ['g_treant', 2], ['g_titan', 1],
      ['g_bloom', 3], ['g_call', 2], ['g_overgrown', 2], ['n_shatter', 2], ['n_crusher', 1], ['n_rekindle', 1],
      ['g_thorn', 3], ['n_sinkhole', 2], ['n_prism', 1],
    ]),
    forge: expand([['g_rootmother', 2], ['g_worldtree', 1], ['n_titan', 1], ['n_construct', 1]]),
  },
  brick: {
    name: 'Cathedral Works', arch: 'brick',
    main: expand([
      ['s_pebble', 3], ['s_mason', 3], ['s_cobble', 2], ['s_brute', 3], ['s_hauler', 3], ['s_granite', 2], ['s_juggernaut', 1], ['s_first', 1],
      ['s_brickforge', 3], ['s_fortify', 2], ['s_quarry', 1], ['n_shatter', 2], ['n_crusher', 1], ['n_rekindle', 1],
      ['s_avalanche', 3], ['n_sinkhole', 2], ['n_stonewall', 1],
    ]),
    forge: expand([['s_bastion', 2], ['s_cathedral', 1], ['n_construct', 2], ['n_titan', 2]]),
  },
  halo: {
    name: 'Prism Crusade', arch: 'halo',
    main: expand([
      ['l_squire', 3], ['l_archer', 2], ['l_knight', 3], ['l_cleric', 2], ['l_paladin', 3], ['l_seraph', 2], ['l_solaris', 1], ['n_wyrmling', 2],
      ['l_blade', 3], ['l_aegis', 2], ['l_vow', 2], ['l_nave', 1], ['n_crusher', 1], ['n_sweep', 1],
      ['l_glare', 2], ['n_recoil', 1], ['n_prism', 1], ['n_sinkhole', 1],
    ]),
    forge: expand([['l_choir', 2], ['l_archon', 1], ['n_titan', 1], ['n_construct', 1]]),
  },
  hex: {
    name: 'Eclipse Coven', arch: 'hex',
    main: expand([
      ['u_imp', 3], ['u_wisp', 3], ['u_shade', 3], ['u_nyx', 3], ['u_wraith', 2], ['u_lich', 2], ['u_nocthex', 1], ['n_mimic', 2],
      ['u_gravecall', 2], ['u_wither', 2], ['u_bargain', 2], ['u_hollow', 1], ['n_crusher', 1], ['n_tremor', 1],
      ['u_grudge', 2], ['n_sinkhole', 2], ['n_nullcube', 1],
    ]),
    forge: expand([['u_behemoth', 2], ['u_tyrant', 1], ['n_titan', 1], ['n_construct', 1]]),
  },
  rime: {
    name: 'Rime Eternal', arch: 'rime',
    main: expand([
      ['r_hare', 2], ['r_kit', 3], ['r_owl', 2], ['r_lynx', 2], ['r_wolf', 3], ['r_yeti', 2], ['r_huntress', 2], ['r_shaman', 2], ['r_mammoth', 1], ['r_wyrm', 1], ['r_hiemal', 1],
      ['r_flashfreeze', 2], ['r_trail', 2], ['r_tundra', 1], ['r_blizzard', 1], ['n_crusher', 1],
      ['r_icebind', 2], ['r_shatter', 2], ['n_coldsnap', 1],
    ]),
    forge: expand([['r_bulwark', 2], ['r_fenrir', 1], ['n_stormglass', 1], ['n_gatekeeper', 1], ['n_titan', 1]]),
  },
  shard: {
    name: 'Crystal Throne', arch: 'shard',
    main: expand([
      ['sh_mote', 2], ['sh_sprite', 2], ['sh_sentry', 2], ['sh_splinter', 2], ['sh_facet', 3], ['sh_lancer', 3], ['sh_blade', 3], ['sh_mirror', 2], ['sh_warden', 1], ['sh_bulwark', 1], ['sh_titan', 1], ['sh_crystara', 1],
      ['sh_crystallize', 2], ['sh_cavern', 1], ['sh_refract', 1], ['sh_polish', 1],
      ['sh_cage', 2], ['sh_resonance', 1],
    ]),
    forge: expand([['sh_colossus', 2], ['sh_kaleidrake', 1], ['n_greatwall', 1], ['n_prismforge', 1], ['n_gatekeeper', 1]]),
  },
  dynamo: {
    name: 'Overload Protocol', arch: 'dynamo',
    main: expand([
      ['dy_sparkling', 2], ['dy_battery', 3], ['dy_capacitor', 2], ['dy_coil', 3], ['dy_engineer', 2], ['dy_lineman', 2], ['dy_hound', 2], ['dy_turbine', 2], ['dy_tesla', 2], ['dy_golem', 1], ['dy_reactor', 1], ['dy_voltaros', 1],
      ['dy_surge', 2], ['dy_conduit', 1], ['dy_grid', 1], ['dy_discharge', 1],
      ['dy_short', 2], ['dy_feedback', 1],
    ]),
    forge: expand([['dy_core', 2], ['dy_mech', 1], ['n_stormglass', 1], ['n_titan', 1]]),
  },
  tempest: {
    name: 'Eye of the Storm', arch: 'tempest',
    main: expand([
      ['tp_falcon', 2], ['tp_finch', 2], ['tp_sylph', 2], ['tp_petrel', 3], ['tp_rider', 2], ['tp_hawk', 3], ['tp_shrike', 3], ['tp_heron', 2], ['tp_roc', 1], ['tp_thunderbird', 1], ['tp_zephyra', 1],
      ['tp_tailwind', 2], ['tp_updraft', 2], ['tp_skies', 1], ['tp_downburst', 1],
      ['tp_crosswind', 2], ['tp_rod', 1],
    ]),
    forge: expand([['tp_aerie', 2], ['tp_gryphon', 1], ['n_ziggurat', 1], ['n_omnicube', 1]]),
  },
  nebula: {
    name: 'Singularity', arch: 'nebula',
    main: expand([
      ['nb_mote', 2], ['nb_star', 2], ['nb_seer', 3], ['nb_drifter', 2], ['nb_gazer', 3], ['nb_comet', 3], ['nb_warden', 2], ['nb_witch', 2], ['nb_well', 1], ['nb_walker', 1], ['nb_wyrm', 1], ['nb_astraeon', 1],
      ['nb_portal', 2], ['nb_rift', 1], ['nb_supernova', 1], ['nb_recall', 1],
      ['nb_lock', 2], ['nb_fold', 1],
    ]),
    forge: expand([['nb_constellation', 2], ['nb_leviathan', 1], ['n_eclipse', 1], ['n_titan', 1]]),
  },
  mirage: {
    name: 'Grand Illusion', arch: 'mirage',
    main: expand([
      ['mg_haze', 2], ['mg_echo', 2], ['mg_jester', 2], ['mg_veilweaver', 3], ['mg_dancer', 3], ['mg_specter', 2], ['mg_trickster', 2], ['mg_doppel', 2], ['mg_afterimage', 1], ['mg_illusionist', 1], ['mg_dragon', 1], ['mg_oneira', 1], ['n_nullwisp', 1],
      ['mg_smoke', 2], ['mg_curtain', 1], ['mg_sleight', 1], ['mg_vanish', 1],
      ['mg_floor', 2], ['mg_gate', 1],
    ]),
    forge: expand([['mg_hall', 2], ['mg_chimera', 1], ['n_ziggurat', 1], ['n_omnicube', 1]]),
  },
  mothkin: {
    name: 'Silk Emperor', arch: 'mothkin',
    main: expand([
      ['mk_grub', 3], ['mk_larva', 2], ['mk_firefly', 2], ['mk_spinner', 1], ['mk_cocoon', 3], ['mk_beetle', 2], ['mk_mantis', 3], ['mk_dragonfly', 2], ['mk_duskwing', 2], ['mk_luna', 2], ['mk_matriarch', 1], ['mk_atlas', 1],
      ['mk_metamorph', 2], ['mk_canopy', 1], ['mk_swarm', 1],
      ['mk_snare', 2], ['mk_molt', 1],
    ]),
    forge: expand([['mk_spire', 2], ['mk_imago', 1], ['n_megalith', 1], ['n_gatekeeper', 1]]),
  },
  vesper: {
    name: 'Endless Night', arch: 'vesper',
    main: expand([
      ['vs_familiar', 2], ['vs_bat', 3], ['vs_swarm', 2], ['vs_thrall', 2], ['vs_chalice', 2], ['vs_courtier', 3], ['vs_stalker', 2], ['vs_gargoyle', 2], ['vs_countess', 2], ['vs_baron', 1], ['vs_elder', 1], ['vs_vesperine', 1],
      ['vs_feast', 1], ['vs_pact', 2], ['vs_moon', 1], ['vs_transfuse', 1],
      ['vs_coffin', 2], ['vs_vengeance', 1],
    ]),
    forge: expand([['vs_spire', 2], ['vs_lord', 1], ['n_eclipse', 1], ['n_titan', 1]]),
  },
  gear: {
    name: 'Perpetual Engine', arch: 'gear',
    main: expand([
      ['gw_cog', 3], ['gw_spring', 2], ['gw_tinker', 2], ['gw_bomber', 2], ['gw_drill', 3], ['gw_clock', 2], ['gw_automaton', 3], ['gw_engineer', 2], ['gw_crane', 1], ['gw_golem', 1], ['gw_orrery', 1], ['gw_artificer', 1],
      ['gw_assembly', 2], ['gw_blueprints', 1], ['gw_workshop', 1], ['gw_oil', 1],
      ['gw_jam', 2], ['gw_overhaul', 1],
    ]),
    forge: expand([['gw_cogknight', 2], ['gw_steamjack', 2], ['gw_dreadnought', 1], ['n_prismforge', 1]]),
  },
  warband: {
    name: 'Warhost of Cinders', arch: 'warband',
    main: expand([
      ['wb_drummer', 3], ['wb_outrider', 3], ['wb_slinger', 1], ['wb_shaman', 2], ['wb_boar', 2], ['wb_raider', 3], ['wb_banner', 2], ['wb_captain', 2], ['wb_ogre', 2], ['wb_warchief', 1],
      ['wb_call', 2], ['wb_horn', 2], ['wb_camp', 1], ['n_rekindle', 1], ['n_shatter', 1],
      ['wb_warpath', 2], ['wb_pact', 1], ['n_gravecall', 1],
    ]),
    forge: expand([['wb_siege', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
  corsair: {
    name: 'Dread Armada', arch: 'corsair',
    main: expand([
      ['cs_deckhand', 2], ['cs_parrot', 3], ['cs_gunner', 3], ['cs_bosun', 3], ['cs_monkey', 3], ['cs_stowaway', 2], ['cs_firstmate', 2], ['cs_quartermaster', 2], ['cs_kraken', 1], ['cs_captain', 1],
      ['cs_shanty', 2], ['cs_plunder', 2], ['cs_broadside', 2], ['cs_cove', 1],
      ['cs_boarding', 2], ['n_reinforce', 1],
    ]),
    forge: expand([['cs_maelstrom', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
  relic: {
    name: 'Eternal Reliquary', arch: 'relic',
    main: expand([
      ['rl_acolyte', 3], ['rl_squire', 3], ['rl_censer', 3], ['rl_martyr', 2], ['rl_paladin', 3], ['rl_saint', 2], ['rl_phoenix', 2], ['rl_keeper', 2], ['rl_seraphel', 1],
      ['rl_restore', 2], ['rl_vigil', 3], ['rl_rites', 1], ['rl_ossuary', 1], ['n_bonetoss', 1],
      ['rl_rite', 2], ['rl_flame', 1],
    ]),
    forge: expand([['rl_requiem', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
  blink: {
    name: 'Paradox Protocol', arch: 'blink',
    main: expand([
      ['bl_courier', 2], ['bl_bot', 3], ['bl_porter', 3], ['bl_drone', 3], ['bl_anchor', 2], ['bl_jumper', 2], ['bl_engineer', 2], ['bl_sentinel', 2], ['bl_overseer', 2], ['bl_prime', 1],
      ['bl_pad', 2], ['bl_reassemble', 2], ['bl_swap', 1], ['bl_lab', 1], ['n_wish', 1],
      ['bl_warp', 2], ['n_sinkhole', 1],
    ]),
    forge: expand([['bl_paradox', 2], ['n_prismforge', 1], ['n_titan', 1]]),
  },
};
