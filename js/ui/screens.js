// Menu screens. Each takes the app and fills #screen.
import { CARDS, DECK_MIN, DECK_MAX, FORGE_MAX } from '../engine/core.js';
import { COLLECTIBLE, ARCHES, ELEMENTS, RARITY, cardLimit } from '../data/cards.js';
import { tossChoice } from '../data/deckfill.js';
// A CPU-vs-CPU coin toss: the winner picks first or second by their deck's plan.
const coinToss = (a, b) => { const w = Math.random() < 0.5 ? 0 : 1; return tossChoice(w, w === 0 ? a : b); };
import { STARTERS, MASTER, PILES, cpuDecks, cpuList } from '../data/decks.js';
import { ORIGINALS } from '../data/set-bb.js';
import { PACKS, SPOTLIGHT, packById, PACK_COST, KIT_COST, SOLO, RANKS, STARS_PER_RANK, RIVAL_NAMES } from '../data/meta.js';
import { board, claim, claimAll, readyCounts, resets, checkMedals, record, payText, firstStepsLeft, CHAIN_CATS, MEDAL_CATS, MEDAL_PAY, TIER_PAY } from '../meta/quests.js';
import {
  owned, craft, dismantle, buyPacks, usePackTicket, buyKit, spotlightOpen, chooseStarter, activeDeck, deckProblems, canAdd, newDeckId, level, freshSave, fillDeck,
} from '../meta/save.js';
import {
  listProfiles, lastProfile, createProfile, checkPassword, deleteProfile, renameProfile, setPassword, passProblem, loadProfileSave,
  MAX_PROFILES, NAME_MAX, PASS_MIN,
} from '../meta/profiles.js';
import { withArt } from '../gfx/art.js';
import { newTourney, setResult, simulate, entrantDeck, myMatch, pendingCPU, matchesOf, roundName, stillIn, ROUND_NAMES, TOURNEY_PAY } from '../meta/tourney.js';
import { h, $, clear, press, toast, fmt } from './dom.js';
import { cardEl, detailEl } from './card.js';
import { cardFilter, pagedGrid, typeKey } from './cardfilter.js';
import { sfx } from '../audio.js';

const img = (id, cls = '') => { const el = h('img' + cls, { alt: '' }); withArt(id, (u) => { el.src = u; }, true); return el; };

// Long lists of archetypes are split by Element. Tabs for the Elements that have archetypes;
// `note(el)` adds a small count to a tab (like "2/5 cleared").
const ARCH_ELS = Object.keys(ELEMENTS).filter((el) => Object.values(ARCHES).some((a) => a.el === el));
const archesOf = (el) => Object.keys(ARCHES).filter((k) => ARCHES[k].el === el);
// The archetype a Solo path duels with (its key, unless it is an archetype's second path).
const soloArch = (k) => SOLO[k].arch || k;
function elTabs(current, pick, note = null) {
  return h('div.filters.eltabs', ARCH_ELS.map((el) => h('button', {
    class: el === current ? 'on' : '', style: { '--elc': ELEMENTS[el].color }, onclick: () => pick(el),
  }, h('i.dot'), ELEMENTS[el].name, note ? h('small', note(el)) : null)));
}
// Section tabs (like the Shop's Packs / Spotlight / Deck Kits).
function sectTabs(list, current, pick) {
  return h('div.seg.wide', list.map(([k, l]) => h('button', { class: k === current ? 'on' : '', onclick: () => pick(k) }, l)));
}
// Crystals and Fragments in the top bar.
export function updateMoney(app) {
  const old = $('#screen .topbar .money');
  if (old) old.replaceWith(money(app));
}
const money = (app) => h('div.money', h('span.cur.crys', h('i'), fmt(app.save.crystals)), h('span.cur.frag', h('i'), fmt(app.save.fragments)),
  app.save.tickets ? h('span.cur.tix', { title: 'Pack Tickets' }, h('i'), fmt(app.save.tickets)) : null);

function frame(app, { title, back = null, nav = null, noscroll = false, transparent = false }) {
  const scr = clear($('#screen'));
  scr.hidden = false;
  scr.style.background = transparent ? 'transparent' : 'rgba(14,16,34,0.93)';
  const top = h('div.topbar', back ? h('button.back', { onclick: () => { sfx('click'); back(); }, 'aria-label': 'Back' }, '‹') : null, h('div.ttl', title), money(app));
  const content = h(`div.content${noscroll ? '.noscroll' : ''}`);
  scr.append(top, content);
  if (nav) scr.append(navBar(app, nav));
  // Right-click / Escape: the back button if there is one, otherwise the tabs lead back Home.
  app.screenBack = back || (nav && nav !== 'home' ? () => app.go('home') : null);
  return content;
}

const NAV = [
  ['home', 'Home', 'M3 11l9-7 9 7v9h-6v-6H9v6H3z'],
  ['solo', 'Solo', 'M4 20V6l8-3 8 3v14l-8-3z'],
  ['duel', 'Duel', 'M5 4l7 7-2 2-7-7V4zm14 0v2l-9 9 2 2 9-9V4zM4 18l3-3 2 2-3 3H4z'],
  ['decks', 'Decks', 'M6 3h10v14H6zM9 6h10v15H9z'],
  ['shop', 'Shop', 'M4 8h16l-1 12H5zM8 8a4 4 0 018 0'],
  ['cards', 'Cards', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
];
function navBar(app, active) {
  return h('nav.nav', NAV.map(([k, label, d]) => {
    const b = h('button', { class: active === k ? 'on' : '', onclick: () => { sfx('click'); app.go(k); } });
    b.innerHTML = `<svg class="ico" viewBox="0 0 24 24" fill="${active === k ? '#ffd24a' : '#a9b2dc'}" stroke="#070816" stroke-width="1.4" stroke-linejoin="round"><path d="${d}"/></svg>`;
    b.append(h('span', label));
    if (k === 'home' && app.missionsReady()) b.append(h('span.badge', { style: { top: '2px', right: 'calc(50% - 22px)', fontSize: '9px', padding: '0 5px' } }, '!'));
    return b;
  }));
}

// ================================================================== login and first run
const LOCK_SVG = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 7V5a4 4 0 018 0v2h1v8H3V7zm2 0h4V5a2 2 0 00-4 0z" fill="#ffd24a" stroke="#070816" stroke-width="1"/></svg>';
const finePointer = () => window.matchMedia && window.matchMedia('(pointer: fine)').matches;
let fieldSeq = 0;
// A labelled text field. Returns { wrap, input }.
function field(label, attrs) {
  const id = `f${++fieldSeq}`;
  const input = h('input.search', { id, ...attrs });
  return { input, wrap: h('div.field', h('label', { for: id }, label), input) };
}

export function loginScreen(app, params = {}) {
  app.board.showcase(['e_sovereign', 'l_solaris', 't_leviathan']);
  const scr = clear($('#screen'));
  scr.hidden = false;
  scr.style.background = 'transparent';
  const profiles = listProfiles();
  const last = lastProfile();
  let mode = params.mode || (profiles.length ? 'signin' : 'create');
  let sel = profiles.find((p) => p.id === (last && last.id)) || profiles[0] || null;
  let keep = !!(sel && sel.remember);
  const panel = h('div.login-panel');
  const err = h('div.login-err', { role: 'alert', hidden: true });
  const showErr = (text) => {
    err.textContent = text || '';
    err.hidden = !text;
    if (!text) return;
    sfx('alert');
    panel.classList.remove('shake');
    void panel.offsetWidth;
    panel.classList.add('shake');
  };
  const focus = (el) => { if (el && finePointer()) requestAnimationFrame(() => el.focus()); };
  const tabs = () => h('div.seg.login-tabs', [['signin', 'Sign in'], ['create', 'New profile']].map(([k, l]) =>
    h('button', { type: 'button', class: mode === k ? 'on' : '', 'aria-pressed': String(mode === k), onclick: () => { if (mode !== k) { sfx('click'); mode = k; draw(); } } }, l)));

  const drawSignIn = () => {
    const list = h('div.plist', { role: 'listbox', 'aria-label': 'Profiles on this device' });
    for (const p of profiles) {
      const sv = loadProfileSave(p.id);
      const sub = sv.starter ? `Lv ${level(sv)} · ${RANKS[sv.ranked.tier].name} · ${sv.stats.wins} win${sv.stats.wins === 1 ? '' : 's'}` : 'New duelist';
      const row = h('button.prow', {
        type: 'button', role: 'option', 'aria-selected': String(p === sel), class: p === sel ? 'on' : '',
        onclick: () => { if (sel === p) return; sfx('click'); sel = p; keep = !!p.remember; showErr(''); draw(); },
        ondblclick: () => { if (sel === p && (!p.pass || p.remember)) submit(); },
      }, h('div.ava', img(sv.avatar || 'e_wyvern')), h('div.tx', h('b', p.name), h('span', sub)), p.pass ? h('span.lock', { title: 'Password protected', html: LOCK_SVG }) : null);
      list.append(row);
    }
    const needPass = !!(sel && sel.pass && !(sel.remember && keep));
    const pass = field('Password', { type: 'password', autocomplete: 'current-password', placeholder: `Password for ${sel.name}` });
    const submit = () => {
      if (!sel) return;
      if (needPass && !pass.input.value) { showErr('Enter your password.'); focus(pass.input); return; }
      if (needPass && !checkPassword(sel, pass.input.value)) { showErr('That password is not right. Try again.'); pass.input.select(); return; }
      app.signIn(sel, { remember: !!sel.pass && keep });
    };
    const forgot = () => {
      const who = sel;
      const close = app.modal('Forgot your password?', h('div.howto',
        h('p', 'Profiles live only in this browser, so a password cannot be recovered or reset.'),
        h('p', `If you cannot remember it, you can delete ${who.name} and start a new profile. Its cards, decks and progress will be lost.`)), [
        h('button.btn.ghost', { onclick: () => close() }, 'Keep trying'),
        h('button.btn.red', { onclick: () => { close(); deleteProfile(who.id); toast(`${who.name} was deleted.`); app.go('login'); } }, `Delete ${who.name}`),
      ]);
    };
    const form = h('form.login-form', { onsubmit: (e) => { e.preventDefault(); submit(); } },
      // Lets password managers tell which profile a saved password belongs to.
      h('input', { type: 'text', autocomplete: 'username', value: sel.name, readonly: true, hidden: true, tabindex: '-1', 'aria-hidden': 'true' }),
      needPass ? pass.wrap : null,
      sel.pass ? h('label.check', h('input', { type: 'checkbox', checked: keep, onchange: (e) => { keep = e.target.checked; if (sel.remember) draw(); } }), h('span', 'Keep me signed in on this device')) : null,
      err,
      h('button.btn.big.wide.play', { type: 'submit' }, h('span', '▶'), h('span.nm', `Play as ${sel.name}`)),
      needPass ? h('button.linkbtn', { type: 'button', onclick: forgot }, 'Forgot password?') : null);
    panel.append(h('div.login-sub', profiles.length > 1 ? 'Choose your profile' : 'Welcome back'), list, form);
    focus(needPass ? pass.input : null);
  };

  const drawCreate = () => {
    if (profiles.length >= MAX_PROFILES) {
      panel.append(h('p.login-note', `This device already holds ${MAX_PROFILES} profiles, the most it can. Sign in and delete one in Settings to make room.`));
      return;
    }
    const name = field('Duelist name', { maxlength: NAME_MAX, autocomplete: 'username', autocapitalize: 'words', spellcheck: 'false', placeholder: 'Up to 16 characters' });
    const pass = field('Password (optional)', { type: 'password', autocomplete: 'new-password', placeholder: `At least ${PASS_MIN} characters, or leave empty` });
    const pass2 = field('Type the password again', { type: 'password', autocomplete: 'new-password' });
    pass2.wrap.hidden = true;
    pass.input.addEventListener('input', () => { pass2.wrap.hidden = !pass.input.value; });
    const submit = () => {
      const bad = passProblem(pass.input.value, pass.input.value ? pass2.input.value : undefined);
      if (bad) { showErr(bad); focus(pass2.wrap.hidden ? pass.input : pass2.input); return; }
      const r = createProfile(name.input.value, pass.input.value);
      if (r.error) { showErr(r.error); focus(name.input); return; }
      app.signIn(r.profile);
    };
    panel.append(
      profiles.length ? null : h('div.login-sub', 'Create your duelist to start'),
      h('form.login-form', { onsubmit: (e) => { e.preventDefault(); submit(); } },
        name.wrap, pass.wrap, pass2.wrap,
        h('p.login-note', 'A password keeps other people who use this device out of your profile. It stays in this browser and cannot be recovered, so pick one you will remember.'),
        err,
        h('button.btn.big.wide', { type: 'submit' }, 'Create profile')));
    focus(name.input);
  };

  const draw = () => {
    clear(panel);
    err.hidden = true;
    app.screenBack = mode === 'create' && profiles.length ? () => { mode = 'signin'; draw(); } : null;
    if (profiles.length) panel.append(tabs());
    if (mode === 'signin' && sel) drawSignIn(); else drawCreate();
  };
  draw();
  scr.append(h('div.login',
    h('div.logo', 'BLOCKBOUND', h('small', 'VOXEL CARD DUELS')),
    h('div.login-col', panel, h('div.login-foot', 'Profiles and progress are saved in this browser, on this device.'))));
}

export function starterScreen(app) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Choose your first deck', back: () => app.signOut() });
  let pick = null;
  const grid = h('div.starters.originals');
  const go = h('button.btn.big.wide', { disabled: true, onclick: () => {
    chooseStarter(app.save, pick);
    app.persist();
    sfx('win');
    app.go('home', { welcome: true });
  } }, 'Take this deck');
  // A new player starts with one of the five Blockbound Originals: decks built on rules found only here.
  for (const k of ORIGINALS.filter((a) => STARTERS[a])) {
    const st = STARTERS[k], A = ARCHES[k];
    const el = h('button.starter', { onclick: () => { pick = k; sfx('click'); for (const x of grid.children) x.classList.toggle('on', x === el); go.disabled = false; go.textContent = `Take ${st.name}`; } },
      img(st.mascot), h('b', A.name),
      h('span', { style: { color: ELEMENTS[A.el].color, fontWeight: 700 } }, ELEMENTS[A.el].name),
      h('span.style', A.style || ''), h('span', A.blurb));
    grid.append(el);
  }
  c.append(h('div.wrap',
    h('p', { style: { margin: 0 } }, `Welcome to Blockbound, ${app.save.name}. Pick the deck you start with: one of the five Blockbound Originals, each built on its own rule. You can earn every other deck in Solo and from packs, and any deck can be changed later.`),
    h('div.sect', 'Blockbound Originals'), grid, go));
}

