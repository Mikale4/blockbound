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
};
