// Menu screens. Each takes the app and fills #screen.
import { CARDS } from '../engine/core.js';
import { COLLECTIBLE, ARCHES, ELEMENTS, RARITY, cardLimit } from '../data/cards.js';
import { STARTERS, MASTER } from '../data/decks.js';
import { PACKS, SPOTLIGHT, packById, PACK_COST, KIT_COST, SOLO, RANKS, STARS_PER_RANK, MISSIONS, RIVAL_NAMES } from '../data/meta.js';
import {
  owned, craft, dismantle, buyPacks, buyKit, spotlightOpen, chooseStarter, activeDeck, deckProblems, canAdd, newDeckId, claimMission, level, freshSave,
} from '../meta/save.js';
import {
  listProfiles, lastProfile, createProfile, checkPassword, deleteProfile, renameProfile, setPassword, passProblem, loadProfileSave,
  MAX_PROFILES, NAME_MAX, PASS_MIN,
} from '../meta/profiles.js';
import { withArt } from '../gfx/art.js';
import { h, $, clear, press, toast, fmt } from './dom.js';
import { cardEl, detailEl } from './card.js';
import { sfx } from '../audio.js';

const img = (id, cls = '') => { const el = h('img' + cls, { alt: '' }); withArt(id, (u) => { el.src = u; }, true); return el; };
const money = (app) => h('div.money', h('span.cur.crys', h('i'), fmt(app.save.crystals)), h('span.cur.frag', h('i'), fmt(app.save.fragments)));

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
  const c = frame(app, { title: 'Choose a starter deck', back: () => app.signOut() });
  let pick = null;
  const grid = h('div.starters');
  const go = h('button.btn.big.wide', { disabled: true, onclick: () => {
    chooseStarter(app.save, pick);
    app.persist();
    sfx('win');
    app.go('home', { welcome: true });
  } }, 'Take this deck');
  for (const [k, st] of Object.entries(STARTERS)) {
    const el = h('button.starter', { onclick: () => { pick = k; sfx('click'); for (const x of grid.children) x.classList.toggle('on', x === el); go.disabled = false; go.textContent = `Take ${st.name}`; } },
      img(st.mascot), h('b', st.name), h('span', st.blurb),
      h('span', { style: { color: ELEMENTS[ARCHES[k].el].color, fontWeight: 700 } }, ELEMENTS[ARCHES[k].el].name));
    grid.append(el);
  }
  c.append(h('div.wrap',
    h('p', { style: { margin: 0 } }, `Welcome to Blockbound, ${app.save.name}. Pick the deck you start with. You can earn the others in Solo and from packs, and every deck can be changed later.`),
    h('div.sect', 'Starter decks'), grid, go));
}

