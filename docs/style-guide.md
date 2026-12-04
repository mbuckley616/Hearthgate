# Hearthgate: art direction style guide

The one page every model, room, effect and screen is checked against. Rewritten on 2026-12-03 around Michael's cover and concept art in [docs/art/look/](art/look/README.md); it replaces the October guide (bright low-poly, KayKit packs), which his answer of 26 Oct ("the slice's look everywhere, home-made only", `decisions.md`) had already left behind. The October boards stay in `docs/art/concept/` as history only.

## The pictures

| Image | What it settles |
| --- | --- |
| [Cover](art/look/00-cover.webp) | The game's face: the four heroes, the palette (violet night, ember orange, a blood moon), the castle on the crag, the logo |
| [Portal Keeper](art/look/01-portal-keeper.webp) | How a keeper's menu looks: the keeper in their room behind, dark panels with thin gold rims, violet selection |
| [The Rusted Stag](art/look/02-tavern-hire.webp) | Choosing between people: each one standing in the room, a card under them with a name, a role, an icon and a price |
| [Crypt fight](art/look/03-crypt-fight.webp) | A dungeon fight and the HUD: party portraits top left, round map top right, the action bar bottom left |
| [Village market](art/look/04-village-market.webp) | What the village grows into: a crowded square at dusk, shop signs, stalls, a fountain and statue, walls and a castle above |
| [Style board](art/look/05-style-board.webp) | The look on one page: the four heroes, settlements, outdoors and dungeons as three moods of one palette, the HUD with three bars |
| [Village gate and portal](art/look/06-village-gate-portal.webp) | The portal as a violet ring on steps in the square by the gate; a street that is busy and lit |
| [Gliding over the land](art/look/07-glide-overworld.webp) | Outdoors at dusk: cliffs, ruins, a river, a dungeon door in the rock, a town in the valley; the glide |
| [Arriving at a town](art/look/08-town-arrival.webp) | A gatehouse with guards and banners, a town sign, a living street beyond |
| [Lava hall](art/look/09-lava-platforming.webp) | Height in a dungeon: pillars and ledges over lava, a bridge above, a jump across a gap mid-fight |
| [Road ambush](art/look/10-road-ambush.webp) | A fight outdoors: wolves and an ogre on the road, a signpost, the next town glowing beyond |

What each is for, and what to ignore in it, is in [docs/art/look/README.md](art/look/README.md).

## The one-line pitch

Dark-fantasy adventure in rich pixel art on an old CRT: firelight against violet shadow, a party of heroes, a village that grows, and portals into crypts, warrens and ruins.

## Style rules

1. **Pixel art with depth.** The game is 3D, drawn through a low-resolution pixel pipeline with a CRT finish (scanlines, a soft glow, slightly rounded corners). Detail is drawn in clusters of pixels and colour, not in polygons: a cloak's folds, a buckle, a skull's eye sockets. Never smooth low-poly facets, never a cartoon.
2. **Heroic, grounded figures.** Adult proportions, about 7 heads tall; faces with character; armour, cloth and leather that read as different materials. Not chibi, not chunky, not cute. Each hero is known at a glance by one colour and one shape: the knight's blue cape with the white cross and kite shield, the sorceress's white hair, gold-and-white robe and burning staff, the rogue's red hood and daggers, the elf ranger's green cloak and longbow.
3. **Fire against violet.** Light is warm (torch, candle, ember, the blood moon: orange and gold). Shadow is cool and violet, never black and never grey. Every scene has at least one warm light source in view. Outdoors is the same world at dusk: a violet and orange sky, green that leans to olive and purple, lit windows and braziers along the road.
4. **Dark, never grim.** Skulls, crypts, bones, ruins and spectral glows are welcome. No blood spray, no gore, no body horror, no torture. Sinister and adventurous, not frightening.
5. **Rooms are full.** Candles on every ledge, banners, barrels, crates, cobwebs, bookshelves, bones, rugs, hanging chains. A room that reads as a box with a floor is unfinished.
6. **Scale and awe.** Tall vaults, arches, columns that go up out of the light, a castle on a crag, a portcullis glowing at the end of a hall. Heroes are small against the place.
7. **Readability first in a fight.** Every enemy attack shows its shape on the floor before it lands, coloured by damage type with an orange rim on what cannot be blocked (`telegraphTell` in `shared/src/sim/roles.ts`). Allies keep a coloured rim and a name. The CRT and the pixel pipeline never hide a telegraph.
8. **Its own look.** Nothing copied from another game's characters, logos or screens.

