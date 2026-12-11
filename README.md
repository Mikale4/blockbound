# Blockbound

A voxel trading card game for the browser, built to be played on a phone.

You build a deck, open packs, and duel AI rivals on a voxel board where every unit is a little
block creature standing on its card. It plays like the big monster-summoning card games: units
with ATK and HP, Spells, Traps that answer your opponent's moves, chains, offerings for big
units, and an extra deck (the Forge) of Monoliths and Bond units. The cards, creatures, names,
rules text and art are all original and built in code.

## Play

**Play it now: https://mikale4.github.io/blockbound/**

It is a static site with no build step. To run it on your own computer (needs [Node.js](https://nodejs.org/)):

- **Windows:** double-click `play.cmd`. It starts a small local server and opens the game in your
  browser. Keep its window open while you play.
- **Anywhere:** run `npm start`, then open http://localhost:8080/ (`npm run play` opens it for you).

Opening `index.html` straight from the folder does not work: browsers will not run the game's
ES modules from a `file://` address, so the page explains this instead of loading. Any static host
works too (GitHub Pages and so on). Progress is saved in the browser. On a phone, "Add to Home Screen" runs it
full screen.

## What is in it

- **439 cards** across nine elements, each with its own voxel model or icon, in nineteen
  archetypes plus neutral staples:
  - Ember: Cinder (dragons and burn) and Warband (goblins that summon each other from the deck).
  - Tide: Reef (bounce and draw) and Corsair (pirates that board from the hand).
  - Grove: Moss (beasts and Sprout tokens) and Mothkin (insects that Ascend).
  - Stone: Brick (golems and Monoliths) and Gearwright (clockwork that Bonds).
  - Lumen: Halo (knights and equips) and Reliquary (saints that rise from the grave).
  - Umbra: Hex (the grave) and Vesper (Drain).
  - Frost: Rime (Freeze) and Shard (crystal walls and Bonds).
  - Volt: Dynamo (Charge), Tempest (birds that attack directly) and Blink (machines that
    vanish and come back).
  - Aether: Nebula (Banish) and Mirage (Flash from the hand).
  - 18 generic Monoliths, Tier 2 to 10, that any units can stack into.
  - Neutral cards that summon from every zone, and Terrains that change the rules for both
    players (no damage for whoever is behind, sealed graves, a cap on summons, units banished
    instead of destroyed, swapped ATK and HP, and more).
- **Duels** on a 3D voxel field: units drop in with a burst of cubes, lunge to attack, and
  shatter into their voxels when destroyed. Terrain Spells reshape the board (lava, sunken
  reef, forest, quarry, cathedral, hollow, ice, storm, cosmos, crimson moon, foundry, harbor,
  arena, library). A coin
  toss decides who chooses to go first.
- **An AI that plays properly.** It plays every option out on a copy of the duel and scores
  the result, judges attacks and trap responses the same way, and does not peek at your
  face-down cards (except on Hard). Three difficulties.
- **Collecting.** Twelve packs of 8 cards (the last is Rare or better), including a Monolith
  Vault of Forge cards and World Shapers of Terrains; a Spotlight pack for each archetype, unlocked once you own a card from
  it; and Deck Kits that sell an archetype's whole starter deck. Four rarities with a foil
  shimmer on Legendaries, crafting and dismantling with Fragments, and NEW tags.
- **Blockbound Originals**: five decks built on rules found nowhere else, and the five a new
  player chooses between. Each has a Starter list, a Champion list, a Solo path and its own Forge.
  - Lanternkeep (Lumen, control): a Beacon on top of your deck is shown to both players and
    works from there; some Beacons answer the opponent straight off the deck top. Kindle cards
    act when you draw them, and Hang puts a card from your hand back on top.
  - Rustbloom (Grove, attrition): Blight counters burn 200 HP off a unit at the end of every
    turn and spread to its neighbours. Sporeborn units are immune.
  - Goldseam (Stone, battle): Goldseam units gain ATK equal to the damage they carry. Scar
    effects fire when a unit survives a battle, and cards like Kiln Fire and Crackle Glaze
    damage your own golems on purpose.
  - Ravenpost (Umbra, disruption): Letters are Spells you deliver into your opponent's hand.
    They take a hand slot, so the holder draws less, cannot be played, and open against the
    holder at the end of their turn.
  - Steepwood (Tide, patience): cards with Steep gain a counter at the end of each of your turns
    that you keep them in hand (up to 3), and their effects grow with each one when you play them.
- **Starter decks** of 40 cards for every archetype; a deck builder with search,
  sorting (type, name, ATK, HP, Tier, rarity, Element, copies owned), filters (type, Element,
  archetype, rarity, Tier, owned, in deck, new) and auto-fill; as many decks as you like.
  The Cards screen starts empty and shows cards once you search a name or set a filter; "Show all"
  lists every card, built a page at a time as you scroll, with card art kept only near the screen.
  Every deck has a plan, going first (Traps, protection, draw power to build a board) or going
  second (removal, hand traps and Ambush to break one), and whoever wins the coin toss picks by it.
  Starter and champion lists, and auto-fill, fill a deck with its own archetype first, then a chosen
  set of generic hand traps, Ambush and draw cards in the order its plan prefers. A generic card
  can be part of a deck's engine: Blink runs 3 Desperate Wish, whose cost banishes cards Blink
  gets back, while decks that need their cards in play leave it out. Forges take the
  archetype's own Forge units, then the generic going-first or going-second Forge set. The AI holds
  Forge units that answer a board (archetype ones too) until the opponent has something to answer.
- **Solo**: nineteen paths of four duels, each ending with a champion. First clears award
  Crystals and a card from that path, including each path's Legendary. You can borrow the
  path's deck.
- **Ranked**: a ladder from Pebble to Obsidian against AI rivals whose decks and skill rise
  with you, with promotion rewards. From Iron up, rivals can bring Champion lists and the
  60-card Piles, and tournaments with Champion decks include the Piles too.
- **Daily missions and a login streak** for Crystals. Free duels against any deck at any
  difficulty.
- **Profiles.** A sign-in screen holds up to 8 duelists on one device, each with their own
  collection and progress and an optional password ("Keep me signed in" skips it next time).
  Profiles live in the browser, so a password keeps people sharing a device apart; it is not
  online account security and cannot be recovered.
- **Auto.** The Auto button in a duel (or the A key) lets the AI play your side; tap it again
  to take over at the next decision.
- **Your own audio.** Sound effects and music files dropped into `audio/` replace the built-in
  synthesised sounds one by one, including separate music for when you are ahead or behind.
  See `audio/README.md`.

There is no online play: every opponent is the AI on your device.

## Rules in short

- 8000 LP and 5 cards each; decks hold 40 to 60 cards, plus a Forge of up to 20. Reduce your opponent to 0, or make
  them draw from an empty deck. At turn 60 the duelist with more LP wins.
- Turn: Draw, Main, Battle, Main 2, End. Draw until you hold 5 cards (none if you already
  do; if you hold 5 or more and none can be played, the hand is shuffled into the deck and you
  draw 5). The first player cannot attack on the first turn. At the end of your turn, discard down
  to 5.
- Normal Summon as many units as you like. Units are always face-up and can always attack: there
  are no positions, and units are never set. Tier 5 to 6 needs one offering, Tier 7 and above two.
- Every unit has ATK and HP. In battle the two units trade blows: each deals its ATK as damage
  to the other's HP, and the controller of the unit with less ATK takes the difference as LP
  damage. Damage to HP stays until the unit leaves the field; a unit at 0 HP is destroyed. If
  the number of units on the defending side changes after an attack is declared, the attack is
  replayed: the attacker picks a new target or calls it off.
- Traps are set first and can be used from the next turn, usually in response to attacks or
  summons (including summons made by effects, once they finish). Activations form a chain that
  resolves last in, first out. Arrive effects are activations too, so hand traps can answer
  them; a unit summoned by an effect mid-chain activates its Arrive once the chain is done.
  Quick effects (once per turn) let a face-up unit answer the opponent on either turn.
  Counter Traps are Traps marked "Counter Trap"; some cards act whenever you activate one.
  Some effects make a player skip their next Draw Phase (they draw nothing that turn).
- Phase changes work like the card game: the turn player always acts first in each phase. After
  the Draw Phase draw, and when the turn player tries to leave Main Phase 1, the Battle Phase or
  Main Phase 2, the opponent may use a fast effect that fits the moment (for example Moonrise
  Omen after the draw, or Swarm Scout and Grudge Imp at the end of Main Phase 1, as these need
  the opponent's Main Phase). If they do, the turn player keeps playing in that phase. The
  "Smart" prompt setting asks at these windows only when you hold a hand trap that fits.
- Monoliths live in your Forge. Send units whose Tiers add up exactly to a Monolith's Tier to
  Stack Summon it. Generic Monoliths take any units; others need a certain kind among them.
- Bond units also live in the Forge. Send units that match each material they list (for
  example "1 Rime unit + 1 Beast") to Bond Summon them.
- Ascend: a unit that says "Ascend: from ..." can be summoned from the hand in place of a
  matching face-up unit you control, with no offerings.
- Flash: an effect used from the hand when the opponent does the named thing; the card is
  discarded to use it.
- Effects can Summon units from the deck, hand, grave or banished pile, often with no
  offerings. Ambush works like Flash but the card stays (it usually summons itself); Hand
  Act is used from the hand in your Main Phase; Echo from the grave; Beyond while banished.
  Phase out banishes a unit until the end of the turn. "Once per turn by name" counts every
  copy of a card.
- Each player has their own Terrain zone, so both players' Terrains can be in play at once;
  a new Terrain replaces only your own. Tap a Terrain's name to read it or use it; some Terrains
  can be used by either player on their own turn.
- Freeze stops a unit attacking or changing position until the end of its controller's next
  turn. Charge counters are stored on cards and spent by effects. Banished cards leave play
  without going to the grave.
- Keywords: Guard, Pierce (double damage to units' HP in battle), Twin, Swift, Ward, Sturdy
  (holds on with 1 HP once per turn), Drain (gain the battle damage as LP), Veil (cannot be
  attacked while its controller has a unit without Veil). Timings: Arrive, Fall.
- A coin toss starts each duel; the winner chooses to go first or second.
- Blockbound Originals add five rules: Beacon and Kindle (the deck top), Blight (counters that
  deal damage at the end of each turn and spread), Goldseam and Scar (damage that becomes
  ATK), Letters (Spells delivered into the opponent's hand that open at the end of their turn)
  and Steep (cards that grow stronger the longer you hold them).

## Controls

| | Touch | Mouse |
|---|---|---|
| Play a card | Tap a glowing card, pick an action | Click |
| Read a card | Long-press | Press and hold |
| Attack | Tap your unit, then the enemy | Click |
| Browse grave or forge | Tap the counter | Click |
| Cancel or go back | Back button, Cancel, Pass | Right-click or Escape |
| Auto play | Auto button | Auto button or A |

Portrait is the main layout; landscape phones, tablets and desktops get their own.

## Project layout

```
index.html, css/            page shell and styles
js/engine/core.js           duel state, zones, stats, auras, Stack Summon maths
js/engine/rules.js          the duel as generators: turns, summons, chains, battle, effect context
js/engine/runner.js         synchronous (AI look-ahead) and asynchronous (UI) drivers
js/engine/ai.js             the AI: simulate each option, score the board
js/data/cardkit.js          shorthands for writing cards (effects, targets, constructors)
js/data/cards.js            the first set, elements and archetypes; combines every set
js/data/set-*.js            the expansions: rally (Warband, Corsair), relic (Reliquary, Blink),
                            fields (neutral summons and rule-changing Terrains), frost, volt,
                            aether, wilds (Mothkin, Vesper,
                            Gearwright) and support (neutral cards and generic Monoliths)
js/data/set-ex-*.js         later expansions (registered in nx.js): new archetypes such as
                            Whitescale, Duskmage, Showpals, Warstone, Ironvine, Tickblade,
                            Cogsworn, Toolbots, Fernfolk, Gorgemaw, Skyrig, Coralcode, Bistro,
                            Oathkin, Dinobrawlers, Morphosaurs, Wayfarers, the Verdict
                            Choir, Equinox, Torii Spirits, Telewarp, Tin Toys, Carapace,
                            Colosseum Beasts, Mirrorveil, Underpath, Merrow and Hollowhand,
                            and new cards for older ones (set-ex-f holds only those)
js/data/decks.js            starter and champion decks, and the 60-card Piles the CPU can play
js/data/deckfill.js         what fills a deck's empty slots (lists and auto-fill)
js/data/meta.js             packs, solo paths, ranks, missions
js/meta/save.js             collection, crafting, decks, missions, ranks
js/meta/profiles.js         profiles on this device: names, passwords, a save each
js/gfx/                     voxel mesher, creature builders, spell icons, card art, the 3D board
js/ui/                      duel screen, cards, menus
js/audio.js                 audio files from audio/, with synthesised sound for anything missing
audio/                      optional sound effect and music files (see audio/README.md)
tests/                      rules and collection tests
tools/sim.mjs               AI-vs-AI duels between every pair of decks
tools/gallery.html          every card's art on one page
```

## Development

```sh
npm test                                   # rules, collection and expansion tests, plus a fuzz run
node tools/sim.mjs 12           # win rates between starter decks (12 duels per pair)
node tools/sim.mjs 4 normal master   # the champion decks
node tools/sim.mjs 6 normal starter only=warband,blink   # just those decks against all others
```

`tools/gallery.html?only=wb_,cs_` shows the art for cards whose ids start with those prefixes.

Add `?auto` to the page address to start every duel with Auto on, and `?home` to skip the
sign-in screen for the last profile when it needs no password on this device.


Card effects are generator functions that drive the duel through a small context
(`c.draw`, `c.destroy`, `c.summon`, `c.search` and so on), so a new card is usually a few
lines in one of the `js/data/set-*.js` files plus an `art` entry naming one of the voxel body plans in
`js/gfx/models.js` or icons in `js/gfx/icons.js`.

## Hosting

GitHub Pages serves the `main` branch from the repository root (Settings, Pages, Deploy from a
branch). `.nojekyll` tells Pages to publish the files as they are. Three.js (MIT) is vendored in
`vendor/three/` so nothing loads from a CDN apart from the two Google Fonts.