// ================================================================== home
export function homeScreen(app, params = {}) {
  app.board.showcase([app.save.avatar || 'e_wyvern']);
  const s = app.save;
  const c = frame(app, { title: `${s.name} · Lv ${level(s)}`, nav: 'home' });
  const deck = activeDeck(s);
  const R = s.ranked;
  const doneMissions = s.missions.list.filter((m) => !m.claimed && m.progress >= (MISSIONS.find((x) => x.id === m.id) || {}).goal).length;
  c.append(h('div.wrap',
    h('button.tile.hero', { onclick: () => app.go('duel') },
      h('div.art', img(s.avatar || 'e_wyvern')),
      h('div.tx', h('b', 'Ranked Duel'), h('span', `${RANKS[R.tier].name} · ${R.tier === RANKS.length - 1 ? `${R.stars} wins at the top` : `${R.stars}/${STARS_PER_RANK} stars`}`), h('span', 'Climb the ladder against AI rivals.')),
      h('span.go', '▶')),
    h('div.row2',
      h('button.tile', { onclick: () => app.go('solo') }, h('div.tx', h('b', 'Solo'), h('span', `${Object.keys(SOLO).length} paths of story duels with card rewards.`))),
      h('button.tile', { onclick: () => app.go('missions') }, h('div.tx', h('b', 'Missions'), h('span', 'Daily goals for Crystals.')), doneMissions ? h('span.badge', doneMissions) : null)),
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
  const wrap = h('div.wrap', h('p.muted', { style: { margin: 0 } }, 'Each path ends with a champion. First clears award Crystals and a card from that path.'));
  for (const [arch, path] of Object.entries(SOLO)) {
    const stages = h('div.stages');
    path.stages.forEach((st, i) => {
      const key = `${arch}-${i}`;
      const done = !!s.solo[key];
      const open = i === 0 || s.solo[`${arch}-${i - 1}`];
      const next = open && !done;
      const el = h('button.stage', {
        class: [done ? 'done' : '', next ? 'next' : '', open ? '' : 'lock', i === 3 ? 'boss' : ''].join(' '),
        onclick: () => { if (!open) { toast('Win the duel before this one first.'); return; } stageInfo(app, arch, i); },
      }, h('span.n', i === 3 ? '★' : String(i + 1)), h('span', st.name));
      stages.append(el);
    });
    const cleared = path.stages.filter((_, i) => s.solo[`${arch}-${i}`]).length;
    wrap.append(h('div.path',
      h('header', img(path.mascot), h('div.tx', h('b', path.name), h('span', `${ARCHES[arch].name} · ${cleared}/4 cleared`))),
      stages));
  }
  c.append(wrap);
}

function stageInfo(app, arch, i) {
  const st = SOLO[arch].stages[i];
  const key = `${arch}-${i}`;
  const first = !app.save.solo[key];
  const deckDef = (st.deck === 'master' ? MASTER : STARTERS)[arch];
  const rewards = first
    ? h('div.rewards', h('div.rw', 'First clear', h('b', `${st.crystals} Crystals`)), ...st.cards.map((id) => h('div.rw', 'Card', h('b', CARDS[id].name))))
    : h('div.rewards', h('div.rw', 'Replay', h('b', '30 Crystals')));
  const loaner = STARTERS[arch];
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
export function duelScreen(app) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Duel', nav: 'duel' });
  const s = app.save;
  const R = s.ranked;
  const rank = RANKS[R.tier];
  const top = R.tier === RANKS.length - 1;
  const stars = h('div.stars', Array.from({ length: STARS_PER_RANK }, (_, i) => h('i', { class: i < R.stars ? 'on' : '' })));
  const deck = activeDeck(s);
  c.append(h('div.wrap',
    h('div.rankbox',
      h('div.rankgem', { style: { background: rank.color } }, h('span', rank.name[0])),
      h('div.rankname', rank.name),
      top ? h('div.muted', `${R.stars} wins at Obsidian`) : stars,
      h('div.muted', { style: { fontSize: '12px' } }, `Best: ${RANKS[R.best].name} · ${R.wins} wins · ${R.losses} losses`),
      h('button.btn.big', { onclick: () => rankedDuel(app) }, 'Find a rival'),
      h('div.muted', { style: { fontSize: '12px', textAlign: 'center' } }, `Deck: ${deck ? deck.name : 'none'}. Rivals are AI duelists; win streaks earn extra stars in the lower ranks.`)),
    h('div.sect', 'Free duel'),
    freeDuelPanel(app)));
}

function rankedDuel(app) {
  const me = app.myDeck();
  if (!me) return;
  const R = app.save.ranked;
  const rank = RANKS[R.tier];
  const arches = Object.keys(STARTERS);
  const arch = arches[Math.floor(Math.random() * arches.length)];
  const pool = rank.pool === 'mix' ? (Math.random() < 0.5 ? STARTERS : MASTER) : rank.pool === 'master' ? MASTER : STARTERS;
  const deck = pool[arch];
  const name = RIVAL_NAMES[Math.floor(Math.random() * RIVAL_NAMES.length)];
  const level = R.tier === RANKS.length - 1 || (R.tier >= 3 && Math.random() < 0.5) ? 'hard' : rank.level;
  const mascot = STARTERS[arch].mascot;
  app.startDuel({ me: { ...me, avatar: app.save.avatar }, opp: { name: `${name} (${rank.name})`, main: deck.main, forge: deck.forge, level, avatar: mascot }, mode: 'ranked' });
}

function freeDuelPanel(app) {
  let arch = 'cinder', strong = false, level = 'normal';
  const box = h('div.path');
  const draw = () => {
    clear(box);
    const seg = (opts, cur, set) => h('div.seg', opts.map(([k, l]) => h('button', { class: k === cur ? 'on' : '', onclick: () => { set(k); draw(); } }, l)));
    box.append(
      h('div.muted', { style: { fontSize: '12px' } }, 'Practice against any deck. Small rewards, no rank change.'),
      h('div.filters', Object.entries(ARCHES).map(([k, a]) => h('button', { class: k === arch ? 'on' : '', onclick: () => { arch = k; draw(); } }, a.name))),
      h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        seg([['starter', 'Starter list'], ['master', 'Champion list']], strong ? 'master' : 'starter', (k) => { strong = k === 'master'; }),
        seg([['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], level, (k) => { level = k; })),
      h('button.btn.wide', { onclick: () => {
        const me = app.myDeck();
        if (!me) return;
        const d = (strong ? MASTER : STARTERS)[arch];
        app.startDuel({ me: { ...me, avatar: app.save.avatar }, opp: { name: `${d.name} AI`, main: d.main, forge: d.forge, level, avatar: STARTERS[arch].mascot }, mode: 'free' });
      } }, `Duel ${(strong ? MASTER : STARTERS)[arch].name}`));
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
      s.decks.push(d); app.persist(); app.go('editor', { id: d.id });
    } }, 'New deck'),
    h('button.btn.ghost.wide', { onclick: () => {
      const base = activeDeck(s);
      if (!base) return;
      const d = { id: newDeckId(), name: `${base.name} copy`.slice(0, 24), main: base.main.slice(), forge: base.forge.slice() };
      s.decks.push(d); app.persist(); app.go('editor', { id: d.id });
    } }, 'Copy active')));
  wrap.append(h('p.muted', { style: { fontSize: '12px', margin: 0 } }, 'A deck needs 30 to 40 cards, with up to 3 copies of a card (1 for Legendaries and some others). Monoliths go in the Forge, up to 10.'));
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
  const toggle = h('button.dk-toggle', { onclick: () => { deckExpanded = !deckExpanded; drawDeck(); } });
  const pool = h('div.grid', { style: { '--gcw': '72px' } });
  const filt = { kind: 'all', el: 'all', q: '', own: true };
  const search = h('input.search', { placeholder: 'Search cards', 'aria-label': 'Search cards', oninput: () => { filt.q = search.value.toLowerCase(); drawPool(); } });
  const kinds = [['all', 'All'], ['unit', 'Units'], ['spell', 'Spells'], ['trap', 'Traps'], ['mono', 'Forge']];
  const filters = h('div.filters');
  const drawFilters = () => {
    clear(filters);
    for (const [k, l] of kinds) filters.append(h('button', { class: filt.kind === k ? 'on' : '', onclick: () => { filt.kind = k; drawFilters(); drawPool(); } }, l));
    for (const [k, e] of Object.entries(ELEMENTS)) filters.append(h('button', { class: filt.el === k ? 'on' : '', style: { color: filt.el === k ? '' : e.color }, onclick: () => { filt.el = filt.el === k ? 'all' : k; drawFilters(); drawPool(); } }, e.name));
    filters.append(h('button', { class: filt.own ? 'on' : '', onclick: () => { filt.own = !filt.own; drawFilters(); drawPool(); } }, 'Owned only'));
  };
  const counts = () => { const m = {}; for (const x of [...deck.main, ...deck.forge]) m[x] = (m[x] || 0) + 1; return m; };
  const drawDeck = (focus = null) => {
    clear(list);
    list.className = `decklist ${deckExpanded ? 'open' : 'strip'}`;
    const m = counts();
    const order = Object.keys(m).sort((a, b) => sortKey(a) - sortKey(b));
    for (const cid of order) {
      const el = cardEl(cid, { size: 's', count: `×${m[cid]}` });
      press(el, { tap: () => { removeOne(cid); }, hold: () => app.cardDetail(cid) });
      list.append(el);
      if (cid === focus) {
        el.classList.add('pulse');
        requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }));
      }
    }
    if (!order.length) list.append(h('p.muted.dk-empty', 'Your deck is empty. Tap cards below to add them.'));
    toggle.textContent = deckExpanded ? 'Show less ▴' : `Show all ${order.length ? '▾' : ''}`;
    toggle.hidden = order.length < 6 && !deckExpanded;
    const probs = deckProblems(s, deck);
    const nU = deck.main.filter((x) => CARDS[x].kind === 'unit').length;
    const nS = deck.main.filter((x) => CARDS[x].kind === 'spell').length;
    const nT = deck.main.filter((x) => CARDS[x].kind === 'trap').length;
    const bad = deck.main.length < 30 || deck.main.length > 40;
    clear(stats).append(
      h('b', { class: bad ? 'bad' : 'ok' }, `${deck.main.length}`), h('span', '/30–40'),
      h('span.sep', '·'), h('span', `Forge ${deck.forge.length}/10`),
      h('span.sep', '·'), h('span', `${nU} units ${nS} spells ${nT} traps`),
      h('span.dk-note', { class: probs.length ? 'bad' : 'ok' }, probs.length ? probs[0] : 'Ready to duel'));
  };
  const removeOne = (cid) => {
    const listArr = CARDS[cid].mono ? deck.forge : deck.main;
    const i = listArr.lastIndexOf(cid);
    if (i >= 0) { listArr.splice(i, 1); sfx('set'); app.persist(); drawDeck(); drawPool(); }
  };
  const drawPool = () => {
    const y = poolWrap.scrollTop;
    clear(pool);
    const m = counts();
    const ids = COLLECTIBLE.filter((cid) => {
      const d = CARDS[cid];
      if (filt.own && owned(s, cid) === 0) return false;
      if (filt.kind === 'mono' && !d.mono) return false;
      if (filt.kind === 'unit' && (d.kind !== 'unit' || d.mono)) return false;
      if ((filt.kind === 'spell' || filt.kind === 'trap') && d.kind !== filt.kind) return false;
      if (filt.el !== 'all' && d.el !== filt.el && !(d.arch && ARCHES[d.arch].el === filt.el)) return false;
      if (filt.q && !(d.name.toLowerCase().includes(filt.q) || (d.text || '').toLowerCase().includes(filt.q) || (d.kin || '').toLowerCase().includes(filt.q))) return false;
      return true;
    }).sort((a, b) => sortKey(a) - sortKey(b));
    for (const cid of ids) {
      const have = owned(s, cid), used = m[cid] || 0;
      const max = Math.min(have, cardLimit(cid));
      // Badge: copies in this deck / copies you can put in it.
      const el = cardEl(cid, { size: 's', dim: have === 0 || used >= max, count: have ? `${used}/${max}` : null });
      if (used) el.classList.add('indeck');
      press(el, {
        tap: () => {
          if (have === 0) { app.cardDetail(cid); return; }
          if (!canAdd(s, deck, cid)) { toast(used >= cardLimit(cid) ? `Limit ${cardLimit(cid)} per deck.` : used >= have ? 'No more copies owned.' : 'That part of the deck is full.'); return; }
          (CARDS[cid].mono ? deck.forge : deck.main).push(cid);
          sfx('draw'); app.persist(); drawDeck(cid); drawPool();
        },
        hold: () => app.cardDetail(cid),
      });
      pool.append(el);
    }
    if (!ids.length) pool.append(h('p.muted', 'No cards match.'));
    poolWrap.scrollTop = y;
  };
  const openMenu = () => {
    const close = app.modal(deck.name, h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      h('button.btn.wide', { disabled: s.active === deck.id, onclick: () => { s.active = deck.id; app.persist(); close(); toast('This is now your active deck.'); drawUse(); } }, s.active === deck.id ? 'Active deck' : 'Use this deck'),
      h('button.btn.ghost.wide', { onclick: () => { autoFill(s, deck); app.persist(); close(); drawDeck(); drawPool(); } }, 'Auto-fill to 30'),
      h('button.btn.ghost.wide', { onclick: () => { deck.main = []; deck.forge = []; app.persist(); close(); drawDeck(); drawPool(); } }, 'Remove every card'),
      h('button.btn.red.wide', { onclick: () => {
        close();
        if (s.decks.length <= 1) { toast('Keep at least one deck.'); return; }
        const c2 = app.modal('Delete deck?', h('p', `"${deck.name}" will be removed. Your cards stay in your collection.`), [
          h('button.btn.ghost', { onclick: () => c2() }, 'Keep'),
          h('button.btn.red', { onclick: () => { c2(); s.decks = s.decks.filter((d) => d !== deck); if (s.active === deck.id) s.active = s.decks[0].id; app.persist(); app.go('decks'); } }, 'Delete')]);
      } }, 'Delete deck'),
      h('p.muted', { style: { margin: '4px 0 0', fontSize: '12px' } }, 'Tap a card in your deck to take one copy out. Long-press any card to read it.')));
  };
  const poolWrap = h('div.pool', pool);
  c.append(h('div.split',
    h('div.dk-row', name, useBtn, menuBtn),
    stats,
    h('div.mine', h('div.dk-head', h('span.sect', 'Your deck'), toggle), list),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, search, filters),
    poolWrap));
  drawUse(); drawFilters(); drawDeck(); drawPool();
}