// ================================================================== home
export function homeScreen(app, params = {}) {
  app.board.showcase([app.save.avatar || 'e_wyvern']);
  const s = app.save;
  const c = frame(app, { title: `${s.name} · Lv ${level(s)}`, nav: 'home' });
  const deck = activeDeck(s);
  const R = s.ranked;
  const doneMissions = readyCounts(s).total;
  const freeTab = (k) => { const m = (app.uiMemory.duel ||= { tab: 'free', free: k }); m.tab = 'free'; m.free = k; app.go('duel'); };
  c.append(h('div.wrap',
    h('button.tile.hero', { onclick: () => app.go('duel') },
      h('div.art', img(s.avatar || 'e_wyvern')),
      h('div.tx', h('b', 'Ranked Duel'), h('span', `${RANKS[R.tier].name} · ${R.tier === RANKS.length - 1 ? `${R.stars} wins at the top` : `${R.stars}/${STARS_PER_RANK} stars`}`), h('span', 'Climb the ladder against AI rivals.')),
      h('span.go', '▶')),
    h('div.row2',
      h('button.tile', { onclick: () => app.go('solo') }, h('div.tx', h('b', 'Solo'), h('span', `${Object.keys(SOLO).length} paths of story duels with card rewards.`))),
      h('button.tile', { onclick: () => freeTab('pvc') }, h('div.tx', h('b', 'Free Duel'), h('span', 'Player vs CPU, CPU vs CPU and tournaments.')))),
    h('div.row2',
      h('button.tile', { onclick: () => freeTab('tourney') }, h('div.tx', h('b', 'Tournament'), h('span', s.tourney && !s.tourney.closed ? (s.tourney.champion != null ? 'Finished: see the champion.' : `${s.tourney.size}-player bracket in progress.`) : '8 or 16-player knockout brackets.'))),
      h('button.tile', { onclick: () => app.go('missions') }, h('div.tx', h('b', 'Missions'), h('span', 'Daily and weekly quests, tasks and medals.')), doneMissions ? h('span.badge', doneMissions) : null)),
    h('div.row2',
      h('button.tile', { onclick: () => app.go('shop') }, h('div.tx', h('b', 'Packs'), h('span', `${Math.floor(s.crystals / PACK_COST)} affordable now.`))),
      h('button.tile', { onclick: () => app.go('decks') }, h('div.tx', h('b', 'Deck'), h('span', deck ? deck.name : 'None'), h('span', deck ? `${deck.main.length} cards` : '')))),
    h('div.sect', 'Collection'),
    h('div.row2',
      h('div.stat', h('b', `${COLLECTIBLE.filter((id) => owned(s, id) > 0).length}/${COLLECTIBLE.length}`), h('span', 'cards found')),
      h('div.stat', h('b', `${s.stats.wins}-${s.stats.losses}`), h('span', 'wins and losses'))),
    h('div.row2',
      h('button.btn.ghost', { onclick: () => app.showRules() }, 'How to play'),
      h('button.btn.ghost', { onclick: () => app.go('settings') }, 'Settings')),
  ));
  if (params.welcome) {
    app.modal('Welcome, ' + s.name, h('div.howto',
      h('p', `Your ${deck.name} deck is ready, and you have ${fmt(s.crystals)} Crystals to spend on packs in the Shop.`),
      h('p', 'New to card duels? Read "How to play" first, then try the first Solo duel. It is a gentle one.')),
    [h('button.btn.ghost', { onclick: () => { app.closeModal(); app.showRules(); } }, 'How to play'), h('button.btn', { onclick: () => { app.closeModal(); app.go('solo'); } }, 'Solo')]);
  } else if (params.gift) toast(`Daily login: +${params.gift} Crystals`);
}

// ================================================================== solo
export function soloScreen(app) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Solo', nav: 'solo' });
  const s = app.save;
  const mem = (app.uiMemory.solo ||= {});
  const cleared = (arch) => SOLO[arch].stages.filter((_, i) => s.solo[`${arch}-${i}`]).length;
  // An archetype can have more than one path (a second one names its archetype in `arch`).
  const paths = (el) => archesOf(el).flatMap((a) => Object.keys(SOLO).filter((k) => soloArch(k) === a));
  // Start on the first Element with a path still to finish.
  if (!mem.el) mem.el = ARCH_ELS.find((el) => paths(el).some((a) => cleared(a) < 4)) || ARCH_ELS[0];
  const total = Object.keys(SOLO).length;
  const done = Object.keys(SOLO).filter((a) => cleared(a) === 4).length;
  const list = h('div.wrap.tight');
  const draw = () => {
    clear(list);
    list.append(elTabs(mem.el, (el) => { mem.el = el; draw(); }, (el) => `${paths(el).filter((a) => cleared(a) === 4).length}/${paths(el).length}`));
    for (const arch of paths(mem.el)) {
      const path = SOLO[arch];
      const stages = h('div.stages');
      path.stages.forEach((st, i) => {
        const key = `${arch}-${i}`;
        const won = !!s.solo[key];
        const open = i === 0 || s.solo[`${arch}-${i - 1}`];
        const next = open && !won;
        stages.append(h('button.stage', {
          class: [won ? 'done' : '', next ? 'next' : '', open ? '' : 'lock', i === 3 ? 'boss' : ''].join(' '),
          onclick: () => { if (!open) { toast('Win the duel before this one first.'); return; } stageInfo(app, arch, i); },
        }, h('span.n', i === 3 ? '★' : String(i + 1)), h('span', st.name)));
      });
      list.append(h('div.path',
        h('header', img(path.mascot), h('div.tx', h('b', path.name), h('span', `${ARCHES[soloArch(arch)].name} · ${cleared(arch)}/4 cleared`))),
        stages));
    }
  };
  draw();
  c.append(h('div.wrap',
    h('p.muted', { style: { margin: 0 } }, `Each path ends with a champion. First clears award Crystals and a card from that path. ${done} of ${total} paths finished.`),
    list));
}

function stageInfo(app, arch, i) {
  const st = SOLO[arch].stages[i];
  const key = `${arch}-${i}`;
  const first = !app.save.solo[key];
  const deckDef = (st.deck === 'master' ? MASTER : STARTERS)[soloArch(arch)];
  const rewards = first
    ? h('div.rewards', h('div.rw', 'First clear', h('b', `${st.crystals} Crystals`)), ...st.cards.map((id) => h('div.rw', 'Card', h('b', CARDS[id].name))))
    : h('div.rewards', h('div.rw', 'Replay', h('b', '30 Crystals')));
  const loaner = STARTERS[soloArch(arch)];
  const body = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } },
      h('div.tile', { style: { width: 'auto', padding: '4px', boxShadow: 'none' } }, h('div.art', img(SOLO[arch].stages[i].cards[0]))),
      h('div', h('b', { style: { fontSize: '17px' } }, `${st.title} ${st.name}`), h('div.muted', `${deckDef.name} · ${st.level[0].toUpperCase() + st.level.slice(1)}`))),
    h('p', { style: { margin: 0 } }, st.blurb),
    rewards);
  const fight = (useLoaner) => {
    app.closeModal();
    const me = useLoaner ? { name: app.save.name, main: loaner.main, forge: loaner.forge } : app.myDeck();
    if (!me) return;
    app.startDuel({
      me: { ...me, avatar: app.save.avatar },
      opp: { name: `${st.title} ${st.name}`, main: deckDef.main, forge: deckDef.forge, level: st.level, avatar: SOLO[arch].stages[i].cards[0] },
      mode: 'solo', key, stage: st,
    });
  };
  app.modal(`${SOLO[arch].name} · ${i === 3 ? 'Champion' : `Duel ${i + 1}`}`, body, [
    h('button.btn.ghost', { onclick: () => fight(true) }, `Borrow ${loaner.name}`),
    h('button.btn', { onclick: () => fight(false) }, 'My deck'),
  ]);
}

// ================================================================== duel: ranked and free
export function duelScreen(app, params = {}) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Duel', nav: 'duel' });
  const mem = (app.uiMemory.duel ||= { tab: 'ranked', free: 'pvc' });
  if (params.tab) mem.tab = params.tab;
  const wrap = h('div.wrap');
  const draw = () => {
    clear(wrap).append(sectTabs([['ranked', 'Ranked'], ['free', 'Free Duel']], mem.tab, (k) => { mem.tab = k; draw(); }));
    if (mem.tab === 'ranked') wrap.append(rankedPanel(app));
    else {
      wrap.append(
        h('div.seg.wide.sub', [['pvc', 'Player vs CPU'], ['cvc', 'CPU vs CPU'], ['tourney', 'Tournament']].map(([k, l]) => h('button', { class: k === mem.free ? 'on' : '', onclick: () => { mem.free = k; draw(); } }, l))),
        mem.free === 'pvc' ? freeDuelPanel(app) : mem.free === 'cvc' ? cpuDuelPanel(app) : tourneyPanel(app, draw));
    }
  };
  draw();
  c.append(wrap);
}

