# Towns, each with its portal (draft for Michael's approval)

Drafted by Claude (local) on 4 Dec 2026, in Phase 3's place. Nothing here is built, and nothing is a spec until `decisions.md` has Michael's answer to "The towns note: approve it?". The questions it could not settle alone are under `## Pending` there. Names of towns, materials and buildings are working names for Michael to change.

## What Michael asked

- 3 Dec: "I'm kind of over the whole idea we had for Phase 3 - trading with other players, having different town types, etc. We can scrap that. OR - maybe we have it be other towns the player can move to or something... Maybe you can fight your way to another town and help build up that town."
- 4 Dec: "I'm not certain about the overworld stuff as it can potentially change the game considerably, since as of now it's all centered around basically a single portal. Maybe each town has a portal, and there are 4-5 dungeons each or something?"
- 4 Dec, asked why anyone builds a town they will leave: "Yes to all four!" (each town does one thing no other does; the best upgrades need other towns' drops; building is how you move on; every town feeds the Hearthgate).

## The proposal in one paragraph

The game becomes a short chain of towns. Each town is a village like today's: a gate, a square, its own keepers and its own portal, whose Keeper opens onto four or five story dungeons of one dungeon type ending in a boss, plus the random tab. Today's village is town one. Each town does one thing no other town does, and raising it makes that thing better everywhere you go. Beating a town's last boss with its shrine at the right tier opens its gate onto the road, and the road is a run like a dungeon's, but outdoors: two or three stretches of ambushes ending at the next town's gatehouse. The new town starts half-ruined, and you build it up with what its dungeons drop and what the earlier towns' dungeons drop, so you go back. Every town you raise lights one seal on the Hearthgate, the great sealed gate on the crag that every town can see, and when all four are lit it opens on the final dungeon. Once a town is open you travel between towns in a moment from any town's gate. Open land to roam is a later step, not part of this.

## The four towns

| | Town one (today's village) | Town two | Town three | Town four |
| --- | --- | --- | --- | --- |
| **Working name** | Hearthwick | Mossford | Cinderholt | Rimeholm |
| **Land** | Hills, the castle on the crag | Forest and marsh, mossy stone | Volcanic hills, dwarven stonework | Tundra, pine, standing stones |
| **Its dungeons** | The five today: the Old Cellar, Mossgate Barrow, the Saltmarsh Warrens, Emberhall, the Hollow Crown (Crypt and Warrens) | Overgrown Druid Ruins | Forge-Depths (the lava hall of `09`) | Frozen Barrows |
| **Its last boss** | The Hollow King, in the Hollow Crown | A new boss of the ruins | A new boss of the forge | A new boss of the barrows |
| **The one thing only it does** | **The Tavern:** companions. Its tiers raise how many you can hire and how high they level, everywhere. | **The Alchemist:** potions. Its tiers make red and blue potions stronger and the belt longer, everywhere. | **The Forge:** gear. Raise a piece of gear a tier, or make a piece from boss drops. Its tiers raise the highest tier it can reach. | **The Enchanter:** one enchantment on a weapon or armour piece, a picture and a line ("Frost: your hits Chill"). Its tiers open more enchantments. |
| **Its material** | Grave silver | Heartwood | Ember ore | Rime crystal |
| **Hero levels it suits** | 1 to 16 (as today) | about 15 to 25 | about 25 to 35 | about 35 to 45 |

- **Why these four:** companions, the potions that refill Health and Magicka, better gear and gear made one's own are what a player wants more of in the progression note's game; each town sits in the region `dungeonTypes.ts` already gives its type.
- **Every town has the same core:** a Portal Shrine and its Keeper, a General Store whose shelves lean to its land, a strongbox that opens Marta's one stash, and its own building. Town one keeps all four of today's buildings; the Storehouse (the stash's size and the safe pocket) stays town one's.
- **The other dungeon types:** Bandit Fort and the Ruined Wizard Tower are shared types on every town's random tab once their rosters exist; the Drowned Temple is a fifth town if the game wants one later.
- **Strict classes (Michael's C, 4 Dec):** each town's shelves and drops lean to every class alike, and the Tavern's companions are the classes you are not, so the party in the art is a player and three companions or four friends.

## What each town's upgrades need

Buildings keep today's four tiers and today's prices for I and II (lumber, stone and coin). Tier III adds one other town's material and tier IV two others', so the best upgrades are always paid partly in old dungeons:

| Town | Tier III also needs | Tier IV also needs |
| --- | --- | --- |
| Hearthwick | Heartwood (town two) | Heartwood and rime crystal |
| Mossford | Grave silver (town one) | Ember ore and rime crystal |
| Cinderholt | Heartwood | Grave silver and heartwood |
| Rimeholm | Ember ore | Grave silver and ember ore |

- **Never locked out:** a shrine tier a road wants never needs a material from past that road (Cinderholt's shrine IV needs only towns one and two), so the way onward is always open. Tiers already built stay; a new player's random tab in town one (shrine III) now waits for the first heartwood, which is why the first road wants only tier II. A seal's tier IV may need a later town's, which is what sends a player back to finish an old town.
- **Where materials come from:** the town's own dungeons, deeper floors and harder difficulties more; each boss's chest a handful; smashed crates and urns a little. They bank and are lost with a wipe as lumber and stone are (coin stays safe, Michael's 4 Dec ask).
- **One purse for all your towns:** lumber, stone and the four materials are the player's, not a town's, so a run anywhere pays toward any town. Tiers are each town's own. (Today they sit in `VillageSave`; they move to the world save, below.)
- **Prices:** tier IV costs more than one pass through the story dungeons pays, so harder difficulties and the random tab finish a town.

## The road onward, and the shrine tier it wants

A town's gate opens onto the next road when both are true:
1. **Its last boss has fallen** (the Hollow Crown for Hearthwick).
2. **Its Portal Shrine stands at the road's tier:** II from Hearthwick, III from Mossford, IV from Cinderholt. Rimeholm's road leads to the Hearthgate and wants all four seals instead.

The shrine already caps a town's difficulty (`maxDifficulty`) and opens the random tab at III, so a shrine ready for the road has opened harder runs too. Mossford's tier III needs grave silver, so the second road sends the player back to town one once.

## The road

The road is a run like a dungeon's, outdoors, as `08` and `10` show it: a generated chain of stretches, each a few open fights, between the gate you leave and the gatehouse you reach.
- **Shape:** two stretches on the first road, three on later ones, with a roadside camp between them (a rest room outdoors: its ring takes you on or home, as today). Each stretch is a winding road on the 6 m grid between cliffs, trees and ruins, so it is today's floor generator with an outdoor kit, flat as the dungeons are today.
- **Fights:** ambushes on the road, not rooms with shut doors: a fallen tree or an overturned cart closes the road ahead until the fight ends. Wolves, an ogre, bandits; each road's last fight is a tougher band at the gatehouse.
- **The end:** the party walks through the new town's gatehouse past its guards and a carved sign with its name (`08`); the run ends there and the town is open.
- **After:** a road stays open to walk again for its pay (lumber, stone, some of both towns' materials), but nobody has to: travel is instant.
- **New work:** sky, sun and distant views (the next town in the valley, the Hearthgate on its crag); the fight is the dungeon's.

## Whether a town starts ruined

Yes, half. A new town is reached because the road was dangerous: its square is standing and its Portal Shrine burns at tier I (arriving lights it), but its own building is a ruin with its keeper outside it, and its Store is a plot, as today's village starts with plots. Its first build, cheap enough to pay from what the road brought, is its own building, so the town's one thing is in your hands on the first evening. People come back as its tiers rise: more of them in the square and the stalls fill, which is where the concept-art note's "village that fills as it grows" lives. Hearthwick keeps today's start.

## The Hearthgate

The Hearthgate is the great sealed gate on the crag, the castle of the cover, seen from every town's square on the skyline, with four seals across it, one for each town.
- **A seal lights in two steps:** an ember glow when the town's last boss falls; full light in the town's colour when its own building reaches tier IV. The light shows from every town, so a player sees it from anywhere.
- **Everywhere it is shown:** the skyline; the road map (below), which draws the gate with its seals; and each Keeper's portal menu, whose header shows the four seals.
- **When all four are full,** Rimeholm's gate opens on the last road, which ends at the Hearthgate itself, and the final dungeon lies past it. What is in it, and what comes after (harder difficulties everywhere, a new run of the game), is a later note.

## Moving between towns

From any town's gate, F (and the pad's confirm) opens the **road map**: the towns you have opened along their roads, the Hearthgate above, and the next road greyed with what it still wants ("The Hollow Crown", "Shrine tier II"). Pick a town and the party is there at once: a hand-off to that town's room, as a portal is today. Pick a road to walk it again. The map opens from the gate only, so the gate stays the way out and the shrine stays the way down.

## Friends

A friend joins your town by its code, as they join your village today, and plays in your world: your towns, your roads, your keepers. They use your keepers with their own coin and bag; what they earn (XP, gear, coin) is theirs, and what the run banks goes to your purse, as today. Your progress is yours: a friend's world does not open towns in yours. Walking a road with you opens the town in your world, not in theirs.

## What more each town could hold

For Michael to pick from; none of it is in the cut:
- **A trophy:** each boss's head or banner on the square's fountain once it falls.
- **A home:** a house of your own in town one with your trophies, where companions rest.
- **A notice board:** small bounties that pay a town's material ("Bring down three Gravehands").
- **A training yard:** a dummy to try a new card's ability on, with its damage shown.
- **People with a line:** a handful of named townsfolk whose line changes as the town grows.

## Open land, later

`07` shows open land: cliffs, a river, a dungeon door in the rock, a town in the valley, and a glide over all of it. It is not part of this note because it changes the game in the way Michael was wary of: the land needs height (the dungeon-scale note's second step), a far bigger world than a floor, and a reason to wander that towns and roads already give. It stays possible: a road is already outdoors, so a later step could widen a road's stretch into land with side places (a camp, a ruin, a dungeon door in the rock), once height and the glide exist. Weigh it after town two has been played.

## Where towns lean on other notes

- **Progression (`docs/progression.md`, approved):** one hero level, so a town's suited levels are the hero's; the level curve is tuned so each town takes about two to three evenings (its dungeons once, the road, its building to the road's tier). Strict classes set who the Tavern offers.
- **Solo first (not yet written):** towns are drawn so they work either way. Town saves, tiers, the purse and the opened roads live in the browser's save, as the village does today, so a solo game run in the browser loses nothing. What waits on that note: whether a town's and a road's room runs in the browser or on the server when playing alone, and whether a friend's save is trusted when they bring it. With trade gone no item moves between players, so towns add nothing the item ledger (rule 3) would have to guard.
- **Bigger dungeons and height:** Cinderholt's lava halls (`09`) want height; its town and road do not. If height is not ready, Cinderholt's dungeons are built flat and gain height later.
- **Enemy and dungeon variety (Michael's 4 Dec asks):** each new town is a new type with its own roster, look and boss.

## The build cut (after approval)

The phase that replaces Phase 3 ends at town two; towns three and four repeat its shape and are a later phase's. One line a builder session unless marked, each with its gate.

1. **(Fable)** The world save: today's `VillageSave` becomes town one inside a save of towns, the purse (lumber, stone, the four materials), opened roads and the seals; an old save loads as Hearthwick, unchanged. Gate: an old save loads with its tiers, hires and stash; unit tests for the read and the migration.
2. **Grave silver:** drops in town one's dungeons, banks and is lost like lumber; tier III and IV prices name a material. Gate: a run banks grave silver; a tier III build asks for heartwood.
3. **The road kit:** outdoor pieces on the 6 m grid, sky and light, the ambush fight (a blocked road that clears), the camp. Gate: a seeded road of two stretches builds the same in the server and the browser, and a bot party runs it to the end.
4. **(Fable)** Roads as runs and towns as rooms: the gate's road from Hearthwick, a village room per town (`VillageRoom` taking which town), the hand-off at the gatehouse, and the road map's instant travel. Gate: in `test:net`, a party beats the road and lands in town two; travel back and forth keeps the party.
5. **Town two, the place:** Mossford's layout half-ruined, its Shrine, Store and strongbox, the Alchemist with its tiers. Gate: a screenshot beside `08`; a first build of the Alchemist from the road's pay.
6. **The Druid Ruins roster and its boss:** the size of E1i's Warrens work, its own colours (Michael's 4 Dec ask). Gate: as E1's rosters were gated, each kind's telegraph and a boss fight a bot party clears.
7. **Mossford's story dungeons:** four, the last ending on the boss, with heartwood drops. Gate: each opens in order; the last boss lights the first seal's ember on the skyline.
8. **The Hearthgate on the skyline** and the seals on the map and the Keeper's menu. Gate: a screenshot from both towns with one seal at ember.
9. **(Michael)** The phase's gate: a solo evening from the Hollow Crown: walk the road, raise Mossford's Alchemist, go back to Hearthwick for grave silver. Asked: did the road feel like a journey; did building Mossford feel worth it; did going back feel like a choice, not a chore.

Later: Cinderholt and Rimeholm (lines 5 to 7 again each), the last road and the final dungeon, then open land.

## Open questions (in `decisions.md`)

1. Approve this note? (A as written, B with changes, C rework.)
2. Does a new town start half-ruined, its own building first to raise?
3. Does a friend's world open towns in yours?
