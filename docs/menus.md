# Menus a player understands without words

Drafted by Claude (local) on 4 Dec 2026, for Michael's approval. Nothing here is built. Two questions are under `## Pending` in `decisions.md`, A recommended on each.

## What Michael asked

- "If we're having to explain what to do / how to do it with text, we've missed the mark... accessibility is really strong" (3 Dec playtest).
- The concept art in `docs/art/look/` is the target look; `docs/style-guide.md`'s UI direction is written from it: near-black violet panels with thin gold rims, gold small-caps serif titles, violet for the selected item, the keeper standing beside their menu, pictures first and words second, the HUD in the corners only.

## How this was looked at

Every screen, in the machine's own Chrome on the GTX 1660 Super (headed, so the GPU draws, not software GL), at 1920x1080 and at a phone's 390x844, saved in [`docs/screenshots/menus/`](screenshots/menus/) as WebP (42 pictures, 2.6 MB). `npx tsx tests/menus-shots.ts` takes them all again with `npm run dev` running; each builder item below ends with a fresh set beside the old.

| Screen | 1920x1080 | 390x844 |
| --- | --- | --- |
| Title | [01-title-wide](screenshots/menus/01-title-wide.webp) | [01-title-phone](screenshots/menus/01-title-phone.webp) |
| Village and its HUD | [02-village-hud-wide](screenshots/menus/02-village-hud-wide.webp) | [phone](screenshots/menus/02-village-hud-phone.webp) |
| Hero screen: Bag and body, Talents, Champion | [03-hero-1-gear-wide](screenshots/menus/03-hero-1-gear-wide.webp), [talents](screenshots/menus/03-hero-2-talents-wide.webp), [champion](screenshots/menus/03-hero-3-champion-wide.webp) | [gear](screenshots/menus/03-hero-1-gear-phone.webp), [talents](screenshots/menus/03-hero-2-talents-phone.webp), [champion](screenshots/menus/03-hero-3-champion-phone.webp) |
| Keeper cards: Wren, Aldous, Fenn, Marta | [wren](screenshots/menus/04-card-wren-wide.webp), [aldous](screenshots/menus/04-card-aldous-wide.webp), [fenn](screenshots/menus/04-card-fenn-wide.webp), [marta](screenshots/menus/04-card-marta-wide.webp) | [wren](screenshots/menus/04-card-wren-phone.webp), [aldous](screenshots/menus/04-card-aldous-phone.webp), [fenn](screenshots/menus/04-card-fenn-phone.webp), [marta](screenshots/menus/04-card-marta-phone.webp) |
| Wren's portal menu, story and random tabs | [05-portal-menu-wide](screenshots/menus/05-portal-menu-wide.webp), [random](screenshots/menus/05-portal-menu-random-wide.webp) | [phone](screenshots/menus/05-portal-menu-phone.webp), [random](screenshots/menus/05-portal-menu-random-phone.webp) |
| The General Store | [06-store-wide](screenshots/menus/06-store-wide.webp) | [phone](screenshots/menus/06-store-phone.webp) |
| The Rusted Stag (hire) | [07-hire-wide](screenshots/menus/07-hire-wide.webp) | [phone](screenshots/menus/07-hire-phone.webp) |
| Marta's stash | [08-stash-wide](screenshots/menus/08-stash-wide.webp) | [phone](screenshots/menus/08-stash-phone.webp) |
| Village map | [09-village-map-wide](screenshots/menus/09-village-map-wide.webp) | [phone](screenshots/menus/09-village-map-phone.webp) |
| Pause, Settings, Controls | [10-pause-wide](screenshots/menus/10-pause-wide.webp), [settings](screenshots/menus/11-settings-wide.webp), [controls](screenshots/menus/12-controls-wide.webp) | [pause](screenshots/menus/10-pause-phone.webp), [settings](screenshots/menus/11-settings-phone.webp), [controls](screenshots/menus/12-controls-phone.webp) |
| HUD in a fight, floor map | [13-fight-hud-wide](screenshots/menus/13-fight-hud-wide.webp), [map](screenshots/menus/14-floor-map-wide.webp) | [hud](screenshots/menus/13-fight-hud-phone.webp), [map](screenshots/menus/14-floor-map-phone.webp) |
| Death card | [15-death-card-wide](screenshots/menus/15-death-card-wide.webp) | [phone](screenshots/menus/15-death-card-phone.webp) |