function sortKey(id) {
  const d = CARDS[id];
  const k = d.kind === 'unit' ? (d.mono ? 3 : 0) : d.kind === 'spell' ? 1 : 2;
  return k * 1000 + (d.tier || 0) * 10 + (d.atk || 0) / 1000;
}

// Fill a deck to 30 with owned cards that suit what is already in it.
function autoFill(save, deck) {
  const els = {};
  for (const id of deck.main) if (CARDS[id].el) els[CARDS[id].el] = (els[CARDS[id].el] || 0) + 1;
  const favourite = Object.keys(els).sort((a, b) => els[b] - els[a])[0];
  const score = (id) => {
    const d = CARDS[id];
    let v = { common: 1, rare: 2, epic: 3, legendary: 4 }[d.rarity];
    if (favourite && (d.el === favourite || (d.arch && ARCHES[d.arch].el === favourite))) v += 5;
    if (!d.arch) v += 2;
    if (d.kind === 'unit' && d.tier <= 4) v += 1;
    return v;
  };
  const cands = COLLECTIBLE.filter((id) => owned(save, id) > 0).sort((a, b) => score(b) - score(a));
  for (const id of cands) {
    while (deck.main.length < 30 && !CARDS[id].mono && canAdd(save, deck, id)) {
      const units = deck.main.filter((x) => CARDS[x].kind === 'unit').length;
      if (CARDS[id].kind !== 'unit' && units < 15 && deck.main.length > 15) break;
      deck.main.push(id);
    }
  }
  for (const id of cands) while (CARDS[id].mono && deck.forge.length < 4 && canAdd(save, deck, id)) deck.forge.push(id);
  if (deck.main.length < 30) toast('Not enough cards owned to fill the deck. Open more packs!');
}

