// Boot and the app shell: screens, modals, duels and their rewards.
import './data/cards.js';
import { CARDS } from './engine/core.js';
import { Board } from './gfx/board.js';
import { preloadArt } from './gfx/art.js';
import { STARTERS } from './data/decks.js';
import { freshSave, activeDeck, deckProblems, grant, recordDuel, rankResult, dailyCheck } from './meta/save.js';
import { migrateLegacy, lastProfile, loadProfileSave, writeProfileSave, touchProfile, getProfile } from './meta/profiles.js';
import { RANKS } from './data/meta.js';
import { readyCounts, record, deckArch, payText, MEDAL_PAY } from './meta/quests.js';
import { DuelScreen } from './ui/duel.js';
import * as S from './ui/screens.js';
import { h, $, toast } from './ui/dom.js';
import { sfx, unlockAudio, audioSettings, playMusic, loadAudioFiles } from './audio.js';

class App {
  constructor() {
    // Nobody is signed in until the login screen says so; this stand-in keeps settings readable.
    this.profile = null;
    this.save = freshSave();
    this.board = new Board($('#gl'));
    this.duel = new DuelScreen(this);
    this.modals = [];
    // Per-screen memory for this session (filters, sort, scroll), so they survive redraws and trips away.
    this.uiMemory = {};
    this.current = null;
    this.screenBack = null;
    this.applySettings();
    loadAudioFiles();
    window.addEventListener('resize', () => this.board.resize());
    document.addEventListener('pointerdown', () => unlockAudio(), { once: true });
    this.bindBack();
    // Draw the art for the starters first; the rest fills in as it is needed.
    preloadArt(Object.values(STARTERS).map((s) => s.mascot));
  }

  persist() { if (this.profile) writeProfileSave(this.profile.id, this.save); }
  applySettings() { audioSettings(this.save.settings); }
  music(name) { playMusic(name); }

  // -------------------------------------------------------------- profiles
  signIn(profile, { remember = false } = {}) {
    this.profile = touchProfile(profile.id, remember) || profile;
    this.save = loadProfileSave(profile.id);
    this.save.name = this.profile.name;
    this.uiMemory = {};
    this.applySettings();
    const gift = dailyCheck(this.save);
    this.persist();
    unlockAudio();
    sfx('coin');
    this.music('menu');
    if (!this.save.starter) this.go('starter');
    else this.go('home', { gift });
  }

  signOut() {
    this.persist();
    this.profile = null;
    this.save = freshSave();
    this.applySettings();
    this.go('login');
  }

  // Keeps the signed-in profile's name and password state current after Settings changes them.
  refreshProfile() { if (this.profile) this.profile = getProfile(this.profile.id) || this.profile; }