Three things about the pictures. The script opens the keepers' menus from code with a fresh village, so every building is a plot: the store's shelves read "Sold out until tomorrow" (a plot has no stock; in play Aldous's card offers only Build until it stands) and the Tavern says tier 0. The phone pictures test the menus' layouts only: the game has no touch controls yet, so nobody can play it on a phone today. And Aldous and Fenn are not in their cards' shots; whether that is the script (the hero is not in their room) or the game wants a look in play.

## The yardstick

Every screen is held to these. The first is Michael's; the rest are how a screen meets it.

1. **Nothing needs text to explain what to do.** A sentence that says which keys to press, or what a thing does, is a sign the screen has not shown it.
2. **One main action a screen,** drawn biggest and focused first.
3. **Icons with short labels:** a picture and a word or two, never a paragraph. Numbers that matter as icons with a count (lumber, stone, coin).
4. **Focus you can always see:** the style guide's violet selection with the gold rim, on every element keys or a pad can reach.
5. **Mouse, keys, pad and touch alike** (CLAUDE.md rules 4 and 5): every action has a key and a pad button first, and a click or tap target of at least 48 px; nothing on hover.
6. **Readable sizes:** body text at least 14 px at 1920x1080 and on a phone; a key glyph's letter at least 12 px.
7. **Colour never alone:** a shape, an icon or a word goes with every colour that means something.
8. **Contrast:** text a player reads at least 4.5:1 against what is behind it, and text over the 3D scene always on a backing.

## What the progression note replaces

Michael approved `docs/progression.md` on 4 Dec (on `auto/local-progression-classes`, not yet on `main`). Its screens replace these of today's, so this note plans no change to them:

- **The HUD's hero block,** bottom left (the weapon icon, "Knight · Level 1", the red bar, the two blue dodge pips, "Revive Draught ×1", the two ability slots with their 10 px names): becomes portraits with three bars top left and an action bar bottom left.
- **The hero screen's Talents and Champion tabs** (over 100 lines of text between them; the clearest case of a screen explained in words): gone. The hero screen becomes two tabs, Gear and Abilities.
- **The dodge pips, the Flow bar** (already off) and the level-10 specialization pick.

The new screens it adds (the class screen, the three bars, the action bar, the level-up card screen, the Gear and Abilities tabs) are built to the yardstick above from the start, and to these:

- **The class screen:** the four heroes standing as the cover stands them, each a picture first with the class name and one line; the focused one steps forward (a pose, not just a highlight); one main action, Choose, on F, A, a click or a tap.
- **The three bars:** red, blue and green, but each also has its own icon at its left end (a heart, a drop, a running figure) and its own shape (health the thickest), so colour is never alone. A bar that cannot pay flashes and shakes, with its sound, not a line of text.
- **The action bar:** each slot an icon with its key glyph in the corner, the key glyph switching with the device in use (item 1 below); a cost too high shows the slot dimmed with a blue pip and a crossed drop icon; a cooldown as a sweep with no number needed.
- **The level-up card screen:** two or three cards with a big picture each, the card's kind as an icon in its corner (the note's four kinds), one line under the picture, and nothing to read twice: the picture says what it does. Pick is F, A, a click or a tap, focus starting on the first card.
- **Gear and Abilities tabs:** the Gear tab is today's Bag and body tab with this note's fixes; Abilities shows the two slots at the top as big icons and the learned list under them, slotting by lift and put down, as the bag does.
- **The round map top right** takes the corner the village's lumber and stone sit in today; those move under the map as icons with counts.

## Screen by screen

### Title

