// Boot and the app shell: screens, modals, duels and their rewards.
import './data/cards.js';
import { CARDS } from './engine/core.js';
import { Board } from './gfx/board.js';
import { preloadArt } from './gfx/art.js';
import { STARTERS } from './data/decks.js';
import { loadSave, writeSave, activeDeck, deckProblems, grant, recordDuel, rankResult, dailyCheck } from './meta/save.js';
import { MISSIONS, RANKS } from './data/meta.js';
import { DuelScreen } from './ui/duel.js';
import * as S from './ui/screens.js';
import { h, $, clear, toast } from './ui/dom.js';
import { cardEl } from './ui/card.js';
import { sfx, unlockAudio, audioSettings, playMusic } from './audio.js';

class App {
  constructor() {
    this.save = loadSave();
    this.board = new Board($('#gl'));
    this.duel = new DuelScreen(this);
    this.modals = [];
    this.current = null;
    this.applySettings();
    window.addEventListener('resize', () => this.board.resize());
    document.addEventListener('pointerdown', () => unlockAudio(), { once: true });
    // Draw the art for the starters first; the rest fills in as it is needed.
    preloadArt(Object.values(STARTERS).map((s) => s.mascot));
  }

  persist() { writeSave(this.save); }
  applySettings() { audioSettings(this.save.settings); }
  music(name) { playMusic(name); }

  missionsReady() {
    return this.save.missions.list.some((m) => !m.claimed && m.progress >= ((MISSIONS.find((x) => x.id === m.id) || {}).goal || Infinity));
  }

  go(name, params = {}) {
    this.closeAllModals();
    this.current = { name, params };
    this.onCollectionChange = null;
    const fn = {
      title: S.titleScreen, starter: S.starterScreen, home: S.homeScreen, solo: S.soloScreen, duel: S.duelScreen,
      decks: S.decksScreen, editor: S.editorScreen, shop: S.shopScreen, cards: S.cardsScreen, missions: S.missionsScreen, settings: S.settingsScreen,
    }[name] || S.homeScreen;
    if (name !== 'title' && name !== 'starter' && !this.save.starter) return this.go('starter');
    fn(this, params);
    const content = $('#screen .content');
    if (content) content.scrollTop = 0;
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

  // Returns a close function.
  modal(title, body, footer = null, { stack = false, noClose = false } = {}) {
    if (!stack) this.closeAllModals();
    const layer = h('div.modal-layer');
    const close = () => { layer.remove(); this.modals = this.modals.filter((m) => m !== layer); };
    layer._close = close;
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
  showRules() { this.modal('How to play', S.rulesBody(), null, { stack: true }); }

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
    recordDuel(s, res.s, won);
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
    } else {
      const gain = won ? 30 : 10;
      s.crystals += gain;
      rewards.push([won ? 'Win' : 'Played', `${gain} Crystals`]);
    }
    if (!rewards.length) rewards.push([cfg.mode === 'solo' ? 'No reward' : 'Result', cfg.mode === 'solo' ? 'Win to claim this stage' : 'Better luck next time']);
    if (this.missionsReady()) rewards.push(['Missions', 'A mission is ready to claim']);
    this.persist();
    sfx(won ? 'win' : 'lose');
    await this.showResult(won, rewards, res, cfg);
    this.duel.teardown();
    this.board.clear();
    this.music('menu');
    this.go(back.name, back.params);
  }

  showResult(won, rewards, res, cfg) {
    return new Promise((resolve) => {
      const box = h('div.result', { class: won ? 'win' : 'lose' },
        h('div.box.panel',
          h('h1', won ? 'Victory' : 'Defeat'),
          h('div.muted', res.surrendered ? 'You surrendered.' : `${cfg.opp.name} · turn ${res.s.turn}`),
          h('div.rewards', rewards.map(([a, b]) => h('div.rw', a, h('b', b)))),
          h('button.btn.big.wide', { onclick: () => { box.remove(); resolve(); } }, 'Continue')));
      $('#duel').append(box);
    });
  }
}

function boot() {
  const app = new App();
  window.blockbound = app;
  const gift = app.save.starter ? dailyCheck(app.save) : 0;
  if (!app.save.starter) dailyCheck(app.save);
  app.persist();
  $('#boot').remove();
  const q = new URLSearchParams(location.search);
  if (q.has('home') && app.save.starter) app.go('home', { gift });
  else app.go('title');
  if (gift) setTimeout(() => toast(`Daily login: +${gift} Crystals`), 600);
}

try { boot(); } catch (e) {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = 'Blockbound could not start: ' + e.message;
}