## Palette (by eye from the cover and boards)

| Name | Hex | Use |
| --- | --- | --- |
| Night violet | `#1E1430` | Sky, deepest shadow, panel backgrounds |
| Shadow violet | `#4A2C6E` | Shadow on stone and cloth, fog |
| Arcane violet | `#8E4FE0` | Portals, magic, the selected item in a menu |
| Ember | `#F2872A` | Torchlight, fire, the logo |
| Blood moon | `#E0582A` | Moon, embers, sunset |
| Candle gold | `#F5C451` | Highlights, coin, panel rims, titles |
| Stone | `#6B5E68` | Walls and paving (violet-grey, never neutral grey) |
| Bone | `#E8DCC0` | Skulls, parchment, body text |
| Knight blue | `#2D4DA8` | The knight's cape and shield |
| Rogue crimson | `#8C1E24` | The rogue's hood, banners |
| Ranger green | `#3F6B2E` | The ranger's cloak, moss, forest |
| Health red | `#C8262B` | Health bars, health potions |
| Magicka blue | `#2F6FE0` | Magicka bars, mana potions |

A dungeon type keeps this base and adds one accent (the Crypt's spectral cyan, the Warrens' grub green, a forge's lava); a boss room puts that accent at full strength under one dramatic light.

## Camera

Over the shoulder (Michael, 2026-10-13): low and close behind the hero, a little above head height, looking past them into the room, turned by the player. The far wall and the horizon are usually in view. The crypt fight and the village market are the picture of it. The 4 Dec boards sit a little higher (about 30 to 40 degrees down) to show the whole party; the game's camera is unchanged until Michael says otherwise.

## UI direction

- **Panels:** near-black violet (`#1E1430` at 90%) with a thin gold rim and small corner flourishes; no parchment grain, no wood.
- **Type:** a serif in small capitals for titles, gold on dark; a plain serif for body text in bone.
- **Selection:** the chosen row or card glows violet with a brighter rim; nothing depends on hover.
- **Keepers' menus** sit over the keeper's own room, the keeper visible beside the panel, with one flavour line in their voice.
- **Choosing people or places:** pictures first, words second (a portrait or scene, a name, a role, an icon, a price).
- **HUD, in the corners only:** party portraits with health and magicka bars (stamina joins them) top left; a round map top right; the action bar bottom left (weapon, guard, two potions, abilities), each slot an icon with its key; the centre stays clear.
- **Prompts** show the key and the pad button in a small box (`E` Hire Companion, `Esc` Back), bottom right. Every button at least 48 px; mouse, keys, pad and touch all work.

## Do and do not

| Do | Do not |
| --- | --- |
| Detailed pixel art, a CRT finish | Smooth low-poly facets, cartoon shading |
| Heroic adult proportions, distinct faces | Chibi, chunky, cute, toy-like figures |
| Warm firelight against violet shadow | Flat grey stone, black shadows, daylight blue dungeons |
| Full rooms, tall spaces, a sense of awe | Empty boxes, bare floors, 10 m squares |
| Skulls, crypts and spectral glows | Gore, blood, horror faces |
| Corner HUD, pictures and icons, key prompts | Centre clutter, walls of explanatory text, hover-only help |

## Where the art comes from

Home-made, in code (Michael, 26 Oct: the KayKit packs came out): figures, rooms and props in `client/src/render/`, drawn through the pixel pipeline (`look.retro`, `look.pixelSize` in `tuning.ts`); keeper rooms are interiors of the village level. Images made outside the game (ChatGPT boards, the cover) are targets, not assets, unless Michael says one ships (the cover on the title screen does).