Six equal buttons (Play, Host a party, Join a party, Dungeon editor, Settings, Controls) beside the cover. Nothing says Play is the one to press: no button is focused or larger, and the Dungeon editor, a maker's tool, sits beside Play. At 1920x1080 the footer ("Solo, or with up to three friends · M6 polish build") runs under the cover and is cut off. The buttons are 48 px and work with keys and a pad (Session 294).

**Change:** Play large and focused when the page opens; Host and Join as one smaller "Play with friends" pair under it; Settings and Controls as small icon buttons (a cog, a pad) in a corner; the editor off the title (the pause menu or `?editor`). The footer clear of the cover.

### Village HUD

Top right, "Your village 0 lumber · 0 stone [M]" in 11 px monospace with no icons. Bottom left, the hero block the progression note replaces. The talk prompt ("F or Space (or A): talk to Keeper Wren") is a sentence.

**Change:** lumber, stone and coin as icons with counts (under the round map once it comes); the talk prompt as a key glyph and a speech icon with the keeper's name (item 1).

### Hero screen: Bag and body

Close to right: slots laid out as a body, the safe pocket its own row under a lock and "Kept if you fall", items as pictures with a word. Against the yardstick: the empty slots' names are 8 px ("Head", "Cape"); item labels 9 px; the detail pane ends in an instruction ("move to choose (WASD, arrows, stick)"); rarity is the cell border's colour alone; nothing says whether an item is better or worse than what is worn, so the player reads numbers. On a phone the bag is cut off at two of its four columns and the detail pane is off the screen; the only way to close it is the words "Tab, Esc or View to close".

**Change:** empty slots show a faint outline picture of what goes there (a helm, a boot) instead of a word; rarity a gem shape in the cell's corner as well as the border colour; an up or down arrow on any item better or worse than what is worn in its slot, in shape and colour both; a close button (an ×, 48 px) top right on every screen; on a phone the bag above the body, both full width.

### Keeper cards (Wren, Aldous, Fenn, Marta)

A good shape: the keeper's room behind, a small panel, a list of two or three choices, Leave last. But each opens with a paragraph: Wren's is five lines and ends with how champion points are refunded. "Build the Tavern" is lit as the choice to press with 0 lumber and 0 stone, so the cost only appears as a sentence ("Raise it for 10 lumber and 8 stone"). The footer says the keys ("Up and down to choose · F or A · Esc or B to leave").

**Change:** one line in the keeper's voice at most; each choice an icon and two or three words; Build shows its cost as lumber, stone and coin icons with what you have against what it needs, a short one in red with a cross, and the choice dimmed with a lock until it can be paid (pressed anyway, a "no" sound and the short icon shakes); the footer replaced by the prompt strip (item 1).

### Wren's portal menu

The screen nearest the concept art (`01`): a list of dungeons with numbers and level ranges, a detail pane with rewards as icons, a big Open Portal button. Against the yardstick: key enemies are words in boxes ("Skeleton Warriors") where the art has their pictures; a locked dungeon is a dim row with a small padlock and says nothing about how it opens; the Random tab looks open, and choosing it shows a paragraph saying it opens at Portal tier III; on a phone Open Portal, the one main action, is below the fold; "Q / E to switch · Esc to leave" sits in the header.

**Change:** key enemies as small portraits with their name under; a locked dungeon shows what opens it as an icon (the dungeon before it, crossed out until beaten); the Random tab drawn locked (a padlock and "III" on the tab itself), not selectable until then; Open Portal pinned to the bottom of the panel on a phone; tab keys as glyphs on the tabs themselves (Q on the left one, E on the right).

### The General Store

Two columns, the shelves and your bag, each row a picture, a name, a line of numbers ("Melee · tier 1 · fights as a sword, +10% damage · 1 socket: empty") and a price. No row shows which one is chosen until a key is pressed; nothing says whether a shelf item beats what you wear; the footer is a sentence of keys.

**Change:** the better-or-worse arrow from the hero screen on every row; tier as pips, not the word; the type of item as its slot's outline icon; the chosen row in the violet selection from the start; Buy and Sell as buttons on the row (48 px, with the key glyph) rather than a footer.

