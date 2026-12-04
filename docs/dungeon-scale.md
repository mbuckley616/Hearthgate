# Bigger dungeons, height and the ways to cross it

A design note for Michael's approval (Claude (local), 4 Dec 2026). Nothing here is built until it is approved; the questions are in `decisions.md` under `## Pending`, A recommended on each. It answers the backlog item of the same name and folds in his 4 Dec item "Dungeons that look different from each other". It fits two notes waiting on their branches: the progression note (`docs/progression.md` on `auto/local-progression-classes`: the Double Jump and Glide cards) and the towns note (`docs/towns.md` on `auto/local-towns-note`: each town a dungeon type).

## What Michael asked

From the 3 Dec playtest:
- "much larger / more imposing rooms"
- "The rooms don't all need to be 10x10 boxes"
- "a double-jump... as well as a 'glide' mechanic like in Kingdom Hearts that we can unlock"
- "more verticality, and some platforming elements"

And on 4 Dec: "Dungeons themselves are also pretty monochromatic, and uniform. Same colors and shapes of rooms, not enough variance. They all have stone, no unique features to distinguish them from each other."

The pictures to aim at are the crypt fight (`docs/art/look/03`: a tall nave, columns into darkness, candles, a glowing portcullis at the end) and the lava hall (`09`: pillars and broken floors over lava, a ledge with the enemy on it, a bridge above with an archer, the knight crossing a gap mid-fight).

## The proposal in one paragraph

Three steps, each worth having on its own. **First, on today's flat kit with no engine change**, the rooms grow up and stop being boxes: walls rise with the size of the room and a vault and columns climb into the dark above them, rooms take crosses, naves, octagons and caves as well as squares, a few set-piece rooms (the nave, the chasm hall, the ember lake) give each floor a moment, and each dungeon type gets its own stone, light, shapes, props and set pieces, so a Crypt and a Warrens floor cannot be mistaken. **Second, height inside a room**: ledges, galleries, pillar tops and bridges over drops, all in the heightfield the sim already uses (one ground height under every point), with drops below the floor allowed, falls that cost a quarter of your health and put you back on the edge, and enemies and henchmen that climb by the room's stairs. That is one deep-work card for the engine and then rooms, one a session. **Third, the double jump and the glide**, the progression note's two Move cards, once there is something to reach: shortcuts, high ground mid-fight and secrets, never the only way through.

## Where the dungeons stand today