// ================================================================== shop and packs
export function shopScreen(app) {
  app.board.showcase(null);
  const c = frame(app, { title: 'Shop', nav: 'shop' });
  const s = app.save;
  const wrap = h('div.wrap', h('p.muted', { style: { margin: 0, fontSize: '12px' } }, `Each pack holds 8 cards and costs ${PACK_COST} Crystals. The last card is Rare or better. Copies beyond the deck limit turn into Fragments for crafting.`));
  const packRow = (p) => {
    const box = h('div.box', { style: { background: `linear-gradient(160deg, ${p.color[0]}, ${p.color[1]})` } }, img(p.cover));
    return h('div.pack', box,
      h('div.tx', h('b', p.name), h('span', p.blurb),
        h('div.buy',
          h('button.btn.small', { disabled: s.crystals < PACK_COST, onclick: () => buy(app, p.id, 1) }, `1 pack · ${PACK_COST}`),
          h('button.btn.small.cyan', { disabled: s.crystals < PACK_COST * 10, onclick: () => buy(app, p.id, 10) }, `10 packs · ${PACK_COST * 10}`))));
  };
  for (const p of PACKS) wrap.append(packRow(p));
  // Spotlight packs: one per archetype, unlocked by owning a card from it.
  const open = SPOTLIGHT.filter((p) => spotlightOpen(s, p.spotlight));
  wrap.append(h('div.sect', `Spotlight packs · ${open.length} of ${SPOTLIGHT.length} unlocked`),
    h('p.muted', { style: { margin: 0, fontSize: '12px' } }, 'Each Spotlight pack is mostly one archetype. A new one unlocks when you own any card from that archetype.'));
  for (const p of open) wrap.append(packRow(p));
  // Deck Kits: a ready-made deck.
  wrap.append(h('div.sect', 'Deck Kits'),
    h('p.muted', { style: { margin: 0, fontSize: '12px' } }, `Every card of an archetype's starter deck for ${KIT_COST} Crystals. The first kit of each archetype also adds the ready-made deck to your Decks.`));
  const kits = h('div.kits');
  for (const [arch, st] of Object.entries(STARTERS)) {
    const has = s.decks.some((d) => d.kit === arch);
    kits.append(h('button.kit', {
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
    }, img(st.mascot), h('b', st.name), h('span', ARCHES[arch].name), has ? h('span.pill', 'Owned') : null));
  }
  wrap.append(kits);
  wrap.append(h('div.sect', 'Earning Crystals'), h('div.howto',
    h('ul', h('li', 'Log in each day (more for a streak).'), h('li', 'Daily missions on the Home screen.'), h('li', 'Win Ranked duels and climb ranks.'), h('li', 'First clears in Solo.'))));
  c.append(wrap);
}