### The Rusted Stag

Already the concept art (`02`): the three standing in the room, a card under each with a name, a role in its colour and named in words, an icon and a price, Hire buttons that take a click (Session 297). Against the yardstick: the footer sentence ("Left and right to choose · F or A: hire · X or Q: let go · Esc to leave · they follow you through every ring and take no loot"); the tier line is text ("Tavern tier : 0 at a time · 0 with you"). On a phone the cards stack over the companions, so the people the cards are for are hidden, and the third card runs off the screen.

**Change:** the prompt strip in the art's corner (`E Hire`, `Esc Back`); the party's places as empty and filled portrait frames ("2 of 3") instead of the tier line; on a phone one card at a time under the companion it is for, swiped or stepped with left and right.

### Marta's stash

Clear: the stash grid, your bag with its pocket under the lock, lift and put down by click, keys or a pad (Sessions 298 to 300). Against the yardstick: the footer is two lines of keys and a rule ("on a run a wipe takes the bag, all but its pocket; the stash and what you wear are safe"); an empty space's detail is the words "An empty space."

**Change:** the rule shown, not said: a small picture row at the top, the stash and the worn slots under a shield icon, the bag past its pocket under a broken-bag icon; the footer to the prompt strip.

### Village map

Readable at a glance on a desktop: the square from above, buildings as labelled boxes, the chosen one's card at the right with what its next tier gives and costs. Against the yardstick: an unbuilt building says "plot" in a box; the dots on the map (a large violet ring, a grey dot, a gold dot) have no legend, so which one is you is colour alone; the cost list marks have and short by an orange or green dot (with "(40 more)" beside it, which saves it).

**Change:** a plot drawn as a plot (stakes and a rope outline), a built building as its roof, the tier as pips; you as your class's crest, the portal as a ring icon, henchmen as their portraits; costs as the icons of the keeper cards.

### Pause, Settings, Controls

The pause menu leads with an instruction ("Click outside this box, press Resume, Esc, Start, A or B to play"). Settings' sliders are thin tracks with a small thumb, under 48 px; the CRT checkbox is about 18 px. There is no text size, no way to change keys and no help for colour. Controls is a table of 22 rows of keys and pad buttons: the whole game explained in text, the opposite of the goal, and the place a player goes when the screens have not shown them.

**Change:** no instruction line (Resume is focused; the prompt strip says Back); slider rows 48 px tall, the whole row the touch target, left and right on keys and a pad; a **Text size** setting (100, 125, 150%) that scales every menu and the HUD; Controls drawn as a picture of a keyboard and of a pad with icons on the keys the game uses, generated from `bindings.ts`, the table gone.

### HUD in a fight