function rankedPanel(app) {
  const s = app.save;
  const R = s.ranked;
  const rank = RANKS[R.tier];
  const top = R.tier === RANKS.length - 1;
  const stars = h('div.stars', Array.from({ length: STARS_PER_RANK }, (_, i) => h('i', { class: i < R.stars ? 'on' : '' })));
  const deck = activeDeck(s);
  return h('div.rankbox',
    h('div.rankgem', { style: { background: rank.color } }, h('span', rank.name[0])),
    h('div.rankname', rank.name),
    top ? h('div.muted', `${R.stars} wins at Obsidian`) : stars,
    h('div.muted', { style: { fontSize: '12px' } }, `Best: ${RANKS[R.best].name} · ${R.wins} wins · ${R.losses} losses`),
    h('button.btn.big', { onclick: () => rankedDuel(app) }, 'Find a rival'),
    h('div.muted', { style: { fontSize: '12px', textAlign: 'center' } }, `Deck: ${deck ? deck.name : 'none'}. Rivals are AI duelists; win streaks earn extra stars in the lower ranks.`));
}

function rankedDuel(app) {
  const me = app.myDeck();
  if (!me) return;
  const R = app.save.ranked;
  const rank = RANKS[R.tier];
  // Any deck of the rank's pool, each as likely as any other (from Iron up, that includes the 60-card Piles).
  const decks = cpuDecks(rank.pool);
  const { arch, list } = decks[Math.floor(Math.random() * decks.length)];
  const deck = cpuList(arch, list);
  const name = RIVAL_NAMES[Math.floor(Math.random() * RIVAL_NAMES.length)];
  // Champion lists and Piles are always played by the Master AI.
  const level = list !== 'starter' ? 'master' : R.tier === RANKS.length - 1 || (R.tier >= 3 && Math.random() < 0.5) ? 'hard' : rank.level;
  const mascot = STARTERS[arch].mascot;
  app.startDuel({ me: { ...me, avatar: app.save.avatar }, opp: { name: `${name} (${rank.name})`, main: deck.main, forge: deck.forge, level, avatar: mascot }, mode: 'ranked' });
}

const LEVEL_OPTS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['master', 'Master']];
const segOf = (opts, cur, set, redraw) => h('div.seg', opts.map(([k, l]) => h('button', { class: k === cur ? 'on' : '', onclick: () => { set(k); redraw(); } }, l)));

// The CPU's list for `mem`: Starter, Champion, or (for a few archetypes) a 60-card Pile.
const listOf = (mem) => cpuList(mem.arch, mem.list);

// Pick a CPU deck: Element tabs, the archetypes of that Element, Starter, Champion or Pile list, AI level.
// The choice is kept in `mem` ({ el, arch, list, level }). Champion lists and Piles default to the Master AI.
function cpuPicker(mem, title = null) {
  mem.el ||= ARCH_ELS[0];
  if (!mem.arch || !ARCHES[mem.arch]) mem.arch = archesOf(mem.el)[0];
  mem.list ||= 'starter';
  mem.level ||= 'normal';
  const box = h('div.picker');
  const draw = () => {
    const d = listOf(mem);
    const lists = [['starter', 'Starter list'], ['master', 'Champion list'], ...(PILES[mem.arch] ? [['pile', '60-card Pile']] : [])];
    clear(box).append(
      title ? h('div.pk-h', h('b', title), h('span', `${d.name} · ${LEVEL_OPTS.find(([k]) => k === mem.level)[1]} AI`)) : null,
      elTabs(mem.el, (el) => { mem.el = el; if (ARCHES[mem.arch].el !== el) mem.arch = archesOf(el)[0]; draw(); }),
      h('div.filters.cf-chips', archesOf(mem.el).map((k) => h('button', { class: k === mem.arch ? 'on' : '', onclick: () => { mem.arch = k; draw(); } }, ARCHES[k].name))),
      h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        segOf(lists, PILES[mem.arch] || mem.list !== 'pile' ? mem.list : 'master', (k) => { mem.list = k; if (k !== 'starter') mem.level = 'master'; }, draw),
        segOf(LEVEL_OPTS, mem.level, (k) => { mem.level = k; }, draw)));
  };
  draw();
  return {
    el: box,
    random() { const all = Object.keys(STARTERS); mem.arch = all[Math.floor(Math.random() * all.length)]; mem.el = ARCHES[mem.arch].el; draw(); },
    deck() { const d = listOf(mem); return { name: d.name, main: d.main.slice(), forge: (d.forge || []).slice(), level: mem.level, avatar: STARTERS[mem.arch].mascot }; },
  };
}

function freeDuelPanel(app) {
  const s = app.save;
  const mem = (app.uiMemory.free ||= {});
  mem.opp ||= {};
  if (!mem.deck || !s.decks.some((d) => d.id === mem.deck)) mem.deck = s.active;
  const pick = cpuPicker(mem.opp);
  const mine = h('select.cf-select', { 'aria-label': 'Your deck', onchange: (e) => { mem.deck = e.target.value; } },
    s.decks.map((d) => h('option', { value: d.id, selected: d.id === mem.deck }, `${d.name}${deckProblems(s, d).length ? ' (not ready)' : ''}`)));
  return h('div.path',
    h('div.muted', { style: { fontSize: '12px' } }, 'Practice against any deck. Small rewards, no rank change.'),
    h('div.pk-row', h('span.cf-lbl', 'Your deck'), mine),
    h('div.pk-h', h('b', 'Opponent')),
    pick.el,
    h('div.row2',
      h('button.btn.ghost', { onclick: () => pick.random() }, 'Random opponent'),
      h('button.btn', { onclick: () => {
        const deck = s.decks.find((d) => d.id === mem.deck) || activeDeck(s);
        const probs = deckProblems(s, deck);
        if (probs.length) { toast(`${deck.name} is not ready: ${probs[0]}`, 3200); return; }
        const d = pick.deck();
        app.startDuel({ me: { name: s.name, main: deck.main.slice(), forge: deck.forge.slice(), avatar: s.avatar }, opp: { name: `${d.name} AI`, main: d.main, forge: d.forge, level: d.level, avatar: d.avatar }, mode: 'free' });
      } }, 'Duel')));
}

// CPU vs CPU: pick two decks and watch the AI play both.
function cpuDuelPanel(app) {
  const mem = (app.uiMemory.cvc ||= { a: {}, b: { el: ARCH_ELS[1] } });
  const A = cpuPicker(mem.a, 'Bottom CPU'), B = cpuPicker(mem.b, 'Top CPU');
  return h('div.path',
    h('div.muted', { style: { fontSize: '12px' } }, 'Choose two decks and watch the AI duel itself. No rewards; open the menu to stop watching.'),
    A.el, B.el,
    h('div.row2',
      h('button.btn.ghost', { onclick: () => { A.random(); B.random(); } }, 'Random matchup'),
      h('button.btn', { onclick: () => {
        const a = A.deck(), b = B.deck();
        app.startDuel({ spectate: true, mode: 'cpu', first: coinToss(a, b), me: { ...a, name: `${a.name} (${a.level})` }, opp: { ...b, name: `${b.name} (${b.level})` } });
      } }, 'Watch')));
}

// ------------------------------------------------------------------ tournaments
function tourneyPanel(app, redraw) {
  const s = app.save;
  const t = s.tourney;
  if (!t || t.closed) return tourneySetup(app, redraw);
  const box = h('div.path.tourney');
  let busy = false;
  const status = h('div.muted', { style: { fontSize: '12px' } });
  const me = t.entrants.findIndex((e) => e.me);
  const label = (i) => { const e = t.entrants[i]; return e.me ? `${e.name} (you)` : `${e.name} · ${e.deckName}`; };
  const finish = () => {
    // The title: paid once, when the player wins the final.
    const rows = [];
    if (t.champion != null && !t.paid) {
      t.paid = true;
      if (t.champion === me) {
        const p = TOURNEY_PAY[t.size];
        s.crystals += p.crystals || 0; s.tickets = (s.tickets || 0) + (p.tickets || 0);
        rows.push(['Champion', payText(p)]);
      }
      if (t.playing) for (const m of record(s, 'tourney', { size: t.size, won: t.champion === me })) rows.push([`Medal: ${m.name}`, payText(MEDAL_PAY[m.metal])]);
    }
    return rows;
  };
  const play = (m) => {
    const myDeck = app.myDeck();
    if (!myDeck) return;
    const oi = m.a === me ? m.b : m.a, o = t.entrants[oi], d = entrantDeck(o);
    app.startDuel({
      me: { ...myDeck, avatar: s.avatar }, opp: { name: `${o.name} (${o.deckName})`, main: d.main, forge: d.forge, level: o.level, avatar: o.avatar }, mode: 'tourney',
      onEnd: (res) => {
        const iWon = res.winner === 0;
        setResult(t, m, (m.a === me) === iWon ? 0 : 1);
        const rows = [];
        if (iWon) { s.crystals += TOURNEY_PAY.match.crystals; rows.push([`${roundName(t, t.rounds.indexOf(t.rounds.find((r) => r.includes(m))))} won`, payText(TOURNEY_PAY.match)]); } else rows.push(['Knocked out', 'The bracket plays on without you']);
        return [...rows, ...finish()];
      },
    });
  };
  const watch = (m) => {
    const A = t.entrants[m.a], B = t.entrants[m.b];
    app.startDuel({ spectate: true, mode: 'cpu', first: coinToss(entrantDeck(A), entrantDeck(B)),
      me: { ...entrantDeck(A), name: `${A.name} (${A.deckName})`, level: A.level, avatar: A.avatar },
      opp: { ...entrantDeck(B), name: `${B.name} (${B.deckName})`, level: B.level, avatar: B.avatar },
      onEnd: (res) => { setResult(t, m, res.winner); finish(); } });
  };
  // Simulate the CPU matches one by one, with a pause between so the screen keeps up.
  const simAll = () => {
    if (busy) return;
    const todo = pendingCPU(t);
    if (!todo.length) return;
    busy = true;
    let i = 0;
    const step = () => {
      const m = todo[i];
      status.textContent = `Simulating match ${i + 1} of ${todo.length}…`;
      setTimeout(() => {
        setResult(t, m, simulate(t, m));
        i++;
        if (i < todo.length && t.champion == null) step();
        else {
          busy = false;
          const rows = finish();
          app.persist();
          redraw();
          if (rows.length) toast(rows.map((r) => `${r[0]}: ${r[1]}`).join(' · '), 4000);
        }
      }, 30);
    };
    step();
  };
  const mine = myMatch(t);
  const cpu = pendingCPU(t);
  const champ = t.champion != null ? t.entrants[t.champion] : null;
  status.textContent = champ ? (champ.me ? 'You won the tournament!' : `${champ.name} won with ${champ.deckName}.`)
    : t.playing && !stillIn(t) ? 'You are out. Simulate or watch the rest to see who wins.'
      : `${roundName(t)}: ${matchesOf(t).filter((m) => m.w == null).length} match${matchesOf(t).filter((m) => m.w == null).length === 1 ? '' : 'es'} left.`;
  box.append(...[
    h('div.pk-h', h('b', `${t.size}-player tournament`), h('span', t.playing ? 'You are in the bracket' : 'CPU bracket')),
    status,
    champ ? h('div.champ', h('b', '🏆 ' + (champ.me ? `${champ.name} (you)` : champ.name)), h('span', champ.me ? 'Champion' : `Champion · ${champ.deckName}`)) : null,
    h('div.row2',
      mine ? h('button.btn', { onclick: () => play(mine) }, `Play your match vs ${t.entrants[mine.a === me ? mine.b : mine.a].name}`) : null,
      cpu.length ? h('button.btn.ghost', { onclick: simAll }, `Simulate ${cpu.length} CPU match${cpu.length === 1 ? '' : 'es'}`) : null),
    bracketEl(t, label, (m) => watch(m)),
    h('div.row2',
      h('button.btn.ghost.small', { onclick: () => {
        if (champ) { t.closed = true; app.persist(); redraw(); return; }
        const close = app.modal('Leave this tournament?', h('p', 'The bracket will be thrown away.'), [
          h('button.btn.ghost', { onclick: () => close() }, 'Keep it'),
          h('button.btn.red', { onclick: () => { close(); t.closed = true; app.persist(); redraw(); } }, 'Leave')]);
      } }, champ ? 'New tournament' : 'Leave tournament'))].filter(Boolean));
  return box;
}

