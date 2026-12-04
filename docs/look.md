# The game toward its concept art

A design note for Michael's approval (Claude (local), 4 Dec 2026). Nothing here is built until it is approved; two questions are in `decisions.md` under `## Pending`, A recommended on each. It answers the backlog item of the same name: the cover and concept images in [`docs/art/look/`](art/look/README.md), [the style guide](style-guide.md) written from them, and the game as it draws today, side by side.

## What this note covers, and what the others do

Five notes drafted on 4 Dec each own a part of the look. This one owns **the figures, the light and the village**; it points to the others rather than repeating them.

| Part of the look | Whose |
| --- | --- |
| Hero and henchman figures: proportions, faces, capes, the four class looks | **This note** |
| Light and palette everywhere: dusk in the village, fire against violet, the lava's glow | **This note** |
| The village: signs, lamps, stalls, people, the wall and the sky beyond it | **This note** |
| Dungeon rooms: height, vaults, shapes, props and candles, each dungeon type's own stone and light | [`docs/dungeon-scale.md`](https://github.com/mbuckley616/Hearthgate/blob/auto/local-dungeon-scale/docs/dungeon-scale.md) (on `auto/local-dungeon-scale`) |
| Every screen and the HUD (portraits and three bars, the round map, the action bar, Wren's menu, the Stag's cards) | [`docs/menus.md`](https://github.com/mbuckley616/Hearthgate/blob/auto/local-menus-audit/docs/menus.md) (on `auto/local-menus-audit`) and the progression note's HUD |
| The four strict classes (Knight, Sorceress, Rogue, Ranger), their weapons and the class screen | [`docs/progression.md`](https://github.com/mbuckley616/Hearthgate/blob/auto/local-progression-classes/docs/progression.md) (on `auto/local-progression-classes`, approved 4 Dec) |
| Other towns, the road between them, gatehouses (`07`, `08`, `10`) | [`docs/towns.md`](https://github.com/mbuckley616/Hearthgate/blob/auto/local-towns-note/docs/towns.md) (on `auto/local-towns-note`) |
| Enemies' looks and colour (Michael, 4 Dec: "they kinda just blend into the grey backgrounds") | The backlog's "More varied enemies" item, with the cost rule below |

## How the pictures were taken

On this desktop (GTX 1660 Super), in its own Chrome, headed so the GPU draws them, at 1920x1080 in the game's default look (retro on: the pixel pipeline and the CRT finish), from main at 4409bbe. [`tests/look-shots.ts`](../tests/look-shots.ts) takes them all again (`npx tsx tests/look-shots.ts` with `npm run dev` running), so each builder item below ends with the same shots retaken beside these. Two things about them:

- **The hero is a fresh save:** it wears nothing, so it is the bare figure every new player meets. The three beside it are the Tavern's henchmen (Garrick, Bryn, Tamsin), each dressed in its kit's outfit, which is the nearest the game comes to the cover's party.
- **The village is shot twice,** new (every building a plot) and built (every building at tier IV, three henchmen hired), because the art's market is what the village should grow into.

## Side by side

Concept art on the left, the game today on the right.

### The party (cover `00`, style board `05`)

| Concept | The game |
| --- | --- |
| ![The cover](art/look/00-cover.webp) | ![The party in the village](screenshots/look/00-party.webp) |

**The gap.** The henchmen already carry each hero's colours and silhouette: the knight's blue helm, white tabard and blue cross shield, the ranger's green hood and bow, the sorceress's white robe, gold shoulders and glowing staff. What is missing is people. The figures are about five heads tall, with a head as big as a helm, shoulders as wide as the hips are high and short legs; faces are a flat colour with no eyes; the knight's cape is a narrow strip and the ranger's cloak a collar. The hero in the middle, the player, is a jointed mannequin in grey and brown, with no class at all until it finds gear. The art's are about seven heads tall, faces with eyes, brows, a beard, hair that falls past the shoulders, and capes that are half the figure.

**What moves it.** Figure items 2 and 3 below.

### A crypt fight (`03`)

| Concept | The game |
| --- | --- |
| ![Crypt fight](art/look/03-crypt-fight.webp) | ![A fight on a Crypt floor](screenshots/look/03-crypt-fight.webp) |

**The gap.** The light is the closest of any pair: torch gold on the walls, violet on the floor, black overhead. The room is not: walls stop at 4.5 m into nothing, the brick is orange where the art's stone is violet-grey, and the only dressing is a dais and a few spikes. The skeletons are small and pale against the floor; the party reads as four colours, not four people.

**What moves it.** The room (height, vault, columns, banners, candles, the glowing portcullis, the Crypt's own stone) is the dungeon-scale note's items 1 to 4. Here: the figures (items 2 and 3) and the light's grade (item 1: stone violet-grey under torchlight, not orange).

### The village market (`04`)

| Concept | New village | Built village (every tier IV) |
| --- | --- | --- |
| ![Village market](art/look/04-village-market.webp) | ![A new village](screenshots/look/04-square-new.webp) | ![A built village](screenshots/look/04-square-built.webp) |

**The gap.** The widest of any pair. The art is a crowded square at dusk: shop fronts with hanging signs, stalls and awnings, a fountain and a statue, lanterns, banners, villagers and a dog, a stone wall with braziers and a castle on the crag under a blood moon. The game is a golden afternoon on a lawn: a palisade, low-poly trees (smooth facets, which the style guide's first rule says never), a well, a path, and the keepers. A village raised to tier IV in everything differs from a new one by a pennant a tier, a sign and a building where a plot was. Nothing about it is busier for being built.

**What moves it.** Items 1, 4, 5 and 6.

### The village gate and its portal (`06`)

| Concept | The game |
| --- | --- |
| ![Gate and portal](art/look/06-village-gate-portal.webp) | ![The portal ring before the shrine](screenshots/look/06-portal.webp) |

**The gap.** The ring is a violet swirl on the grass before a stone hut; the art's is a standing stone ring on steps between braziers, burning violet, where everyone passes. There is no gate: the palisade has no way out, and the art's road winding into the hills is the towns note's.

**What moves it.** Item 4 (the ring on steps, the braziers, the signs) and item 5 (a gate in the wall, once the towns note gives it somewhere to go).

### The lava hall (`09`)

| Concept | The game |
| --- | --- |
| ![Lava hall](art/look/09-lava-platforming.webp) | ![The hall of embers](screenshots/look/09-lava.webp) |

**The gap.** Height and the hall's scale are the dungeon-scale note's (steps 2 and 3). What belongs here is the light: today's lava strips, the bloom and a boss's telegraph together wash the middle of the screen to white, so the party and the telegraph ring are hard to read. The art keeps its lava orange and its figures dark against it. The style guide's rule 7 (nothing hides a telegraph) is broken here today.

**What moves it.** Item 1: lava glows by its own colour, not by bloom, and the bloom stops short of the telegraphs.

### Wren's room (`01`) and the Stag (`02`)

| Concept | The game |
| --- | --- |
| ![Portal Keeper](art/look/01-portal-keeper.webp) | ![Wren's menu](screenshots/look/01-portal-keeper.webp) |
| ![The Rusted Stag](art/look/02-tavern-hire.webp) | ![Old Fenn's hire screen](screenshots/look/02-tavern-hire.webp) |

The panels and cards are the menus note's. The rooms behind them are close: Wren's has candles, a table and her violet orb; the Stag has the art's chandelier, blue banners, the stag's head and a long bar. What is left is the people: Wren is a white blob with no face beside the art's portrait of a seer, the Stag is empty but for Old Fenn behind his bar (the three companions are out with the party in this shot; in the art they stand in the room, and a crowd fills the tables). Items 2 and 5.

### Beyond the wall (`07`, `08`, `10`)

| Concept | The game |
| --- | --- |
| ![Gliding over the land](art/look/07-glide-overworld.webp) | ![The palisade and the trees beyond](screenshots/look/07-beyond.webp) |

The land outside the walls, the town gatehouse (`08`) and the road ambush (`10`) are the towns note's roads and its last section. What the village shows of it today is a palisade, a row of low-poly trees and a pale sky. Item 6 gives it a skyline: hills, the castle on the crag and the blood moon, seen over the wall from the square, as every board shows them.

## What moves the game toward them, and what each costs

### What a frame costs today

Measured on this desktop (GTX 1660 Super, vsync and the frame cap off, 1920x1080, Chrome headed) on 4 Dec, main at 4409bbe. `tests/frame-cost.ts` (the frame-cost room: a Crypt floor, seed 11, 20 enemies and three henchmen), first pass then the reversed second: regular 63.3 and 80.8 fps (gpu 11.3 and 9.0 ms, about 1,250 draws), retro (the default) 62.5 and 82.8, shadows off 93.8 and 91.8, enemies hidden 138.8 and 147.3. The first pass's frames had 31 ms spikes at the 95th percentile, which the second's did not (other sessions were at work on this machine), so the second pass is the fairer read. The morning's desktop rerun read 72 to 94 fps regular on the same room. Either way the 60 Hz bar is met, and the crowd's figures are still about half the frame.

[`tests/look-cost.ts`](../tests/look-cost.ts) adds to the same room by hand what the art asks for and times it the same way, each twice, the second pass reversed. Its crowd stands partly out of view, so its floor draws about 850 calls a frame against frame-cost's 1,250: read its rows as differences from its own first row.

| Where | What was added | fps (two passes) | GPU ms | Draws |
| --- | --- | --- | --- | --- |
| Floor | nothing (regular) | 122.8, 114.3 | 5.5, 6.3 | 768, 846 |
| Floor | the default retro look | 114.8, 111.8 | 6.0, 6.1 | 811, 837 |
| Floor | 6 more point lights round the hero | 98, 113.8 | 6.5, 6.6 | 863, 827 |
| Floor | 300 candles (stick and flame), each its own mesh | 100.8, 101.8 | 6.7, 6.7 | 1,074, 1,029 |
| Floor | the same 300 candles merged into two meshes | 113, 112.5 | 6.3, 6.3 | 866, 849 |
| Village, built, three henchmen | nothing (regular) | 95.5, 94 | 7.8, 7.9 | 911 |
| Village | the default retro look | 96, 94 | 7.4, 7.6 | 911 |
| Village | 12 more figures (clones of the henchmen, as villagers) | 72.8, 72.8 | 10.2, 10.3 | 1,394 |
| Village | 6 more point lights | 86.5, 93.8 | 7.9, 7.9 | 911 |

What that says:
- **Figures are the expensive thing.** Twelve more figures standing in the village cost 22 fps (about 40 draws each, scene and shadow, and 2.4 ms of GPU). `tests/hero-draws.ts` agrees: a dressed hero is 50 to 76 draws merged. Enemies were already half the crowded frame (4 Dec). So the figures may get taller and get faces and capes, but not more parts: what they gain must come as texture on the parts they have.
- **Props are cheap when merged, not when apart.** 300 candles built one by one cost 13 fps (230 more draws); merged they cost 2. Rooms full of candles, banners, bones and cobwebs are affordable as long as everything that never moves is merged per room (`merge.ts`, `freezeStatic` already do this for walls and figures).
- **Lights cost a little, and unevenly.** Six more point lights cost 0 to 15 fps between the passes. The floor already carries ten that follow the hero to the nearest fires (`FloorView`, `LIGHTS`). Candle flames and lit windows should glow by their own colour and the bloom, never by a light each.
- **The village is already a heavier frame than a crowded fight room** (911 draws with nobody in it but the party), so filling it needs its trees and props merged as the floor's are.
- **The look itself is close to free.** Retro against regular is within a few fps both places; colours, fog, sky and grade are uniforms.

### 1. Dusk and fire (the light)

- **The village at dusk,** always, as every board shows it: a sky from blood-moon orange at the horizon to night violet overhead (`#1E1430`, `#E0582A`), the moon low and large over the castle, olive-and-violet greens, stone violet-grey (`#6B5E68`), the sun's slot turned to a low warm moon. Windows lit (emissive, so the bloom catches them), a lantern by each door and a brazier by the ring. Today's golden afternoon (`tuning.villageLook`) goes. Whether the village should stay at dusk or turn through a day is asked in `decisions.md`.
- **The dungeon's grade:** stone violet-grey under the torches instead of orange brick; shadow violet, never black. (Each dungeon type's own stone and accent is the dungeon-scale note's dressing; this sets the base they all share.)
- **Lava and bloom:** lava glows by its own emissive colour with the bloom's threshold above it, so it reads orange, not white; telegraphs draw after the bloom or above its threshold, so nothing washes them out (rule 7).
- **Cost:** about nothing: colours and uniforms. The lanterns are emissive meshes, not lights. Measured as "village, retro" and "village, regular" above, which only the colours change.

### 2. Heroic figures

One change to the figure every hero, henchman and keeper shares (`outfits.ts`'s `BODY`, the rig in `rig.ts`, the outfits and `wardrobe.ts`'s pieces):
- **About seven heads tall.** Longer thighs and shins, the hip higher, the head smaller and set on a neck; shoulders narrower than today's boxes; hands and feet smaller. The rig's IK and gait already take their lengths from `BODY`, so the poses carry over; the swing arcs and the camera's pivot height are checked against the new height.
- **Faces.** Eyes, brows, a nose's shadow, a beard or not, drawn as a small pixel texture on the head's front, not as parts; hair as two or three masses (the sorceress's white curls, the ranger's red braid) that fall past the shoulders; the knight's helm with a visor slit and the face's shadow behind it.
- **Capes and cloaks that are half the figure.** Today's `capeCard` made longer and wider, the class's emblem on it (the knight's white cross), its folds and a ragged hem in its texture, swinging with speed as now; the ranger's green cloak and the rogue's crimson hood the same.
- **Materials that read apart:** plate with a bright edge, cloth matte, leather dark; each drawn in pixel clusters in the textures rather than by more geometry.
- **Cost:** none in draws if every addition is texture on an existing part or joins the parts merged already. Gate: `tests/hero-draws.ts`'s counts do not rise. Taller figures fill more pixels: a few tenths of a millisecond at most, inside the noise above.

### 3. The four class looks

The progression note's classes (strict, approved 4 Dec): each class has a default figure from the cover that a hero wears from its first minute, with worn gear drawn over it as today (`wardrobe.ts`). So no player is a mannequin again.

| Class | Default figure (cover `00`, board `05`) |
| --- | --- |
| **Knight** | Steel plate, the blue cape with the white cross, a kite shield, a dark beard; helm off in the village, on in a dungeon |
| **Sorceress** | Long white curls, a gold-and-white robe with a gold collar, gold hoops, a staff topped with a burning orb |
| **Rogue** | A crimson hood and mantle, dark leather, a scarf over the lower face, two daggers |
| **Ranger** | An elf: pointed ears, red braided hair, a green cloak and hood, leather, a quiver of white-fletched arrows, the longbow |

Henchmen take their class's figure with their own face and hair (the progression note makes the Tavern's four a class each), and a party of four reads as the cover's four. Keepers (Wren, Aldous, Fenn, Marta) get the same body and faces of their own, dressed for their trade; Wren as the art's seer (white hair, violet robe, gold).

The builder can draw the four figures before classes exist, chosen by the weapon worn; progression's item 6 (the class on the save) then picks them by class. **Cost:** as item 2.

### 4. The square's furniture: signs, lamps, the ring on steps

The art's square tells you where everything is without a word (the menus note's yardstick, out in the world):
- **Hanging signs with an icon** over each door (a sack for the store, a mug for the Tavern, a chest for the Storehouse, the ring for the shrine), the building's name carved under it, as `04` shows; the tier as studs on the sign rather than a numeral.
- **Lanterns** by each door and on posts along the path, **banners** on the shrine and the wall.
- **The portal on steps:** a standing stone ring on a stepped platform, braziers either side, as `06`; the ring itself stays where it is and the same size, so nothing in the sim changes.
- **The well becomes a fountain with a statue** at the square's middle (`04`).
- **Cost:** a few hundred triangles and, merged with the village's other static props, a handful of draws; the braziers' fire is the floor's flame effect. Within noise.

### 5. A village that fills as it grows

The towns note puts "the village that fills as it grows" here: what each tier adds that you can see. Today a tier adds a pennant. Instead each tier adds to the square:

| Building, tier | What appears |
| --- | --- |
| Store II to IV | A stall, then a second with an awning, then a cart and crates; a seller at each |
| Tavern II to IV | Tables and benches outside with drinkers, then a lit upper floor and music, then a crowd in the door |
| Storehouse II to IV | Barrels and sacks stacked, then a hired hand, then a cart and horse |
| Shrine II to IV | Braziers, then the statue on the fountain, then violet lanterns along the path |
| Every building at IV | The palisade rebuilt as a stone wall with a gatehouse and banners |

And **people:** a villager for every tier in the village (a seller, a smith at work, children, a dog), each with a short idle (a wave, a sweep, a stretch), walking a fixed short beat between two points. They are dressing: the sim never knows them (`VillageView` only), nobody talks to them, nothing collides with them.

**Cost, and the rule it sets.** Twelve figures built like a hero cost 22 fps (measured above). So villagers are a cheaper figure: one skinned mesh and one material each (the hero's parts merged into one body, its face and clothes on one texture atlas), no shadow cast (the enemies' soft blob under them, `look.enemyBlobShadows`), so about two draws each instead of forty. Twenty villagers at two draws is about 40 draws, a fraction of a millisecond. The village's trees and props are merged as the floor's are (`freezeStatic` and `merge.ts` reach the village too), which should more than pay for the crowd: the bare village draws 911 calls today. Gate: the built village with its crowd is no slower than the bare village today (94 to 96 fps in `look-cost`).

### 6. The skyline

Over the wall from the square: hills in two violet layers, the castle on its crag with lit windows, the blood moon low and large, a few birds. Painted cards and a few simple meshes far off, drawn first and never shadowed, as `04` and `06` frame them. It is the same backdrop every town can have, which the towns note's Hearthgate on its crag can become. **Cost:** five draws or fewer.

### What stays

- **The pixel pipeline and CRT finish:** already the default, and the art's own finish. The style guide's rule 1 stands.
- **The camera:** unchanged (the style guide). The boards sit a little higher; the dungeon-scale note leaves that to Michael in the panel.
- **The cover on the title screen** (Session 294).

## The build cut, in order

Each item ends with `tests/look-shots.ts` retaken beside the art and `tests/frame-cost.ts` (and `tests/look-cost.ts` for the village) on this desktop, no worse than today. Items 1 to 4 need nothing from the other notes and can start on approval; the dungeon-scale note's dressing items take item 1's grade as their base.

1. **Dusk and fire.** The village at dusk (sky, moon, fog, greens, violet-grey stone, lit windows, lanterns as emissive), the dungeon's stone violet-grey under the torches, the lava's glow by colour with the bloom held off it and off the telegraphs. Tuning and views only. Gate: `04-square` and `06-portal` retaken beside `04` and `06`; `09-lava` shows the telegraph ring and the party clearly; frame cost no worse.
2. **Heroic figures.** About seven heads tall, faces and hair as texture, capes and cloaks half the figure, materials that read apart; heroes, henchmen and keepers. Gate: `00-party` beside the cover and the style board; `tests/hero-draws.ts` counts no higher than today; frame cost no worse.
3. **The four class looks** as default figures (by the weapon worn until the progression note's classes land, then by class), henchmen and Wren included. Gate: the four standing side by side beside the cover; a fresh save's hero is a knight, not a mannequin.
4. **The square's furniture:** hanging signs with icons, lanterns, banners, the ring on steps with braziers, the fountain and statue. Gate: `06-portal` beside `06`; a new player finds the store, the Tavern and the ring without reading (Michael, at the playtest below).
5. **A village that fills as it grows:** each tier's stalls, tables, carts and braziers, the stone wall at tier IV, and villagers as cheap figures (one mesh, one material, a blob, a beat to walk), with the village's static props merged. Gate: `04-square-new` and `04-square-built` beside `04`, the built one busy; the built village with its crowd at least as fast as the bare one today (94 to 96 fps, `look-cost`).
6. **The skyline:** hills, the castle on the crag, the moon over the wall. Gate: `07-beyond` beside `07` and `08`; five draws or fewer.
7. **(Michael)** A look at the game beside the art: the shots retaken side by side in this note, and an evening in the village and a Crypt run. Asked: does it look like the cover's world; can you tell the four heroes apart at a glance; does the village feel lived in once it is built.

## Open questions

In `decisions.md` under `## Pending`, A recommended on each:
1. **Approve this note?** A: as written, the builder takes items 1 to 6 in order, alongside the dungeon-scale note's dressing.
2. **The village's time of day.** A: always dusk, as every board shows it. B: a day that turns, afternoon to dusk to night over real time (lights and sky change; more work and more to tune). C: keep today's golden afternoon.

Taken as decided unless Michael says otherwise: villagers are dressing (the sim never knows them); the camera is unchanged; nothing new casts a point light of its own.