The party's cards top left (portrait, name, level, role, health) are close to the art. Against the yardstick: the hero's own block bottom left (the progression note's); the floor map is square, bottom right, where the art has it round, top right; the arrival line ("HAUNTED CRYPT, FLOOR 1 OF 3 · A PLACE TO REST AT THE FAR END · M FOR THE MAP") and the timer are small grey capitals straight on the scene with no backing; "Garrick joined / Fight beside them" toasts stack top right. On a phone the floor map covers the hero's health bar and the toasts cover the party cards.

**Change:** the round map top right (the progression note's HUD); the arrival line to one icon row on a backing (the dungeon's type icon, floor pips "● ● ○", a rest icon) for a few seconds; toasts under the map, never over a portrait; on a phone the map shrinks to a corner circle and the map key opens it whole.

### Death card

One action, "Return to the village" with its key glyph, big and centred: the best of the screens against the yardstick. What it does not show is what the fall cost: the bag past its pocket and the run's finds are gone, and nothing on the card says so; the player finds out in the village.

**Change:** under the title, two short rows of icons: lost (the bag's items past the pocket, the finds' lumber, stone and coin) and kept (the pocket, what is worn, and coin once Michael's "coin is always safe" item lands).

## Across every screen

- **Footers that list keys.** Most screens end in, or open with, a sentence of keys. One shared **prompt strip** replaces them all, bottom right of each panel as in `02`: a key glyph and one word per action (`F Choose`, `Q Drop`, `Esc Back`), each glyph also a 48 px button for a click or a tap, the glyphs drawn for the device last used (keyboard, Xbox or PlayStation pad), generated from `bindings.ts` so a rebound key shows true.
- **No visible way out by touch.** Every screen closes only by a key it names in words. The strip's Back is the way out for a mouse and a finger.
- **Focus.** Menu buttons have a focus style (`.menu-btn:focus-visible`) and the keeper choices, store rows and grids their own selected look, but the tabs, sliders, checkbox, name field and the title's buttons show little or nothing, and on the title nothing is focused when it opens. One focus style (violet fill, gold rim, the style guide's), on everything keys and a pad can reach.
- **Sizes.** Sixteen CSS rules set 8 to 11 px text a player reads: gear slot names and carried counts (8 px), store cells and portal rewards (9 px), the HUD's ability names (10 px), talent text, key glyphs, tags, store prices (11 px). With the Talents tab going, the rest come up to 14 px (12 for a glyph's letter).
- **Colour alone.** Rarity (the cell border), the map's dots, have and short on costs, and the fight's telegraphs: red strike, orange heavy, yellow projectile or charge, violet magic (`telegraphColour`). Each telegraph colour already has its own sound (`Sfx`); each also gets its own edge (a strike solid, a heavy double, a projectile dashed, magic runed), so a player who cannot tell orange from red still reads the floor.
- **Contrast.** Text on the panels passes (the muted grey `#8d8a92` on `#140b1e` is about 5.6:1). What fails is text drawn straight on the scene with no backing (the HUD's hero name and timer, the arrival line, nameplates over a bright wall) and what is dimmed for being locked or old (the locked dungeons, summary rows at 70% opacity). Both get a backing or an icon in place of the dimming.

## Where the 3 Dec banners took away the only telling

Session 306 turned off the gold banners on generated floors (Michael, 4 Dec: "we can let the players figure it out"). Most only named what was plain (a room starts, a room is cleared). These were the only telling of a mechanic, and nothing shows them now:

| What the banner said | What it taught | Shown without words |
| --- | --- | --- |
| The rest room: "Gold ring home banks the run · violet ring deeper, for N% more, all of it at stake" | Which ring does what: the choice of the run | Over each ring, a standing icon: the gold ring a house with a bag ("home, keep it all"), the violet ring stairs down with a "+N%" and the bag on a scale |
| "The doors are shut", "Potions and revives are the only heal" | A fight room locks until cleared; rooms do not heal | The doors' bars drop with a clang (already drawn); no heal is nothing to show |
| The Warden "rages: faster sweeps, and slams that roll toward you"; the Mason's shockwave "jump it"; the Gravehand's knuckles "jump them" | A low attack can be jumped (M1) | The low telegraph drawn as a ground wave with a jump icon riding its front edge; the HUD's "Cleared" on a jump already rewards it |
| The Gravehand: "Iron shrugs off blades, Silver wards the hand: shoot it" | Each ring is weak to one style | Over each ring, a small icon of the style that hurts it, and a "clink" with sparks when the wrong style lands |
| Grubnose: "his loot pile pays them: smash it" | Smash the pile to stop the goblins coming | The pile glows and coins spill from it toward each new goblin, so the link is seen |
| Grubnose remounted: "the rimmed third breaks a guard" | The third charge cannot be guarded | The third charge's telegraph in the heavy's double edge, with a broken-shield icon |
| The Mason: "step out of the violet"; the King's "violet circles find every hero" | Violet pools hurt; move | Already the magic telegraph: its runed edge (above) is enough |
| The King's phases, the Warden's "calls the dead", "More are coming" | A new phase, more enemies | A roar, the boss bar's notch passing and the enemies rising are already shown; a notch on the boss bar for each phase, so a player sees how many are left |

The boss bar's own words stay as they are, except the Mason's "Bound: break the Wardstones", which becomes the Wardstones' icon with a count beside the bar. Whether the boss lessons come back as icons at all, or are left for players to find, is the second question in `decisions.md`.

## Builder items, in order

Each is one builder session unless marked, each ends with a fresh set of `tests/menus-shots.ts` pictures beside the old, and none touches a screen the progression note removes. Items 1 to 3 come first because every later screen and every progression screen is built on them.

1. **The prompt strip.** One component: a key glyph and a word per action, drawn for the device last used (keyboard, Xbox, PlayStation), generated from `bindings.ts`, each glyph a 48 px button that does the action on a click or a tap; on every menu (keeper cards, Wren, the store, the Stag, the stash, the village map, the hero screen, the pause card, the death card) in place of its key sentence, with Back on each. The talk prompt uses the same glyph. Gate: no menu shows a sentence of keys; with a pad's last press the glyphs change; at 390x844 a tap on Back closes every menu (`tests/menus-touch.e2e.ts`).
2. **One focus style, and focus on open.** The violet fill and gold rim on every element keys and a pad reach (tabs, sliders, checkbox, text field, title buttons, keeper choices, cells, rows); the main action focused when a screen opens (Play on the title, Open Portal, the first card). Gate: an e2e test walks the pause menu, settings and the title by keys alone and finds the style on each focused element; each screen opens with one element focused.
3. **Text size and the 14 px floor.** Every rule under 14 px comes up (12 for glyph letters), and a Text size setting (100, 125, 150%) scales the menus and the HUD. Gate: `tests/menus-shots.ts` gains a check listing any visible text under 14 px on every screen at both sizes, and it lists none; at 150% no menu is clipped at 1920x1080.
4. **Costs and better-or-worse as icons.** Lumber, stone and coin icons with have and need on keeper cards and the village map, the choice locked until it can be paid (and a "no" sound if pressed); the up and down arrow (shape and colour) on any item against what is worn, in the bag, the store and the stash; rarity as a gem shape as well as the border. Gate: with 0 lumber the Build choice shows the short icons and a lock and does nothing; a steel sword shows an up arrow beside a worn bronze one, everywhere it appears.
5. **Keeper words to one line.** Each keeper's card opens with one line in their voice at most, each choice an icon and two or three words; the champion-refund sentence goes with the champion points. Gate: no keeper card or menu has a text block over two lines at 1920x1080.
6. **Wren's menu to its concept art.** Key enemies as portraits; a locked dungeon shows what opens it; the Random tab drawn locked until tier III; the tab keys on the tabs; on a phone Open Portal pinned in view. Gate: the screenshot beside `docs/art/look/01`; at 390x844 Open Portal is on screen without scrolling.
7. **Phone layouts.** Hero screen bag and body full width with nothing cut off; the Stag one card at a time under its companion; the HUD's map never over the hero's bars and toasts never over the party. Gate: every phone picture shows its screen whole, with nothing under another, and the main action on screen.
8. **The dungeon's lost tellings, without words.** The rest room's two rings marked by icons; the telegraphs' edges by kind (solid, double, dashed, runed); the jump icon on low attacks; the Gravehand's rings' style icons; the loot pile's spill; the boss bar's phase notches and the Wardstones' count. As `decisions.md` answers. Gate: a rest room's rings and each boss phase show their icon in a screenshot; `tests/telegraph-shapes.ts` gives each colour its own edge.
9. **The title and the death card.** Play large and focused, friends' play as one pair, Settings and Controls as corner icons, the editor off the title, the footer clear of the cover; the death card's lost and kept rows. Gate: a fresh page has Play focused and Enter starts; a wipe's card shows the bag's lost items and the pocket's kept ones as icons, at both sizes.
10. **Controls as a picture.** The keyboard and pad drawn with icons on the keys the game uses, from `bindings.ts`, in place of the 22-row table; no rebinding yet. Gate: the Controls screen has no table, and changing a binding in `bindings.ts` changes the picture.

After these, the **(Michael)** check: a friend who has not played picks up the game with no one explaining, and Michael notes where they stopped to ask.