// The bracket: one column per round. Unplayed CPU matches can be watched.
function bracketEl(t, label, watch) {
  const cols = [];
  const rounds = ROUND_NAMES[t.size];
  for (let r = 0; r < rounds.length; r++) {
    const ms = t.rounds[r] || Array.from({ length: t.size / 2 ** (r + 1) }, () => null);
    cols.push(h('div.br-col', h('div.br-h', rounds[r]), ms.map((m) => {
      if (!m) return h('div.br-m.tbd', h('span', '—'), h('span', '—'));
      const side = (i, k) => h('span', { class: `${m.w == null ? '' : m.w === k ? 'win' : 'lose'}${t.entrants[i].me ? ' me' : ''}` }, label(i));
      const cpuOnly = !t.entrants[m.a].me && !t.entrants[m.b].me;
      return h('div.br-m', side(m.a, 0), side(m.b, 1),
        m.w == null && cpuOnly && r === t.round ? h('button.btn.ghost.small', { onclick: () => watch(m) }, 'Watch') : null);
    })));
  }
  return h('div.bracket', cols);
}

function tourneySetup(app, redraw) {
  const s = app.save;
  const mem = (app.uiMemory.tsetup ||= { size: 8, playing: true, list: 'master', level: 'mix' });
  const box = h('div.path');
  const draw = () => {
    clear(box).append(
      h('div.muted', { style: { fontSize: '12px' } }, `A knockout bracket against CPU duelists. Win a match for ${payText(TOURNEY_PAY.match)}; win it all for ${payText(TOURNEY_PAY[8])} (8 players) or ${payText(TOURNEY_PAY[16])} (16 players). Or leave yourself out and watch a CPU bracket.`),
      h('div.pk-row', h('span.cf-lbl', 'Players'), segOf([[8, '8 players'], [16, '16 players']], mem.size, (k) => { mem.size = k; }, draw)),
      h('div.pk-row', h('span.cf-lbl', 'You'), segOf([[true, 'I am playing'], [false, 'CPU only']], mem.playing, (k) => { mem.playing = k; }, draw)),
      h('div.pk-row', h('span.cf-lbl', 'CPU decks'), segOf([['master', 'Champion'], ['starter', 'Starter'], ['mix', 'Mixed']], mem.list, (k) => { mem.list = k; }, draw)),
      h('div.pk-row', h('span.cf-lbl', 'CPU level'), segOf([...LEVEL_OPTS, ['mix', 'Mixed']], mem.level, (k) => { mem.level = k; }, draw)),
      h('button.btn.big.wide', { onclick: () => {
        if (mem.playing && !app.myDeck()) return;
        s.tourney = newTourney({ ...mem, me: { name: s.name, avatar: s.avatar } });
        app.persist();
        redraw();
      } }, 'Start tournament'));
  };
  draw();
  return box;
}

// ================================================================== decks
export function decksScreen(app) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Decks', nav: 'decks' });
  const s = app.save;
  const wrap = h('div.wrap');
  for (const d of s.decks) {
    const probs = deckProblems(s, d);
    const lead = [...d.main].sort((a, b) => (CARDS[b].tier || 0) - (CARDS[a].tier || 0))[0] || 'n_cubling';
    wrap.append(h('button.tile', { onclick: () => app.go('editor', { id: d.id }) },
      h('div.art', img(lead)),
      h('div.tx', h('b', d.name), h('span', `${d.main.length} cards · ${d.forge.length} in Forge`), probs.length ? h('span', { style: { color: 'var(--red)' } }, probs[0]) : h('span', { style: { color: 'var(--green)' } }, 'Ready to duel')),
      d.id === s.active ? h('span.pill', { style: { background: 'var(--gold)', color: 'var(--ink)' } }, 'Active') : null));
  }
  wrap.append(h('div.row2',
    h('button.btn.wide', { onclick: () => {
      const d = { id: newDeckId(), name: `Deck ${s.decks.length + 1}`, main: [], forge: [] };
      record(s, 'deck');
      s.decks.push(d); app.persist(); app.go('editor', { id: d.id });
    } }, 'New deck'),
    h('button.btn.ghost.wide', { onclick: () => {
      const base = activeDeck(s);
      if (!base) return;
      const d = { id: newDeckId(), name: `${base.name} copy`.slice(0, 24), main: base.main.slice(), forge: base.forge.slice() };
      record(s, 'deck');
      s.decks.push(d); app.persist(); app.go('editor', { id: d.id });
    } }, 'Copy active')));
  wrap.append(h('p.muted', { style: { fontSize: '12px', margin: 0 } }, `A deck needs ${DECK_MIN} to ${DECK_MAX} cards, with up to 3 copies of a card (1 for Legendaries and some others). Monoliths and Bond units go in the Forge, up to ${FORGE_MAX}.`));
  c.append(wrap);
}

// Deck builder. The deck shows as one scrolling row (expandable) so the card pool keeps the screen.
let deckExpanded = false;
export function editorScreen(app, { id }) {
  const s = app.save;
  const deck = s.decks.find((d) => d.id === id);
  if (!deck) { app.go('decks'); return; }
  const c = frame(app, { title: 'Edit deck', back: () => { app.persist(); app.go('decks'); }, noscroll: true });
  const name = h('input', { value: deck.name, maxlength: 24, 'aria-label': 'Deck name', oninput: () => { deck.name = name.value.slice(0, 24) || 'Deck'; app.persist(); } });
  const useBtn = h('button.btn.small', { onclick: () => { s.active = deck.id; app.persist(); toast('This is now your active deck.'); drawUse(); } });
  const drawUse = () => {
    const on = s.active === deck.id;
    useBtn.textContent = on ? 'Active' : 'Use deck';
    useBtn.className = `btn small ${on ? 'green' : ''}`;
    useBtn.disabled = on;
  };
  const menuBtn = h('button.btn.small.ghost', { 'aria-label': 'More deck options', onclick: () => openMenu() }, '•••');
  const stats = h('div.dk-stats');
  const list = h('div.decklist');
  // Preview: an EDOPro-style view of the whole deck (every copy as its own card, Main Deck and Forge
  // apart) with a panel that shows the card under the pointer. The strip is the compact view.
  const toggle = h('button.dk-toggle', { onclick: () => { deckExpanded = !deckExpanded; layout(); drawDeck(); } });
  const info = h('div.edo-info');
  let infoId = null;
  const showInfo = (cid) => {
    if (!deckExpanded || cid === infoId) return;
    infoId = cid;
    clear(info).append(detailEl(cid));
  };
  const hoverInfo = (el, cid) => el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showInfo(cid); });
  const pool = h('div.grid', { style: { '--gcw': '72px' } });
  const counts = () => { const m = {}; for (const x of [...deck.main, ...deck.forge]) m[x] = (m[x] || 0) + 1; return m; };
  const mem = (app.uiMemory.editor ||= {});
  const cf = cardFilter({
    onChange: () => drawPool(),
    owned: (cid) => owned(s, cid),
    inDeck: (cid) => deck.main.includes(cid) || deck.forge.includes(cid),
    isNew: (cid) => s.seen[cid] === false,
    defaults: { own: true },
    memory: mem,
  });
  const byType = (a, b) => typeKey(a) - typeKey(b) || CARDS[a].name.localeCompare(CARDS[b].name);
  const drawPreview = (focus) => {
    const tile = (cid, i, arr) => {
      const el = cardEl(cid, { size: 's' });
      press(el, { tap: () => { removeOne(cid); }, hold: () => app.cardDetail(cid) });
      hoverInfo(el, cid);
      if (cid === focus && arr[i + 1] !== cid) el.classList.add('pulse');
      return el;
    };
    const main = deck.main.slice().sort(byType), forge = deck.forge.slice().sort(byType);
    const n = (k) => deck.main.filter((x) => CARDS[x].kind === k).length;
    list.append(
      h('div.edo-h', h('b', 'Main Deck'), h('span.n', String(main.length)), h('span', `${n('unit')} units · ${n('spell')} spells · ${n('trap')} traps`)),
      h('div.edo-grid', main.length ? main.map(tile) : h('p.muted.dk-empty', 'Tap cards in the list to add them.')),
      h('div.edo-h', h('b', 'Forge'), h('span.n', `${forge.length}/${FORGE_MAX}`), h('span', 'Monoliths and Bond units')),
      h('div.edo-grid.forge', forge.length ? forge.map(tile) : h('p.muted.dk-empty', 'No Forge cards yet.')));
    if (focus) requestAnimationFrame(() => { const el = list.querySelector('.pulse'); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
    if (infoId == null || !CARDS[infoId]) { const first = main[0] || forge[0]; if (first) showInfo(first); else clear(info).append(h('p.muted', 'Point at a card to read it here.')); }
  };
  const drawDeck = (focus = null) => {
    clear(list);
    list.className = `decklist ${deckExpanded ? 'edo-deck' : 'strip'}`;
    const m = counts();
    const order = Object.keys(m).sort((a, b) => typeKey(a) - typeKey(b));
    if (deckExpanded) drawPreview(focus);
    else for (const cid of order) {
      const el = cardEl(cid, { size: 's', count: `×${m[cid]}` });
      press(el, { tap: () => { removeOne(cid); }, hold: () => app.cardDetail(cid) });
      list.append(el);
      if (cid === focus) {
        el.classList.add('pulse');
        requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }));
      }
    }
    if (!order.length && !deckExpanded) list.append(h('p.muted.dk-empty', 'Your deck is empty. Tap cards below to add them.'));
    toggle.textContent = deckExpanded ? 'Close preview ▴' : 'Preview ▾';
    const probs = deckProblems(s, deck);
    const nU = deck.main.filter((x) => CARDS[x].kind === 'unit').length;
    const nS = deck.main.filter((x) => CARDS[x].kind === 'spell').length;
    const nT = deck.main.filter((x) => CARDS[x].kind === 'trap').length;
    const bad = deck.main.length < DECK_MIN || deck.main.length > DECK_MAX;
    const tiers = [[1, 4], [5, 6], [7, 12]].map(([lo, hi]) => deck.main.filter((x) => CARDS[x].kind === 'unit' && CARDS[x].tier >= lo && CARDS[x].tier <= hi).length);
    clear(stats).append(
      h('b', { class: bad ? 'bad' : 'ok' }, `${deck.main.length}`), h('span', `/${DECK_MIN}–${DECK_MAX}`),
      h('span.sep', '·'), h('span', `Forge ${deck.forge.length}/${FORGE_MAX}`),
      h('span.sep', '·'), h('span', `${nU} units ${nS} spells ${nT} traps`),
      h('span.sep', '·'), h('span', { title: 'Units by Tier' }, `Tier 1–4: ${tiers[0]} · 5–6: ${tiers[1]} · 7+: ${tiers[2]}`),
      h('span.dk-note', { class: probs.length ? 'bad' : 'ok' }, probs.length ? probs[0] : 'Ready to duel'));
  };
  const removeOne = (cid) => {
    const listArr = CARDS[cid].mono ? deck.forge : deck.main;
    const i = listArr.lastIndexOf(cid);
    if (i >= 0) { listArr.splice(i, 1); sfx('set'); app.persist(); drawDeck(); afterChange(cid); }
  };
  // The card list keeps one element per card and only repaints what changed: rebuilding hundreds of
  // cards on every tap made big collections lag.
  const poolEls = new Map();
  let shown = [];
  const paint = (cid, m = counts()) => {
    const el = poolEls.get(cid);
    if (!el) return;
    const have = owned(s, cid), used = m[cid] || 0;
    const max = Math.min(have, cardLimit(cid));
    el.classList.toggle('dim', have === 0 || used >= max);
    el.classList.toggle('indeck', used > 0);
    const cnt = el.querySelector('.c-count');
    cnt.textContent = have ? `${used}/${max}` : ''; // copies in this deck / copies you can put in it
    cnt.hidden = !have;
  };
  const tileFor = (cid) => {
    let el = poolEls.get(cid);
    if (el) return el;
    el = cardEl(cid, { size: 's', count: '' });
    press(el, {
      tap: () => {
        const have = owned(s, cid), used = counts()[cid] || 0;
        if (have === 0) { app.cardDetail(cid); return; }
        if (!canAdd(s, deck, cid)) { toast(used >= cardLimit(cid) ? `Limit ${cardLimit(cid)} per deck.` : used >= have ? 'No more copies owned.' : 'That part of the deck is full.'); return; }
        (CARDS[cid].mono ? deck.forge : deck.main).push(cid);
        sfx('draw'); app.persist(); showInfo(cid); drawDeck(cid); afterChange(cid);
      },
      hold: () => app.cardDetail(cid),
    });
    hoverInfo(el, cid);
    poolEls.set(cid, el);
    return el;
  };
  // After one card goes in or out, repaint just that card unless the "in deck" filter may now hide or show it.
  const afterChange = (cid) => { if (cf.state.deck !== 'all' || cf.state.sort === 'owned') drawPool(); else paint(cid); };
  // The list is built a page at a time as it scrolls (a big collection can hold thousands of cards).
  const none = h('p.muted');
  const drawPool = () => {
    const y = poolWrap.scrollTop;
    const m = counts();
    const ids = cf.apply(COLLECTIBLE);
    cf.setCount(ids.length);
    if (ids.length !== shown.length || ids.some((x, i) => x !== shown[i])) {
      pg.set(ids, y);
      shown = ids;
    }
    none.textContent = cf.state.own ? 'No owned cards match. Try "Owned only" off to see every card.' : 'No cards match.';
    none.hidden = ids.length > 0;
    for (const cid of pg.built()) paint(cid, m);
    poolWrap.scrollTop = y;
  };
  const openMenu = () => {
    const close = app.modal(deck.name, h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      h('button.btn.wide', { disabled: s.active === deck.id, onclick: () => { s.active = deck.id; app.persist(); close(); toast('This is now your active deck.'); drawUse(); } }, s.active === deck.id ? 'Active deck' : 'Use this deck'),
      h('button.btn.ghost.wide', { onclick: () => { autoFill(s, deck); app.persist(); close(); drawDeck(); drawPool(); } }, `Auto-fill to ${DECK_MIN}`),
      h('button.btn.ghost.wide', { onclick: () => { deck.main = []; deck.forge = []; app.persist(); close(); drawDeck(); drawPool(); } }, 'Remove every card'),
      h('button.btn.red.wide', { onclick: () => {
        close();
        if (s.decks.length <= 1) { toast('Keep at least one deck.'); return; }
        const c2 = app.modal('Delete deck?', h('p', `"${deck.name}" will be removed. Your cards stay in your collection.`), [
          h('button.btn.ghost', { onclick: () => c2() }, 'Keep'),
          h('button.btn.red', { onclick: () => { c2(); s.decks = s.decks.filter((d) => d !== deck); if (s.active === deck.id) s.active = s.decks[0].id; app.persist(); app.go('decks'); } }, 'Delete')]);
      } }, 'Delete deck'),
      h('p.muted', { style: { margin: '4px 0 0', fontSize: '12px' } }, 'Tap a card below to add a copy; tap a card in your deck to take one out. Long-press any card to read it. The numbers on cards below show copies in this deck / copies you can use.')));
  };
  const poolWrap = h('div.pool', none, pool);
  const pg = pagedGrid(pool, poolWrap, (cid) => { const el = tileFor(cid); paint(cid); return el; });
  const head = h('div.dk-row', name, useBtn, menuBtn);
  const mine = h('div.mine', h('div.dk-head', h('span.sect', 'Your deck'), toggle), list);
  const side = h('div.edo-side');
  const body = h('div.edo-body');
  const split = h('div.split');
  // The same elements, arranged as the strip view or the preview (info | deck | card list).
  function layout() {
    const y = poolWrap.scrollTop;
    split.classList.toggle('edo', deckExpanded);
    clear(split);
    if (deckExpanded) { side.append(cf.el, poolWrap); clear(body).append(info, mine, side); split.append(head, stats, body); }
    else split.append(head, stats, mine, cf.el, poolWrap);
    poolWrap.scrollTop = y;
  }
  c.append(split);
  layout();
  drawUse(); drawDeck(); drawPool();
  // Keep the place in the card list across redraws and visits; crafting redraws only the lists.
  if (mem.y) requestAnimationFrame(() => { pg.fill(mem.y); poolWrap.scrollTop = mem.y; });
  poolWrap.addEventListener('scroll', () => { mem.y = poolWrap.scrollTop; }, { passive: true });
  app.onCollectionChange = () => { drawDeck(); drawPool(); };
}

