# Blockbound audio

Drop sound files in here and the game plays them. Anything without a file keeps the built-in
synthesised sound, so you can replace sounds one at a time.

After adding or removing files, start the game with `play.cmd` (or `npm start`): the server
lists this folder into `manifest.json` each time it starts. `npm run audio` does only that.
Before publishing to a static host such as GitHub Pages, run it once and commit `manifest.json`
along with the files.

Formats: `.mp3`, `.ogg`, `.wav` and `.m4a` work in every current browser.

## Sound effects: `audio/sfx/`

Name the file after the sound, for example `audio/sfx/summon.wav`. To have several versions
picked at random, number them: `attack-1.wav`, `attack-2.wav`.

| Name | Plays when |
|---|---|
| `click` | a button or card is tapped |
| `draw` | a card is drawn |
| `set` | a card is set face-down, a position changes, a card leaves the deck builder |
| `summon` | a unit is summoned |
| `stack` | a Monolith is Stack Summoned |
| `flip` | a face-down card is turned face-up |
| `spell` | a Spell, or a unit's effect, is activated |
| `trap` | a Trap is activated |
| `attack` | an attack is declared |
| `hit` | two units clash in battle |
| `shatter` | a unit is destroyed |
| `damage` | a duelist loses up to 1499 LP |
| `bigdamage` | a duelist loses 1500 LP or more |
| `heal` | a duelist gains LP |
| `buff` | ATK or DEF changes |
| `offer` | units are offered for a big summon, or a card is dismantled |
| `turn` | a turn starts, or a duel begins |
| `alert` | your opponent's move lets you chain a card, or a form has a mistake |
| `win`, `lose` | the duel ends, when there is no win or lose music (`win` also when you pick a starter deck) |
| `pack` | a pack is opened |
| `reveal` | a common card is turned over in a pack |
| `rare`, `epic`, `legendary` | a card of that rarity is turned over, or crafted (`rare`) |
| `coin` | Crystals are gained, or you sign in |

## Music: `audio/music/<kind>/`

Put any number of tracks in each folder; one is picked at random and the next starts when it ends.

| Folder | Plays | If empty |
|---|---|---|
| `menu` | sign-in screen and menus | built-in tune |
| `deck` | Decks, the deck builder and Cards | `menu` |
| `duel` | duels | built-in tune |
| `advantage` | duels where you lead by 2000 LP or more | `duel` |
| `disadvantage` | duels where you trail by 2000 LP or more | `duel` |
| `win`, `lose` | the result screen, once | the `win` / `lose` sound |

## For this computer only: `audio/local/`

`audio/local/` takes the same `sfx/` and `music/<kind>/` layout, for sounds you may play yourself
but may not hand out, such as music from other games. It is never published:

- it is git-ignored, so it is never committed or pushed;
- the game only looks for it when it is opened at `localhost` (`play.cmd`, `npm start`);
- the local server only gives it to this computer, not to other devices on the network.

Its files win over files of the same name in `audio/`, and it gets its own
`audio/local/manifest.json` each time the server starts.

## Only use sounds you may use

The game is published as a public website, so every file in here is handed to everyone who
plays it. Use sounds you made yourself or that are licensed for this, such as CC0 or CC BY
sounds from [freesound.org](https://freesound.org), [OpenGameArt](https://opengameart.org) or
[Kenney](https://kenney.nl/assets?q=audio). Music and effects ripped from other games are not
yours to publish. List each file's author and license in `audio/CREDITS.md`; CC BY requires it.
