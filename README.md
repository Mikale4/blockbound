# Blockbound

A voxel trading card game for the browser, built to be played on a phone.

You build a deck, open packs, and duel AI rivals on a voxel board where every unit is a little
block creature standing on its card. It plays like the big monster-summoning card games: units
with ATK and DEF, Spells, Traps that answer your opponent's moves, chains, offerings for big
units, and an extra deck of Monoliths that you Stack Summon. The cards, creatures, names, rules
text and art are all original and built in code.

## Play

**Play it now: https://mikale4.github.io/blockbound/**

It is a static site with no build step. To run it locally:

```sh
npm start        # then open http://localhost:8080/
```

Any static host works (GitHub Pages and so on). It has to be served over HTTP because it uses
ES modules. Progress is saved in the browser. On a phone, "Add to Home Screen" runs it
full screen.

## What is in it

- **110 cards** across six elements, each with its own voxel model or icon:
  Cinder (Ember dragons and burn), Reef (Tide sea creatures, bounce and draw), Moss (Grove
  beasts and Sprout tokens), Brick (Stone golems and Monoliths), Halo (Lumen knights and
  equips) and Hex (Umbra fiends and the grave), plus neutral staples.
- **Duels** on a 3D voxel field: units drop in with a burst of cubes, lunge to attack, and
  shatter into their voxels when destroyed. Terrain Spells reshape the board (lava, sunken
  reef, forest, quarry, cathedral, hollow).
- **An AI that plays properly.** It plays every option out on a copy of the duel and scores
  the result, judges attacks and trap responses the same way, and does not peek at your
  face-down cards (except on Hard). Three difficulties.
- **Collecting.** Four packs of 8 cards (the last is Rare or better), four rarities with a
  foil shimmer on Legendaries, crafting and dismantling with Fragments, and NEW tags.
- **Six starter decks**, one picked at the start; a deck builder with filters, search and
  auto-fill; as many decks as you like.
- **Solo**: six paths of four duels, each ending with a champion. First clears award Crystals
  and a card from that path, including each path's Legendary. You can borrow the path's deck.
- **Ranked**: a ladder from Pebble to Obsidian against AI rivals whose decks and skill rise
  with you, with promotion rewards.
- **Daily missions and a login streak** for Crystals. Free duels against any deck at any
  difficulty.

There is no online play: every opponent is the AI on your device.

## Rules in short

- 6000 LP each. Reduce your opponent to 0, or make them draw from an empty deck.
- Turn: Draw, Main, Battle, Main 2, End. The first player skips the first draw and cannot
  attack on the first turn.
- One Normal Summon or Set per turn. Tier 5 to 6 needs one offering, Tier 7 and above two.
- ATK against ATK: the weaker unit is destroyed and its controller takes the difference.
  ATK against DEF: the defender is destroyed if ATK is higher (no damage unless Pierce); if
  lower, the attacker's controller takes the difference.
- Traps are set first and can be used from the next turn, usually in response to attacks or
  summons. Activations form a chain that resolves last in, first out.
- Monoliths live in your Forge. Send units whose Tiers add up exactly to a Monolith's Tier to
  Stack Summon it.
- Keywords: Guard, Pierce, Twin, Swift, Ward, Sturdy. Timings: Arrive, Fall, Flip.

## Controls

| | Touch | Mouse |
|---|---|---|
| Play a card | Tap a glowing card, pick an action | Click |
| Read a card | Long-press | Press and hold |
| Attack | Tap your unit, then the enemy | Click |
| Browse grave or forge | Tap the counter | Click |

Portrait is the main layout; landscape phones, tablets and desktops get their own.

## Project layout

```
index.html, css/            page shell and styles
js/engine/core.js           duel state, zones, stats, auras, Stack Summon maths
js/engine/rules.js          the duel as generators: turns, summons, chains, battle, effect context
js/engine/runner.js         synchronous (AI look-ahead) and asynchronous (UI) drivers
js/engine/ai.js             the AI: simulate each option, score the board
js/data/cards.js            every card, its effects and its art description
js/data/decks.js            starter and champion decks
js/data/meta.js             packs, solo paths, ranks, missions
js/meta/save.js             collection, crafting, decks, missions, ranks, saving
js/gfx/                     voxel mesher, creature builders, spell icons, card art, the 3D board
js/ui/                      duel screen, cards, menus
js/audio.js                 synthesised sound effects and music
tests/                      rules and collection tests
tools/sim.mjs               AI-vs-AI duels between every pair of decks
tools/gallery.html          every card's art on one page
```

## Development

```sh
npm test                                   # rules and collection tests
node tools/sim.mjs 12           # win rates between starter decks (12 duels per pair)
node tools/sim.mjs 4 normal master   # the champion decks
```

Add `?auto` to the page address to let the AI play your side as well.


Card effects are generator functions that drive the duel through a small context
(`c.draw`, `c.destroy`, `c.summon`, `c.search` and so on), so a new card is usually a few
lines in `js/data/cards.js` plus an `art` entry naming one of the voxel body plans in
`js/gfx/models.js` or icons in `js/gfx/icons.js`.

## Hosting

GitHub Pages serves the `main` branch from the repository root (Settings, Pages, Deploy from a
branch). `.nojekyll` tells Pages to publish the files as they are. Three.js (MIT) is vendored in
`vendor/three/` so nothing loads from a CDN apart from the two Google Fonts.