// Fill a deck to the minimum with owned cards that suit what is already in it, and the Forge to 4.
function autoFill(save, deck) {
  fillDeck(save, deck, DECK_MIN);
  const forge = COLLECTIBLE.filter((id) => CARDS[id].mono && owned(save, id) > 0).sort((a, b) => (CARDS[b].arch === deck.arch) - (CARDS[a].arch === deck.arch));
  for (const id of forge) while (deck.forge.length < 4 && canAdd(save, deck, id)) deck.forge.push(id);
  if (deck.main.length < DECK_MIN) toast('Not enough cards owned to fill the deck. Open more packs!');
}

// ================================================================== shop and packs
export function shopScreen(app) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Shop', nav: 'shop' });
  const s = app.save;
  const mem = (app.uiMemory.shop ||= { tab: 'packs', el: ARCH_ELS[0] });
  const packRow = (p) => {
    const box = h('div.box', { style: { background: `linear-gradient(160deg, ${p.color[0]}, ${p.color[1]})` } }, img(p.cover));
    return h('div.pack', box,
      h('div.tx', h('b', p.name), h('span', p.blurb),
        h('div.buy',
          h('button.btn.small', { disabled: s.crystals < PACK_COST, onclick: () => buy(app, p.id, 1) }, `1 pack · ${PACK_COST}`),
          h('button.btn.small.cyan', { disabled: s.crystals < PACK_COST * 10, onclick: () => buy(app, p.id, 10) }, `10 packs · ${PACK_COST * 10}`),
          s.tickets ? h('button.btn.small.gold', { onclick: () => buy(app, p.id, 1, true) }, 'Use a Pack Ticket') : null)));
  };
  const kitTile = (arch) => {
    const st = STARTERS[arch];
    const has = s.decks.some((d) => d.kit === arch);
    return h('button.kit', {
      disabled: s.crystals < KIT_COST,
      onclick: () => {
        const close = app.modal(`${st.name} Deck Kit`, h('div.howto',
          h('p', st.blurb),
          h('p.muted', `${st.main.length} cards and ${st.forge.length} Forge cards. Copies past the deck limit turn into Fragments.${has ? ' You already have this deck, so only the cards are added.' : ''}`)), [
          h('button.btn.ghost', { onclick: () => close() }, 'Cancel'),
          h('button.btn', { onclick: () => {
            const r = buyKit(s, arch);
            close();
            if (!r) { toast('Not enough Crystals.'); return; }
            app.persist();
            sfx('rare');
            const fresh = r.got.filter((g) => g.isNew).length;
            toast(`${st.name}: ${fresh} new card${fresh === 1 ? '' : 's'}${r.deck ? ', deck added' : ''}.`);
            app.refreshScreen();
          } }, `Buy · ${KIT_COST}`),
        ]);
      },
    }, img(st.mascot), h('b', st.name), h('span', ARCHES[arch].name), has ? h('span.pill', 'Owned') : null);
  };
  const open = SPOTLIGHT.filter((p) => spotlightOpen(s, p.spotlight));
  const body = h('div.wrap.tight');
  const draw = () => {
    clear(body);
    if (mem.tab === 'packs') {
      body.append(h('p.muted', { style: { margin: 0, fontSize: '12px' } }, `Each pack holds 8 cards and costs ${PACK_COST} Crystals. The last card is Rare or better. Copies beyond the deck limit turn into Fragments for crafting.`));
      if (s.tickets) body.append(h('div.stat', h('b', `${s.tickets} Pack Ticket${s.tickets > 1 ? 's' : ''}`), h('span', 'From quests and medals. Each one opens any pack (Spotlight packs too) for free.')));
      for (const p of PACKS) body.append(packRow(p));
    } else if (mem.tab === 'spot') {
      body.append(h('p.muted', { style: { margin: 0, fontSize: '12px' } }, `Each Spotlight pack is mostly one archetype. A new one unlocks when you own any card from that archetype. ${open.length} of ${SPOTLIGHT.length} unlocked.`),
        elTabs(mem.el, (el) => { mem.el = el; draw(); }, (el) => `${open.filter((p) => ARCHES[p.spotlight].el === el).length}/${archesOf(el).length}`));
      const here = SPOTLIGHT.filter((p) => ARCHES[p.spotlight].el === mem.el);
      for (const p of here) {
        if (open.includes(p)) body.append(packRow(p));
        else body.append(h('div.pack.locked', h('div.box', img(p.cover)), h('div.tx', h('b', p.name), h('span', `Locked: own any ${ARCHES[p.spotlight].name} card to open it.`))));
      }
    } else if (mem.tab === 'kits') {
      body.append(h('p.muted', { style: { margin: 0, fontSize: '12px' } }, `Every card of an archetype's starter deck for ${KIT_COST} Crystals. The first kit of each archetype also adds the ready-made deck to your Decks.`),
        elTabs(mem.el, (el) => { mem.el = el; draw(); }, (el) => `${archesOf(el).filter((a) => s.decks.some((d) => d.kit === a)).length}/${archesOf(el).filter((a) => STARTERS[a]).length}`));
      body.append(h('div.kits', archesOf(mem.el).filter((a) => STARTERS[a]).map(kitTile)));
    } else {
      body.append(h('div.howto',
        h('ul', h('li', 'Log in each day (more for a streak).'), h('li', 'Missions: daily and weekly quests, tasks and medals (some pay Pack Tickets, a free pack each).'), h('li', 'Win Ranked duels and climb ranks.'), h('li', 'First clears in Solo.'))));
    }
  };
  const tabs = h('div');
  const drawTabs = () => { clear(tabs); tabs.append(sectTabs([['packs', 'Packs'], ['spot', 'Spotlight'], ['kits', 'Deck Kits'], ['earn', 'Crystals']], mem.tab, (k) => { mem.tab = k; drawTabs(); draw(); })); };
  drawTabs();
  draw();
  c.append(h('div.wrap', tabs, body));
}