function buy(app, packId, n) {
  const packs = buyPacks(app.save, packId, n);
  if (!packs) { toast('Not enough Crystals.'); return; }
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
  const filt = { kind: 'all', el: 'all', rar: 'all', q: '' };
  const grid = h('div.grid', { style: { '--gcw': '76px' } });
  const filters = h('div.filters');
  const count = h('div.muted', { style: { fontSize: '12px' } });
  const search = h('input.search', { placeholder: 'Search', 'aria-label': 'Search cards', oninput: () => { filt.q = search.value.toLowerCase(); draw(); } });
  const drawF = () => {
    clear(filters);
    for (const [k, l] of [['all', 'All'], ['unit', 'Units'], ['spell', 'Spells'], ['trap', 'Traps'], ['mono', 'Forge']]) filters.append(h('button', { class: filt.kind === k ? 'on' : '', onclick: () => { filt.kind = k; drawF(); draw(); } }, l));
    for (const [k, r] of Object.entries(RARITY)) filters.append(h('button', { class: filt.rar === k ? 'on' : '', style: { color: filt.rar === k ? '' : r.color }, onclick: () => { filt.rar = filt.rar === k ? 'all' : k; drawF(); draw(); } }, r.name));
    for (const [k, e] of Object.entries(ELEMENTS)) filters.append(h('button', { class: filt.el === k ? 'on' : '', style: { color: filt.el === k ? '' : e.color }, onclick: () => { filt.el = filt.el === k ? 'all' : k; drawF(); draw(); } }, e.name));
  };
  const draw = () => {
    clear(grid);
    const ids = COLLECTIBLE.filter((id) => {
      const d = CARDS[id];
      if (filt.kind === 'mono' && !d.mono) return false;
      if (filt.kind === 'unit' && (d.kind !== 'unit' || d.mono)) return false;
      if ((filt.kind === 'spell' || filt.kind === 'trap') && d.kind !== filt.kind) return false;
      if (filt.rar !== 'all' && d.rarity !== filt.rar) return false;
      if (filt.el !== 'all' && d.el !== filt.el && !(d.arch && ARCHES[d.arch].el === filt.el)) return false;
      if (filt.q && !(d.name.toLowerCase().includes(filt.q) || (d.text || '').toLowerCase().includes(filt.q))) return false;
      return true;
    }).sort((a, b) => sortKey(a) - sortKey(b));
    for (const id of ids) {
      const n = owned(s, id);
      const el = cardEl(id, { size: 's', dim: n === 0, count: n ? `×${n}` : null, badge: s.seen[id] === false ? 'NEW' : null });
      press(el, { tap: () => { s.seen[id] = true; app.cardDetail(id, true); }, hold: () => app.cardDetail(id, true) });
      grid.append(el);
    }
    const have = COLLECTIBLE.filter((id) => owned(s, id) > 0).length;
    count.textContent = `${have} of ${COLLECTIBLE.length} cards found · ${fmt(s.fragments)} Fragments. Tap a card to craft or dismantle it.`;
  };
  c.append(h('div.split', h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, count, search, filters), h('div.pool', grid)));
  drawF(); draw();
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
    h('button.btn.ghost', { disabled: n <= 0, onclick: () => { if (dismantle(s, id)) { sfx('offer'); app.persist(); toast(`+${r.dust} Fragments`); close(); app.refreshScreen(); } } }, `Dismantle +${r.dust}`),
    h('button.btn', { disabled: n >= cardLimit(id) || s.fragments < r.craft, onclick: () => { if (craft(s, id)) { sfx('rare'); app.persist(); toast(`Crafted ${d.name}`); close(); app.refreshScreen(); } } }, `Craft ${r.craft}`),
  ] : null;
  const close = app.modal(d.name, body, footer, { stack: true });
}

