// The duel screen: HUD, the human player's controls, and playback of duel events.
import { CARDS, createDuel, atkOf, hpOf, maxHpOf, unitsOf, stackValid, bondValid, isFrozen, offeringsFor, LP_START, beaconTop, blightOf, stackKind, slotLocked } from '../engine/core.js';
import { duel as duelLoop } from '../engine/rules.js';
import { runAsync } from '../engine/runner.js';
import { makeAI } from '../engine/ai.js';
import { deckPlan, tossChoice } from '../data/deckfill.js';
import { withArt } from '../gfx/art.js';
import { h, $, clear, press, toast, sleep } from './dom.js';
import { cardEl, detailEl } from './card.js';
import { sfx } from '../audio.js';

const stackLabel = (d) => ({ rank: 'Rank Stack', tune: 'Tune Summon' })[stackKind(d)] || 'Stack Summon';

const PHASES = [['draw', 'DR'], ['main1', 'M1'], ['battle', 'BP'], ['main2', 'M2'], ['end', 'EP']];

export class DuelScreen {
  constructor(app) {
    this.app = app;
    this.board = app.board;
    this.root = $('#duel');
    this.labels = new Map();
    this.req = null;
    this.resolve = null;
    this.sel = null;
    this.lpShown = [LP_START, LP_START];
    this.handIds = [];
    this.loop = null;
    this.auto = false; // Auto mode: the AI plays the human side until switched off.
    this.backAction = null; // what right-click / Escape does in the current prompt
    this.inputClose = null; // closes a choice dialog that belongs to the current prompt
  }

  get speed() { return this.app.save.settings.speed || 1; }
  wait(sec) { return sleep((sec * 1000) / this.speed); }

  // cfg: { me: { name, main, forge, avatar }, opp: { name, main, forge, avatar, level }, title }
  async start(cfg) {
    this.cfg = cfg;
    this.aborted = false;
    this.build();
    // Auto plays at Normal, which does not look at the opponent's face-down cards.
    // ?auto in the address starts every duel with it on. Set before the coin toss, so
    // switching Auto on during the toss carries into the duel.
    // CPU vs CPU (cfg.spectate): the AI plays both sides at their own levels and nobody can take over.
    this.spectate = !!cfg.spectate;
    this.autoAI = makeAI(this.spectate ? cfg.me.level || 'normal' : 'auto');
    this.auto = this.spectate || /[?&]auto\b/.test(location.search);
    this.ui.autoBtn.hidden = this.spectate;
    this.paintAuto();
    const first = cfg.first ?? (await this.coinToss());
    const s = createDuel({
      seed: cfg.seed ?? (Math.random() * 2 ** 31) | 0,
      first,
      players: [
        { name: cfg.me.name, main: cfg.me.main, forge: cfg.me.forge },
        { name: cfg.opp.name, main: cfg.opp.main, forge: cfg.opp.forge },
      ],
    });
    this.s = s;
    this.lpShown = [s.players[0].lp, s.players[1].lp];
    const ai = makeAI(cfg.opp.level || 'normal');
    this.board.clear();
    this.board.speed = this.speed;
    this.layout();
    this.mood = 'duel';
    this.app.music('duel');
    this.refresh(s);
    const winner = await runAsync(duelLoop(s), s, {
      decide: (st, req) => (req.player === 0 ? (this.auto ? this.aiDecide(st, req, this.autoAI) : this.decide(st, req)) : this.aiDecide(st, req, ai)),
      onEvent: (ev, st) => this.play(ev, st),
      stop: () => this.aborted,
    });
    if (this.aborted && s.winner == null && !this.spectate) s.winner = 1;
    cancelAnimationFrame(this.loop);
    this.loop = null;
    this.clearInput();
    return { winner: s.winner, s, surrendered: this.aborted };
  }

  // -------------------------------------------------------------- layout
  build() {
    const r = clear(this.root);
    r.hidden = false;
    const who = (side) => {
      const lp = h('div.lp', String(LP_START));
      const bar = h('i');
      const ava = h('div.ava', h('img', { alt: '' }));
      const el = h('div.who', ava, h('div', h('div.nm', ''), lp, h('div.lpbar', bar)));
      return { el, lp, bar, ava, nm: $('.nm', el) };
    };
    const zb = (label, onclick) => { const b = h('b', '0'); const el = h('button.zbtn', { onclick }, b, h('span', label)); return { el, b }; };
    this.ui = {};
    const U = this.ui;
    U.oppWho = who(1); U.meWho = who(0);
    U.oppHandN = zb('Hand', null); U.oppDeck = zb('Deck', null);
    U.oppGrave = zb('Grave', () => this.showPile(1, 'grave')); U.oppForge = zb('Forge', () => this.showPile(1, 'forge'));
    U.meDeck = zb('Deck', null); U.meGrave = zb('Grave', () => this.showPile(0, 'grave')); U.meForge = zb('Forge', () => this.showPile(0, 'forge'));
    U.oppBar = h('div.bar.opp', U.oppWho.el, h('div.zones', U.oppHandN.el, U.oppDeck.el, U.oppGrave.el, U.oppForge.el));
    U.meBar = h('div.bar.me', U.meWho.el, h('div.zones', U.meDeck.el, U.meGrave.el, U.meForge.el));
    U.oppHand = h('div.opp-hand');
    U.phases = h('div.phases', PHASES.map(([k, t]) => h('i', { dataset: { p: k } }, t)));
    U.labels = h('div.labels');
    U.hand = h('div.hand');
    U.primary = h('button.btn.big', { onclick: () => this.onPrimary() }, 'End Turn');
    U.secondary = h('button.btn.ghost.small', { onclick: () => this.onSecondary() }, 'End Turn');
    U.actbar = h('div.actbar', U.secondary, U.primary);
    U.actbar.hidden = true;
    U.autoBtn = h('button.btn.ghost.small.autobtn', { onclick: () => this.setAuto(!this.auto), 'aria-pressed': 'false', title: 'Auto: let the AI play for you (A)' }, h('i'), 'Auto');
    U.topbtns = h('div.topbtns',
      U.autoBtn,
      h('button.btn.ghost.small', { onclick: () => this.showLog(), 'aria-label': 'Duel log' }, 'Log'),
      h('button.btn.ghost.small', { onclick: () => this.menu(), 'aria-label': 'Duel menu' }, '☰'));
    U.hint = h('div.hint', '');
    U.thinking = h('div.thinking', 'Opponent is thinking');
    U.thinking.hidden = true;
    U.layer = h('div');
    // One chip for each player's terrain (both can be in play at once).
    U.terrainNames = [h('span', ''), h('span', '')];
    U.terrains = [0, 1].map((side) => h(`button.terrainchip${side ? '.theirs.opp' : ''}`, { onclick: () => this.showTerrain(side), 'aria-label': side ? 'Opponent\'s terrain' : 'Your terrain' }, h('i'), U.terrainNames[side]));
    for (const t of U.terrains) t.hidden = true;
    U.terrain = U.terrains[0];
    r.append(U.labels, U.phases, ...U.terrains, U.oppBar, U.oppHand, U.meBar, U.hand, U.actbar, U.topbtns, U.hint, U.thinking, U.layer);
    U.oppWho.nm.textContent = this.cfg.opp.name;
    U.meWho.nm.textContent = this.cfg.me.name;
    const setAva = (w, id) => { if (!id) return; withArt(id, (url) => { $('img', w.ava).src = url; }, true); };
    setAva(U.oppWho, this.cfg.opp.avatar);
    setAva(U.meWho, this.cfg.me.avatar);
    // Tap the field.
    const canvas = this.board.canvas;
    if (!this.boardBound) {
      this.boardBound = true;
      press(canvas, {
        tap: (e) => { if (this.root.hidden) return; this.onBoardTap(e.clientX, e.clientY); },
        hold: (e) => { if (this.root.hidden) return; const u = this.uidAt(e.clientX, e.clientY); if (u != null) this.showDetail(u); },
      });
    }
    this.onResize = () => this.layout();
    window.addEventListener('resize', this.onResize);
    // A toggles Auto (keyboards only; not while typing or with a dialog open).
    this.onKey = (e) => {
      if (e.key !== 'a' && e.key !== 'A') return;
      if (e.ctrlKey || e.metaKey || e.altKey || this.root.hidden || this.app.modals.length || $('.result', this.root)) return;
      if (/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) return;
      this.setAuto(!this.auto);
    };
    window.addEventListener('keydown', this.onKey);
    const tick = () => { this.loop = requestAnimationFrame(tick); this.updateLabels(); };
    this.loop = requestAnimationFrame(tick);
  }