function buy(app, packId, n, ticket = false) {
  const packs = ticket ? usePackTicket(app.save, packId) : buyPacks(app.save, packId, n);
  if (!packs) { toast(ticket ? 'No Pack Tickets left.' : 'Not enough Crystals.'); return; }
  app.persist();
  openingScreen(app, packId, packs);
}

function openingScreen(app, packId, packs) {
  const pack = packById(packId);
  const ov = h('div.opening');
  $('#app').append(ov);
  let idx = 0;
  const all = [];
  const W = window.innerWidth, H = window.innerHeight;
  const pcw = Math.floor(Math.min((W - 60) / 4, (H - 230) / 2 / 1.4, 120));
  ov.style.setProperty('--pcw', `${pcw}px`);
  const showPack = () => {
    clear(ov);
    const crate = h('div.crate', { style: { background: `linear-gradient(160deg, ${pack.color[0]}, ${pack.color[1]})`, borderRadius: '14px', border: '4px solid #070816', display: 'grid', placeItems: 'center', boxShadow: '0 6px 0 #070816' } }, img(pack.cover));
    $('img', crate).style.cssText = 'width:90%;height:90%;object-fit:contain';
    ov.append(h('div.logo', { style: { fontSize: '22px' } }, pack.name, h('small', packs.length > 1 ? `PACK ${idx + 1} OF ${packs.length}` : 'TAP TO OPEN')), crate);
    crate.addEventListener('click', () => {
      crate.classList.add('shake');
      sfx('pack');
      setTimeout(() => showCards(), 550);
    }, { once: true });
  };
  const showCards = () => {
    clear(ov);
    const cards = packs[idx];
    all.push(...cards);
    const fan = h('div.fan');
    const slots = [];
    let opened = 0;
    const done = h('button.btn.big', { hidden: true, onclick: () => next() }, idx < packs.length - 1 ? 'Next pack' : 'Done');
    const all8 = h('button.btn.ghost', { onclick: () => { slots.forEach((sl, i) => setTimeout(() => sl.reveal(), i * 90)); } }, 'Reveal all');
    cards.forEach((r) => {
      const d = CARDS[r.id];
      const cardNode = cardEl(r.id, { size: 's' });
      const slot = h('div.slot', { class: `r-${d.rarity}` }, h('div.flip', h('div.bk'), h('div.fr', cardNode, r.isNew ? h('span.newtag', 'NEW') : null)));
      slot.reveal = () => {
        if (slot.classList.contains('open')) return;
        slot.classList.add('open');
        sfx(d.rarity === 'common' ? 'reveal' : d.rarity);
        opened++;
        if (opened === cards.length) { done.hidden = false; all8.hidden = true; }
      };
      press(slot, { tap: () => { if (slot.classList.contains('open')) app.cardDetail(r.id); else slot.reveal(); }, hold: () => slot.classList.contains('open') && app.cardDetail(r.id) });
      slots.push(slot);
      fan.append(slot);
    });
    const skip = packs.length > 1 && idx < packs.length - 1 ? h('button.btn.ghost', { onclick: () => { idx = packs.length; all.length = 0; all.push(...packs.flat()); summary(); } }, 'Skip to summary') : null;
    ov.append(h('div.muted', packs.length > 1 ? `Pack ${idx + 1} of ${packs.length}` : pack.name), fan, h('div', { style: { display: 'flex', gap: '8px' } }, all8, skip, done));
  };
  const next = () => { idx++; if (idx < packs.length) showPack(); else summary(); };
  const summary = () => {
    clear(ov);
    ov._back = () => { ov.remove(); app.go('shop'); };
    const fresh = all.filter((r) => r.isNew);
    const dust = all.reduce((n, r) => n + r.dust, 0);
    const best = [...all].sort((a, b) => rankR(CARDS[b.id].rarity) - rankR(CARDS[a.id].rarity)).slice(0, 8);
    const grid = h('div.grid', { style: { '--gcw': '70px', width: 'min(92vw, 520px)' } }, best.map((r) => { const el = cardEl(r.id, { size: 's' }); if (r.isNew) el.append(h('span.newtag', 'NEW')); press(el, { tap: () => app.cardDetail(r.id) }); return el; }));
    ov.append(h('div.logo', { style: { fontSize: '22px' } }, 'Pulled', h('small', `${all.length} CARDS · ${fresh.length} NEW${dust ? ` · +${dust} FRAGMENTS` : ''}`)), grid,
      h('div', { style: { display: 'flex', gap: '8px' } },
        h('button.btn.ghost', { onclick: () => { ov.remove(); app.go('cards'); } }, 'Collection'),
        h('button.btn.big', { onclick: () => { ov.remove(); app.go('shop'); } }, 'Done')));
  };
  showPack();
}
const rankR = (r) => ({ common: 0, rare: 1, epic: 2, legendary: 3 }[r]);

// ================================================================== collection
export function cardsScreen(app) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Cards', nav: 'cards', noscroll: true });
  const s = app.save;
  const grid = h('div.grid', { style: { '--gcw': '76px' } });
  const count = h('div.muted', { style: { fontSize: '12px' } });
  const mem = (app.uiMemory.cards ||= {});
  const cf = cardFilter({ onChange: () => draw(), owned: (id) => owned(s, id), isNew: (id) => s.seen[id] === false, memory: mem });
  // With no search and no filter the list waits: there are thousands of cards. "Show all" lists them
  // anyway, a page at a time.
  const wait = h('div.cards-wait',
    h('p', 'Type a card\'s name in the search, or open Filters and pick an archetype, Element, type and more.'),
    h('button.btn.ghost', { onclick: () => { mem.all = true; mem.y = 0; draw(); } }, `Show all ${fmt(COLLECTIBLE.length)} cards`));
  const poolEl = h('div.pool', wait, grid);
  // One element per card, made when its page is first shown and kept across redraws.
  const tiles = new Map();
  let shown = null;
  const tileFor = (id) => {
    let el = tiles.get(id);
    if (!el) {
      el = cardEl(id, { size: 's', count: '', badge: 'NEW' });
      press(el, { tap: () => { s.seen[id] = true; paint(id); app.cardDetail(id, true); }, hold: () => app.cardDetail(id, true) });
      tiles.set(id, el);
    }
    paint(id);
    return el;
  };
  const paint = (id) => {
    const el = tiles.get(id), n = owned(s, id);
    el.classList.toggle('dim', n === 0);
    const cnt = el.querySelector('.c-count');
    cnt.textContent = n ? `×${n}` : ''; cnt.hidden = !n;
    el.querySelector('.c-badge').hidden = s.seen[id] !== false;
  };
  const pg = pagedGrid(grid, poolEl, tileFor);
  const draw = () => {
    const y = poolEl.scrollTop;
    const open = mem.all || cf.filtered();
    const ids = open ? cf.apply(COLLECTIBLE) : [];
    wait.hidden = open;
    grid.hidden = !open;
    if (open) cf.setCount(ids.length, COLLECTIBLE.length);
    else cf.setCount(COLLECTIBLE.length);
    if (!shown || ids.length !== shown.length || ids.some((x, i) => x !== shown[i])) {
      pg.set(ids, y);
      shown = ids;
    } else for (const id of pg.built()) paint(id);
    const have = COLLECTIBLE.filter((id) => owned(s, id) > 0).length;
    count.textContent = `${have} of ${COLLECTIBLE.length} cards found · ${fmt(s.fragments)} Fragments. Tap a card to craft or dismantle it.`;
    poolEl.scrollTop = y;
  };
  c.append(h('div.split', h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, count, cf.el), poolEl));
  draw();
  // Keep the place in the list across redraws and visits; crafting redraws only the list.
  if (mem.y) requestAnimationFrame(() => { pg.fill(mem.y); poolEl.scrollTop = mem.y; });
  poolEl.addEventListener('scroll', () => { mem.y = poolEl.scrollTop; }, { passive: true });
  app.onCollectionChange = draw;
}

// Card detail with crafting.
export function cardDetailModal(app, id, crafting = false) {
  const s = app.save;
  const d = CARDS[id];
  const r = RARITY[d.rarity];
  const n = owned(s, id);
  const body = h('div', detailEl(id), h('p.muted', { style: { marginTop: '10px', fontSize: '12px' } }, `You own ${n} of ${cardLimit(id)}. Craft: ${r.craft} Fragments. Dismantle: +${r.dust}.`));
  const footer = crafting && d.collectible !== false ? [
    h('button.btn.ghost', { disabled: n <= 0, onclick: () => { if (dismantle(s, id)) { sfx('offer'); app.persist(); toast(`+${r.dust} Fragments`); close(); app.collectionChanged(); } } }, `Dismantle +${r.dust}`),
    h('button.btn', { disabled: n >= cardLimit(id) || s.fragments < r.craft, onclick: () => { if (craft(s, id)) { sfx('rare'); app.persist(); toast(`Crafted ${d.name}`); close(); app.collectionChanged(); } } }, `Craft ${r.craft}`),
  ] : null;
  const close = app.modal(d.name, body, footer, { stack: true });
}