- **The kit** (`level/kit.ts`): pieces on a 6 m grid joined by doorways. Since D2 the fight rooms are large (the guard room 18 m across, the great hall 36 by 30, the cavern 42), but every wall is 4.5 m (`WALL_H`), there is no ceiling, and only the round chamber and the L-room are not squares (both a square filled with masonry, `blocks`). So a 42 m cavern reads as a large flat box.
- **Set pieces** are placed from the floor's seed, each on its own hash stream: lava strips, spikes, collapsing tiles, tombs, the dais, secret rooms.
- **A dungeon type** names the run and picks the roster; by its own comment it "never changes the floor a seed builds", and `FloorView` has three tints of one stone. That is why every dungeon looks the same.
- **Height** is a heightfield: `groundHeight` takes the highest surface under a point, never below 0. A room is one floor height (the dais's 0.3 m steps aside); staircases join pieces 2.4 m apart (`STEP_H`). Heroes already fall off edges and land (`settleVertical`), in the sim and in prediction alike. Enemies count more than 0.9 m as another level, reach heroes only within 1.3 m of height, and know one way up: the arena's ledge and its ramps. Henchmen walk straight at what they want and are put beside their player when stuck.

## Step 1: big halls on the flat kit

No change to the sim: level data, the generator and the views.

### Rooms that rise

- **Wall height by size.** `WALL_H` becomes a piece's own: halls and connectors stay at 4.5 m, rooms of three and four cells rise to 7, the great hall, the cavern and the boss's hall to 10. The walls still fade when they hide the hero, as today.
- **A vault above.** Over the large rooms, ribs and arches meet in the dark overhead, and the pillars run up into them with their capitals lost in shadow (`03`). Drawn only: no collider, nothing blocks the camera, merged into a few meshes as the walls are (`merge.ts`). Fires stay at hand height: warm light low, violet dark high (style guide rule 3).
- **Doorways that say what is behind them.** An arch over a fight room's doorway, a grander one with carved jambs into the great rooms (the doorway itself stays 4 m, so joining is untouched), the portcullis glowing violet at the far end of the nave.

### Rooms that are not boxes

More shapes made as the round chamber and the L-room are, masonry inside a square with a named point bots route through (the L-room's `elbow`):

| Shape | Cells | What it does to a fight |
| --- | --- | --- |
| **The cross** | 5 x 5, its four corners solid | Four arms to come in by, a middle to hold |
| **The nave** | 3 x 7, two rows of tall columns | A long approach; the fight comes down the hall at you |
| **The octagon** | 5 x 5, corners cut on the diagonal | A round fight with straight walls to put a back to |
| **The cave** | 4 x 4 to 6 x 6, rock outcrops placed from the seed | No two alike; outcrops to break an archer's line |
| **The T-hall** | 6 x 3 with a 2 x 2 bay | A main hall and a side bay to fall back into |

How pieces join and `walkRoute` stay as they are.

### Set-piece rooms

At most one a floor, chosen as the lava room is today, made only of walls, floor and the hazards that exist:
- **The nave** (the Crypt's): `03` in the game, the fight coming down the hall from the glowing portcullis.
- **The chasm hall**: a room split by a drop into darkness, crossed by one or two stone bridges 4 m wide, archers on the far side. On the flat kit it blocks like a collapsed tile's hole and is drawn as a drop; step 2 makes it real. Its bridges are named points, so enemies and henchmen take them.
- **The ember lake** (the Forge-Depths'): today's lava strips grown into a lake with islands of stone and a causeway; every gap on the way through a running hop clears (2.5 m or less).
- **The boss's hall** by type: the Warden's in a tall crypt with a gallery of tombs, Grubnose's in a cave round a loot heap.

### Each dungeon type its own place (Michael's 4 Dec ask)

The type becomes an input to the floor: the generator weights the kit, set pieces and props by it, and `FloorView` picks materials and light by it. That ends `dungeonTypes.ts`'s rule that a type never changes a seed's floor, safely: every `FloorSpec` already carries the type, so the server and every browser still build the same floor. Lava becomes the Forge's alone.

| Type | Stone and light | Shapes it favours | Set pieces | Props |
| --- | --- | --- | --- | --- |
| **Haunted Crypt** (open) | Violet-grey dressed stone, candle gold, spectral cyan accent | Naves, crosses, halls of pillars, long straight corridors | Tombs, the nave, galleries (step 2) | Urns, candelabra, bone heaps, banners |
| **Goblin Warrens** (open) | Brown earth and timber props, smoky orange, grub green accent | Caves, round rooms, twisting tunnels, few straight halls | Loot heaps, spikes, collapsing floors, the chasm hall | Crates, barrels, sacks, mushrooms |
| **Overgrown Druid Ruins** (town two) | Mossy stone, roots through the walls, green-gold light | Octagons and round courts open to a night sky | A ring of standing stones, roots to break | Vines, fallen statues, braziers in bowls |
| **Forge-Depths** (town three, `09`) | Dark basalt, lava orange, iron | Large halls, causeways | The ember lake; the pillar lake and bridges (step 2) | Anvils, chains, carts, gear wheels |
| **Frozen Barrows** (town four) | Blue-white stone and ice, pale cold light, one warm brazier a room | Low long barrows, crosses | Ice tombs; a wind across a hall that slows walking against it | Frozen urns, cairns, bone racks |

Each keeps the style guide's palette plus its one accent, at full strength in its boss's hall. The Wizard Tower (the type that most wants step 2) and the Bandit Fort wait for their rosters. More colourful enemies (Michael's other 4 Dec ask) is roster work, helped by floors that differ.

### What step 1 costs

- **Frame rate.** Fuller rooms put more on screen. Every step-1 item is measured with `tests/frame-cost.ts` on the GTX 1660 Super (20 enemies, three henchmen) and is no worse than today (72 to 94 fps in regular graphics, 4 Dec). The vault and dressing are merged geometry; lights stay the few that follow the hero.
- **Work.** About seven builder sessions (the cut below, items 1 to 4).

## Step 2: floors at different heights

### How far height goes

A heightfield (one ground height under every point) is enough for almost all of `09`: pillars out of lava, a broken floor, the far ledge with the enemy on it, a bridge over a drop. What it cannot do is two walkable floors over one spot, a bridge you could also walk under. This note keeps the heightfield (question 2) and adds ground below a room's floor (pits and drops), raised surfaces inside a room (ledges, galleries, pillar tops) and bridges over drops.

### What changes, concretely

- **Collision and ground.** `groundHeight` loses its floor of 0, so a pit's bottom can be below the room. A drop deeper than a kill depth (about 4 m) is a fall: a quarter of your health (the collapsing tile's `crumbleHeroFrac`) and you are put back on the last ground you stood on, with a moment of invulnerability; an enemy that falls is gone, so knocking one off a bridge is a tactic (question 3). Ledges are boxes with walkable tops, as the arena's ledge is, as many as a room wants; their sides block movement and arrows.
- **Prediction.** A hero's own walking, jumping and falling are in `stepPlayer`, so prediction steps them exactly. The risk is what prediction only guesses (a knockback, an enemy's push, a grip): near an edge a 10 cm guess decides a 2.4 m fall, a snap. **Rule: only a hero's own movement takes them over an edge.** A knockback or a push stops at a drop the way it already stops at higher ground (`player.ts` undoes a knockback that would climb more than a stride). Then edges add no corrections.
- **Enemies.** The arena's one-ledge rule becomes a small graph per room from the seed (its surfaces, stairs and ramps); an enemy whose target is on another surface walks to the way up, as the arena's do (`rampPaths`, generalised). Archers and casters like high ground; fodder drops off ledges onto you; heavies keep to wide ways; no enemy jumps a gap. So every surface over about 3 m by 3 m is reachable on foot, and a pillar top only a jump reaches is a breather in every archer's reach, never a fortress. Melee still reaches only its own level.
- **Henchmen.** The same graph, and only a running hop; the way through never needs more, and `unstickHenchmen` still catches one that cannot follow.
- **The camera.** Unchanged, over the shoulder with no ceiling. A ledge or bridge that hides the hero fades, as pillars do, instead of pushing the camera in; a fall is followed within a beat. The boards' higher camera (30 to 40 degrees) reads height better; Michael's to try in the panel.
- **Telegraphs.** Drawn on the attacker's surface and hitting only there, so a slam on a ledge never reads as reaching the floor below.
- **The generator.** Doorways stay at a room's floor, so joining is untouched; height lives inside rooms, each authored in the kit as pillars are and chosen and turned by the generator. A test checks every floor's way from entrance to exit is walkable on the base jump alone.
- **The minimap.** Ledges lighter, pits black, bridges outlined. A heightfield never overlaps itself, so a flat map still tells the truth.

### What step 2 costs

The engine part touches `stepPlayer` and `stepEnemies` on every floor: one **(Fable)** card after the parity hashes are retired, two or three deep-work sessions. Then the rooms, one a builder session: the gallery hall, the pillar lake (`09`), the chasm with a real drop, the split hall with a great stair.

## Step 3: the double jump and the glide

The progression note's Move cards: **Double Jump** at level 6 and **Glide** at level 15, the latter held back until floors have height.

- **What they reach.** Today's jump rises 1 m for 0.58 s: about 3 m across at a run, 4.6 at a sprint. The double jump adds the same jump in the air: about 2 m up, 6 m across at a run, 9 at a sprint. The glide, Jump held while falling, slows the fall to about 2 m a second at a run's speed, steered: about 7 m from a 2.4 m gallery, 15 from a 5 m ledge. It drains stamina as sprinting does, so it ends. All in `tuning.jump` with slider ranges.
- **The level rule: the way through never needs them.** Gaps on the way are a running hop. The two moves open shortcuts, high ground mid-fight (a 1.8 m ledge only a double jump reaches) and secrets (a chest on a pillar, a gallery to a treasure room), so a hero below level 6, a friend without the card and every henchman always get through.
- **In a fight.** No attacks while gliding; the jump still clears low attacks (M1); hits still wait the lag grace.
- **On the wire.** `jumpHeld` on `PlayerCommand` (as `attackHeld`), optional `airJumps` and `gliding` on `PlayerState` (in `pack.ts`'s lists), all in `stepPlayer`, so prediction plays it exactly.
- **The look.** The cape spread and wind streaks of `07`; a puff of dust under the second jump.
- **Cost.** About two builder sessions once the progression note's cards exist.

## How it fits the other notes

- **Progression** (approved 4 Dec): the two Move cards; stamina pays for the glide.
- **Towns** (drafted): each town is a dungeon type, so the dressing table is each town's dungeons' look. Cinderholt's Forge-Depths is `09` and wants step 2; without it, it is built flat first, as the towns note says. The road's outdoor kit can take step 2's ledges and bridges; open land to glide over (`07`) stays that note's last section.
- **The concept art note** (taken with or after this one): this note owns the dungeons' dressing, that one the figures and the village.
- **Solo first** (being drafted): nothing here cares where a floor's session runs.
- **Hand-built dungeons**: the editor gains the new pieces and a type for its dressing.

## The build cut, in order

Items 1 to 4 need no engine change and can start on approval, alongside the progression cut.

1. **Dressing by type**, the Crypt and the Warrens: materials, light and accent, fog, props and set pieces by type (lava becomes the Forge's, tombs the Crypt's). This is Michael's 4 Dec item "Dungeons that look different from each other". Gate: screenshots of a Crypt floor and a Warrens floor side by side are told apart at a glance, and the Crypt's beside `03`; frame cost no worse.
2. **Rooms that rise**: wall height by size, the vault and columns into the dark, arched doorways. Gate: the great hall beside `03`; frame cost no worse.
3. **Rooms that are not boxes**: the cross, the nave, the octagon, the cave, the T-hall; the kit weighted by type. Gate: generator tests (every floor joins, a bot reaches every room through its named middles); a seeded Warrens floor has no square fight room.
4. **Set pieces**: the nave with its portcullis, the chasm hall (a drop that blocks), the ember lake, the bosses' halls by type. Gate: a bot party clears each; screenshots.
5. **(Fable)** **Height in the engine**: ground below the floor, falls, the edge rule, the enemies' and henchmen's graph, camera fades, the minimap's ledges and pits. After the parity retirement. Gate: unit tests (a fall costs a quarter and puts you back; a knockback stops at an edge; an enemy climbs a gallery's stair to reach a hero; the same steps on server and browser); the lag lab at 150 ms counts no more corrections a minute in a height room than in a flat one.
6. **Rooms with height**, one a session: the gallery hall, the pillar lake, the chasm with a real drop, the split hall. Gate: a bot party clears each; the pillar lake beside `09`; every floor's way through walkable on the base jump (test).
7. **The double jump**, when the progression cards land. Gate: unit tests; a 1.8 m ledge reached; no corrections from it in the lab.
8. **The glide**. Gate: across a pit from a gallery; stamina drains; the same steps on server and browser.
9. **(Michael)** A playtest of a Crypt run and a Warrens run. Asked: do the rooms feel large and imposing; can you tell the two dungeons apart without the name; did height, the double jump and the glide change how a fight moves.

## Open questions

In `decisions.md` under `## Pending`, A recommended on each:
1. **Approve this note?** A: as written, steps 1 to 4 to the builder now, step 5 a deep-work card after the parity retirement.
2. **How far height goes.** A: the heightfield (ledges, pits, pillar tops, bridges over drops; nothing walks under anything), which covers `09`. B: floors over floors as well (a bridge you can walk under), about twice step 2's cost and a minimap of layers.
3. **What a fall costs.** A: a quarter of your health and back on the edge; enemies that fall are gone. B: a fall downs you. C: no drops at all, only raised ledges.

Taken as decided unless Michael says otherwise: the camera is unchanged; no enemy jumps a gap; the glide costs stamina and the double jump nothing.