  teardown() {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKey);
    this.auto = false;
    this.root.classList.remove('auto');
    cancelAnimationFrame(this.loop);
    clear(this.root);
    this.root.hidden = true;
    this.labels.clear();
    if (this.pileLabels) { for (const el of this.pileLabels.values()) el.remove(); this.pileLabels.clear(); }
    this.board.highlight([]);
  }

  layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const landscape = W > H * 1.1 && H < 560;
    const cw = Math.round(Math.max(58, Math.min(landscape ? 70 : 92, W / 6.1, H / (landscape ? 4.6 : 7.4))));
    const handH = Math.round(cw * 1.4 + 6);
    this.root.style.setProperty('--hand-cw', cw + 'px');
    this.root.style.setProperty('--hand-h', handH + 'px');
    this.handCw = cw;
    const safeT = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0;
    const top = landscape ? 8 : 96;
    const bottom = landscape ? handH + 4 : handH + 64;
    this.root.classList.toggle('land', landscape);
    this.board.setInsets(top + safeT, bottom);
    this.layoutHand();
  }

  // -------------------------------------------------------------- state -> HUD
  refresh(s) {
    const U = this.ui;
    if (!U) return;
    const P0 = s.players[0], P1 = s.players[1];
    U.oppHandN.b.textContent = P1.hand.length;
    U.oppDeck.b.textContent = P1.deck.length;
    U.oppGrave.b.textContent = P1.grave.length;
    U.oppForge.b.textContent = P1.forge.length;
    U.meDeck.b.textContent = P0.deck.length;
    U.meGrave.b.textContent = P0.grave.length;
    U.meForge.b.textContent = P0.forge.length;
    // The opponent's hand: card backs, and envelopes for Letters you delivered to them.
    const oppKey = P1.hand.map((u) => (s.cards[u].owner === 1 ? 'c' : 'l')).join('');
    if (U.oppHand._k !== oppKey) {
      U.oppHand._k = oppKey;
      clear(U.oppHand);
      for (const ch of oppKey.slice(0, 12)) U.oppHand.append(ch === 'l' ? h('i.letter', { title: 'Your Letter' }) : h('i'));
    }
    this.setLp(0, P0.lp); this.setLp(1, P1.lp);
    this.updateMood(s);
    for (const i of U.phases.children) i.classList.toggle('on', i.dataset.p === s.phase);
    U.phases.classList.toggle('theirs', s.active === 1);
    for (const side of [0, 1]) {
      const t = s.terrains[side] != null ? s.cards[s.terrains[side]] : null;
      U.terrains[side].hidden = !t;
      if (t) U.terrainNames[side].textContent = `${CARDS[t.id].name}${t.counters ? ` ⚡${t.counters}` : ''}`;
    }
    this.renderHand(s);
  }

  showTerrain(side = 0) {
    const s = this.s;
    const uid = s.terrains[side] ?? s.terrains[1 - side];
    if (uid == null) return;
    const req = this.req;
    const acts = req && req.decide === 'main' ? req.actions.filter((a) => a.type === 'act' && a.uid === uid) : [];
    const owner = s.cards[uid].side === 0 ? 'Your Terrain' : 'Opponent\'s Terrain';
    const close = this.app.modal(CARDS[s.cards[uid].id].name, h('div', h('p.muted', { style: { margin: '0 0 8px' } }, owner), detailEl(s.cards[uid].id)),
      acts.map((a) => h('button.btn', { onclick: () => { close(); this.resolve(a); } }, 'Use effect')));
  }

  // Music follows the duel: "advantage" when you lead by 2000 LP or more, "disadvantage" when
  // you trail by as much, back to normal once the gap closes under 1000 (so it does not flicker).
  updateMood(s) {
    if (s.winner != null) return;
    const lead = s.players[0].lp - s.players[1].lp;
    let mood = this.mood || 'duel';
    if (lead >= 2000) mood = 'advantage';
    else if (lead <= -2000) mood = 'disadvantage';
    else if (Math.abs(lead) < 1000) mood = 'duel';
    if (mood !== this.mood) { this.mood = mood; this.app.music(mood); }
  }

  setLp(p, lp) {
    const w = p === 0 ? this.ui.meWho : this.ui.oppWho;
    const from = this.lpShown[p];
    if (from === lp) { w.lp.textContent = lp; w.bar.style.width = `${Math.min(100, (lp / LP_START) * 100)}%`; return; }
    this.lpShown[p] = lp;
    w.lp.classList.toggle('hurt', lp < from);
    w.lp.classList.toggle('heal', lp > from);
    const t0 = performance.now(), dur = 500 / this.speed;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      w.lp.textContent = Math.round(from + (lp - from) * k);
      if (k < 1) requestAnimationFrame(step); else setTimeout(() => w.lp.classList.remove('hurt', 'heal'), 400);
    };
    requestAnimationFrame(step);
    w.bar.style.width = `${Math.min(100, (lp / LP_START) * 100)}%`;
  }

  renderHand(s) {
    const hand = s.players[0].hand;
    // Steep changes the badge, so it is part of the key.
    const key = hand.map((u) => `${u}:${s.cards[u].flags.steep || 0}`).join(',');
    if (key !== this.handKey) {
      const before = new Set(this.handIds);
      this.handKey = key;
      this.handIds = hand.slice();
      clear(this.ui.hand);
      for (const uid of hand) {
        const c = s.cards[uid], d = CARDS[c.id];
        const el = cardEl(c.id, { size: 's' });
        el.dataset.uid = uid;
        if (!before.has(uid)) el.classList.add('enter');
        // A Letter the opponent delivered: it cannot be played, and opens at the end of your turn.
        if (c.owner !== 0) { el.classList.add('letter'); el.append(h('b.tag.lettertag', 'Letter')); }
        else if (d.steep) el.append(h('b.tag.steeptag', { title: 'Steep' }, `☕${c.flags.steep || 0}`));
        press(el, { tap: () => this.onHandTap(uid), hold: () => this.showDetail(uid) });
        this.ui.hand.append(el);
      }
      this.layoutHand();
    }
    this.markPlayable();
  }

  layoutHand() {
    if (!this.ui) return;
    const n = this.ui.hand.children.length;
    const W = Math.min(window.innerWidth, 760) - 16;
    const cw = this.handCw || 78;
    const need = n * (cw + 4);
    const ov = need > W ? Math.ceil((need - W) / Math.max(1, n - 1) / 2) + 2 : -2;
    this.root.style.setProperty('--hand-ov', ov + 'px');
  }

  markPlayable() {
    const req = this.req;
    const playable = new Set();
    if (req && (req.decide === 'main' || req.decide === 'battle')) {
      for (const a of req.actions || []) if (a.uid != null && this.s.cards[a.uid] && this.s.cards[a.uid].zone === 'hand') playable.add(a.uid);
    }
    for (const el of this.ui.hand.children) el.classList.toggle('play', playable.has(Number(el.dataset.uid)));
  }

  updateLabels() {
    const s = this.s;
    if (!s || !this.ui) return;
    const seen = new Set();
    const canAtk = new Set();
    if (this.req && this.req.decide === 'battle') for (const a of this.req.attacks) canAtk.add(a.uid);
    for (const side of [0, 1]) {
      for (const uid of s.players[side].units) {
        if (uid == null) continue;
        const c = s.cards[uid];
        if (!c) continue;
        seen.add(uid);
        let el = this.labels.get(uid);
        if (!el) { el = h('div.lbl'); this.ui.labels.append(el); this.labels.set(uid, el); }
        const at = this.board.labelAnchor(uid);
        if (!at) { el.hidden = true; continue; }
        el.hidden = false;
        el.style.left = `${at.x}px`;
        el.style.top = `${at.y}px`;
        const d = CARDS[c.id];
        let html;
        if (!c.faceUp && side === 1) html = '<span class="d">?</span>';
        else {
          const a = atkOf(s, uid), hp = hpOf(s, uid), max = maxHpOf(s, uid);
          const ac = a > d.atk ? 'up' : a < d.atk ? 'down' : '';
          // HP left: red once hurt, green when boosted above the printed HP.
          const hc = hp < max ? 'down' : max > d.hp ? 'up' : '';
          const pct = max > 0 ? Math.max(0, Math.min(100, Math.round(hp / max * 100))) : 0;
          html = `<span class="a ${ac}">${a}</span><span class="h ${hc}">${hp}</span><i class="hpbar"><i style="width:${pct}%"></i></i>`;
        }
        if (isFrozen(s, uid)) html += '<span class="fz" title="Frozen">❄</span>';
        if (c.counters) html += `<span class="ch" title="Charge">⚡${c.counters}</span>`;
        if (blightOf(s, uid)) html += `<span class="bl" title="Blight">✹${blightOf(s, uid)}</span>`;
        if (el._h !== html) { el.innerHTML = html; el._h = html; }
        el.classList.toggle('can', canAtk.has(uid));
      }
    }
    for (const [uid, el] of this.labels) if (!seen.has(uid)) { el.remove(); this.labels.delete(uid); }
    // How many cards each pile holds, on the pile itself.
    this.pileLabels ||= new Map();
    for (const side of [0, 1]) for (const zone of ['deck', 'forge', 'grave', 'banished']) {
      const key = side + zone;
      let el = this.pileLabels.get(key);
      if (!el) { el = h('div.lbl.pile'); this.ui.labels.append(el); this.pileLabels.set(key, el); }
      const n = (s.players[side][zone] || []).length;
      const at = this.board.pileAnchor(side, zone);
      el.hidden = !at || (!n && zone === 'banished');
      if (el.hidden) continue;
      el.style.left = `${at.x}px`;
      el.style.top = `${at.y}px`;
      let txt = `${{ deck: 'Deck', forge: 'Forge', grave: 'Grave', banished: 'Banished' }[zone]} ${n}`;
      // A Beacon on top of a deck is shown to both players.
      const bt = zone === 'deck' ? beaconTop(s, side) : null;
      if (bt != null) txt += ` · ✦ ${CARDS[s.cards[bt].id].name}`;
      el.classList.toggle('beacon', bt != null);
      if (el.textContent !== txt) el.textContent = txt;
    }
  }

  // -------------------------------------------------------------- events
  async play(ev, s) {
    const b = this.board;
    b.speed = this.speed;
    // Moves that followed the previous event are done now; bring the field up to date first.
    if (ev.t !== 'start') b.sync(s);
    switch (ev.t) {
      case 'start': b.clear(); b.sync(s, true); break;
      case 'turn': {
        this.refresh(s);
        sfx('turn');
        const mine = ev.p === 0;
        this.banner(mine ? 'Your Turn' : 'Opponent\'s Turn', `Turn ${ev.turn}`, !mine);
        await this.wait(0.9);
        break;
      }
      case 'phase': this.refresh(s); if (ev.phase === 'battle') { this.banner('Battle', '', s.active === 1); await this.wait(0.5); } else await this.wait(0.08); break;
      case 'draw': this.refresh(s); sfx('draw'); await this.wait(ev.opening ? 0.06 : 0.25); break;
      case 'summon': b.sync(s); sfx(ev.how === 'stack' ? 'stack' : 'summon'); this.refresh(s); await b.summonFx(ev.uid, ev.how); break;
      case 'set': case 'setBack': b.sync(s); sfx('set'); this.refresh(s); await this.wait(0.3); break;
      case 'flip': b.sync(s); sfx('flip'); this.burstAt(ev.uid); await this.wait(0.4); break;
      case 'activate': {
        b.sync(s); this.refresh(s);
        const d = CARDS[s.cards[ev.uid].id];
        sfx(d.kind === 'trap' ? 'trap' : 'spell');
        b.activateFx(ev.uid);
        await this.cutin(s.cards[ev.uid].id, ev.p === 0 ? (ev.depth > 1 ? `Chain ${ev.depth}` : 'Activate') : (ev.depth > 1 ? `Opponent chains (${ev.depth})` : 'Opponent activates'));
        break;
      }
      case 'resolve': if (ev.negated) { this.floatAtCard(ev.uid, 'Negated', 'buff'); await this.wait(0.4); } break;
      case 'trigger': this.floatAtCard(ev.uid, 'Effect', 'buff'); b.activateFx(ev.uid); sfx('spell'); await this.wait(0.35); break;
      case 'attack': sfx('attack'); await b.attackFx(ev.a, ev.d, s.cards[ev.a] ? s.cards[ev.a].side : s.active); break;
      case 'battle': sfx('hit'); await this.wait(0.15); break;
      case 'attackStopped': this.floatAtCard(ev.a, ev.endBattle ? 'Battle over' : 'Stopped', 'buff'); await this.wait(0.45); break;
      case 'replay': this.floatAtCard(ev.a, 'Replay', 'buff'); await this.wait(0.45); break;
      case 'redraw': {
        this.refresh(s);
        sfx('draw');
        toast(ev.p === 0 ? 'No card in your hand could be played: it was shuffled into your deck, and you draw a new hand.' : 'Your opponent could not play any card in their hand: they shuffle it into their deck and draw a new hand.');
        await this.wait(0.8);
        break;
      }
      // These three arrive just before the card moves, so take it off the board here rather than syncing.
      case 'destroy': for (const u of ev.uids) b.shatter(u); sfx('shatter'); this.vibrate(40); await this.wait(0.6); for (const u of ev.uids) b.removeCard(u); this.refresh(s); break;
      case 'toGrave': if (['unit', 'back', 'terrain'].includes(ev.from)) b.removeCard(ev.uid); this.refresh(s); await this.wait(0.12); break;
      case 'damage': {
        this.refresh(s);
        sfx(ev.n >= 1500 ? 'bigdamage' : 'damage');
        const w = ev.p === 0 ? this.ui.meWho : this.ui.oppWho;
        const r = w.el.getBoundingClientRect();
        this.float(r.left + r.width / 2, r.bottom + 18, `-${ev.n}`, 'dmg');
        if (!ev.cost) b.shake = Math.max(b.shake, Math.min(1.2, ev.n / 1500));
        if (ev.p === 0) this.vibrate(ev.n >= 1500 ? 80 : 35);
        await this.wait(0.55);
        break;
      }
      case 'heal': {
        this.refresh(s); sfx('heal');
        const w = ev.p === 0 ? this.ui.meWho : this.ui.oppWho;
        const r = w.el.getBoundingClientRect();
        this.float(r.left + r.width / 2, r.bottom + 18, `+${ev.n}`, 'heal');
        await this.wait(0.45);
        break;
      }
      case 'buff': this.refresh(s); this.floatAtCard(ev.uid, `${ev.atk ? (ev.atk > 0 ? '+' : '') + ev.atk + ' ATK' : ''}${ev.hp ? ' ' + (ev.hp > 0 ? '+' : '') + ev.hp + ' HP' : ''}`.trim(), 'buff'); sfx('buff'); await this.wait(0.35); break;
      // Damage to a unit's HP (battle or effect), and HP restored.
      case 'hurt': this.refresh(s); this.floatAtCard(ev.uid, `-${ev.n}`, 'hurt'); if (!ev.battle) sfx('damage'); await this.wait(ev.battle ? 0.3 : 0.4); break;
      case 'mend': this.refresh(s); this.floatAtCard(ev.uid, `+${ev.n} HP`, 'heal'); sfx('heal'); await this.wait(0.35); break;
      case 'bounce': b.removeCard(ev.uid); this.refresh(s); sfx('set'); await this.wait(0.35); break;
      case 'discard': {
        this.refresh(s);
        if (ev.p === 1 && !ev.letter) toast(`Opponent discards ${CARDS[s.cards[ev.uid].id].name}`);
        await this.wait(0.3);
        break;
      }
      case 'toHand': this.refresh(s); if (ev.p === 1) { await this.cutin(s.cards[ev.uid].id, 'Opponent adds to hand'); } else await this.wait(0.3); break;
      case 'offer': b.offerFx(ev.uids); sfx('offer'); await this.wait(0.45); break;
      case 'stack': await b.stackFx(ev.mats.filter((u) => s.cards[u]), ev.p); break;
      case 'bond': await b.stackFx(ev.mats.filter((u) => s.cards[u] && s.cards[u].zone === 'unit'), ev.p); break;
      case 'ascend': this.burstAt(ev.base); b.offerFx([ev.base]); sfx('stack'); await this.wait(0.4); break;
      case 'freeze': this.floatAtCard(ev.uid, 'Frozen', 'frost'); sfx('flip'); { const p = b.cardPos(ev.uid); if (p) b.burst(p, [0xdff4ff, 0x9ff7ff, 0xffffff], 14, 0.7); } await this.wait(0.35); break;
      case 'counter': this.floatAtCard(ev.uid, `${ev.n > 0 ? '+' : ''}${ev.n} Charge`, 'charge'); if (ev.n > 0) sfx('buff'); await this.wait(0.25); break;
      case 'banish': if (['unit', 'back', 'terrain'].includes(ev.from)) { const p = b.cardPos(ev.uid); if (p) b.burst(p, [0xff86dd, 0x9ff7ff, 0xffffff], 18, 0.8); b.removeCard(ev.uid); } sfx('offer'); this.refresh(s); await this.wait(0.3); break;
      case 'mill': this.refresh(s); if (ev.beacon) { toast(`${ev.p === 1 ? 'Opponent snuffs' : 'You snuff'} ${CARDS[s.cards[ev.uids[0]].id].name}`); await this.wait(0.4); } else await this.wait(0.25); break;
      case 'deliver': this.refresh(s); if (ev.to === 0) await this.cutin(s.cards[ev.uid].id, 'A Letter arrives'); else { toast(`Delivered: ${CARDS[s.cards[ev.uid].id].name}`); await this.wait(0.35); } break;
      case 'letter': this.refresh(s); await this.cutin(s.cards[ev.uid].id, ev.p === 0 ? 'Your Letter opens' : 'Their Letter opens'); break;
      case 'blight': this.refresh(s); for (const u of ev.uids) this.floatAtCard(u, ev.n > 0 ? 'Blight' : 'Cured', ev.n > 0 ? 'blight' : 'heal'); await this.wait(0.3); break;
      case 'steep': this.refresh(s); break;
      case 'toDeck': this.refresh(s); await this.wait(0.15); break;
      case 'shielded': this.floatAtCard(ev.uid, 'Safe', 'heal'); await this.wait(0.35); break;
      case 'deckout': toast(`${s.players[ev.p].name} has no cards left to draw!`); await this.wait(1); break;
      case 'note': break;
      default: break;
    }
    this.refresh(s);
  }

  vibrate(ms) {
    if (this.app.save.settings.haptics === false || !navigator.vibrate) return;
    // Browsers refuse (and log an error) before the player has touched the page.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate(ms); } catch { /* not allowed */ }
  }

  banner(text, sub, theirs) {
    const el = h('div.banner', { class: theirs ? 'theirs' : '' }, text, sub ? h('small', sub) : null);
    el.style.animationDuration = `${1.2 / this.speed}s`;
    this.ui.layer.append(el);
    setTimeout(() => el.remove(), 1300 / this.speed);
  }

  async cutin(id, tag) {
    const el = h('div.cutin', cardEl(id, { size: 'm' }), h('div.tag', tag));
    for (const c of el.children) c.style.animationDuration = `${1.0 / this.speed}s`;
    this.ui.layer.append(el);
    await this.wait(0.95);
    el.remove();
  }

  float(x, y, text, cls) {
    const el = h(`div.float.${cls}`, text);
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    el.style.animationDuration = `${1.2 / this.speed}s`;
    this.ui.layer.append(el);
    setTimeout(() => el.remove(), 1300 / this.speed);
  }

  floatAtCard(uid, text, cls) {
    const p = this.board.cardPos(uid);
    if (!p) return;
    const sc = this.board.toScreen(p);
    this.float(sc.x, sc.y - 20, text, cls);
  }

  burstAt(uid) { const p = this.board.cardPos(uid); if (p) this.board.burst(p, [0xffffff, 0x8fd0ff], 14, 0.7); }

  // -------------------------------------------------------------- the AI's turn
  async aiDecide(s, req, ai) {
    this.board.sync(s);
    this.refresh(s);
    const slow = req.decide === 'main' || req.decide === 'battle';
    this.ui.thinking.textContent = this.spectate ? `${this.s.players[req.player].name} is thinking` : req.player === 0 ? 'Auto is playing' : 'Opponent is thinking';
    if (slow) this.ui.thinking.hidden = false;
    await sleep(slow ? 280 / this.speed : 60);
    const t0 = performance.now();
    const ans = ai(s, req);
    const spent = performance.now() - t0;
    if (slow && spent < 200) await sleep((200 - spent) / this.speed);
    this.ui.thinking.hidden = true;
    return ans;
  }

  // -------------------------------------------------------------- coin toss
  // Whoever wins the toss chooses to go first or second. Returns the player who goes first.
  coinToss() {
    return new Promise((resolve) => {
      const youWin = Math.random() < 0.5;
      const face = h('div.face.spin', '?');
      const title = h('h2', 'Coin toss');
      const line = h('div.muted', 'Heads, you choose. Tails, they choose.');
      const row = h('div.row');
      const box = h('div.coin', h('div.box.panel', title, face, line, row));
      this.root.append(box);
      sfx('coin');
      const done = (first) => { this.tossPick = null; box.remove(); resolve(first); };
      setTimeout(() => {
        face.classList.remove('spin');
        face.textContent = youWin ? 'H' : 'T';
        if (youWin) {
          const mine = deckPlan(this.cfg.me);
          title.textContent = 'You won the toss';
          line.textContent = `Going first: no draw and no attacks on turn 1. Going second: you draw and can attack first. Your deck is built to go ${mine}.`;
          row.append(
            h(`button.btn${mine === 'second' ? '' : '.ghost'}`, { onclick: () => { sfx('click'); done(1); } }, 'Go second'),
            h(`button.btn${mine === 'first' ? '' : '.ghost'}`, { onclick: () => { sfx('click'); done(0); } }, 'Go first'));
          // Auto mode (now or switched on while this is showing), or the ?auto switch: pick by the deck's plan.
          this.tossPick = done;
          if (this.auto || /[?&]auto\b/.test(location.search)) setTimeout(() => done(tossChoice(0, this.cfg.me)), 500);
        } else {
          // The AI picks by its deck's plan: set up a board, or answer the one you build.
          const first = tossChoice(1, this.cfg.opp);
          title.textContent = `${this.cfg.opp.name} won the toss`;
          line.textContent = first === 1 ? 'They chose to go first.' : 'They chose to go second.';
          setTimeout(() => done(first), 1100 / this.speed);
        }
      }, 700 / this.speed);
    });
  }

  // -------------------------------------------------------------- auto mode
  setAuto(on) {
    if (this.auto === on || !this.ui || this.spectate) return;
    this.auto = on;
    sfx('click');
    this.paintAuto();
    toast(on ? 'Auto on: the AI plays your side. Tap Auto again to take over.' : 'Auto off: you are in control again.');
    if (on && this.tossPick) this.tossPick(tossChoice(0, this.cfg.me));
    // A decision already waiting on the player goes to the AI straight away.
    if (on && this.req && this.resolve) {
      const req = this.req, finish = this.resolve;
      this.clearInput();
      this.aiDecide(this.s, req, this.autoAI).then((ans) => finish(ans));
    }
  }

  paintAuto() {
    if (!this.ui) return;
    this.ui.autoBtn.classList.toggle('on', this.auto);
    this.ui.autoBtn.setAttribute('aria-pressed', String(this.auto));
    this.root.classList.toggle('auto', this.auto);
  }

  // Right-click / Escape during a duel: undo the step in progress, if there is one.
  back() {
    if (!this.ui || $('.result', this.root)) return false;
    if (this.ui.layer.querySelector('.sheet') || [...this.ui.hand.children].some((el) => el.classList.contains('sel'))) {
      sfx('click');
      this.closeSheet();
      if (this.req && !this.pickMode && this.req.decide === 'main') this.setupMain(this.s, this.req);
      else if (this.req && !this.pickMode && this.req.decide === 'battle') this.setupBattle(this.s, this.req);
      return true;
    }
    if (this.backAction) { sfx('click'); this.backAction(); return true; }
    return false;
  }

  // -------------------------------------------------------------- the human's decisions
  decide(s, req) {
    // Every move has happened by the time anyone decides, so the field is exact here.
    this.board.sync(s);
    this.refresh(s);
    // Responses the player would not want to be asked about are passed automatically.
    if (req.decide === 'respond' && !this.shouldAsk(s, req)) return null;
    return new Promise((resolve) => {
      this.req = req;
      this.resolve = (ans) => { this.clearInput(); resolve(ans); };
      this.setupInput(s, req);
    });
  }

  shouldAsk(s, req) {
    const mode = this.app.save.settings.prompts || 'smart';
    if (mode === 'always') return true;
    const e = req.event;
    if (!e) return true;
    if (e.t === 'end') return s.active === 1;
    if (e.player === 0) return false;
    // At the opponent's phase changes, Smart asks only when a hand trap fits the moment.
    if (e.t === 'phase') return req.options.some((o) => s.cards[o.uid].zone === 'hand' && CARDS[s.cards[o.uid].id].fx[o.eff].kind === 'flash');
    return true;
  }

  clearInput() {
    this.req = null;
    this.resolve = null;
    this.sel = null;
    this.pickMode = null;
    this.backAction = null;
    if (this.inputClose) { const close = this.inputClose; this.inputClose = null; close(); }
    this.board.highlight([]);
    if (!this.ui) return;
    this.ui.meForge.el.classList.remove('glow');
    this.ui.meGrave.el.classList.remove('glow');
    for (const t of this.ui.terrains) t.classList.remove('glow');
    for (const el of [...this.ui.layer.querySelectorAll('.sheet, .ask')]) el.remove();
    this.ui.actbar.hidden = true;
    this.ui.hint.hidden = true;
    for (const el of this.ui.hand.children) el.classList.remove('sel', 'pick', 'picked', 'play');
  }

  hint(text) { this.ui.hint.textContent = text; this.ui.hint.hidden = !text; }

  setupInput(s, req) {
    this.ui.actbar.hidden = true;
    this.markPlayable();
    switch (req.decide) {
      case 'main': return this.setupMain(s, req);
      case 'battle': return this.setupBattle(s, req);
      case 'choose': return this.setupChoose(s, req);
      case 'respond': return this.setupRespond(s, req);
      case 'yesno': return this.setupYesNo(s, req);
      case 'replay': return this.setupReplay(s, req);
      default: return this.resolve(null);
    }
  }

  setupMain(s, req) {
    const U = this.ui;
    U.actbar.hidden = false;
    const canBattle = req.actions.some((a) => a.type === 'battle');
    U.primary.textContent = canBattle ? 'Battle ▶' : 'End Turn';
    U.primary.className = 'btn big';
    U.secondary.hidden = !canBattle;
    U.secondary.textContent = 'End Turn';
    this.primaryAct = canBattle ? { type: 'battle' } : { type: 'end' };
    this.secondaryAct = { type: 'end' };
    const field = req.actions.filter((a) => a.uid != null && this.s.cards[a.uid] && ['unit', 'back', 'terrain'].includes(this.s.cards[a.uid].zone));
    this.board.highlight(this.zonesOf(field.map((a) => a.uid), 0x6fe08a));
    const stackable = req.actions.some((a) => a.type === 'stack' || a.type === 'bond');
    this.ui.meForge.el.classList.toggle('glow', stackable);
    // Echo (from the grave) and Beyond (while banished) effects are used from the Grave viewer.
    const fromPile = req.actions.some((a) => a.type === 'act' && s.cards[a.uid] && (s.cards[a.uid].zone === 'grave' || s.cards[a.uid].zone === 'banished'));
    this.ui.meGrave.el.classList.toggle('glow', fromPile);
    for (const side of [0, 1]) this.ui.terrains[side].classList.toggle('glow', req.actions.some((a) => a.type === 'act' && a.uid != null && a.uid === s.terrains[side]));
    const playable = req.actions.some((a) => a.uid != null && s.cards[a.uid] && s.cards[a.uid].zone === 'hand');
    this.hint(playable ? 'Tap a glowing card to play it' : stackable ? 'Tap Forge to summon from it' : fromPile ? 'Tap Grave to use an Echo or Beyond effect' : '');
  }

  setupBattle(s, req) {
    const U = this.ui;
    U.actbar.hidden = false;
    U.primary.textContent = 'End Battle';
    U.primary.className = 'btn big ghost';
    U.secondary.hidden = false;
    U.secondary.textContent = 'End Turn';
    this.primaryAct = { type: 'main2' };
    this.secondaryAct = { type: 'end' };
    if (req.attacks.length) { U.primary.className = 'btn big ghost'; this.hint('Tap a unit to attack with it'); } else { U.primary.className = 'btn big'; this.hint('No more attacks'); }
    this.board.highlight(this.zonesOf(req.attacks.map((a) => a.uid), 0xffb259));
  }

  onPrimary() { if (this.req && this.primaryAct) { sfx('click'); this.resolve(this.primaryAct); } }
  onSecondary() { if (this.req && this.secondaryAct) { sfx('click'); this.resolve(this.secondaryAct); } }

  zonesOf(uids, color) {
    const out = [];
    for (const u of uids) {
      const c = this.s.cards[u];
      if (!c || (c.zone !== 'unit' && c.zone !== 'back')) continue;
      out.push({ side: c.side, zone: c.zone, slot: c.slot, color });
    }
    return out;
  }

  uidAt(x, y) {
    const hit = this.board.pick(x, y);
    if (!hit) return null;
    if (hit.zone === 'terrain') return this.s.terrains[hit.side];
    if (hit.zone !== 'unit' && hit.zone !== 'back') return null;
    const P = this.s.players[hit.side];
    const arr = hit.zone === 'unit' ? P.units : P.back;
    return arr[hit.slot];
  }

  onBoardTap(x, y) {
    const hit = this.board.pick(x, y);
    // The piles: tap to look through them (the deck only says how many cards are left).
    if (!this.pickMode && hit && ['grave', 'banished', 'forge', 'deck', 'terrain'].includes(hit.zone)) {
      if (hit.zone === 'deck') { toast(`${hit.side === 0 ? 'Your' : 'Opponent\'s'} deck: ${this.s.players[hit.side].deck.length} cards`); return; }
      if (hit.zone === 'terrain') { if (this.s.terrains[hit.side] != null) this.showTerrain(hit.side); return; }
      this.closeSheet();
      this.showPile(hit.side, hit.zone);
      return;
    }
    const uid = this.uidAt(x, y);
    if (this.pickMode) return this.pickMode(uid);
    const req = this.req;
    if (uid == null) { this.closeSheet(); return; }
    const c = this.s.cards[uid];
    if (req && req.decide === 'main' && c.side === 0) {
      const acts = req.actions.filter((a) => a.uid === uid);
      return this.openSheet(uid, acts, this.board.toScreen(this.board.cardPos(uid)));
    }
    if (req && req.decide === 'battle' && c.side === 0) {
      const atk = req.attacks.find((a) => a.uid === uid);
      const acts = req.actions.filter((a) => a.uid === uid);
      const list = [];
      if (atk) list.push({ type: 'attackPick', uid });
      list.push(...acts);
      return this.openSheet(uid, list, this.board.toScreen(this.board.cardPos(uid)));
    }
    if (c.side === 1 && !c.faceUp) return;
    this.showDetail(uid);
  }

  onHandTap(uid) {
    const req = this.req;
    if (this.pickMode) return;
    sfx('click');
    for (const el of this.ui.hand.children) el.classList.toggle('sel', Number(el.dataset.uid) === uid && !el.classList.contains('sel'));
    const sel = [...this.ui.hand.children].find((el) => el.classList.contains('sel'));
    if (!sel) { this.closeSheet(); return; }
    const acts = req && (req.decide === 'main' || req.decide === 'battle') ? req.actions.filter((a) => a.uid === uid) : [];
    const r = sel.getBoundingClientRect();
    this.openSheet(uid, acts, { x: r.left + r.width / 2, y: r.top - 28 }, true);
  }

  closeSheet() {
    for (const el of [...this.ui.layer.querySelectorAll('.sheet')]) el.remove();
    for (const el of this.ui.hand.children) el.classList.remove('sel');
  }

  label(a) {
    const s = this.s;
    const d = CARDS[s.cards[a.uid].id];
    switch (a.type) {
      case 'summon': { const n = offeringsFor(s, s.cards[a.uid].side, d); return n ? `Summon (offer ${n})` : 'Summon'; }
      case 'setBack': return 'Set face-down';
      case 'cast': return 'Activate';
      case 'activate': return 'Activate';
      case 'act': return 'Use effect';
      case 'stack': return stackLabel(d);
      case 'bond': return 'Bond Summon';
      case 'ascend': return 'Ascend Summon';
      case 'attackPick': return 'Attack';
      default: return a.type;
    }
  }

  openSheet(uid, acts, at, fromHand = false) {
    this.closeSheet();
    if (fromHand) for (const el of this.ui.hand.children) el.classList.toggle('sel', Number(el.dataset.uid) === uid);
    const d = CARDS[this.s.cards[uid].id];
    const sheet = h('div.sheet', h('div.ttl', d.name));
    for (const a of acts) {
      const primary = ['summon', 'cast', 'activate', 'attackPick', 'act', 'flip', 'ascend'].includes(a.type);
      sheet.append(h(`button.btn.small${primary ? '' : '.ghost'}`, { onclick: () => { sfx('click'); this.closeSheet(); if (a.type === 'attackPick') this.pickAttack(uid); else this.resolve(a); } }, this.label(a)));
    }
    sheet.append(h('button.btn.small.ghost', { onclick: () => { this.closeSheet(); this.showDetail(uid); } }, 'Info'));
    this.ui.layer.append(sheet);
    this.hint('');
    const W = window.innerWidth;
    const r = sheet.getBoundingClientRect();
    const x = Math.max(6, Math.min(W - r.width - 6, at.x - r.width / 2));
    let y = at.y - r.height - 6;
    if (y < 60) y = at.y + 40;
    sheet.style.left = `${x}px`;
    sheet.style.top = `${Math.max(60, y)}px`;
  }

  pickAttack(uid) {
    const req = this.req;
    const opt = req.attacks.find((a) => a.uid === uid);
    if (!opt) return;
    this.board.highlight([...this.zonesOf([uid], 0xffb259), ...this.zonesOf(opt.targets, 0xff5d73)]);
    const ask = h('div.ask.top', h('div.q', `Attack with ${CARDS[this.s.cards[uid].id].name}`));
    const row = h('div.row');
    const cancel = () => { this.pickMode = null; this.backAction = null; ask.remove(); this.setupBattle(this.s, req); };
    if (opt.direct) row.append(h('button.btn.red', { onclick: () => { this.pickMode = null; this.resolve({ type: 'attack', uid, target: null }); } }, 'Direct attack'));
    row.append(h('button.btn.ghost', { onclick: cancel }, 'Cancel'));
    this.backAction = cancel;
    if (opt.targets.length) ask.insertBefore(h('div.muted', 'Tap a red unit to attack it.'), null);
    ask.append(row);
    this.ui.layer.append(ask);
    this.hint('');
    this.pickMode = (t) => {
      if (t == null || !opt.targets.includes(t)) return;
      this.pickMode = null;
      this.resolve({ type: 'attack', uid, target: t });
    };
  }

  // A replay: the defending side changed after the attack was declared. Pick a new target, attack
  // directly if that is allowed now, or call the attack off (the unit can still attack later).
  setupReplay(s, req) {
    const uid = req.uid;
    this.board.highlight([...this.zonesOf([uid], 0xffb259), ...this.zonesOf(req.targets, 0xff5d73)]);
    const ask = h('div.ask.top', h('div.q', `Replay: ${CARDS[s.cards[uid].id].name} needs a new target`));
    if (req.targets.length) ask.append(h('div.muted', 'The defending side changed. Tap a red unit to attack it.'));
    const row = h('div.row');
    const stop = () => { this.pickMode = null; this.backAction = null; this.resolve(null); };
    if (req.direct) row.append(h('button.btn.red', { onclick: () => { this.pickMode = null; this.resolve('direct'); } }, 'Direct attack'));
    row.append(h('button.btn.ghost', { onclick: stop }, "Don't attack"));
    this.backAction = stop;
    ask.append(row);
    this.ui.layer.append(ask);
    this.hint('');
    this.pickMode = (t) => {
      if (t == null || !req.targets.includes(t)) return;
      this.pickMode = null;
      this.resolve(t);
    };
  }

  // Choosing cards: on the field by tapping, anywhere else from a list.
  setupChoose(s, req) {
    const onField = req.options.every((u) => s.cards[u] && (s.cards[u].zone === 'unit' || s.cards[u].zone === 'back'));
    if (onField && req.kind !== 'stack' && req.kind !== 'bond') return this.chooseOnField(s, req);
    return this.chooseFromList(s, req);
  }

  chooseOnField(s, req) {
    const picked = new Set();
    const ask = h('div.ask.top');
    const q = h('div.q', req.prompt);
    const confirm = h('button.btn', { onclick: () => done() }, 'Confirm');
    const row = h('div.row');
    if (req.cancel) {
      const cancel = () => { this.pickMode = null; this.resolve(null); };
      row.append(h('button.btn.ghost', { onclick: cancel }, 'Cancel'));
      this.backAction = cancel;
    }
    const single = req.max === 1 && req.min === 1;
    if (!single) row.append(confirm);
    ask.append(q, row);
    this.ui.layer.append(ask);
    const paint = () => {
      this.board.highlight([...this.zonesOf(req.options.filter((u) => !picked.has(u)), 0xffe066), ...this.zonesOf([...picked], 0x5ce1ff)]);
      confirm.disabled = picked.size < req.min || picked.size > req.max;
      confirm.textContent = `Confirm (${picked.size}/${req.max})`;
    };
    const done = () => { if (picked.size < req.min) return; this.pickMode = null; this.resolve([...picked]); };
    this.pickMode = (u) => {
      if (u == null || !req.options.includes(u)) return;
      sfx('click');
      if (picked.has(u)) picked.delete(u);
      else if (picked.size < req.max) picked.add(u);
      if (single && picked.size === 1) return done();
      paint();
    };
    paint();
  }

  chooseFromList(s, req) {
    const picked = new Set();
    const mono = req.kind === 'stack' || req.kind === 'bond' ? CARDS[s.cards[req.source].id] : null;
    const setValid = req.kind === 'bond' ? bondValid : stackValid;
    const grid = h('div.grid', { style: { '--gcw': '80px' } });
    const info = h('div.muted', { style: { marginBottom: '8px', fontSize: '13px' } });
    const confirm = h('button.btn', { onclick: () => { if (valid()) { closeModal(); this.resolve([...picked]); } } }, 'Confirm');
    const valid = () => {
      if (picked.size < req.min || picked.size > req.max) return false;
      if (req.must != null && !picked.has(req.must)) return false;
      if (mono) return setValid(s, mono, [...picked]);
      return true;
    };
    const paint = () => {
      for (const el of grid.children) el.classList.toggle('on', picked.has(Number(el.dataset.uid)));
      confirm.disabled = !valid();
      if (mono && req.kind === 'bond') {
        info.textContent = `Bond: ${mono.bondText}${req.must != null ? `, including ${CARDS[s.cards[req.must].id].name}` : ''}. Chosen ${picked.size} of ${mono.bond.length}.`;
      } else if (mono) {
        const sum = [...picked].reduce((n, u) => n + CARDS[s.cards[u].id].tier, 0);
        info.textContent = `Tiers chosen: ${sum} of ${mono.tier}${[...picked].some((u) => CARDS[s.cards[u].id].stackAs) ? ' (Pebble Golem can count as 2)' : ''}`;
      } else info.textContent = req.min === req.max ? `Choose ${req.min}.` : `Choose ${req.min} to ${req.max}.`;
    };
    for (const u of req.options) {
      const c = s.cards[u];
      const el = cardEl(c.id, { size: 's', badge: c.zone === 'hand' ? 'Hand' : c.zone === 'unit' ? (c.side === req.player ? 'Field' : 'Theirs') : null });
      el.dataset.uid = u;
      press(el, {
        tap: () => {
          sfx('click');
          if (picked.has(u)) picked.delete(u);
          else if (picked.size < req.max) picked.add(u);
          else if (req.max === 1) { picked.clear(); picked.add(u); }
          paint();
          if (req.max === 1 && req.min === 1 && !mono && valid()) { closeModal(); this.resolve([u]); }
        },
        hold: () => this.showDetail(u, true),
      });
      grid.append(el);
    }
    const footer = [];
    const cancel = req.cancel ? () => { closeModal(); this.resolve(null); } : null;
    if (cancel) footer.push(h('button.btn.ghost', { onclick: cancel }, 'Cancel'));
    if (!(req.max === 1 && req.min === 1 && !mono)) footer.push(confirm);
    // noClose: tapping outside must not lose the choice; right-click cancels only when Cancel exists.
    const closeModal = this.app.modal(req.prompt, h('div', info, grid), footer, { noClose: true, onBack: cancel ? () => { sfx('click'); cancel(); } : () => {} });
    this.inputClose = closeModal;
    paint();
  }

  setupRespond(s, req) {
    const e = req.event;
    let what = 'Respond?';
    const nm = (u) => (s.cards[u] && s.cards[u].faceUp ? CARDS[s.cards[u].id].name : 'a face-down card');
    if (e.t === 'attack') what = e.target == null ? `${nm(e.uid)} attacks you directly!` : `${nm(e.uid)} attacks ${nm(e.target)}!`;
    else if (e.t === 'summon') what = `${e.player === 1 ? 'Opponent summons' : 'You summon'} ${nm(e.uid)}.`;
    else if (e.t === 'activate') what = `${e.player === 1 ? 'Opponent activates' : 'You activate'} ${nm(e.uid)}.`;
    else if (e.t === 'end') what = 'End of the turn.';
    else if (e.t === 'phase') what = { draw: 'Your opponent has drawn.', main1: 'Your opponent is ending Main Phase 1.', battle: 'Your opponent is ending the Battle Phase.', main2: 'Your opponent is ending Main Phase 2.' }[e.phase] || 'Your opponent moves to the next phase.';
    let chosen = req.options.length === 1 ? req.options[0] : null;
    const ask = h('div.ask.bottom', h('div.q', what), h('div.muted', 'Chain a card in response?'));
    const cards = h('div.cards');
    for (const o of req.options) {
      const el = cardEl(s.cards[o.uid].id, { size: 's' });
      if (chosen === o) el.classList.add('on');
      press(el, { tap: () => { chosen = o; for (const x of cards.children) x.classList.toggle('on', x === el); go.disabled = false; }, hold: () => this.showDetail(o.uid, true) });
      cards.append(el);
    }
    const go = h('button.btn.cyan', { onclick: () => { if (chosen) this.resolve(chosen); } }, 'Activate');
    go.disabled = !chosen;
    ask.append(cards, h('div.row', h('button.btn.ghost', { onclick: () => this.resolve(null) }, 'Pass'), go));
    this.backAction = () => this.resolve(null);
    this.ui.layer.append(ask);
    sfx('alert');
    const focus = [e.uid, e.target].filter((u) => u != null);
    this.board.highlight(this.zonesOf(focus, 0xff5d73));
  }

  setupYesNo(s, req) {
    const ask = h('div.ask.bottom', h('div.q', req.prompt),
      h('div.row', h('button.btn.ghost', { onclick: () => this.resolve(false) }, 'No'), h('button.btn', { onclick: () => this.resolve(true) }, 'Yes')));
    this.backAction = () => this.resolve(false);
    this.ui.layer.append(ask);
  }

  // -------------------------------------------------------------- side panels
  showDetail(uid, overModal = false) {
    const s = this.s;
    const c = s.cards[uid];
    if (!c) return;
    if (c.side === 1 && !c.faceUp && (c.zone === 'unit' || c.zone === 'back')) return;
    if (c.owner === 1 && c.zone === 'hand' && c.side === 1) return;
    const extra = c.zone === 'unit' && c.faceUp ? { atk: atkOf(s, uid), hp: hpOf(s, uid), maxHp: maxHpOf(s, uid) } : null;
    this.app.modal(CARDS[c.id].name, detailEl(c.id, extra), null, { stack: overModal });
  }

  showPile(p, zone) {
    const s = this.s;
    const list = s.players[p][zone].slice().reverse();
    const grid = h('div.grid', { style: { '--gcw': '76px' } });
    const req = this.req;
    // Echo and Beyond effects you can use right now.
    const pileActs = p === 0 && zone === 'grave' && req && req.decide === 'main' ? req.actions.filter((a) => a.type === 'act' && s.cards[a.uid] && ['grave', 'banished'].includes(s.cards[a.uid].zone)) : [];
    const useEffect = (u, act, label) => {
      const close = this.app.modal(CARDS[s.cards[u].id].name, detailEl(s.cards[u].id), [
        h('button.btn', { onclick: () => { close(); closeList(); this.resolve(act); } }, label),
      ], { stack: true });
    };
    for (const u of list) {
      const el = cardEl(s.cards[u].id, { size: 's' });
      const act = p === 0 && zone === 'forge' && req && req.decide === 'main' ? req.actions.find((a) => (a.type === 'stack' || a.type === 'bond') && a.uid === u) : null;
      const echoAct = pileActs.find((a) => a.uid === u);
      const can = !!act;
      if (can || echoAct) el.classList.add('on');
      press(el, {
        tap: () => {
          if (echoAct) useEffect(u, echoAct, 'Use Echo');
          else if (can) {
            const close = this.app.modal(CARDS[s.cards[u].id].name, detailEl(s.cards[u].id), [
              h('button.btn', { onclick: () => { close(); closeList(); this.resolve(act); } }, act.type === 'bond' ? 'Bond Summon' : stackLabel(CARDS[s.cards[u].id])),
            ], { stack: true });
          } else this.showDetail(u, true);
        },
        hold: () => this.showDetail(u, true),
      });
      grid.append(el);
    }
    const title = `${p === 0 ? 'Your' : 'Opponent\'s'} ${zone === 'grave' ? 'Grave' : 'Forge'} (${list.length})`;
    const hint = p === 0 && zone === 'forge' ? h('p.muted', { style: { margin: '0 0 8px', fontSize: '12px' } }, 'Monoliths are Stack Summoned with units whose Tiers add up exactly to their Tier. Rank Stacks take 2 or more units of the same Tier; Tune Summons take 1 Tuner plus units whose Tiers add up exactly. Bond units need the exact materials they list. Glowing ones can be summoned now.')
      : p === 0 && zone === 'grave' && pileActs.length ? h('p.muted', { style: { margin: '0 0 8px', fontSize: '12px' } }, 'Glowing cards have an Echo or Beyond effect you can use now. Tap one to use it.') : null;
    // Banished cards are shown with the grave.
    let banished = null;
    if (zone === 'grave' && s.players[p].banished.length) {
      const bgrid = h('div.grid', { style: { '--gcw': '64px' } });
      for (const u of s.players[p].banished.slice().reverse()) {
        const act = pileActs.find((a) => a.uid === u);
        if (s.cards[u].flags.fd) { bgrid.append(h('div.card.sz-s.fd-card', { title: 'Banished face-down' }, h('div.fd-label', 'Face-down'))); continue; }
        const el = cardEl(s.cards[u].id, { size: 's', dim: !act });
        if (act) el.classList.add('on');
        press(el, { tap: () => (act ? useEffect(u, act, 'Use Beyond') : this.showDetail(u, true)), hold: () => this.showDetail(u, true) });
        bgrid.append(el);
      }
      banished = h('div', h('div.sect', `Banished (${s.players[p].banished.length})`), bgrid);
    }
    const closeList = this.app.modal(title, h('div', hint, list.length ? grid : h('p.muted', 'Empty.'), banished));
  }

  showLog() {
    const list = h('div.loglist', this.s.log.slice(-80).reverse().map((l) => h('p', h('b', `T${l.turn}`), l.text)));
    this.app.modal('Duel log', list);
  }

  menu() {
    const close = this.app.modal('Duel', h('div.howto',
      h('p', 'Long-press any card to read it. Tap the Grave and Forge counters to look through them.'),
    ), [
      h('button.btn.ghost', { onclick: () => { close(); this.app.showRules(); } }, 'Rules'),
      h('button.btn.red', { onclick: () => { close(); this.surrender(); } }, this.spectate ? 'Stop watching' : 'Surrender'),
    ]);
  }

  surrender() {
    if (this.spectate) { this.aborted = true; if (this.resolve) this.resolve(null); return; }
    const close = this.app.modal('Surrender?', h('p', 'You will lose this duel.'), [
      h('button.btn.ghost', { onclick: () => close() }, 'Keep playing'),
      h('button.btn.red', { onclick: () => { close(); this.aborted = true; if (this.resolve) this.resolve(null); } }, 'Surrender'),
    ]);
  }
}