// ================================================================== missions and settings
// The Missions board: Daily, Weekly, Tasks (first steps and chains) and Medals. Each tab shows how
// many rewards wait on it; Claim all takes only the tab in front of you.
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const ago = (ms) => { const hh = Math.floor(ms / 3600000), mm = Math.floor((ms % 3600000) / 60000); return hh >= 24 ? `${Math.floor(hh / 24)}d ${hh % 24}h` : `${hh}h ${mm}m`; };
export function missionsScreen(app) {
  const c = frame(app, { title: 'Missions', back: () => app.go('home') });
  const s = app.save;
  const mem = (app.uiMemory.missions ||= { tab: 'daily', cat: 'all', show: 'all' });
  checkMedals(s);
  const body = h('div.wrap.tight');
  const tabs = h('div');
  const celebrate = (got) => {
    if (!got) return;
    sfx('coin');
    app.persist();
    updateMoney(app);
    toast(`+${payText(got)}`);
    for (const m of (got.medals || []).slice(0, 3)) toast(`Medal: ${m.name}`, 2600);
  };
  const row = (r, name) => h('div.mission', { class: r.claimed ? 'done' : r.ready ? 'ready' : '' },
    h('div.tx', h('b', r.def.text),
      h('div.prog', h('i', { style: { width: `${(100 * r.have) / r.goal}%` } })),
      h('span.muted', { style: { fontSize: '11px' } }, `${fmt(r.have)} / ${fmt(r.goal)} · ${payText(r.def.pay)}`)),
    h('button.btn.small', { disabled: !r.ready, onclick: () => { celebrate(claim(s, name, r.def.id)); draw(); } }, r.claimed ? 'Done' : 'Claim'));
  const claimBar = (tab, n) => h('div.claimbar',
    h('span.muted', n ? `${n} reward${n > 1 ? 's' : ''} waiting` : 'Nothing to claim yet'),
    h('button.btn.small', { disabled: !n, onclick: () => { const got = claimAll(s, tab); celebrate(got); draw(); } }, 'Claim all'));
  const draw = () => {
    const ready = readyCounts(s);
    const earned = board(s, 'medals').filter((m) => m.earned).length;
    clear(tabs).append(sectTabs([
      ['daily', `Daily${ready.daily ? ` (${ready.daily})` : ''}`], ['weekly', `Weekly${ready.weekly ? ` (${ready.weekly})` : ''}`],
      ['tasks', `Tasks${ready.tasks ? ` (${ready.tasks})` : ''}`], ['medals', `Medals ${earned}`],
    ], mem.tab, (k) => { mem.tab = k; draw(); }));
    clear(body);
    const t = resets();
    if (mem.tab === 'daily') {
      body.append(h('p.muted.small', `New daily quests in ${ago(t.day)}. Progress counts from every kind of duel.`), claimBar('daily', ready.daily));
      for (const r of board(s, 'daily')) body.append(row(r, 'daily'));
      body.append(h('div.stat', h('b', `${s.login.streak} day${s.login.streak === 1 ? '' : 's'}`), h('span', 'Login streak: each day in a row adds 20 Crystals to the login gift, up to +120.')));
    } else if (mem.tab === 'weekly') {
      body.append(h('p.muted.small', `New weekly quests in ${ago(t.week)} (every Monday).`), claimBar('weekly', ready.weekly));
      for (const r of board(s, 'weekly')) body.append(row(r, 'weekly'));
    } else if (mem.tab === 'tasks') {
      body.append(claimBar('tasks', ready.tasks));
      if (firstStepsLeft(s)) {
        body.append(h('div.sect', 'First steps'));
        for (const r of board(s, 'first')) body.append(row(r, 'first'));
      }
      const chains = board(s, 'chains');
      for (const cat of CHAIN_CATS) {
        const list = chains.filter((r) => r.def.cat === cat.id);
        if (!list.length) continue;
        body.append(h('div.sect', cat.name));
        for (const r of list) {
          const tier = r.def.tiers[Math.min(r.claimedTiers, r.def.tiers.length - 1)];
          const prev = r.claimedTiers > 0 ? r.def.tiers[r.claimedTiers - 1] : 0;
          const pct = r.maxed ? 100 : Math.max(0, Math.min(100, (100 * (r.value - prev)) / Math.max(1, tier - prev)));
          const nextPay = r.maxed ? null : { ...TIER_PAY[r.claimedTiers], crystals: Math.round((TIER_PAY[r.claimedTiers].crystals * r.def.weight) / 10) * 10 };
          body.append(h('div.mission', { class: r.maxed ? 'done' : r.ready ? 'ready' : '' },
            h('div.tiers', ROMAN.map((x, i) => h('i', { class: i < r.claimedTiers ? 'on' : i < r.reached ? 'ready' : '' }, x))),
            h('div.tx', h('b', `${r.def.name}${r.maxed ? '' : ` ${ROMAN[r.claimedTiers]}`}`), h('span', r.maxed ? 'Every tier claimed.' : r.def.text(tier)),
              h('div.prog', h('i', { style: { width: `${pct}%` } })),
              h('span.muted', { style: { fontSize: '11px' } }, r.maxed ? fmt(r.value) : `${fmt(Math.min(r.value, tier))} / ${fmt(tier)} · ${payText(nextPay)}`)),
            h('button.btn.small', { disabled: !r.ready, onclick: () => { celebrate(claim(s, 'chains', r.def.id)); draw(); } }, r.ready && r.reached - r.claimedTiers > 1 ? `Claim ${r.reached - r.claimedTiers}` : 'Claim')));
        }
      }
    } else {
      const all = board(s, 'medals');
      body.append(h('p.muted.small', 'Medals pay the moment you earn them: Bronze 150 Crystals, Silver 400, Gold 1000 and a Pack Ticket.'));
      body.append(h('div.filters.eltabs', [['all', 'All', all], ...MEDAL_CATS.map((k) => [k.id, k.name, all.filter((m) => m.def.cat === k.id)])].map(([k, l, list]) =>
        h('button', { class: mem.cat === k ? 'on' : '', onclick: () => { mem.cat = k; draw(); } }, l, h('small', `${list.filter((m) => m.earned).length}/${list.length}`)))));
      body.append(sectTabs([['all', 'All'], ['todo', 'To earn'], ['done', 'Earned']], mem.show, (k) => { mem.show = k; draw(); }));
      const grid = h('div.medals');
      for (const m of all) {
        if (mem.cat !== 'all' && m.def.cat !== mem.cat) continue;
        if (mem.show === 'todo' && m.earned) continue;
        if (mem.show === 'done' && !m.earned) continue;
        const secret = m.def.hidden && !m.earned;
        grid.append(h('div.medal', { class: `${m.def.metal} ${m.earned ? 'earned' : ''}` },
          h('i.coin'),
          h('div.tx', h('b', secret ? '???' : m.def.name), h('span', secret ? m.def.hint : m.def.desc),
            !m.earned && m.goal ? h('div.prog', h('i', { style: { width: `${(100 * m.goal[0]) / Math.max(1, m.goal[1])}%` } })) : null,
            h('span.muted', { style: { fontSize: '11px' } }, m.earned ? `Earned ${new Date(m.when).toLocaleDateString()}` : `${m.def.metal[0].toUpperCase()}${m.def.metal.slice(1)} · ${payText(MEDAL_PAY[m.def.metal])}${m.goal ? ` · ${fmt(m.goal[0])} / ${fmt(m.goal[1])}` : ''}`))));
      }
      body.append(grid);
    }
  };
  draw();
  c.append(h('div.wrap', tabs, body));
}

export function settingsScreen(app) {
  const c = frame(app, { title: 'Settings', back: () => app.go('home') });
  const st = app.save.settings;
  const seg = (key, opts) => h('div.seg', opts.map(([v, l]) => h('button', { class: st[key] === v ? 'on' : '', onclick: () => { st[key] = v; app.persist(); app.applySettings(); app.go('settings'); } }, l)));
  c.append(h('div.wrap',
    h('div.setrow', h('span', 'Sound effects'), seg('sound', [[true, 'On'], [false, 'Off']])),
    h('div.setrow', h('span', 'Music'), seg('music', [[true, 'On'], [false, 'Off']])),
    h('div.setrow', h('span', 'Vibration'), seg('haptics', [[true, 'On'], [false, 'Off']])),
    h('div.setrow', h('span', 'Animation speed'), seg('speed', [[1, '1x'], [1.6, '1.6x'], [2.5, '2.5x']])),
    h('div.setrow', h('div', h('div', 'Chain prompts'), h('div.muted', { style: { fontSize: '11px' } }, 'Smart asks when your opponent acts, and at their phase changes only for hand traps.')), seg('prompts', [['smart', 'Smart'], ['always', 'Always']])),
    h('div.sect', 'Profile'),
    accountRows(app),
    h('div.sect', 'Data'),
    h('p.muted', { style: { margin: 0, fontSize: '12px' } }, 'Profiles and progress are saved in this browser, on this device.'),
    h('div.row2',
      h('button.btn.red', { onclick: () => {
        const close = app.modal('Reset all progress?', h('p', `${app.profile.name}'s collection, decks, rank and Crystals will be erased and you will choose a starter deck again. This cannot be undone.`), [
          h('button.btn.ghost', { onclick: () => close() }, 'Cancel'),
          h('button.btn.red', { onclick: () => { close(); const name = app.save.name; app.save = freshSave(); app.save.name = name; app.persist(); app.go('starter'); } }, 'Erase progress')]);
      } }, 'Reset progress'),
      h('button.btn.red', { onclick: () => deleteProfileModal(app) }, 'Delete profile')),
    h('p.muted', { style: { fontSize: '11px', textAlign: 'center' } }, 'Blockbound is a single-player game: every opponent is played by the AI on this device.')));
}

function accountRows(app) {
  const p = app.profile;
  const name = h('input.search', { style: { width: '150px' }, value: p.name, maxlength: NAME_MAX, 'aria-label': 'Profile name', onchange: () => {
    const r = renameProfile(p.id, name.value);
    if (r.error) { toast(r.error); name.value = app.profile.name; return; }
    app.save.name = r.profile.name;
    name.value = r.profile.name;
    app.refreshProfile();
    app.persist();
    toast('Name changed.');
  } });
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    h('div.setrow',
      h('div', h('div', `Signed in as ${p.name}`), h('div.muted', { style: { fontSize: '11px' } }, p.pass ? (p.remember ? 'Password protected · kept signed in here' : 'Password protected') : 'No password')),
      h('button.btn.small.ghost', { onclick: () => { sfx('click'); app.signOut(); } }, 'Sign out')),
    h('div.setrow', h('span', 'Name'), name),
    h('div.setrow', h('span', 'Password'), h('button.btn.small.ghost', { onclick: () => passwordModal(app) }, p.pass ? 'Change' : 'Add a password')));
}

function passwordModal(app) {
  const p = app.profile;
  const cur = p.pass ? field('Current password', { type: 'password', autocomplete: 'current-password' }) : null;
  const next = field(p.pass ? 'New password' : 'Password', { type: 'password', autocomplete: 'new-password', placeholder: `At least ${PASS_MIN} characters` });
  const again = field('Type it again', { type: 'password', autocomplete: 'new-password' });
  const err = h('div.login-err', { role: 'alert', hidden: true });
  const fail = (t) => { err.textContent = t; err.hidden = false; sfx('alert'); };
  const apply = (pass) => {
    if (cur && !checkPassword(p, cur.input.value)) { fail('The current password is not right.'); return; }
    const r = setPassword(p.id, pass);
    if (r.error) { fail(r.error); return; }
    app.refreshProfile();
    close();
    toast(pass ? 'Password saved.' : 'Password removed.');
    app.go('settings');
  };
  const save = () => {
    if (!next.input.value) { fail('Enter a password.'); return; }
    const bad = passProblem(next.input.value, again.input.value);
    if (bad) { fail(bad); return; }
    apply(next.input.value);
  };
  const form = h('form.login-form', { onsubmit: (e) => { e.preventDefault(); save(); } },
    h('input', { type: 'text', autocomplete: 'username', value: p.name, readonly: true, hidden: true, tabindex: '-1', 'aria-hidden': 'true' }),
    cur && cur.wrap, next.wrap, again.wrap,
    h('p.login-note', 'Passwords stay in this browser and cannot be recovered if you forget them.'),
    err, h('button', { type: 'submit', hidden: true }));
  const close = app.modal(p.pass ? 'Change password' : 'Add a password', form, [
    p.pass ? h('button.btn.ghost', { onclick: () => apply('') }, 'Remove') : h('button.btn.ghost', { onclick: () => close() }, 'Cancel'),
    h('button.btn', { onclick: save }, 'Save'),
  ]);
  if (finePointer()) (cur || next).input.focus();
}

function deleteProfileModal(app) {
  const p = app.profile;
  const cur = p.pass ? field('Password', { type: 'password', autocomplete: 'current-password' }) : null;
  const err = h('div.login-err', { role: 'alert', hidden: true });
  const close = app.modal(`Delete ${p.name}?`, h('div.login-form',
    h('p', { style: { margin: 0 } }, 'This profile and everything in it (cards, decks, rank, Crystals) will be removed from this device. This cannot be undone.'),
    cur && cur.wrap, err), [
    h('button.btn.ghost', { onclick: () => close() }, 'Keep it'),
    h('button.btn.red', { onclick: () => {
      if (cur && !checkPassword(p, cur.input.value)) { err.textContent = 'That password is not right.'; err.hidden = false; sfx('alert'); return; }
      close();
      deleteProfile(p.id);
      app.profile = null;
      app.save = freshSave();
      toast(`${p.name} was deleted.`);
      app.go('login');
    } }, 'Delete forever'),
  ]);
}