// ================================================================== missions and settings
export function missionsScreen(app) {
  const c = frame(app, { title: 'Missions', back: () => app.go('home') });
  const s = app.save;
  const wrap = h('div.wrap', h('p.muted', { style: { margin: 0, fontSize: '12px' } }, 'Three new missions every day. Progress counts from every kind of duel.'));
  for (const m of s.missions.list) {
    const def = MISSIONS.find((x) => x.id === m.id);
    if (!def) continue;
    const ready = m.progress >= def.goal && !m.claimed;
    wrap.append(h('div.mission', { class: m.claimed ? 'done' : '' },
      h('div.tx', h('b', def.text), h('div.prog', h('i', { style: { width: `${(100 * m.progress) / def.goal}%` } })), h('span.muted', { style: { fontSize: '11px' } }, `${fmt(m.progress)} / ${fmt(def.goal)}`)),
      h('button.btn.small', { disabled: !ready, onclick: () => { const got = claimMission(s, m.id); if (got) { sfx('coin'); app.persist(); toast(`+${got} Crystals`); app.go('missions'); } } }, m.claimed ? 'Done' : `+${def.reward}`)));
  }
  wrap.append(h('div.sect', 'Login streak'), h('div.stat', h('b', `${s.login.streak} day${s.login.streak === 1 ? '' : 's'}`), h('span', 'Each day in a row adds 20 Crystals to the login gift, up to +120.')));
  c.append(wrap);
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
    h('div.setrow', h('div', h('div', 'Chain prompts'), h('div.muted', { style: { fontSize: '11px' } }, 'Smart asks only when your opponent acts.')), seg('prompts', [['smart', 'Smart'], ['always', 'Always']])),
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
    h('p', 'Both duelists start with 8000 LP. Bring your opponent to 0 LP to win. A duelist who has to draw from an empty deck loses.'),
    h('h3', 'A turn'),
    h('ul', h('li', 'Draw a card. (The first player skips this, and cannot attack on the first turn.)'), h('li', 'Main Phase: summon, set cards, activate Spells and effects.'), h('li', 'Battle Phase: each unit in Attack Position may attack once.'), h('li', 'Main Phase 2, then End. Hands over 7 cards are discarded down to 7.')),
    h('h3', 'Units'),
    h('ul', h('li', 'Once per turn you may Summon a unit face-up in Attack Position, or Set it face-down in Defense Position.'), h('li', 'Tier 5 and 6 units need 1 offering (a unit you control sent to the grave); Tier 7 and above need 2.'), h('li', 'You can switch a unit\'s position once per turn, but not on the turn it arrived. Flip a set unit face-up with a Flip Summon.')),
    h('h3', 'Battle'),
    h('ul', h('li', 'ATK against ATK: the weaker unit is destroyed and its controller takes the difference as damage. A tie destroys both.'), h('li', 'ATK against DEF: if ATK is higher the defender is destroyed with no damage; if lower, the attacker\'s controller takes the difference.'), h('li', 'If your opponent has no units, attack them directly.')),
    h('h3', 'Spells and Traps'),
    h('ul', h('li', 'Spells are activated in your Main Phase. Quick Spells can also be set and used on either player\'s turn.'), h('li', 'Equip, Lasting and Terrain cards stay on the field. Only one Terrain can be in play; a new one replaces it.'), h('li', 'Traps must be set first and can be used from the next turn on, often when your opponent attacks or summons.'), h('li', 'When a card is activated the other duelist can respond. The last card activated resolves first.')),
    h('h3', 'Monoliths and Stack Summons'),
    h('p', 'Monoliths wait in your Forge, not your deck. In your Main Phase, send units you control whose Tiers add up exactly to a Monolith\'s Tier to the grave, and the Monolith is summoned. Some Monoliths ask for a certain kind of unit among the materials; generic ones take any units. Open the Forge to see which ones are ready.'),
    h('h3', 'Bond Summons'),
    h('p', 'Bond units also wait in your Forge. Each lists exact materials, like "1 Rime unit + 1 Beast". In your Main Phase, send units you control that match every listed material to the grave to summon it. Some Spells let you use cards from your hand as materials too.'),
    h('h3', 'Ascend Summons'),
    h('p', 'Some units say "Ascend: from a face-up ... unit". Summon one from your hand in place of a matching unit you control, which goes to the grave. It does not use your Normal Summon and needs no offerings, so you can Ascend and still Normal Summon in the same turn.'),
    h('h3', 'Flash'),
    h('p', 'Cards with a Flash effect can be used from your hand when your opponent does the named thing, like summoning a unit or declaring an attack. Discard the card to use the effect. You are asked when it is possible.'),
    h('h3', 'Summoning from anywhere'),
    h('p', 'Besides the Normal Summon, effects can Summon units straight from your deck, hand, grave or banished pile. These do not use your Normal Summon, and a unit remembers where it came from while it stays on the field (some cards care).'),
    h('ul',
      h('li', h('b', 'Ambush: '), 'like Flash, used from your hand when the opponent does the named thing, but the card is not discarded: it usually summons itself.'),
      h('li', h('b', 'Hand Act: '), 'used from your hand in your Main Phase, often to summon the card itself when a condition is met.'),
      h('li', h('b', 'Echo: '), 'used from your grave in your Main Phase. Open your Grave and tap a glowing card.'),
      h('li', h('b', 'Beyond: '), 'used while the card is banished, in your Main Phase. Banished cards are listed in the Grave viewer.'),
      h('li', h('b', 'Phase out: '), 'the unit is banished until the end of the turn, then returns to its controller\'s field (its Arrive effects happen again).'),
      h('li', h('b', 'Once per turn by name: '), 'only one copy of that card can use the effect each turn. Once per duel: only once in the whole duel.'),
      h('li', h('b', 'Negated: '), 'some summons come with their effects negated; they do nothing while the unit stays on the field.')),
    h('h3', 'Terrains'),
    h('p', 'One Terrain is in play at a time, shared by both duelists; its name is shown above the phase strip. Tap it to read it or use its effects. Many Terrains change the rules for both players: who can summon, who takes damage, what happens to the grave. Some let either player use them on their own turn.'),
    h('h3', 'Keywords'),
    h('ul', h('li', h('b', 'Guard: '), 'must be attacked first.'), h('li', h('b', 'Pierce: '), 'deals damage through Defense.'), h('li', h('b', 'Twin: '), 'attacks twice.'), h('li', h('b', 'Swift: '), 'can attack directly.'), h('li', h('b', 'Ward: '), 'your opponent\'s effects cannot target it.'), h('li', h('b', 'Sturdy: '), 'survives one battle each turn.'), h('li', h('b', 'Drain: '), 'battle damage it deals is also gained as LP.'), h('li', h('b', 'Veil: '), 'cannot be attacked while its controller has a unit without Veil.'), h('li', h('b', 'Arrive / Fall / Flip: '), 'happens when the unit is summoned / sent from the field to the grave / turned face-up.')),
    h('h3', 'Freeze, Charge and Banish'),
    h('ul', h('li', h('b', 'Freeze: '), 'a Frozen unit (❄ on its label) cannot attack or change position until the end of its controller\'s next turn.'), h('li', h('b', 'Charge: '), 'counters on a card (⚡ on its label). Effects add them and spend them; they are lost when the card leaves the field.'), h('li', h('b', 'Banish: '), 'the card leaves play for the banished pile, not the grave, so Fall effects do not happen. Banished cards are listed under the grave.')),
    h('h3', 'Who goes first'),
    h('p', 'A coin toss starts each duel. The winner chooses to go first (no draw and no attacks on turn 1) or second.'),
    h('h3', 'Controls'),
    h('ul', h('li', 'Tap a glowing card to see what it can do.'), h('li', 'Long-press any card to read it in full.'), h('li', 'Tap the Grave and Forge counters to look through them. A glowing Grave has an Echo or Beyond effect ready.'), h('li', 'Tap the Terrain name to read the Terrain or use it.'), h('li', 'In battle, tap your unit, then tap the enemy to attack.'), h('li', 'With a mouse, right-click (or press Escape) to cancel or go back.'), h('li', 'Tap Auto in a duel (or press A) to let the AI play for you; tap it again to take over.')));
}