  // -------------------------------------------------------------- back / cancel
  // Right-click (with a mouse) and Escape both mean "cancel or go back" everywhere.
  bindBack() {
    let lastPointer = 'mouse';
    document.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType || 'mouse'; }, true);
    document.addEventListener('contextmenu', (e) => {
      // Text fields keep the browser's menu, for copy and paste.
      if (e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
      e.preventDefault();
      // A long-press on a touch screen also fires contextmenu; that one means "read the card".
      if ((e.pointerType || lastPointer) !== 'mouse') return;
      this.back();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const f = document.activeElement;
      if (!this.modals.length && f && /^(INPUT|TEXTAREA)$/.test(f.tagName)) { f.blur(); return; }
      e.preventDefault();
      this.back();
    });
  }

  back() {
    const top = this.modals[this.modals.length - 1];
    if (top) {
      if (top._back) top._back();
      else if (!top._noClose) { sfx('click'); top._close(); }
      return true;
    }
    const opening = $('.opening');
    if (opening) { if (opening._back) opening._back(); return true; }
    if (!$('#duel').hidden) return this.duel.back();
    if (this.screenBack) { sfx('click'); this.screenBack(); return true; }
    return false;
  }

  missionsReady() { return readyCounts(this.save).total > 0; }

  go(name, params = {}) {
    if (name === 'title') name = 'login';
    if (!this.profile) name = 'login';
    else if (name !== 'login' && name !== 'starter' && !this.save.starter) name = 'starter';
    this.closeAllModals();
    this.current = { name, params };
    this.onCollectionChange = null;
    this.screenBack = null;
    const fn = {
      login: S.loginScreen, starter: S.starterScreen, home: S.homeScreen, solo: S.soloScreen, duel: S.duelScreen,
      decks: S.decksScreen, editor: S.editorScreen, shop: S.shopScreen, cards: S.cardsScreen, missions: S.missionsScreen, settings: S.settingsScreen,
    }[name] || S.homeScreen;
    fn(this, params);
    if (this.profile) this.music(['decks', 'editor', 'cards'].includes(name) ? 'deck' : 'menu');
    const content = $('#screen .content');
    if (content) content.scrollTop = 0;
  }

  // After crafting or dismantling: redraw just what shows the collection when the screen knows how
  // (keeping its filters and scroll), otherwise the whole screen.
  collectionChanged() {
    if (this.onCollectionChange) { this.onCollectionChange(); S.updateMoney(this); return; }
    this.refreshScreen();
  }

  refreshScreen() {
    if (!this.current) return;
    const content = $('#screen .content, #screen .pool');
    const pool = $('#screen .pool');
    const y = pool ? pool.scrollTop : content ? content.scrollTop : 0;
    const { name, params } = this.current;
    this.go(name, params);
    const p2 = $('#screen .pool') || $('#screen .content');
    if (p2) p2.scrollTop = y;
  }

  // Returns a close function. onBack: what right-click / Escape does (by default, close).
  modal(title, body, footer = null, { stack = false, noClose = false, onBack = null } = {}) {
    if (!stack) this.closeAllModals();
    const layer = h('div.modal-layer');
    const close = () => { layer.remove(); this.modals = this.modals.filter((m) => m !== layer); };
    layer._close = close;
    layer._noClose = noClose;
    layer._back = onBack;
    const box = h('div.mbox',
      h('header', h('h2', title), noClose ? null : h('button.xbtn', { onclick: () => { sfx('click'); close(); }, 'aria-label': 'Close' }, '✕')),
      h('div.mbody', body),
      footer && footer.length ? h('footer', footer) : null);
    layer.append(box);
    if (!noClose) layer.addEventListener('pointerdown', (e) => { if (e.target === layer) { layer._armed = true; } });
    if (!noClose) layer.addEventListener('click', (e) => { if (e.target === layer && layer._armed) close(); });
    $('#app').append(layer);
    this.modals.push(layer);
    return close;
  }
  closeModal() { const m = this.modals[this.modals.length - 1]; if (m) m._close(); }
  closeAllModals() { for (const m of this.modals.slice()) m._close(); }

  cardDetail(id) { S.cardDetailModal(this, id, true); }
  showRules() {
    this.modal('How to play', S.rulesBody(), null, { stack: true });
    if (this.profile) { record(this.save, 'rules'); this.persist(); }
  }

  myDeck() {
    const deck = activeDeck(this.save);
    const probs = deckProblems(this.save, deck);
    if (probs.length) {
      toast(`Your deck is not ready: ${probs[0]}`, 3200);
      this.go('decks');
      return null;
    }
    return { name: this.save.name, main: deck.main.slice(), forge: deck.forge.slice() };
  }

  async startDuel(cfg) {
    this.closeAllModals();
    const back = this.current ? { ...this.current } : { name: 'home', params: {} };
    $('#screen').hidden = true;
    sfx('turn');
    const res = await this.duel.start(cfg);
    const won = res.winner === 0;
    const s = this.save;
    const rewards = [];
    // CPU vs CPU: nothing to record or pay; a tournament may still need the result.
    if (cfg.spectate) {
      if (cfg.onEnd && res.winner != null) cfg.onEnd(res);
      this.persist();
      if (res.winner != null) {
        this.music('win');
        const name = res.winner === 0 ? cfg.me.name : cfg.opp.name;
        await this.showResult(true, [['Winner', name], ['Turns', String(res.s.turn)]], res, cfg, `${name} wins`);
      }
      this.duel.teardown();
      this.board.clear();
      this.go(back.name, back.params);
      return;
    }
    const medals = recordDuel(s, res.s, won, { mode: cfg.mode, level: cfg.opp.level, arch: deckArch(cfg.me.main), oppArch: deckArch(cfg.opp.main), surrendered: res.surrendered });
    if (cfg.mode === 'solo') {
      if (won) {
        if (!s.solo[cfg.key]) {
          s.solo[cfg.key] = 1;
          s.crystals += cfg.stage.crystals;
          rewards.push(['First clear', `${cfg.stage.crystals} Crystals`]);
          const got = grant(s, cfg.stage.cards);
          for (const g of got) rewards.push([g.isNew ? 'New card' : 'Card', CARDS[g.id].name + (g.dust ? ` (+${g.dust} Fragments)` : '')]);
        } else { s.crystals += 30; rewards.push(['Replay', '30 Crystals']); }
      }
    } else if (cfg.mode === 'ranked') {
      const gain = won ? 60 : 20;
      s.crystals += gain;
      rewards.push([won ? 'Win' : 'Played', `${gain} Crystals`]);
      const rr = rankResult(s, won);
      if (rr.promoted) rewards.push(['Promoted', `${RANKS[s.ranked.tier].name} · +${rr.reward} Crystals`]);
      else rewards.push(['Rank', `${RANKS[s.ranked.tier].name} · ${s.ranked.stars} star${s.ranked.stars === 1 ? '' : 's'}`]);
    } else if (cfg.mode === 'tourney') {
      // The bracket pays: a win advances and earns Crystals, the title earns more (see onEnd).
      if (cfg.onEnd) for (const r of cfg.onEnd(res) || []) rewards.push(r);
    } else {
      const gain = won ? 30 : 10;
      s.crystals += gain;
      rewards.push([won ? 'Win' : 'Played', `${gain} Crystals`]);
    }
    if (!rewards.length) rewards.push([cfg.mode === 'solo' ? 'No reward' : 'Result', cfg.mode === 'solo' ? 'Win to claim this stage' : 'Better luck next time']);
    for (const m of medals.slice(0, 4)) rewards.push([`Medal: ${m.name}`, payText(MEDAL_PAY[m.metal])]);
    if (medals.length > 4) rewards.push(['Medals', `and ${medals.length - 4} more`]);
    const ready = readyCounts(s).total;
    if (ready) rewards.push(['Missions', `${ready} reward${ready > 1 ? 's' : ''} ready to claim`]);
    this.persist();
    this.music(won ? 'win' : 'lose');
    await this.showResult(won, rewards, res, cfg);
    this.duel.teardown();
    this.board.clear();
    this.go(back.name, back.params);
  }

  showResult(won, rewards, res, cfg, title = null) {
    return new Promise((resolve) => {
      const box = h('div.result', { class: won ? 'win' : 'lose' },
        h('div.box.panel',
          h('h1', title || (won ? 'Victory' : 'Defeat')),
          h('div.muted', res.surrendered ? 'You surrendered.' : `${cfg.opp.name} · turn ${res.s.turn}`),
          h('div.rewards', rewards.map(([a, b]) => h('div.rw', a, h('b', b)))),
          h('button.btn.big.wide', { onclick: () => { box.remove(); resolve(); } }, 'Continue')));
      $('#duel').append(box);
    });
  }
}

function boot() {
  migrateLegacy();
  const app = new App();
  window.blockbound = app;
  $('#boot').remove();
  // Developer shortcut: ?home signs straight in to the last profile if it needs no password here.
  const last = lastProfile();
  if (new URLSearchParams(location.search).has('home') && last && (!last.pass || last.remember)) app.signIn(last, { remember: last.remember });
  else app.go('login');
}

try { boot(); } catch (e) {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = 'Blockbound could not start: ' + e.message;
}