export function rulesBody() {
  return h('div.howto',
    h('h3', 'Goal'),
    h('p', 'Both duelists start with 8000 LP and 5 cards. Bring your opponent to 0 LP to win. A duelist who has to draw from an empty deck loses. If a duel reaches turn 60, the duelist with more LP wins.'),
    h('h3', 'A turn'),
    h('ul', h('li', 'Draw until you hold 5 cards. If you already hold 5 or more, you draw none, unless none of them can be played: then your whole hand is shuffled into your deck and you draw 5. (The first player cannot attack on the first turn.)'), h('li', 'Main Phase: summon units, set Spells and Traps, activate Spells and effects.'), h('li', 'Battle Phase: each of your units may attack once.'), h('li', 'Main Phase 2, then End. Hands over 5 cards are discarded down to 5.'), h('li', 'Phase changes: you always act first in each phase. After your Draw Phase draw, and when you try to leave Main Phase 1, the Battle Phase or Main Phase 2, your opponent may first answer with a Flash, Quick or Trap effect that fits the moment. If they do, you keep playing in that phase before moving on.')),
    h('h3', 'Units'),
    h('ul', h('li', 'Normal Summon as many units as you like each turn. Units are always face-up and ready to attack: there are no positions, and units are never set face-down.'), h('li', 'Every unit has ATK and HP. HP is its health; it is shown on its label with a bar.'), h('li', 'Tier 5 and 6 units need 1 offering (a unit you control sent to the grave); Tier 7 and above need 2.')),
    h('h3', 'Battle'),
    h('ul', h('li', 'Units trade blows: each deals damage equal to its ATK to the other\'s HP.'), h('li', 'The controller of the unit with less ATK also takes the difference as damage to their LP. Equal ATK: no LP damage.'), h('li', 'Damage to HP stays until the unit leaves the field. A unit at 0 HP is destroyed. Some effects deal damage to HP or restore it.'), h('li', 'If your opponent has no units, attack them directly: they take your unit\'s ATK as damage.'), h('li', 'Replay: if the number of units on the defending side changes after an attack is declared (one is summoned, or one leaves), the attacker picks a new target, or calls the attack off and may attack later.')),
    h('h3', 'Spells and Traps'),
    h('ul', h('li', 'Spells are activated in your Main Phase. Quick Spells can also be set and used on either player\'s turn.'), h('li', 'Equip, Lasting and Terrain cards stay on the field. Each duelist has their own Terrain zone, so both players can have a Terrain in play at once; a new one replaces only your own.'), h('li', 'Traps must be set first and can be used from the next turn on, often when your opponent attacks or summons. Cards that answer a summon can answer any summon, including ones made by effects, once the summon has finished.'), h('li', 'When a card is activated the other duelist can respond. The last card activated resolves first.')),
    h('h3', 'Monoliths and Stack Summons'),
    h('p', 'Monoliths wait in your Forge (up to 20 cards), not your deck. In your Main Phase, send units you control whose Tiers add up exactly to a Monolith\'s Tier to the grave, and the Monolith is summoned. Some Monoliths ask for a certain kind of unit among the materials; generic ones take any units. Open the Forge to see which ones are ready.'),
    h('h3', 'Bond Summons'),
    h('p', 'Bond units also wait in your Forge. Each lists exact materials, like "1 Rime unit + 1 Beast". In your Main Phase, send units you control that match every listed material to the grave to summon it. Some Spells let you use cards from your hand as materials too.'),
    h('h3', 'Ascend Summons'),
    h('p', 'Some units say "Ascend: from a face-up ... unit". Summon one from your hand in place of a matching unit you control, which goes to the grave. It needs no offerings.'),
    h('p', 'A few Forge units Ascend straight from your Forge onto a matching unit you control, with no Stack or Bond needed. Some units can also be used as Stack Summon material from your grave (they are banished).'),
    h('h3', 'Rite Summons'),
    h('p', 'Rite units cannot be Normal Summoned. A Rite Spell or effect summons one by offering units from your hand or field (some let you use your grave) whose Tiers add up to the Rite unit\'s Tier or more.'),
    h('h3', 'The back row'),
    h('p', 'Some units can be put face-up in your back row, where they act like Lasting cards. A "Back Act" is used from there in your Main Phase, and a "Back Quick" answers your opponent from there like a Trap. Either can bring the unit back out onto the field.'),
    h('p', 'Units with a Scale go in your back row too. With 2 Scales there, once per turn you can summon up to 2 units from your hand and/or grave whose Tiers are between the two Scale numbers, with no offerings.'),
    h('h3', 'Forge Ambush'),
    h('p', 'Some Forge units summon themselves from your Forge when your opponent does the named thing, even on their turn. They still need their Stack or Bond materials, and each one also does something to what it answers: negates the attack or the activation, destroys or silences the summoned unit, or (Rapid Bond Sentinel) takes that unit as one of its materials. Each Forge Ambush card is limited to 1 copy per deck.'),
    h('p', 'A Stack, Bond or Ascend Summon made by an effect while a chain resolves can be answered once the chain has finished, like a Special Summon.'),
    h('h3', 'Sealed pieces'),
    h('p', 'There are five Sealed pieces: the Head, both Arms and both Legs. Hold all five in your hand at the same time and you win the duel.'),
    h('h3', 'Flash'),
    h('p', 'Cards with a Flash effect can be used from your hand when your opponent does the named thing, like summoning a unit or declaring an attack. Discard the card to use the effect. You are asked when it is possible.'),
    h('p', 'Flash and Ambush cards are often called hand traps. In Cards and the deck builder, the Effect filter finds them (Flash, Ambush, Forge Ambush, Back Quick and more).'),
    h('p', 'An Arrive effect is activated on the field, like an Act, so cards that answer "a card or effect" can answer it (Snowball Ogre destroys the unit; the effect still resolves). A unit summoned by an effect while a chain resolves activates its Arrive once the chain has finished.'),
    h('p', 'Some units have a Quick effect: while face-up on the field, they can use it once per turn when the opponent does the named thing, even on the opponent\'s turn.'),
    h('h3', 'Summoning from anywhere'),
    h('p', 'Besides Normal Summons, effects can Summon units straight from your deck, hand, grave or banished pile, and often without offerings. A unit remembers where it came from while it stays on the field (some cards care).'),
    h('ul',
      h('li', h('b', 'Ambush: '), 'like Flash, used from your hand when the opponent does the named thing, but the card is not discarded: it usually summons itself.'),
      h('li', h('b', 'Hand Act: '), 'used from your hand in your Main Phase, often to summon the card itself when a condition is met.'),
      h('li', h('b', 'Echo: '), 'used from your grave in your Main Phase. Open your Grave and tap a glowing card.'),
      h('li', h('b', 'Beyond: '), 'used while the card is banished, in your Main Phase. Banished cards are listed in the Grave viewer.'),
      h('li', h('b', 'Phase out: '), 'the unit is banished until the end of the turn, then returns to its controller\'s field (its Arrive effects happen again).'),
      h('li', h('b', 'Once per turn by name: '), 'only one copy of that card can use the effect each turn. Once per duel: only once in the whole duel.'),
      h('li', h('b', 'Negated: '), 'some summons come with their effects negated; they do nothing while the unit stays on the field.')),
    h('h3', 'Terrains'),
    h('p', 'Each duelist has their own Terrain zone, so both players can have a Terrain in play at the same time. Playing a new Terrain replaces only your own; the opponent\'s stays. Your Terrain\'s name is shown above the phase strip and the opponent\'s near the top of the screen: tap either to read it or use its effects. Many Terrains change the rules for both players: who can summon, who takes damage, what happens to the grave. Some let either player use them on their own turn. A Terrain card sits in its player\'s Terrain zone at the left end of their side of the board.'),
    h('p', 'The Terrain counts as one of its controller\'s Spells: anything that destroys, returns or banishes a Spell or Trap can hit it.'),
    h('h3', 'The board'),
    h('p', 'Each side has its units in front and its back row (Spells, Traps and back-row units) behind. On your side, the Terrain zone and your Forge are at the left end, and your deck, grave and banished pile are at the right end. The opponent\'s side is the mirror image. Tap a pile to look through it (a deck shows only its count).'),
    h('h3', 'Keywords'),
    h('ul', h('li', h('b', 'Guard: '), 'must be attacked first.'), h('li', h('b', 'Pierce: '), 'deals double damage to units\' HP in battle.'), h('li', h('b', 'Twin: '), 'attacks twice.'), h('li', h('b', 'Swift: '), 'can attack directly.'), h('li', h('b', 'Ward: '), 'your opponent\'s effects cannot target it.'), h('li', h('b', 'Sturdy: '), 'once per turn, battle cannot destroy it: it holds on with 1 HP.'), h('li', h('b', 'Drain: '), 'battle damage it deals is also gained as LP.'), h('li', h('b', 'Veil: '), 'cannot be attacked while its controller has a unit without Veil.'), h('li', h('b', 'Arrive / Fall: '), 'happens when the unit is summoned / sent from the field to the grave.')),
    h('h3', 'Freeze, Charge and Banish'),
    h('ul', h('li', h('b', 'Freeze: '), 'a Frozen unit (❄ on its label) cannot attack until the end of its controller\'s next turn.'), h('li', h('b', 'Charge: '), 'counters on a card (⚡ on its label). Effects add them and spend them; they are lost when the card leaves the field.'), h('li', h('b', 'Banish: '), 'the card leaves play for the banished pile, not the grave, so Fall effects do not happen. Banished cards are listed under the grave.')),
    h('h3', 'Materials from the grave'),
    h('p', 'Normal Summons are unlimited, so effects never need your hand for materials. Instead, some Stack and Bond effects let you use units from your grave (they are banished) or even your deck (they go to the grave), and a few units can be Stack materials from the grave on their own. For the same reason, an effect that Stack or Bond Summons on your own turn always offers more than a manual summon would: grave or deck materials, or a bonus such as a draw.'),
    h('h3', 'Battle Phase Acts'),
    h('p', 'A few Acts say "Battle Phase only". Use them from the unit\'s menu during your Battle Phase, for example to call another attacker mid-battle.'),
    h('h3', 'Free Duel and tournaments'),
    h('ul',
      h('li', h('b', 'Player vs CPU: '), 'pick any of your decks and any CPU deck (its Starter list, its Champion list or, for Wayfarer, Delver, Duskmage and Lament, a 60-card Pile) and the AI level.'),
      h('li', h('b', 'CPU vs CPU: '), 'pick two decks and watch the AI duel itself. Open the menu to stop watching.'),
      h('li', h('b', 'Tournament: '), 'an 8 or 16-player knockout bracket. Play your own matches, simulate or watch the CPU ones, or leave yourself out for a full CPU bracket. Champion brackets include the 60-card Piles. Winning matches and the title pays Crystals and Pack Tickets.'),
      h('li', h('b', 'Master AI: '), 'Champion lists and 60-card Piles are tuned decks with a full Forge, and the CPU plays them at Master level: it looks further ahead than Hard.')),
    h('h3', 'Deck editor'),
    h('p', 'Tap Preview above your deck to see it laid out in full: every copy in the Main Deck and Forge grids, with the card under your pointer shown in detail on wide screens. Tap a card there to take it out.'),
    h('h3', 'Missions and medals'),
    h('p', 'Open Missions from the menu. Daily and Weekly missions reset on their own; Tasks are steps that grow harder each time you finish one; Medals are paid as soon as you earn them (some are secret until then). Rewards are Crystals, Fragments and Pack Tickets. A Pack Ticket opens one pack of your choice in the Shop for free.'),
    h('h3', 'Who goes first'),
    h('p', 'A coin toss starts each duel. The winner chooses to go first (no draw and no attacks on turn 1) or second.'),
    h('h3', 'Controls'),
    h('ul', h('li', 'Tap a glowing card to see what it can do.'), h('li', 'Long-press any card to read it in full.'), h('li', 'Tap the Grave, Forge or banished pile on the board to look through it. A glowing Grave has an Echo or Beyond effect ready.'), h('li', 'Tap a Terrain name (yours or the opponent\'s) to read it or use it.'), h('li', 'In battle, tap your unit, then tap the enemy to attack.'), h('li', 'With a mouse, right-click (or press Escape) to cancel or go back.'), h('li', 'Tap Auto in a duel (or press A) to let the AI play for you; tap it again to take over.')));
}
