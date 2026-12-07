# Devlog

Newest entry first. One entry per session: what changed, what was learned, what is next.

## 2026-12-07: Session 412, the cards learned on the save and the loadout (the cards item, part)

**What changed**

- `Loadout.cards` (ids, oldest first) and `readLoadout`'s check: only with a class, and refused when `cardsProblem` finds one that is another class's, past the hero's level, learned twice, an upgrade without its need, Glide, or more cards than choices so far, as the talent board is checked against its XP.
- The browser's save: `ProfileData.cards`, `Profile.learnCard` (false for what this hero could not have now), the loadout carrying them, a reload keeping them; taking another class keeps only the shared list's cards (`keepableCards`), and an edited save drops what it could not have on load, so the server never refuses it.
- Nothing a player sees yet: no screen offers a card, and no card does anything in the fight.
- Tests: `cards.test.ts` (the loadout's check, each refusal, what a save keeps, an upgrade read before its need); `tests/class-save.ts` (a Knight learns two and is refused a Rogue card and a level-50 one, the server takes the loadout, a reload keeps them, a new class keeps the shared card, an edited save drops the rest).

check green (956 and the checks); test:net green.

**Learned**

- An upgrade saved before its need reads as unmet in one pass; `keepableCards` takes a second pass so its order in an edited save does not cost it.

**Next**

- The card screen when a fight ends at a choice level (`cardsOffered`), then the Abilities tab with its slots and the Sorceress's attunement, then each card's effect.
- jump: none (nothing to see yet).

## 2026-12-07: Session 411, the cards' table and what a choice offers (the cards item, part)

**What changed**

- `shared/src/sim/cards.ts`: the note's 86 cards as data (twenty a class, six shared), each with its level, name, kind (ability, upgrade, passive, move, attunement), its one line, and for an upgrade what it waits on: another card (Wide Rush on Shield Rush) or an ability the class has without one (Long Shadow on Shadowstep, Shield Slam on the shield's Bash, Triple Shot on the hand crossbow's Quick Shot). Glide is marked for later, until floors have height.
- `choiceLevels` (2, 4, 6, 8, 10, then every 5: 13 to 50) and `cardsOffered(class, level, learned)`: the class's and the shared list's, none learned, none waiting on what the hero does not know, the cards new since the last choice first, then the oldest left over, three at most. Pure, so the host and the browser will offer alike.
- Nothing a player sees yet: no screen, no save key, no effects.
- `cards.test.ts`: the counts and unique ids; the 13 levels; every upgrade's need reachable in its class at or before its level; level 2 offers two or three; across every class and three picking habits no upgrade is offered before what it needs; an unpicked card comes back; new cards first; never another class's, a learned one or Glide.

check green (953).

**Learned**

- A Knight's first choice is Full Chain against Shield Rush; at 4 the two new cards fill two of the three places and the third is the oldest left over.

**Next**

- The rest of the cards item: the learned cards on the save and the loadout (checked against the level, as the talent board is), the card screen when a fight ends at a choice level, the Abilities tab and slotting where `slotsOpen` allows, the Sorceress's attunement; then each card's effect, moved from its specialization.
- jump: none (nothing to see yet).

## 2026-12-07: Session 410, class abilities (the Rogue's Shadowstep and Fan of Knives as abilities of their own)

**What changed**

- Slots 1 and 2 are the class's, not the style's (`CLASS_ABILITIES`, `heroAbilities` in `shared/src/sim/classes.ts`): `abilityReady`, `startAbility`, `abilityRank`, the action bar and its names and icons all ask it. Knight, Sorceress and Ranger keep their style's pair, so nothing changes for them; a hero with no class (a henchman, a hero before the class screen) keeps the style's.
- The Rogue's two are new `AbilityKind`s, `shadowstep` and `fanOfKnives`, the same with daggers (the sword underneath) and knives (the bow underneath). Shadowstep: a target within `abilities.shadowstepReachM` (8 m) is stepped behind and struck from there (`shadowstepDamage` 1.4, a stagger, invulnerable through the step as Charge's dash is); with none in reach it is a dash of `shadowstepDistance` (5 m). Fan of Knives: `fanOfKnivesKnives` (10) knives thrown evenly round the Rogue, `fanOfKnivesDamage` (0.6) each, no spin. Costs `magicka.shadowstepCost` 25 and `fanOfKnivesCost` 35; cooldowns 3.5 s and 4 s. All on the panel.
- The views: a pose for each (`HeroView`), a 16 x 16 icon for each (`pixelArt.ts`), Shadowstep's swoosh and Fan of Knives' higher one (`Sfx`), the fan's ring decal (`FxView`). The smoke of a step behind is the old `shadowstep` event's, unchanged.
- A Rogue specialization's Charge and Whirlwind still turn into the old versions for a hero of another class; that leaves with the specializations (the removal item).
- `shared/src/sim/classAbilities.test.ts`: each class's two fire with each of its weapons (four Knight weapons, three Sorceress, three Ranger, daggers and knives); Shadowstep steps behind and strikes, or dashes with nothing in reach; the fan throws its ten with either weapon; a Rogue switching daggers for knives between floors fires both on each and hashes the same twice and when taken up halfway from a JSON copy.

check green (946); test:net green.

**Learned**

- Only the Rogue's pair differed from its style's; the other three classes are one style each, so "abilities belong to the class" changed nothing for them.
- Cooldowns are still kept by style, so a Rogue's knives start a floor with their own cooldowns after the daggers'. Weapons change only out of a fight (`combo.swapInFight` off), so it cannot be used to skip one.

**Next**

- Cards and the ability list (the next item), where the Rogue's upgrades (Long Shadow, Knife Storm, Honed Knives) become cards on these two.
- jump: none fits a Rogue in a fight yet beyond party-four (the hero is a Rogue: 1 is Shadowstep, 2 Fan of Knives).

## 2026-12-06: Session 408, the figure follows the class (the classes item, its builder part done)

**What changed**

- A hero with a class is drawn as that class's figure (look 3's four), not by the weapon in hand: a Rogue bare-handed or with only a ring is still the crimson-hooded rogue, a Sorceress fighting bare-handed is the sorceress rather than the knight, a Ranger the ranger. Armour is drawn over the class's figure slot by slot as before (`look.armourOverClass`). Changing class repicks the figure (`HeroView`, `CLASS_FIGURE`, from `PlayerState.heroClass`, Session 407).
- A henchman, or a hero before the class screen, keeps the old rule: the weapon picks the figure, daggers or knives the rogue.
- `tests/hero-draws.ts`: the bare Rogue, the bare Sorceress, a Ranger with no look, armour over the Rogue, a class change, and the classless daggers.

check green (940).

**Learned**

- With strict classes the weapon in hand almost always named the class already; the cases that differed were a bare hand and a ring-only Rogue, which drew the knight.

**Next**

- The classes item is the design doc's Loadout paragraph only, a **(local)** session's. Next builder item: class abilities.
- jump: party-four (the hero is now a Rogue by class, drawn as the rogue).

## 2026-12-06: Session 407, the class crests on the portraits (the HUD item, done)

**What changed**

- Each party frame's head and the hero's own portrait carry a small uncrossed crest in the class's cover colour (Knight blue, Sorceress gold, Ranger green, Rogue crimson), bottom left, clear of the level badge (`classBadgeHtml`, `frameClass` in `client/src/ui/classCrest.ts`). A henchman shows its kit's class (Garrick Knight, Bryn Ranger, Tamsin Sorceress) until the henchmen-as-classes item; a hero with no class yet shows none.
- `PlayerState.heroClass` (optional, so the wire's rows need nothing): set from the loadout in `applyLoadout`, kept through a restart, so every player's frame can show the others' class.
- Every jump's hero has a class, picked as an old save's is (`jumpClass`: party-four's hero is the Rogue), on the room's loadout and the page's throwaway profile, so a jump never opens the class screen and its crest shows.
- Shots: `docs/screenshots/hud/02-crests-*` at 1920 x 1080, 844 x 390 and 390 x 844 on `crypt-crowd`. That finishes the HUD item; the look beside `03` is Michael's.
- Tests: `heroClassState.test.ts` (the class from the loadout, gone with a loadout without one, through a restart and a packed snapshot), `jumps.test.ts` (each jump's class may wear what it is dressed in), `tests/party-bars.ts` (each frame's crest).

check green (940); test:net green; `menus-phone.e2e` and `class-screen.e2e` 8 of 8.

**Learned**

- The class never reached the sim before: only `readLoadout`'s wear rule read it. Anything the views draw by class (the crests now, the class's look next) needs it on `PlayerState`.

**Next**

- The class's look (each class's default figure and colours from the cover), the classes item's last part bar the design doc's Loadout paragraph.
- jump: crypt-crowd (the hero's crest and the three henchmen's on the frames).

## 2026-12-06: Session 406, a joiner picks a class too (the classes item, part)

**What changed**

- A join link skips the title, so a hero with no class used to join classless. Now the title comes up on the class screen first (`Game`, beside the title's skip); the party's room is joined meanwhile and the pick reaches it with the loadout that follows (`loadout`, which the host takes anywhere). A hero with a class still joins straight in; `?play` and a jump are untouched, so the bots, the lab and the tests play as before.
- `tests/class-screen.e2e.ts`: a join with no class shows the screen, a tap on the Rogue saves her and goes in, and the next join goes straight in.

check green; the class screen's e2e green; the smoke e2e 12 of 12 (its offline walk to the ring home failed once in three, on the walk, and passed on rerun).

**Learned**

- The smoke test's join page joins classless and passes: the screen only covers the page, the room plays on behind it.

**Next**

- The class's look (each class's default figure and colours from the cover); then the classes item is done but for the design doc's Loadout paragraph, a **(local)** session's.
- jump: none fits (a join link on a fresh browser shows it).

## 2026-12-06: Session 405, the mismatch rule gone (the classes item, part)

**What changed**

- Armour of another kind than the weapon in hand no longer costs damage: the loop in `wornMods`, `tuning.gear.mismatchDamagePerPiece` and its panel slider, `Profile.mismatched` and the hero screen's "N worn pieces not melee: -X% damage" warning are gone (the progression note: with armour limited by class there is nothing left to mismatch). A Rogue in hide with daggers, which the old rule would have cut by 5% a piece, now hits at full.
- `catalogue.test.ts`: plate with a sword costs the bow and staff nothing.

check green (937); test:net green.

**Learned**

- The rule bit every hero, classed or not; it goes for all at once, as the note says, rather than waiting for every save to have a class.

**Next**

- The class's look and a joiner with no class; the design doc's Loadout paragraph stays a **(local)** session's.
- jump: none (a damage number lost; nothing new to see).

## 2026-12-06: Session 404, the crossed crest in the bag (the classes item, part)

**What changed**

- Another class's piece in your own bag carries a small crest of a class that may wear it, crossed, top right (under a rare's gem), in that class's cover colour (Knight blue, Sorceress gold, Ranger green, Rogue crimson), its picture dimmed (`client/src/ui/classCrest.ts`). Nothing is marked before a class is picked, and nothing a class may wear (capes, amulets and rings are anyone's).
- The hero screen's detail for such a piece, and the note when you try to put it on, say whose it is: "A Ranger's: a Knight cannot wear it. Sell it, keep it in Marta's stash, or give it to a henchman who can." Moving or wearing it is refused by `Profile.mayWear` (Session 402).
- `tests/class-crest.ts` (in check): a bow the Ranger's to a Knight, daggers the Rogue's, plate the Knight's to a Sorceress, a sword unmarked for a Knight, nothing before a class, and the line.

check green.

**Learned**

- Bottom left put the crest over the piece's name; the top right is free except for a rare's gem, which it now sits under.

**Next**

- The class's look, the mismatch rule gone, a joiner with no class; then the store's crest with the store item.
- jump: none fits yet (a class is picked on the real title); a jump with a classed hero and another class's pieces in the bag would show it, added with the class's look.

## 2026-12-06: Session 403, the class screen (the classes item, part)

**What changed**

- Play and Host on the title open the class screen while the hero has no class (`Game.withClass`): the four two by two in the menu's place (Knight, Sorceress, Ranger, Rogue), each a card in its cover colour with one line of what it wields and wears, and Back. It opens on `suggestedClass()`: the Knight for a new hero, an old save's pick from its highest weapon (the Sorceress for a staff). S and W (or the stick) step, F, Enter, a click or a tap picks (rule 4); every card is at least 48 px (112) and nothing scrolls sideways at 390 px.
- A pick saves the class through `chooseClass` (Session 402), sends the new loadout and goes on to play or host; the screen never opens again for that save. A join link, `?play` and a jump skip the title and so the screen, playing classless as before.
- `tests/class-screen.e2e.ts`: a new hero at 1920x1080 and 390x844 (four cards, the Knight focused, 48 px, no sideways scroll, S then F takes the Sorceress), and an old save opening on the Sorceress with its staff put in hand, its staff XP kept, and Play going straight in after a reload. The title's other e2e tests still pass.

check green; the e2e tests green.

**Learned**

- Four across did not fit the menu's column beside the cover at 1920 (Sorceress ran into Ranger's card); two by two fits both the desktop's column and a phone.

**Next**

- The crossed crest on what the class cannot wear in the bag, the class's look, the mismatch rule gone; a joiner with no class (a join link skips the title) is still classless.
- jump: none fits (the screen opens on a real save's first Play); the hosted title at https://hearthgate-client.onrender.com/ in a private window shows it.

## 2026-12-06: Session 402, the class on the browser's save (the classes item, part)

**What changed**

- `ProfileData.heroClass` (optional): absent until the class screen picks one. `Profile.needsClass()` says the screen still has to open; `suggestedClass()` is the hero's own class or an old save's pick from its kept weapon XP (`classFromSave`).
- `Profile.chooseClass(cls)`: what the class may not wear comes off into the bag, then Marta's stash, past its end if both are full, so nothing is lost; a hand left empty takes the class's best weapon from the bag, or its plain one (bronze sword, ash staff, ash shortbow, bronze daggers). The level is unchanged.
- With a class, the bag will not put on another class's piece (`mayWear`), and 1, 2, 3 and X pass its weapons by. The loadout carries `heroClass`, which the server's wear rule (Session 400) then binds.
- A save loads its class only if it names one of the four; one wearing what its class may not is put right on load, and one with no room to do so loses the class so the screen opens and settles it with the stash.
- `tests/class-save.ts` (in check): the old save's suggestion, the Sorceress taking her staff, the loadout read back by `readLoadout`, the sword refused, a reload, a Rogue with a full bag, an edited Knight with a bow, an unknown class.

check green; test:net green.

(Session 401 is the deep-work lane's Towns 1 on its own branch, so this entry skips it.)

**Learned**

- Nothing calls `chooseClass` yet, so no player's loadout changes until the class screen ships: the rule and its save land first, safely dark.

**Next**

- The class screen (a new hero, and once for an old save opening on `suggestedClass()`), the crossed crest in the bag, the class's look, the mismatch rule gone.
- jump: none (nothing a player sees yet).

## 2026-12-06: Session 400, the class on the loadout and the server's wear rule (the classes item, part)

**What changed**

- `Loadout.heroClass` (optional): `readLoadout` takes one of the four classes and refuses a loadout whose worn look holds anything the class cannot wear (`canWear`), so a Knight wearing a bow is refused by the server, not only greyed by the page. A loadout with no class (every save until the class screen ships) is read as before.
- `validate.test.ts`: a Knight's sword, plate and cape pass; a Knight's bow, a Sorceress's platebody and an unknown class are refused; no class, no rule.

check green (937); test:net green.

**Learned**

- The wear rule reads the loadout's `look`, the worn catalogue ids; the mods come from the browser as they always have (its numbers are the player's own until a ledger), so the rule binds what is worn, which is what the class is about.

**Next**

- The classes item's rest: the class on the browser's save and sent with the loadout, the class screen (a new hero, and once for an old save from `classFromSave`), the crossed crest in the bag and refusing to wear on the hero screen, the class's look, the mismatch rule gone.
- jump: none (nothing a player sees yet).

## 2026-12-06: Session 399, the classes' table and an old save's pick (the classes item, part)

**What changed**

- `shared/src/sim/classes.ts`: the four classes (Knight, Sorceress, Ranger, Rogue) and the progression note's Classes table as one rule, `classesFor(id)` and `canWear(cls, id)`: each class's weapons and off-hands by catalogue shape (arrows the Ranger's), armour by material (metal the Knight's, cloth the Sorceress's, hide the Ranger's and the Rogue's, boots included), a cape, amulet and ring anyone's. `classFromSave(weaponXp, worn)` is the old save's pick: the Rogue with daggers or knives worn, else the highest weapon's class, a tie to the worn weapon.
- The browser's save keeps the three weapons' XP as they were before Session 398 (`ProfileData.weaponXp`, written once on the first load that finds them unequal, and by the slice-save migration), so the class screen can still pick from the highest weapon after one hero level has evened them out.
- `classes.test.ts`: the table per class, the any-class slots, the pick rule.

check green (939).

**Learned**

- Session 398 alone would have thrown the old save's highest weapon away on its first load (the three written back equal); keeping `weaponXp` before the classes item ships was the one thing that could not wait.
- The classes item asks for the design doc's Loadout paragraph rewritten; the builder never edits the design doc, so that part is left for a local session (backlog).

**Next**

- The classes item's rest: `HeroClass` on the save and the loadout, `readLoadout` refusing what the class cannot wear, the class screen (new hero, and once for an old save from `classFromSave`), the crossed crest in the bag, the class's look, the mismatch rule gone.
- jump: none (nothing a player sees yet).

## 2026-12-06: Session 398, one hero level (the progression cut's item)

**What changed**

- The hero has one level. `heroXp` is the highest of the three weapons' XP, and every fight's XP goes to it whatever is in hand: `grantXp` adds to the hero's XP and holds all three weapons at it (`oneHeroXp`), so every `levelFor(p.xp[style])` already in the sim, the HUD and the talent and spec checks reads the hero's level. The save and the wire keep the three-weapon shape until the classes item.
- An old save keeps its highest weapon level: `Profile.load` (and the slice-save migration and a jump's hero) sets all three to the highest, and the server does the same to every player's hello and loadout (`HostSession`), so a save that skips the page's step still plays at its highest. Henchmen (and summons) still earn to their kit alone, capped by the Tavern.
- Every level grows the three bars: health +10 (`progression.healthPerLevel`, now from the hero's level, not the weapon in hand), Magicka +5 and stamina +2 (`progression.magickaPerLevel`, `staminaPerLevel`, with panel ranges) through `magickaMax` and `staminaMax`, which the host, prediction and the HUD all ask. A join or a refill between runs fills all three to the new lengths. The level-up toast lists all three gains over the existing chime.
- `shared/src/sim/heroLevel.test.ts`: an old save at its highest, XP from any weapon to the one level with one `levelUp` a level, the three bars grown by 10, 5 and 2 a level, a henchman's kit XP alone. `levelHealth.test.ts` and `champion.test.ts` now pin the hero's level instead of the weapon's.

check green (936); test:net green.

**Learned**

- Holding the three weapons equal instead of adding a fourth field keeps the save, the loadout, the wire and readLoadout unchanged; the cost is that each weapon's talent board now has the hero's points (three boards' worth), which ends with the Removal item.
- A level now never changes with a weapon swap, so the old rule that a swap keeps health's share of the bar is moot for players (it still holds for any loadout change).

**Next**

- Classes (the progression cut's next item).
- jump: crypt-first-room (kill until a level-up: does the toast read +10 health, +5 Magicka, +2 stamina, and do the blue and green bars visibly lengthen?).

## 2026-12-06: Session 397, the round map top right (the progression cut's HUD item, part)

**What changed**

- The floor's corner map is round, gold-rimmed and top right (the progression note's HUD, the concept art's 03); M's whole floor stays the square map in the same corner. The bottom right is free again, and on a phone in landscape the map no longer sat partly off the top (at 640 x 360 it was at y -40 from the old `bottom: 196px` phone rule, now gone).
- The run's clock, its cleared line and the toasts sit under the map through `--map-h`, which `Minimap` sets to the corner map's height while a floor is mapped and to 0 off one. In a short window (under 480 px) the toasts stand left of the map instead, where under it they ran off the bottom.
- A phone held upright: the bars narrow to 130 px, the frames to 170, the bars' text lines end in an ellipsis and the clock tightens, so the column and the map keep apart (at 390 x 844: column right edge 206, map from 228; clock from 218).
- `tests/menus-phone.e2e.ts` now counts the clock and the action bar in its portrait floor check and the clock and toasts in the landscape one. Shots in `docs/screenshots/hud/` retaken.

check green; menus-phone e2e green (4).

**Learned**

- The 390 x 844 check passed before because it never listed the clock; listed, it would have caught the clock over the frames once the hero's block moved up.

**Next**

- The HUD item's rest: each frame's class crest (with the classes item), and the shots beside `docs/art/look/03` for the gate (`docs/screenshots/hud/` holds this run's three).
- jump: crypt-crowd (does the round map top right read at a glance, and do the toasts under it stay out of the way?).

## 2026-12-06: Session 396, the level on the portrait and a bar that says no (the progression cut's HUD item, part)

**What changed**

- The hero's level is a gold number on the portrait's corner with a thin XP line under the portrait (the progression note's HUD); the line beside it keeps the title and any unspent points.
- A press the bar cannot pay for flashes that bar (a white rim and a small shake, 450 ms) with the refuse knock: an ability the Magicka bar cannot pay (the action bar's pip rule, `abilityShort`) flashes blue, a dodge while out of stamina (`staminaReady`, the sim's own rule) flashes green. The page only says why; the server and prediction turn the press down as before. Not on the hero screen, where 1 to 3 are its tabs.
- `tests/hud-bar.ts`: the dodge's rule. Looked at in a browser on `crypt-crowd` (the badge reads 8, the flash fires from `hud.costShort`); menus-phone e2e still green at 390 x 844 and 844 x 390.

check green.

**Learned**

- A held sprint or a heavy when out of stamina is not flashed: both are holds the sim quietly declines every tick, and a flash on each would never stop; the dodge is the press a player notices failing.

**Next**

- The HUD item's rest: each frame's class crest (with the classes item), the round map top right, then the shots beside `docs/art/look/03` for the gate.
- jump: crypt-first-room (spend Magicka dry on 1 and 2, then press again: does the blue bar's flash and knock say why?).

## 2026-12-06: Session 395, the HUD's corner and action bar (the progression cut's HUD item, part; the critic's phone bug)

**What changed**

- The hero's own portrait, level line and three bars (red, blue, green) moved from bottom left to top left, first in one column with the party's frames under them (`client/src/ui/corner.ts`, `topLeftColumn`). One column, so the frames can no longer sit over the hero's own bars at any size: the critic's 6 Dec bug (844 x 390, frames from (16, 16) over the level line, health and potions).
- The action bar, bottom left: the two abilities and the off-hand's, then the belt as two slots, a red flask on G and a blue on V with the count in the corner, dimmed when empty (the potion lines under the bars are gone). An ability the Magicka bar cannot pay for now shows a blue pip and a dimmed icon (`abilityShort` in `Hud.ts`).
- In a short window (a phone in landscape, under 480 px tall) the column keeps to what is read at a glance: the frames drop their class line and health numbers, smaller heads and portrait. In a narrow one (a phone upright) the bars shorten to 150 px.
- `tests/hud-bar.ts` (check): the pip's rule. `tests/menus-phone.e2e.ts`: at 844 x 390 on `crypt-crowd` the hero's block, the frames, the action bar (with its names) and the map do not overlap and stay inside the window. Shots in `docs/screenshots/hud/` at 1920 x 1080, 844 x 390 and 390 x 844; measured at 640 x 360 too: the column ends at 247, the ability names start at 263.

check green; menus-phone e2e green (4). test:net not needed (client UI only).

**Learned**

- `Hud`'s constructor appended its root to the body last thing, after it had placed it; a node moved by a later `append` leaves its column silently, so the corner prepends and nothing else touches the root.
- The round map is still bottom right on a floor; the progression note puts it top right. The column now leaves that corner free.

**Next**

- The HUD item's rest: the level as a number on the portrait with the XP line under it, each frame's class crest, the bar flashing with a sound when a cost cannot be paid, the round map top right, then shots beside `docs/art/look/03` for the gate.
- jump: crypt-crowd (on a phone in landscape, are your own bars, the party and the action bar all readable and apart?).

## 2026-12-06: Session 394, the pad's zoom on d-pad down (Michael, 6 Dec, A)

**What changed**

- d-pad down is a new action, `zoomCycle`: each press takes the camera to the next of near, middle and far that is farther than now, and from far comes round to near (`nextZoomStop` in `client/src/camera/zoomStops.ts`, `OrbitCamera.cycleZoom`). The stops are `camera.zoomNear` (0.7) and `camera.zoomFar` (1.5) in tuning, with panel ranges; middle is 1, the default.
- d-pad up stays the blue potion in play. d-pad down no longer only zooms out; the keeper's card and the village map read it as down as before. The keyboard is unchanged: the wheel, - and = zoom by steps, V and 5 drink blue.
- `tests/controls-keys.ts`: the pad's two d-pad buttons, the keys unchanged, and the cycle near, middle, far, near, a wheel zoom between stops going on out, past far coming round.

check green; test:net not needed (no server, shared game or net code).

**Learned**

- A zoom the wheel left between two stops goes on to the next one out rather than back, so a press always visibly moves the camera.

**Next**

- The HUD's three bars and the action bar, with the critic's phone bug (the party frames over the own HUD at 844 x 390) placed together.
- jump: crypt-first-room (pad only: drink a blue potion on d-pad up, then press d-pad down four times: near, middle, far, near?).

## 2026-12-06: Session 393, height in the engine: the lag lab's gate (deep-work session, dungeon scale 5, 3 of 3)

**What changed**

- The lag lab takes `--jump <id>`: Alpha opens the jump, Bravo joins by its code, both walk in from its start for three seconds, god mode is set so a wipe never ends the floor, Alpha leans home by turning the camera to it, and the row is named for the jump. The "Bravo joined" wait counts heroes, not henchmen (a jump brings a henchman, so the count never reached two).
- The gate (`docs/dungeon-scale.md`, item 5: "the lag lab at 150 ms counts no more corrections a minute in a height room than in a flat one"), locally with software GL, 60 s a run, three runs each: `height-gallery` 16, 10 and 34 corrections a minute (mean 20; over 10 cm 7, 0, 2), `chasm-hall` (the same hero and henchman on a flat Warrens room) 66, 51 and 63 (mean 60; over 10 cm 13, 11, 10). No snaps and no placed corrections in either. The height room is not worse; the gap is more likely its fight than its height (6 to 7 enemies standing against 3 to 4, so fewer of Alpha's swings land and mispredict) and the 150 ms row swings widely run to run (Session 386).
- The backlog item is checked; CLAUDE.md's "Generated floors" paragraph describes height (Session 391).

check green (930); test:net green (Session 391; nothing since touches `server/`, `shared/src/game/` or the net).

**Learned**

- The lab's Alpha wanders within 6 m of where it stood three seconds in; nothing in the row counts how often that took it over the pit's edge or up the stair, so the gate shows edges add no corrections in an ordinary fight, not under a player hunting them. The unit test that matters there (prediction putting a hero back on the same tick as the host) is exact.

**Next**

- Michael: `?jump=height-gallery` (do the gallery, its stair and the pit read, and does a fall feel fair?); the merge.
- The builder: dungeon scale 6, rooms with height, one a session, on this engine (`level/heights.ts`: a room is ledges, stairs and pits; `galleryRoomFor` is the pattern).
- jump: height-gallery.

## 2026-12-06: Session 392, height in the engine: the views and the minimap (deep-work session, dungeon scale 5, 2 of 3)

**What changed**

- `FloorView` draws a room with height: the room's floor block built round each pit (`withoutRect`), the pit a shaft of dark dressed stone seen from inside with a black bottom 5 m down and a pale worn lip round its edge, as the chasm hall's drop has; the gallery a block of wall stone with the floor's stone on top and a pale coping along its edges, fading with its collider (`ledge-<piece>-<k>`, fadeable) when it stands between the camera and the hero, as pillars do; its stair as steps over the sim's ramp, as a staircase's are.
- The minimap (`heightMarks`): the gallery pale with a dark edge, its stair a mid tone with the climb's arrow, the pit black with a rust edge. A heightfield never overlaps itself, so the flat map tells the truth (Michael's A).
- `tests/minimap-labels.ts`: the marks' order and tones on the jump's floor.
- Looked at in a real browser (`?jump=height-gallery`, software GL): the room builds with no page errors, a walk into the pit is put back at its edge and a walk up the stair stands the hero on the gallery at 2.4 m; 27 corrections in about 40 s at no latency, none over 10 cm. In software lighting the gallery's top and the pit read weakly from behind the hero; that is the jump's question for Michael.

check green (930).

**Learned**

- The camera sits close behind the hero, so a gallery 2.4 m up shows mostly its face from the floor; the coping is what marks its lip.

**Next**

- The lag lab at 150 ms in the height room against a flat room; then the PR to review.
- jump: height-gallery (do the gallery, its stair and the pit read, and does a fall feel fair?).

## 2026-12-06: Session 391, height in the engine: the data and the rules (deep-work session, dungeon scale 5, 1 of 3)

**The design, before the code** (`docs/dungeon-scale.md` step 2; Michael, 4 Dec: A on "How far height goes" and on "What a fall costs"):

- *Data.* Height stays a heightfield, all level data from the spec (`level/heights.ts`): **ledges** (a box collider from the ground up, whose sides stop walking and arrows and which fades when it hides the hero, with a flat walkable top), **stairs** (a ramp surface onto a ledge, with a named foot and head), **pits** (rects with a bottom far below the room). `groundHeight` gives a pit's bottom inside one, over anything else, so one ground height still stands under every point; a pit's sides need no collider, the step rule already stops anyone in one walking out.
- *Falls.* Leaving the ground (a jump, or a step off an edge) records `PlayerState.fallFrom`, the spot the move began from; it goes on landing, so it is on the wire only while a hero is in the air. Feet more than `height.fallDepth` (4 m) under it is a fall: put back there, still, `height.fallInvulnMs` (1 s) invulnerable, a `fell` event. That is in `stepPlayer`, so prediction puts the hero back on the same tick as the host. The cost, `height.fallHeroFrac` (a quarter) and a down when that was the last of it, is the host's (`stepFalls` in `stepSim`, reading the tick's `fell` events), so prediction never touches health. A henchman is only put back, as on a fallen tile. A drop under 4 m (the gallery's 2.4) is a step down.
- *The edge rule.* Only a hero's own walking, rolling and jumping take them over an edge: a knockback stops at a drop as it stops at higher ground, a sword lunge (aimed at where prediction last saw its target, a guess) stops short of one, a downed crawl too, and `separateBodies` (which prediction runs against a snapshot's enemies) moves the enemy instead of the hero when the hero's share would cross. Dodges, Charge and Blink are the hero's own and can fall.
- *Enemies.* An enemy never walks over a drop deeper than 4 m by itself (it may step off a ledge); a blow that throws it over one kills it where it went over, so its drops lie on the edge (`enemyFell`); a boss is stopped at the edge instead. Enemies and henchmen take the walk graph: each ledge an area, each stair a way (`heightWaypoint`: the stair's foot then its head going up, head then foot coming down), and they go round a pit by its corners (`pitWaypoint`, scoring a corner by the whole way on, so one does not dither between two). No body jumps.
- *The test room.* Rooms with height are item 6; this item adds one only for a jump: `FloorSpec.heights: 'gallery'` puts, in the floor's largest bare fight room (no masonry, lava, tombs, dais, fallen tiles, chasm, nave or lake; its spikes and any secret crack go), a 4 m deep gallery 2.4 m up along a wall with no doorway, a 3 m stair out into the room or down along the wall, and a 4 by 4 m pit 12 m deep, clear of the middle and every doorway's line. Spots keep off all of it, props under the gallery stand on it, props in the pit or on the stair go. `?jump=height-gallery` (Crypt seed 1051, a great hall at ground level).

**What changed**

- `level/heights.ts` (new), `World.pits`, `groundHeight`, the floor's layout and world (`FloorLayout.heights`), `FloorSpec.heights` and the `'heights'` start, `tuning.height` with panel ranges (server tuning), `PlayerState.fallFrom`, the `fell` and `enemyFell` events, `stepFalls`, the edge rule in `stepPlayer`, `separateBodies` (now given the world, on the host and in `ClientSession`'s prediction alike), the enemies' and henchmen's routing, the jump.
- `createEnemy` on a floor resolves walls at the ground's own height, so an enemy put on a ledge is not pushed off it by the ledge's block.
- `heights.test.ts` (13): the room only when asked and otherwise the seed's floor; spots, props and the middle off it; one ground height; a walk into the pit puts the hero back a quarter lighter with prediction (`stepPlayer` on a JSON copy) at the same x, y, z every tick and its health untouched; a fall at a fifth of health downs, a henchman is only put back; a step off the gallery is free; a knockback and an enemy's push stop at the edge; a knocked enemy is gone with its body on the edge; a grunt goes round the pit to a hero, climbs the stair to one on the gallery and comes down to one below; a henchman follows its hero up; the routing; the same play twice and from a JSON copy halfway.
- `runeBlades.test.ts` stood its hero on the arena's ledge, where the finisher's lunge now stops at the edge: moved to the floor.

check green (930); test:net green.

**Learned**

- Spike tiles stand in nearly every fight room of a Crypt floor, so a test room that avoided them found none in 14 floors; and a pillared room's grid leaves no 5 m square clear, so the pit is 4 m (still more than a running hop).
- A pit corner scored by straight-line distance to the goal sent a grunt back and forth between two corners: the corner whose view of the goal is blocked must be scored by the way round.

**Next**

- The views: the pit drawn as a shaft in a floor with a hole, the gallery and its stair, the ledge fading when it hides the hero, a fall's look; the minimap's ledges and pits.
- The lag lab at 150 ms in the height room against a flat one; CLAUDE.md's "Generated floors" paragraph.
- jump: height-gallery (once it is drawn, next session).

## 2026-12-06: Session 390, the party's three bars (the progression cut, item 4, first part)

**What changed**

- Each party frame (a friend or a henchman) shows the three bars under its name: the red health bar as before, then a thinner blue Magicka bar and a green stamina bar, dimmed while that hero is run out (`docs/progression.md`, "HUD": "three bars under each portrait, the party's too"). `frameBars` in `PartyUi.ts` turns each into a whole percent, so a frame's markup changes only when a bar moves a step.
- `tests/party-bars.ts` in check: the percents, never under empty or over full.

check green (917 plus the checks).

**Learned**

- Henchmen spend from the same two bars as heroes since Sessions 387 and 388, so their frames move in a fight without anything new on the wire.

**Next**

- The rest of this item: the hero's own three bars under the portrait (top left, as `03`), the action bar bottom left (two abilities, the off-hand's, red and blue potions, each with its key and a blue pip on a cost it cannot pay), then the shots at 1920x1080 and 390x844 beside `docs/art/look/03`.
- jump: party-four (the three bars on each companion's frame; are they readable at a glance?).

## 2026-12-06: Session 389, blue potions (the progression cut, item 3, done)

**What changed**

- Blue (Magicka) potions (`docs/progression.md`, "The three bars": "blue potions restore half"; "the belt holds red and blue"): `PlayerState.bluePotions` and `Loadout.bluePotions`, a belt of `loop.potionMax` beside the red one, taken on joining and saved by the browser as the red ones are (`Profile.bluePotions`).
- In drops: a potion out of a crate, barrel, urn or chest is blue `loop.bluePotionShare` (0.4) of the time (`FloorRunState.potions[].blue`), drawn as a blue flask with a blue glow. Each colour has its own belt, so a full red belt never leaves a blue one on the floor.
- `drinkBlue` on the command (validated, folded and carried like `drink`): half the bar back (`loop.bluePotionRestore`, 0.5), not when full, on the red potion's one-second cooldown, so the two cannot be chugged together. Keys V and 5; on a pad d-pad up in play, so the pad's zoom in waits on d-pad down (asked in `decisions.md` Pending, A recommended). The HUD shows "Magicka potion ×N V" under the red line, with a toast on pickup and on a press that does nothing; the Controls picture names it.
- `smash.test.ts`: the blue roll and its own belt, half the bar, full and shared-cooldown refusals, the loadout cap, the wire and the press folding.

check green (917); test:net green.

**Learned**

- The red potion's test leaned on every potion being red; with a blue share it needs `bluePotionShare` set to 0, as the test now does.

**Next**

- The cut's next item: the HUD's three bars and the action bar (the potions move onto it there).
- jump: crypt-first-room (break crates until a blue flask rolls out, cast dry, press V: does half the bar feel right, and is a blue flask 4 in 10 too many?).

## 2026-12-06: Session 388, Magicka (the progression cut, item 3, first part)

**What changed**

- The blue bar: `PlayerState.magicka`, `sim/magicka.ts`, stepped in `stepPlayer`; `tuning.magicka` with panel ranges: 100 long, 5 a second always (empty to full in 20 s, slower than stamina's 2.6 as Michael asked).
- Every ability costs Magicka as it starts (`magicka.<kind>Cost`): Charge 25, Whirlwind 35, Volley 30, Disengage 20, Frost Ring 35, Blink 20; the off-hands' Bash 15, Ward 25, Deflect 10, Riposte 10, Focus 30, Quick Shot 10. `abilityReady` refuses one the bar cannot pay, and the host and prediction both ask it, so they refuse alike; henchmen's brains ask it too, so they cast within the bar.
- Cooldowns came down to a few seconds (note: "a few seconds, so one cannot be spammed"): Charge 8 to 3 s, Whirlwind 14 to 4, Volley 10 to 3.5, Disengage 12 to 3, Frost Ring 14 to 4, Blink 10 to 3, Bash 6 to 2.5, Ward 12 to 4, Deflect and Riposte 5 to 2.5, Focus 15 to 5, Quick Shot 4 to 2. The talents' cooldown cuts still apply on top until the Removal item.
- The HUD shows a blue bar above the green one; the cut's HUD item draws the three under the portrait.
- `magicka.test.ts`: a cost on every ability and no cooldown over 5 s, the spend, the refusal on the host and on a JSON copy alike, the off-hand's cost, regen.

check green (914); test:net green.

**Learned**

- The note's Magicka table says "a staff's spells" pay too, but its build cut and "light attacks never cost" leave the staff's chain free; so only abilities cost here. If a staff's heavies should cost Magicka, that is a question for the class abilities item.

**Next**

- Left of this item: blue potions (half the bar) on the belt and in drops, next session; then the HUD's three bars.
- jump: crypt-first-room (cast until the bar is dry; do 20 s to refill and 3 to 4 s cooldowns feel right?).

## 2026-12-06: Session 387, stamina (the progression cut, item 2)

**What changed**

- The green bar (`docs/progression.md`, "The three bars"; Michael's A, 4 Dec): `PlayerState.stamina`, `staminaIdle` and `staminaOut`, stepped in `stepPlayer` by `sim/stamina.ts`, so prediction and the host agree as they do on cooldowns. Numbers in `tuning.stamina`, each with a panel range: 100 long, a dodge 25, a moving sprint 15 a second, a heavy 20 as the hold turns it, a blocked hit 10 and a heavy blow on the guard 20 (a parry costs nothing), regen 50 a second after 0.6 s unspent.
- The empty rule: a bar spent to nothing runs the hero out, no dodge, sprint or heavy until a third is back (a sprint is a run, a held attack fires its light). Light attacks never cost.
- The dodge's two charges are gone (`dodge.charges`, `chargeRechargeMs`, `dodgeCharges`, `dodgeRecharge`); `dodge.minGapMs` stays. What sped the charges (a cape's `dodgeRecharge`, Second wind, Light step) now speeds stamina's regen by the same share and says so on its line; Counterstep's parry gives back a dodge's 25. Both leave with the cut's Removal item.
- The HUD's dodge pips are a green stamina bar in the same place, dimmed while run out; the three bars under the portrait are the cut's next HUD item. The wire packs the three fields (a rested hero's `staminaIdle` caps at 5 s, so it travels as nil).
- Two hosts letting a hero in a few ticks apart must hash the same: a full bar holds `staminaIdle` at its cap rather than counting the hero's age (the first test:net run caught it in `two-hosts`).
- `stamina.test.ts`: each cost, the empty rule both ways, the regen delay and rate, and the gate's dodge spam: four dodges run it dry, a held dodge does nothing more, full again in 2.6 s. The bots in `tests/` dodge on the bar.

check green (909); test:net green.

**Learned**

- 0.6 s of rest and 100 at 50 a second is 2.6 s empty to full; the note's "about 2.5" is that.
- A blocked hit spends but never breaks the guard on an empty bar: the note does not say it should, so a guard is still free to hold. Worth a look in play.

**Next**

- The cut's next item, Magicka.
- jump: crypt-first-room (dodge into the first fight until the bar runs dry; does 25 a roll feel right?).

## 2026-12-06: Session 386, Hearthgate's own fight in CLAUDE.md; the net and the lab (deep-work session, retire-parity 3 of 3)

**What changed**

- CLAUDE.md: rule 2 says the replay tests assert determinism; the working rhythm loses "re-records the parity hashes"; Code style's paragraph is now "The fight is Hearthgate's own" (what is pinned is determinism, how `shared/src/replay/` tests it, what a failure means, and that a switch is for something Michael wants to try both ways, never to keep an old fight alive); the netcode section's "off in the parity test" lines go (gear, progression, strings, Flow, the weapon set, C6, M1).
- Every other "parity" in code comments rewritten or dropped (tuning, pack, enemies, floorRun, mastery, specs, champion, run, talents, roles, the client's dressing and wardrobe). `dungeon.difficultyScalesEnemies` said "off in the parity test" though the runner never touched it (floors only); the words went, the switch stays (not a parity switch).
- The backlog item is checked.

check green (902); test:net green (seven suites, 161 checks, no fails).

The lag lab, 60 s a condition, locally: 0 ms 41 corrections a minute, 50 ms 44, 150 ms 83, 50 ms with jitter and 2% loss 53; no snaps anywhere. The critic's 4 Dec row is 42, 55, 71. The 150 ms figure is noise: run on its own five more times on main (48, 69, 89, 77, 23, mean 61) and five more on this branch (42, 91, 67, 82, 34; mean of all six 66), the two ranges overlap whole, and the fight both sides step hashes the same as main's.

**Learned**

- The lab's 150 ms condition swings from about 25 to 90 corrections a minute between runs of one build on one machine, nearly all of the spread in "swing" corrections. One 60 s run cannot tell two builds apart there; five each can just about say they agree.

**Next**

- Michael approves the merge; the producer lifts FREEZE #278.
- The progression cut can start (Stamina first), each change to the fight made once.
- Two left over for the builder: the Warden's figure winding up with `phase2TelegraphScale` where the sim uses `wardenPace` (Session 385, Learned); Flow, combo mastery and Focus keep their switches until the cut's Removal item.
- Nothing a player sees changes, so no jump point.

## 2026-12-06: Session 385, the parity switches go (deep-work session, retire-parity 2 of 3)

**What changed**

- 21 switches the parity test turned off are gone, each with the code path it guarded, keeping the path the live game runs (all were on, the level-4 bonus 0). Four commits, a few switches each:
  - Downs bleed out and draughts are always dealt (`coop.bleedOut`); drops, enemy gear and prop gear are always the catalogue's (`gear.catalogue`; `rollItem` stays for old saves' tests); the slice's level-4 bonus term goes (`progression.level4DamageBonus`, and its range); a cut roll keeps its i-frames (`dodge.keepIframesOnCancel`); heavy kills launch (`launch.enabled`); Charge and Whirlwind protect (`abilities.meleeGuard`).
  - Heavies and strings are the chain (`combo.heavies`); a jump clears low blows (`jump.clearsLow`, the telegraph's jump icon too); fast moves are swept and soft targeting needs sight (`combat.sweepFastMoves`); heavies and bosses rise armoured (`combat.postStaggerArmour`); the Warden has E1g's three phases and W1's adds and health (`warden.threePhases`, `warden.underRules`), so the slice's two-phase Warden, its fan of grunts, `warden.slamDamage`, `summonCount`, `phase2CooldownMs` and `phase2SpeedScale` go; the King raises his Crownbearer (`king.underRules`); the boss bar always has two notches.
  - The element states are the rule (`combos.elementStates`); heals are the caster's alone (`heal.selfOnly`), so the ally Bloom (`isBloomBolt`, `bloomHeal`, `specs.bloomHeal`, `specs.treeBloomHeal`) goes; a shield or buckler guard is the stance (`guard.shieldStance`).
  - The boss document's rules are the fight (`bosses.partyScaling`, `attention`, `damageTypes`, `addWeakness`, `signatureDrops`): `typed()` always types, `telegraphTell` loses its by-type flag, the boss bench loses `--today`.
- Tests: the cases that pinned the slice's way (a switch set off, then asserting the old behaviour) are gone with the paths they tested: 18 tests whole, and the off half of about twenty more trimmed to their on half. The five that checked ally heals now check the caster (Oath of Mercy, Lifespring, the Paladin's parry and rank V twist) or were dropped where `regen.test.ts` already covers the self-heal. No test of the live fight was removed.
- Proof that the live fight did not move: the four scripted parties hashed at the live tuning before the first removal (party run 49311544, warden and restart 3268298378, a floor 2840458731, the last floor 3838077727) and after every batch: the same, every time. `tests/` (not in `npm run check`'s typecheck) compiled with the same nine old errors before and after.

check green (902, from 920 after Session 384: the 18 slice-way tests); the live hashes unchanged.

**Learned**

- The client draws the Warden's windups with `phase2TelegraphScale` (0.85) from phase 2 on (`EnemyView.ts` `wardenScale` and the warden pose), while the sim's three-phase Warden keeps phase 2 at 1 and uses `phase3TelegraphScale` in phase 3. So its figure winds up a little quicker than its telegraph in phase 2 and at the wrong rate in phase 3. Older than this change, and fixing it changes what a player sees, so it is left and `phase2TelegraphScale` stays for the figure alone; the fix is to draw with `wardenPace(e).teleScale`.
- With ally heals gone, the Paladin's Rallying Light node (a wider pulse) does nothing; it leaves with the trees in the progression cut.

**Next**

- Session 386: the comments and CLAUDE.md, `test:net`, the lag lab.

## 2026-12-05: Session 384, the parity hashes go (deep-work session, retire-parity 1 of 3)

**What changed**

- `shared/src/parity/golden.json`, `tests/parity.ts` and `npm run test:parity` are gone (Michael, 3 Dec, A: "Yes, retire it"; unblocked by his A on the progression note, 4 Dec). Nothing compares Hearthgate's fight with the slice's any more.
- The scripted parties moved to `shared/src/replay/scenario.ts` and drive Hearthgate's sim directly at its live tuning (no `SimApi`, no overrides). Two scripts joined the slice's two: a generated floor (seed 202, 18 pieces, three bots walking the route from the entrance and fighting what they meet) and a run's last floor from outside the boss's hall (`start: 'exit'`), so the floor's rooms, props, loot and boss rules are stepped too, which the arena never did.
- `replay.test.ts` (in `npm test`) replaces `parity.test.ts`: each script played twice must hash the same at every tick, and each script stopped halfway, its state put through JSON and taken up again (the bots' generator and minds too), must end on the same hashes as the uninterrupted play; that is what a browser does with a snapshot. No new golden file: a recorded hash of Hearthgate's own fight would fail on every change to the fight on purpose, which is the cost Michael retired, and tells nothing a determinism test does not.
- The parity runner's overrides, with each switch's live default (the next two sessions remove or keep them):

| Override | Live | Fate |
| --- | --- | --- |
| `coop.bleedOut` | on | removed, on path kept |
| `gear.catalogue` | on | removed, on path kept |
| `progression.level4DamageBonus` (0.1 for parity) | 0 | removed, with its term |
| `progression.maxLevel` (20), `healthPerLevel` (0), `dodge.cancelAfterMs` (240), `heal.regenPerS` (0) | 50, 10, 170, 0.01 | feel values, not switches: kept, override gone |
| `abilities.meleeGuard`, `combo.heavies`, `dodge.keepIframesOnCancel`, `launch.enabled`, `jump.clearsLow`, `combat.sweepFastMoves`, `combat.postStaggerArmour`, `warden.threePhases`, `combos.elementStates`, `heal.selfOnly`, `bosses.partyScaling`, `bosses.attention`, `bosses.damageTypes`, `bosses.addWeakness`, `bosses.signatureDrops`, `king.underRules`, `guard.shieldStance`, `warden.underRules` | on | removed, on path kept |
| `flow.enabled` | off | kept: `docs/progression.md` says Flow goes, so its code leaves with the cut's Removal item |
| `mastery.enabled`, `bosses.focus` | on | kept: combo mastery and Focus go in the same Removal item |
| `combo.swapInFight` | off | kept: Michael's test switch on the debug panel (15 Nov), not a parity switch |

check green (920).

**Learned**

- The arena scripts alone never stepped a floor: half the switches on the list (the catalogue's drops, props, the boss halls) only act on one, so the floor scripts are where removing them could have gone wrong unseen.
- A whole play of all four scripts takes about 4 s, so a before-and-after hash of the live fight is a cheap proof for every switch removal: recorded once before this session (not committed) and compared after each batch.

**Next**

- Session 385: remove the switches, a few a commit, each proved by the live fight hashing the same before and after.

## 2026-12-05: Session 383, the backfill's jump points

**What changed**

- The last two jump points the producer's backfill asked for (`docs/jump-ins.md`, "The one-time backfill"), so all four are in with Session 382's `mason` and `hollow-king`:
  - `party-four`: the village with every building at IV and Garrick, Bryn and Tamsin hired at level 10, beside a level-10 hero in steel daggers and no armour, which draws the rogue: the four class looks side by side on the square.
  - `crypt-residents`: floor 3 of a Crypt run (seed 1115, level 6), outside its biggest fight room, whose fight brings a ghoul, a cultist and a grave-rat swarm out together beside the skeletons. Found by fighting the room on 30 seeds and two floors in the sim; the draw held whether the hero walked in at once or 2, 7 or 13 seconds later.
- Tests: `jumps.test.ts` fights `crypt-residents`' room for 15 s and finds all three; `tests/jumps.ts` (test:net) opens all sixteen ids, each in about 350 ms.

check green (914); test:net green (seven suites).

**Learned**

- A room's draw is the floor's and the room's, not the moment the party walks in, so a jump can promise what a room holds.

**Next**

- Every backfill playtest that can be jumped to now has an id; the producer fills in the links once `Builder sessions` is on main.
- For Michael's eyes, once on main: jump: party-four and jump: crypt-residents (and the list, `?jump`).

## 2026-12-05: Session 382, the first jump points

**What changed**

- `JUMPS` holds the first twelve of `docs/jump-ins.md` and two of the backfill's four: `village-new`, `village-built`, `crypt-first-room`, `crypt-crowd`, `rest-room`, `warden`, `grubnose`, `gravehand`, `warrens-cave`, `chasm-hall`, `ember-lake`, `nave`, plus `mason` and `hollow-king`. Each boss's party is at the level Wren gives its dungeon, in metal of that tier: the Warden at 6 in iron (a one-floor Crypt run, so floor 1 ends in the Warden's hall), Grubnose at 8 (Saltmarsh floor 3), the Mason at 12 in steel (Emberhall floor 3, Haunted), the Hollow King at 16 in black with three henchmen (the Hollow Crown floor 5). `crypt-crowd` is a level-8 knight with Garrick, Bryn and Tamsin outside the floor's biggest fight room.
- `FloorSpec.start` gains 'cave' (the floor's first cave fight room), 'nave', 'chasm' and 'lake' (the set piece's own room, from the layout's `processional`, `chasm` and `emberLake`). Each jump's seed was picked so its room is on its floor; the unit test fails if a start falls back to the entrance. A jump may name a dungeon type with no runs open yet (the ember lake is the Forge-Depths'), from the table only; a create option still cannot.
- Village jumps: the village room takes `jump` from its create options, and the hello's village save becomes the table's (`jumpVillage`: id `jump-<id>`, tiers, lumber, stone, who is hired and at what level), so the room welcomes the hires back as it does any owner's. `village-new` is the shrine and three plots with a level-1 hero; `village-built` is every building at IV, 400 lumber and stone, and the three hires at level 10 beside a level-10 steel knight. The page's throwaway profile carries the same village. A jump always plays on the server, the village ones included (solo Play's worker is unchanged).
- `demo`: every jump has a few seconds of scripted keys for its clip (`DemoStep`: seconds, the stick, attack, block, a dodge on the step's first frame). The page plays them only with `&demo` on the link (`client/src/game/jumpDemo.ts`), as a player's frame of keys, so the room decides everything as usual; any real key or stick ends it. Fights walk in, swing, sidestep, swing, guard and circle (9.4 s); the rest room and the villages walk in and look round (9 s).
- Tests: `jumps.test.ts` (each demo 5 to 15 s; every floor jump builds and starts 3 m from its room's doorway, each boss's hall holding its boss; the village jump's save, three hires at level 10 and a level-10 hero, the browser's own save refused). `tests/jumps.ts` (test:net) opens all fourteen on a real server: each in 349 to 435 ms, the hero at its start with the table's level and gear, the company right. `jumps.e2e.ts`: the list shows at least twelve, and `?jump=crypt-crowd&demo` walks the hero 14.4 m in 3.5 s on its own.

check green (913); test:net green (seven suites); `jumps.e2e.ts` and `smoke.e2e.ts` green (15 of 15).

**Learned**

- Set pieces are common on these sizes: a nave, a chasm, a cave and an ember lake each turned up on the first seeds tried, but not on every seed, so the table pins the seed and the test checks the room is there.

**Next**

- Jump points for the backfill: `party-four` and `crypt-residents` are left (the residents need a room whose draw holds a ghoul, a cultist and a swarm at once).
- For Michael's eyes, once on main: jump: gravehand, and the list at `https://hearthgate-client.onrender.com/?jump`. The desktop runner's clips: each link with `&demo`.

## 2026-12-05: Session 381, jump-in links

**What changed**

- `?jump=<id>` on the game's address opens a jump point (`docs/jump-ins.md`; Michael, 5 Dec). `shared/src/game/jumps.ts` is the one table, `JUMPS`: each entry a name, the one question, the run (as a floor room's create options), which floor, where the party starts, the hero (style, level, worn catalogue ids, potions) and the company. Two so far: `gravehand` (Mossgate Barrow's floor 2, a level-5 iron knight with Bryn at level 5, at the Gravehand's door) and `crypt-first-room` (a fresh level-1 hero at a Crypt run's entrance). The next item adds the rest of the first twelve.
- The server builds it from the id alone (rule 1): `FloorRules` replaces whatever else the create options say with the table's, the room gives every hello and loadout message the table's loadout (`jumpLoadout`) in place of the browser's, and the first hello brings the company (`jumpHenchmen`). Fixed seeds, so it starts the same every time.
- Where the party starts is `FloorSpec.start` ('exit' or 'big'): three metres outside a doorway of the floor's exit (the boss's hall or the rest room) or its biggest fight room, facing in, on a doorway whose far side is not a fight room of its own. It rides on the spec, so the browser builds the same spawn. A jump to the exit waives the clears before it (`clearsLeft` returns 0 when `start` is 'exit'), or the hall's door stays shut ("Clear 1 more fight room" in the first screenshot). A floor with no `start` is built and gated as before; the parity hashes are unchanged.
- The page: a jump goes to the server (as `?floor` does), skips the title, and plays on a throwaway `Profile` built from the same table and saved under `hearthgate.jump.*` keys; the real save is read for the player's name only. A banner at the top shows the name, the question, the jump id, the build (Render's commit, `VITE_BUILD`) and "Backspace restarts", for six seconds of play (a cold page can take most of six seconds to load). Backspace, or "Restart jump" on the pause card for a pad, reloads it from the id; a jump skips the leave-site guard. `?jump` alone, or an unknown id, lists every jump point as 48 px buttons, arrows or the d-pad to choose, Enter or A to go.
- Tests: `shared/src/game/jumps.test.ts` (ids unique, gear in the catalogue, the gravehand room is floor 2 of Mossgate with the party 3 m outside the boss hall facing in and its clears waived while the plain floor keeps them, the seed the browser sends ignored, the hello's starter loadout replaced by the iron knight, the company once). `tests/jumps.ts` in `test:net` opens every id on a real server through the browser's own ClientSession: gravehand plays in 416 ms, crypt-first-room in 350 ms, each hero at its start with the table's level and gear and its company. `tests/jumps.e2e.ts`: gravehand reaches play in 9.7 s headless from a cold page, and the real save's three keys read the same before and after; the list page shows the ids with 48 px buttons and arrows move between them.

check green (911); test:net green (seven suites).

**Learned**

- The way out of a floor is gated on clears (`clearsLeft`), so a jump to a boss is not only a spawn point: the gate had to know about it too, from the spec, so prediction agrees.
- Every pad button is bound already; the pause card is the pad's way to a new action without stealing one.

**Next**

- The first jump points: the other ten of the twelve, each with a few seconds of `demo` input (the `demo` field does not exist yet; the village jumps need the village room to take a jump too).
- For Michael's eyes, once on main: jump: gravehand, `https://hearthgate-client.onrender.com/?jump=gravehand`. Does it stand you at the Gravehand's door within fifteen seconds of a warm server, and does your own save look the same after?

## 2026-12-05: Session 380, Solo first 2: the worker host

**What changed**

- A solo game's host runs in the player's own browser (`docs/solo-first.md` 2; Michael, 4 Dec, A on the note and on rules 1 and 3). `client/src/host/LocalHost.ts` runs the room rules Solo first 1 lifted into `shared/src/game/room/` behind its own `RoomLink` and `Lobby`: rooms in a map, four-letter codes, a seat a code and a session name, a hand-off between village and floors inside it (the purse, health and henchmen go as on the server, because the rules carry them), a room closed once nobody is in it or on their way unless its rules keep it open, and a room closed under the page sending it `closed`, so it goes home at once. `client/src/host/worker.ts` is the Web Worker it runs in. It touches no DOM and no storage: the page saves the `village`, `banked` and other messages as it does from the server.
- `WorkerLink` (`client/src/net/WorkerLink.ts`) is the second `HostLink` beside `ServerLink`, over `postMessage`, carrying the same packed snapshots. `ClientSession` takes either one; it is otherwise unchanged, so prediction, the clock and the views are the same on both. A code through the worker is refused (codes are the server's). Messages the old room had already posted when a hand-off came are dropped until the next room's `joined`, as ServerLink drops them by room.
- The pump's arithmetic (owed ticks, the thirty-tick catch-up, the wait) is `shared/src/game/room/pump.ts`, and the server's `HostRoom` now uses it too, with the same numbers.
- Solo Play (no code, a village) runs in the worker. `?host=server` (or a `?server=`) keeps it on the server; a join, `?dungeon` and `?floor` stay on the server; `?host=worker` puts any of them in the worker (for the frame-cost comparison). Host on the title, or Invite from a solo village, reloads onto the server with `?host=server&play&invite` and opens the invite once the server answers, until card 3 moves the game in place. Mid-run in the worker, Invite waits for the village, because the reload would cost the run.
- A real pause: in a solo game the pause card (Esc, or Start) stops the worker's pump and the page's fight clock together (`ClientSession.setPaused`), so neither prediction nor the drawn world runs on past the last snapshot, and resuming is no correction. In a party, Esc stays a menu over a running game. Cheats work in the worker only in a dev build (`import.meta.env.DEV`).
- CLAUDE.md: rule 1 is now "the host is the only source of truth: the server's room for a party, a Web Worker in the player's own browser alone"; rule 3 is now "an item lives in one player's save and never moves to another's"; the netcode section gains "Two hosts". I did not edit the design doc's Architecture and Persistence paragraphs (this lane never edits the design doc); they are filed for the producer.
- Tests: `tests/worker-host.ts` (check) runs the browser's own ClientSession in Node over WorkerLink to a LocalHost behind a cloned, asynchronous channel (`tests/localHost.ts`). It covers a village, about 30 snapshots a second, a pause of 600 ms with 0 snapshots and the drawn time held, the world running again on resume with 0 snaps, a hand-off into a fresh room whose drawn world starts at 0.27 s (the old room's snapshots dropped), the empty room closed, a closed room's page home in 17 ms and told so, and a code refused. `tests/two-hosts.ts` (test:net) makes one seeded floor (seed 777, 14 pieces) on the server and in the worker, with one hero joined to each, standing still. The world hashed the same on all 210 ticks both sent. The whole state, the hero included, hashed the same on all 135 ticks once the hero's 2 s spawn grace was over (the two heroes arrive a tick or two apart, which wall time decides). `smoke.e2e.ts` adds the offline run: Play, then the network off, the ring onto a floor, a pause with no snapshots and no fight time for a second, the floor walked to the rest room, its ring home to the same village, 0 snaps, and the village save still written. The two-player smoke test opens with `?host=server`.

check green (907 shared tests plus the scripts); test:net green (six suites). The whole browser suite: 54 of 55. The one failure was the new offline run: walking straight from the spawn point, the hero hung short of the ring for 25 s (2 of 8 runs, always in the village before any hand-off). It now walks the route every other ring walk takes, round to the shrine's door first, and passed 5 of 5. Before the hand-off fix, the village round trip failed 2 of 3: the old village's snapshots were being read as the floor's.

The lag lab on the server path, here, 30 s a row (the pump's arithmetic moved into `pump.ts`; nothing else on the server changed): corrections a minute 30, 28, 94 and 72 at 0 ms, 50 ms, 150 ms and lossy; 0 snaps and 0 errors in every row. Session 319's runs on this kind of machine were 17 to 61, 57 to 71, 62 to 70 and 43 to 72; the 150 ms row has ranged from 61 to 182 across sessions, so I read 94 as noise at this box's 33 to 41 fps.

**Learned**

- A worker's channel needs the room check that Colyseus gives ServerLink for free: the host posts in order, so dropping messages between leaving and the next `joined` is enough.
- Arriving a tick apart shows up only in the hero's own timers (the spawn spin and grace). Everything else, the floor and its rng included, is the same through both adapters.
- The two-host test is only as strong as an idle hero: inputs land in slots by wall time, so no scripted fight can hash the same through two hosts with different clocks. What it guards is the floor built from the plan, the pump, the packing and the hello.

**Next**

- (local) The frame-cost gate: `tests/frame-cost.ts` on the GTX 1660 Super, a floor with `&host=worker` against the same floor on the server. Headless here draws in software GL and says nothing about it.
- (producer) The design doc's Architecture and Persistence paragraphs, from rules 1 and 3.
- Solo first 3: Invite moves the game to the server in place (in the village at once, at the next ring in a run).
- jump: none yet (the jump-in mechanism is not on main). For Michael's eyes: `https://hearthgate-client.onrender.com/?play` with the server asleep. Esc should stop the world, and the ring should still lead to a floor.

## 2026-12-05: Session 379, tick timing on Render for a day

**What changed**

- `render.yaml`: the server service takes `HEARTHGATE_TIMING: "1"` (Michael, 4 Dec, A on "Crowd lag on the hosted server"), with a comment saying it is for a day and how to take it out. Once merged, every hosted room prints one `timing {json}` line every 5 s into Render's logs (`server/src/rooms/timing.ts`: tick, `toWire` packing, broadcast, the gap between sends, catch-up bursts). `render.yaml` is in the server's deploy filter, so the merge redeploys the server once and drops whoever is playing at that moment; removing it later does the same.
- No game code. Checked: the YAML parses with the three env vars; `npm run bench:crowd` locally (which sets the same variable) prints the server's lines: crowd tick p50 1.4 to 1.6 ms, p99 3.2 to 4.8, sends 33.3 ms apart, no catch-up bursts.

check green; test:net green.

**Learned**

- The timing code was already in place since Session 290; the hosted measurement was waiting only on the env var and Michael's call.

**Next**

- **(local)** or the producer, after the merge: rerun `npm run bench:crowd -- --server wss://hearthgate-8lrq.onrender.com` with a crowd, copy a few `timing` lines from Render's logs into the crowd item, then delete the two `HEARTHGATE_TIMING` lines from `render.yaml` (a day at most). The fix is chosen from those numbers.
- The builder's other items wait on the parity retirement (Michael, 5 Dec, A: deep work takes it next).

## 2026-12-05: Session 378, the grave-rat swarm

**What changed**

- The Crypt's third resident that is not bones and the last of Michael's B on "More varied enemies": the grave-rat swarm, a new kind `rats` on the charger role and the Crypt Hound's brain, its numbers in `tuning.rats` (36 health to the hound's 45, a 650 ms wind-up to 800, an 8 m rush to 11, 9 damage to 14, a 1.5 m shove to 3.5, a 1.6 s cooldown to 2.2; panel ranges on share, health, wind-up, damage and cooldown): a nuisance to side-step, often, rather than a blow to fear. Its bite is edge; no Bone Priest raises it (`NOT_BONES`).
- It takes `rats.share` (0.5) of a Crypt room's Hounds through `CRYPT_RESIDENTS` (of two hounds the second), no new draw, the same spots.
- Its look (`EnemyView.buildRats`): seven rats in a low pack, the leader ahead, dark grey-brown with pointed heads, red eyes, pink ears and long bare tails; the rig built and hidden as the Hound's is, the stagger stars over the pack. On the colourful list; Wren's menu names it beside the Hounds in the Hollow Crown, its portrait the charger's head in its own fur.
- Gate: `shared/src/sim/graveRats.test.ts` (role, type, name, the numbers against the hound's, no raise; the share; a swarm in a guard room winds up for its own telegraph, rushes and bites for no more than its damage; Wren's list); `enemy-draws` builds it, `enemy-portraits` tells it from bone.

check green (907); test:net green.

**Learned**

- The Hound's brain reads all its numbers through `rushOf`, so a new charger is one line there and one in the cooldowns.

**Next**

- "New Crypt residents" is built (ghoul, cultist, rats); the local look at all three in a real fight is left. The builder's next open item is the hosted crowd-lag timing, which needs Render's logs (local or producer).

## 2026-12-05: Session 377, the Crypt Cultist

**What changed**

- The Crypt's second resident that is not bones (Michael, 4 Dec, B on "More varied enemies"): the Crypt Cultist, a new kind `cultist` on the archer role and the Skeleton Archer's brain, its numbers in `tuning.cultist` (50 health, a 950 ms aim to the archer's 800, a shot at 15 m/s to the arrow's 24, 10 damage to 8, a 2.8 s cooldown; panel ranges on share, health, aim, shot speed and damage). It looses a hostile `bolt` where an archer looses an `arrow`, so the hit lands as magic (`projectiles.ts` already typed a bolt so) and the telegraph reads violet with damage types on. A hex parried back flies home as the parrier's but does not chain as a sorcerer's bolt would (`reflectArrow` sets `chained`). No Bone Priest raises it (`NOT_BONES`, the ghoul with it).
- It takes `cultist.share` (0.4) of a Crypt room's Skeleton Archers through the ghoul's `CRYPT_RESIDENTS`, so no new draw and the same spots.
- Its look (`EnemyView.dressCultist`): pale skin on the skeleton's frame, a blood-red robe and deep hood, a black sash, a violet glow in its hand where the archer holds a bow; on the colourful list. Its bolt is drawn violet with a pale core (`ProjectileView`, any hostile bolt), never the hero's frost. Wren's menu names it beside the archers in the Crypt story dungeons, its portrait the archer's head in its own flesh.
- Also: the ghoul (Session 376) now flinches in the view as light enemies do and its wind-up glint times to its own telegraph.
- Gate: `shared/src/sim/cryptCultist.test.ts` (role, magic type and violet tell, name, numbers against the archer's, no raise; the share; five seeds' guard rooms the same to the spot, every archer a cultist at share 1; a hex bolt from it and no arrow, the hit landing as magic within its damage; Wren's lists); `enemy-draws` builds it, `enemy-portraits` tells it from bone.

check green (903); test:net green.

**Learned**

- An enemy's projectile kind already decides its damage type on the hero; a magic archer needed no new projectile, only a colour for a hostile bolt.

**Next**

- The grave-rat swarm (the Crypt's third, the last of Michael's B). Not seen on a GPU: the cultist and its bolt want a look in a real fight (local).

## 2026-12-05: Session 376, the Crypt Ghoul

**What changed**

- The first of the Crypt's residents that are not bones (Michael, 4 Dec, B on "More varied enemies"): the Crypt Ghoul, a new kind `ghoul` on the fodder role and the Skeleton Warrior's brain, with numbers of its own in `tuning.ghoul` (70 health to the skeleton's 60, 3.9 m/s to 3.4, a 540 ms wind-up to 600, 9 damage to 10; panel ranges on share, health, speed, wind-up and damage). Its claws cut (edge), it flinches as light enemies do, and no Bone Priest raises it.
- Where it stands: `roomKindAt` in `roles.ts` gives a Crypt room's nth Skeleton Warrior to a ghoul when the running `ghoul.share` (0.4) crosses a whole number (of five warriors the third and fifth), counted in `floorRun.ts`'s placement loop, so it takes no draw from the seeded stream and a seed's room keeps its shape and spots; `share` 0 is the old room. Generated Crypt floors (a spec with no type is the Crypt) and the Crypt story dungeons alike; the arena, the Warrens and the mini-boss's escort are untouched.
- Its look (`EnemyView.dressGhoul`): the skeleton's frame in grave-green skin, no sword or shield but three long claws on each hand, a grey rag at the hips and two dull yellow eyes; on the colourful list (`enemyColour.ts`), so it lifts off the stone as goblins do. Wren's menu names it among the Crypt story dungeons' residents, its portrait the fodder's head in its own flesh (`KIND_FLESH`).
- Gate: `shared/src/sim/cryptGhoul.test.ts` (role, type, name, the numbers against the skeleton's, no raise; the share's placement; three seeds' guard rooms the same to the spot with and without ghouls, each ghoul in a warrior's place; its wind-up and its blow; Wren's lists); `tests/enemy-draws.ts` builds it, `tests/enemy-portraits.ts` tells it from bone.

check green (898); test:net green.

**Learned**

- Two older tests read a Crypt room as all composer kinds (the cutter's side-by-side and the D1 budget sum); they now set the share to 0 or price a ghoul as the warrior it stands in for.

**Next**

- The cultist (the Crypt's archer that is not bones), then the grave-rat swarm. Not seen on a GPU: the ghoul's figure wants a look in a real fight (local).

## 2026-12-05: Session 375, menus 10: controls as a picture

**What changed**

- The menus note's last builder item. The Controls screen (the title's pad icon, the pause card's Controls) is a picture in place of the 22-row table: the part of a keyboard the game uses (Esc and the digits to Ctrl, Space and the arrows) and the mouse's buttons, then the pad in its own shape (triggers and bumpers, the d-pad and the face buttons as crosses, View and Menu, the sticks), each key or button with the icons of what it does (move, camera, attack, guard, dodge, sprint, jump, ability, the off-hand's, potion, lock on, use, hero screen, bag, next weapon, map, zoom, pause). Unbound keys are drawn dim; the debug keys show nothing. Each icon is named for a reader. The pad's buttons are named as the last pad pressed names them (RT or R2).
- `client/src/ui/controlsPicture.ts` builds it from `bindings.ts` (`keyboardPicture`, `padPicture`, `controlsPictureHtml`), so a binding changed there changes the picture; `prompts.ts` gains `padGlyph`. No rebinding yet, as the note says.
- On a tall screen the title's Settings and Controls panel now spans the window less its 16 px gutters over the cover, where it was squeezed to about 150 px beside a full-width menu.
- Gate: `tests/controls-picture.ts` in check (no table; W moves, the arrows look, J and the left button attack, every shown action on a key and on the pad; the potion moved from G to H in the bindings moves on the picture, and the pad's jump from Y to A); `tests/controls-picture.e2e.ts` at 1920x1080 and 390x844 (no table, over 20 caps with icons, every cap 48 px tall, no sideways scroll), kept as `test-results/controls-*.png`.

check green; `controls-picture`, `menus-text`, `menus-touch`, `title-death` and `title-cover` green (13 browser tests).

**Learned**

- The phone's `.title-side` rule sat in a media block above the base rule, so the base won; it needs the title screen in its selector.

**Next**

- The menus note's builder items are built (1 to 10). Left (local): the menus shots beside the concept art, and menus 8 in real fights. The next builder item in the backlog is the hosted crowd-lag timing.

## 2026-12-05: Session 374, menus 9: the title and the death card

**What changed**

- The title (the menus note's "one main action a screen"). Play is the one large button (68 px, 26 px type) and focused when the page opens, so Enter starts; Host and Join sit under it as one smaller pair headed "With friends"; Settings and Controls are a cog and a pad, 48 px icon buttons in the top right corner, each named for a screen reader; the Dungeon editor is off the title and comes back with `?editor` on the address (Michael and makers only); the footer ("Solo, or with up to three friends", the build name dropped) sits in the menu's column under the buttons, on its dark side, no longer under the cover and cut off.
- The death card. Under "You died", two short rows of icons: lost (a bag crossed through in ember, then each item the wipe took, the bag past its pocket and the floor's carried finds, dimmed, and the lumber and stone in the bag with their counts) and kept (a lock, then the pocket's items and the run's coin, safe since Session 308). Eight items a row, then "+N". `client/src/ui/fallCost.ts` builds the rows; `Profile.fallPreview` reads what will go before `loseCarried` and `loseBag` take it; `Game` fills them from `bagLost` and `coinKept` and clears them on each new floor.
- Gate: `tests/title-death.e2e.ts` at 1920x1080 and 390x844: Play focused and taller than the pair, Host and Join, the two corner icons at 48 px, no editor, the footer under the menu and on screen, then Enter starts the game; a wipe through the game's own handling with a pocket sword, two bag items past the pocket and 35 coin kept shows 2 lost, 1 kept and the coin, the bag left with the pocket's one; shots kept as `test-results/title-*.png` and `death-card-*.png`. `tests/fall-cost.ts` in check. `title-cover` counts the five buttons now; `menus-focus` reads an icon button by its name.

check green; `title-death`, `title-cover`, `menus-text` green; `menus-focus` green alone, and once red in a batch of four on the pause card's Settings walk (the timing flake Session 361 saw; green before and after on its own).

**Learned**

- A visually hidden label inside the icon button counted as clipped text in `menus-text` at 150%; the button's `aria-label` alone names it for a reader, and the focus test reads that.

**Next**

- Menus 10. The editor reached from the pause menu as well as `?editor` is not built; say if it is wanted.

## 2026-12-05: Session 373, menus 8: the boss bar's phase notches and the Wardstones' count

**What changed**

- Item 8's last part. The boss bar has a notch at each share of health where its boss turns to its next phase, bright ahead and dimmed once the bar has passed it, so a player sees how many phases are left: two on the Warden, the Hollow King, the Gravehand, Grubnose and the Mason (0.6 and 0.3 today), one at half on the slice's Warden (`warden.threePhases` off), none on a crowned guard's bar. The old fixed mark at 50%, the slice's single roar, is gone (it sat in the wrong place for every three-phase boss).
- While the Mason is Bound, its bar reads "The Ossuary Mason" and beside the track stands the Wardstones' icon (a standing stone with a violet rune, drawn in CSS) and how many stand ("×2"), on a dark backing; it goes when the last stone falls. With `look.bossBarIcons` off on the panel, the notches go and the old "Bound: break the Wardstones" words come back.
- `client/src/ui/bossBar.ts` (`bossPhaseMarks`, `wardstonesStanding`) from each boss's own tuning; `RunUi.drawBossMarks` builds the notches when the boss changes and toggles them each frame.
- Gate: `tests/boss-bar.ts` in check (two notches a boss inside the bar, the slice's one, a guard's none, the stones standing counted, the switch); `tests/boss-bar.e2e.ts` draws the Mason's bar Bound with two stones at 1920x1080 and 390x844 (name without the sentence, two notches ahead, "×2"; past 60% the first notch dims), kept as `test-results/boss-bar-1920.png` and `-390.png`.

check green; `boss-bar` green.

Menus 8's builder part is built: the rest rings, telegraph edges, jump icons, weakness icons, the pile's spill, the notches and the stones' count. Not built: the wrong style's "clink with sparks" on an armoured add, which needs a sim event a blade on Iron does not send today.

**Learned**

- The count drawn straight over the scene failed the note's own contrast rule against a bright backdrop; the same dark backing as the track fixed it.

**Next**

- Menus 9: the title and the death card. (local) menus 8 in real fights: the jump icon on the Warden, the rings' icons, the pile's spill, the notches.

## 2026-12-05: Session 372, menus 8 (part): the loot pile's spill

**What changed**

- Item 8's fifth part, Grubnose's "his loot pile pays them: smash it" told without words. When the pile raises a Nest Slinger, the pile flares gold (a ring and a burst of sparks) and fourteen coins arc from it, a little apart, to where the Slinger rises, 0.8 s a coin, 2.2 m high. The horn's own adds, raised in the same tick as the pile, get none: the pile did not pay for them.
- `client/src/render/pileSpill.ts`: `pileSpills` reads it from the events alone (an `enemyRose` Slinger while a pile stands that did not rise with it), so nothing new rides the wire and the sim is untouched. `FxView` flies the coins as sparks on an arc, through the existing spark buffer. `look.pileSpill` on the panel turns it off.
- Gate: `tests/pile-spill.ts` in check drives Grubnose's horn and the pile's refill in the sim: no spill for the horn's Nest, one from the pile to the Nest it raises, none with the switch off.

check green.

**Learned**

- The pile's refill uses `raiseFromEdges` and its `enemyRose` event, the same as the horn's, so the only way to tell who paid is the pile's own rise in the same batch of events.

**Next**

- Menus 8, the rest: the boss bar's phase notches and the Wardstones' count. (local) the spill in a real Grubnose fight; not shot headless.

## 2026-12-05: Session 371, menus 8 (part): the style that hurts an add, over its head

**What changed**

- Item 8's fourth part, the Gravehand's rings told without words ("Iron shrugs off blades, Silver wards the hand: shoot it"). Over each add with a weakness, a small round icon of the style that hurts it, gold-rimmed on a dark disc, above its health bar: a staff with a violet orb over the armoured, a bow with an arrow over the warded. That is the Iron and Silver Rings, and the same rule's other adds alike (the Mason's Mortar Guards and Chanters, the King's Crownbearer, the Warden's Cantor, Grubnose's Nest Slinger and Pot-lid Crew), so an icon never means one thing on one boss and nothing on another. The Bone Ring and every plain enemy carry none. Hidden while the add spawns and once it falls.
- `client/src/render/weaknessIcon.ts`: `weaknessIconFor` (from `weakTo`, only while `bosses.addWeakness` is on) and one shared texture a style; `EnemyView` adds the sprite when the figure is built. `look.weaknessIcons` on the panel turns it off.
- Gate: `tests/weakness-icons.ts` in check (each ring and add its style, none on the Bone Ring or a grunt, none with either switch off); `tests/weakness-icons.e2e.ts` builds the three rings' figures (icon, icon, none) and keeps the icons as `test-results/weakness-icons.png`.

check green; `weakness-icons` green.

**Learned**

- `tests/enemy-draws.ts` builds every enemy figure in Node, so anything a figure draws on a canvas needs a stand-in there; a blank texture keeps the draw counts honest.

**Next**

- Menus 8, the rest: the loot pile's spill, the boss bar's phase notches and the Wardstones' count. The note's "clink with sparks when the wrong style lands" is not built: a blade on Iron sends no event today (only a spell on Silver does, `guarded`), so it waits for a sim event. (local) the icons over the rings in a real Gravehand fight.

## 2026-12-05: Session 370, menus 8 (part): the jump icon on low blows

**What changed**

- Item 8's third part (Michael's A on the lost tellings: show each without words). A blow a jump clears (M1) now carries a jump icon on its telegraph, an arrow up over a wave on a dark disc, riding the growing fill's front edge: one along a cone's line (the Warden's and the Gravehand's sweeps), three round a circle (a Brute's or an Ogre's slam, the Warden's slams, the Gravehand's knuckles, the Mason's enraged shockwave). Every other telegraph has none. The Mason's "jump it" and the Gravehand's "jump them" lines are told on the floor now.
- `lowTelegraph` in `shared/src/sim/roles.ts` names the same blows `shove` tags with `HeroHit.low`; the sim never reads it. `TelegraphView` adds the icons as sprites when a marker is made (one shared texture and material) and moves them with `jumpIconAt` (`telegraphEdges.ts`), which writes into a kept vector, so the update allocates nothing. Shown only while `jump.clearsLow` is on; `look.jumpIcons` on the panel turns it off.
- Gate: `lowTelegraph.test.ts` lists the low blows and the rest, and in the sim a hero in the air clears the Warden's sweep and a Brute's slam that it names; `tests/telegraph-shapes.ts` (in check) puts the icons on the front edge, never nearer the middle than a third of the radius; `tests/jump-icons.e2e.ts` feeds `TelegraphView` a Brute's slam, the Warden's sweep and a Skeleton Warrior's swing (3, 1 and 0 icons) and keeps the icon as `test-results/jump-icon.png`.

check green; `jump-icons` green.

**Learned**

- The Mason's shockwave has no attack of its own: it is its string's last step, enraged, drawn as a circle instead of a cone, so `lowTelegraph` tells it by the shape.

**Next**

- Menus 8, the rest: the Gravehand's rings' style icons, the loot pile's spill, the boss bar's phase notches and the Wardstones' count. (local) the jump icon in a real fight with the Warden.

## 2026-12-05: Session 369, menus 8 (part): the rest room's rings as pictures

**What changed**

- Item 8's second part, the run's one real choice told without words (Michael's A). The words over a ring now start with a picture where the ring has a choice in it: over the gold ring home a house with the bag ("home, keep it all"), over the violet ring deeper stairs down with the bag and a green plus ("more, all of it at stake"). The ring home where a run is won and the arena's exit carry the house too; the village's own ring keeps its dungeon's name alone.
- `ringIcon` (from the ring's `to`) and the icon drawn on the label's canvas in `PortalView.ts`; the label redraws when the ring's destination changes as well as its words. `look.ringIcons` on the panel turns it off.
- Gate: `tests/rest-rings.e2e.ts` draws the three labels as the game does: home and deeper each have their picture and are drawn wider than their words alone, the village's ring is not; the sheet is kept as `test-results/rest-rings.png`.

check green; `rest-rings` green.

**Learned**

- A plus drawn as two filled bars with one stroked reads as a divide sign at 64 px; one closed outline, filled and stroked, reads as a plus.

**Next**

- Menus 8, the rest: the jump icon on low attacks, the Gravehand's rings' style icons, the loot pile's spill, the boss bar's phase notches and the Wardstones' count. (local) the rest room's rings in a real run, and the telegraph edges.

## 2026-12-05: Session 368, menus 8 (part): telegraph edges by kind

**What changed**

- The menus note's builder item 8, its first part (Michael's A on the lost tellings: show each without words). A telegraph's outline now has an edge by its colour as well as the colour itself, so a player who cannot tell orange from red still reads the floor: a strike's edge solid (as before), a heavy's double (two whole rings, one inside the other), a projectile's or charge's dashed (twenty dashes a turn, as long as their gaps), magic's runed (a thin edge with marks and dots inside it). Circles and cones alike, the Hollow King's extra circles too; a ground lane keeps no outline, as before.
- `client/src/render/telegraphEdges.ts` gives each kind's pieces of ring as plain numbers; `TelegraphView` merges them into one geometry per kind and arc, built once, so a telegraph still draws as one fill and one outline. A tell that turns heavy mid wind-up takes the heavy's edge with its colour. `look.telegraphEdges` on the panel turns it back to the plain ring.
- Gate: `tests/telegraph-shapes.ts` in check: each colour its own edge on a circle and a 90 degree cone, the strike one ring, the heavy two, the projectile dashes with gaps, magic a thin edge with runes inside.

check green.

**Learned**

- Synthetic enemies fed to `TelegraphView` in the arena draw, but the chase camera's low angle makes a headless shot of ground marks hard to judge; the edges want a look on the desktop, from above.

**Next**

- Menus 8, the rest: the rest room's two rings marked by icons, the jump icon on low attacks, the Gravehand's rings' style icons, the loot pile's spill, the boss bar's phase notches and the Wardstones' count. (local) the telegraph edges in a real fight.

## 2026-12-05: Session 367, menus 7: phone layouts

**What changed**

- The menus note's builder item 7. At 760 px wide or less the hero screen stacks its body, then the bag, then the chosen item, each the card's full width; the bag's cells share the width four to a row. Before, the bag ran 150 px off a 390 px phone's right edge.
- The Stag on a phone shows one card at a time at the screen's foot with the room above, and a 48 px arrow either side that steps through them as left and right do (`hire-step`); its foot (the tavern line, the strip) is solid, so the HUD's corner no longer shows through under its words.
- The dungeon's corner map on a phone is 140 px (36% of the width) and sits above the hero's block (`bottom: 196px`) instead of over the health bar; the whole floor's map is capped at the window's width less its margins.
- Gate: `tests/menus-phone.e2e.ts` at 390x844: no sideways scroll on the hero screen and every cell inside the card; one Stag card shown, its arrows stepping, Hire on screen; on a floor the corner map, the hero's block, the toasts and the party frames overlap nothing and stay in the window, the whole floor's map too.

check green; `menus-phone`, `hire-click`, `menus-touch`, `bag-pocket`, `bag-mouse` and `menus-text` green.

**Learned**

- The Stag's foot let the HUD show through because its gradient fades to 0.75 at the foot; a solid band behind the words on a phone was enough, the wide layout keeps its gradient.

**Next**

- Menus 8: the dungeon's lost tellings without words, as `decisions.md` answers (Michael's A: show every one). The Stag's camera framing the chosen card's companion is not done; small, for a later pass.

## 2026-12-05: Session 366, menus 6: Wren's menu to its concept art

**What changed**

- The menus note's builder item 6. Key enemies are portraits with their names under (`client/src/ui/enemyPortraits.ts`): a 16x16 head a role (a bare skull for fodder, a hood and bowstring for archers, a shield's rim, a hound's muzzle, a glowing hood for casters, a mitre for leaders, a great helm for elites, a crown for bosses), drawn as SVG in the dungeon type's flesh, bone in the Crypt and green in the Warrens, so the Hollow Crown's eight read as eight faces.
- A locked dungeon shows what opens it: its row has the lock and the number of the dungeon before it struck through, its pane the lock, an arrow and that dungeon's number and name crossed out, in place of "Clear ... to open this one."; its Open Portal is drawn locked and disabled.
- The Random tab is drawn locked before the Portal's third tier (a padlock and III on the tab) and E, RB or a click no longer choose it, so the old paragraph saying when it opens is gone. The tab keys are glyphs on the tabs themselves (Q on Story, E on Random, LB and RB on a pad), and the strip keeps only Choose and Back.
- Open Portal (Reshape on the Random tab) moved out of the scrolling pane to the card's foot with the strip, sticky, so on a phone it is always on screen; its key glyph follows the device.
- Two story blurbs cut to fit two lines at 1920x1080 (the Old Cellar, the Saltmarsh Warrens).
- Gates: `tests/wren-menu.e2e.ts` (portraits for every key enemy, the locked row and pane, the locked tab neither E nor a click opens, no block over two lines on any story pane, the tab opening at tier III, Open Portal on screen at 390x844 for a first and a fourth dungeon); `tests/enemy-portraits.ts` in check.

check green, test:net green; `wren-menu`, `menus-touch`, `keeper-words`, `menus-text`, `padmenus` and the smoke test's Wren menu green.

**Learned**

- Playwright will not click a button with `aria-disabled`, even to prove a click does nothing: the locked tab's test clicks with `force`.

**Next**

- Menus 7: phone layouts (the hero screen's bag and body full width, the Stag a card at a time, the HUD's map off the bars). (local) `05-portal-menu` beside `docs/art/look/01` with `tests/menus-shots.ts` on the desktop.

## 2026-12-05: Session 365, menus 5: keeper words to one line

**What changed**

- The menus note's builder item 5. A keeper's card opens with one line in their voice: the four villagers' lines cut to one short sentence each (`village.ts`: "The ring opens on the deep places. Stand in it together.", Aldous, Marta and Fenn alike), a plot's "The Tavern will stand here.", and a note from just now (a tier built) in its place. The tier sentence, the price sentence and "the ring opens on ..." are gone from the line; where the portal opens is now the Portal choice's "Now: ...". The champion-refund sentence stays only while the player has champion points spent, as five words after Wren's line, until the progression removal takes the points.
- Each choice is a picture (`client/src/ui/choiceIcons.ts`: the portal's ring, coins, a companion, a chest, a hammer, a door, an arrow back) and a word or three: Portal, Shop, Hire (its coin as an icon), Stash, Build (Tier I of IV), Leave; on the path, Build tier II and Back. A blocked choice keeps its lock and a two- or three-word reason ("From tier II", "In your own village").
- The tier path is a row a tier (tier, what it gives, its price as icons), so what a tier gives reads on one or two lines where the 110 px columns wrapped it to five.
- The Stag's kit lines cut to a few words ("Closes in and guards."); the store's rows show an item's first two parts (kind and tier, then its armour or damage), the whole line staying on the hero screen, and their price as a coin icon and the number.
- Gate: `tests/keeper-words.e2e.ts` at 1920x1080 opens each keeper's card, its tier path and its menu (the store, the Stag, the stash) and `longText` (`tests/keeperWords.ts`) finds no block of words over two lines; every card choice has its picture. Wren's portal menu is left out of the check: its story blurbs run three lines, and menus 6 redraws that menu to its concept art. `smoke.e2e.ts` reads "Build tier II" and the Portal choice's "a new dungeon".

check green; `keeper-words`, the smoke tests, `menus-text`, `menus-touch`, `padmenus`, `hire-click`, `menus-costs`, `gear-arrows` and `menus-focus` green (24 in all).

**Learned**

- Counting a block's lines from its text's boxes needs only block-level elements: a flex column of short words (the store's Sell, 6, coin) read as three lines, and a coin icon made it one.

**Next**

- Menus 6: Wren's menu to its concept art (portraits of key enemies, a locked dungeon showing what opens it, Random locked until tier III, Open Portal pinned on a phone), and her story blurbs to two lines. The card's short icon does not shake on a refused press yet (the note's menus 4 wording); small, for a later pass.

## 2026-12-05: Session 364, menus 4: better or worse as an arrow, rarity as a gem

**What changed**

- The menus note's builder item 4, finished. `client/src/ui/gearCompare.ts`: `compareToWorn` sets an item against what is worn in its slot, tier deciding (bronze under steel) and rarity breaking a tie; an empty slot is always bettered; a weapon of another style, or an off-hand of another kind, is another way to fight and gets no arrow; what is worn gets none.
- An up arrow (green, pointing up) or a down arrow (ember, pointing down) in the top left of every item's cell in the bag on the hero screen (against whoever's gear the subtab shows), on the store's shelf and in its bag, and in the bag and the stash at Marta's; a rare's violet diamond gem in the top right, on worn cells too, beside the border's colour. The gem steps down under a carried find's mark.
- Gates: `tests/gear-arrows.e2e.ts` wears a bronze sword and finds the steel sword's up arrow in the hero screen's bag, on the store's shelf and (against a worn steel one, the bronze's down arrow) at the stash, with the rare's gem; `tests/gear-compare.ts` in check.

check green; `gear-arrows`, `bag-pocket`, `bag-mouse`, `hire-click` and `menus-costs` green.

**Learned**

- `entryOf` falls back to a bronze sword for an id it does not know, so a test that names a wrong id passes for the wrong reason: the new check asserts its ids are in the catalogue first.

**Next**

- Menus 5: keeper words to one line (each card one line in the keeper's voice, each choice an icon and two or three words). Desktop: the arrows and costs beside `docs/screenshots/menus/` with `tests/menus-shots.ts`.

## 2026-12-05: Session 363, menus 4 (part): costs as icons

**What changed**

- The menus note's builder item 4, its costs half. `client/src/ui/costIcons.ts`: lumber, stone and coin as small drawn icons, and `costRow` writing a price as icons with have over need, each short one in ember and each met one in green, a resource the price does not ask for left out.
- The keeper card: the tier path's Confirm shows its price as that row in place of "20 lumber, 10 stone, 50 coin", and when the village is short it is locked with a lock icon and no "You need ..." sentence; F, A or a click on it plays the new `Sfx.refuse` (a low falling double knock) and does nothing. Each tier on the path shows its price as icons, the next one have over need, in place of the "Short:" line. A choice blocked for another reason (only the host builds) keeps its lock and its words.
- The village map: the next tier's price as the same row behind a lock when short, and the stock line as three icons with their counts in place of its sentence.
- Gates: `tests/smoke.e2e.ts`'s keeper test now finds, in a new village, the lock, the short lumber icon and no reason sentence on Confirm, and a press that only plays the refusal (no ceremony, still tier I); `tests/menus-costs.e2e.ts` finds the map's lock and short icon; `tests/cost-icons.ts` in check.

check green; `menus-costs`, the two smoke keeper tests, `menus-text` and `menus-touch` green.

**Learned**

- The smoke test's ceremony waited for the reason sentence to clear as its sign that free building had reached the page; with no sentence the sign is the `blocked` class, which a locked choice still carries.

**Next**

- Menus 4, the rest: the up and down arrow (shape and colour) on items against what is worn, in the bag, the store and the stash, and rarity as a gem shape as well as the border. Gate: a steel sword shows an up arrow beside a worn bronze one, everywhere it appears.

## 2026-12-05: Session 362, menus 3: the Text size setting

**What changed**

- The menus note's builder item 3, finished. Settings has a **Text size** row (100, 125, 150%), kept with the other settings in the browser. `applyTextSize` sets `--text-scale` on the page; the body is drawn at that `zoom` and the world's canvas (`#app > canvas`) takes it back, so every menu and the HUD grow and the scene stays as it was.
- A viewport unit is not zoomed, so under a body at 150% `88vh` was 1.3 windows tall and the store and pause cards ran off the top and bottom. Every `vw` and `vh` in `style.css` and `theme.css` (outside media queries) is now `--vw` and `--vh`, the window's hundredth in the zoomed body's own pixels.
- The village map's building names and tiers at 2.5 of the map's units, 14 px or more on a phone at 150%.
- `tests/menus-text.e2e.ts` runs each size at 100% and 150%; at 150% on 1920x1080 `clippedText` (in `tests/smallText.ts`) lists any visible text outside the window that no scrolling box can bring in, and finds none on any screen.

check green; `menus-text` (four), `menus-touch`, `bag-pocket`, `hire-click`, `title-cover` and `smoke` green.

**Learned**

- CSS `zoom` on the body is the cheapest whole-page text size: layout, hit tests and clicks follow it, and the one canvas that must not grow is taken back by its own zoom. Its catch is the viewport units, which stay the window's.

**Next**

- Menus 4: costs and better-or-worse as icons. `tests/menus-shots.ts` on the desktop could take the small-text check as well. `menus-focus` walks only two of Settings' controls on the title here (with or without Sessions 361 and 362): for a look.

## 2026-12-05: Session 361, menus 3 (part): the 14 px floor

**What changed**

- The menus note's builder item 3, its first half. Every CSS rule a player reads that set text under 14 px comes up to 14 (73 rules across `style.css` and `theme.css`: gear slot names and carried counts from 8, store cells and portal rewards from 9, the HUD's ability names, health numbers and party frames from 10 and 11, keeper tiers and feet, the title's foot, settings rows, the hero screen's tabs from 12 and 13), key glyphs' letters to 12. A bare `<small>` no longer shrinks under 14 (`max(14px, 0.85em)`), which took Wren's level ranges, the store's "coin", the Stag's kit lines and the map's "(40 more)" to 11.7. The village map's building names (SVG, in the map's units) up from 1.5 to 2.2, 14 px on a phone.
- Left under on purpose: the debug panel, and the Talents and Champion tabs, Flow and Focus, which the progression note removes whole.
- At 14 px a long item name is a bag cell wide: the cell's name is a little tighter and ends in an ellipsis past that (the full name is in the panel beside it); the store's item cell is 64 px wide, as the bag's is.
- `tests/smallText.ts`: lists every visible piece of page text under the floor (14, or 12 inside a key glyph), sized on screen (an SVG's text by its scale, `zoom` counted for the Text size setting to come). `tests/menus-text.e2e.ts`, the gate: the title, the village HUD, the hero screen, each keeper's card and menu, the village map, the pause card, Settings, Controls and a floor's HUD list none, at 1920x1080 and 390x844.

check green; `menus-text`, `menus-touch` and `bag-pocket` green. `menus-focus` fails at "title settings: down moves through the controls" (2 where it wants more than 3), with this change stashed too, so it is not this change; for the next run to look at.

**Learned**

- The 16 rules the note counted were the ones under 12; with everything under 14 it is 73, most of them 12 and 13.
- A `<small>` with no rule of its own is the browser's `smaller`, 0.83 of its parent: 14 px text under it drew at 11.7, and no CSS search finds it.

**Next**

- Menus 3, the rest: the Text size setting (100, 125, 150%) scaling the menus and the HUD, the check run at 150% too, and no menu clipped at 150% on 1920x1080; `tests/menus-shots.ts` taking the same check on the desktop. Then why `menus-focus` walks only two of Settings' controls on the title.

## 2026-12-05: Session 360, menus 2: one focus style, and focus on open

**What changed**

- The menus note's builder item 2. One focus style at the end of `theme.css`: a gold rim (2 px outline) and a violet fill (`--focus-fill`) on every button, input, select and text field with the page's focus, and on the game's own cursor (`.chosen` keeper choices, store rows, cells, Wren's rows, the Stag's cards). `.menu-btn:focus-visible` no longer takes the outline away.
- `client/src/ui/menuFocus.ts`: `MenuFocus` walks a screen of plain buttons by keys and a pad, which the title and the pause card never had (the game takes Tab and the arrows, so the page's focus never moved): up and down (W and S, the arrows, the stick, the d-pad) step through what is reachable, left and right step a slider, F or A presses what is focused; in a text field up and down still leave it.
- Focus on open: the title on Play, the pause card on Resume, Settings and Controls (on the title and in the pause drawer) on their first control. The pause card's F or A presses what is focused (Resume, unless walked elsewhere); Esc and Start still resume. A slider or a checkbox is no longer a typing field to the keyboard source, so the game's keys walk past it.
- `tests/menus-focus.e2e.ts`, the gate: the title opens on Play and the pause card on Resume, each in the style; walking each and their Settings by the arrows and F lands on one element at a time, each with the gold rim and (but a slider or checkbox) the violet fill.

check green (890 and the checks); `menus-focus`, `menus-touch`, `padmenus`, `title-cover`, `smoke`, `shift-ctrl`, `sprint-tap` and `loading` green.

**Learned**

- Playwright's `keyboard.press` is down and up inside one frame, and the game reads the arrows as held keys once a frame, so a press can fall between frames; the test holds each key 50 ms, as a finger does.
- The keyboard source treated every input as a typing field, so a focused slider swallowed every key: the reason Settings could never be walked by keys.

**Next**

- Menus 3: text size and the 14 px floor (a Text size setting at 100, 125 and 150%, and a check in `tests/menus-shots.ts` listing any visible text under 14 px).

## 2026-12-05: Session 359, menus 1: the strip on the map, the hero screen, the pause card and the end cards

**What changed**

- The menus note's builder item 1, finished. The prompt strip in place of the key sentences on the village map (Choose, Back), the hero screen (on the bag and body: Choose, Lift or Put down, Wear or Take off or Put on a henchman, Drop, Runes, Back or Put back, only where each does something at the space chosen), the pause card (Resume: Esc on keys, Start on a pad) and the run's summary (Carry on). The end card's Return to the village and the talk prompt show the device's glyph for interact (F, A or ✕) in place of "F or Space (or A)".
- `PromptStrip` keeps its buttons when a redraw changes nothing, so a screen that sets its prompts on every render (the hero screen) never swaps a button out between a press and its release.
- `tests/menus-touch.e2e.ts` (renamed from Session 358's `prompt-strips`) is the note's gate at 390x844: Wren, the store, the Stag, the stash, the village map, the hero screen, the pause card and the run's summary each show a strip, no sentence of keys, and close on a tap of their Back (Resume, Carry on) where it is drawn; a PlayStation pad's press makes Hire ✕, a key makes it F again; the talk prompt shows F's glyph. `smoke.e2e.ts`'s controls test reads the talk prompt's glyph where it read "Space".

check green (890 and the checks); `menus-touch`, `smoke`, `sounds`, `padmenus`, `bag-mouse`, `bag-pocket` and `hire-click` green.

**Learned**

- A tap on a phone never meets the pointer lock, but a test's click does: the run's summary opens with the pointer still locked from play, so its test lets the pointer go first (a desktop player closes it with F, as before).

**Next**

- Left with sentences of keys, on purpose: the Talents and Champion tabs (the progression note's removal takes them whole), and the HUD's in-play lines ("I for gear", "M for the map", the potion toast, the revive prompt), which are prompts, not menus. Menus 2 next: one focus style and focus on open.

## 2026-12-05: Session 358, menus 1 (part): the strip follows the pad, on Wren, the store, the Stag and the stash

**What changed**

- The menus note's builder item 1, continued. The strips follow the last device: a key or a mouse press sets the keyboard's glyphs (`KeyboardMouseSource`), a pad's button press the pad's (`GamepadSource`), read from its id by `padDevice` (Sony's vendor 054c, or a DualShock or DualSense by name, is PlayStation; any other pad names its buttons as the standard mapping does, Xbox's).
- The strip in place of the key sentences on Keeper Wren's menu (Story or random, Choose, Open, Back), Aldous's store (Choose, Shelf or bag, Buy or sell, Back), the Rusted Stag (Choose, Hire, Let go, Back) and Marta's stash (Choose, Lift or put, Wear, Send across, Back). Each screen's `onBack` closes it as Esc, Tab or B does (Game's `closeStore`, `closeMenu`, and new `closeHire` and `backBank`, a lifted item going back first). The sentences left in their feet keep only what is not a key (new stock each day; a wipe takes the bag but the pocket).
- On a phone the strip keeps to the foot of a scrolling card (`.equip-card > .prompt-strip`, sticky) and of the Stag's board (`.hire-strip`), so Back is on screen without scrolling.
- `tests/prompt-strips.e2e.ts` at 390x844: each of the four opens with its strip and no sentence of keys, Back is 48 px and on screen, a click where it is drawn closes it; a PlayStation pad's press turns Hire's glyph to ✕ and a key turns it back to F. `tests/prompt-strip.ts`: `padDevice` for a DualSense, a DualShock, an Xbox pad and another pad.

check green (890 and the checks); the new e2e, `hire-click`, `padmenus` and `bag-pocket` green.

**Learned**

- An Xbox pad's id is "Xbox Wireless Controller", so "wireless controller" alone cannot name Sony's; its vendor does.
- A click in a test only reaches a menu once the pointer is let go: a menu opened directly while the pointer is locked sends the click to the canvas as an attack. The test opens the menus the way a keeper's card does.

**Next**

- Menus 1, the rest: the strip on the village map, the hero screen, the pause card and the death card in place of their key sentences, the talk prompt's glyph, and `tests/menus-touch.e2e.ts` covering every menu at 390x844 (this session's e2e covers four).

## 2026-12-05: Session 357, menus 1 (part): the prompt strip, on the keeper card

**What changed**

- The menus note's builder item 1, its component: `client/src/ui/prompts.ts`. `promptGlyph` names an action by its binding in `bindings.ts` for the device (the first key past the mouse on a keyboard; the pad's button as an Xbox or a PlayStation pad names it), and `PromptStrip` draws a row of prompts, each a glyph and a word in a 48 px button that runs its action on a click or a tap (a prompt with no action is a label). `setPromptDevice` redraws every strip when the device changes. Styles in `theme.css` (`.prompt-strip`).
- The keeper card's foot is the strip in place of "Up and down to choose · F or A · Esc or B to leave": Choose (↑↓), Take (F), Back (Esc), each tappable but Choose.
- `tests/prompt-strip.ts` in `npm run check`: the glyphs for keys, Xbox and PlayStation, Back as Esc on keys and B on a pad.

check green (890 and the checks).

**Learned**

- A card's Back is `menuBack` (Esc, and B on a pad), not `dodge`, though the card takes a pad's B through `dodge`: the strip names the action a player reads, not the one the code listens for.

**Next**

- Menus 1, the rest: input calls `setPromptDevice` on a key or a pad press (so the glyphs follow the last device), the strip on Wren's menu, the store, the Stag, the stash, the village map, the hero screen, the pause card and the death card in place of their key sentences, the talk prompt's glyph, and `tests/menus-touch.e2e.ts` (a tap on Back closes every menu at 390x844).

## 2026-12-05: Session 356, the look 6: the skyline

**What changed**

- The look note's item 6: `client/src/render/Skyline.ts`, over the wall from the square: hills in two violet bands round the village (96 m and 128 m out, skylines of summed waves), the castle on its crag north-west past the shrine (rock, a keep, five towers with roofs, eight lit windows, one geometry in vertex colours), the blood moon low and large to the north-east, and a flight of six birds wheeling over the square's north. Five meshes, five draws: unshadowed, out of the fog, writing no depth, ordered after the sky's dome and before everything else, so the square always draws over them. Each frame they take the day's horizon colour as haze (the far band most), the castle goes from a hazed silhouette to lit windows and the moon rises out of the afternoon as the village's day turns. Under `look.skyline`. Built by `VillageView`, so the dungeon never has it.
- `tests/village-signs.ts`: five draws or fewer, none shadowed or fogged or writing depth, all past the wood beyond the palisade, the moon behind the far hills, none in the afternoon and full by night, the castle brighter by night.

check green (890 and the checks). Headless shots (software GL) from the square looking north at the wall clock's dusk: the castle with its windows over the Storehouse's roofs, the moon behind the store, the hills between, no page errors.

**Learned**

- A scratch Playwright script that imports `tuning.ts` by `/@fs/` path gets a second copy of the module, so its `dayHold` never reaches the game; `tests/look-shots.ts` only edits tuning through the session's `tune` message for the server's values. The day's colours were checked in Node instead.

**Next**

- The look note's item 7 is **(Michael)**: the shots retaken beside the art and an evening in the village. Left (local) across items 5 and 6: `04-square-new`, `04-square-built` and `07-beyond` beside `04`, `07` and `08`, and `look-cost` on the desktop's GPU. With that the look 1 to 6 item's builder part is done; next on the list is Menus 1 to 10, the prompt strip first.

## 2026-12-05: Session 355, the look 5 (part): the village's loose still meshes joined

**What changed**

- The look note's item 5, "the village's static props merged": `joinLoose` (`render/merge.ts`) takes the loose meshes straight under the village's group and joins them a material at a time, the square's and the far-off interiors' in two holders so a join never spans both and the camera still culls each. Groups (buildings, figures, the furniture by tier) keep their parts; anything shown, hidden or moved on its own (the palisade, the interiors' shells, the fountain's water, every tier mark and plot) is kept out. Under `look.villageMerge`.
- `tests/village-signs.ts`: two loose boxes of one material become one; a kept mesh and a group's parts stay; a far one never joins the square's.

check green (890 and the checks). Measured headless (software GL, the camera at the hero's start, both passes, a 30-frame mean): the bare village 741 draw calls a frame unjoined, 694 joined; the full village (tier IV everywhere, the furniture, the wall and the crowd) 943 unjoined, 897 joined; visible meshes 959 to 849 bare. A shot before and after is the same picture.

**Learned**

- The loose meshes are few wins: most of the village's ~700 calls are its own materials, one made per piece (a new `MeshStandardMaterial` for a colour), so a join by material finds little to join. The built village still costs about 200 calls over the bare one, the gate's bar (no slower than bare) not yet met on calls.

**Next**

- The look 5's cost, if the desktop's `look-cost` shows the built village slower than the bare one: share the village's materials by colour (one per colour, as `IRON()` might be), and join the furniture of a building's tier into one group a tier rather than one a piece. Then `04-square-new` and `04-square-built` beside `04` and `look-cost` on the desktop's GPU (local).

## 2026-12-05: Session 354, the look 5 (part): the cheap villager figure and the square's people

**What changed**

- The look note's item 5, the people: `client/src/render/crowd.ts`, a cheap figure, one mesh in one shared vertex-coloured material (legs, tunic, arms, hands, an apron for a seller or a hand, head and hair merged once per dress and cached) with the enemies' soft blob under it and no shadow of its own, so two draws a villager. Each walks a short beat (`beatAt`: 1.1 m/s, a 2.5 s pause at each end, turning back) or stands at one point with a slow breath and a glance about; a stride is a bob and a roll.
- `CROWD`, by building and tier, shown from its tier up with the furniture: a seller behind each of the store's stalls (II, III) and a carter at its cart (IV); a drinker at each of the Tavern's tables (II, III) and two either side of its door (IV); the Storehouse's hired hand walking its barrels (III) and a carter (IV); an acolyte sweeping the shrine's path (III) and a child running past the fountain (IV). Eleven in all at a full village. Under a new switch, `look.villageCrowd`. The blob's geometry and material are exported from `EnemyView` so the crowd shares them.
- `tests/village-signs.ts`: each dress one geometry with vertex colours under 2 m, one material for all; every beat's path clear of the buildings, the fountain, the ring's steps, the trees, the lamps and braziers and every piece of furniture (by its own footprint, turned); someone at every building; a walker walks, stands and keeps to its beat.

check green (890 and the checks). A headless shot (software GL) of a tier IV square: the drinker by the Tavern's table and the child by the fountain, no page errors.

**Learned**

- A seller stands inside a stall's round footprint, so furniture is checked by its turned rectangle, not a circle.

**Next**

- The look 5, the rest: the village's static props and trees merged as the floor's are (`freezeStatic`, `merge.ts`), which the note counts on to pay for the crowd. Then `04-square-new` and `04-square-built` beside `04` and `look-cost` on the desktop's GPU (local): the built village with its crowd no slower than the bare one (94 to 96 fps).

## 2026-12-05: Session 353, the look 5 (part): the stone wall and its gatehouse at IV

**What changed**

- The look note's item 5, "every building at IV": the palisade rebuilt as a stone wall. Built once on the palisade's line and hidden; when every building stands at IV (`stoneWallUp`, `WALL_TIER`) it shows and the palisade's posts, tips and rails go. Fieldstone runs with merlons along the top (one instanced mesh), and astride the south path a gatehouse: two square towers with corner merlons, a stone lintel, shut plank doors with iron bands, the order's violet banners on the towers' faces to the square (`GATEHOUSE`). Under `look.villageFills`; dressing only, the sim's wall is unchanged.
- `tests/village-signs.ts`: the wall waits for every building at IV (one at III keeps the palisade); the towers stand clear of the south path and behind the banner poles where it meets the wall.

check green (890 and the checks). A headless shot (software GL) at dusk from the square looking south: the wall, its merlons and the gatehouse, no page errors.

**Learned**

- The south path's banner poles at 2.8 m either side fix how close the gatehouse can stand: towers at 2.9 m leave the path 4 m of doorway.

**Next**

- The look 5, the rest: the cheap villager figure (one mesh, one material, a blob, a beat to walk) and the people it brings (the store's sellers, the Tavern's drinkers, the Storehouse's hand), then the village's static props merged. `04-square-built` beside `04` and `look-cost` (local) at the end.

## 2026-12-05: Session 352, the look 5 (part): the shrine's braziers and violet lanterns

**What changed**

- The look note's item 5, the shrine's row: a fire brazier on a fieldstone plinth either side of its path at tier II (burning the hearth's orange, swayed with the ring's violet pair), violet lanterns on posts along the path at III (by the shrine's front) and IV (toward the fountain), lit with the windows as the day darkens (`SQUARE_FILL`, kinds `brazier` and `violetLantern`). Under `look.villageFills`. The note gives III the statue on the fountain, which has stood there since look 4 (Session 348), so III takes the first lanterns.
- `tests/village-signs.ts`: the shrine gains something at II, III and IV; its pieces clear of the paths, the ring's steps and braziers, the shrine's pillars and each other (16 pieces).

check green (890 and the checks). A headless shot (software GL) of a tier IV village at dusk from the square: the two orange fires and the violet lanterns either side of the shrine's path, no page errors.

**Learned**

- tsx's `__name` helper breaks `page.evaluate` of a callback holding a named arrow function; a scratch shot script needs its inner helpers unnamed or built as strings.

**Next**

- The look 5, the rest: the stone wall with a gatehouse and banners when every building is at IV; then the cheap villager figure and the people (the store's sellers, the Tavern's drinkers, the Storehouse's hand). `04-square-built` beside `04` and `look-cost` (local) at the end.

## 2026-12-05: Session 351, the look 5 (part): the Storehouse's barrels, sacks and cart

**What changed**

- The look note's item 5, the Storehouse's row: barrels stood together, one on another, with grain sacks slumped against them, by its door at tier II, a second stack across its path at III, a hand cart at IV (`SQUARE_FILL`, kind `barrels`, the store's cart again), shown from their tier up. Under `look.villageFills`. The row's hired hand waits for the cheap villager figure.
- `tests/village-signs.ts`: the Storehouse gains something at II, III and IV; ten pieces clear of everything on the square and each other.

check green (890 and the checks). A headless shot (software GL) of a tier IV Storehouse at night.

**Learned**

- At the day's night key the square's furniture is silhouette against lit windows, which is the boards' look; the afternoon shows its colour.

**Next**

- The look 5, the rest: the shrine's braziers and violet lanterns along the path, the stone wall at every IV; then the cheap villager figure and the people (the store's sellers, the Tavern's drinkers, the Storehouse's hand). `04-square-built` beside `04` and `look-cost` (local) at the end.

## 2026-12-05: Session 350, the look 5 (part): the Tavern's tables and kegs

**What changed**

- The look note's item 5, the Tavern's row, its furniture: a trestle table with a bench either side and tankards on it outside the Rusted Stag at tier II, a second at III, two kegs on a rack and one on end by its door at IV (`SQUARE_FILL`, kinds `table` and `kegs`), shown from their tier up as the store's are. Under `look.villageFills`. The row's drinkers, lit upper floor and crowd wait for the cheap villager figure and the evening's music.
- `tests/village-signs.ts`: the Tavern gains something at II, III and IV; the seven pieces clear of everything on the square and each other.

check green (890 and the checks). A headless shot (software GL) of a tier IV Tavern at night.

**Learned**

- Nothing new: a row is a few table entries and a kind's build, and the one check places it.

**Next**

- The look 5, the rest: the Storehouse's barrels, sacks and cart, the shrine's braziers and violet lanterns, the stone wall at every IV; then the cheap villager figure and the people. `04-square-built` beside `04` and `look-cost` (local) at the end.

## 2026-12-05: Session 349, the look 5 (part): the store's square fills by tier

**What changed**

- The look note's item 5, its first row: "Store II to IV: a stall, then a second with an awning, then a cart and crates". At tier II a trestle stall under plain canvas stands on the square before the General Store, its counter heaped with apples, bread and gourds; at III a second under the store's red and cream stripes, a crate beside it; at IV a hand cart of sacks with its shafts down, and crates stacked by it. Where each stands and how big is `SQUARE_FILL` (`render/signs.ts`); `showTier` shows a piece from its tier up, so a build's reveal brings it with the pennant. Each piece joined a material at a time. Behind `look.villageFills` (on; read when the village is built). The row's sellers wait for the note's cheap villager figure.
- The fountain's falling water darker and fainter: at dusk the paler sheet read as a white bell.
- `tests/village-signs.ts`: every piece clear of the paths' earth, the buildings, the fountain, the ring's steps, the braziers and lamp posts, the trees, the palisade and each other; the store gains something at II, III and IV.

check green (890 and the checks). A headless shot (software GL) of a tier IV store at dusk.

**Learned**

- The square's furniture is laid out from the village's def in a pure table, so one check walks every piece against everything else on the square as the rows grow.

**Next**

- The look 5, the rest, a row a session: the Tavern's tables and benches, its lit upper floor, the Storehouse's barrels and sacks and its cart, the shrine's braziers and violet lanterns, the stone wall at every IV; then the cheap villager figure and the people. `04-square-built` beside `04` and `look-cost` (local) at the end.

## 2026-12-05: Session 348, the look 4 (part): the fountain and its statue

**What changed**

- The look note's item 4, its last line: "the well becomes a fountain with a statue at the square's middle (04)". On the well's own footprint (its collider unchanged), a round fieldstone basin of water with a carved rim; a column rising from it to a bowl; on the bowl a warden in stone, cloaked, a shield at her side and a sword held up; water falling from the bowl's lip into the basin, a pale sheet that shimmers each frame. The statue, column and rim fade between the camera and the hero, as the well's roof did (collider "well"). The stone is joined a material at a time. Behind `look.fountain` (on; read when the village is built); off, the well.
- `tests/village-signs.ts`: the basin covers the well's collider and reaches no more than a hand's breadth past where the collider stops a hero.

check green (890 and the checks). Headless shots (software GL) of the square at dusk: the warden over the water with the shrine and its violet braziers behind.

**Learned**

- A cone of falling water drawn at half opacity reads as a stone bell at dusk; a third, narrowing to the basin, reads as water.

**Next**

- The look 4's builder part is done; left **(local)**: `06-portal` beside `06` on the desktop, and the playtest's question (a new player finds the store, the Tavern and the ring without reading). Then the look 5, a village that fills as it grows.

## 2026-12-05: Session 347, the look 4 (part): the ring on steps between braziers

**What changed**

- The look note's item 4, its third line: "the portal on steps: a standing stone ring on a stepped platform, braziers either side, as 06; the ring itself stays where it is and the same size, so nothing in the sim changes". The village's ring now sits on a round fieldstone dais with a stone kerb at its edge and a lower step round it (a hand's height in all, so a hero standing on it still meets the ground the sim walks, and the ring's glow still lies on top), and a brazier on a stone plinth either side of it across the square, burning the portal's violet, its flame swaying and its embers rising with the village's (`fireSources`). The stone joined a material at a time; nothing casts a light of its own. Behind `look.ringDais` (on; read when the village is built). The standing stones themselves stay the shrine's two with their crystals: a ring of stones round the portal would stand where the party walks and the sim has no colliders for them.
- `tests/village-signs.ts`: the braziers (`daisBraziers`, pure) stand off the dais, clear of the shrine's path, its two stones and the trees.

check green (890 and the checks). A headless shot (software GL) of the ring from the store's side: the dais, the two violet fires, the shrine's banners and its ring sign behind.

**Learned**

- `mergeRigidParts` replaces any group of two or more like parts with a new mesh, so a part the view animates afterwards (a flame) goes in its keep set or its handle goes stale.

**Next**

- The look 4, the rest: the well as a fountain with a statue. Then `06-portal` beside `06` (local), and the playtest's question whether a new player finds the store, the Tavern and the ring without reading (Michael).

## 2026-12-05: Session 346, the look 4 (part): lanterns and banners

**What changed**

- The look note's item 4, its second line: "lanterns by each door and on posts along the path, banners on the shrine and the wall". A lantern either side of each shop's door on an iron bracket; lanterns on posts round the square's rim wherever no path leaves it and down the south path to the wall (`lampPosts` in `render/signs.ts`, pure, three posts on today's village); the order's violet banners with the gold star, ragged at the hem, either side of the shrine's door and on two poles where the south path meets the wall. The lanterns' glass is one material lit with the windows as the day turns to dusk and night; nothing casts a light of its own (the note's rule). All of it built apart and joined a material at a time (`mergeRigidParts`), so it draws in about five calls. Behind `look.squareLamps` (on; read when the village is built).
- `tests/village-signs.ts`: the posts stand round the rim and down the south path, none on a path's earth, in a building, the well or a tree, all inside the palisade.

check green (890 and the checks). Headless shots (software GL) of the square and the south path.

**Learned**

- The figures' `mergeRigidParts` joins any group of still meshes a material at a time, so the village's new furniture can be built as plainly as a prop and still cost a handful of draws.

**Next**

- The look 4, the rest: the ring on steps between braziers, and the well as a fountain with a statue. Then `06-portal` beside `06` (local).

## 2026-12-05: Session 345, the look 4 (part): hanging signs

**What changed**

- The look note's item 4, its first line: "hanging signs with an icon over each door (a sack for the store, a mug for the Tavern, a chest for the Storehouse, the ring for the shrine) ... the tier as studs on the sign rather than a numeral". Each building has a board on an iron arm beside its door, hung on two chains and half-turned to the square, so it reads from the square and along the street: a grain sack, a tankard with its foam, an iron-banded strongbox with a gold lock, the violet ring, each on dark wood with a gold stud for each tier along its foot (`render/signs.ts`, a 32-pixel DataTexture). The board over the door names the building alone; the Tavern's stag board and the Storehouse's gold coin give their places to the mug and the chest. Placed where each front has room: past the end of the store's awning, beside the Storehouse's door, where the stag hung, beside the shrine's arch. Behind `look.hangingSigns` (on; read when the village is built); off, the numerals, the stag and the coin as before.
- A few boxes and a plane a building: within noise.
- `tests/village-signs.ts` (in check): four icons, four different shapes, each big enough to read; one to four studs, apart, on the foot.

check green (890 and the checks). Headless shots (software GL) of the square: the sack and the mug read across it.

**Learned**

- A sign set square across a face is invisible to the camera, which looks at fronts from the square: half-turned, it reads from both ways.

**Next**

- The look 4, the rest: lanterns by the doors and along the path, banners on the shrine and the wall; the ring on steps between braziers; the well as a fountain with a statue. Then `06-portal` beside `06` (local).

## 2026-12-05: Session 344, the look 3 (part): armour over the class figure, slot by slot

**What changed**

- The look note's item 3, the rest of its builder part: armour is drawn over the hero's class figure slot by slot, not over the plain tunic, trousers and shoes. `dress(p, look, base)` takes a class figure built fresh for it (the knight, ranger or sorceress by the style in hand, the rogue for daggers or knives) and keeps its part wherever a slot is empty: its head (the knight's great helm, still off in the village), its chest and sleeves, its cape (over a worn body too; a worn cape replaces it), its legs and robe, its feet; what goes unused is freed. A knight in a steel platebody alone keeps his helm, blue cape and greaves; a jerkin over daggers is the rogue's hood and cape round it; a robe top on a staff is the sorceress's hair and cape. A style swapped with the same look worn rebuilds round the new class. Every slot worn draws as before. Behind `look.armourOverClass` (on; read when a hero's look changes); off, the plain clothes.
- Draws, scene plus shadow: a platebody alone 39, a jerkin and daggers 31, a platebody on a staff 28; a robed hero with no cape gains the sorceress's (52 to 54); everything else unchanged.
- `tests/hero-draws.ts`: three new figures through the merged-and-apart checks; the knight's helm, cape and greaves round a platebody and no plain head; the rogue round a jerkin; the sorceress after a swap to the staff; nothing of the figure under a full set; the switch off keeps the plain clothes.

check green (890 and the checks). A headless shot (software GL) of five partly armoured heroes.

**Learned**

- A skinned limb draws with a material of its own (`merge.ts`, `sourceMaterial`), and finished materials have their colour scaled: a check of what a figure shows asks for the source material, never a colour.

**Next**

- The look 3's builder part is done; left **(local)**: the gate's four side by side beside the cover. Then the look 4, the square's furniture.

## 2026-12-05: Session 343, the look 3 (part): the keepers dressed for their trades

**What changed**

- The look note's keepers: "Aldous, Fenn, Marta ... dressed for their trade". Each is the heroes' body in clothes of their own (`buildTradesman` in `outfits.ts`), holding nothing, where they stood as a bare-headed knight or ranger with a sword or bow. Aldous the storekeeper: a linen shirt, a green waistcoat with gold buttons, a canvas apron to the knee, a purse at his belt, a grey fringe round a bald crown and a short grey beard. Old Fenn the innkeeper: broad in the middle, sleeves rolled, a red waistcoat, a long white apron, a cloth over his shoulder, a white fringe and a full white beard. Marta at the storehouse: a blue dress to the floor (stretched as the sorceress's robe is), an ochre shawl and kerchief, a grey bun, a ring of keys at her hip. Faces of their own (`faceMerchant`, `faceInnkeeper`, `faceWarden`). `HeroView` takes `{ trade }`; the village passes it by villager id. Behind `look.keeperTrades` (on; read when a figure is built); off, the knight and ranger as before.
- No capes, so each draws less than the knight they replace: 27, 27 and 23 scene plus shadow against his 53.
- `tests/hero-draws.ts`: each keeper shows their face and clothes and none of the heroes' (helm, blade, the ranger's green and copper, the knight's cape), within the knight's bar; the switch off keeps the knight and his sword.

check green (890 and the checks). A headless shot (software GL) of Wren, Aldous, Fenn and Marta beside the knight.

**Learned**

- An apron is a plane in front of a pelvis cylinder that widens to its foot: hung straight it lets the breeches through at the hem, so it hangs out past the cylinder's widest point and flares.

**Next**

- The look 3, the rest: armour drawn over the class figure slot by slot (instead of over the plain body). Then the gate's four side by side (local).

## 2026-12-05: Session 342, the look 3 (part): Keeper Wren as the seer

**What changed**

- The look note's item 3: "Wren as the art's seer (white hair, violet robe, gold)". Her figure is the sorceress's (`buildMage(p, seer)`) in a violet robe and sleeves (`robeViolet`, cloth finish), a deep violet cape with a gold star (`capeSeer`), gold at her shoulders and hem, and her own pale face with violet eyes (`faceSeer`) and pale hands under the white curls. `HeroView` takes `{ seer }`, and the village builds Wren with it; the player's sorceress is unchanged. Behind `look.seerWren` (on; read when a figure is built).
- The same parts in other materials, so she draws as the sorceress does.
- `tests/hero-draws.ts`: Wren wears the violet robe, the seer's cape and face, none of the sorceress's, within the mage's bar; the cape's star is gold.

check green (890 and the checks). A headless shot (software GL), front and back, beside the sorceress.

**Learned**

- An outfit's builder taking a dressing (a few materials swapped) is all a keeper needs while the keepers share the heroes' bodies.

**Next**

- The look 3, the rest: armour drawn over the class figure slot by slot (instead of over the plain body); Aldous, Fenn and Marta dressed for their trades. Then the gate's four side by side (local).

## 2026-12-05: Session 341, the look 3 (part): the burning orb

**What changed**

- The look note's item 3, the sorceress's row: "a staff topped with a burning orb". The slice's staff's frost crystal becomes an orb of fire (`ORB_FIRE`, its halo the same), which flickers on two sines out of step and still flares as she charges and casts. Her gold hoops were already there. Behind `look.burningOrb` (on; read when a figure is built); off, the frost crystal.
- Same parts, so the mage draws 49 as before; a catalogue staff tints its shaft and fittings over it as it did.
- `tests/hero-draws.ts`: the staff burns, its orb in fire and round; off, the crystal.

check green (890 and the checks). A headless shot (software GL) of the sorceress holding it.

**Learned**

- The staff's head is one shared material per view whose emissive the view already eases each frame, so a flicker is one term in that target.

**Next**

- The look 3, the rest: armour drawn over the class figure slot by slot; Wren as the seer (white hair, violet robe, gold) and the keepers dressed for their trades. Then the gate's four side by side (local).

## 2026-12-05: Session 340, the look 3 (part): the knight's helm off in the village

**What changed**

- The look note's item 3, the knight's row: "a dark beard; helm off in the village, on in a dungeon". His head is two groups (`Outfit.helm`): the great helm with its visor, and his bare head, dark hair cropped short over a drawn face (`faceKnight`, blue eyes, the beard in its pixels) with a beard's mass under the chin. `HeroView.bareHeaded` picks one; the game sets it each frame from the level (the player, the party and henchmen alike), and the village's keepers and the Tavern's hires are always bare-headed. Behind `look.helmOffInVillage` (on; read each frame).
- Only the shown group draws, and the bare head is no dearer than the helm.
- `tests/hero-draws.ts`: helmed in a dungeon, bare in the village, his face and dark hair, the beard dark round the mouth, no more draws bare; the switch off keeps the helm on.

check green (890 and the checks). A headless shot (software GL), front and three-quarter: the bearded knight beside the helmed one.

**Learned**

- Two groups under one joint merge apart (`mergeRigidParts` joins leaves per parent), so a swap of heads is a visibility flag, not a rebuild.

**Next**

- The look 3, the rest: armour drawn over the class figure slot by slot; the sorceress's hoops and burning orb; Wren as the seer. Then the gate's four side by side (local).

## 2026-12-05: Session 339, the look 3 (part): the rogue

**What changed**

- The look note's item 3, the fourth class figure: the rogue (`buildRogue` in `outfits.ts`), "a crimson hood and mantle, dark leather, a scarf over the lower face". A hood open at the front and tipped off the brow with a point behind, a crimson scarf over the mouth and chin, her own drawn face (`faceRogue`), a crimson mantle and cape (cloth with a torn hem, no emblem), a dark leather jerkin laced down the front with a strap across, leather bracers and boots, a sheath at each hip. New palette materials `crimson` (cloth finish), `leatherDark` (leather finish), `capeRogue`, `faceRogue`.
- Chosen by the weapon worn, as the note allows until the classes land: daggers or throwing knives in hand and no armour shows her (sword-style daggers and bow-style knives alike). Built the first time a hero needs her, so the other heroes and henchmen build nothing more. Armour dresses the figure as before.
- She draws 31 (daggers) and 37 (knives and a ring), scene plus shadow, under the ranger's 75.
- `tests/hero-draws.ts`: two figures more, merged and apart alike; both rogues show her with the hood, scarf and face, under the bar; a sword never builds her; armour over daggers dresses; daggers then a sword is the knight again.

check green (890 and the checks). A headless shot (software GL), front and back, beside the knight and the sorceress: hooded and masked, the crimson cape torn at the hem.

**Learned**

- A hood is a sphere shell with its phi range cut round +Z (phi = pi/2 in three's sphere): one part, the face showing through.

**Next**

- The look 3, the rest: armour drawn over the class figure slot by slot instead of over the plain body; the knight's beard and helm off in the village; the sorceress's hoops and burning orb; Wren as the seer. Then the gate's four side by side (local).

## 2026-12-05: Session 338, the look 3 (part): no mannequins

**What changed**

- The look note's item 3, "so no player is a mannequin again", and its gate's "a fresh save's hero is a knight, not a mannequin". A fresh save wears only a bronze sword, and any look at all used to build the plain-clothed body (`dress`). Now a hero wearing no armour (nothing in head, cape, body, legs, hands or feet: only a weapon, a shield or trinkets) is their weapon's class figure (sword the knight, bow the ranger, staff the sorceress) holding what they wear: the bronze sword in bronze, a worn shield, a family weapon. Behind `look.classFigures` (on; read when a look changes). A piece of armour dresses the figure as before.
- `HeroView` keeps `clothed` (the hero wears something, so the worn weapon and shield are the ones shown) apart from `dressed` (the plain body was built). The slice's knight shows no shield he does not wear.
- Henchmen and keepers are `HeroView`s on the same palette, so the Tavern's hires and the village's keepers took Session 337's finishes with the heroes; the look 2's builder part is done.
- `tests/hero-draws.ts`: two figures more (a fresh save, a bow with a worn shield), merged and apart alike; a fresh save is the knight with the sword in its material and no shield, a bow alone the ranger with its shield slung, a staff and an amulet the sorceress, a platebody dressed, the switch off the plain body. A fresh save draws 45 (the knight's 53 less the shield). `tests/smoke.e2e.ts`'s bag test now expects the ranger's figure after wearing the shortbow, and passes.

check green (890 and the checks); the bag e2e green.

**Learned**

- The view's weapon logic read "dressed" for "wears something"; splitting the two was the whole change.

**Next**

- The look 3, the rest: the Rogue's figure (crimson hood and mantle, dark leather, a scarf, two daggers) for daggers and knives; armour drawn over the class figure slot by slot instead of over the plain body; the knight's beard and helm off in the village; Wren as the seer.

## 2026-12-05: Session 337, the look 2 (part): plate, cloth and leather read apart

**What changed**

- The look note's item 2, "materials that read apart: plate with a bright edge, cloth matte, leather dark; each drawn in pixel clusters in the textures rather than by more geometry". Three 16 by 16 grey maps (`client/src/render/finish.ts`) multiply a material's own colour, so one serves every steel, every cloth and every hide whatever its colour: plate's outer rows at full and the face a quarter down with two-pixel dents, a matte weave for cloth (roughness 1), a dark grain of 2x2 patches and a stitch line for leather. Each material's colour is lifted by its map's mean, so a part keeps its brightness on average and only the pattern is new.
- On the palette's steel, dark steel and helm (plate), tabard, royal, trousers, robe and the ranger's green (cloth), leather and light leather; and on worn gear by family (a metal's plate but not mail's rings, cloth and dye, hide), the plain tunic and trousers and the shoes. A material with its own map (faces, capes, mail) keeps it. Behind `look.materialFinish` (on; read when a palette is built).
- Plate's bright edge runs along the rows only: a cylinder's UVs go once round it, so a bright column would be a stripe down its seam, while the rows light every rim (a pauldron's lip, a greave's top, the breastplate's collar) and every box's top and bottom.
- Only maps are added, never a material or a part: the knight 53, ranger 75, sorceress 49 and a plated hero 60 draws, as before.
- `tests/hero-draws.ts`: the palette's plate, cloth and leather carry their maps and a face keeps its own; plate's rims at full and over 1.25 times its face; leather and cloth patterned; each mean between 0.6 and 0.95; every finished part of every figure has the UVs to read it.

check green (890 and the checks). A headless shot (software GL) of the three heroes and a plated one, finish on and off: the rims catch on the greaves and pauldrons, the ranger's jerkin and the boots read as leather, the robe and tabard as woven cloth.

**Learned**

- A grey map read as linear numbers (`NoColorSpace`) with the colour divided by its mean keeps every tuned colour honest: the pattern moves light around a part without darkening it.

**Next**

- The look 2, the rest: henchmen and keepers checked against the same finishes. Then (local) `00-party` beside the cover and the style board, frame cost. Then the look 3, the four class looks.

## 2026-12-05: Session 336, the look 2 (part): capes as cloth, with the class's emblem

**What changed**

- The look note's item 2, "the class's emblem on it, its folds and a ragged hem in its texture": each hero's cape is drawn from a 32 by 64 pixel texture of its own colour (`capePixels` in `faces.ts`): four folds as columns of shade that deepen toward the hem, the top gathered darker at the shoulders, a torn hem cut by alpha (0 to 4 pixels a column from a fixed hash, alpha-tested, so the shadow tears too), and an emblem on its back: a pale gold leaf on the ranger's green cloak, a white eight-point star on the sorceress's gold. The knight keeps his gold cross. Behind `look.capeCloth` (on; read when a figure is built).
- A cape is its own draw already (the view swings it, so it is never merged), so its new material costs nothing: the knight 53, ranger 75, sorceress 49, as before.
- `tests/hero-draws.ts`: every hero's cape has its cloth; the top whole, more than half the hem's columns torn and not all, the leaf and the star where they belong and none on a plain cape, at least four shades across the folds.

check green (890 and the checks). A headless shot from behind (software GL) shows the star, the leaf, the folds and the torn hems.

**Learned**

- Kept handles (the cape, the skirt) sit outside `merge.ts`, so a texture of their own is the one place a figure can gain a material for free.

**Next**

- The look 2, the rest: materials that read apart (plate with a bright edge, cloth matte, leather dark, as pixel clusters in textures). Then (local) `00-party` beside the cover and the style board, frame cost.

## 2026-12-05: Session 335, the look 2 (part): the knight's visor

**What changed**

- The look note's item 2, the knight's helm: a visor plate stands proud of the great helm (the front half of a ring from chin to brow, a ridge down its middle), the eye slit runs either side of that bar angled round the plate, and three breaths are cut low on the right, the slits' black the face's shadow behind. The slice's T is kept behind `look.visorPlate` (on; read when a figure is built). One `visor()` in `outfits.ts` serves the knight and a worn steel great helm (`wardrobe.ts`) alike.
- In the helm's own material and the slit's, so merged the knight draws 53 and a plated hero 60, as before (apart, five more parts each).
- `tests/hero-draws.ts`: the knight's head has at least five slits and breaths and a plate at least 5 mm proud of the helm.

check green (890 and the checks). A headless close-up (software GL) shows the visored helm.

**Learned**

- An open `CylinderGeometry` with `thetaStart` -pi/2 and `thetaLength` pi is the front half facing +Z, the head's front: a cheap curved plate with no new geometry kind.

**Next**

- The look 2, the rest: the class emblems, materials that read apart. (local) `00-party` beside the cover.

## 2026-12-05: Session 334, the look 2 (part): hair past the shoulders

**What changed**

- The look note's item 2, hair as masses: the ranger's copper hair falls down her back over the cloak (one stretched mass), her braid is longer (0.46 m against 0.32) and lies over it, and a lock hangs either side of her face; the sorceress's white curls gain four more, behind her and either side, falling past her shoulders over the shawl. Each in the hair's own material, so the merged figure draws what it did (ranger 75, sorceress 49, scene plus shadow). Behind `look.hairMasses` (on; read when a figure is built).
- `tests/hero-draws.ts`: both heroes' hair reaches at least 8 cm below the shoulders' line; the heads-tall check now measures apart and leaves out what hangs well under the head's joint (falling hair is not the head).

check green (890 and the checks). Headless shots (software GL) front and back: the falls show over the capes from behind, the faces unchanged from the front.

**Learned**

- Hair past the shoulders has to sit outside the cape's card (z beyond -0.16 in the chest's space) or the cape hides it from behind, where the camera mostly sees a hero.

**Next**

- The look 2, the rest: the knight's visor with the face's shadow behind it, the class emblems, materials that read apart. (local) `00-party` beside the cover.

## 2026-12-05: Session 333, the look 2 (part): faces drawn on the head

**What changed**

- The look note's item 2, faces: eyes (iris and white, two pixels tall), brows, the nose's shadow and a mouth drawn as a 64 by 32 pixel texture on the face's own sphere (`client/src/render/faces.ts`, a `DataTexture` with nearest filtering, so it builds the same in node checks), in place of the two eye spheres. Three faces in the palette: the elf's (green eyes, copper brows), the sorceress's (deep skin, white brows) and a plain hero's (the mannequin and any worn look); `facePixels` takes a beard for the keepers to come. The ranger's hair and a plain hero's hair cap tilt back off the brow so the drawn eyes show under them (the old spheres poked through). Behind `look.faceTextures` (on; read when a figure is built).
- No new parts: the face's draw stands in for the eyes', so the ranger, the sorceress and a robed hero each draw one fewer (75, 49 and 52, scene plus shadow, merged).
- `tests/hero-draws.ts`: the ranger and the sorceress each have one drawn face and no eye spheres; a face's pixels mirror about the front column, with a mouth, a bare chin, a bearded one and plain skin at the back of the head.

check green (890 and the checks). A headless close-up (software GL) of a plain hero, the ranger and the sorceress shows each face reading at a glance.

**Learned**

- Three's sphere faces +Z at u = 0.25, the boundary between two pixel columns of a 64-wide texture, so a symmetric face pairs columns 15 - k and 16 + k; the nose's shadow is the one thing allowed to sit off the middle.

**Next**

- The look 2, the rest: hair as two or three masses (the sorceress's curls, the ranger's braid), the knight's visor with the face's shadow behind it, the class emblems, materials that read apart. (local) `00-party` beside the cover.

## 2026-12-05: Session 332, the look 2 (part): narrower shoulders

**What changed**

- The look note's item 2, shoulders narrower than the slice's boxes: the arms' roots (`BODY.shoulder.x`) come in from 0.21 to 0.19 m and every torso's top radius, the outfits' and the wardrobe's alike, by the same 0.9 inside `torso()`, so the shoulder caps, the arms and the chest stay together. The figure's waist and hips are unchanged; the IK reaches the same hand targets from the nearer shoulders.
- `tests/hero-draws.ts`: torso top and shoulder within 0.19 m of each other's line; draws and merged-against-apart unchanged.

check green.

**Learned**

- Every torso goes through `torso()`, so one factor there narrows all eleven bodies; the wardrobe's tabards and plates are inside its radius already.

**Next**

- The look 2, the rest: faces as a pixel texture on the head's front, hair as masses, the knight's visor, the class emblems, materials that read apart. (local) `00-party` beside the cover.

## 2026-12-05: Session 331, the look 2 (part): capes half the figure

**What changed**

- The look note's item 2, capes and cloaks: every cape card (the knight's, the archer's cloak, the mage's, and a worn cape from `wardrobe.ts`) is built at `look.capeScale` (1.25) of its old width and length, grown from its top edge, so it still hangs from the shoulders and swings with speed as before, and the knight's cross on it grows with it. The knight's falls about half his height now. One scale on the card, so no new draws.
- `tests/hero-draws.ts`: the knight's cape, standing, at least 45% of his height; draws and merged-against-apart unchanged.

check green.

**Learned**

- A fresh save's hero is still the slice's figure under no catalogue gear, a mannequin; the four class looks (item 3) are what change that, so the capes show first on the henchmen and on a hero dressed in one.

**Next**

- The look 2, the rest: faces as a pixel texture, hair as masses, the knight's visor, the class emblems, materials that read apart, narrower shoulders with the torso. (local) `00-party` beside the cover.

## 2026-12-05: Session 330, the look 2 (part): figures about seven heads tall

**What changed**

- The look note's item 2, its first part, the proportions every hero, henchman and keeper shares: longer thighs (0.44 to 0.48 m) and shins (0.42 to 0.46) under a higher hip (0.95 to 1.03), the head joint set 2 cm higher on a neck and scaled to `look.figureHeadScale` (0.78), which takes every outfit's head, hair and any helm together. The rig's IK, the gait, the robe's reach to the floor and every leg piece in `wardrobe.ts` take their lengths from `BODY`, so poses and armour carry over. The knight now stands 6.5 of his helmed heads (4.9 before), 1.92 m; the mage 6.5 with her hat.
- `tests/hero-draws.ts`: the knight and the mage at least 6.3 heads tall; draws, merged against apart, unchanged.

check green.

**Learned**

- The archer's "head" box takes in the hood hanging down her back and the braid, so heads-tall reads 4.8 for her; the faces and hair pass (this item's next part) is where her head shrinks.

**Next**

- The look 2, the rest: faces as a pixel texture on the head's front, hair as two or three masses, the knight's visor; capes half the figure with the class's emblem; materials that read apart; shoulders narrower with the torso. Then (local) `00-party` beside the cover.

## 2026-12-05: Session 329, the look 1 (rest): violet-grey stone, lava under the bloom

**What changed**

- The look note's item 1, the dungeon half: the stone every dungeon's tint multiplies is violet-grey (floor 92/83/94, walls 86/78/90, pillars 104/95/106, violet grout) instead of the old warm brown, behind `look.violetStone` (on; read when a floor's textures are made, so the panel's switch shows on the next floor), `stoneBases()` in `look.ts`. The torches still light it warm; under them it now reads violet-grey rather than orange brick.
- Lava glows by its own colour: its tint is `look.lavaGlow` (0.95) breathing by `look.lavaPulse` (0.08) where it was 1.35 by 0.2, so the texture's brightest vein peaks at luminance 0.62, under the bloom's 0.7, and reads orange instead of blooming white over the telegraphs and the party (`lavaColour`, `lavaPeakLuminance`). Both on the panel.
- `tests/dungeon-look.ts`: lava's peak under the bloom threshold (and the old glow over it), lava orange, the stone violet-grey with the switch on and the old brown with it off.

check (890 and the checks) green. A headless Crypt floor (software GL, colour only) shows the violet-grey floor under orange torchlight.

**Learned**

- The telegraphs are additive and untoned, so what washed them out over lava was the lava's own bloom, not their order; keeping the lava under the threshold answers "telegraphs clear of the bloom" without a pass after it.

**Next**

- The look 1's gate, (local): `04-square` and `06-portal` at a held dusk beside `04` and `06`, `09-lava` with a telegraph and the party, frame cost and `look-cost`. Then the look 2, heroic figures.

## 2026-12-05: Session 328, the look 1 (part): the village's day turns

**What changed**

- The look note's item 1, the village half, as Michael's B on "The village's time of day": the village turns from today's golden afternoon to dusk to night and back over real time. `tuning.villageLook`'s own values are the afternoon; `dusk*` and `night*` are the two other keys (sky, fog, fill, the one shadow-casting light's colour, strength and place, rim, grade tints, bloom threshold, exposure, and a new `windowGlow`). Dusk is the boards': night violet overhead (`#1E1430`), blood-moon orange at the horizon (`#E0582A`), a low warm moon, violet fog and shadow. Night is a high pale moon, deep blue sky and fog.
- `look.ts`: `dayAt` maps a point in the day to its time (afternoon 30% of it, a tenth turning to dusk, dusk 15%, a tenth darkening, night a quarter, a tenth of dawn), `villageDayTime` reads it off the wall clock (`dayMinutes`, 40; every browser on the same clock sees the same sky), `villageLight` blends the keys channel by channel, and `activeLook()` lays it over the village's look, so the sky, fog, light, grade and bloom all follow with no other change. `dayHold` on the panel holds any time (0 afternoon, 0.5 dusk, 1 night) for tuning and shots; `dayCycle` off keeps the afternoon. Browser only (`villageLook` is a local tuning section); the sim never reads it.
- `SceneRenderer` places the sun or moon and paints the sky from the blended look; `VillageView` keeps every building's window glass and sets its glow each frame (0.35 by day, 1.4 at dusk, 2.2 at night, so the bloom catches lit windows).
- `tests/village-day.ts` (in check): the cycle's anchors, the three keys (afternoon unchanged, dusk the boards' colours, night darker with the windows brightest), colours blended within their keys, the wall clock turning the same for everyone, the hold and the switch, the village's look following and the arena's not.

check (890 and the checks) green. Looked at headless (software GL, so for colour only): the afternoon is today's, the turn reads as late sun, night reads clearly; dusk's first grade bathed the square red, so its fog, fill and moon were pulled toward violet.

**Learned**

- The village's camera looks low, so the sky it shows is mostly the horizon's colour: a dusk sky reads orange however violet the zenith, and the scene's warmth has to come from the moon and the tints, not the fog.

**Next**

- The look 1, the rest: the dungeon's stone violet-grey under the torches, and lava's glow by its own colour with the bloom's threshold above it and the telegraphs drawn clear of the bloom.
- (local) `tests/look-shots.ts` `04-square` and `06-portal` at a held dusk (`villageLook.dayHold` 0.5) beside `04` and `06`, and `tests/look-cost.ts`; dusk's grade is a first pass for Michael's eye.

## 2026-12-05: Session 327, the bosses' halls: Grubnose's cave round a loot heap

**What changed**

- Dungeon scale 4's last set piece, the Warrens' half of the bosses' halls (`level/grubnoseHall.ts`): on a Warrens run Chief Grubnose's hall is a cave. Rock juts 1 to 2.2 m from the side and back walls, 2 to 4 m along, up to three a wall from the floor's seed, never on the doorway's wall and kept 4 m off the corner fires and 2 m off the pillars, so his brazier corners and the Pig's charge lanes are as before; it is the hall's masonry (`blocks`), drawn and collided as its 10 m walls, and the spots, props and torches keep off it with no new code.
- The goblins' hoard is heaped against the back wall, 6 m by 3 m, 0.5 m off it (`FloorLayout.lootHeap`): a collider 0.7 m high (`heap-*`), so a walker is held and a shot at a hero's height flies over; spots and props keep off it (props renumbered, ids still their place in the list). `FloorView` draws a gold mound with three chests half sunk in it.
- Like the Warden's gallery, only a spec that names the Warrens gets it (`tuning.dungeon.bossHalls`); typeless floors keep the bare hall.
- `bossHalls.test.ts`, three more: heap at the back wall and rock on the other walls over 20 seeds, clear of fires, pillars, spots and props, none on the Crypt, a typeless floor or with the switch off; a hero walking into the heap is held and a shot passes over it; a bot party fights Grubnose down in his cave on two seeds. `grubnose.test.ts` (the brazier corner) unchanged and green.

check (890) green; parity unchanged.

**Learned**

- The heap's first height (0.9 m) stopped a shot: the projectile is a 0.2 m sphere at y + 1, so anything meant to be shot over stays at 0.7 m or under, as the chasm's 0.6 does.

**Next**

- Dungeon scale 1 to 4 are built. Left, (local): the desktop screenshots beside `03` (dressing by type, rooms that rise, the nave, the chasm hall, the ember lake on a Forge spec, both bosses' halls) and the frame cost.
- The builder's next open item: "Crowd lag on the hosted server" needs Render's logs (local or producer); "New Crypt residents that are not bones" (a ghoul first) is builder work.

## 2026-12-05: Session 326, the bosses' halls: the Warden's gallery of tombs

**What changed**

- Dungeon scale 4's bosses' halls by type, the Crypt's half: on a Crypt run the Warden's hall (already a great room's 10 m walls) is lined with a gallery of tombs, five end-on to each wall beside the way in, their feet 0.6 m off the wall (less than a body, so nobody hides behind) and alcoves 3.4 m wide between them; the middle, the pillars, the corner fires and the doorway are left to the fight (`galleryFor` in `level/setPieces.ts`, `tuning.dungeon.bossHalls`). They are the floor's sarcophagi, appended after every other tomb so earlier tombs keep their collider ids, so collision, cover from shots, the view and the map need nothing new; the boss's spawn spots keep off them.
- Only a spec that names the Crypt gets it: a typeless floor, which every pinned seed is, keeps its bare hall, as dungeon scale 3 kept the old kit.
- `bossHalls.test.ts`: ten tombs in every Crypt boss hall over 20 seeds, none on the Warrens, a typeless floor or with the switch off, the same from the same spec; each clear of the doorway, the middle, the pillars and the fires with no body's gap behind; a hero walks in to the middle and into all eight alcoves; a bot party (a hero in god mode, three henchmen) fights the Warden down in a gallery hall on two seeds (77 and 92 s of sim time).

check (887) green; parity unchanged.

**Learned**

- The boss's piece has one doorway, so "the walls beside the way in" is a fixed pair whatever the hall's turn; the gallery needs no seed of its own.

**Next**

- The bosses' halls, the Warrens' half: Grubnose's hall as a cave round a loot heap (kept off his brazier charge's line: `grubnose.test.ts`).
- (local) screenshots of the nave, the chasm hall, the ember lake and the Warden's gallery beside `03`.

## 2026-12-05: Session 325, set pieces: the ember lake

**What changed**

- Dungeon scale 4's third set piece, the Forge-Depths' ember lake (`level/emberLake.ts`): on `dungeon.emberLakeShare` (0.7, panel) of Forge floors (the type has no open runs yet, so it is ready for them) one flat fight room of three cells or more a side, not the boss's and with no masonry, is a lake of lava. Stone is a causeway 3.5 m wide from every open doorway to the room's middle, 3 m round the middle, a collar round each pillar and brazier, and two to four islands (2.5 to 4 m a side, on the lake's 0.5 m grid) each placed 1 to 2.5 m of lava from the stone beside it, so a running hop reaches it; everything else in the room is lava. A room is taken only when at least 35% of its floor is lava (51 to 83% over 60 seeds; 47 of 60 Forge floors have one). Its own hash stream; `FloorLayout.emberLake`, room title "The ember lake".
- The lake is the floor's `lava`, as rects merged from the grid (23 to 106 a lake), in place of D6's strips on that floor, so the burn (`sim/lava.ts`), the minimap, the spots and the props take it with no new code. Every other type's floors are unchanged.
- `FloorView` draws all of a floor's lava as one mesh with world-laid texture (a lake was up to a hundred meshes), and lights a lake from its five widest stretches instead of one fire a strip.
- `emberLake.test.ts`: found on a share of Forge floors and never the Crypt, the Warrens or a typeless floor, nor with the switch off; the same from the same spec; every doorway's line to the middle, the islands' middles, spots, props and pillars clear of lava; every island 0.75 to 2.8 m of lava from other stone; a hero walking door to door through the middle never burns and one put in the lake does; a bot party (a hero in god mode, three henchmen) clears four lakes.

check (883) green; parity unchanged (the arena has no lava).

**Learned**

- An island's rect off the lake's grid leaves its stone a cell past its edge, so a measured gap to it can read 3 cm; islands are snapped to the grid, which makes the rect exactly its stone.

**Next**

- Dungeon scale 4's last: the bosses' halls by type (the Warden's tall crypt with a gallery of tombs, Grubnose's cave round a loot heap).
- (local) screenshots of the processional nave, the chasm hall and the ember lake (`?floor&seed=N` with a Forge type) beside `03`.

## 2026-12-05: Session 324, set pieces: the chasm hall

**What changed**

- Dungeon scale 4's second set piece, the Warrens' chasm hall (`level/chasm.ts`): on `dungeon.chasmShare` (0.7, panel) of Warrens floors one fight room (not the boss's, none with lava, spikes, falling tiles, tombs or a dais) is split by a drop 5 m across, wall to wall, with 4 m of floor or more either side, crossed by one or two 4 m bridges. Every open doorway's line to the room's middle, the way `walkRoute` takes a bot, crosses on a bridge, and no doorway opens onto the drop; a second bridge goes where the seed says when it stands 3 m clear of the first. Its own hash stream; `FloorLayout.chasm`. About 38% of Warrens floors over 60 seeds have one (caves and L-rooms most).
- On the flat kit the drop is a low collider (`chasm-*`, the ground to 0.6 m over the floor): a walker or an enemy is held at its edge, a shot at a hero's height (y + 1) flies over, so the archers on the far side are worth something. Spots and props keep off it; props are renumbered after so ids stay their place in the list.
- The bridges are named points: an enemy whose line to its goal crosses the drop heads for the bridge that makes the shorter way, steps straight back off the edge first if it is pressed against it beside a bridge (a drop's corner held a grunt for good otherwise), and goes across once at the foot (`chasmWaypoint` in `around`). Henchmen walk by the same rule (`henchmanCommand` takes the hall from `HostSession`); bows and staves still shoot across.
- `FloorView` draws the drop dark with a worn stone lip along both its edges.
- `chasm.test.ts`: found on a share of Warrens floors, never the Crypt, typeless or with the switch off, the same from the same spec; every door-to-middle line clear of it, spots and props off it; a hero walking at it is held and a shot passes over; a hero walks door to door through the middle; a grunt reaches a hero across the drop by a bridge without ever standing in it; a bot party (a hero in god mode, three henchmen) clears four chasm halls. `shapedRooms.test.ts`'s 30-spot floor count leaves the chasm room out (it gives the drop's floor up).

check (878) and test:net green; parity unchanged.

**Learned**

- A 6 m drop with doorways anywhere found a room on about a quarter of Warrens floors; most refusals were lines from a doorway to the middle crossing at too sharp an angle for one 4 m bridge. 5 m across (still more than a sprinting hop's 4.6) and 4 m of floor a side took it to 38%.

**Next**

- Dungeon scale 4: the ember lake (the Forge-Depths', a type with no floors yet; build it on a Forge spec so it is ready) and the bosses' halls by type (the Warden's tall crypt with its tombs, Grubnose's cave round a loot heap).
- (local) screenshots of the processional nave and the chasm hall on the desktop.

## 2026-12-05: Session 323, set pieces: the processional nave

**What changed**

- Dungeon scale 4's first set piece, the Crypt's nave as `03`: `level/processional.ts` picks at most one nave that fights on a Crypt floor (its own hash stream, so nothing else on the floor moves) and finds its far end, the end doorway away from the one the party comes in by (by doorways from the entrance; a nave entered by a side door lets the seed pick). `FloorLayout.processional` carries it.
- The fight issues from the portcullis: `spawnRoomGroup` orders that room's spots nearest the portcullis first instead of farthest from the heroes, so the group comes down the hall wherever the party stands.
- `FloorView`: if the far end leads on, the room's own gate there is violet-lit iron with a violet pane behind its bars, dropping and rising with the fight; if it is walled, a portcullis stands against the wall, always down, glowing. `tuning.dungeon.processional` (switch), `dungeonLook.processionalGlowColor` and `processionalGlowOpacity` (on the panel).
- `processional.test.ts`: one portcullis on every Crypt floor with a nave, at an end doorway, open and walled ends both seen over 60 seeds; the same from the same spec; none on the Warrens, a typeless floor or with the switch off; props, spots and tombs unmoved; every enemy spawns nearer the portcullis than the other end; and the gate's bot party (a hero in god mode and three henchmen, sword, bow and staff) clears the nave.

check (872) and test:net green; parity unchanged (the arena has no floor).

**Learned**

- The room's spawn already took the spots farthest from the heroes, which in a nave entered at one end is almost the same end; ordering by the portcullis makes it hold when the party comes in by a side door too.

**Next**

- Dungeon scale 4: the chasm hall (a drop that blocks, crossed by one or two 4 m bridges, archers on the far side), then the ember lake, then the bosses' halls by type.
- (local) a screenshot of the processional nave beside `03` on the desktop.

## 2026-12-05: Session 322, the caves: rock from the seed

**What changed**

- Dungeon scale 3's last shape: **the cave** (`cave`, 4 x 4) and **the deep cave** (`caveLarge`, 6 x 6, a great room's walls), the Warrens' (1.8 and 1.0 in its list, and a cave first among its dead-end caps). Their rock is not in the kit: `outcropsFor` in `floor.ts` places two to four slabs in a cave and three to six in a deep one, 1.6 to 3.4 m a side, from the floor's seed and the piece (`propHash`, as the props are), kept 3.5 m off the walls, 4.5 m off the middle and clear of every doorway's line to the middle, so the way through stays open and only the lines across the cave are broken. They are `blocks` like the round chamber's masonry, so colliders, spots, props, torches, traps and the minimap take them with no new code; the kit's empty `blocks` keeps the lava out of a cave. In the editor's palette.
- `shapedRooms.test.ts`: every cave's outcrops counted, off the walls and the middle, the same when built again from the spec, no lava, and no two caves alike over 30 seeds; caves are in the walk, route and spots checks with the other shapes.

check (867) and test:net green; parity unchanged.

**Learned**

- A 4 x 4 cave with four doorways has little floor that is off every line to its middle; asking for three slabs found only two in about a fifth of caves after a hundred tries, so the small cave takes two to four.

**Next**

- Dungeon scale 3 is built: the cross hall, the octagon, the nave, the T-hall and the caves, the kit by type. Its gate's "a seeded Warrens floor has no square fight room" holds in the tests; (local) a look on the desktop, the caves' rock in particular, which is drawn as the walls' dressed stone today.
- Dungeon scale 4, set pieces: the nave with its portcullis first.

## 2026-12-05: Session 321, the nave and the T-hall

**What changed**

- Dungeon scale 3, its second part: **the nave** (`nave`, 3 x 7, two rows of six columns 8 m apart down its length, a doorway at each end and one each side of its middle; a great room's 10 m walls, `GREAT`, for `03`'s tall hall) and **the T-hall** (`tHall`, a 6 x 5 square whose southern two rows are solid but for a 2 x 2 bay off the main hall's middle; the bay's mouth is its `elbow`, where an enemy heads when the masonry is in its way). Both in the editor's palette.
- The kit by type: the Crypt takes the nave (1.4) and the T-hall (0.8) as well; the Warrens the T-hall (0.8). Typeless specs still build the floors they always did.
- `shapedRooms.test.ts` covers all four shapes now: the nave's columns and aisle and wall height, the T-hall's bay and elbow, doorways clear of columns and masonry, Crypt floors holding naves and T-halls, props clear of the columns, the hero's walk into every shaped room, and a grunt going round by the bay's mouth as by the cross's middle.
- `grubnose.test.ts`'s cornered-charge test placed the hero, the Pig and the brazier at fixed coordinates in Saltmarsh's boss hall; it now places them from the hall's own north-west corner and checks the brazier is where the scene needs it.

check (866) and test:net green; parity unchanged.

**Learned**

- After Session 320 the Saltmarsh boss hall had moved from x 138 to x 0, so the cornered-charge test was setting its hero and boss down outside the hall and passing by luck; a test that pins a story floor's coordinates should take them from the piece.

**Next**

- Dungeon scale 3's last shape, the cave: 4 x 4 to 6 x 6, rock outcrops placed from the seed (the first piece whose masonry is not fixed in the kit, so `floor.ts` places it, as it does the props).
- (local) the four shapes on the desktop under their vaults.

## 2026-12-05: Session 320, rooms that are not boxes: the cross hall, the octagon, the kit by type

**What changed**

- Dungeon scale 3 (`docs/dungeon-scale.md`, Michael, 4 Dec, A), its first part. Two new fight rooms, made as the round chamber and the L-room are, masonry inside a 5 x 5 square with a doorway mid-wall on each side: **the cross hall** (`crossHall`, its four corners solid 9 m from each wall, so four arms 12 m wide come in on a middle to hold; the middle is its `elbow`, where an enemy heads when a corner stands between it and its goal) and **the octagon** (`octagon`, corners cut on the diagonal with an 8.5 m leg, in 0.8 m slices that stay outside the line). Four fires each. Both in the editor's palette.
- The kit weighted by dungeon type (`fromHallFor` in `generate.ts`): the Crypt takes today's rooms plus the cross hall (1.6) and the octagon (0.9); the Warrens takes no square room at all (no guard room, pillared hall or great hall): round chambers, crooked halls, octagons, crosses and the pit, and more corners than straight halls; its dead-end caps (`tidy`) are a round chamber, an octagon or a crooked hall where the others take a guard room or a small one. **A spec with no type keeps the kit and caps it always had**, so every pinned seed in the tests and `?floor&seed=N` build the same floor; every run Wren makes carries its type, so random runs and the five story dungeons' floors are new layouts from the same seeds. CLAUDE.md's E1a line and `dungeonTypes.ts` say so (a type no longer leaves the layout alone).
- `shapedRooms.test.ts` (7 tests): the octagon's masonry outside its diagonal and every doorway clear; no new shape on 40 typeless floors; 40 Crypt floors with crosses and octagons and 40 Warrens floors with no square room and fight rooms on each; typed floors of 10, 14, 28 and 50 pieces on 20 seeds each, every piece joined to the way in; spots, props and torches clear of the masonry, each doorway in sight of the middle, the bots' route past the stone; a hero in the sim walking from the way in to every shaped room and on to the exit on 16 floors; a grunt going round by the cross hall's middle to a hero down another arm.
- Three older tests that compared a Crypt and a Warrens floor from one seed (`roles.test.ts`, the Cutter's and the Slinger's) now dress the same floor in the other roster, since the two seeds' floors differ now.

check (866) green, parity hashes unchanged (the arena is untouched); test:net green.

**Learned**

- The 4 Dec run's octagon broke six pinned tests because every floor drew from one pick list; keeping the typeless list as it was and giving the types their own lists leaves the tests' floors alone and still changes every real run.
- A Warrens floor got its square rooms back through `tidy`, which caps a hall leading nowhere with a guard room or a small one; the type's own caps were needed for the gate's "no square fight room".

**Next**

- Dungeon scale 3's rest: the nave (3 x 7, two rows of tall columns), the cave (outcrops placed from the seed) and the T-hall (6 x 3 with a 2 x 2 bay).
- (local) how the cross hall and the octagon look on the desktop under their vaults (the vault spans the whole square, over the corners' masonry too).

## 2026-12-04: Session 319, the room rules lifted into shared/ (Solo first 1)

**What changed**

- Solo first's first item (`docs/solo-first.md`, "The order of work" 1; Michael, 4 Dec, A): the rules the server's Colyseus rooms held now live in `shared/src/game/room/`, so the worker host (item 2) runs the same copy. `RoomRules` owns the room's `HostSession` and its callbacks, a message after the session takes it, henchmen arriving in the create options, the party's hand-off on a ring (henchmen into the next room, the hirer's session renamed, focus and health down a run) and one player's walk home from the end card. `VillageRules` holds the village save, owners, tiers and upgrades, plots, the store's shelves, buy and sell, Wren's menu, hire and dismiss, hires kept, banks credited and the wait for a party that is out. `FloorRules` the run plan, the purse to the next floor, the bank paid home and the rings home; `ArenaRules` the slice's antechamber. A comment block at the top of `RoomRules.ts` maps what moved.
- Where they run is two interfaces: `RoomLink` (send to one or all, who is here, a log, the wall clock for the store's day, a random number for a run's seed, a timer, stay open or close) and `Lobby` (make a room, find one by code, reserve a seat, the purses between floors). `shared/` reads no clock, no `Math.random` and no timer of its own. `VillageRoom.byCode` is `villageByCode`; `FloorRoom.purses` is the lobby's `purses`.
- `server/src/rooms/` is the adapters: `HostRoom` keeps the matchmaker (the `Lobby`), codes, the input flood guard, the tick pump, the tuning broadcast and the timing; `VillageRoom`, `FloorRoom` and `DungeonRoom` are a dozen lines each. Messages, validation (`readToHost` before the rules see anything) and timings unchanged. CLAUDE.md's netcode section names the new homes.
- `rooms.test.ts` in check, 13 tests on a fake lobby: the first save kept and its owner told; an upgrade paid, refused to a visitor and to too little coin; a buy, a second buy of the same item refused, a sell; the store's day on the link's clock; hires capped by the Tavern, remembered and dismissed; hires welcomed back at their banked XP; a random run refused below the third tier; the village staying open while a run is out and closing after the wait; the ring planning a floor and handing the party on with a seat each and the henchman; a bank paid to its own village and no other; the purse carried through the lobby; home on the gold ring with the henchman banked.

check (859, parity hashes unchanged) and test:net green.

**Learned**

- With standard class fields a subclass's fields are set after `super()` returns, so a level that depends on a floor's options cannot be read in a method the base constructor calls: `FloorRules` works out its plan before `super(link, level)` and assigns it after.
- The local lab is noisy at this machine's 21 to 32 fps. Corrections a minute, 60 s a row: before (main) 0 ms 17, 50 ms 57, 150 ms 62, lossy 72; after 37, 71, 70, 43, and again 39, 33, 101, 49. Since 0 ms moved most, it was run twice more on each: main 51 and 21, the lift 56 and 61. Corrections over 10 cm, the ones a player sees: main 7, 13, 9; the lift 10, 12, 11 at 0 ms. Snaps 0 and errors 0 in every row. Nothing in the lift runs per tick (the pump, the send and the snapshot are as they were), so I read it as noise, but the critic's next morning on the hosted build is the cleaner comparison.

**Next**

- Solo first 2 (Fable): the worker host and `WorkerLink`, a second `RoomLink` and `Lobby` over `postMessage`.

## 2026-12-04: Session 318, doorways that say what is behind them

**What changed**

- Dungeon scale 2's last part: an arch round each doorway on the inner face of a fight room or a room that rises (`buildDoorArch` in `FloorView`): stone jambs the doorway's 3.2 m and a half ring over it, flattened to fit under the wall's top; into a great room (the great hall, the cavern, the arena room, the boss's hall) thicker and deeper, with a keystone. Built from the lintel's collider, so the doorway itself is the kit's and joining is untouched; drawn only, and it fades with its lintel when the wall hides the hero. Halls, connectors, staircases and quiet small rooms keep plain doorways.
- `tests/vault.ts`: 26 doorways arched on two seeds, each on its own room's face, framing the gap, under the wall's top; none on a hall.
- Seen on a local server from inside seed 11's great hall: the far doorway arched with its keystone, the vault overhead.

check green (client only).

**Learned**

- Each joined doorway has two lintels, one in each piece's wall, so a doorway between a hall and a room is arched on the room's side alone, which is the side that should read as the way in.

**Next**

- Dungeon scale 3, rooms that are not boxes: the cross, the nave, the octagon, the cave, the T-hall, the kit weighted by type (generator tests: every floor joins, a bot reaches every room).
- (local) the gate for items 1 and 2: a Crypt and a Warrens floor side by side, the great hall beside `docs/art/look/03`, `tests/frame-cost.ts` no worse.

## 2026-12-04: Session 317, rooms that rise: taller walls, pillars and a vault

**What changed**

- Dungeon scale 2, "Rooms that rise" (`docs/dungeon-scale.md`, approved by Michael on 4 Dec), its first two parts. A piece's walls now rise with its size (`wallHeightFor`, `PieceInfo.wallH`): halls, connectors, staircases, the way in and the small guard room keep the kit's 4.5 m; rooms three cells or more across and the rest room rise to 7 m (`tuning.dungeon.wallRoomH`); the great hall, the cavern, the arena room and the boss's hall to 10 m (`wallGreatH`). Colliders and drawing alike, so the walls fade as before when they hide the hero; `risingWalls` turns it off. Floors only: the arena and the parity hashes are untouched.
- Pillars in a rising room run up to its top (were 5.5 m everywhere).
- A vault over every rising room (`buildVault` in `FloorView`): a stone arch across its short span every cell along its long one, springing from the wall top less its rise, and a ridge down the middle; one merged mesh a room in the wall stone darkened, unlit by the torches so it sits in the dark. Hidden while the camera is above where it springs (`FloorView.setEye`), so zoomed out it never hangs between the camera and the hero.
- Tests: `risingWalls.test.ts` (heights by kind, every wall collider at its piece's height on a seeded floor, the switch), `tests/vault.ts` in check (18 rising rooms on three seeds, each vault under its own walls and inside its room, no hall vaulted).
- Seen on a local server, a camera put inside seed 11's great hall: the pillars run to the top and the arches show dark overhead; no page errors.

check (846) and test:net green.

**Learned**

- A floor's levels are 2.4 m apart, so the camera over a hero on an upper level can be 10 m up; the vault's eye test is in world height for that reason, not above the floor.

**Next**

- Item 2's last part: arched doorways, an arch over a fight room's doorway and a grander one into the great rooms (the doorway stays 4 m). Then item 3, rooms that are not boxes.
- (local) frame cost of items 1 and 2 on the desktop.

## 2026-12-04: Session 316, each dungeon its one dressing

**What changed**

- The second half of Michael's A on "Dungeons that look different" ("plus one dressing each"): `client/src/render/dressing.ts`. A random Haunted Crypt has small skull heaps in its rooms' corners; the Old Cellar melted candles; Mossgate Barrow moss on the floor; the Warrens (the Saltmarsh and a random run) dark wet puddles; Emberhall glowing ember cracks in the floor (past the tone map, so the bloom catches them); the Hollow Crown pale blue crystals in the corners.
- Upright kinds sit in a room's inner corners clear of doorways (2.2 m), pillars, fires, the rest room's rings and masonry; flat kinds lie on the open floor enemies appear on. Staircases are left bare. Placement is a hash of the piece, so every browser dresses a floor alike; nothing collides or reaches the sim.
- Each kind is merged into one mesh a material, one or two draws a floor. `tuning.dungeonLook.dressing` (switch) and `dressingPerRoom` (2, 0 to 4 on the panel).
- `tests/dungeon-dressing.ts` in check: every look has a kind, six kinds in all; on three seeds every spot is inside a piece, the upright ones clear of doors and pillars, each floor one or two meshes; the switch empties it.
- Seen on a local server (`?floor&play&seed=11`, headless): the floor builds with its two skull meshes and no page errors.

check green (no net path touched).

**Learned**

- `mergeGeometries` needs every part indexed alike and with the same attributes: circles, planes and cones are indexed, so each is made non-indexed first and anything past position, normal and uv dropped.

**Next**

- Dungeon scale 2, rooms that rise (`docs/dungeon-scale.md`): wall height by room size, a vault and columns into the dark, arched doorways.
- (local) the gate: a Crypt and a Warrens floor side by side, the Crypt beside `docs/art/look/03`, and `tests/frame-cost.ts` on a story floor.

## 2026-12-04: Session 315, each dungeon its own stone, light and fog

**What changed**

- Michael, 4 Dec, A on "Dungeons that look different" (control room, 20:02 UTC): each story dungeon, and each type for random runs, its own look on today's pieces. This session is the colour half; the one dressing each is next.
- `tuning.dungeonLook` (a panel folder, browser only, `enabled` switch): for each of the Old Cellar (brown brick, warm), Mossgate Barrow (mossy green), the Saltmarsh Warrens (wet mud), Emberhall (soot, red-orange fog, ember torches), the Hollow Crown (cold blue-violet, spectral blue torches), a random Goblin Warrens (mud and smoke) and a random Haunted Crypt (the slice's violet, unchanged): a floor and a wall tint over the stone, the fog's colour and density, the hemisphere's sky and ground, the key light, the torches and the background.
- `render/look.ts`: `setLookMood` takes the floor's spec; a story dungeon's look is its id in camel case, else its type's (`dungeonLookKey`); `activeLook()` lays that dungeon's light over `tuning.look` on a floor, so fog, fill, key light, embers and the grade follow it through the existing per-frame sync. `FloorView` tints its floor and wall materials and lights its torches, braziers and flames in the dungeon's colour, reading the torch colour each frame without allocating (`dungeonValue`).
- `tests/dungeon-look.ts` in check: every story dungeon and open type has a look, no two share stone or fog, a random Crypt keeps the slice's, the arena and the switch keep the slice's.

check green (no net path touched).

**Learned**

- The debug panel walks only `section.key`, so per-dungeon values are flat keys with the dungeon as a prefix (`emberhallFogColor`), which also gives each a colour picker.
- Not seen in a browser: headless Chromium here draws software GL and there is no URL to open a story floor directly (Wren's menu is the way in), so the gate's side-by-side screenshots and the frame cost (it should be nil: tints and colours, no new meshes or lights) are for the desktop.

**Next**

- The dressing, one each: roots (Mossgate), puddles (the Warrens), braziers (Emberhall), banners (the Crypt and the Cellar), the Hollow Crown's pale crystals, merged geometry, in `tuning.dungeonLook` too.

## 2026-12-04: Session 314, sent home mid-floor: a test script restarted the server

**What changed**

- Michael, 4 Dec: "I was in the middle of floor 2 of Emberhall, and I randomly teleported back to the town, without dying." The producer merged #256 to main at 16:07 UTC. Besides the client and its tests, it changed only the root `package.json`'s `test:net` script; the root `package.json` was in the server's `buildFilter`, so Render redeployed the server and Session 293's restart path took him home. (The 15:56 UTC merge of #244 changed `shared/src/net/clock.ts` and deployed rightly.)
- `render.yaml`: the server's filter drops the root `package.json` (its edits are test scripts; a dependency change moves `package-lock.json`, which stays). A change to `start:server` alone now waits for the next deploy, said in the file. The client's filter keeps it: a static redeploy drops nobody.
- With the server back at once, "The server restarted. Taking you home…" flashed by in under a second, so the landing looked random. `ClientSession.takeDroppedHome()` is true once after a dropped room's trip home lands, and the village shows "The run was cut short: the server restarted or the connection dropped, so you were brought home". `tests/server-restart.ts` checks it is told once.

check (836) and test:net green.

**Learned**

- Every approved code merge still restarts the server under whoever is playing; only Colyseus reconnection (a seat kept for a dropped client for a while) would carry a run through one, and that is netcode, a (Fable) item if Michael wants it.

**Next**

- The current section's builder items wait on answers: the Crypt's variety (`decisions.md` Pending) and dungeons that look different (with the concept-art note).

## 2026-12-04: Claude (local), gear for henchmen

**What changed**

- Michael, 4 Dec: "allow you to place your items on your henchmen... Should be the same menu, maybe just different subtabs in the bag/body tab to flip between henchmen." The hero screen's Bag and body tab has subtabs above the worn slots: You, then each henchman you lead (and any your save still dresses who is back at the Tavern, so a dismissed one's things are never out of reach). C, or LT on a pad, steps through them; each is a 48 px button. The bag stays yours; pick up and put down, double click, J or RT and the rune key work on a henchman's slots as on yours.
- Strict classes (Michael, 4 Dec, C): a henchman wears only its kit's weapons, families included (`wearableBy` in `catalogue.ts`: Garrick a sword, mace, axe, warhammer or daggers; Bryn a bow; Tamsin a staff); armour and trinkets of any kind, with the player's own mismatch rule. A wrong weapon is refused with "Garrick fights only with a sword". A henchman's weapon may come off: they fight with the Tavern's plain one, as before.
- What each kit wears is `VillageSave.gear`, in the owner's browser, never sent to anyone else. The server never takes mods from the browser for it: `readHenchWorn` (validate.ts) checks every piece as `readGearItem` does, its slot, and the class rule, and `henchmanLoadout` (henchman.ts) makes the mods, health and look with `wornMods` and `lookOf`. It arrives three ways: with the hire (`hire.worn`), in the hello's village save (a fresh room's welcomed-back hires, `welcomeHires`), and as `henchGear` (the whole set, any room, taken only for the henchman this player leads). It rides `HenchmanCard.worn` from room to room; `HostSession` keeps it beside the sim (`henchWorn`), so snapshots carry only the look and the mods. Protocol 18.
- Worn gear is never lost with the bag. A carried find (D3) put on a henchman is lost in a wipe, as it would be on you, so dressing them is no way round the risk.
- Tests: `henchGear.test.ts` (the check, the hello that keeps the join and drops only bad gear, the class rule on `hire` and `henchGear`, harder hits and armour from a steel sword and a platebody, only the hirer dresses, the gear rides the card), `tests/henchman-gear.ts` in check (the browser's save: wear, refuse, take off, reload, a wipe), `tests/henchman-gear-net.ts` in test:net (hire Garrick, put a steel sword on him, his damage bonus 0.00 to 0.18, reload, still wearing it at 0.18).

check (836, parity unchanged) and test:net green. Shown in the browser on a local server: Garrick and Bryn hired, Garrick's subtab, the bow refused, the sword and an iron platebody on him, drawn in them in the village, and back in them after a reload.

**Learned**

- A worktree with no `node_modules` of its own resolves `@hearthgate/shared` through the main checkout's, so the client typechecks against the wrong shared; `npm ci` in the worktree first.
- The pane's quick key taps do not span a frame for the hero screen's held-direction cursor (move is read from held keys); presses (F, J, C) and clicks do.

**Next**

- Michael tries it: whether the subtabs read well, and whether a dismissed henchman should hand their gear back to the bag rather than keep it at the hearth (today they keep it, reachable from their subtab).
- The builder's "XP callouts and progress" item adds henchmen's progress to the hero screen; their subtab here is a natural place for it.
## 2026-12-04: Session 313, more crates, barrels and urns, in clusters, now and then with gear

**What changed**

- Michael, 4 Dec: "We should be more generous with adding crates/urns/boxes to dungeons... they don't have to be on the edges of the room. Also having more 'clusters' where 2-4 are placed together. Should also be a small % chance that they can drop items, like weapons or armor." An 18-piece floor now has about 44 props where it had 18 (six seeds' average):
  - more against the walls (a wall spot's share 0.13 to 0.2 in rooms, 0.08 to 0.12 in halls);
  - a cluster of two to four out on a fight room's floor in three rooms of four, a second, apart from the first, in two of five large ones; never the boss's room, and clear of doorways, pillars, braziers, tombs, daises, lava, spikes and collapsing tiles as the wall props are (props never block movement). Placed after every wall prop (`clustersFor` in `level/floor.ts`), so those keep their ids.
  - a smashed crate, barrel or urn holds a piece of gear, tier 1 or 2, one in 25 (`gear.propDropChance`, on the panel), laid for each player as other drops are; drawn after the smash's other rolls, so those roll as they did.
- `smash.test.ts`: a prop off the walls is only ever in a fight room, never the boss's; six seeds' floors have clusters, none more than four together. `enemyDrops.test.ts`: a smash at a chance of 1 lays a tier 1 or 2 piece where it stood.

check (836) and test:net green.

**Learned**

- More props are more meshes; the frame-cost item under Found in play should be measured with these floors when it is rerun on the desktop.

**Next**

- The current section's builder items are done but two: dungeons that look different (tied to the concept-art design note) and the variety of enemies (asked in `decisions.md`).

## 2026-12-04: Session 312, regular enemies drop gear of their own kind

**What changed**

- Michael, 4 Dec: "make item drops more common - we can have more 'mid tier' weapons be dropped by regular enemies... a % chance depending on the enemy difficulty, and have the tier of the weapon depend on the enemy difficulty as well... rangers drop ranged equipment/weapons, mages drop magical gear, melee mobs drop melee gear". On a generated floor every enemy that falls rolls once (the sim's seeded rng): fodder, archers, casters and chargers 5% for tiers 1 to 2; heavies, shields and leaders 15% for tiers 2 to 3; elites (the Barrow Knight, the Goblin Chieftain) 35% for tier 3. Archers drop ranged gear, casters and leaders magic, the rest melee, weapon or armour. A hit lays one piece for each player where it fell, as the room drops do (personal loot, the depth's rare chance). Bosses keep their own drops; Wardstones and the loot pile drop nothing; a Haunted enemy risen drops nothing the second time.
- `killEnemy` notes the fall in `SimState.floor.felled`; `stepFloorRun` rolls it (`enemyDrops`, `enemyDropRule` in `drops.ts`) where the world is to hand. `rollGear` takes an optional pick of entries. The three chances are `gear.enemyDropChance`, `enemyDropChanceStrong`, `enemyDropChanceElite`, on the panel; `gear.enemyDrops` turns it off. The arena never sets `floor`, so the parity hashes stand.
- `enemyDrops.test.ts`: the rules by role; three archers drop six ranged tier 1 to 2 pieces for two players at a chance of 1; a knight's are tier 3 melee; 400 grunts at 5% drop between 5 and 40; nothing in the arena or with the switch off.

check (834) and test:net green.

**Learned**

- With about ten enemies a room, a player now finds roughly one piece every two rooms on top of the big rooms' drop; the chances are on the panel for Michael to turn.

**Next**

- More crates, urns and boxes, in clusters, sometimes with gear.

## 2026-12-04: Session 311, progress to the next level on the hero screen, henchmen's too

**What changed**

- Michael, 4 Dec: "You should also be able to view your progress towards next level in the 'your hero' menu, and view that for each henchman as well." On the hero screen's Talents tab each weapon's card now says "1,240 / 2,000 XP to level 7" under its bar, and below them a card for each hired henchman (Garrick, Bryn, Tamsin): level, bar, kit and XP to the next, or "Held at level 12 by the Tavern" at its cap. The Bag and body tab's foot line leads with the weapon in hand's level and XP to the next.
- Henchmen's XP is what the village last banked (`OwnVillage.hench`), which since Session 307 is everything they earned once home; mid-run the party bar shows their live level.
- `ui/xpText.ts` (`xpToNext`); `tests/xp-text.ts`, in `npm run check`: into the level against its need, level 1, max level and the Tavern's cap.

check green (829 and the checks). Client only, so no `test:net`.

**Learned**

- The bars were there already, on the Talents tab only and without numbers; the progression note (one hero level) will rework this screen, so this stays a text line on the existing cards.

**Next**

- Enemies drop gear more often, matched to who dropped it.

## 2026-12-04: Session 310, "+N XP" over each enemy as it falls

**What changed**

- Michael, 4 Dec: "We should show XP callouts when we defeat enemies, to give a bit of a dopamine hit and show the player that they are progressing." When an enemy dies, a green "+N XP" rises over it, larger than a damage number: what the player earned from that enemy, their own hits on it summed and capped at its health, times `progression.xpPerDamage` (the sim's own rule, overkill not counted), whoever landed the last blow. An enemy the player never touched gives none. `render/xpCallout.ts` (`XpCallouts`), drawn by `FxView` through the damage numbers' layer; `hitFeel.xpCallouts` turns it off.
- `tests/xp-callout.ts`, in `npm run check`: an ally's killing blow calls out the 60 the player dealt; an 80 then a 500 heavy on a 100-health enemy is 100 (times 2 at `xpPerDamage` 2); no hits, no callout.

check green (829 and the checks). Client only, so no `test:net`.

**Learned**

- The player's own melee hits are the prediction's, so a kill the prediction guessed wrong (a priest's heal landing first) can show its callout a blow early or late; the number is still what the hits were worth.

**Next**

- The rest of the item: progress to the next level on the hero screen, the player's and each henchman's.

## 2026-12-04: Session 309, the goblins, pigs, hounds and wraiths stand out from the stone

**What changed**

- Michael, 4 Dec: "we should make them slightly more colorful (skeletons exempt) - they kinda just blend into the grey backgrounds of the dungeons." `render/enemyColour.ts`: as an enemy's view is built, every lit material of a kind that is not bones (the Warrens' goblins, War Pigs, Grubnose and the Cave Ogre; the Crypt's hounds and wraiths) has its saturation multiplied by `look.enemySaturation` (1.5) and its lightness lifted `look.enemyLift` (0.12) of the way to white, hue kept. Both are on the debug panel. Skeletons, bosses and the glowing parts are untouched.
- `tests/enemy-colour.ts`, in `npm run check`: six such kinds come out livelier in at least half their colours (most in all but one) and never duller or darker; five skeleton kinds are colour for colour as before.
- The variety half of the item ("they basically all look like skeletons") is a question in `decisions.md` Pending: goblins in the Crypt (A), new non-bone Crypt residents (B, recommended), or wait for the next dungeon types (C).

check green (829 and the checks). Client and the look's tuning only, so no `test:net`.

**Learned**

- Done once in the constructor, the lift costs nothing a frame and survives the figure merge (`merge.ts` keeps the materials, only regroups meshes).

**Next**

- XP callouts and progress to the next level (the dungeons-look-different item waits on the concept-art design note it goes with).

## 2026-12-04: Session 308, coin is always safe

**What changed**

- Michael, 4 Dec: "I think we may want to have coins be something that you keep even if you die. Those should always be considered 'safe'." A wipe now pays each player the run's coin, exactly what the gold ring home would have (`runPurse`: the purse from the floors before, the rooms cleared, the coin picked up or still lying about, at the floor's depth), in a new `coinKept` event; finds, the bag past its pocket, lumber and stone are lost as before. Behind `tuning.loop.coinSafe` (on).
- The browser adds it to the player's coin and the run summary's tally, and toasts "Kept N coin · Coin is always safe". The run line's "carrying ... at risk" no longer counts coin.
- `loop.test.ts`: a wipe with 50 coin in the purse and 10 picked up pays both players the full `runPurse` coin; with the switch off, nothing.

check (829) and test:net green.

**Learned**

- Henchmen and summons get no `coinKept`: coin is a player's, and the browser only reads its own id anyway.

**Next**

- More varied, more colourful enemies in the story dungeons.

## 2026-12-04: Session 307, henchmen keep their XP through a wipe

**What changed**

- Michael, 4 Dec: "Levels earned by henchmen look to be reset if you die in a dungeon? That shouldn't happen - exp should be 'sacred' and never taken back." Henchmen banked their XP only with a floor's bank, and `VillageRoom.welcomeHenchmen` set each hire home to its banked XP, so a wipe took back everything since the last bank. Now the village banks the arriving cards' XP (`bankHenchmen`, the most each kit has reached) before the Tavern settles them, and sends the village message so the owner's browser saves it too.
- A lone player sent home to a fresh village (no save yet) brings henchmen before the save: the room holds those cards and banks them when the save arrives.
- `henchmanGrow.test.ts`: a bow henchman at level 6 and 7 XP, banked at level 3, comes home from a wipe at level 6 and 7 XP, and the save says so.

check (828) and test:net green.

**Learned**

- The floor's `banked` event still carries the henchmen's XP; it now only matters for a run's floors that bank on the way down, since the trip home banks it anyway.

**Next**

- Coin is always safe: a wipe keeps the run's coin.
## 2026-12-04: Claude (local), the dungeon-scale note

**What changed**

- `docs/dungeon-scale.md` drafted for Michael's approval, from his 3 Dec asks (larger and more imposing rooms, not 10x10 boxes, verticality, a double jump and an unlockable glide) and his 4 Dec ask that dungeons look different from each other. Three steps: rooms that rise, that are not boxes, set pieces and each dungeon type its own stone, light, shapes and props, all with no engine change; then height inside rooms in the sim's heightfield (pits, ledges, pillar tops, bridges over drops) with the enemies' one-ledge rule grown into a graph per room; then the progression note's Double Jump and Glide cards as shortcuts and secrets, never the only way through. A build cut of nine items with gates; the height engine marked **(Fable)**, after the parity retirement.
- Three questions in `decisions.md` Pending: approve the note; one ground height under every point or floors over floors; what a fall costs. The backlog item marked drafted.

**Learned**

- The world is already a heightfield, not flat: `groundHeight` takes the highest surface under a point, heroes fall and land in `settleVertical` in the sim and prediction alike, and the arena's ledge has ramps the enemies use. What is missing is ground below a room's floor, raised surfaces inside a floor's rooms, and enemies that know more than one way up.
- The one new source of corrections height brings is a push prediction only guesses (knockback, an enemy's body) carrying a hero over an edge; stopping those at a drop, as a knockback already stops at higher ground, removes it.
- A dungeon type deliberately never changed the floor a seed builds; making it an input is safe, since every `FloorSpec` carries the type to the server and every browser.

**Next**

- Michael's answers. On A, the builder takes dressing by type (his "Dungeons that look different" item) first.
## 2026-12-04: Claude (local), a crowd's snapshots against the hosted server

**What changed**

No game code. `tests/crowd-timing.ts` (`npm run bench:crowd`) takes `--server wss://...`: it boots nothing, plays the frame-cost floor against that server with the browser's `ClientSession` and a listening bot, runs the room empty and then crowded (20 raised, three henchmen), skips the hitch phases (they measure the page), prints each phase's bytes on the wire as the socket delivered them and the count of gaps over 50, 100 and 200 ms, and probes the server's `/health` every 100 ms (a request the snapshots do not ride on). Before it leaves it puts back the tuning the crowd changed on the server (god mode, `combat.baseDamage`, `hirelings.attackEveryTicks`), reading what the server held after the welcome, and says so. The local mode is as it was.

Six hosted runs from the desktop (about 32 ms to `/health`), 20 s a phase, a fresh floor room each, nobody else on the server, the server already awake:

| | empty room | crowd |
|---|---|---|
| snapshot size | 1.16 KB (34 KB/s) | 5.7 KB p50, 6.5 max (147 to 170 KB/s) |
| arrival gap p50 | 33.2 to 33.4 ms | 33.0 to 33.1 (one run 21.5, catch-up bursts) |
| arrival gap p99 / max | 40 to 73 / 97 to 134 | 87 to 198 / 103 to 204 |
| gaps over 50 ms of 600 | 3 to 7 | 44 to 154 |
| lateness p99 / max (four runs at wall pace) | 13 to 66 / 69 to 102 | 97 to 232 / 132 to 301 |
| drawn delay the client settled on, p50 | 80 every run | 87, 122, 125, 150, 150, 150 |

Two of the six crowd runs ran behind wall time: 523 and 585 snapshots in 20 s against 600, lateness growing through the phase to 2.8 s and 0.6 s. Local, the same crowd (Session 290): gaps p99 36.7, at most 7 ms late, delay 80.

**Learned**

- The slow end is the hosted server, and the best-supported cause is its CPU, not the wire. A snapshot's bytes cannot make the server's own sim clock fall behind wall time, and two runs did; 1.4 Mbit/s is nothing for the link, and the empty room's snapshots cross the same path 33.3 ms apart with a 40 to 73 ms p99; the long gaps grow with the crowd by a factor of ten, the bytes by five. The `/health` probe agrees without proving it: median 31 to 35 ms in both phases, but in the run where the sim fell behind its tail went to p99 290 ms, max 407 (empty: 79, 81), and in the other two crowd runs to p99 132 and 96 (empty: 88, 63). The event loop was busy.
- The wire's own share is the empty room's: lateness p99 up to 66 ms and max up to 102 from this desktop, which the 80 ms floor absorbs (the client's delay stays 80). The crowd adds 100 to 230 ms at p99 on top, and that is what pins the delay at 132 to 150, as the 4 Dec desktop rerun found.
- What is not measured: a hosted tick. `HEARTHGATE_TIMING` is off on Render, so "ticks cost more than 16.7 ms there" is inferred (locally a crowd's tick is 1.5 ms at p50, so the free plan would be running 10 times slower or worse). One client, one network; a player far from Ohio adds to the empty room's numbers, not the crowd's.

**Next**

Michael's call, filed in `decisions.md` Pending: timing on Render for a day (recommended), a **(Fable)** item to cut the crowd's work per tick, or a paid instance. The backlog's crowd item carries the numbers.
## 2026-12-04: Claude (local), the concept-art note

**What changed**

Nothing in the game: a design note and the pictures and numbers behind it.

- `docs/look.md`, for Michael's approval: the game beside each concept image, what moves it toward them and what each change costs a frame, and six builder items with gates. It owns the figures, the light and the village; it points to the dungeon-scale, menus, progression and towns notes for the rest.
- `docs/screenshots/look/`: nine shots at 1920x1080 in the default retro look, headed Chrome on the GTX 1660 Super, from main at 4409bbe. `tests/look-shots.ts` takes them again (the hero walks there along `walkRoute` with W held and the camera steered, since there is no teleport; the village's party comes from a save with every tier at IV and three hires, since the village refuses cheats).
- `tests/look-cost.ts`: the frame-cost room and the built village timed with what the art asks for added by hand (more point lights, 300 candles apart and merged, more figures).
- Two questions in `decisions.md` Pending: approve the note; the village's time of day.

**Learned**

- Figures are the expensive thing: twelve more henchman-like figures in the village cost 22 fps (95 to 73, about 40 draws each with their shadows). 300 candles built one by one cost 13 fps; merged into two meshes, 2. Six more point lights cost 0 to 15 fps between passes.
- The bare built village draws 911 calls with nobody in it but the party, more than a crowded fight room's 850 in the same test, so its trees and props want merging before it fills.
- `tests/frame-cost.ts` read regular 63.3 and 80.8 fps (the first pass with 31 ms spikes while other sessions worked on the machine), retro 62.5 and 82.8, enemies hidden 138.8 and 147.3.
- Lava appears only from a run's second floor (seed 11's floor 2 has a hall of five strips); its glow and the bloom wash a boss's telegraph and the party to white, against the style guide's rule 7.
- A fresh save's hero wears nothing and is drawn as a grey-and-brown mannequin; the henchmen, dressed in their kits, are already the nearest thing to the cover's four.
- The village refuses cheats (`HostSession` checks `level.village`), so a scripted party there comes through the save's `hired` list.

**Next**

- Michael's answers in `decisions.md`; on approval the builder takes item 1, dusk and fire.
## 2026-12-04: Claude (local), the menus note, every screen pictured

**What changed**

- `docs/menus.md`, a draft for Michael's approval: every screen held to one yardstick (nothing needs text to explain it, one main action, icons with short labels, visible focus, keys, pad, mouse and touch alike, 14 px text, colour never alone, contrast), screen by screen with what to change, what the 3 Dec banners took away that nothing shows now, and ten builder items in order, each with a gate. It plans nothing for the screens the approved progression note replaces (the HUD's hero block, the Talents and Champion tabs) and says what the new ones should follow.
- 42 pictures in `docs/screenshots/menus/` (WebP, 2.6 MB): the title, the village HUD, the hero screen's three tabs, the four keepers' cards, Wren's menu and its random tab, the store, the Stag, the stash, the village map, pause, settings and controls, the fight's HUD and floor map, the death card, each at 1920x1080 and 390x844, in the desktop's own Chrome on its GPU. `tests/menus-shots.ts` takes them again with `npm run dev` running.
- Two questions in `decisions.md` Pending: approve the note, and whether the lost tellings come back as icons. The backlog item is marked drafted.

**Learned**

- Most screens end in a sentence of keys, and none can be closed by a tap: one shared prompt strip of key glyphs that are also buttons fixes both, so it is the first item.
- On a phone the hero screen's bag is cut to two of its four columns, Open Portal is below the fold, the Stag's cards cover the companions, and the floor map covers the hero's health; the game has no touch controls yet, so the phone pictures test layouts only.
- The rest room's banner was the only telling of which ring banks the run and which goes deeper; the boss roars were the only telling of the Gravehand's ring weaknesses, Grubnose's loot pile and which slams can be jumped.
- A fresh village's store has no stock (a plot has no shelves), so the store picture is the layout only; Aldous and Fenn were out of their cards' shots, worth a look in play.

**Next**

- Michael answers the two questions; on A the builder takes the prompt strip first.
## 2026-12-04: Claude (local), the solo-first note drafted

**What changed**

- `docs/solo-first.md`, the design note for "Solo first, friends optional", for Michael's approval. A solo game's host runs in a Web Worker in the player's browser: the same `HostSession`, with the village's and the run's rules lifted out of `server/src/rooms/` into `shared/` so the server and the worker run one copy. The page stays a joiner over a `WorkerLink` shaped like `ServerLink`, so prediction, the clock and the views are unchanged. The server is only for a party: Invite in the village moves it there at once (a hello already rebuilds a village from its save), and during a run at the next ring. Saves stay in the browser, with `persist()`, one tab at a time, and export and import. Solo gains a real pause and loses the server's sleep, deploys and lag. The cut is three deep-work cards (the lift, the worker, the invite), two builder sessions and Michael's evening, and lands before the towns note's town rooms.
- Three questions in `decisions.md` Pending (approve the note; rules 1 and 3; when a solo game becomes a party), A recommended on each. The backlog item is marked drafted.

**Learned**

- The server already guards nothing a solo player owns: the hero, bag, stash and village come from the browser's save in each hello. Moving solo into the browser changes who runs the fight, not what is trusted, and with trade gone rule 3's ledger has nothing left to guard.
- `HostSession` and the sim already run anywhere; what is tied to the server is about 650 lines of room rules in Colyseus classes. That lift is the real cost, and it touches every room the builder has added to since T3, so it wants a `FREEZE:` issue while it runs.

**Next**

- Michael's answers. On approval the deep-work lane takes the lift of the room rules first.

## 2026-12-04: Session 306, the gold banners leave the dungeons

**What changed**

- Michael, 4 Dec: "The Bold Yellow text that pops up at different intervals in the dungeons can be discarded." That is `RunUi`'s banner, 40 px gold over the middle of the screen for 2.6 s at every room's start and clear, the rest room, each boss roar and reinforcements. On a generated floor it now shows none of them; the words moved into `floorBanners` (exported, pure) behind `look.floorBanners`, off, so the panel can bring them back for a look.
- Kept: the arena's wave banners (the slice's test room, not a dungeon), the corner "Dungeon cleared" line with the count to the ring home, and the muted arrival and waiting prompts.
- `tests/floor-banners.ts`, in `npm run check`: six floor events give no banner; with the switch on they come back as they were.

check green (827 and the checks). Client and the look's switch only, so no `test:net`.

**Learned**

- Some of what the banners said (a boss's roar naming its next phase, "jump them") was the only telling of a mechanic; the menus note (a **(Fable)** design item) is where showing it without words belongs.

**Next**

- The current section's rest is **(Fable)** design and the parity retirement; the builder idles until one moves.

## 2026-12-04: Session 305, health carries through the ring to the next floor

**What changed**

- Michael, 4 Dec: "Health should remain wherever it was before entering the portal(s)." Every floor is its own room and a hero is built afresh from the loadout there, so the deeper ring healed everyone to full, henchmen too. Now `HostRoom.handOff` to a floor reads each hero's health (`HostSession.healthOf`) and the next room sets it on their hello (`awaitHealth`), the way focus already travels; henchmen carry theirs on their `HenchmanCard` (`hp`, only from `takeHenchmen(true)`). `keptHealth` caps it at the new room's maximum, and a hero carried through down arrives standing with 1, since a fresh room cannot start a bleed-out.
- Home to the village nothing changes: everyone arrives whole, and a stranger joining a floor is whole.
- `shared/src/game/healthKept.test.ts`: a hero at 37 and a henchman 41 short arrive so; the village's hand-off carries no health; the cap and the floor of 1.

check and test:net green.

**Learned**

- The village's ring into floor 1 goes through the same path, so a hero hurt in the village (nothing hurts there today) would keep it too.

**Next**

- Drop the bold yellow banners in the dungeons.
## 2026-12-04: Claude (local), the desktop reruns after Sessions 302 and 292

**What changed**

Nothing in the game: two desktop measurements, filed on their backlog items. GTX 1660 Super, Chrome headed, `npm run dev` on main 69bc73e (Sessions 292 and 302 in), 1080p.

- `npx tsx tests/frame-cost.ts` (vsync off, 20 enemies and three henchmen, ten looks, the second pass reversed). Frames a second, first pass then second: regular 71.5 and 93.8 (14.0 and 10.5 ms, p95 16.3 and 12.2, gpu 10.4 and 7.8), retro 75.5 and 86.3, the moon's shadow off 102.5 and 104, torches off 87 and 94, bloom off 90.8 and 93.3, pixel ratio 1 76.8 and 90.8, figures unmerged 79 and 79.3, all four off 98.5 and 113.5, enemies hidden 169 and 170. The "no enemy shadow" row (84.5 and 88.8) now changes nothing, since enemies cast none. Draws a frame: regular 1,256 and 1,203, shadow off 1,021 and 1,015, enemies hidden 632 and 678. 3 Dec: regular 62 to 78, shadow off 97 to 103.
- `ClientSession.drawDelayMs` and its target (`sync.delayTarget`) read on every animation frame for 15 s in the frame-cost room (seed 11, 24 pieces; empty, then god mode, three henchmen and 20 raised enemies as `frame-cost` raises them), the local client against the local server, then against `wss://hearthgate-8lrq.onrender.com`. A scratch script, not committed: it is `frame-cost`'s first 30 lines plus a per-frame read, 25 s after load.

| Drawn delay (ms) | empty | crowd |
|---|---|---|
| 1 Dec, local | 80 | 150 (cap) |
| 1 Dec, hosted | 124 | 150 (cap) |
| 4 Dec, local | 80 | 85.4, steady |
| 4 Dec, hosted, run 1 | 80 (95 for the first 5 s) | 150 from the spawn, 15 s |
| 4 Dec, hosted, run 2 | 88 | 88, then 108, then 132 |

**Learned**

- The blobs took the enemies out of the shadow pass (about 570 draws to about 235) and regular reads 72 to 94 against 62 to 78, but the two passes differ by 20 fps on the same look (retro too), so part of that is a GPU warming up and a boost clock, not the cut. Shadows off barely moved (103 and 104), so what is left of the shadow pass is the heroes', the props' and the floor's, and it still costs 10 to 31 fps. The 60 Hz screen's bar is met in both passes; 120 is not.
- Enemies hidden is 170 fps against about 83 drawn: 20 figures are still half the frame, split between their 570 draws and the render CPU (4.6 ms with them hidden, 9.2 drawn).
- The clock fix works where the page was the cause: locally a 200 ms frame at the spawn left the delay at 85. Hosted, run 1 had no long frame (longest 35.7 ms) and still went to 150 the moment the crowd was raised, so the rest of the 1 Dec pin is late snapshots from Render's free plan or the wire, not the page. Run 2's steps (108, then 132) look like a few late snapshots each widening the target.
- A read in the first 20 s after load pins at 150 for the whole 15 s however good the room is (the load's long frames sit in the clock's window; the slew down is 10 ms a second). My first local read did this; read late.
- The hosted run raised the server's god mode, `combat.baseDamage` and `hirelings.attackEveryTicks` (tuning is one per process); the script put all three back.

**Next**

- Builder: `tests/crowd-timing.ts`'s listening bot against the hosted server, for a crowd's snapshot gaps and lateness over the real network (no browser), then the producer asks Michael about `HEARTHGATE_TIMING=1` on the Render service if the server is the slow end.
- Michael's word on the graphics bar: his screen is 60 Hz, which regular graphics now meets. If 120 stands, the cut is the moon's shadow fitted to the party's neighbourhood, then the enemies' draws.
## 2026-12-04: Claude (local), the progression note for strict classes

**What changed**

- `docs/progression.md` rewritten for Michael's 4 Dec answers (approved as written, strict classes, the specializations' best abilities as cards). New Classes section: the cover's four, each with its weapons, off-hands and armour from today's catalogue (Knight: sword, mace, axe, warhammer, shields, metal; Sorceress: staff, wand, sceptre, tome, focus orb, cloth; Ranger: shortbow, longbow, crossbow, buckler, arrows, hide; Rogue: daggers, throwing knives, parrying dagger, hand crossbow, hide), how an old save picks its class, henchmen as a class each with a fourth hire for the Rogue, the store and drops.
- The card list: 20 cards a class and 6 shared (Full Chain, Double Jump, Fleet, Glide, Second Wind, Deep Belt) over the 13 choice levels, drawn from the ten specializations' abilities, signatures, trees and Crescendos; four kinds (ability, upgrade, passive, move), an upgrade waiting for its ability. Seven are marked new; the rest name where they are in the code today.
- The build cut now has classes (after one hero level, before the cards), class abilities, and the store and drops by class: ten builder items copied into `docs/backlog.md` after the parity item, which none of them may pass. The progression item is checked and its stale "Waits on Pending" gone. The design doc's "There are no classes" line is rewritten.
- Two questions in `decisions.md` Pending: a second hero of another class, and which classes a drop is for (A recommended on both).

**Learned**

- Limiting armour by class as well as weapons costs almost nothing in play, since the mismatch rule already pushed each hero into one kind, and it lets that rule go. The note says it goes one step past Michael's answer.
- The Rogue is the only class whose weapons span two styles (daggers fight as the sword, knives as the bow), so abilities have to belong to the class rather than the style. The other three map onto one style each.

**Next**

- The deep-work lane retires the parity hashes when Michael starts the card; then the builder takes the cut top down, stamina first.
- The producer carries the two Pending questions to Michael before the cut reaches item 10 (the store and drops).
## 2026-12-04: Claude (local), the towns note drafted

**What changed**

- `docs/towns.md`, the design note in Phase 3's place, for Michael's approval, from his 4 Dec shape and his yes to all four reasons to build a town: four towns (today's village as Hearthwick, then Mossford, Cinderholt and Rimeholm, working names), each with its own portal onto four or five story dungeons of one type and a boss, and one thing no other town does (Tavern companions, Alchemist potions, Forge gear, Enchanter enchantments). Tiers III and IV need other towns' materials (one each: grave silver, heartwood, ember ore, rime crystal), in one purse for all towns; a road's shrine tier (II, III, IV) never needs a material from past it. The road is an outdoor run of ambushes with a camp between stretches, ending at the next town's gatehouse; a new town starts half-ruined; the Hearthgate's four seals light on the skyline (ember when a town's boss falls, full when its own building reaches IV); towns are a moment apart from any gate's road map; a friend plays in your world. Open land is weighed last. The build cut ends the phase at town two, with Michael's solo evening as its gate.
- Three questions in `decisions.md` Pending (approve the note; does a new town start ruined; does a friend's world open towns in yours), A recommended on each. The backlog item is marked drafted.

**Learned**

- Locking each road behind a shrine tier and each tier behind other towns' materials can make a loop (a road wanting a material only the town past it drops). The note's table is drawn so it cannot, and says so; any later change to it needs the same check.
- Towns ask little of the fight: the road reuses the floor generator and the rest room, so most of the new work is a world save, an outdoor kit and look, and one roster and boss per town (each about the size of E1i's Warrens).

**Next**

- Michael's answers. On approval the deep-work lane takes the world save (today's `VillageSave` becomes town one), the builder the note's cut, and the design doc's Regions section and Phase 3 milestone are rewritten from it.

## 2026-12-04: Session 304, the Shift and Ctrl test holds on any page

**What changed**

- `tests/shift-ctrl.e2e.ts` (the critic, 4 Dec): from the village spawn W meets a wall about 10 m on, and a 600 ms walk straight into a 600 ms sprint reached it at 30 fps, so the sprint read 0. Now each stretch starts from rest and lasts 450 ms, and the test takes its fastest reading (walk 5.5, sprint 8 m/s every run here). This half went out in Session 303's commit by mistake (an `add -A`); this session finishes it.
- The dodge half failed 1 in 6 the same way the critic's runs could: the headless page here runs 80 to 150 ms frames, and a poll from the test, waiting on the page, can straddle the whole 420 ms roll. The roll is now read in the page after every frame's step, a roll or a spent charge (back after 1.2 s) counting.
- 10 of 10 green; the old test failed 1 of 2.

**Learned**

- Polling a hero's mode from Playwright is unreliable for anything shorter than about half a second on a slow page; read it in the page per frame.

**Next**

- Nothing left for the builder in the current section: the rest is **(Fable)** design notes and the parity retirement, which comes before the progression note's cut (Michael's A, 4 Dec).

## 2026-12-04: Session 303, a slow page counts its time once

**What changed**

- The critic's bug from this morning: when a frame ran past 100 ms the keep-alive worker stepped the loop at `performance.now()`, and the next animation frame, stamped with the vsync it was due at, often came in earlier; `update` clamped that step to 0 but set its clock back to the earlier stamp, so the next step counted the overlap again (the critic measured 85.4 s of steps over 71.7 s, and pages sending up to 71 commands a second against the server's 60 ticks, then dropped as a flood). The clock now never moves back (`stepFrameClock`, `client/src/game/frameClock.ts`): a stamp behind it is a zero step and the clock stays where it was.
- `tests/frame-clock.ts`, in `npm run check`: 400 frames of 150 to 470 ms with the worker stepping as each ends and the next stamp up to 16 ms earlier sum to the wall time exactly; the old rule counts 2.6% more on the same script.

**Learned**

- The 19% the critic saw needs more than one overlap a frame; the model here gives one, so it proves the mechanism, not the size. A desktop at 60 fps never reaches the worker, so nothing changes there.

**Next**

- The critic's next two-page run with the pointer locked says whether commands a second now stay at or under the server's ticks. Then `tests/shift-ctrl.e2e.ts`.

## 2026-12-04: Session 302, enemies drop out of the shadow pass

**What changed**

- The 3 Dec desktop rerun's next cut (GTX 1660 Super, 20 enemies and three henchmen: 62 to 78 fps, 97 to 103 with the moon's shadow off, 82 with enemy shadows alone off). Enemies now cast nothing into the moon's shadow map and draw a soft dark disc under their feet instead (`look.enemyBlobShadows`, on): one draw a figure, all the crowd's blobs on one material and one disc, so one program. Heroes and henchmen keep their real shadows.
- The blob is sized by the kind's collision radius (`look.blobScale` 1.5) at `look.blobOpacity` 0.55, both on the panel; it stays on the floor under a hop or a launched corpse and shrinks as a body climbs out at spawn or sinks away in death. Its fall-off is made in code, not a canvas, so the Node draw counts build it.
- `tests/enemy-draws.ts`: every kind casts nothing and draws one blob, on the one shared material, held on the floor under a hop; with the switch off a grunt casts again. Counts: a grunt 19 draws and 15 shadow draws to 20 and 0, an archer 38 and 20 to 39 and 0; all 33 kinds 403 shadow draws to none.

check green (821 and the draw checks). Client only, so no `test:net`.

**Learned**

The headless count says the shadow pass loses every enemy draw; only the desktop says what that buys in frames, and the rerun put enemy shadows alone at about 82 fps against 75.

**Next**

**(local)** One more desktop rerun of `tests/frame-cost.ts` with this in, regular graphics, 20 enemies and three henchmen. Past that, the backlog's note stands: Michael's screen runs at 60 Hz, so the 120 bar wants his word before more cuts.

## 2026-12-04: Session 301, the rhythm bar goes

**What changed**

- Michael, 3 Dec: "I hardly notice it and don't find it that compelling." `tuning.flow.enabled` is now false by default, so no hero keeps a meter: the HUD's Flow bar never shows, the fight music adds no Flow layers, the sword trail runs at its untiered heat, and attacks run at the untiered speed. The code stays until the progression note says what becomes of it (`docs/progression.md` proposes it goes).
- `shared/src/sim/flow.test.ts` turns Flow on for its own tests and checks the default is off. CLAUDE.md's Flow line says so.

check green (821), test:net green.

**Learned**

With Flow off, the ten specializations' level-50 Crescendos (which fire with Flow's Crescendo) and the Druid's Bloom root (from Flow II) no longer fire. Michael's progression note retires both, so nothing was rewired; if the note is not approved, they need their own trigger.

**Next**

The builder's 3 Dec asks are all built. The rest of the section is design notes for the deep-work lane and Michael's answers on the progression note.

## 2026-12-04: Session 300, a double click wears at Marta's stash

**What changed**

- The last of Michael's pick up and put down (3 Dec: "Double-clicking should equip if it can be equipped"): at Marta's stash a double click on a bag item wears it, and J or RT does the same for the chosen one, as on the hero screen. What it replaces takes its space. Timed by the screen, as the hero screen's is (Session 298): every click redraws the grid. A stash item says to take it into the bag first.
- J or RT used to send an item across at the stash, beside X or Q; X or Q still do, and the footer names all three.
- `Game`: a wear at the stash sends the new loadout and plays the item's sound, as the hero screen's does.
- `tests/bag-pocket.e2e.ts`: a double click on a sword in the bag wears it and leaves the old weapon in its space; J wears a staff.

check green. Client only, so no `test:net`. The item is done; its gate (a mouse alone and keys alone) is Michael's to feel.

**Learned**

Nothing new: the double click had to be timed by hand here for the same reason as on the hero screen.

**Next**

The rhythm bar goes: `flow.enabled` off by default, its bar and beat sounds gone.

## 2026-12-04: Session 299, the lifted item follows the pointer, and the pocket is its own row

**What changed**

- Michael, 3 Dec: "left-click to select, which lifts it from the container. You can then place it in a new spot." A lifted item now rides under the pointer (`client/src/ui/heldItem.ts`, `HeldGhost`) on the hero screen and at Marta's stash, and its own space draws empty with a dashed gold edge. Moved by keys or a pad, it sits over the chosen space instead. It never takes a click; the space beneath it does.
- The safe pocket (D5) is its own row on both screens, set apart in a teal box under a lock and "Kept if you fall"; the rest of the bag starts on a fresh row beneath it. The cursor's steps follow the rows as drawn (the hero screen's `cells(pocket)`, the stash's `bagAt`), so up from the bag's first row reaches the pocket.
- Marta's stash already took a click to lift and put down, and keys and a pad, since P9; it now shows the same pocket and the same riding item.
- `tests/bag-pocket.e2e.ts`: the pocket box with its lock and words and as many spaces as `pocketSize`; a sword clicked up rides within 4 px of the pointer and its space shows no picture; put into the pocket; at the stash, into the stash and back into the pocket.

check green. Client only, so no `test:net`.

**Learned**

The stash had the clicks all along (P9); the missing parts of the item were how it looked. At a phone's 390 px the hero screen's bag runs past the card's edge, as it did before this change: the bag and body are 500 px wide.

**Next**

The last of the item: a double click at the stash wears a bag item (the hero screen has it), and a pad's second button to wear there. Then the rhythm bar comes off.

## 2026-12-04: Session 298, pick up and put down with a mouse on the hero screen (part one)

**What changed**

- Michael, 3 Dec: "left-click to select, which lifts it from the container. You can then place it in a new spot... Double-clicking should equip." The hero screen's keys and pad already lifted and put down (F or A, since 30 Oct); a click only moved the cursor, and a second click on the chosen space wore it.
- `client/src/ui/EquipScreen.ts`: a click on a space lifts what is there and a click on another puts it down (swapping, or onto the worn slot it fits, with the same words when it does not), across the bag, the pocket and the worn slots. Two clicks on one space within 400 ms wear it or take it off. Timed by the screen itself: every click redraws the grid, so the browser's own `dblclick` went to a button no longer in the page.
- `tests/bag-mouse.e2e.ts`: a sword clicked in space 6 and then on space 10 moves there; a double click on it wears it.

check green. Client only, so no `test:net`.

**Learned**

A redraw on every click loses the browser's double click the same way the hire board lost its clicks (Session 297); any screen that rebuilds its buttons on a click has to time its own.

**Next**

The rest of the item: the lifted item following the pointer with its space shown empty; Marta's stash taking the same clicks (and the keys and pad, across bag and stash); the safe pocket drawn as its own row with a lock and "Kept if you fall".

## 2026-12-04: Session 297, a click hires at the Tavern, and a hire sounds like a purchase

**What changed**

- Michael, 3 Dec: "You cannot click with the mouse to hire companions. Also there is no sound that confirms the purchase / hire." The cause: `Game` updates Fenn's board every frame and `HireScreen.render` rebuilt its buttons every time, so a button pressed in one frame was a different element by the release and the click landed nowhere. Keys and the pad were never affected.
- `client/src/ui/HireScreen.ts`: the board is redrawn only when what it shows changes (the keeper card already did this).
- `client/src/game/Game.ts`: the room's `hired` answer plays the coins' clinks, as a buy and a sale do; a build already plays its fanfare. The hire's toast and the coin going down already happen on the same answer.
- `tests/hire-click.e2e.ts`: a press and a release 120 ms apart on Hire asks the room to hire. It fails without the fix and passes with it.

check green. Client only, so no `test:net`.

**Learned**

Of the keeper screens only the hire board was redrawn each frame; the keeper card keys its redraw on what it shows, and the store, the stash and Wren's menu redraw only on an answer or a key, so their clicks were never lost.

**Next**

Pick up and put down on the hero screen and at Marta's stash, with the safe pocket drawn as its own row.

## 2026-12-04: Session 296, hires stay hired

**What changed**

- Michael, 3 Dec: "I am constantly having to re-hire companions, so i just keep burning gold on them." A hire was only a player in the village room's session, so a reload, a restart or the room closing sent them away and he paid again.
- `shared/src/game/villageSave.ts`: `VillageSave.hired`, the kits the owner has hired and not dismissed, checked on read (kits there are, each once) and sent in the village's view.
- `server/src/rooms/VillageRoom.ts`: the owner's hire adds its kit to the save and tells the village; the owner's dismissal at the Tavern takes it out. A fresh village room (the first save a hello brings) welcomes the hires back beside the owner, at the XP they banked, within the Tavern's count and the party's four, and sends no `hired`, so no coin. A visitor's hire is not written into the host's save.
- The browser keeps `hired` with the rest of its village (`Profile`, `ClientSession.villageOnly`, `Game`'s village message). `ServerLink.close()` now lets go of its room first, so leaving on purpose is not read as the server going away (Session 293); `ClientSession.close()` for the tests.
- `villageSave.test.ts` (3 tests); `tests/hires-kept.ts` in `npm run test:net`: hire a bow (150 coin), reload into a fresh village room, the bow is at your side and no coin was asked; dismissed, gone from party and save.

check and test:net green.

**Learned**

A hire's XP was already kept by kit (P12), so a hire coming back at its banked level needed only the list of who is hired.

**Next**

The keeper cards answering a click with a sound, then pick up and put down.

## 2026-12-04: Session 295, sprint held on Shift again, dodge on Ctrl, full screen locks the keys

**What changed**

- Michael, 3 Dec: "Control and Shift should swap back. Shift is better for sprint." `client/src/input/bindings.ts`: `sprint` is held on Shift, `dodge` is Ctrl; the double W tap still starts a toggled sprint (`sprintToggle` has no key of its own now). Pads unchanged (B dodges, the left stick click sprints).
- Full screen: the pause menu has a "Full screen" button (keys and pad reach it as the other pause buttons; it toggles). On `fullscreenchange` the game calls `navigator.keyboard.lock(GAME_KEYS)`: W, A, S, D, N and every letter, digit and Tab the game binds, so Ctrl+W, Ctrl+T and Ctrl+N reach the game rather than the browser. Escape is left out, so it still lets go of the pointer and of full screen as before. Leaving full screen unlocks.
- Windowed: no page can stop Ctrl+W, so the "Leave site?" guard (while the pointer is locked) stays, and now guards the dodge. Not tested in a headed Chrome: the cloud has none, and headless Chromium does not run the browser's own shortcuts.
- The controls list reads "Hold Shift, or double-tap W" for sprint and "Ctrl" for dodge. The lag lab's Alpha holds Shift to sprint and taps Ctrl to dodge, the same draws from its seeded schedule.
- `tests/controls-keys.ts`: the new bindings and `GAME_KEYS` (W, T, N, the move keys in; Escape, mouse and wheel out). `tests/shift-ctrl.e2e.ts`: on a real page, W with Shift held runs faster than W alone, and a Ctrl press puts the hero in a dodge.

check green, the two browser tests green. Client only, so no `test:net`.

**Learned**

On Windows a key's auto-repeat moves to the last key pressed, so holding W and tapping Ctrl repeats Ctrl, not W; Ctrl+W windowed needs W pressed while Ctrl is down, which a dodge tapped mid-run can still do.

**Next**

Michael, windowed in Chrome: run forward and dodge with Ctrl a few times; if the "Leave site?" box ever shows, say so and the dodge can go back to Shift windowed. Then hires that stay hired.

## 2026-12-04: Session 294, the cover on the title screen

**What changed**

- Michael's ask of 3 Dec ("add this as the cover art"): `docs/art/look/00-cover.webp` copied to `client/public/cover.webp` (606 KB) and drawn behind the title screen's menu.
- `client/src/theme.css`: the cover is drawn whole (`contain`, never cropped) over a blurred, darkened fill of itself, so the screen's sides are the picture's own colours rather than black bars. Wide screens centre it with the menu on the left over the old gradient; a tall screen (a phone) puts it at the top, logo whole, and the menu along the bottom at full width. The title's buttons are 48 px tall now (they were about 37; rule 5).
- `client/src/ui/TitleScreen.ts`: the cover carries the logo's own lettering, so the drawn pixel logo and its "A combat slice" line step aside once the picture has loaded; a page that cannot fetch it keeps the old title.
- `tests/title-cover.e2e.ts` (`npm run test:e2e`): at 1920x1080 and 390x844 the picture fits its box whole and fills one side of it, every visible title button is at least 48 px, the drawn logo is hidden. Both pass; screenshots looked right at both sizes and at 1366x768.

check green. Client only, so no `test:net`.

**Learned**

The title's buttons had been under the 48 px rule since M6; nothing measured them.

**Next**

Sprint back on Shift, dodge on Ctrl, with the keyboard lock in fullscreen.

## 2026-12-04: Session 293, a deploy no longer strands a player: docs pushes deploy nothing, and a lost room takes you home

**What changed**

- The 3 Dec playtest's top ask: two of Michael's drops were the 22:56 and 23:02 pushes to main, docs included, each a server redeploy.
- `render.yaml`: both services get a `buildFilter`. The server deploys only on `server/`, `shared/`, the root package and tsconfig files and `render.yaml`; the client on `client/`, `shared/` and the same root files. Markdown anywhere and `*.test.ts` never deploy. A docs-only push (critic, producer, decisions) now leaves the hosted server's uptime unbroken; the producer or Michael checks it on the next one.
- `client/src/net/ServerLink.ts`: a room that closes under the browser reports its close code, and `home()` asks for a fresh village every 2 s for up to 150 s (Render's deploy brings the new server up in about a minute), then gives up with the plain "Could not reach the server".
- `client/src/game/ClientSession.ts`: on a room closing (anything but the input-flood kick, 4001) the browser drops the old room as a hand-off does, reads "The server restarted. Taking you home…" on the loading screen, and lands in a village of its own. Before, it sat on a dead room reading "Lost the connection to the server".
- `tests/server-restart.ts` in `npm run test:net`: a ClientSession playing in the arena, the server sent SIGTERM as Render sends it, the line shown, the server booted again on the same port, the browser playing in a fresh village.

check and test:net green.

**Learned**

- Render's `buildFilter` applies only to auto-deploys from a push; a manual deploy or a blueprint sync still deploys, which is what we want.
- What is lost on a restart is what any wipe loses: the floor's unbanked finds. The village save lives in the browser, so the village it comes home to is the one it left, rebuilt from that save.

**Next**

The cover on the title screen, then Shift for sprint.
## 2026-12-04: Claude (local), the night's decisions and the progression draft

**What changed**

- Recorded Michael's answers from the evening: Phase 3 as planned (trade, town types) scrapped; towns, each with its own portal and 4 or 5 dungeons, in its place, with all four reasons to build one up (a thing only it does, upgrades needing other towns' drops, building as the way onward, the Hearthgate as the goal); "more overworld" as outside the walls first; the parity hashes retired after the progression note.
- The look: his cover and ten concept images in `docs/art/look/` (WebP, made in headless Chromium), the style guide rewritten from them, the October boards and the design doc's art section marked replaced; the cover on the title screen is a builder item.
- `docs/progression.md`, a draft for his approval: one hero level; Health, Magicka and Stamina; bars that grow on their own and cards at set levels; what becomes of every system today. Three questions in `decisions.md` Pending.

**Learned**

- A new player meets about 14 numbers or currencies in the first hour, and no ability or move costs anything but a cooldown: there is no resource in the game today, so Stamina and Magicka are new state, not a rename.
- The ten specializations (1,718 lines) are the largest part of the progression and need level 10, about eight runs, before a player sees one.

**Next**

Michael: the three questions in `decisions.md`. The producer: merge PR 243 and this branch (docs only). The builder: the six asks from 3 Dec, restarts first.

## 2026-12-04: Session 292, the drawn delay ignores the page's own long frames

**What changed**

- The **(Fable)** item from Session 290 (card `crowd-clock`, Michael's A of 3–4 Dec): after a hitch, Chrome runs the overdue frame before the snapshots that queued behind it, and since a snapshot is stamped when `ClientSession` takes it, that frame measured a wait as long as the hitch and pinned the delay target near its 150 ms cap for the clock's 20 s window.
- `shared/src/net/clock.ts`: a `stepClock` more than two snapshot intervals (66.7 ms) after the last is a stall of this page. The part of it since the newest snapshot arrived goes into `ClockSync.stalled`, which every wait measured is reduced by until the next snapshot (`addArrivalSample` clears it). The wait now counts only the time frames were running, as the file's comment always meant. Everything else is as it was: the least-delayed offset over 20 s, 10 ms/s slew, a 250 ms error taken at once, 80 ms floor, `lagGraceMs` cap, real late snapshots followed. No new tuning value. Pure, as before: it reads only the `now` it is passed.
- `clock.test.ts`: hitches of 100, 130, 300 and 1000 ms every 3 s, frame first or messages first, leave the target at 80 ms (fails without the fix); a page at 30 fps still measures every wait; a 100 ms late snapshot between hitches still widens the target, and so does a snapshot that stays late after a stall (the frames after it see it). The "never jumps" test now steps at 60 fps, since its one 399 ms step is what this change stops reading as lateness.
- `npm run bench:crowd`'s frame-first phase is now a check, not an info line: target max **138.5 ms before, 80.0 after**; the other phases unchanged at 80.
- CLAUDE.md's Drawing paragraph says so.

check green (820 tests; parity hashes unchanged, this is not the fight) and test:net green.

**The lag lab** (`npm run lab -- --seconds 60`, this cloud box, before on origin/main in a worktree, after on this branch):

| row | corr/min before → after | holds/min | drawn delay | fps (A/B) |
|---|---|---|---|---|
| 0 ms | 54 → 35 | 10 → 10 | 150 → 150 | 31/33 → 40/43 |
| 50 ms | 76 → 33 | 13 → 12 | 150 → 150 | 34/35 → 39/41 |
| 150 ms | 75 → 74 | 12 → 7 | 150 → 150 | 37/39 → 39/41 |
| 50 ms ±20, 2% loss | 54 → 95 | 22 → 30 | 150 → 150 | 37/39 → 38/40 |

**Learned**

- The lab here cannot show this fix: both builds sit at the 150 ms cap on every row, as the critic's 3 Dec run did. Its pages run software GL at 30 to 40 fps with 250 ms of inputs in flight on a 0 ms link, so snapshots genuinely reach the page's script late; the frames are under the 66.7 ms stall line, so the clock follows them as it should. The lossy row still widens (to the cap) after the fix, which is the half of the proof the lab can give. Corrections and holds move with the box's frame rate run to run (the critic's spread since October); nothing in them is this change, which touches only the drawn clock.
- The proof of the frame-first case is the bench, which runs the browser's own `ClientSession` at 60 frames a second with a 130 ms hitch every 3 s.
- A step of 33 to 67 ms is still measured in full: at 30 fps that is every frame and must be. A 50 ms hitch can lift the target to about 85 ms; small, and the price of not losing a slow page's real waits.

**Next**

A desktop reading of `ClientSession.drawDelayMs` in the frame-cost room's crowd (Claude (local)) to see the 150 ms cap of 1 Dec come down; the crowd's long frames themselves stay the **(local)** item.

## 2026-12-03: Claude (local), the 3 Dec playtest filed, E1 closed, and the desktop rerun

**What changed**

- Michael played the hosted build solo tonight, could not reach some bosses for the server dropping, and closed E1: "Let's assume those all played fine - please unblock anything holding back further development." His notes are in `playtest-notes.md` (3 Dec), verbatim.
- The backlog's E1 section is closed and the Gravehand's playtest ticked on his word. A new current section, "After E1: the 3 Dec playtest", holds his six direct asks for the builder (server restarts, Shift and Ctrl swapped back, hires that stay hired, keeper cards that take a click and play a sound, pick up and put down with a visible safe pocket, the rhythm bar off) and five design items. Phase 3 waits on three questions in `decisions.md` Pending (the direction, A recommended: Phase 3 waits for four short design notes; the slice's parity hashes, A recommended: retire them once the progression note is approved; what "more overworld" means). CLAUDE.md's current-work line follows.
- `tests/frame-cost.ts` rerun on the GTX 1660 Super (1080p, vsync off, 20 enemies, three henchmen, `npm run dev` on main 4fa05b8), two passes: regular 62 to 78 fps, retro 63, unmerged 64 to 65, the moon's shadow off 97 to 103, enemy shadows off 82, torches or bloom off unchanged, enemies hidden 150. The numbers are in the graphics item, which loses its **(local)** mark. No game code changed.

**Learned**

- The "crashes" were at least partly deploys: main was pushed at 22:56 and 23:02 Central while he played, and `render.yaml` redeploys the server on every push to main, docs included. Render's logs were not read, so a crash of the server's own is not ruled out.
- His "constantly re-hiring" is a real gap, not a feel: a hire is a player in the village room's session and the save keeps only XP by kit, so every reload, restart or closed room loses them, and he pays again.
- Sessions 288 and 289 (frozen matrices, one program lookup) did not move the desktop's number: 74 on 1 Dec, about 75 now. The shadow pass is the lever left (a third of the frame); with every cost off, 20 figures still hold the frame near 100, so the 120 bar may want Michael's word on a 60 Hz screen.
- From 4 to 21 Nov the builder logged 8 to 39 sessions a day. Since then, 1 to 4: every open item needed Michael, this desktop or a deep-work card, so most hourly runs ended idle.

**Next**

The builder: the six asks, restarts first. Michael: the three questions in `decisions.md`. The deep-work lane: the progression note once the direction is answered.

## 2026-12-03: Session 291, a party frame counts a down hero up, not a frozen bleed-out

**What changed**

- The critic's bug of 3 Dec: a hero downed outside a room's fight showed "down 30s" on everyone else's party frame, never counting. Out of a run's fight `stepPlayer` stands a downed hero up alone on `downTime` and never ticks `bleed`, but `PartyUi` read `bleed` whenever it was set.
- `client/src/ui/PartyUi.ts`'s `downWords(p, inRun)`, with `inRun` from the run's phase as the HUD takes it: out of a fight the frame reads "up in Ns" from `downTime` (as the hero's own HUD reads "back up in N"), or plain "down" once that has run out (a wiped floor); in a fight it keeps the bleed-out left, "out", or the slice's plain "down". Henchmen's frames follow the same rule.
- `tests/party-down.ts` in `npm run check`.

check green. Client UI only, so no `test:net`.

**Learned**

The HUD and the party frame each decided a down hero's words; only the HUD knew that the bleed-out runs only in a fight.

**Next**

The crowd's clock fix is a **(Fable)** item; the graphics cost and the crowd's long frames wait on the desktop **(local)**; the Gravehand waits on Michael's playtest.

## 2026-12-03: Session 290, a crowd's snapshots are on time; the page's own long frame pins the drawn delay

**What changed**

- The crowd item's builder step, from the 1 Dec desktop rerun (the drawn delay pinned at its 150 ms cap with 20 enemies and three henchmen, local server or hosted, the page at 60 fps): find where the snapshots go late.
- `server/src/rooms/timing.ts`: under `HEARTHGATE_TIMING=1` each room prints a `timing` line every 5 s: a whole `HostSession.tick` (its snapshot's send included), `toWire` alone, `broadcast` alone, the wall time between snapshot sends and the ticks a pump ran back to back. Off, the room does nothing new.
- `tests/crowd-timing.ts` (`npm run bench:crowd`): boots a dev server with the timing on, opens the frame-cost floor (seed 11, 24 pieces) with the browser's own `ClientSession` at 60 frames a second, a listening bot beside it, and reads the room empty, then crowded (god mode, three henchmen, 20 brutes and archers raised as `frame-cost.ts` raises them), then crowded with one 130 ms frame every 3 s, the next frame run after the snapshots that queued ("messages first") or before them ("frame first"). It fails if the crowd alone, or a hitch taken in the first order, moves the delay target off its 80 ms floor.
- The backlog's crowd item carries the numbers; a new **(Fable)** item holds the clock fix.

check and test:net green.

**Learned**

- The server and the wire keep time in a crowd: tick p50 1.5 ms, p99 4.7, max 8.9 against 16.7; packing p99 0.5 ms and broadcast 0.5; sends 33.3 ms apart (p99 37.6), never a catch-up burst. A bot's snapshots arrive 33.3 ms apart (p99 36.7), at most 7 ms late, and `ClientSession` in Node holds 80 ms. Session 86's 46 KB snapshot is about 11 KB since the rows; nothing there is slow.
- What pins the delay is the page. `ClientSession` stamps a snapshot when it takes it, so a frame that runs after a hitch and before the snapshots that queued behind it measures a wait as long as the hitch: the target went to 140 ms on a 130 ms hitch (the cap at 150 on a longer one), and stays for the clock's 20 s window. Chrome renders first when a frame is overdue, so on the desktop this is the order; a crowd has long frames (figures built as enemies spawn, shaders compiled, collections). The clock's own comment says a client stall should not read as lateness; in this order it does.

**Next**

The clock fix is netcode, so it is a **(Fable)** item for a card. For the desktop, **(local)**: which frames in a crowd run long, read with the delay target frame by frame.

## 2026-12-02: Session 289, three no longer chooses a figure's shader program on every draw

**What changed**

- The 1 Dec rerun's second cut: the program lookup (`getParameters`, `getProgram`, `setProgram`, about 14% of the crowded frame on the GTX 1660 Super). The cause was Session 286's skinned limbs: they were drawn with the same material as the figure's rigid parts, and three keeps one program a material and checks on each draw that it was built for that kind of mesh, so a material drawn by a skinned limb and a rigid mesh in turn chose its program again on every draw. The moon's shadow pass did the same with the one depth material three draws every caster with.
- `merge.ts`'s `skinMaterial`: a skinned limb draws with its own material, one a source material shared by every figure, whose every property but its identity reads and writes the source's, so a hit's flash, a frost tint, a fade or a `needsUpdate` on the source reaches the limbs as before. `sourceMaterial` gives the source back. Skinned limbs cast their shadow through one depth material of their own (`customDepthMaterial`).
- `tests/enemy-draws.ts`: across all 33 kinds no material is drawn by a skinned limb and a rigid mesh alike, and every skinned caster has its own depth material (fails with the fix taken out: the Wraith-bone colour `d6c9a8` drawn both ways); a limb's material follows its source's flash, tint, opacity, transparency and version, and writes back. The figures still draw the same triangles where they did, paired by source material.
- Measured in headless Chromium on the frame-cost room (seed 11, 24 pieces, 20 brutes and archers, three henchmen, about 1,560 draws a frame), counting three's program-cache lookups through `customProgramCacheKey`: 134 a frame to 4. The render call's CPU time in software GL, 12.2 to 10.7 ms a frame (software GL, so only the direction counts).

check green and the client builds. No server, net or sim code changed, so no `test:net`.

**Learned**

Merging cut draws a third and bought 4% on the desktop partly because it added this: before Session 286 every mesh of a material was the same kind, so the lookups only began when the limbs were skinned. Sharing a material between a `SkinnedMesh` and a `Mesh` costs a full program lookup a draw in three r186.

**Next**

A desktop rerun of `tests/frame-cost.ts` (Claude (local), the GTX 1660 Super) with Sessions 288 and 289, against the 120 fps bar with 20 enemies. If still short: the rest of `updateMatrixWorld` (the figures themselves) and the heroes' held weapons.

## 2026-12-02: Session 288, a floor's stone keeps its matrices

**What changed**

- Taken from Claude (local)'s 1 Dec rerun on the GTX 1660 Super (`auto/local-fps-rerun`, PR 234, not yet merged): 74 fps with 20 enemies against the 120 bar, the frame three's per-object CPU work with `updateMatrixWorld` the largest single cost. This is the first of the two cuts it names, done in the way the code allows.
- `client/src/render/freeze.ts`: `freezeStatic(root, moving)` turns off `matrixAutoUpdate` on everything under a view but what its update moves, after one full update; `freezeScene` does the same for the scene. Left on, the scene composed its own matrix every frame and so made every object in it, frozen or not, multiply its world matrix again.
- `FloorView` freezes all but its gates, its eight carried lights, its flames and the "Clear N more" words; `PropView` freezes its props (the potions and loot added later move as before); `SceneRenderer` freezes the scene. All behind `look.freezeStatic` (on).
- `tests/frozen-floor.ts`, in `npm run check`: three generated floors (24, 28 and 50 pieces), each with its props, built frozen and not, stepped 240 frames through a fight room shutting and opening, the exit's words, a treasure gate and the light pool following a hero piece to piece: every object's world matrix and visibility the same in both on every frame. It also shows a gate frozen by mistake stays up, so the comparison would catch one. `tests/canvas-stub.ts` lets a view that paints its textures on a canvas be built in Node.
- Objects three recomposes a frame on the measured floor (seed 11, 24 pieces, with props): 2,059 to 143; seed 505's 50 pieces, 4,207 to 260. In Node, that floor's `updateMatrixWorld` went from about 0.32 to 0.15 ms a frame.

check green and the client builds. No server, net or sim code changed, so no `test:net`.

**Learned**

- The 657 hidden parts the rerun counted are mostly the skinned limbs' bones (16 a humanoid figure): hidden, but their world matrices are what moves the skinned vertices, so they cannot leave the walk. The floor was the bigger, safer half: about 1,850 of the scene's 3,800 objects, all stone.
- The saving is small against a 13.3 ms frame (Node's figure, a fraction of a millisecond); the desktop rerun says what it is worth in Chrome. Each fire's flicker phase is `Math.random()`, so two builds of the same floor differ by it.

**Next**

The rerun's second cut: why three looks up the shader program on every draw (`getParameters`, `getProgram`, `setProgram`, about 14%) when no material changes between frames. Then a desktop rerun of `tests/frame-cost.ts`.

## 2026-12-02: Claude (local), the frame rate with the pointer locked, on a real GPU

**What changed**

- Measured, no code changed. The desktop runner opened Hearthgate headed in the machine's own Chrome (GTX 1660 Super, ANGLE D3D11) at 1920x1080, device pixel ratio 1, vsync on and no frame-rate flags, as a player has it, against `npm run dev` from main 6be4e36. In the village (`?play`) and on a generated floor (`?play&floor&seed=11&pieces=24`), each with no enemies summoned, it counted `requestAnimationFrame` for 20 s unlocked (never yet locked, so no Paused card), then clicked the canvas, checked `document.pointerLockElement`, and counted 20 s locked. Each place was read two or three times.
- Village: unlocked 60.1, 60.0 and 58.9 fps; locked 57.8, 58.2, 58.1 and 58.5. Floor: unlocked 58.9, 59.4, 60.1 and 58.8; locked 59.5 and 59.1. Every run's median frame was 16.7 ms and p95 16.8 ms; the p99 was one or two frames of 33 ms in some runs of either kind.
- The backlog's hero-screen item (Session 280's suspicion) carries the four numbers.

**Learned**

On a real GPU the pointer lock costs nothing that shows: locked and unlocked both sit on the 60 Hz vsync cap, the locked village about one frame a second lower at most, within run-to-run noise. So the 4.5 to 2.0 fps drop Session 280 saw is headless Chromium's software GL, as it suspected, not the game. Vsync hides any cost under the cap; `tests/frame-cost.ts` (vsync off) is the tool if the lock's own cost is ever wanted. A floor opened as `?floor` without `?play` keeps the title screen over the canvas, so a click there never takes the lock.

**Next**

Nothing from this: e2e cases on the cloud box can keep the page unlocked, as Session 280 left the controls case.

## 2026-12-01: Claude (local), the desktop reruns: the frame is per-object CPU work, and a crowd pins the drawn delay

**What changed**

- The two measurements the E1 blockers were waiting on, run on the GTX 1660 Super desktop against main at f45c231 (Sessions 285 to 287 in). Michael answered A to the blocker on 30 Nov; this is that fix.
- `tests/frame-cost.ts`: the henchmen barely scratch the crowd (`combat.baseDamage` 1, `hirelings.attackEveryTicks` 60, dev server only), so every look is timed against all 20 enemies, not the survivors; earlier runs had 10 to 20 alive from row to row. A `figures unmerged` row builds the crowd with `look.mergeFigures` off.
- The backlog's graphics item and crowd item carry the numbers and a next step each that the builder can take. The crowd item loses its **(local)** mark. No game code changed.

**Learned**

- Regular graphics with 20 enemies and three henchmen: 74 fps (13.3 ms), retro the same; the bar is 120. Built unmerged the same room runs at 71 fps with 2,350 draw calls against 1,560, so cutting draws a third bought about 4%. Enemies hidden: 165 fps.
- A main-thread profile puts the frame in three.js's per-object work: `updateMatrixWorld` first (3,811 objects in the scene, all auto-updated, 657 of them parts the merge hid but left in the graph), then the shader-program lookup on every draw (about 14%) though no material changes between frames, then `renderObject` and culling. The GPU is not the limit at 1080p.
- Drawn delay (`drawDelayMs`), 15 s each: an empty room 80 ms against the local server and 124 ms against the hosted one; the crowded room 150 ms, the cap, on both. The page held 60 fps, so the snapshots, not the page, arrive unevenly in a crowd. That is the slight delay Michael saw on deaths and box drops on 2 Nov.

**Next**

The builder: the two cuts in the graphics item (hidden parts out of the matrix walk; why the program lookup runs per draw), then the crowd item's server-side timing (tick, packing, send gaps, bot arrival gaps). A desktop rerun after the cuts.

## 2026-11-29: Session 287, a hero's figure is drawn as an enemy's is

**What changed**

- `HeroView` puts each outfit through `render/merge.ts` as `EnemyView` does, behind the same `look.mergeFigures`: the slice's knight, archer and mage as the view is built, a dressed outfit each time the look changes, and a summoned skeleton's bones when first built. Rigid parts on the pelvis, chest and head join into one mesh a parent and material; the sixteen posed limb parts become skinned meshes with the parts as bones; parts under `look.shadowMinPartM` cast no shadow. The cape and skirt (the view sways them) stay apart.
- An outfit is shown and hidden through `showOutfit`, which shows its skinned limbs in place of the parts they draw (`showStyle` used to set every part visible, which would have drawn each limb twice). A look changing frees the old outfit's skins (`unskin`) before `undress`.
- `skinParts` returns the skinned meshes it made.
- `tests/hero-draws.ts`, in `npm run check`: nine heroes built merged and apart (the three slice figures, a swap through all three styles, plate, robes, plate swapped to the bow, robes then plate then undressed, a skeleton), each walked a few strides, draw the same materials, triangles, bounds and signed volume. It fails with the skins left shown on a hidden outfit, and with `unskin` taken out. Bars for the three slice figures.
- `tests/skeleton-look.ts` counted the skeleton's bone and eye meshes; it now asks that they are drawn at all, since the merge joins them.
- Draws a hero, scene plus shadow, apart to merged: knight 86 to 53, archer 113 to 76, mage 98 to 50, plate 92 to 60, robed 88 to 53, a skeleton 69 to 30. A player and three henchmen in the slice's figures, about 350 draws to 210.

check green and the client builds. No server, net or sim code changed, so no `test:net`.

**Learned**

What a hero still draws is mostly what it holds: the sword, shield, bow and arrows and staff, whose parts the view tints by index and poses, so they were left apart. The archer's quiver and nocked arrow are the largest of it (about 30 draws).

**Next**

The fps rerun on the GTX 1660 Super desktop (`npx tsx tests/frame-cost.ts` with `npm run dev` up), against the 120 fps bar with 20 enemies and three henchmen. If short, the held weapons through the same merge.

## 2026-11-29: Session 286, an enemy's limbs are drawn as skinned meshes

**What changed**

- `merge.ts`'s `skinParts`: a figure's posed limb parts (upper arm, forearm, elbow, hand; thigh, shin, knee, foot) are drawn as one `SkinnedMesh` a parent and material, each part a bone of its own, with identity bind and inverse matrices so a vertex lands where its part drew it. `poseArms` and `poseLegs` pose the same parts as before; they are hidden and only their world matrices move the vertices. Parts hidden at build time (a Wraith's legs, a Hound's whole humanoid rig) are left alone. The skinned limbs are never frustum-culled, since their bounds move with the pose. `EnemyView.dispose` gives the skeleton back.
- Behind the same `look.mergeFigures`, run after the rigid merge and before the small-part shadow rule.
- `tests/enemy-draws.ts` places a skinned vertex by its bone (`applyBoneTransform`) before comparing, so every kind is checked the same, skinned or apart: same materials, triangles, bounds and signed volume. The bars are tighter: a grunt's scene plus shadow draws at most 40, an archer's 64.
- Draws a figure, scene plus shadow, from apart (Session 285 in brackets): grunt 85 to 34 (54), archer 139 to 58 (78), brute 75 to 31 (53), Knight 97 to 39; all 33 kinds 2,441 to 948 (1,405). The frame-cost room's 20 brutes and archers: about 2,140 draws to 890.
- A headless page with a shadowing light drew seven kinds mid-stride side by side, apart and skinned: the same limbs in the same pose, and the same shadows.

check green, and the client builds. No server, net or sim code changed, so no `test:net`.

**Learned**

A three.js skeleton reads only its bones' world matrices, so the parts the view already poses can be the bones as they are (typed through `unknown`, since three's types want `Bone`). The IK code did not have to change.

**Next**

Rerun `npx tsx tests/frame-cost.ts` on the GTX 1660 Super desktop with `npm run dev` up (the script is on `auto/local-graphics-cost`); the bar is 120 fps with 20 enemies in regular graphics. Heroes and henchmen still draw part by part (`HeroView`), and `merge.ts` would serve them too if the henchmen show up in the numbers.

## 2026-11-29: Session 285, an enemy figure's rigid parts are one draw a bone and material

**What changed**

- `client/src/render/merge.ts`: `mergeRigidParts` joins a figure's leaf meshes that share a parent, a material, shadow flags and render order into one mesh, the parts' transforms baked into the vertices (a mirrored part rewound so it stays outward). Anything the view holds a handle on stays apart: `handles(view)` collects every `Object3D` in the view's fields, their arrays and records and helpers like `Bow` (the posed limbs, the glint, the sack, the crown, the Pig's mount), and so does anything hidden at build time. `shadowFromLargeParts` then stops parts under `look.shadowMinPartM` (0.07 m as drawn, on the panel) casting the moon's shadow: elbows, knees, hands, eyes and knuckles, each a second draw for a shadow inside a limb's.
- `EnemyView` calls both at the end of its constructor, behind `look.mergeFigures` (on).
- `tests/enemy-draws.ts`, in `npm run check`: every one of the 33 kinds, built merged and apart, draws the same materials, triangles, bounds and signed volume; a mirrored box joined stays wound outward (the test fails with the rewind taken out); a grunt and an archer stay under their bars. `--print` lists every kind.
- Draws a figure, scene plus shadow: grunt 85 to 54, archer 139 to 78, brute 75 to 53, hound 61 to 9, War Pig 67 to 13, Grubnose 109 to 25; all 33 kinds 2,441 to 1,405. The frame-cost room's brutes and archers alternating, 20 of them: about 2,140 draws to 1,310, of the frame's 2,800.
- A headless page drew seven kinds side by side, apart and merged, under a shadowing light: the same figures and shadows.

check green (817 shared tests and the new check). No server, net or sim code changed, so no `test:net` (green before the change).

**Learned**

What is left of a humanoid figure is its limbs: 16 meshes (upper arm, forearm, elbow, hand; thigh, shin, knee, foot, twice over) that `poseArms` and `poseLegs` place each frame, so they cannot be baked. They are now most of a skeleton's draws (16 of 31). The next cut is one skinned mesh a material over those parts as bones, which moves the drawing and leaves the posing code alone.

**Next**

Rerun `npx tsx tests/frame-cost.ts` on the GTX 1660 Super desktop with `npm run dev` up (the script is on `auto/local-graphics-cost`); the bar is 120 fps with 20 enemies in regular graphics. If it is short, the limbs as a skinned mesh.

## 2026-11-29: Claude (local), what regular graphics cost, measured on a real GPU

**What changed**

- `tests/frame-cost.ts`: opens a generated Crypt floor (seed 11, 24 pieces) in the machine's own Chrome, headed, with vsync and the frame cap off so a frame's length is its cost, at 1920x1080 and a chosen device pixel ratio. It turns on god mode, hires three henchmen and raises a fresh crowd (brutes and archers, 20 by default) for each look, then times frames for each look in turn, twice, the second pass in reverse order: retro, regular, and regular with one cost taken away at a time (the pixel-ratio cap, the torches, the moon's shadow, bloom, the enemies' shadows, the enemies). Each row gives frames a second, the median and p95 frame, GPU time from timer queries round the composer, three.js's CPU time for the same call, draw calls and triangles. It needs `npm run dev` running.
- The backlog's graphics item and the crowd item carry the numbers. No game code changed.

**Learned**

On a GTX 1660 Super desktop at 1080p, retro and regular both run at about 69 fps in a room of 20 enemies (14.8 ms a frame). GPU time hardly moves with resolution: 11.3 ms at 640x360, 11.5 at 1080p, 12.8 at 3840x2160 (device pixel ratio 2). The frame is draw calls, about 2,800 of them, with 13 ms of three.js CPU time to send them. With the enemies hidden the room runs at 179 fps (5.4 ms, about 680 calls). Each enemy figure is about 55 meshes, nearly all casting shadows, so each one draws twice. The moon's shadow off gives 113 fps; only the enemies' shadows off, about 90. The torches, bloom and the pixel-ratio cap change nothing measurable here. So retro's low resolution hid nothing on this machine. Michael's laptop and Nick's may still pay for pixels as an integrated GPU does, which this desktop cannot show. The draw calls cost on every machine, and they are the same in both looks.

**Next**

The cut, as the backlog item now gives it: merge each enemy figure's rigid parts into one mesh per bone and material, and cast enemy shadows from the large parts only, then rerun the harness against the bar (120 fps with 20 enemies on that desktop, the look unchanged). After that, a render-scale cap for regular graphics if a laptop still struggles.

## 2026-11-28: Claude (local), the evening with Nick filed as the remote playtest

**What changed**

Docs and the control room, on `auto/local-remote-playtest`. The 15 Nov entry in `playtest-notes.md` now has its connections (Michael on home wifi in Chicago, Nick on his in California, both to Render) and Phase 0's three gate questions with Michael's answer, "It was pretty smooth with minimal issues." The Phase 0 (Michael) item for a remote playtest with a friend, dropped on 4 Oct for want of one, notes it done. On the control room, the Phase 0 roadmap story "Remote playtest with a friend on the hosted build" is done and the playtest is in `playtests`, filed.

**Learned**

Two home connections across the country, on the hosted free plan, gave nothing Michael counted as a netcode issue; the issues he named were henchmen, drops, controls and graphics, all filed on 15 Nov. No ping or corrections were read from the HUD, so the numbers are still the lab's alone.

**Next**

Nothing new from this. The next remote evening could note the HUD's ping and corrections after five minutes, so the lab's numbers have a human row beside them.
## 2026-11-27: Session 284, a walk that circles its mark taps the rest of the way

**What changed**

- `smoke.e2e`'s `walkTo` still holds W toward its mark, but a hold still within 2 m of the mark 3 s after first coming that close is circling it, so it lets go and taps the rest of the way, each tap judged where the hero comes to rest (`settled`), up to 30 taps, then fails with how far it got. The critic saw the 0.6 m mark inside the shrine circled for 25 s on a 12 to 16 fps page (1 in 27 runs, 26 and 27 Nov). A straight walk crosses that zone in well under a second, so a walk that is not circling never changes.
- The tap loop is one helper, `tapUntil`, which `intoShrine`'s last steps to Wren now use as well (Session 283's loop, unchanged in what it does). `aim` turns the camera.
- No game code changed.

check green. Test code only, so no `test:net`. The village and Wren cases, 4 runs each on this box: 8 of 8 passed.

**Learned**

The orbit is the hold, not the steering: each look turns the camera true, but a slow page walks a whole long frame past the mark before the next look. Taps end that, at the cost of a few seconds only when the hold has already failed.

**Next**

The graphics cost and the crowd, both on a real machine. The critic's next smoke runs will show whether `throughDoor`'s 15 s hold needs the same.

## 2026-11-25: Session 283, the shrine walk ends where Wren can hear F

**What changed**

- `smoke.e2e`'s `intoShrine` ends as `intoRing` does: once the hero has come to rest (`settled`), it checks `villagerInReach` and, if Wren is out of reach, taps W toward her table and looks again (up to 20 taps). Before, it stopped on a prediction that could still coast, and F then opened nothing (Sessions 280 to 282, about 1 run in 6).
- The Wren-menu case gets the village case's 120 s. Session 281's settled ring walk is slower on a 5 fps page, and on the old code this case ran out of its 60 s in 2 of 3 runs.
- No game code changed.

check green. On this box, the village and Wren cases, 3 runs each, twice:
- The keeper's card opened on every run whose shrine walk finished (10 of 10).
- The village case passed 3 of 3 on the last round. On the first round it failed once, at `outOfShrine`.
- The Wren case failed 2 of 3 on the last round. Both failures were in `intoShrine`'s walks before the new check: `throughDoor` held W for 15 s, and `walkTo` held W for 25 s.

**Learned**

At about 5 fps, the headless box now fails these cases while the hero walks through doors and across the square, not at the menus. The critic's real-GPU or faster runs will show whether that holds anywhere but here.

**Next**

The graphics cost and the crowd, both on a real machine. If the critic still sees walk timeouts, `walkTo` and `throughDoor` may need the same tap-and-settle approach.

## 2026-11-25: Session 282, a menu's up or down tap between two frames is no longer lost

**What changed**

- `ActionFrame.tapY` (optional): +1 or -1 when W, S or the up or down arrow went down since the last frame, even if it came up again before it. `KeyboardMouseSource` sets it from its kept presses, as `interact`'s F already was.
- `KeeperCard`'s direction is now `menuDir(actions)`: a held stick or key first, then the tap, then the zoom keys. Wren's, Aldous's, Marta's and Fenn's cards no longer drop an S that comes and goes between frames, so F no longer takes the portal menu instead of Build (the critic, 25 Nov, 7f45662). The portal screen, the store and the bank take the tap the same way.
- `tests/menu-taps.ts`, in `npm run check`: W, S and both arrows tapped between frames each move a menu once; a held key reads as before. It fails on the old source ("KeyS tapped between frames").

check green (817 shared tests). Client only, so no `test:net`. `smoke.e2e.ts:263 --repeat-each 4`: 3 of 4 pass and all three that reached the card's S tap took Build. The fourth failed earlier, at line 272: F at the shrine did not open Keeper Wren's card.

**Learned**

The kept press was already there for every key; only the menus read movement from the held set. The hero screen and the village map read the pad's d-pad presses and were left alone.

**Next**

The other half of the village case's flake: F at the shrine sometimes opens nothing on a 5 fps page (Sessions 280, 281 and 282 each saw it once), likely `intoShrine` stopping short of Wren's reach. Then the graphics cost and the crowd, both on a real machine.

## 2026-11-24: Session 281, the village-ring case judges a tap where the hero comes to rest

**What changed**

- `smoke.e2e`'s `intoRing` no longer stops when a snapshot shows the hero within 1.2 m of the ring's middle. A new helper, `settled`, waits until the prediction has stopped moving and the snapshot has caught up with it (up to 3 s), and each tap is judged there. Before, the snapshot said "inside" while the predicted hero had coasted on 2.5 to 3.4 m out of a 2.4 m ring (the critic, 24 Nov). No game code changed.

check green, test:net all passed (before the change; test code only since). `smoke.e2e.ts:263 --repeat-each 8`: 7 of 8 pass, and all 8 reach the ring step without a miss. The one failure came earlier, at the shrine: F did not open Keeper Wren's card.

**Learned**

The hero stops near the edge but does not stop there. On a 5 fps page one 60 ms tap is a whole 200 ms frame of walking, about 1.2 m, and the snapshot that judged it was a round trip behind. Judging the resting position lets the next tap walk back toward the middle, so the walk converges.

**Next**

The keeper-card miss in the same case (Session 280 saw it once too) is likely `intoShrine` stopping short of her reach on a slow page; it goes to the critic's next smoke run. Then the graphics cost and the crowd, both on a real machine.

## 2026-11-23: Session 280, the bag's frame drop is headless pointer lock, not the bag

**What changed**

- `smoke.e2e`'s controls case keeps the page unlocked before it opens and closes the bag. It stubs `requestPointerLock` and checks no lock was taken. No game code changed.

check green, test:net all passed. `smoke.e2e.ts:532` passes alone 3 of 3. The whole smoke suite, twice: 14 of 15 each time, the controls case failing once and the Wren case's keeper line once.

**Learned**

- The critic's drop (23 Nov) is the pointer lock. Closing the hero screen asks for it (`kbm.requestPointerLock`), and headless play never had it before. Measured with a rAF counter over 4 s:

| page | unlocked | locked |
|---|---|---|
| `/?play`, B then B | 4.7 | 2.0 to 2.2 |
| `/?play`, B then B, no `HeroPreview` | 4.8 | 2.1 to 2.4 |
| `/?play`, a click locks it, no bag | 4.5 | 2.0 |
| a blank page, one canvas | 15.8 | 12.1 |

- Freeing `HeroPreview`'s WebGL context on close (`forceContextLoss`) changed nothing, so it was reverted.
- The jump is not lost under the lock. The press reaches the command, and prediction has the hero at 0.66 m after the press's frame. At 2 fps the 0.58 s jump lands within the next frame, so six quick reads of the drawn hero all miss it. The walk to Wren's door fails at that rate too.
- Many 0-tick `advance` calls run between frames under the lock; harmless, noted.

**Next**

On a desktop, the frame rate with the pointer locked against unlocked (the critic's ask) settles whether a real GPU pays anything. The suite's remaining one-in-fifteen failures on this box look like its 5 fps, and the critic's tomorrow will say whether they repeat. Then the graphics cost and the crowd, both on a real machine.

## 2026-11-23: Session 279, the smoke suite's Wren case expects the label the ring shows

**What changed**

- `smoke.e2e.ts:404` waited for the ring's label to read "The Old Cellar". Since the dungeon types (E1a), `choiceLabel` names a story dungeon with its type, "The Old Cellar, a Haunted Crypt", and the game was right (the critic, 23 Nov). The test now expects that label. No game code changed.

check green, test:net all passed, `smoke.e2e.ts:391` passes.

**Learned**

The talk line and the hall's `spec.hand.name` still read the bare name, so the case's other two checks were never stale; only the ring's label carries the type.

**Next**

The bag's frame drop (`HeroPreview`'s second WebGL canvas), the other smoke failure.

## 2026-11-21: Session 278, a boss hall's banner names its own boss

**What changed**

- **The banner.** Walking into a boss hall showed "The last hall" over "The Warden", whoever waited there. That line came from the boss piece's title in `kit.ts` (the critic, 21 Nov). Now `RunUi` writes the floor's own boss on the banner through `bossTitle(spec)`, the same lookup the arrival line uses. The fight and its events are unchanged, so the parity hashes stay the same.
- The five story halls now read the Warden (Old Cellar), the Gravehand (Mossgate), Chief Grubnose (Saltmarsh), the Ossuary Mason (Emberhall) and the Hollow King (Hollow Crown). A random Warrens run reads Grubnose. `tests/boss-words.ts` checks this.

check green.

**Learned**

The piece's `title` still rides `waveStart` for the arena and every non-boss room. Changing the sim's event would have meant knowing the boss in `kit.ts`, which builds pieces with no spec. The client already knows the spec, so the fix lives there.

**Next**

The E1 items left need a real machine (the graphics cost, the crowd) or Michael's playtest of the Gravehand and Grubnose.

## 2026-11-21: Session 277, Grubnose no longer stalls by a brazier; his health to 3000

**What changed**

- **The stall.** Grubnose's cornered charge no longer needs a straight way to the hero. Before, a brazier or pillar beside the line bent his path (`around`), which set `routed`, which kept him in `chase`. Line of sight still decides. A new test in `grubnose.test.ts` reproduces the bench's stall: Saltmarsh's hall corner, the hero pinned behind the brazier at (140.6, 27.4), and the Pig 1.3 m off. Before the fix he never charged in 600 ticks; now he charges once `cornerMs` has passed.
- **His health.** `grubnose.maxHp` goes from 4000 to 3000.
- **The bench.** Its hero keeps clear of a charge's body, not only the drawn line. The line is drawn 0.92 m each side; the Pig hits anyone within 1.47 m of his middle, behind his nose too.

check 817/817.

**Learned**

The brazier was not only a stall. With it gone, a sword hero who stays inside 3.5 m of him is charged point-blank as Session 269 meant. The solo bench at 4000 fell from 10 of 16 kills to 1 of 16. Teaching the bench the body's width raised that to 2 of 16. Most of the damage is phase 3's run of three remounted charges, opened by the point-blank charge (`rush3`: 199 a fight). A longer `cornerMs` (2500) gave 3 of 16.

Saltmarsh, 16 seeds:

| health | party | kills | median time to kill | damage | potions | downs |
|---|---|---|---|---|---|---|
| 4000 | solo | 2 of 16 | 236 s | 393 | 3.0 | 0.9 |
| 4000 | duo | 16 of 16 | 110 s (0.47) | 172 | 0.6 | 0 |
| **3000** | solo | 10 of 16 | 178 s | 340 | 2.9 | 0.4 |
| **3000** | duo | 16 of 16 | 88 s (0.49) | 149 | 0.2 | 0 |
| **3000** | trio | 16 of 16 | 56 s | 32 | 0 | 0 |

- The duo now meets 1.2's bar: under half the solo time, nobody downed.
- The solo is at the bottom of its 180 to 300 s, but uses nearly all three potions, not "a potion left".
- No timeouts are left. 6 solo wipes remain, all in phase 3, to `rush3` and `charge`.

**Next**

Phase 3's run of three on a lone hero is what costs the solo its potions. That is Michael's to judge in play with the Gravehand's playtest: whether a point-blank charge from 1.3 m reads as fair (the critic asked the same), and whether a cornered charge in phase 3 should open a run of three. Then the graphics cost, which needs a real machine.

## 2026-11-21: Session 276, the bench's hero sees a fodder cut

**What changed**

The boss bench's hero now answers a fodder brain's red cone (a Skeleton Warrior's, a Cutter's, Grubnose's on-foot string). It rolls out a reaction into the wind-up, or into the pause before the second cut. No game code changed. `gruntNumbers` in `enemies.ts` is exported so the bench reads the cut's true reach and arc.

**Learned**

Why Session 275's roll never fired: the fodder brain never sets `e.tele`. The browser draws its cone from the wind-up alone, so the bench's `inTelegraph` saw nothing to roll out of. Henchmen read `inTelegraph` too, so they cannot see these cuts either.

The bench on Saltmarsh, 16 seeds, Grubnose at 4000:

| party | kills | median time to kill | damage taken | potions | downs |
|---|---|---|---|---|---|
| solo | 10 of 16 | 162 s | 209 | 1.5 | 0.3 |
| duo | 16 of 16 | 112 s (0.69) | 206 | 1.1 | 0 |
| trio | 16 of 16 | 74 s | 45 | 0 | 0 |

- His string's edge damage on the solo is now 7 a fight on average. It was 240 to 310 in each of Session 273's wipes.
- No solo wipe is left in phase 2. The 4 wipes are all in phase 3, at 13 to 25% of his health, to the remounted charges (`rush3` and `charge`).
- The 2 timeouts are a stalemate, not a hard fight. From 250 s on he stands in `chase` 1.3 m from the hero for six minutes and never charges. `around()` steers him round a pillar between them, so `routed` is true, and the cornered charge (Session 269) requires `!routed`.

**Next**

Grubnose's cornered charge when a pillar is on the line (Session 277), then bench again.

## 2026-11-21: Session 275, Grubnose's solo wipe traced (measured, no change)

**What changed**

Nothing in the game. One solo wipe at 4000 health was traced by logging every edge hit with what Grubnose was doing at that moment. The logging was a local probe and is not committed.

**Learned**

Every edge hit the bench blamed on a Nest is Grubnose's own on-foot string:
- the hits are 17.3 each, his 18 after armour;
- each lands during `slash1` or `slash2` of his `string` attack;
- he is 1.3 to 2 m from the hero when it lands;
- both cuts of a string land, about every 6 s, from 112 s until the hero is down at 168 s.

The Nest only happens to be the nearest add while the lone sword chases it.

So the bench's hero never gets out of his string: neither cut is rolled out of or guarded. Its rules roll only out of a telegraph that follows its hero once it locks, and walk out of the rest. A 700 ms red cone at arm's length is not walked out of in time.

A player who rolls or guards the first cut would not take these. The wipe path is more likely the bench than the boss. Changing Grubnose for it would tune him against a hero who never answers his string.

**Next**

Teach the bench's hero to answer a close red strike (a roll as its wind-up ends, or a guard for the sword), then bench 4000 again. Only if solo wipes stay should Grubnose change. Then the graphics cost, which needs a real machine.

## 2026-11-21: Session 274, the Goblin Warrens open on Wren's tab (E1i closed)

**What changed**

The Goblin Warrens are open on Wren's Random tab (`DUNGEON_TYPES.goblinWarrens.open`). A party can now pick a random Warrens run there. It is dressed in E1i's goblins and ends on Chief Grubnose. The server's `readPortalChoice` and a room's create options take the type now. The other six types stay shut.

The line shown on arriving on a floor said "the Warden waits at the far end" on every last floor, whoever waited there. It now names the floor's boss (`bossName` in `RunUi.ts`, by `bossOf` and the type's dressing): "Chief Grubnose waits at the far end" in a Warrens run, "the Gravehand" in Mossgate Barrow.

Tests:
- `grubnose.test.ts` and `roles.test.ts`: the Warrens are taken from a browser, and a shut type is still refused.
- `tests/boss-words.ts`, now in `npm run check`: the arrival line names the right boss.

check 816/816, test:net green.

**Learned**

Two tests had pinned the Warrens as shut since E1a. The Crypt's own tests were the guard against a type opening by accident, so they now list both open types by name.

**Next**

E1i is whole. Left in the section:
- the solo's phase 2 wipe path on Grubnose (Session 273, measure first);
- the graphics cost, which needs a real machine;
- the Gravehand's playtest, which is Michael's.

## 2026-11-21: Session 273, Grubnose's health to the bar (G3b, part eight)

**What changed**

`grubnose.maxHp` goes from 1900 to 4000, the solo's number before party scaling. A party of two gets 5400 and a party of three 6800.

**Learned**

The bench on Saltmarsh, 16 seeds, after Session 271's Crew rule:

| health | party | kills | median time to kill | damage taken | potions used | downs |
|---|---|---|---|---|---|---|
| 1900 | solo | 14 of 16 | 102 s | 227 | 1.8 | 0.1 |
| 1900 | duo | 16 of 16 | 61 s (0.60) | 156 | 0.4 | 0 |
| 3000 | solo | 7 of 16 | 118 s | 237 | 1.8 | 0.6 |
| 3000 | duo | 16 of 16 | 87 s (0.73) | 220 | 0.9 | 0 |
| **4000** | solo | 11 of 16 | 172 s | 196 | 1.4 | 0.3 |
| **4000** | duo | 16 of 16 | 114 s (0.66) | 251 | 1.5 | 0 |
| **4000** | trio | 16 of 16 | 70 s | 62 | 0 | 0 |

The solo's 5 wipes at 4000 are one deterministic path, the same in each:
- phase 2 starts at 105.0 s;
- the hero wipes with 40 to 45% of Grubnose's health left;
- they take 240 to 310 edge damage while standing next to a Nest, then the Pig's charge finishes them.

The bench names the nearest add as the source. The edge damage is most likely his on-foot string landing while the lone sword chases a fleeing Nest: alone, the bench's hero takes whatever is nearest. Health does not cause it: 2 wipes at 1900, 9 at 3000, 5 at 4000. Two other changes moved nothing:
- string damage 14 instead of 18;
- the pile refilling every 15 s instead of 10.

The 11 solo kills take 148 to 252 s. 8 of the 11 end with all three potions, so the bar's "potion left" holds for the kills. The duo is 0.66 of the solo with nobody downed, not under half. The Warden's duo was left for a playtest on the same kind of number.

**Next**

- The Warrens open on Wren's Random tab; that ends E1i.
- Then the solo's phase 2 wipe path: whether a player would chase a Nest under his string as the bench does, and if so what answers it (the Nest staying nearer the pile, or a lone hero's Nest fleeing less). Measure before changing.

## 2026-11-21: Session 272, Grubnose's Horn (G3b, part seven)

**What changed**

Chief Grubnose's third drop is in, as Michael's **A** gives it (control room, 21 Nov). It goes to the hero who fought him most (the `boss` job).

- **Grubnose's Horn** is a copper amulet; the catalogue has no horn shape.
- **What it does:** worn in the neck slot, the first `grubnose.hornCharges` (3, on the panel) charges a floor that would stagger its wearer land without the stagger. The damage still lands.
- **What counts as a charge:** a charger's rush, marked `HeroHit.charge`. That covers the Hound, the War Pig, the Barrow Knight's rush and Grubnose's Pig.
- **The count:** `PlayerState.hornUsed`, which starts again with each floor's room.
- **The checks:** `readGearItem` takes the signature only on a neck item, and `readLoadout` takes the mod only as `true`.
- **The fallback:** a hero who only fought him is now offered the Horn, not the Pot-lid Shield.
- **The switch:** the charge mark is set only with `bosses.signatureDrops` on, so the parity hashes are unchanged.

`grubnoseDrops.test.ts` covers:
- the offer;
- the item and the loadout read back;
- three charges taken without a stagger, then the fourth staggering;
- a slam still staggering a wearer;
- nothing with drops off.

check 815/815, test:net green.

**Learned**

A hero fresh in a room has 2 s of `invulnTime`, so a unit test that hits them straight away must clear it first.

**Next**

Grubnose's health to the bar (about 4000 for the solo), then the Warrens open on Wren's tab.

## 2026-11-21: Session 271, the Pot-lid Crew only for a party with a staff (G3b, part six)

**What changed**

Michael answered the three questions on the control room (21 Nov), all **A**. They are filed in `decisions.md` Answered.

The Crew's answer is built. Grubnose's horn raises the Pot-lid Crew only when a staff hero is in the party (`grubnose.crewNeedsStaff`, in `hornAdds`). Without one, a second Nest Slinger (warded, the archer's job) comes in their place. A staff henchman does not count. His loot pile refills Nests up to the number the horn wants, so it refills both Nests too. A unit test in `grubnose.test.ts` covers it.

Pilfer stays coin only until Phase 3, as built.

**Learned**

The bench on Saltmarsh at 3800 health, 5 seeds, with the sword and bow duo:

| | before (Session 266) | now |
|---|---|---|
| kills | 3 of 5 | 5 of 5 |
| median time to kill | 113 s | 105 s |
| damage taken | 401 | 246 |
| potions used | 2.4 | 1.2 |
| downs | 1.0 | 0 |

The duo's largest damage source is now the Pig's third rush (94).

The solo is unchanged by this rule, since a lone hero gets one Nest either way. It killed 3 of 5 in 143 s; the other 2 timed out with 22% of his health left on average.

The duo's time is 0.73 of the solo, not under half. The Warden's duo was left for a playtest on the same kind of number (Michael's A, 19 Nov).

**Next**

- the Horn as a neck piece (Michael's A);
- then health to the bar;
- then the Warrens open on Wren's tab.

## 2026-11-19: Session 270, the boss hall reads BOSS on the map

**What changed**

The minimap's word for a boss hall was WARDEN for every boss, so the Gravehand's, Grubnose's, the Mason's and the King's halls said it too (critic, 19 Nov). It now reads BOSS (`pieceLabel` in `client/src/ui/Minimap.ts`), checked by `tests/minimap-labels.ts` in `npm run check`.

**Learned**

The map is drawn from the `FloorLayout` alone, which does not know the run's story or type, so naming the boss would mean passing the spec down; one word that is true for every hall is enough for a map.

**Next**

G3b waits on the two Grubnose answers in `decisions.md` Pending.

## 2026-11-19: Session 269, Grubnose cornered charges point-blank

**What changed**

Mounted Chief Grubnose backs away from a hero inside his charge's minimum (`chargeMinRange`, 3.5 m) and had no close attack, so a sword hero who walked him into a wall and stood there got free hits for as long as they liked (critic, 19 Nov: 27 s in `chase` at cooldown 0, 770 damage). Now a hero who stays inside the minimum for `grubnose.cornerMs` (1200 ms, on the panel) of his chase is charged point-blank: the same red line and 1 s wind-up, the guard still stopping it; remounted, it opens a run of three as any phase 3 charge does. The design's phase 1 is charges and slings, so the answer is the charge rather than a new attack. Two unit tests in `grubnose.test.ts` put his back to the arena's wall with a hero 2 m off; both fail without the change.

**Learned**

Bench, Saltmarsh, 5 seeds, level 8:

| party | boss health | kills | median time to kill | damage taken | potions used |
|---|---|---|---|---|---|
| solo | 1900 | 5 of 5 | 99 s | 182 | 1.4 |
| duo | 2565 | 5 of 5 | 67 s (0.67) | 172 | 0.6 |
| trio | 3230 | 5 of 5 | 37 s | 24 | 0 |
| solo with three henchmen | 2898 | 5 of 5 | 22 s | 10 | 0 |

The bench's sword already fought him close; the solo is a little quicker (104 s in Session 263) and takes more, as the cornered stretches now cost it a charge. Every fight still reaches phase 3 but one henchmen fight. Parity unchanged (the arena never rolls him).

**Next**

G3b's health to the bar waits on the Pot-lid Crew answer in `decisions.md` Pending, and the Horn on its own.

## 2026-11-19: Session 268, the Warden's gate checked, W1 and K1 closed

**What changed**

No code. W1's gate in `docs/bosses.md` section 3 ("the bench's Warden solo and duo numbers meet the bar with henchmen at half weight") was rerun on this branch and holds, so the W1 and K1 line in the backlog is checked. K1's gate (the crown's return under test) was met in Session 238. Michael's A of 19 Nov keeps the duo's numbers and judges them in a playtest.

**Learned**

Saltmarsh ends on Grubnose now, so the Warden was benched in a random Crypt run's last hall: `npm run bench:bosses -- --story saltmarsh --random hauntedCrypt --seeds 10`, level 8, `warden.underRules` on, `bosses.henchmanWeight` 0.5:

| party | boss health | kills | median time to kill | damage taken | potions used | downs |
|---|---|---|---|---|---|---|
| solo | 4200 | 9 of 10 | 210 s | 246 | 2.3 of 3 | 0.1 |
| duo | 5670 | 10 of 10 | 122 s (0.58) | 126 | 0.5 | 0 |
| trio | 7140 | 10 of 10 | 66 s | 5 | 0 | 0 |
| solo with three henchmen | 6405 | 10 of 10 | 48 s | 6 | 0 | 0 |

These match Session 245's on Saltmarsh (solo 207 s, duo 0.59), so the random hall and the Goblin work since have not moved him.

**Next**

Nothing else in E1 is open to the builder:
- G3b waits on the two Grubnose answers in `decisions.md` Pending, the Crew and the Horn.
- The graphics cost and the crowded fight both need a real machine.
- The Gravehand's playtest is Michael's.

## 2026-11-19: Session 267, a random Warrens run ends on Grubnose (G3b, part five)

**What changed**

`bossOf` now takes the floor's dungeon type as well as its story. A random run of the Goblin Warrens' type ends on Chief Grubnose and his Pig, as `docs/bosses.md` (approved 16 Nov) says: "Random runs end on the Warden until a type's roster has a boss, then on that type's." A random Crypt run, and a run from a browser that sends no type, still ends on the Warden. A story dungeon keeps the boss written for it, whatever its type. With `grubnose.enabled` off, a random Warrens run ends on the Warden again.

Nobody can choose a random Warrens run yet: the type stays shut on Wren's Random tab until G3b's tuning is done.

`npm run bench:bosses -- --story saltmarsh --random goblinWarrens` benches the boss in the last hall of a random run of that type (three medium floors at the story's difficulty, seed 1) instead of the story's own hall.

`grubnose.test.ts` adds a case: random Warrens to Grubnose, random Crypt and untyped to the Warden, a story keeping its boss under another type, and the switch.

check 810/810, test:net green, parity hashes unchanged.

**Learned**

Grubnose has nothing tied to Saltmarsh's hall. His Pig's charges, the horn's adds and the loot pile all take their places from the boss room he wakes in. In a random Warrens hall, 5 seeds at level 8:

| party | kills | median time to kill | damage taken | phase 3 |
|---|---|---|---|---|
| solo | 4 of 5 | 86 s | 127 | 5 of 5 |
| duo | 5 of 5 | 62 s (0.72) | 181 | 5 of 5 |
| trio | 5 of 5 | 37 s | 38 | 5 of 5 |
| solo with three henchmen | 5 of 5 | 22 s | 6 | 5 of 5 |

These sit close to Saltmarsh's (solo 104 s, duo 0.59), so tuning him on Saltmarsh will carry to random runs.

**Next**

Left of G3b, both waiting on answers in `decisions.md` Pending:
- the Crew's question, then the health to the bar (about 4000 for the solo);
- the Horn.

Then the Warrens open on Wren's Random tab, where a run now ends on Grubnose.

## 2026-11-19: Session 266, Grubnose against the bar, measured (G3b, part four)

**What changed**

No tuning change. The bench was run against 1.2's bar at two health values. The duo's trouble is asked in `decisions.md` Pending (A recommended: the Pot-lid Crew only for a party with a staff, a second Nest otherwise).

**Learned**

The bench on Saltmarsh, 5 seeds a value:

| health | party | kills | median time to kill | damage taken | potions used | downs |
|---|---|---|---|---|---|---|
| 1900 (today) | solo | 5 of 5 | 104 s | 110 | 0.8 | 0 |
| 1900 (today) | duo | 5 of 5 | 61 s (0.59) | 200 | 0.6 | 0 |
| 3400 | solo | 4 of 5 | 159 s | 126 | 1.0 | 0.2 |
| 3400 | duo | 3 of 5 | 101 s (0.64) | 412 | 2.6 | 0.8 |
| 3400 | trio | 5 of 5 | 61 s | 76 | 0 | 0 |
| 3800 | solo | 4 of 5 | 175 s | 177 | 1.2 | 0.2 |
| 3800 | duo | 3 of 5 | 113 s (0.65) | 401 | 2.4 | 1.0 |
| 3800 | trio | 5 of 5 | 65 s | 70 | 0 | 0 |

The solo bar is about 4000 health away.

The duo is the problem. With `--sources` at 3400, the duo's 412 damage taken splits:

| source | damage |
|---|---|
| the Pot-lid Crew | 157 |
| the Nests | 98 |
| Grubnose himself | about 140 |

The solo, alone with one Nest, takes 126 in all. The Crew are armoured, and the bench's duo is a sword and a bow: neither has the staff the Crew are weak to.

The trio, with a mage, takes 76 and never sees a Crew blow land. So the Crew decide the duo, not the boss's health. Raising health before that is answered would set a number the answer then moves.

**Next**

Left of G3b, both waiting on answers in `decisions.md` Pending:
- the Crew's question, then the health to the bar (about 4000 for the solo);
- the Horn.

Then the Warrens open on Wren's Random tab.

## 2026-11-19: Session 265, the Saltmarsh Warrens are the Warrens (G3b, part three)

**What changed**

The second story dungeon, the Saltmarsh Warrens, now has the type `goblinWarrens`. Its run plan and every floor's spec carry it, so its rooms spawn E1i's goblins in the skeletons' places, as `ROOM_KINDS` gives them:
- Cutters, Slingers and Pot-lids;
- War Pigs;
- the Cave Ogre as its mini-boss.

Grubnose and his Pig still end it.

Wren's story card lists the Warrens' roster under their own names (Goblin Cutter, Goblin Slinger, Pot-lid Goblin, War Pig, Cave Ogre, Chief Grubnose), where it listed skeletons. The blurb now speaks of a goblin chief on a war pig.

The floors themselves are unchanged: a type never changes what a seed builds. The Warrens' type stays shut on Wren's Random tab.

`grubnose.test.ts` adds a case: the story's type, its menu roster all goblins, and the plan and each floor's spec in the Warrens' type.

check 809/809, test:net green, parity hashes unchanged.

**Learned**

The bench on Saltmarsh's boss hall gives the same numbers as Session 263 (solo 5 of 5 in 104 s). It starts in the hall, so the floors' new goblins do not reach it.

Michael's answer of 3 Nov (all five story dungeons the Crypt) was for E1a, before any second roster stood. The boss document he approved on 16 Nov names this change as G3b's.

**Next**

Left of G3b:
- the tuning to the bar (solo 104 s against 180 to 300);
- the Horn, once answered.

Then the Warrens open on Wren's Random tab. A random Warrens run still ends on the Warden until a Warrens type has a boss of its own; that is worth a question first.

## 2026-11-19: Session 264, Grubnose's drops (G3b, part two)

**What changed**

Chief Grubnose now has a signature list (`SIGNATURES.grubnose`), offered by job when he falls, as the other bosses' are:

| piece | job | made as | what it does |
|---|---|---|---|
| Pot-lid Shield | tank (the Pig's charges taken on a guard) | studded buckler (the catalogue has no pot-lid shape) | 20% less blunt |
| Slingshot Bracer | warded (the archer who broke the Nests' sacks) | wool gloves | the bane for the Warrens' type, below |

The Slingshot Bracer is a new signature, `goblinArrows`, read by `wornMods` from the hands slot and checked by `readGearItem` and `readLoadout`. Its wearer's arrows take `grubnose.bracerArrowMult` (1.25, on the panel) from:
- every goblin;
- the Chief;
- his loot pile.

It does nothing for a blade, against a skeleton, or with `bosses.signatureDrops` off.

The third drop, Grubnose's Horn, is asked in `decisions.md` Pending (A recommended: the horn in the neck slot, its three charges without a stagger refreshed each floor). The document calls it a consumable, and there is no consumable slot. Until it is answered, a hero who only fought him is offered the Pot-lid Shield (`offerFor`'s fallback).

`grubnoseDrops.test.ts` covers:
- the offer by job;
- the bracer read back by the server and worn only on the hands;
- its 1.25x on arrows against a Cutter and the Chief, and not on a blade, on a skeleton, or with drops off.

check 808/808, test:net green, parity hashes unchanged.

**Learned**

The catalogue already has a neck slot, so the Horn as a worn piece needs no new slot.

**Next**

G3b, what is left:
- the Saltmarsh Warrens turned to the Warrens' type;
- the tuning to the bar;
- the Horn, once answered.

Then the Warrens open on Wren's tab.

## 2026-11-19: Session 263, Grubnose remounts (G3b, part one)

**What changed**

Phase 3 of Chief Grubnose. At `grubnose.phase3At` (30%, on the panel), while he fights on foot, a second roar (`phase: 3, chief: true`): the Pig gets up enraged and he climbs back on. The view draws him mounted again and the downed Pig goes.

Remounted, the Pig's charges come in runs of three (`rush1` to `rush3` in `EnemyState.attack`, so nothing new rides the wire):
- The first and second charges, ended by a wall, a hero or the end of their line, turn at once onto the hero and wind up the next. That turn is `grubnose.rushTelegraphMs` (550, on the panel), against the first charge's 1000 (`chargeWindupMs`, also read by `EnemyView` for the wind-up's glow).
- A guard still stops the first two dead, as in phase 1.
- The third has the orange rim (`telegraphColour` heavy): no guard stops it, a guard is broken, and a wall it meets stuns him, the punish window.
- After the third, the Chief slings from the saddle at the farthest hero, as after a phase 1 charge.

The banner reads "The Pig gets up enraged: Grubnose remounts: charges in threes, and the rimmed third breaks a guard", and `Sfx` plays a squeal over a snort.

`grubnose.test.ts` adds three cases:
- the roar at 30% and a run of three, the second and third wind-ups no longer than the turn;
- a wall turns a first charge, and stuns a third;
- a guard stops a first charge dead, and breaks on a third.

check 805/805, test:net green, parity hashes unchanged.

**Learned**

The bench on Saltmarsh, 5 seeds:

| party | kills | median time to kill | damage taken | reached phase 3 |
|---|---|---|---|---|
| solo | 5 of 5 | 104 s | 110 | 5 of 5 |
| duo | 5 of 5 | 61 s (0.59 of solo) | 200 | 5 of 5 |
| trio | 5 of 5 | 37 s | 24 | 5 of 5 |
| solo + 3 henchmen | 5 of 5 | 22 s | 10 | 4 of 5 |

Every fight now shows all three phases. Health is still short of the 180 to 300 s solo bar. That tuning comes with G3b's last part, as the Gravehand's and the Warden's did.

**Next**

G3b, what is left:
- his signature drops (the Pot-lid Shield, the Slingshot Bracer, Grubnose's Horn);
- the Saltmarsh Warrens turned to the Warrens' type;
- the tuning to the bar.

Then the Warrens open on Wren's tab.

## 2026-11-19: Session 262, the Pig lies stunned, the horn sounds, and a throw stops at the wall (G2b, part five)

**What changed**

- **The Pig lies where it fell.** When Grubnose is unhorsed, the Pig no longer vanishes. It is drawn on its side where he came off, with stars turning over it (`EnemyView.buildDownPig`: the mount's meshes shared, rolled over its barrel). The sim keeps no Pig of its own, so the view lays it at the spot it first saw phase 2. A browser that joins mid-phase lays it where the Chief stands then.
- **The horn is a horn.** His phase-2 roar now carries `chief: true`. It used to show the Warden's banner ("The Warden calls the dead") and play the Warden's roar. Now:
  - the banner reads "Grubnose blows his horn: his goblins come, and his loot pile pays them: smash it";
  - `Sfx` plays two cracked blasts that sag flat.
- **A hero thrown at a wall stays in the hall.** A heavy hit's shove (`mode: 'hurt'`) now stops at the first wall, under the existing `combat.sweepFastMoves`, as enemy launches and lunges already did. The parity test turns that switch off, so the hashes are unchanged.
- **The bench's hero goes for the pile** while it stands, as it does the Mason's Wardstones.

`sweptMoves.test.ts` adds a case: a hero thrown with the War Pig's 4.2 m at a thin wall stays on its side, and with the switch off goes through. The horn case checks the event is the Chief's.

check 802/802, test:net green, parity hashes unchanged.

**Learned**

The solo stall at 36% (Sessions 260 and 261) was not the pile. On both stalled seeds, the Pig's charge pinned the hero against the hall's back wall. Its 4.2 m throw (about 0.6 m in its first tick) carried the hero through the wall. They dropped 2.4 m to the ground outside and swung up at a boss they could never reach, until the bench timed out. A player would have been stuck there too.

The hurt slide was the one fast move `sweepFastMoves` never covered.

The bench on Saltmarsh, 5 seeds:

| party | kills | median time to kill | damage taken |
|---|---|---|---|
| solo | 5 of 5 (was 3 of 5) | 97 s | 99 |
| duo | 5 of 5 | 57 s (0.59 of solo) | 171 |
| trio | 5 of 5 | 36 s | 35 |
| solo + 3 henchmen | 5 of 5 | 22 s | 10 |

Phase 3 is not built yet, so no fight reaches it. The solo kill is still far under the 180 to 300 s bar, so tuning waits for G3b.

**Next**

G2b is whole. Then G3b:
- phase 3: the Pig gets up enraged, the Chief remounts, charges in threes;
- his drops;
- the Saltmarsh turned to the Warrens' type.

Then the Warrens open on Wren's tab.

## 2026-11-19: Session 261, the loot pile spills its coin (G2b, part four)

**What changed**

Grubnose's loot pile now carries `grubnose.pileCoin` (40, on the panel) as a Pilfer sack (`EnemyState.sack`, E1i). When it falls, smashed or with him, `killEnemy`'s `spillSack` drops the coin where it stood. On a floor that coin is D4's loot, picked up by walking over it and banked with the floor's finds.

`raiseFromEdges` now returns what it raised, so the horn can fill the pile's sack. The pile case in `grubnose.test.ts` checks the sack is full, then empty once the pile is smashed.

check 801/801, test:net green, parity hashes unchanged.

**Learned**

The design asks for the pile to be "a prop, D4's spray". The thief's sack already does exactly that for an enemy: coin on the floor, with ids clear of the props'. So the pile needed no new loot path.

**Next**

To finish G2b:
- the Pig drawn lying stunned where it fell;
- a horn's own sound;
- the bench's hero taught to smash the pile (solo stalls at 36% on 2 of 5 seeds).

Then G3b.

## 2026-11-19: Session 260, Grubnose's loot pile (G2b, part three)

**What changed**

As he blows the horn, Grubnose raises his loot pile 3 m from him (`grubnose.pileRadius`). It is a new kind, `lootPile`, a heavy that only stands, as the Mason's Wardstones do: 220 health, no poise to break, no knockback.

While he fights on foot, the pile pays the goblins. Every `grubnose.pileRefillMs` (10 s) it stands, a Nest the horn raised and the party has felled is filled again: a fresh Nest Slinger 8 m from the pile. It never raises more Nests than the horn did. The timer is the pile's own `cooldown`, so nothing new rides the wire.

Smashing it stops the refills, and it falls with him. Its look is a heap of four sacks under a cone of coin, a pot-lid on top. The panel has its health and the refill time.

`grubnose.test.ts` adds a case:
- the horn raises the pile beside the Nest;
- a felled Nest is back within 10 s;
- once the pile is smashed, none comes back in 12 s;
- a standing pile falls when he does.

The horn case now expects the pile among the adds. check 801/801, test:net green, parity hashes unchanged.

**Learned**

The bench on Saltmarsh, 5 seeds:

| party | kills | median time to kill |
|---|---|---|
| solo | 3 of 5 | 90 s |
| duo | 5 of 5 | 54 s (0.59 of solo) |
| trio | 5 of 5 | 35 s |

The solo hero still stalls at 36% twice, the same two seeds as before the pile. So the pile is not what stalls it. The scripted hero never smashes the pile and does not chase the Nests, which a player would. The bench's solo number means little until its hero is taught the pile.

The design's pile is "a prop, D4's spray": smashed, it should spray coin as a crate does. That is not in yet. Today it falls like any enemy, with no loot of its own.

**Next**

To finish G2b:
- the pile's coin spray when smashed;
- the Pig drawn lying stunned where it fell;
- a horn's own sound;
- the bench's hero taught to smash the pile.

Then G3b: the remount at 30%, charges in threes, its drops, the Saltmarsh turned to the Warrens' type.

## 2026-11-19: Session 259, Grubnose's horn: the Nests and the Crew (G2b, part two)

**What changed**

The horn now brings adds, by weakness (`docs/bosses.md` 1.3). They are two new kinds, each a goblin of the roster with numbers of its own:
- **Nest Slinger.** A Goblin Slinger, warded: arrows land harder and spells are turned aside, so it is the archer's job.
- **Pot-lid Crew.** A Pot-lid Goblin, armoured: a blade does little and a staff does full damage, so it is the mage's job. It rushes the mage while one stands (`nearestTarget`), past a nearer blade.

As the horn ends, `hornAdds` raises as many as the heroes, round him at `grubnose.addRadius` (8 m):
- one hero: a Nest;
- two heroes: a Nest and the Crew;
- three heroes: a second Nest.

Henchmen and summons do not count. The Crew comes in opposite the first Nest.

Both kinds are dressed as goblins: the Nest as a Slinger, the Crew with the pot-lid. They pose as their parents do and count in the Pack Leader's war cry. They have their own panel ranges for health and the Nest's damage.

`grubnose.test.ts` adds two cases:
- the horn raises one Nest for a hero alone, and the count grows with the party; each kind has its weakness;
- the Crew picks the mage past a nearer sword, and the sword once the mage is down, while a Nest takes the nearest.

check 800/800, test:net green, parity hashes unchanged.

**Learned**

The bench on Saltmarsh, 5 seeds, phases 1 and 2:

| party | kills | median time to kill | damage taken | potions |
|---|---|---|---|---|
| solo | 3 of 5 (2 timeouts at 36% left) | 83 s | 129 | 1.2 |
| duo | 5 of 5 | 54 s (0.65 of solo) | | |
| trio | 5 of 5 | 33 s | | |

So the adds make the solo hero bleed: damage taken rose from 18 to 129. But the boss is still far short of 1.2's 180 to 300 s for a solo kill.

The two solo timeouts both stop at 36% left, after the horn. The scripted hero does not finish him on foot. It may be the bench's hero, not the boss; the next session looks at that before tuning.

**Next**

G2b part three:
- the loot pile at the hall's centre that refills a Nest every 10 s, a prop the party can smash;
- the Pig drawn lying stunned where it fell;
- a horn's own sound in place of the Warden's roar.

Then G3b.

## 2026-11-19: Session 258, Grubnose unhorsed (G2b, part one)

**What changed**

Phase 2 of Chief Grubnose begins. At `grubnose.phase2At` (60%), between attacks, the Pig goes down and the Chief blows his horn: a 1.4 s `roar` (phase 2 on the event), then phase 2.

On foot he fights with his looted string. That is the Skeleton Warrior's two cuts on his own numbers (`gruntNumbers` reads `tuning.grubnose`):
- a 700 ms wind-up on a red strike;
- two cuts of 18 edge, 2.4 m reach over 120°;
- 900 ms recovery and a 1.1 s cooldown.

He never waits for an attack token. He no longer charges or slings while on foot.

`attackType` gives the string edge, so the tank's job and a damage-type resist read it right. The figure drops the Pig from under him and stands the Chief on the floor. The horn plays the Warden's roar until the adds come.

`grubnose.test.ts` adds one case. Below 60% he roars into phase 2, then winds up the string, red and edge, and lands two cuts for exactly twice the damage. With a hero 9 m off he neither charges nor slings.

check 798/798, test:net green, parity hashes unchanged.

**Learned**

The War Pig's frame was already built for the Chief to leave. The rider is a group on the body, and the Pig's parts are the body's other children. So unhorsing is just visibility, and nothing new on the wire beyond the `phase` the snapshot already carries.

The Pig lying stunned in the hall is not drawn yet. In phase 2 it is simply gone. That waits for part two, along with what makes phase 2 a fight for three.

**Next**

G2b part two, the horn's adds and the pile:
- **Slinger nests:** warded by sacks, weak to ranged.
- **A Pot-lid crew:** armoured, weak to magic, rushing the mage.
- **The loot pile** at the hall's centre: refills a nest every 10 s, a prop the party can smash.
- **The Pig** drawn lying stunned where it fell.

Then G3b.

## 2026-11-19: Session 257, Chief Grubnose and his Pig, mounted (G1b)

**What changed**

The Saltmarsh Warrens end on Chief Grubnose and his Pig (`grubnose.enabled`; off, the Warden as before). This is phase 1 of `docs/bosses.md` 2.5: the Chief riding the War Pig. It is one new `EnemyKind`, `grubnose`, in the boss role, with a brain of its own (`grubnoseBrain`):
- **The Pig's charge.** A 1000 ms wind-up on a red line with no rim, then a 14 m rush of 24 blunt that throws an unguarded hero 4.5 m. A wall stuns it 2.4 s, as the War Pig is stunned. It needs no attack token: the boss always gets its turn.
- **A guard stops it dead.** A guard that covers the charge holds as a stance holds a heavy: the heavy's chip and a block's shove, no break. The Pig is staggered, which is the punish window. This is a new optional `HeroHit.stopsOnGuard`, read only in `hurtHero`'s guard branch, so the arena's hashes do not move. Any guard counts, not only a shield's; the design says "on a shield", and that is for the playtest to judge. A Pig armoured after a stagger (G1) is not stopped.
- **The sling from the saddle.** After each charge, if a hero in sight stands at least 6 m off, the Chief slings at the farthest one instead. That is the archer's aim and shot on his own numbers: an 800 ms aim on a yellow line, then 12 pierce at 20 m/s. The cooldown after a sling is half a charge's. Then the Pig charges again. A hero close by is only ever charged. Nothing new rides the wire: the next attack is read from `attack`, which the last one left.

Its figure is a placeholder: the War Pig's frame at 1.7x with a goblin in the saddle. The goblin has a fur cloak, a hooked nose, a cap ringed with seven teeth, and a sling. The boss bar reads "Chief Grubnose and his Pig". The panel has its health, the charge's wind-up, damage, push, length, speed and wall stun, the cooldown, the sling's reach, aim and damage.

`grubnose.test.ts`:
- it ends the Saltmarsh Warrens only with its switch on;
- the charge's and the sling's colours and types;
- the charge's wind-up runs its telegraph, then it rushes and throws a hero;
- a covering guard stops the Pig staggered, with the hero still guarding;
- after a charge it slings at a far hero, the shot flies, and the next attack is a charge again;
- a near hero is charged.

check 797/797, test:net green, parity hashes unchanged.

**Learned**

The bench (`npm run bench:bosses -- --story saltmarsh --seeds 5`), phase 1 alone at today's 1900 health:

| party | kills | median time to kill |
|---|---|---|
| solo | 3 of 5 (2 timed out at 36% left) | 79 s |
| duo | 5 of 5 | 54 s (0.69 of solo) |
| trio | 5 of 5 | 31 s |
| one hero and three henchmen | 5 of 5 | 21 s |

Mounted alone it is far too soft for the bar (solo in 180 to 300 s). Phases 2 and 3 (G2b, G3b) add the horn's adds, the loot pile and the remount, so it is tuned after them, not now. The solo timeouts look like the scripted hero failing to close on a boss that keeps backing off to a charge's length. The Saltmarsh Warrens still play the Crypt's roster and type until G3b turns them.

**Next**

- G2b: phase 2 at 60%. The Pig down to a stun, the horn, Slinger nests and a Pot-lid crew, the Chief's looted string on foot, and the loot pile that pays the goblins.
- Then G3b: the remount and the charges in threes, the signature drops, and the Saltmarsh Warrens turned to the Warrens' type. Then tune on the bench.
- The Pilfer materials question waits on Michael.

## 2026-11-19: Session 256, the Goblin Chieftain (E1i, part nine)

**What changed**

The Warrens' elite, in the Barrow Knight's place: a pot-lid behind a war cry. It fights as a Shieldbearer does (`shieldNumbers`, `shieldTakes` and the views read `tuning.chieftain`). It has no rush. Instead, when a goblin stands within 10 m and its cry is ready, it stops behind its lid and draws breath for 1 s, still turning to keep the lid to the front. Then it cries the Pack Leader's war cry, quickening the goblins in reach, itself included, 1.25x for 5 s.

The cry and its pieces are now shared: `inCryRing`, `packInReach`, `drawBreath` and `warCry`.

The lid stays up through the breath, so a blow from the front is blocked and the cry goes on. Only a blow from the side or back, a held heavy or magic breaks it. It waits 12 s between cries, broken or not (`EnemyState.cryAt`).

| | Goblin Chieftain | Barrow Knight |
|---|---|---|
| health | 190 | 160 |
| guard | 120° | 130° |
| bash | 15, push 2.4 | the Shieldbearer's line |
| from afar | a war cry | a rush behind its shield |

The panel has its health, guard, bash, breath and the wait between cries.

Where it fights: a Warrens room spawns it where the composer puts a Knight. So do a Warrens floor's mini-boss and treasure guard from the Knight's tier, through Session 254's `roomKindIn`.

Its look: the goblin behind a big dented pot-lid, with a fur cap ringed with seven teeth. It holds the lid up in front as it draws breath.

`warrensChieftain.test.ts`:
- with a goblin in reach it cries at once, and a front blow neither hurts it nor stops the cry;
- the cry quickens the Cutter and itself;
- it then closes and bashes without crying again;
- a blow from behind breaks the cry and sets the wait;
- alone it never cries.

`warrensCutter.test.ts`'s undressed-kind check now asks the Warden, since all eight room kinds are dressed. check 791/791, test:net green, parity hashes unchanged.

**Learned**

All eight of E1i's roster stand: a Warrens room is goblins from end to end, mini-boss included. Two things remain before a party can meet them:
- **Opening the Warrens on Wren's tab.** It is shut today. Its story dungeons are not written, and its boss is G1b to G3b (Grubnose and his Pig).
- **A playtest of the roster.** Its numbers are from the bench of my head, not from play.

**Next**

- G1b to G3b, Grubnose and his Pig (`docs/bosses.md` 2.5). After them, the Warrens opening on Wren's tab. The Pilfer materials question waits on Michael.

## 2026-11-19: Session 255, the Pack Leader's war cry (E1i, part eight)

**What changed**

The Warrens' leader, in the Bone Priest's place. It is the first goblin with behaviour of its own (`packLeaderBrain`, reached through the leader role's brain).
- **How it moves:** it keeps 7 m behind its pack as the Priest does.
- **The cry:** when a goblin stands within `cryRange` (10 m) and its cooldown is spent, it draws breath for 900 ms, with a ring at its feet out to its reach. Then it cries, and every goblin in the ring, itself included, is quickened for 5 s (`EnemyState.quickUntil`).
- **What quickening does:** the enemy's whole step runs 1.25 times as fast, so it walks, winds up, attacks and recovers faster. It is one factor on the step's `edt` and speed, beside the burst's slow, and absent means 1, so the arena's hashes do not move.
- **What it leaves alone:** skeletons in reach are not of the pack.
- **Breaking it:** a hit during the breath breaks the cry, as a caster's channel breaks (`breakChannel`), and it reels 0.9 s. After a cry or a break it waits 9 s.

The panel has its health, reach, breath, quickening's length and factor, and the time between cries.

Its look: a goblin with a leather cap, two curling horns and a red war-paint band. It cries in the Priest's arms-up pose. The cry plays a short horn and a shout, with a red ring out to its reach and a spark over each goblin it quickened (`warCry` event). A room composes it where it would a Priest, which needs two raisable kinds there, so it always has a pack.

`warrensPackLeader.test.ts`:
- it quickens the Cutter in reach and itself (2), not the Skeleton Warrior beside them;
- a quickened step advances 1.25x and runs out;
- it does not cry alone;
- a hit during the breath stops the cry.

check 788/788, test:net green, parity hashes unchanged.

**Learned**

The breath's ring is the leader role's colour, violet with damage types on, and 10 m wide. It says "hit me now", not "step out", but it looks like a caster's circle. Whether it reads right is one for a playtest of the Warrens. A quickened goblin shows only the spark as the cry lands, so a lasting mark (a red glint in the eyes while it lasts) may be wanted.

**Next**

- The Goblin Chieftain (the elite, the Knight's slot: a pot-lid behind a war cry), the last of the roster. Then the Warrens can open on Wren's tab, and G1b to G3b follow. The Pilfer materials question waits on Michael.

## 2026-11-19: Session 254, the Cave Ogre (E1i, part seven)

**What changed**

The Warrens' heavy. It runs on the Bone Brute's brain, reading `heavyNumbers(e)` (`tuning.ogre`), in both the brain and the view. Against the Brute's numbers:

| | Cave Ogre | Bone Brute |
|---|---|---|
| health | 360 | 320 |
| poise | 26 | 22 |
| wind-up | 1150 ms | 1000 ms |
| slam | 2.7 m ring, 32 blunt, throws 3 m | 2.2 m, 28, 2.2 m |
| stands after | 1.8 s | 1.4 s |

It has more ring to roll out of and gives a longer turn at it after. The panel has its health, wind-up, ring, damage and recovery.

Where it fights: a Warrens room spawns it in the Brute's place. So do a Warrens floor's mini-boss and a treasure room's guard below the Knight's tier (`roomKindIn` there too, same draws and spots), which were Bone Brutes in goblin rooms. No Bone Priest raises it.

Its look: the Brute's body in a damp moss-grey hide at 1.6 scale, its club a rock lashed to a log.

`warrensOgre.test.ts`: standing in front of it takes 32 after a longer wind-up than a Brute's. `warrensCutter.test.ts`'s "a kind not yet dressed stays a skeleton" now asks the Knight. check 784/784, test:net green, parity hashes unchanged.

**Learned**

The mini-boss and the treasure guard picked their kind directly, not through `roomKindIn`, so a Warrens floor would have kept a crowned skeleton among goblins. Both go through it now. Once the Chieftain lands, the Knight's tier swaps the same way.

**Next**

- The Pack Leader (its war cry, a new brain in the Priest's slot), then the Chieftain. The Pilfer materials question waits on Michael.

## 2026-11-19: Session 253, the Goblin Shaman (E1i, part six)

**What changed**

The Warrens' caster. It runs on the Wraith's brain (`casterBrain`), reading `tuning.shaman`: it keeps its distance, channels a violet circle at a hero's feet, and any hit breaks the channel. Its circle is a hex that bursts for 12 magic damage as it lands instead of Chilling, since Chill is the Crypt's twist and Pilfer the Warrens'. The burst lands after the lag grace has been waited out, so a step out that was on time on the player's screen still counts. Against the Wraith's numbers:

| | Goblin Shaman | Wraith |
|---|---|---|
| health | 36 | 45 |
| channel | 1250 ms | 1600 ms |
| circle | 1.7 m, 12 magic damage | 2 m, Chill |
| keeps off | 8 m | 9 m |
| cooldown | 3.8 s | 3.5 s |

The panel has its health, channel, circle radius, damage and cooldown. A Warrens room spawns it in the Wraith's place, and no Bone Priest raises it (`GOBLINS`).

Its look: the goblin on its feet (it does not float), a crooked stick topped with a small skull glowing violet, and a crest of three purple feathers so it stands out in a pack of Cutters. It channels in the Wraith's pose.

`warrensShaman.test.ts`: a hero standing in the circle takes 12 and no Chill, where the Wraith's chills and deals nothing; its channel is shorter; a hero who steps out takes nothing; a hit breaks the channel. check 782/782, parity hashes unchanged.

**Learned**

What the Shaman's circle does was not spelled out: Poison (option B) was turned down for Pilfer, and Chill belongs to the Crypt. A plain damage burst keeps the role's lesson (step out, or break it with an arrow) without adding a third hero state. If Michael wants something else here, the circle's landing is one line in `casterBrain`.

**Next**

- The Cave Ogre (the Brute's slot), then the Pack Leader's war cry and the Chieftain. The Pilfer materials question waits on Michael.

## 2026-11-19: Session 252, the War Pig (E1i, part five)

**What changed**

The Warrens' charger. It runs on the Crypt Hound's brain and line, reading `tuning.warPig` through `rushOf`. Against the Hound's numbers:

| | War Pig | Hound |
|---|---|---|
| health | 80 | 45 |
| poise | 9 | 5 |
| wind-up | 950 ms | 800 ms |
| rush length | 12 m | 11 m |
| rush damage | 16 blunt | 14 edge |
| throw | 4.2 m | 3.5 m |
| stunned on a wall | 2.6 s | 2.2 s |

It is easier to read and worse to stand in front of. The panel has its health, wind-up, damage and throw. A Warrens room spawns it in the Hound's place, and no Bone Priest raises it (`GOBLINS`).

Its look: the Hound's frame in a brown hide, with a barrel of a body over the spine and two tusks, at 1.15 scale.

`warrensPig.test.ts`: standing in its line takes 16 and a knock-down, after a longer wind-up than a Hound's. check 779/779, test:net green, parity hashes unchanged.

**Learned**

The Warrens now dress four of the Crypt's eight room kinds: fodder, archer, shield and charger. What is left is the Shaman, the Pack Leader (the Priest's slot), the Cave Ogre (the Brute's) and the Chieftain (the Knight's). A Warrens room that rolls a Priest, Wraith, Brute or Knight still fields that skeleton until those land.

**Next**

- The Goblin Shaman (caster, the Wraith's slot), the Cave Ogre, then the Pack Leader's war cry and the Chieftain. The Pilfer materials question waits on Michael.

## 2026-11-19: Session 251, the Pot-lid Goblin (E1i, part four)

**What changed**

The Warrens' shield, the third goblin:
- **Its brain:** the Skeleton Shieldbearer's brain and block, reading `shieldNumbers(e)` (the brain, the block in `shieldTakes`, and the views).
- **Its numbers (`tuning.potlid`), against the Shieldbearer's:**

| | Pot-lid Goblin | Shieldbearer |
|---|---|---|
| health | 55 | 80 |
| guard | 100° | 130° |
| turn | 200°/s | 140°/s |
| heavy dents the lid for | 3 s | 2.5 s |
| bash | 9, push 1.8 | 12, push 2.2 |

  So a blow 60° off its front gets past the lid, and the goblin turns to cover its side sooner. The panel has its health, turn, guard and dent time.
- **Where it fights:** a Warrens room spawns it in the Shieldbearer's place.
- **Its look:** the goblin with its round shield back on its arm as a dull tin pot-lid.
- **`GOBLINS`** in `roles.ts` now keeps every goblin from a Bone Priest's raise.

`warrensPotlid.test.ts`: a front blow is blocked; a blow 60° off lands on the lid but not on the tower shield; turning to a hero at its side, it is over 1.3x quicker than the Shieldbearer. check 777/777, test:net green, parity hashes unchanged.

**Learned**

Three of the eight goblins came in as dressings of existing brains, in roughly a third of a session each. The rest will not: the War Pig, Shaman and Cave Ogre are brains already, but the Pack Leader's war cry and the Chieftain's cry behind a pot-lid are new behaviour.

**Next**

- The War Pig (charger), then the Shaman (caster). The Pack Leader replaces the Priest's raise, so it needs its own brain. The Pilfer materials question waits on Michael.

## 2026-11-19: Session 250, the Goblin Slinger (E1i, part three)

**What changed**

The Warrens' archer, the second goblin:
- **Its brain and numbers:** the Skeleton Archer's brain (aim, lock, loose, back off), reading `tuning.slinger` through `archerNumbers`. Against the archer's numbers: 34 health (not 45), poise 3, 3 m/s, a 900 ms aim (800), a stone of 9 damage (the arrow's 8), and it backs off at 5 m.
- **Its stone:** `fireEnemyArrow` lobs it. It crosses the ground at `arrowSpeed` (13 m/s) and is thrown up just enough to come down where the aim locked, under the arrows' gravity plus `slinger.lobGravity` (12). It travels as an enemy arrow with `stone: true`, falls under that gravity in `stepProjectiles`, and lands blunt. The panel has its health, speed, lob and damage.
- **Where it fights:** `ROOM_KINDS` swaps it in for the Skeleton Archer in a Warrens room. No Bone Priest raises it.
- **Its look:** the Cutter's goblin with a sling cord and stone for a weapon, and the archer's poses. The stone is drawn as a grey lump with no streak.

`warrensSlinger.test.ts`: four seeds, every Crypt archer is a Warrens Slinger; a stone leaves rising and lands on a hero standing still, blunt, for the Slinger's damage. check 774/774, test:net green, parity hashes unchanged (the slice's arrows keep `life` 2 and their flight).

**Learned**

The telegraph's hue follows the damage type under B4, so a Slinger's aim, being blunt, draws red as a melee blow does, not yellow as an arrow's. If that reads wrong in play, the fix is in `telegraphTell` (a projectile of any type keeps yellow), not in the stone.

**Next**

- The Pot-lid Goblin (the shield role), then the War Pig. The Pilfer materials question waits on Michael.

## 2026-11-19: Session 249, Pilfer, the Warrens' twist (E1i, part two)

**What changed**

Michael's A on the Warrens' twist. `sim/pilfer.ts`, behind `pilfer.enabled`:
- **The snatch:** a Goblin Cutter's cut that lands on a hero (in `hurtHero`, so after the lag grace, and never through a dodge, parry or block) takes `pilfer.share` (0.25, on the panel) of the party's found coin on the floor, at least 1 and never more than there is. A `pilfered` event carries it.
- **The run:** a Cutter with a sack fights no more. It gives up its attack token and runs from its hero, sliding along a wall rather than standing into it. Its figure wears the sack over its head (`EnemyView`).
- **The return:** `killEnemy` spills the sack as a coin pile where the thief fell, picked up as any coin is. A fight room stays shut until its last enemy dies, so a cleared room loses nothing.
- **The toast:** "A Goblin Cutter snatched N coin", for the hero robbed and the rest of the party.

Coin only. Lumber and stone are in the heroes' bags, which are the browsers' until Phase 3, and the server cannot tell whose bag holds them. Asked in `decisions.md` Pending (A recommended: coin only until Phase 3).

`pilfer.test.ts`: with 40 coin found, the cut takes 10 and the thief ends more than 2 m further off within 3 s, cutting at most once more; killed, it spills 10 where it fell, and walking over the pile banks 40 again; no coin found, or the switch off, and nothing is taken. check 771/771, test:net green, parity hashes unchanged (no Cutter ever stands in the arena).

**Learned**

`hurtHero`'s `'hit'` return is the one place every enemy blow that truly lands passes through, pending or not. A hit's other effect ("on landing, do X") belongs there, keyed by `hit.enemyId`, rather than in each brain's strike.

**Next**

- The Goblin Slinger (archer, a lobbed stone). The materials question waits on Michael.

## 2026-11-19: Session 248, the Goblin Cutter (E1i, part one)

**What changed**

Michael's A on E1i (19 Nov). The first Warrens kind is the Goblin Cutter, the fodder:
- **Its numbers:** `tuning.cutter`, the Skeleton Warrior's shape, lighter and quicker: 40 health (not 60), poise 4, 4.2 m/s, a 480 ms wind-up (600), cuts of 7 (10) with a little less reach, and it is thrown further. Health, speed, wind-up and damage are on the panel.
- **Its brain:** the fodder role's, the grunt's, reading `gruntNumbers(e)`; it flinches as a light enemy does, cuts edge, and no Bone Priest raises it (a priest raises bones).
- **Where it fights:** `ROOM_KINDS` in `roles.ts`. A Warrens room's composer spends its budget on the Crypt's kinds with the same draws, and `spawnRoomGroup` (and the mini-boss's pack) spawns the type's kind for each role it has built. So a Crypt room is unchanged, and a Warrens room has the Crypt's shape with Cutters for the Skeleton Warriors, on the same spots.
- **Its look:** the skeleton's frame recoloured green, long ears, a hooked nose and a notched cleaver, no shield, at 0.78 scale (1.2 m).

The Warrens stay shut on Wren's tab (`open: false`) until enough of the roster stands. `warrensCutter.test.ts`: three seeds, every Warrens room matches its Crypt twin kind for kind (Skeleton Warriors as Cutters) and spot for spot; the Cutter's wind-up runs 480 ms and its cut lands. check 768/768, test:net green, parity hashes unchanged.

**Learned**

Swapping kinds after the composer, rather than giving the Warrens a composer of their own, keeps every Warrens room the same shape as the Crypt's from the same seed, so each new goblin lands without moving anything else. A goblin with a brain of its own (the Pack Leader's cry in place of the Priest's raise) will need the swap to carry its placement too.

**Next**

- Pilfer on the Cutter: its hit snatches a share of the party's carried finds, it runs for the far door with a sack, and killing it drops the share. Then the Slinger.

## 2026-11-17: Session 247, a heavy hit's throw eases instead of snapping

**What changed**

The critic's bug: a Warden slam that lands on a hero showed on that hero's screen as a 3 to 4.6 m teleport, even at 0 ms, and counted as a snap. It happened 7 times in 2 fights.

The cause: the server throws the hero (the slice's `knockbackDealt` 2.8 m, at 21 to 25 m/s). Prediction only learns of the throw a snapshot later, so the whole throw arrives as one correction, past `SNAP_M`.

The fix follows the tile's fall (Session 115) and the mispredicted swing (Session 171):
- **Detecting it:** `thrownBy(events, id)` in `game/Session.ts` is true when the snapshot carries a heavy `heroHurt` for our hero.
- **Easing it:** for half a second of server time after one, `ClientSession` eases a correction up to `thrownEaseM()` instead of snapping. That is the snap limit, plus the longest throw any enemy deals (`longestKnockbackM()`, read from every tuning group's `knockbackDealt`, so a panel edit moves it too), plus half a second of sprinting: 9.3 m today.
- **Unchanged:** a light hit never widens the limit. Browser only; the fight and the parity hashes are unchanged.

`thrownEase.test.ts`: the server throws a sprinting hero back against the sprint with the Warden's push, the browser sprints on for 300 ms, and they part by 2.81 m. That is past the 2.5 m snap limit and inside the 9.3 m eased one. check 765/765, test:net green.

**Learned**

Every server-only move of our own hero (a fall, a throw, a swing decided differently) wants the same treatment: an event names it, and the limit widens briefly. Anything the server moves that prediction cannot step is a candidate.

**Next**

- The critic's rerun should show 0 snaps on the Warden's slam. Nothing else in E1 is open to the builder: the Warrens' twist and the Warden's duo wait on Michael, and the graphics cost and the crowd need a real machine.

## 2026-11-17: Session 246, E1i's roster asked

**What changed**

Docs only. Every Crypt boss line of the boss pass's cut is built (W1 waits only on the duo question), so E1i, the Goblin Warrens' roster, is next, and it is a (design) line. Asked in `decisions.md` Pending:
- **The roster**, the same in every option: Cutter, Slinger, Pot-lid Goblin, War Pig, Shaman, Pack Leader (a war cry that quickens its pack), Cave Ogre and a Goblin Chieftain, each a new kind on today's brains, so the Crypt's rooms are untouched.
- **The twist:** A, Pilfer (a Cutter's hit snatches carried finds, the thief runs, killing it drops them back; recommended); B, Poison from the Shaman; C, the Pack Leader's cry alone.

**Learned**

Chill is still the only state a hero can carry (`sim/chill.ts`). Whatever the Warrens' twist is, it is the second, so a corner line and an icon come with it.

**Next**

- On Michael's answer: the Warrens' kinds one a session, then G1b to G3b (Grubnose and his Pig). W1 waits on the duo answer; the graphics item and the crowd need a real machine.

## 2026-11-17: Session 245, the Warden tuned to the solo bar (W1)

**What changed**

Under `warden.underRules` (off in the parity test, so the slice's Warden is untouched):
- **Health:** the Warden has `rulesHpMult` (2.1) of `maxHp`, applied in `createEnemy`. That is 4200 for a lone hero.
- **Slams:** a slam deals `rulesSlamDamage` (20, not 32). This covers the near, far and rolling slams, which share `slamLands`.
- Both numbers are on the panel.

Saltmarsh, 20 seeds, level 8:

| party | Session 242 | now |
|---|---|---|
| solo | 115 s, 1.1 potions | 18 of 20 in 207 s, 2.2 of 3 potions, 244 damage (slam 150) |
| duo | 0.52 | 0.59, 0.3 potions, nobody downed |
| trio | 33 s | 64 s |
| solo with three henchmen | | 48 s |

Probes on 10 seeds, health and slam: 3000/32 gave solo 156 s; 3600/32 gave 174 s with 2.6 potions (the slam 203 of 265 damage); 4600/16 gave 225 s but 8 of 10 kills.

check 762/762 (1 new in `wardenAdds.test.ts`), parity hashes unchanged.

**Learned**

The solo bar wanted health and a lighter slam together. Health alone runs the lone hero out of potions before the fight is long enough.

The duo ratio sits at 0.57 to 0.64 whatever the health. The duo's boss is 1.35x, but the pair deals only about 2.3x the lone hero's damage, because the lone hero is attacked half as often and so swings more. Asked in `decisions.md` Pending (A recommended: judge it in a playtest).

**Next**

- The duo question waits on Michael. Otherwise W1 and K1 are built. What is left for the builder in E1 needs a real machine (graphics cost, the crowd) or Michael (B8's feel, the Gravehand's playtest).

## 2026-11-17: Session 244, the Gallery Longbow (the Mason's third drop)

**What changed**

Michael's A on the Mason's third drop (control room, 17 Nov). The **Gallery Longbow** (a yew shortbow, as `docs/bosses.md` 2.2 gives it) is offered to the warded job, the archer who broke the Chanters' rebuilds.
- **What it does:** an arrow of it that breaks a Bone Chanter's rebuild stuns the Chanter for `chanter.galleryStunMs` (1 s, on the panel) instead of the usual short break.
- **How:** it is a new signature property, `channelStun`. It is taken only on a bow (`readGearItem`), and only as `true` on a loadout. It reaches the fight as `Mods.channelStun`, and `breakChannel` reads it from the hero, on the server alone.
- Behind `bosses.signatureDrops`, which the parity test turns off.
- The Mason's list is now tank, armoured, warded.

check 761/761 (2 new in `galleryLongbow.test.ts`; `mason.test.ts` now expects three pieces), test:net green, parity hashes unchanged. Not yet seen in a browser.

**Learned**

Michael's answer names the Chanter, so the stun is the Chanter's alone. The document's wording ("stuns the caster") would also cover Wraiths and the Crownbearer, which is one condition in `breakChannel` if he wants it.

**Next**

- W1's tuning to 1.2's bar under `warden.underRules`: solo is at 115 s with 1.1 potions, against 180 to 300 s with a potion left.

## 2026-11-17: Session 243, the Barrow Skirmisher (W1's phase 2 adds, part two)

**What changed**

The second of Michael's two Warden-only kinds, and the third place in the Warden's add order (`WARDEN_ADDS`: Guard, Cantor, Skirmisher).
- **The Barrow Skirmisher** (`skirmisher`): a Skeleton Archer's dressing on the archer's brain with its own numbers (`tuning.skirmisher`). It is light (32 health) and quick (3.6 m/s against 2.4). It backs off from 6.5 m, not 4.5, and aims and looses a little faster. A red rag round its brow marks it as the blade's job.
- **Its rule:** any melee blow from a hero that lands staggers it (`damageEnemy`), so a blade that closes on it ends its shooting. Arrows and spells hurt it but do not stagger it unless they break its poise.
- **When it rises:** one fewer add than the heroes, so the Skirmisher only rises for a party of four. A trio still meets the Guard and the Cantor, as Michael's A gave the count.

check 759/759 (2 new in `wardenAdds.test.ts`), parity hashes unchanged. Not yet seen in a browser. The bench runs at most three heroes, so its numbers don't change.

**Learned**

`bosses.md` 2.3 asks for one of each at trio size. Michael's count gives the trio two. If a trio should meet the Skirmisher too, the count is one line in `raiseWardenAdds`. The playtest of the Warden will show whether it is missed.

**Next**

- W1's tuning to 1.2's bar under `warden.underRules`: solo is at 115 s with 1.1 potions, against 180 to 300 s with a potion left. Lever: health together with the lone hero's slam.
- The Gallery Longbow (Michael's A, 17 Nov): a channel-breaking arrow stuns a Bone Chanter 1 s.

## 2026-11-17: Session 242, the Grave Cantor (W1's phase 2 adds, part one)

**What changed**

Michael's A on the Warden's phase 2 adds (control room, 17 Nov). Behind a new `warden.underRules`, which the parity test turns off.
- **The roar:** under the rules, the Warden's 60% roar raises adds weak to a style instead of the raised dead. Count: one fewer than the heroes, at least one (the Mason's count, `masonAdds`), at most `warden.adds` (3). Order: a Mortar Guard (magic's job), then a Grave Cantor (the archer's). The Barrow Skirmisher comes next session and fills the third place.
- **The Grave Cantor** (`cantor`): a Bone Priest's dressing on the Priest's brain, with its own numbers (`tuning.cantor`: 80 health, keeps 10 m off, a 2.5 s chant every 5 s). It is warded (arrows 1.5x, spells turned aside) and wears a pale ward-ring behind its hood. It raises the fallen as the Priest does, so a downed Guard stands again unless the Cantor is dealt with. An arrow or bolt breaks the chant; a blade's light blow does not, only a stagger.
- `wardenPhases.test.ts` now tests E1g's raised dead with the rules off.

Saltmarsh, 10 seeds, level 8:

| party | before (Session 240) | now |
|---|---|---|
| solo | 86 s, 0.8 potions | 115 s, 1.1 potions, 148 damage |
| duo | 0.61 of solo | 0.52 |
| trio | 37 s | 33 s |

check 757/757 (3 new in `wardenAdds.test.ts`), parity hashes unchanged. Not yet seen in a browser.

**Learned**

The adds already move the bench toward 1.2's bar before any health change. A lone hero now meets one armoured Guard, not three quick skeletons, so the fight is longer for the right reason.

**Next**

- W1's adds, part two: the Barrow Skirmisher (an archer dressing, low health, a melee blow staggers it), third in the order. Then the tuning to the bar.

## 2026-11-17: Session 241, the tank's stance (B8)

**What changed**

Michael's A on B8 (control room, 17 Nov; `docs/bosses.md` 1.6): with a shield in the off-hand, today's guard is the tank's stance. No new key.
- **The walk:** a guard behind a shield or a buckler walks at `guard.stanceMoveFrac` (0.5) of run speed, against 0.45 without one. Prediction reads the same off-hand from the hero's mods, so it walks the server's speed.
- **The heavy:** a heavy that meets the stance no longer breaks it. Half gets through (`guard.stanceHeavyDamageFrac`) and the tank is driven back (`guard.stancePushM`, 1.2), guard still up. Without a shield, a heavy breaks the guard as before.
- **The Paladin:** Bulwark's pulse (a perfect parry) now also gives the Paladin 30% less damage taken for 3 s (`specs.bulwarkReduction`, `bulwarkReductionMs`; `PlayerState.bulwarkUntil`, optional).
- Behind `guard.shieldStance`, which the parity test turns off. All numbers are on the panel.
- **Why the buckler counts:** the tank's signature drops include the Ringward and Crown-catcher Bucklers, so a tank carrying one should have the stance.

check 754/754 (4 new in `stance.test.ts`), test:net green, parity hashes unchanged. Not yet seen in a browser.

**Learned**

The guard already walked, at 0.45 of run speed; the decision's "cannot move" was wrong. So the stance's walk is a small change, and the heavy is what makes it a different tool.

**Next**

- The Warden's phase 2 adds (Michael's A, 17 Nov): the Barrow Skirmisher and the Grave Cantor, about two sessions. Then the Gallery Longbow (his A).

## 2026-11-17: Session 240, the Warden on the bench (W1's gate, measured)

**What changed**

The boss bench's heroes now wait for the Warden's slam circle to lock before they roll (`lockS` in `tests/bosses.ts`; `wardenPace` is exported for it).
- **Why:** the circle turns with its hero for 0.4 of the wind-up, at the phase's pace. The bench hero had been rolling while the circle still followed, so the slam landed anyway. This is the bug Sessions 226 and 234 fixed for the Gravehand's slam and the Mason's hod.
- **What still follows:** a rolling slam's first circle locks the same way; the far slam and a chain's later circles never follow.
- Nothing in the game changed.

Saltmarsh's Warden, 10 seeds, heroes at level 8:

| Warden health | solo | duo | trio |
|---|---|---|---|
| 2000 (today) | 10 of 10 in 86 s, 0.8 potions, 139 damage (was 9 of 10, 177 damage) | 0.61 | 37 s |
| 4200 | 8 of 10 in 172 s, 2.5 potions | 0.57 | 69 s |
| 4600 | 6 of 10 in 190 s | 0.56 | 74 s |

check 750/750.

**Learned**

Health alone cannot meet 1.2's bar for the Warden. The bar asks for a solo kill in 3 to 5 minutes with a potion left, and a duo in under half that. At 4200 health the slam alone deals 230 of the lone hero's 290 damage. The duo ratio barely moves with health: 0.61 at 2000, 0.57 at 4200. So the solo needs less slam pressure (a Warden-only lone-hero pace, or slam damage under `warden.underRules`) as well as more health. Phase 2's adds will also move both numbers, so tuning now would be redone.

**Next**

- W1's phase 2 adds, waiting on `decisions.md` Pending. Then the tuning, behind `warden.underRules`.
- Nothing else in the current section is open to the builder. B8, the Gallery Longbow and the Gravehand's trio wait on answers. The graphics cost and the crowd items need a real machine.

## 2026-11-17: Session 239, the Crown-catcher Buckler (K1, part three)

**What changed**

The Hollow King's third signature drop, the tank's: the **Crown-catcher Buckler** (a studded buckler, `SIGNATURES.king`, `docs/bosses.md` 2.4). Behind `bosses.signatureDrops`, which the parity test turns off.
- **What it does:** a parry of his thrown crown, on any parry (a guard's window, the buckler's deflect, the dagger's riposte), sends it back at him. It strikes him for `king.crownCatchMult` (3) times what it would have dealt and takes `king.crownCatchPoise` (15) off his poise, on top of a parry's own. A crown still flying out turns for home from where it was met. Both numbers are on the panel.
- **How:** the crown's hit is marked `HeroHit.crown`, so the pending hit (after the lag grace) and the direct hit both reach `parry()`, which calls `catchCrown`. The server decides it; prediction never does.
- **Where it shows:** a new `crownCaught` event, and the corner says "Crown sent back" instead of "Parry".
- **Checks:** `Signature.crownCatch` is taken only on a shield-slot item, and `Mods.crownCatch` only as `true`. The tank is offered it by the job score they already earn by taking his blows on a guard.

check 750/750 (3 new in `crownCatch.test.ts`; `kingDrops.test.ts` now expects three pieces), test:net green, parity hashes unchanged. Not yet seen in a browser.

**Learned**

The parry already had everything it needed: the enemy that dealt the hit, and both the immediate and the lag-grace paths. One flag on the hit was enough. The crown was never a projectile, and it did not need to become one.

**Next**

- K1's drops are whole. Left of W1 and K1: the bench against the bar, and W1's phase 2 adds, which wait on `decisions.md` Pending.

## 2026-11-16: Session 238, the Crownbearer (K1, part two)

**What changed**

The Hollow King's 60% roar now raises a **Crownbearer** with his two Barrow Knights (`king.underRules`, `king.crownbearers` 1; the parity test turns the switch off).
- **Who it is:** a Wraith's body with a thin gold circlet over the hood, floating. It is a caster, warded (B5): arrows hit it 1.5x and a spell is turned aside, so it is the archer's job.
- **What it does:** it keeps 10 m from the heroes. While its King stands it channels a violet circle at its own feet for 6 s, then rests 2 s (`crownbearer.*`, on the panel). Any landing hit breaks the channel.
- **The crown:** while it channels, the King's crown comes home ready to throw. When the crown returns he skips the 0.6 s rest and his cooldown, so a far hero meets throw after throw until the archer breaks the channel.

check 747/747 (4 new: the kind, its rise with the rules on and off, the channel and the arrow, the crown's return), test:net green, parity hashes unchanged. Not yet seen in a browser.

**Learned**

The return needed no new state. The King's recover after the crown reads `crownbearerChanting` as it ends, so nothing new rides the wire. The Crownbearer's job makes the Hollow Circlet (Session 237) offerable.

**Next**

- K1, part three: the Crown-catcher Buckler, the tank's piece, with a perfect parry of the thrown crown sending it back.
- W1's adds wait on `decisions.md` Pending.

## 2026-11-16: Session 237, the King's first two drops (K1, part one), and the Warden's adds asked

**What changed**

- The Hollow King now drops a signature piece by job (`SIGNATURES.king`, `docs/bosses.md` 2.4). The **Hollow Circlet** (a silk hat, 20% less magic, against his violet circles) goes to the warded job, the archer who will break the Crownbearer's channel. **Kingsbane** (a steel sword, 1.25x) goes to the boss job and to anyone with no other. Kingsbane is a bane to the King and to a Barrow Knight while a King is on the floor (`baneMult` now takes the state). A Knight in a room of an earlier floor takes no more from it. Behind `bosses.signatureDrops`.
- W1's phase 2 adds are asked in `decisions.md` Pending, A recommended. The approved document makes a weakness a rule of the kind, told by its look, but archers and Bone Priests are in every Crypt room. The choice is between two Warden-only kinds (a Barrow Skirmisher and a Grave Cantor) and making the Crypt's own weak everywhere.

check 743/743 (3 new), test:net green, parity hashes unchanged.

**Learned**

Until the Crownbearer exists the King has nothing warded, so every hero is offered Kingsbane. The Crown-catcher Buckler needs a parry of the thrown crown, which does not exist: the crown is a line the King throws down, not a projectile a guard meets.

**Next**

- K1, part two: the Crownbearer (warded, a Wraith dressing), whose channel brings the crown back to the King's hand after a throw. Its gate is unit tests of the return.
- K1, part three: the Crown-catcher Buckler and its parry of the crown.
- W1's adds wait on the answer.

## 2026-11-16: Session 236, the Warden's signature drops (W1, part one)

**What changed**

The Warden now drops a signature piece to each hero, by job (`SIGNATURES.warden`, `docs/bosses.md` 2.3):
- **Warden's Tower** (steel kiteshield, the tank's): 20% less blunt, against its slams.
- **Sweepbreaker Greaves** (hard leather boots, the warded job's): a jump clears a low attack from `warden.greavesClearLessM` (0.2 m, on the panel) lower. This is a new signature property, `lowClear`, read by `clearsLow`. Only boots carry it, and the server checks it on items and loadouts.
- **Ward-iron Mace** (the boss job's, and anyone's who did no other): 1.25x against the Warden, its bane.

All of it sits behind `bosses.signatureDrops`, which the parity test turns off. The floor-run test now expects the mace beside the Warden's rare. check 740/740 (3 new), test:net green.

**Learned**

The catalogue has no tower shape, so the Tower is a kiteshield, as the Mason's shield is. Until W1's phase 2 adds exist, the Warden has nothing warded, so the greaves are never offered yet. Every hero gets the tower or the mace.

**Next**

- W1, part two: phase 2's raised dead as one of each weakness at trio size (a plated warrior, an archer on the edge, a priest at the back), behind `warden.underRules`. Then the bench against the bar.

## 2026-11-16: Session 235, the bench's heroes break the Wardstones (M3's gate)

**What changed**

The boss bench's heroes now read the Mason's bar, "Bound: break the Wardstones", as a player does (`tests/bosses.ts`). While it is Bound they go for the stones. A Chanter channelling a stone back up is broken by whoever's job it is: the archer, or anyone when no archer stands. Before, every hero hit whatever was nearest, mostly the Mason at a quarter damage, and the Mason stood Bound for 271 of the trio's 292 s. `--phases` now prints each kill's seconds per phase and the seconds it spent Bound. Nothing in the game changed.

Bench, Emberhall, level 12, 10 seeds, 15 minutes (Session 234's in brackets):

| party | kills | ttk s | x solo | dmg | pots | downs | Bound s |
|---|---|---|---|---|---|---|---|
| solo (sword) | 10/10 | 342 (652) | 1.00 | 247 | 1.5 | 0.0 | 121 |
| duo | 9/10, 1 wipe | 198 (501) | 0.58 (0.77) | 309 | 1.3 | 0.2 | 40 |
| trio | 10/10 | 122 (276) | 0.36 | 11 | 0.0 | 0.0 | 60 |
| solo + 3 henchmen | 9/10, 1 wipe | 546 (347) | 1.60 | 178 | 1.0 | 0.1 | 303 |

Every fight of every party reached phase 3. The trio's phases: 92 s, 16 s, 14 s. Mossgate's Gravehand (5 seeds, level 4) is unchanged: solo 183 s, duo 0.60, trio 48 s. check 737/737.

**Learned**

The trio's slow kill was the bench, not the Mason. M3's gate (one bench fight with all three phases, a trio under 3 minutes) is met at 122 s. The lone sword's kill halved, to 342 s. That is a mid boss, which 1.2's 3 to 5 minutes does not bind. The trio now takes almost no damage (11 a fight), so the Mason is easy for three at the low end of 1.2's 2 to 3 minutes. The henchmen do not break the stones: their brain hits the nearest enemy, and a hero with three henchmen now takes 1.6x the solo time, with the Mason Bound for 303 s.

**Next**

- W1 and K1, the Warden and the King under the rules.
- To raise if Michael asks for it: henchmen that break a Bound boss's stones. It is not on the backlog.
- The Gallery Longbow waits on its question in `decisions.md` Pending.

## 2026-11-16: Session 234, the bench's heroes wait for the hod to lock (M3's tuning, part two)

**What changed**

The boss bench's heroes now treat the Mason's hod throw like the Gravehand's slam (`lockS` in `tests/bosses.ts`). Its circle follows its hero for half the wind-up, then locks. Until now the bench rolled at once, so the circle followed every early roll and the hod landed anyway. A player learns to wait, and the bench now waits too. Nothing in the game changed.

Bench, Emberhall, level 12, 10 seeds, 15 minutes:

| party | kills | ttk s | x solo | dmg | pots | downs |
|---|---|---|---|---|---|---|
| solo (sword) | 10/10 | 652 | 1.00 | 224 | 1.6 | 0.0 |
| duo | 10/10 | 501 | 0.77 | 680 | 4.5 | 0.3 |
| trio | 10/10 | 276 | 0.42 | 325 | 1.1 | 0.0 |
| solo + 3 henchmen | 10/10 | 347 | 0.53 | 74 | 0.2 | 0.0 |

On 5 seeds and 10 minutes: duo 5/5 in 351 s with nobody downed (was 3/5, 3.6 downs), and the duo's hod damage fell from 424 to 183. Mossgate's Gravehand (5 seeds, level 4) is unchanged: solo 183 s, duo 0.60, trio 48 s.

**Learned**

Session 230's 158 s trio leaned on the bench's broken dodge: heroes the hod followed out took the hit and kept attacking. Dodging it properly costs the trio time, and its median is now 276 s, past M3's gate of under 3 minutes. Every fight of every party now reaches phase 3.

**Next**

- M3's trio: back under 3 minutes without losing the solo's win. Look at where the trio's time goes first (stones, Guards, the Mason's own health), then the lever.
- The duo is at 0.77 of the solo's time. The mid boss is not held to 1.2's half, but it should be closer.

## 2026-11-16: Session 233, no second Guard for a lone hero (M3's tuning, part one)

**What changed**

Phase 2's extra Mortar Guards are now one fewer than the heroes, with no floor of one: none for a lone hero, one for a duo, two for a trio (`masonAdds`'s new `least`). The whole fight's adds keep M2's rule of at least one of each. A duo and a trio meet exactly what they met before.

Bench, Emberhall, level 12, 5 seeds, with the ridges (Session 232's in brackets):

| party | kills | dmg | downs | phase 3 | left at the end |
|---|---|---|---|---|---|
| solo (sword) | 0/5: 0 wipes, 5 timeouts (3 wipes, 2 timeouts) | 207 (404) | 0.0 (0.6) | 3/5 (0/5) | 27% (43%) |
| duo | 3/5, 520 s, unchanged | 1075 | 3.6 | 4/5 | 8% |
| trio | 5/5, 158 s, unchanged | 294 | 0.0 | 5/5 | 0% |

check 737/737 (1 new), parity hashes unchanged.

**Learned**

Six benches (`--set`) found what was killing the lone sword: the Guard phase 2 adds, with a ridge at its back. Fewer stones (2), a slower rebuild (10 s) and weaker Guards (90 health) each left it stuck at about 45%. With no phase 2 Guard (`mason.phase2Guards=0`) it stops wiping. Without the ridges (`mason.maxRidges=0`) the bench matches Session 230 exactly. The duo's runs are noisy across 5 seeds (2 to 5 kills on the same build).

**Next**

- The lone hero now times out with 27% left at the bench's 10 minutes, but with 15 (`--minutes 15`) it kills 5 of 5 in a median 657 s, with 1.6 potions used and nobody downed. The document's "a solo hero can win with time" is met. Fewer stones (2) gave 1 kill in 10 minutes but slowed the trio to 255 s, past its gate, and a slower rebuild or a Chanter that stays close did nothing for the solo; none is kept.
- The duo: 3.6 downs and 5.8 potions, from the hod (424) and the Guards (321).

## 2026-11-16: Session 232, the Mason's bone ridges (M3, part three)

**What changed**

In phase 2 each overhead of the Mason's string now raises a **bone ridge** (`SimState.ridges`, `sim/mason.ts`): a short wall, 5 m by 0.8 m and 2.2 m tall.
- **Where:** across the swing, 1.5 m past the maul's reach, so it lies behind the hero it struck and splits the hall.
- **Shape:** snapped to the hall's axes, since walls are boxes.
- **Life:** it stands 12 s, at most three at once (the oldest crumbles first), and all of them crumble when the Mason falls.
- **What it blocks:** `worldNow` adds it to the colliders, so heroes, enemies, arrows and line of sight all meet it. Prediction and the server meet the same wall, and a hero caught where one rises is pushed out of it.
- **Too tall to jump:** it is taller than a jump, so the archer has to walk round to see a Chanter again.
- **Look:** `RidgeView` draws mortar with five bone ribs. It heaves up in a quarter second and sinks over its last half second.
- **Panel:** every size is under `mason.ridge*` and `mason.maxRidges`.

Bench, Emberhall, level 12, 5 seeds (Session 230's in brackets):

| party | kills | ttk s | dmg | downs | phase 3 |
|---|---|---|---|---|---|
| solo (sword) | 0/5: 3 wipes, 2 timeouts (5 timeouts) | - | 404 (219) | 0.6 | 0/5 |
| duo | 3/5 (4/5) | 520 (496) | 1075 | 3.6 | 4/5 |
| trio | 5/5 | 158 (154) | 294 | 0.0 | 5/5 |
| solo + 3 henchmen | 2/5 | 287 | 219 | 0.4 | 2/5 |

check 736/736 (4 new), test:net green, parity hashes unchanged (the arena never raises a ridge). Not yet seen in a browser.

**Learned**

The ridges cost the lone sword most: a hero cut off behind one takes the hod throws instead of the maul. The trio does not notice them. The solo and duo tuning should start from the lone hero, with the ridge sizes as one of the levers.

**Next**

- M3's last part: the solo and duo tuning, the lone hero first (a Chanter that stops fleeing when cornered, a longer rebuild solo, or fewer stones solo).

## 2026-11-16: Session 231, the Mason's signature drops (M3, part two)

**What changed**

The Ossuary Mason drops a signature piece a hero by job (`SIGNATURES.mason`, behind `bosses.signatureDrops`):
- **Mortarward Shield** (iron kiteshield, 20% less blunt): the tank's, against the maul, the hod and the shockwave.
- **Chanter's Staff** (staff, its chain and abilities 15% faster): for the mage who broke the Mortar Guards' plate.

The document's staff is bone; the catalogue has no bone, so it is elm, tier 3. The Gallery Longbow (the archer's, for the Chanters) is not in: `docs/bosses.md` leaves it to Michael, asked in `decisions.md` Pending. Until then an archer is offered whichever of the two their other jobs scored, or the shield. check 732/732 (2 new), parity hashes unchanged.

**Learned**

Both properties already existed from B6, so a boss's drops are now a list and a test.

**Next**

- M3 part three: phase 2's bone ridges, then the solo and duo tuning.

## 2026-11-16: Session 230, the Mason's three phases (M3, part one)

**What changed**

- **Phase 2, at 60%.** The Mason roars and raises up to two more Mortar Guards, by M2's count. From then on, some of its turns (`mason.groutChance`, 0.35) pool **grout**: a violet circle under every hero within 18 m, as the King's circles. It lands after 1.4 s and the lag grace, for 10 magic damage and a Chill. The doc's 2 s Slow is Chill's own length, 3 s; Chill has no per-source length.
- **Phase 3, at 30%.** It roars again. The Wardstones go out for good: it is never Bound again and no Chanter raises them. It enrages:
  - its string runs four swings (`enragedSteps`);
  - the last swing is a slam whose circle (`shockwaveRadius` 5.5 m) is telegraphed round it. The maul's cone takes the overhead's damage; anyone else in the circle takes a low blunt shockwave (16), which a jump clears.
- **Banners:** "The Mason calls its Guards" and "The Mason enrages". The roar event carries `mason`.

Bench, Emberhall, level 12, 5 seeds:

| party | kills | ttk s | dmg | pots | downs | phase 3 |
|---|---|---|---|---|---|---|
| solo (sword) | 0/5 (timeouts, 36% left) | - | 219 | 1.4 | 0.0 | 1/5 |
| duo (sword, bow) | 4/5 | 496 | 1105 | 5.8 | 3.6 | 4/5 |
| trio | 5/5 | 154 | 295 | 0.6 | 0.0 | 5/5 |
| solo + 3 henchmen | 2/5 | 288 | 199 | 1.4 | 0.0 | 2/5 |

check 730/730 (4 new), test:net green, parity hashes unchanged.

**Learned**

The trio half of M3's gate holds already: every trio fight goes through all three phases in under 3 minutes. The pairs and the lone hero are what is left to tune, and the bench's sword cannot reach a Chanter that keeps its distance.

**Next**

- M3 part two: phase 2's bone ridges (short walls from its slams that split the hall); its drops, the Mortarward Shield and Chanter's Staff (the Gallery Longbow is Michael's to keep or cut); then the tuning, solo and duo first.

## 2026-11-16: Session 229, the Mason's Guards and Chanters (M2)

**What changed**

The Ossuary Mason raises its two kinds of adds with its Wardstones. Of each it raises one fewer than the heroes standing, at least one and at most two (`mason.guards`, `mason.chanters`), so a trio meets two of each.
- **Mortar Guard** (`mortarGuard`): a plated Shieldbearer, with the Shieldbearer's shield, bash and slow turn. It is armoured (B5): blades and arrows deal it 35%, a staff full damage. It stands 4 m out, between the party and the stones.
- **Bone Chanter** (`chanter`): a Wraith's body that keeps 9 m from the heroes. It is warded: arrows deal 1.5x, and a spell is turned aside. When a Wardstone falls, it walks within 14 m of it and channels a violet circle on it. After `chanter.rebuildMs` (5 s) the stone stands again at full health, and the Mason is Bound again. Any hit that lands breaks the channel, and its ward means that hit is an arrow or a blade, not a spell. Two Chanters never raise the same stone. Once the Mason falls, none is raised.

A fallen stone now lies where it fell while the Mason stands, instead of being cleared after its death time, so there is something to raise. Haunted (Emberhall's modifier) no longer raises a Wardstone on its own; only a Chanter does. Figures: the Guard is the Shieldbearer's, tall shield and helm; the Chanter is the Wraith's. Numbers are on the panel. Not yet seen in a browser.

Bench, Emberhall, level 12, 5 seeds, phase 1 only:

| party | kills | ttk s | dmg | pots | downs |
|---|---|---|---|---|---|
| solo (sword) | 0/5 (5 timeouts at 600 s, 28% left) | - | 226 | 1.6 | 0.0 |
| duo (sword, bow) | 5/5 | 451 | 837 | 5.4 | 1.4 |
| trio | 5/5 | 144 | 198 | 0.2 | 0.0 |
| solo + 3 henchmen | 2/5 | 239 | 107 | 0.4 | 0.0 |

check 726/726 (6 new in `mason.test.ts`), parity hashes unchanged.

**Learned**

The trio is the fight this boss is built for, and it works: the archer takes the Chanters, the staff the Guards, the sword the stones and the Mason, 144 s. The solo sword cannot finish it. Its Chanter flees out of a blade's reach and stands the stones back up, so the Mason stays Bound. A player would corner it, and the bench's bot does not. A mid boss is not held to the solo bar, but it must be beatable alone. The duo bleeds on the hod: 435 a fight, with the archer far off by design.

**Next**

- M3: phase 2's bone ridges and grout, phase 3's enrage and shockwave, the drops; and the tuning against its gate (trio under 3 minutes, all three phases).
- The solo case for M3's tuning: a Chanter that stops fleeing when cornered, a longer rebuild solo, or fewer stones solo.
- Waiting on Michael: the Gravehand's trio question and B8.

## 2026-11-16: Session 228, the Ossuary Mason, phase one (M1)

**What changed**

Emberhall now ends on the Ossuary Mason (`mason.enabled`; off, the Warden as before). It is `docs/bosses.md` 2.2's tanky boss, tanky by rule rather than by health.
- **Wardstones.** As it wakes it raises three Wardstones round the hall, `mason.wardstoneRadius` (7 m) from it. While any stands it is **Bound** and takes `mason.boundTaken` (25%) of every hit, any style (`sim/mason.ts`, read in `damageEnemy`). A stone is a new kind, `wardstone`: a heavy whose brain only stands, 260 health, no poise break, no knockback, any style breaks it. Stones left standing crumble when the Mason falls, so the hall clears.
- **Maul string.** Three blockable blunt cones at the front hero. The third is an overhead: 26 damage against 18, and it pushes.
- **Hod throw.** For a hero 6 to 16 m away. A rimmed circle follows them for half its 1.2 s wind-up, then locks and lands. A jump does not clear it; a dodge out does.

Also: the boss bar reads "The Ossuary Mason — Bound: break the Wardstones" while it is Bound. Its figure is a placeholder: the Brute's body at 2.15x with a stone maul head and a hod of skulls. A Wardstone is a bone-banded pillar with a violet glow. Its numbers are on the panel. Not yet seen in a browser.

First bench, Emberhall (Hard), level 12, 5 seeds, phase 1 only:

| party | kills | ttk s | x solo | dmg | downs |
|---|---|---|---|---|---|
| solo | 5/5 | 588 | 1.00 | 104 | 0.0 |
| duo | 5/5 | 240 | 0.41 | 83 | 0.0 |
| trio | 5/5 | 187 | 0.32 | 53 | 0.0 |
| solo + 3 henchmen | 5/5 | 195 | 0.33 | 23 | 0.0 |

check 720/720 (9 new in `mason.test.ts`), test:net green, parity hashes unchanged.

**Learned**

The Bound rule makes the solo fight long: almost ten minutes, all of phase 1. The document allows that, since a mid boss "is not held to the solo bar's five minutes". M3's gate is a trio under 3 minutes with all three phases; today's phase-1-only trio is already 187 s. So phases 2 and 3 will need the Mason's health down, or the stones' up, once the Chanters (M2) rebuild them.

`--sources` puts a hit on whatever add stands nearest. A maul hit on a hero beside a Wardstone is counted as "wardstone" (5 a fight with henchmen), though a stone never strikes.

**Next**

- M2: the Mortar Guards and Bone Chanters, and the Chanters' rebuild channel on a fallen Wardstone.
- Waiting on Michael: the Gravehand's trio question and B8.

## 2026-11-16: Session 227, a lighter Iron Ring for the duo's bar (H3's gate, part five)

**What changed**

`ironRing.maxHp` 220 to **170**. Session 226's `--sources` showed the Iron Ring dealing the most damage to a lone or paired hero: 115 of the solo's 186, 80 of the duo's 198. It is armoured, so the sword deals it 35% and the bow too. Killed sooner, it charges fewer times. This helps the duo more than the solo, because the duo's archer stays on the hand meanwhile.

Sweep on 20 seeds, against Session 226's numbers:

| change | solo ttk s | solo pots | duo x solo | duo downs |
|---|---|---|---|---|
| none (226) | 187 | 1.9 | 0.52 | 0.0 |
| `ironRing.maxHp` 150 | 182 | 1.4 | 0.48 | 0.0 |
| `ironRing.maxHp` **170** | 186 | 1.8 | **0.48** | 0.0 |
| `ironRing.chargeDamage` 10 | 187 | 1.3 | 0.52 | 0.1 |
| `ironRing.cooldownMs` 3000 | 201 | 2.3 | 0.46 | 0.0 (one solo wipe) |
| ring 150, hand 2400 | 188 | 1.5 | 0.49 | 0.0 |

At 170, all 20 solo fights are kills, with no wipes. Over the first ten seeds alone the duo is 0.55 and the solo 184 s: the duo's median moves by about 0.07 between halves of the seeds. The trio is 55 s; the henchmen 32 s. check 711/711.

**Learned**

The duo's bar sits on the edge of the bench's noise. Twenty seeds is the least that says anything about it, and ten can mislead.

**Next**

- **Trio:** 55 s against 1.2's 2 to 3 minutes. Health cannot fix it without breaking the duo's bar, so it is pressure: more of the hand's attacks or the rings' at three. That may be a design call.
- Then **(Michael)** a playtest of the Gravehand.

## 2026-11-16: Session 226, the bench's heroes roll out of a slam once it locks, and the Gravehand's first tuning (H3's gate, part four)

**What changed**

Most of the lone sword's deaths came from the bench, not the boss. A new `--sources` flag on `npm run bench:bosses` splits the heroes' damage taken by the boss's attack or the add that dealt it. Before the fix it showed the palm slam dealing 216 of the solo hero's 302. The bench's heroes rolled 200 ms into every wind-up. The slam's circle follows its hero for its first 55%, so it followed them out and landed on them every time. They now roll a reaction after a following telegraph locks (the Gravehand's slam and grab, a charger's line), as a player learns to. With today's numbers that alone took the solo sword from 1 of 10 to 9 of 10 kills in 145 s.

Then the tuning, on the panel's values (`--set`, 20 seeds each):
- `gravehand.maxHp` 2000 to **2300**.
- `gravehand.slamRestMs` 1400 to **1000**. A lone sword hurts the hand only in its rests, the archer any time, so a shorter rest slows the solo fight more than the duo's.

| party | kills | ttk s | x solo | pots used | downs |
|---|---|---|---|---|---|
| solo (sword) | 20/20 | 187 | 1.00 | 1.9 of 3 | 0.0 |
| duo (sword, bow) | 20/20 | 98 | 0.52 | 1.3 | 0.0 |
| trio | 20/20 | 56 | 0.30 | 0.1 | 0.0 |
| solo + 3 henchmen | 20/20 | 31 | 0.17 | 0.0 | 0.0 |

Over the first ten seeds alone the duo is 0.60. The solo pace (`bosses.soloCooldownScale` 2.5 or 3) barely moved anything, and more health makes the duo's share worse (0.69 at 2800). The Warden with the fixed bench (`--set gravehand.enabled=false`): solo 9 of 10 in 87 s, duo 0.59, trio 0.43. check 711/711.

**Learned**

A bench bot that reacts at once is not a careful player. For a telegraph that follows its hero, the right reaction is late. With that fixed the solo bar is met: 3 minutes, a potion left on average, no wipes in 20.

The Iron Ring is now what hurts a lone or paired hero most: 115 of the solo's 186 damage, 80 of the duo's 198. It is armoured, so the sword deals 35%.

**Next**

- **Duo:** 0.52 to 0.60 against "under half". The likely lever is the Iron Ring (its health or its charge) rather than anything on the hand.
- **Trio:** 56 s against 1.2's 2 to 3 minutes. Health alone cannot meet both this and the duo bar, since a trio's boss has only 1.26x a duo's health. Pressure, not health, is the likely way.
- Then **(Michael)** a playtest of the Gravehand.

## 2026-11-16: Session 225, the bench's heroes play to their style against adds (H3's gate, part three)

**What changed**

The boss bench's heroes no longer shoot whatever is nearest. An add weak to another style (B5's `weakTo`) is left to a partner of that style while one stands: an archer beside a staff hero leaves the Iron Ring to the staff and stays on the hand and the Silver Ring. A hero with no such partner still takes what is nearest. A first try that left those adds alone with no partner at all made the solo sword ignore the Iron Ring forever, and it lost 10 of 10.

The Gravehand bench (Mossgate Barrow, level 5, ten seeds):

| party | kills | ttk s | wipes | timeouts | phase 3 |
|---|---|---|---|---|---|
| solo (sword) | 1/10 | 139 | 9 | 0 | 1/10 |
| duo (sword, bow) | 9/10 | 138 | 1 | 0 | 10/10 |
| trio | 10/10 | 53 | 0 | 0 | 10/10 |
| solo + 3 henchmen | 10/10 | 28 | 0 | 0 | 5/10 |

The Warden's numbers are unchanged, since it has no adds with a weakness. check green.

**Learned**

The henchmen's kills that skip phase 3 are not a bug. A party with three henchmen takes the hand from above 30% to dead inside one resting palm (1.5x for 1.4 s), so it never returns to its chase to roar. H3's first gate (one fight through all three phases) holds in every trio and duo fight.

**Next**

Tune the Gravehand against the bar on the panel; that is H3's last gate. Today:
- **Solo sword:** dies 9 of 10. It can only hurt the resting palm and a stagger.
- **Duo:** takes about a solo kill's time, where the bar wants under half.
- **Trio:** kills in 53 s, where 1.2 wants 2 to 3 minutes.

Likely levers: health (the trio is far too quick), the rest's length and the solo pace. Then **(Michael)** a playtest of it.

A first sweep (6 seeds, `--set`), for the next run:
- **Solo sword:** dies in about 100 s whatever the health or rest, after about 300 damage and all 3 potions. Its lever is the hand's damage on a lone hero, or the bench's dodging, not the hand's health.
- **`maxHp` 4000:** trio 86 s, duo 3 of 6 in 260 s.
- **`slamRestMs` 2400:** duo 6 of 6 at 0.73 of solo, trio 47 s.
- **Both together:** trio 104 s, duo 2 of 6.

## 2026-11-16: Session 224, the Gravehand no longer shoves a hero through the wall (H3's gate, part two)

**What changed**

Session 223's "hand stuck behind a pillar" was something else: the hero had left the hall through its east wall. Traced tick by tick (Mossgate, the bow alone, seed 1):
1. The hand came down on its hero beside the wall to grab them.
2. Body separation shoved the hero 85% of a whole body's overlap, into the stone. A held hero skips wall collision, so they stayed there.
3. When the grip ran out, the resting palm shoved them again.
4. Their next step found their middle inside the thin wall and resolved them out through its far side. They fell off the floor and walked about under the hall for the rest of the fight. The hand hung at the wall, out of range of everything.

Two fixes:
- **`separateBodies`:** the Gravehand pushes a hero at most `gravehand.shoveMaxM` (0.15 m, on the panel) a tick, under a hero's 0.4 m radius, and takes the rest of the push itself. It no longer shoves the hero it holds. Every other enemy keeps the slice's expressions to the bit, so the parity hashes are unchanged. A first try that regrouped the multiplication broke them, so that branch stays separate.
- **`stepPlayer`:** a held hero is still resolved against walls, in case another body pushes them.

`gravehand.test.ts` gains a test: a hero grabbed against the arena's east wall is never more than one tick's shove into it, through the hold, the release and the rest, and ends inside on the floor. It fails without the fix (0.69 m in). check 711/711, test:net green.

The Gravehand bench after the fix:

| party | kills | ttk s | wipes | timeouts | phase 3 |
|---|---|---|---|---|---|
| solo | 1/10 | 139 | 9 | 0 | 1/10 |
| duo | 7/10 | 101 (0.72 of solo) | 3 | 0 | 10/10 |
| trio | 10/10 | 53 | 0 | 0 | 10/10 |
| solo + 3 henchmen | 10/10 | 28 | 0 | 0 | 6/10 |

**Learned**

Every timeout in Session 223's table was a hero outside the map. Now the fights end, and the solo sword hero dies instead: it can hurt the hand only in its rests. That is the tuning question for the bar.

**Next**

The clench skipped by a burst through 30% outside the chase. Then the bench's heroes going for the boss rather than an armoured add. Then tune against the bar.

## 2026-11-16: Session 223, the bench's heroes fight with their own weapons (H3's gate, part one)

**What changed**

The boss bench (`tests/bosses.ts`) now counts how many fights reach the boss's third phase, from its roars (a "phase 3" column). It fails when a boss with three phases (the Gravehand, the King, or the Warden with `warden.threePhases`) never reaches it in any fight.

It also had a bug that every earlier bench run shared. The heroes are placed straight into the boss hall, where the fight is already on, and a swap is refused once a fight is on (C3). So the bow and staff heroes fought the whole fight with the sword they joined holding. Each hero now starts with their own style in hand.

The Gravehand on Mossgate Barrow, level 5, ten seeds:

| party | kills | ttk s | wipes | timeouts | boss left | phase 3 |
|---|---|---|---|---|---|---|
| solo (sword) | 0/10 | - | 6 | 4 | 46% | 0/10 |
| duo (sword, bow) | 2/10 | 113 | 0 | 8 | 36% | 3/10 |
| trio (sword, bow, staff) | 9/10 | 51 | 0 | 1 | 1% | 10/10 |
| solo + 3 henchmen | 10/10 | 29 | 0 | 0 | 0% | 6/10 |

The first half of H3's gate is met: the trio's fights all show all three phases. The bar is not met.

The Warden, run again with the bench fixed (`--set gravehand.enabled=false`): solo 9/10 in 88 s, duo 0.58 of the solo time (0.78 before the fix), trio 0.43, solo with henchmen 0.31. The duo's bar of under half is closer than B1 and B2 recorded, but still not met.

**Learned**

Per-tick accounting of the boss's lost health by its state shows where the damage comes from. A lone sword hurts the Gravehand only in its rest after a slam and in a stagger, as designed. The bow and staff tell two different stories:
- **The staff alone** kills it in 55 s.
- **The bow alone** times out with 61% left. In one traced fight, the hand sat at 275 health for the last 30 s. It hung in its chase at a pillar: more than `slamRange` from the kiting archer and with no line of sight for its flick, it neither closed in nor attacked. Meanwhile the bench's archer shot the nearest enemy, an Iron Ring that takes 35% from arrows.
- **The henchmen's kills** skip the clench in 4 of 10. The roar is checked only in the chase, so a burst that takes the hand past 30% while it slams or rests, and kills it before its next chase, never sees phase 3.

**Next**

The rest of H3's gate, in order:
1. The hand stuck behind a pillar: it should drift round to its hero, or flick or slam anyway.
2. The clench is missed when a burst takes the hand past 30%.
3. The bench's heroes go for the boss rather than an add they are weak against.
4. Tune against the bar on the panel. Today a solo sword can only hurt the resting palm.

## 2026-11-16: Session 222, the shatter flick (H3, part three)

**What changed**

Once the Gravehand has clenched (phase 3), its flick shatters. Each shard that meets a wall or runs out its flight without striking a hero splits into two pieces there. The pieces fan `shatterSplitDeg` (35 degrees) either side of its line and fly `shatterFlightS` (0.4 s) more. A sidestep that only just cleared the shard can meet a piece, so the dodge must be wide. Pieces never split again, and a shard that strikes a hero (or is parried back) does not split. A shard carries an optional `ProjectileState.shatters`, so the wire's lists are unchanged. `stepProjectiles` splits it in the hostile branch (`shatterShard`). Before the clench the flick is whole. `gravehand.test.ts` gains 3 tests: three shards landing make six pieces, fanned and never splitting again; a shard that strikes a hero does not split; no shatter before phase 3. check 710/710 (parity unchanged), test:net green.

**Learned**

Short-lived pieces from an early shard can expire and leave the list before the last shard lands. The test has to collect them as they come rather than count them at the end.

**Next**

The Gravehand's three phases and its drops are built. Left of H3 is its gate: one bench fight that shows all three phases, and the bench's solo and duo numbers against the bar (`npm run bench:bosses` with the Gravehand on Mossgate). After that comes **(Michael)** a playtest of it, solo and with a friend, so the fight is felt in a browser before M1.

## 2026-11-16: Session 221, the Gravehand's signature drops (H3, part two)

**What changed**

The Gravehand is the first boss with a signature list (`SIGNATURES.gravehand`). When it falls, each hero is offered the piece for the job they did most (B6):
- **Ringward Buckler** (`tank`, a studded buckler): 20% less blunt damage, which covers its slams, sweep and knuckles.
- **Knucklebone Bow** (`warded`, a yew shortbow): 1.25x against the Gravehand, its bane. It goes to the hero who did the most to the warded Silver Ring.
- **Grave-cloth Wraps** (`boss`, linen gloves): its grip lets go after 1.5 s (`gravehand.looseGripMs`) instead of 3. It goes to whoever dealt the boss the most, which is who it grabs, or to a hero who scored in no job.

The wraps needed a fourth property, `Signature.looseGrip`. It is folded by `wornMods` only from the hands slot into `Mods.looseGrip`, accepted by `readLoadout` only as `true`, and by `readGearItem` only on gloves. The grab reads it while `bosses.signatureDrops` is on. The design doc puts the buckler in iron, but a buckler is hide, so it is studded leather. `gravehand.test.ts` gains 3 tests: the offer by job; each piece through the server's item check and worn in its slot, with a loose grip refused on a shield and as anything but `true`; a hero in the wraps held 1.5 s. check 707/707, test:net green.

**Learned**

The design doc pairs the bow's bane with "the Gravehand and its rings", but a bane today is one kind. The rings stay outside it until an add knows its boss (B6's note).

**Next**

H3, part three: the shatter flick (phase 3's flick, each shard splitting in two where it lands), then the bench's solo and duo numbers against the bar, then **(Michael)** a playtest of the Gravehand.

## 2026-11-16: Session 220, the Gravehand's clench (H3, part one)

**What changed**

At 30% health (`gravehand.phase3At`) the Gravehand roars again (banner: "The Gravehand clenches · Its knuckles roll toward you: jump them") and closes into a fist, drawn as the hand folded short. Three things change:
- **The rest shortens.** After a slam or an empty grasp its palm now rests `phase3RestMs` (0.9 s) instead of 1.4 s (`restSeconds`), so the punish window tightens.
- **The knuckle chain.** Some of its turns (`knuckleChance`, 0.4) within 9 m roll its fist toward its hero. That is three 1.8 m circles, each 2.8 m beyond the last on the line it locked as it began: the first wound up 0.9 s, each next 0.42 s after the one before lands. They are blunt and low (M1), so a jump clears each, with the orange rim. The fist rolls along the floor under them, low enough for a blade.
- **The rings rise again.** Each ring kind with an add still standing from phase 2 rises once more, so leaving an Iron Ring alive means two of them.

Numbers are in `tuning.gravehand`, the main ones on the panel. `gravehand.test.ts` gains 3 tests: the phase 3 roar with only the standing kinds rising and the shorter rest; the chain's three rimmed circles, their timing and spacing, with the fist in a blade's reach; a jump clearing a knuckle. check 704/704 (parity unchanged).

**Learned**

The Warden's rolling slam was already the shape (a `chain` count, the circle stepped along `tele.yaw` between slams), so the knuckles reuse `slamWindup` and `slam` and only their lift and their low hit differ.

**Next**

H3, part two: the shatter flick (each shard splits in two where it lands), and the three signature drops (Ringward Buckler 20% less blunt, Knucklebone Bow its bane, Grave-cloth Wraps letting go of a grab after 1.5 s). Then the bench's solo and duo numbers against the bar.

## 2026-11-16: Session 219, the Bone Ring goes for the back line (H2)

**What changed**

The Bone Ring is the skirmisher (`docs/bosses.md` 2.1: "darts at the archer and the mage"). `nearestTarget` now passes over any hero holding a sword while a hero with a bow or staff stands and can be seen, then takes the nearest of those. With no one else standing it takes the blade. So the melee hero's job is to catch it on its way past, and one blow staggers it. A taunt still holds it first. `gravehand.test.ts` gains a test: a sword hero nearer and an archer farther, the ring takes the archer, then the sword once the archer is down. check 701/701.

**Learned**

Targeting by style already has what it needs in `PlayerState.style`, so a kind's preference is one line in `nearestTarget`, and the token cap still keeps it to two on the archer.

**Next**

H3: the clench (phase 3 at 30%, a 0.9 s rest), the knuckle chain, the shatter flick, the rings' second rise, and the three signature drops (Ringward Buckler, Knucklebone Bow, Grave-cloth Wraps), then the bench's solo and duo numbers against the bar.

## 2026-11-16: Session 218, a held hero's corner line (H2)

**What changed**

While the Gravehand holds a hero, the HUD's left corner shows a warning-red line under the belt: "✊ Held · dodge on the beat to break free · 1/3". The count is the presses on the beat so far. It goes as soon as they are out. The words come from `heldLine` in `sim/gravehand.ts`, so the unit test checks them, and the line reads only the hero's own `held`, which prediction already steps. check 700/700.

**Learned**

Session 217's grab had no words for the player caught in it. "Three on the beat, not mashing" is a rule no one guesses, so the corner has to say it and count as they go.

**Next**

The Bone Ring darting at the archer and the mage rather than the nearest hero, then H3: the clench, the knuckle chain, the shatter flick, the rings' second rise, and the three signature drops.

## 2026-11-16: Session 217, the Gravehand's grab (H2, part two)

**What changed**

H2 is whole. From phase 2, some of the hand's turns (`gravehand.grabChance`, 0.35) reach for its hero within 8 m. The tell is a 1.6 m ring round them, edge, red with the orange rim. It follows them for half of its 1 s wind-up, then locks. As it closes, it takes the nearest hero still in the ring. Henchmen, summons and a hero in a roll's i-frames slip it. An empty grasp drops the palm to rest on the floor (1.4 s at 1.5x).

A caught hero carries `PlayerState.held` (optional, so nothing new in the wire's lists). `stepPlayer` steps it through `stepHeld`: no move, no swing, no roll. Prediction runs the same code, so a held hero's own browser agrees. The hand comes down to them, low enough for a blade (`gravehandLift` 1 m), and squeezes 5 every second (edge) for up to 3 s. There are three ways out:
- **A partner's heavy** on the hand opens it at once (`hitOnGrip`, from `damageEnemy`).
- **`grabBreakDamage` (40)** dealt to it while it holds.
- **Alone, three dodge presses on the beat**: each must come at least `grabBeatMs` (250 ms) after the last, and a press sooner starts the count again, so mashing does not work.

Whichever way the hero gets out, they are untouchable for 0.5 s, and the palm rests where it held them, at 1.5x. A stagger, a freeze or the hand's fall drops its hero too (`releaseGrip`). Numbers are in `tuning.gravehand`, the main ones on the panel. `gravehand.test.ts` gains 5 tests: the reach, its timing and the hold; held still and squeezed until the grip runs down, then the rest; a partner's heavy; 40 damage and not 20; three presses on the beat free a solo hero and mashing every 67 ms does not. check 700/700 (parity unchanged), test:net green.

**Learned**

A state that stops a hero has to live where prediction steps it, or every held tick is a correction. So the hold is the hero's own field, as Chill is, and the server-only part is just the hand setting and clearing it.

**Next**

The HUD says nothing to a held hero yet: a corner line ("Held: dodge on the beat to break free", with the count) wants a session. The Bone Ring still takes the nearest hero rather than darting at the archer and the mage. Then H3: the clench, the knuckle chain, the shatter flick, the rings' second rise, and the three signature drops.

## 2026-11-16: Session 216, the Gravehand's rings (H2, part one)

**What changed**

At 60% health (`gravehand.phase2At`) the Gravehand roars (a `roar` event with `hand`; the banner reads "The Gravehand twists off its rings"). It then twists off one ring per hero, henchmen not counted: Iron first, then Silver, then Bone. The rings land evenly round it, 7 m out where the walls allow. They are three new kinds, each a dressing of a role's brain, with B5's weaknesses on the kind (`ADD_WEAKNESS`, the first kinds to have one):
- **Iron Ring** (`ironRing`, charger, armoured, so the mage's job): the Hound's rush over its own numbers (`rushOf`). It is slower (7 m/s over 8 m after a 1 s line), blunt, and takes 35% from blade and bow. Drawn as a plated iron wheel that rolls.
- **Silver Ring** (`silverRing`, caster, warded, so the archer's job): `casterBrain` hands it to `wardBrain`. It keeps 9 m from its hero and channels a violet circle on the hand for 6 s at a time. While any Silver Ring channels, the hand takes `gravehand.wardTaken` (0.5) of every hit. Any hit that lands breaks the channel. A spell is turned aside and an arrow hits 1.5x, so the arrow is the answer. Drawn as a floating silver ring with a violet halo that spins faster while it wards.
- **Bone Ring** (`boneRing`, fodder, the skirmisher, so the melee hero's job): the skeleton warrior's cut on a small, quick body (5.5 m/s) with 1 poise, so one blow staggers it. Drawn as a small spiked bone ring.

All numbers are in `tuning.ironRing`, `silverRing` and `boneRing`, the main ones on the panel. `gravehand.test.ts` gains 4 tests: one ring for a solo hero and three for a trio, spread round the hand; henchmen do not count; the ward halves the hand's damage, holds against a spell and breaks on an arrow; Iron's plate against a sword and Bone's stagger in one blow. check 695/695 (parity unchanged).

**Learned**

The roles test asks that every kind of one role step through the same brain. So the Silver Ring's ward is a branch inside the caster's brain rather than a brain of its own, as the Hollow King's knights ride the elite's.

**Next**

H2, part two: the grab. It is a red ring with an orange rim round the hero who hit the hand most lately. That hero is held 3 s and squeezed, and gets out three ways: a partner's heavy, 40 damage to the hand, or three on-the-beat dodge presses alone. Holding a hero touches `stepPlayer`, so prediction agrees. The Bone Ring darting at the archer and the mage rather than the nearest hero is left for then too.

## 2026-11-16: Session 215, the Gravehand, phase one (H1)

**What changed**

Mossgate Barrow now ends on the Gravehand (`docs/bosses.md` 2.1), behind `gravehand.enabled`. With the switch off, the Warden ends the run as before. It is a new `EnemyKind` in the boss role with a brain of its own (`gravehandBrain`), and its numbers are in `tuning.gravehand` with the feel values on the panel. It floats 3.5 m up and drifts to hang 2.2 m short of its hero. While it floats, a blade passes under it: `damageEnemy` refuses any hit that is not a projectile, a burst or a burn. Heroes walk under it (`separateBodies` skips it). Phase 1 has three gestures:
- **Palm slam**, blunt, a circle with the orange rim. The circle follows the hero for 55% of its 1.1 s wind-up, then locks, and the hand rises over it. A jump does not clear it (no `low`); a dodge out does. The palm then rests on the floor for 1.4 s, and every hit takes `restDamageTaken` (1.5x) there, a sword's included. That rest is the melee hero's window.
- **Backhand sweep**, blunt, a 5 m, 120-degree cone along the floor with no rim. It winds up 0.9 s, is low (M1) so a jump clears it, and can be blocked.
- **Flick**, pierce: three bone shards in a 30-degree yellow fan at a hero 4 to 16 m away, after 0.7 s.

Its height comes from its AI state alone (`sim/gravehand.ts`: `gravehandLift`, `handAloft`, `palmResting`), so the server, a joiner's prediction and the view agree from one snapshot, and no field was added to the wire. The figure is a placeholder hand of bone boxes at cart size, with grave-cloth at the wrist and iron rings on three fingers. It bobs while it floats, drops flat to rest, and turns on its side to sweep (`docs/screenshots/gravehand-h1.png`). Wren's card lists it for Mossgate, and the boss bar names it. `gravehand.test.ts` has 10 tests: the role, brain and tells (the slam rimmed, the sweep blockable, the flick yellow and pierce); Mossgate's boss and the switch; the timing of each tell; the 1.4 s rest after a slam; the jump clearing the sweep and not the slam; a sword missing the floating hand while an arrow lands; the resting palm taking 1.5x; heroes walking under it. check 691/691 (parity unchanged: the arena never makes it), test:net green.

**Learned**

Holding the hand's height in the AI state rather than in a new field keeps it off the wire and lets prediction agree for free. The cost is that the hover is a rule of each state. H2's grab will need its own line in `gravehandLift`.

The figure was seen in a browser (Chromium, rendered alone in three poses). The whole fight on Mossgate's last floor has not been played in one yet. A sword henchman swings at the floating hand and misses until it lands.

**Next**

H2: phase 2's three rings (Iron, Silver and Bone, dressings of today's brains with B5's weaknesses) and the grab with its three ways out. B8 still waits on Michael.

## 2026-11-16: Session 214, focus through the hand-off and in the corner (B7, part two)

**What changed**

B7 is whole. When the party takes a deeper ring, `HostRoom.handOff` asks the old room's `HostSession.focusOf` for each player's focus. It hands that to the new floor's session with `awaitFocus`, under the seat it reserved, beside `renameAwaitedLeader`. The new session sets the focus on the player as their hello lands. It is the server's own count and never the browser's word. A ring home carries none, so focus ends with the run. A swap on the way in loses it on the first step. The HUD's left corner shows a gold line under the potion belt while focus counts, "Focus +6% sword · lost on a swap". It goes when a swap clears it. `tests/netcode-smoke.ts` checks that a party walking floor 1 to the deeper ring arrives on floor 2 with `{ style: 'sword', floors: 1 }`. check 681/681, test:net green.

**Learned**

The hand-off already had the shape for this. A room tells the next room's session what a reserved seat brings before the browser even leaves, as the hirer's henchmen do, so carrying a player's state needs no new message and nothing from the client.

**Next**

B8 is a **(design)** item: the tank's guard stance and the Paladin's reduction, to be asked first. Then H1, the Gravehand.

## 2026-11-16: Session 213, focus in the sim (B7, part one)

**What changed**

`sim/focus.ts`, behind `bosses.focus`, which the parity test turns off. `PlayerState.styleFocus` (optional, `{ style, floors }`) grows a floor each time a hero takes a deeper ring holding the style they had (`earnFocus`, called from `leaveFloor`). It starts again at one in a new style and stops at `bosses.focusMaxFloors` (3). `focusBonus` adds `bosses.focusPerFloor` (0.03) a floor to that style's damage, inside `styleDamageBonus`, so every hit of the style reads it. `stepPlayer` drops the focus on its first step after the style in hand changes, so every way of swapping is caught, prediction included. Henchmen earn none. Both numbers are on the panel. `focus.test.ts` has 3 tests: 3%, 6%, 9% over three floors and still 9% after a fourth, only in the earned style; a swap loses it on the next step and a floor in the new style starts at one; nothing with the switch off. check 681/681.

**Learned**

Each floor is its own room, and a hero's `PlayerState` is built afresh from the loadout in the next one, so the focus `leaveFloor` grows dies with the old room. Nothing reaches a player until the hand-off carries it. Henchmen and the run's purse already ride `HostRoom.handOff` and `FloorRoom.purses`, and focus needs the same path: the server's own, never the browser's word.

**Next**

B7, part two: carry each hero's `styleFocus` through the hand-off to the next floor's room (server, then `test:net`), and show it in the corner ("Focus +6% sword"), lost on a swap.

## 2026-11-16: Session 212, job scores and the signature drop (B6, part three)

**What changed**

B6 is whole. A floor counts what each hero did by job in `FloorRunState.jobs`, through `noteJob` in `signatures.ts`, heroes only and while `bosses.signatureDrops` is on. `damageEnemy` counts damage to a boss as `boss` and damage to an armoured or warded add by its weakness (`jobFor`), as far as the hit went, so an overkill counts only what was left. `hurtHero` counts a boss's blow taken on a guard (parried, blocked or broken through) as `tank`. When a boss room clears, `bossDrops` lays each hero their offered piece at the middle of the boss's rares (`signatureDrops`), owned by that hero alone and banked or lost as any find is. A boss with no list drops none, which is every boss until W1, K1, H3 and M3. `signatures.test.ts` gains 4 tests: the boss's and an armoured add's damage counted, the overkill left out; a boss's blow on a guard counted as the tank's; two heroes each given their own job's piece; and nothing for a boss with no list or with the switch off. check 678/678, test:net green.

**Learned**

Prediction runs `damageEnemy` against the snapshot's copy, so the counts it writes there are thrown away with the next snapshot, and only the server's count drops anything. `hurtHero` holds a hit for the lag grace before judging it, so a test of the guard has to clear `lagGrace` first.

**Next**

B7, focus: +3% damage a floor in one style, up to +9%, shown in the corner, lost on a swap.

## 2026-11-16: Session 211, signature pieces and the offer by job (B6, part two)

**What changed**

A signature piece is now an item. `GearItem.signature` holds its one property: a damage type it resists in any slot, or `castSpeed` or a `bane` on a weapon. `wornMods` folds the pieces into Session 210's `Mods`. A type is listed once however many pieces name it, so two pieces against blunt give one resist. A cast or a bane counts only from the weapon in hand. `readGearItem` (the server's check on a bag item in a sale or the stash) refuses a piece with more than one property, an unknown type, a cast or a bane off a weapon, and a bane on a kind that is no boss. The browser's save keeps the field as it keeps runes. `sim/signatures.ts` holds the drop lists by job. `SIGNATURES` is a boss's list of pieces, each with a job (`tank`, `armoured`, `warded`, `boss`) and a catalogue item. `offerFor` gives a hero the piece of the job they scored most in, with the list's order breaking a tie and the `boss` piece for a hero who scored in none. `signatureItem` makes the piece a named rare. No boss has a list yet, because W1, K1, H3 and M3 each bring their own. `signatures.test.ts` has 5 tests: the gate's "the job's piece is the one offered", two blunt pieces giving one resist, a cast and a bane only from the weapon, and a piece through the server's check with forged ones refused. check 674/674, test:net green.

**Learned**

The document names jobs by what a hero does ("the most damage to that add kind, or the most of the tank's string blocked"). A bane answers the boss itself, so it needed a fourth job, `boss`, which also catches a hero who did none of the others.

**Next**

B6, part three: count each hero's job scores through a boss fight (damage blocked from the boss, damage to armoured and warded adds and to the boss) and drop each hero their offered piece beside `bossDrops` on the fall, owned as finds are.

## 2026-11-16: Session 210, signature drops' properties (B6, part one)

**What changed**

`docs/bosses.md` 1.4's three properties on `Mods`, behind `bosses.signatureDrops`, which the parity test turns off. Each is set only when worn, and the amounts are the server's, so a loadout names only what is worn. **`resist`** is a list of damage types, each once. `hurtHero` takes `bosses.resist` (0.2) off a hit of a listed type, after worn armour; an untyped hit is never resisted. **`castSpeed`** (a flag) adds `bosses.castSpeed` (0.15) to `attackSpeed`, so the chain runs faster. An ability's windup runs at 1.15 its pace through `abilityClock`, and the rest of the tick past the windup runs at its own pace, so a Charge's dash and a Whirlwind's spin last what they did. **`bane`** is a boss's kind, and `damageEnemy` lands a hero's hits on that kind `bosses.baneMult` (1.25) harder. `readLoadout` refuses a type named twice, an unknown type, anything but `true` for `castSpeed`, and a bane that is not a boss's kind. All three numbers are on the panel. `signatureDrops.test.ts` has 5 tests: 20% off a blunt hit with a blunt resist and nothing off an edge or untyped one; the loadout's checks; the chain at +0.15 and the Charge's 120 ms windup in 7 ticks against 8; the bane at 1.25 on the Warden and 1 on the King; and nothing with the switch off. check 669/669, test:net green.

**Learned**

"Two pieces give one resist" is a rule of the list: a type appears in it once however many pieces name it, so the browser's `wornMods` must fold duplicates, and the server refuses a list that does not. A bane reaches its boss's kind only. "And its adds" needs an add to know its boss, which no enemy does yet. The Gravehand's rings (H2) are the first adds a boss raises as its own, so the rule waits for them.

**Next**

B6, part two: the signature pieces in the catalogue (a material and shape with one property), `wornMods` folding them into `Mods`, and a boss's drop list by job, offering each hero the piece of the job they did most. Its gate: the job's piece is the one offered.

## 2026-11-16: Session 209, add weaknesses (B5)

**What changed**

`docs/bosses.md` 1.3's two rules, behind `bosses.addWeakness`, which the parity test turns off. A kind's weakness is data: `ADD_WEAKNESS` in `roles.ts` (armoured or warded), and `weakTo(kind)` gives the style that answers it. **Armoured** takes `bosses.armourTaken` (0.35) of a sword's or a bow's hit, and all of a staff's. **Warded** takes a bow's hit `bosses.wardArrowMult` (1.5) times as hard. A staff's hit is turned aside: no damage, a deflect spark (the Shieldbearer's `guarded` event, so its spark and sound), and a channel goes on. A sword hits it at its own weight and breaks a channel as any hit does. A hit with no style (a launched body, a trap) passes untouched. `addWeaknessMult` in `combat.ts` applies both rules, after a shield's guard and before the channel breaks. No kind has a weakness yet. M2's Mortar Guards and Bone Chanters are the first, so no fight changes today. Both numbers are on the panel. `addWeakness.test.ts` has 4 tests, lending a skeleton warrior plate and a Wraith a ward: armoured takes 35% from a sword and a bow and full from a staff, an arrow breaks a warded channel at 1.5x, a spell is turned aside with a spark and the channel kept, and nothing changes with the switch off. check 664/664.

**Learned**

The Wraith's channel already broke on any hit (E1d), so a ward needs only to keep a spell from landing. A deflected spell returns before `breakChannel`, and that is the whole rule. The document's "dull grey rim" look for an armoured add belongs with its dressing in M2, since no kind wears plate yet.

**Next**

B6, signature drops: `resist`, `castSpeed` and `bane` on `Mods`, `hurtHero` reading `resist` by `HeroHit.type`.

## 2026-11-16: Session 208, telegraph colours by damage type (B4)

**What changed**

Michael's A on the colour question (`docs/bosses.md` 1.5). `attackType` and `telegraphTell` in `sim/roles.ts` read the blow an enemy is winding up. With `bosses.damageTypes` on, the hue says the type: melee (blunt and edge) red, pierce yellow, magic violet. Orange leaves the fill and becomes a rim on the outline, pulsing slowly (5 rad/s, full swing) against the fill's quick flicker. It goes on everything that was orange before (the Brute's and the Warden's slams, the Barrow Knight's blows, any enemy armoured after a stagger) and on the King's crown sweep, as the document gives it. A line has no outline, so a rimmed lane (the Knight's rush) gets a wider orange lane beneath it. What changes for a player: a Hound's charge is red, not yellow (teeth are melee); slams are red with an orange rim; the King's crown sweep is red with a rim. `Sfx` follows the tell: a blunt blow growls a fifth lower than an edge's, and a rim adds the heavy's low rumble under its type's sound. With the switch off, E1a's colours come back unchanged. It is view-only, so the fight and the parity hashes are untouched. `damageTypes.test.ts` gains 7 tests. For the grunt, archer, Brute, Warden and King, every blow that lands has the type its telegraph showed. The colours and rims by kind are checked with the switch on, and E1a's with it off. check 660/660.

The colourblind check, by sum against a dark floor (0x262420, contrast ratio): red 4.3, violet 4.3, yellow 10.7, orange rim 6.6. Under deuteranopia red 5.3 and rim 7.3; under protanopia red 2.9 and rim 5.4. So the rim stays brighter than the red fill it sits on for every eye, and its slow pulse separates it from the fill as well.

**Learned**

Two calls the document left open. The rim marks what was orange before, not what `hurtHero` actually lets through: a parry still turns a heavy, and the Warden's sweep is a heavy in the sim but red and unrimmed by the document (W1 reworks it to blockable). The Shieldbearer's bash breaks a guard but was never orange, so it carries no rim. B8's guard stance is the place to make the rim and the guard agree.

**Next**

The gate's screenshot per role in the debug room was not taken: headless Chromium runs software GL at a few fps here. The critic's browsers or Michael's eye can do it. Then B5, add weaknesses.

## 2026-11-16: Session 207, damage types on enemy hits (B3)

**What changed**

`DamageType` (blunt, edge, pierce, magic) is in `sim/types.ts`, with an optional `HeroHit.type` and the same on the `heroHurt` event. Both are set only while `bosses.damageTypes` is on (`typed()` in `combat.ts`), so the parity test turns it off and a pending hit's state stays the slice's (hashes unchanged). Every enemy hit on a hero carries one, from `docs/bosses.md` 1.5. Edge: the skeleton warrior's sword, the Warden's sweep, the Hound's charge (its teeth), and the Hollow King's string and sweep. Blunt: the Brute's and the Warden's slams, the Shieldbearer's bash, and the Barrow Knight's shield rush. Pierce: enemy arrows and the King's thrown crown. Magic: the King's violet circles and any enemy bolt. Nothing in the fight reads the type yet. The HUD has no damage numbers for hits on heroes (only on enemies), so B4's colours will be the first reader. `damageTypes.test.ts` has 6 tests: each of the grunt, archer, Brute, Warden and King fights a hero who never falls, and every hit it lands has the type it should; with the switch off a hit has none. check 653/653, test:net green.

**Learned**

The arena's middle has an obstacle: a Brute created at (0, 0) rises 9 m south and walks into it, and an archer waits for a clear line it may never get there. The test fights on open floor south of the middle and gives the archer its turn.

**Next**

B4, telegraph colours by type, with the orange unblockable rim (Michael's A on the colours).

## 2026-11-16: Session 206, a boss's attention (B2)

**What changed**

`sim/attention.ts`, behind `bosses.attention`, which the parity test turns off (hashes unchanged). A boss (the Warden, the Hollow King) chooses its target between attacks, not every tick. It picks from the heroes and henchmen who hit it in the last `bosses.attentionWindowS` (4 s), nearest first, or from everyone standing when nobody has. It stays on its focus until `bosses.attentionRun` (3) attacks have run on it. Then it turns to the nearest other hero who hit it lately, or the nearest other one standing. With one standing it never turns. A Paladin's taunt still holds it first. `damageEnemy` notes each hit (`noteBossHit`), and the shared `recover` step counts each attack done. The memory is an optional `EnemyState.attn`, so the wire needs nothing new and prediction never sees it. `nearestTarget` is exported for the tests. `attention.test.ts` has 6 tests: two heroes hitting are taken three and three, a target is kept through an attack, a bow hero hitting alone draws it, one standing hero keeps it, a taunt holds it, and with the switch off it is the nearest as before.

The bench, ten seeds: duo heroes take 170 damage against 184 under B1 alone, and the trio's 114 against 90 is now shared across three. Kill times are unchanged within a second (duo 67 s, trio 54 s). check 647/647, test:net green.

**Learned**

Attention spreads the hits but does not speed a duo's kill: the duo is 0.77 of the solo time, against a bar of under half. Linear damage on 1.35 times the health gives 0.68 at best. A duo under half the solo time needs a solo fight longer than its hero's damage allows (W1's health) or a party that does more than add its damage (B5's weaknesses and the jobs). The henchman party's hero still takes nothing, because three henchmen hitting keep the boss's attention among four bodies.

**Next**

B3, damage types on every enemy's hit.

## 2026-11-16: Session 205, party scaling for bosses (B1)

**What changed**

`tuning.bosses` is a new panel section, behind `bosses.partyScaling`, which the parity test turns off (hashes unchanged). A boss (role `boss`: the Warden and the Hollow King) grows `bosses.extraPlayerHealth` (0.35) a player instead of 0.6, and a henchman counts `bosses.henchmanWeight` (0.5) of a player. `bossPace` in `enemies.ts` scales a boss's recovery and its next cooldown in the shared `recover` step: `bosses.soloCooldownScale` (2) longer with one hero standing and no henchman, and `bosses.henchmanPace` (1.4) shorter while a henchman stands. Every other enemy is unchanged. `bossScaling.test.ts` has 4 tests (health by party, the switch and other kinds, the pace, and a Warden's recovery held twice as long against one hero). The bench gained `--today` (the old rule) and `--set section.key=value`.

The bench, ten seeds, level 5, old rule against new: solo kills 4 of 10 against 9 of 10, a potion left in 6 of them (the bar's "most tries"), with 287 damage taken against 186. Duo kills in 79 s against 68 s. Trio 67 s against 52 s. One hero with three henchmen fights a boss of 2.80 against 1.52 and kills in 47 s against 28 s.

**Learned**

`soloCooldownScale` was set from the bench, not from the document's 1.3. At 1.3 the solo hero won 5 of 10, at 1.6 9 of 10 with half a potion left, and at 2 9 of 10 with a potion left in 6. A solo kill takes about 90 s whatever the pace, because the hero's own damage bounds it. Two parts of 1.2's bar are out of B1's reach. The 3 to 5 minutes needs about twice the Warden's health, and that is W1's to set for the Warden, as each new boss sets its own. A duo under half the solo time needs B2's attention, because a duo's ratio stays at 0.78 when the solo hero survives more. The henchman party still takes almost no damage with the boss at 1.4 times the pace, because the boss spreads its attacks over four bodies. That is B2's job as well.

**Next**

B2, attention: a boss targets who hit it lately, never one hero more than three attacks running.

## 2026-11-16: Session 204, the boss bench (B0)

**What changed**

Michael's A on the boss document (control room, 16 Nov), with his A's on the colours and on specialize-or-switch. The document's branch (`auto/fable-boss-design-pass`, docs only) is merged into `auto/build` so the cut sits beside the code, and the backlog carries section 3's lines under the current section. B0: `npm run bench:bosses` (`tests/bosses.ts`) steps a `HostSession` headless, as `snapshot-size.ts` does, with scripted heroes sending numbered commands through the input slots: one sword hero, sword and bow, sword, bow and staff, then one sword hero with three henchmen, each on Mossgate Barrow's last floor (its story seed, Normal) against the Warden, over ten seeds of the sim's rng. A hero closes to its range, attacks every other tick, presses Q and E now and then, drinks under a third of health, holds F over a downed friend, and rolls out of a telegraph it stands in after 200 ms, toward a clear landing nearest where it wants to fight and never through a body; out of one, it does not step into one. It prints the boss's health and time to kill against 1.2's "today", damage taken, potions, downs, fight length and the boss's health left, and writes `tests/tmp/bosses.json`. It fails if a party's boss health is not 1.2's multiplier or a boss never wakes. 25 s for all forty fights.

Ten seeds, level 5: solo kills 4 of 10 (median 101 s) and wipes 6 with the Warden at 18% on average; duo 10 of 10 in 79 s (0.78 of solo, 1.2 predicts 0.80); trio 9 of 10 in 67 s (0.67, predicted 0.73); one hero with three henchmen 10 of 10 in 47 s (0.47, predicted 0.70) taking 17 damage on average. check 637/637.

**Learned**

The duo and trio match 1.2's "today" from health alone. The henchman party beats its prediction because the Warden's attention is split four ways: the hero barely gets hit, which is the bullying the document describes. Solo misses the bar both ways: when it wins, it wins in under two minutes, and most runs it does not win. B1's tuning has to slow a solo fight and make it safer, not only cut a duo's health. The bot's first versions lost every solo fight for the bot's own reasons. The attack cadence was keyed to a number that grew with the tick, so it never swung. Rolling straight back from a Warden sweep stops at 5.7 m, inside a 5.2 m cone with the hero's radius. Rolling toward the punish spot ran into the Warden's body. A hero placed exactly on the boss's spawn point turns NaN in the first steps (`separateBodies` guards zero, so it is elsewhere); walking in never lands there to the bit, so the bench stands the party 5 m off the middle.

**Next**

B1, party scaling for bosses, tuned on this bench.

## 2026-11-16: Session 203, a double W counts on a slow page

**What changed**

The critic's bug (16 Nov): two W taps missed sprint below about 15 fps. A frame's presses were a set stamped with the frame's own clock, so two taps inside one frame were one, and a 250 ms gap could read as over 300 ms. Now `KeyboardMouseSource` hands each fresh W keydown to `SprintToggle.forwardDown` with the event's `timeStamp`, which judges the double tap there; the next frame's `step` turns sprint on. Ctrl's toggle and the stop grace are unchanged. `tests/controls-keys.ts` adds the critic's gaps at 5 fps (0, 40, 80, 150 and 250 ms start it, in one frame or across two; past the window does not). `tests/sprint-tap.e2e.ts` holds a real page at about 3 fps and sends the keys through CDP with a keyboard's own times: 0 to 250 ms start sprint and 450 ms does not; the same test on the old code started it at none of them.

**Learned**

Playwright's `keyboard.press` waits for each key to be handled, a frame apiece on a slow page, so it cannot show this bug or its fix; CDP's `Input.dispatchKeyEvent` with a `timestamp`, sent together, queues them as a player's fingers do. Chromium carries that time through to `KeyboardEvent.timeStamp`.

**Next**

The graphics cost and the crowd item still need a real machine; then the builder waits on Michael's three answers on the boss document.

## 2026-11-16: Session 203, the boss document approved and cut into the backlog (Fable)

**What changed**
- Michael answered all three of Session 202's questions on the control room at 15:56 UTC: A on the boss document (approve as written, the builder starts at the bench), A on the colours (hue by damage type, orange as a pulsing "cannot be blocked" rim), A on specialize or switch (jobs per phase, drops by job, focus up to +9%). The three entries moved to `decisions.md` Answered with his `Michael:` lines.
- `docs/bosses.md` now says it is approved and states his choices where it had recommendations; B4 and B7 lose their "only if" conditions.
- `docs/backlog.md`: the **(Fable)** boss pass is checked, and section 3's cut is under E1 as nineteen lines, B0 to B7, (design) B8, H1 to H3 with a **(Michael)** playtest, M1 to M3 (the Mason), W1 and K1, then E1i with Grubnose. Each names its switch and its gate.
- Merged origin/main (Sessions 199 and 200, the critic's run): devlog and backlog conflicts resolved keeping both sides.

**Learned**
- The cut's "M1" to "M3" for the Mason share a name with M1, the jump clearing low attacks (CLAUDE.md); the backlog lines say "the Ossuary Mason" so the builder does not confuse them.

**Next**
- The builder takes B0, the boss bench, then B1 to B7; B8 needs its question asked first. The Gravehand (H1 to H3) follows, then Michael's playtest of it.

## 2026-11-16: Session 202, the boss design pass (Fable, the document)

**What changed**
- `docs/bosses.md`, the boss document for Michael's approval (his A, 15 Nov). Section 1, the rules: designed for three with a job per style each phase; the early bar (solo in 3 to 5 minutes at Normal with no henchmen, a duo in under half that); adds weak to one style (armoured to magic, warded to ranged, skirmisher to melee); one signature drop a player that helps against its own boss (resist a type, cast faster, a bane); damage types blunt, edge, pierce, magic; a tank's blockable string every phase; specializing rewarded by jobs and drops. Section 2, five bosses in build order: the Gravehand (Mossgate Barrow), the Ossuary Mason (Emberhall, Michael's tanky boss), the Warden and the Hollow King under the rules, Chief Grubnose and his Pig (the Warrens, E1i). Section 3, the cut: a bench first (B0), seven rule lines, three sessions a new boss, every line behind a switch the parity test turns off.
- Three questions under `## Pending` in `decisions.md`: approve the document; colour by damage type (A recommended: hue by type, orange as an "unblockable" rim); specialize or switch (A recommended: jobs, drops by job, and a small focus bonus). Nothing in `shared/`, `server/` or `client/` changed.

**Learned**
- A boss's health grows only with party size, `1 + (players - 1) x run.extraPlayerHealth` (0.6) in `createEnemy`, and `state.players` counts henchmen in full. Against linear damage that makes the time to kill solo 1.00, duo 0.80, trio 0.73: two players barely beat one, missing Michael's "crush". At 0.35 a player it is 1.00, 0.68, 0.57. A hero with three henchmen fights a 2.8x boss with four bodies splitting its attention, which is the Warden bullying of 2 Nov; henchmen at half weight make it 1.5x.
- No enemy hit has a type and no enemy takes more or less from a style today; `HeroHit` and `damageEnemy` are the two places both go.

**Next**
- Michael's three answers. On A, the builder starts the cut at B0 (the bench), then B1 to B7, then the Gravehand's three sessions. This card waits until then; its PR opens when the answers are written.

## 2026-11-16: Session 201, dodge on Shift and a toggled sprint on Ctrl or a double W

**What changed**

Michael's A on "Sprint on Ctrl would close the tab" (control room, 16 Nov), with his note: "Can we make Sprint a double-press on W?" Dodge is Shift. Sprint on the keyboard is no longer held: Ctrl toggles it, and two W presses within `input.sprintDoubleTapMs` (300 ms) start it. It ends once the keyboard has moved and then had no move key held for `input.sprintStopGraceMs` (150 ms), so the frame between letting go of A and pressing D does not end it, and a Ctrl tapped while standing waits for the first step. Both numbers are on the panel (`input` is a browser-only section). The toggle is `client/src/input/sprintToggle.ts`, stepped by `KeyboardMouseSource`, which adds the held `sprint` action the command already reads, so nothing on the server or in prediction changed. The pad is unchanged: dodge on B, sprint held on the left stick click. A double tap on a pad's stick would need a forward flick read from an analogue stick, which is easy to set off by accident, so the pad keeps its button. The controls list says "Shift" for dodge and "Ctrl or double-tap W (ends when you stop)" for sprint. `tests/controls-keys.ts` has 8 new checks (the bindings, and the toggle's tap, grace, stop, second Ctrl and double tap in and out of its window). The lag lab's bots dodge on Shift and sprint by Ctrl's toggle (Alpha) or a double W (Bravo); a 30 s run had no errors. check 637/637 and the key checks green.

**Learned**

Ctrl+W can still close the tab if a player presses W while Ctrl is down, but a tap no longer overlaps a held W, and the "Leave site?" guard stays for that case.

**Next**

The graphics cost and the crowd item need a real machine; after that the builder waits on the boss design pass.

## 2026-11-15: Session 200, self-heals only and a slow regen out of a fight

**What changed**

Michael's A on healing. `tuning.heal` is a new panel section. With `heal.selfOnly` on, the four heals that reached allies heal their caster alone: the Paladin's Bulwark pulse and its rank V twist heal the Paladin, a Druid's Wild Growth grove heals the Druid who grew it, and Bloom's bolts no longer heal the allies they pass. A Druid's bolt that lands on an enemy heals the Druid `heal.bloomSelf` (1.5%, Rich Bloom doubles it), once a bolt (`bloomSelfHeal`). The Talents text says "heals you". `sim/regen.ts`: once no fight has been on for `heal.regenDelayS` (5 s), every standing hero and henchman regains `heal.regenPerS` (1%) of their health a second, never past full and never while down. A fight starting (a floor's room shutting, the arena's waves) stops it at once and starts the wait again. The state is one optional number, `SimState.calmFor`. The server alone steps it; prediction takes health from the snapshot as before. The parity test turns both off (`selfOnly` false, `regenPerS` 0) and its hashes are unchanged. The six older tests of the ally heals run with the switch off. `regen.test.ts` adds 8 tests: an ally beside each of the four heals gains nothing, the Druid's bolt heals the Druid once, and the regen waits 5 s, stops in a fight and skips the downed. check 637/637, test:net green.

**Learned**

Bloom at its old 4% as lifesteal on every bolt would be about 6% of health a second for a staff's fire rate, so the self-heal has its own smaller number on the panel. Rallying Light (Bulwark's pulse reaches 7 m) does nothing while heals are self-only; the boss and spec pass should give it another job. The arena's antechamber stands a downed hero back up out of a fight, so regen never meets a downed hero there.

**Next**

The Shift and Ctrl question (Session 199) waits on Michael. The graphics cost and the crowd item need a real machine; after that the builder has nothing left until the boss design pass cuts its items.

## 2026-11-15: Session 199, Space at a prompt, B for the bag, X for the next weapon

**What changed**

Michael's A on the controls from the playtest with Nick, all but the Shift and Ctrl swap. Space is its own action (`jumpOrUse`): `Game.promptShowing` decides each frame whether it is F (a villager or a door in reach, a downed ally within revive range, a floor's end card, a menu, the pause card or the run summary up) or a jump; held, it holds F, so a revive or a door takes Space too. F still interacts and the pad is unchanged. B opens the hero screen on the bag and body tab, or closes it from there (`EquipScreen.toggleBag`), where Tab may open it. X takes the next kind of weapon from the bag (`Profile.nextWeapon`): the styles in turn, sword, bow, staff, and within each the catalogue's families (sword, warhammer, mace, axe, daggers, then the bows), the best of a kind as `readyWeapon` picks, never another of the kind in hand. It works where a weapon may change, between fights or with the panel's "Swap style mid-fight" on; mid-fight with the switch off it says so in a toast. The hints say "F or Space", and the controls list has B, X and Space. `tests/controls-keys.ts` (in `npm run check`, 5 checks) and a browser test in `smoke.e2e.ts` (X goes bow then staff, B opens and shuts the bag, Space jumps on the square and opens Wren's card at her table) are green.

**Learned**

Sprint on Ctrl is held while moving, and Ctrl+W closes the tab with no way for a page to stop it; the swap is asked in `decisions.md` before it is built (recommended: Ctrl toggles sprint). No pad button is free in the standard mapping (all sixteen are bound), so X has no pad twin; on a pad the hero screen (View) changes the weapon, mid-fight too with the test switch on (Session 198).

**Next**

The Shift and Ctrl question. Then self-heals only and a slow regen.

## 2026-11-15: Claude (local), the playtest with Nick filed

**What changed**

Docs only, on `auto/local-playtest-nick`. Michael's notes from playing with his friend Nick on the hosted build are filed in `playtest-notes.md`; a bug under **Found in play** (henchmen keep to the nearest player, not their hirer); two builder items in the current section (a test switch to change style mid-fight, and the cost of regular graphics); three questions in `decisions.md` Pending (the controls, healing, bosses first before E1i).

**Learned**

A henchman's leader is whoever is nearest (`sim/henchman.ts`), which only shows with two real players. Drops are each player's own by design, so nothing can pass gear between friends before Phase 3's trade; a friend was geared for the evening by editing their browser save. Michael's note on self-heals only meets four ally heals the builds pass already built.

**Next**

Michael answered A on all three in chat the same day and counted the evening as the builds-pass playtest; the answers are in `decisions.md` and the items are cut. The builder: the henchman bug, the controls, the test switch, self-heals and regen, the graphics cost. The producer cards the boss design pass for the deep-work session, which comes before E1i.

## 2026-11-15: Session 198, a test switch to change style mid-fight

**What changed**

Michael's note from the playtest with Nick: "let me swap between attack styles quickly, even mid combat." `combo.swapInFight` was already a server tuning value and sat on the panel deep in the `combo` folder. It now also sits in the Debug folder as "Swap style mid-fight", beside god mode, and goes through the server like the others, so prediction and every joiner after get the same setting. With it on, Tab (View on a pad) opens the hero screen mid-fight too, and a weapon picked there lands at once, as the slice's 1, 2 and 3 did. Off, nothing changes. The panel (backquote) and its `tune` edits work in every build, the hosted one included; only the cheat buttons need a dev server. A new test in `weaponSet.test.ts` sends the panel's `tune` message through validation into a `HostSession`, then checks that the server's tuning, the edits a joiner is sent, and a mid-fight swap all follow it on and back off.

**Learned**

The switch alone did not let anyone swap: the hero screen refused to open while a fight was on, so the weapon could not be picked.

**Next**

The key and pad button that equip the next weapon wait on the controls decision (A suggests X). Then the frame-rate item, which needs a real machine.

## 2026-11-15: Session 197, henchmen keep to whoever hired them

**What changed**

The bug from Michael's playtest with Nick (15 Nov): the hires followed the visitor. A henchman's brain kept to the nearest standing player, and so did its unstick teleport. Now `HenchmanBrain.leader` holds the hero who hired it (set by `addHenchman` on a Tavern hire or the debug cheat), and `leaderOf` (`sim/henchman.ts`) returns that hero while they stand. If the hirer is down or gone it falls back to the nearest, as before. A Necromancer's skeleton keeps to its own Necromancer the same way, through `summon.owner`. Player ids are party slots and change from room to room, so a `HenchmanCard` carries its hirer's connection (`leader`, a session id). The room's hand-off renames that connection to the seat it reserves (`renameAwaitedLeader`) before it sends the hand-off, and the next room's `HostSession` sets the brain's leader when that hello lands. This holds even when the visitor arrives first and takes slot p1. Three tests in `henchman.test.ts`: the hirer far and the visitor near; the hirer down, back up, then gone; and a hand-off to a room where the hirer joins second under a new connection, then on to the room after that. Server only. Prediction never steps a henchman, and the arena's parity hashes have no henchmen.

**Learned**

With its hirer down, a henchman's move is a revive, toward the hirer, before following anyone. So the test reads the leader directly, not the move.

**Next**

The test switch for changing style mid-fight (the panel's `combo.swapInFight`; the key waits on the controls decision). Then the frame-rate item, which needs a real machine.

## 2026-11-13: Session 196, skeletons are never raised through a wall

**What changed**

The critic's bug (13 Nov): a Necromancer backed against a wall raised its skeleton on the far side, outside the floor or in the next room. `raiseSkeleton` (`sim/summons.ts`) now pulls every ask back along the line from its Necromancer to where the first wall stops a body (`sweptDistance`, the lunge's own sweep, at a hero's radius). One clamp covers Grave Call, Bone Step, Grasping Dead's pair, Army of the Dead's ring and the rank V twist, since all of them pass through it. In the open nothing changes: the skeleton still rises 1.5 m ahead. Server only, as raising always was; prediction and the parity hashes are untouched. A new test raises sixteen skeletons in the critic's corner of the antechamber, one per direction, and checks that nothing blocks the line to any of them. It fails without the clamp. The mastery twist's test now stands its Necromancer inside the arena: it had paid the combo from the antechamber, behind the closed gate, at a spot the clamp now rightly refuses.

**Learned**

The twist raises the skeleton where the payoff landed, which can be far off (an orb's). The clamp runs from the Necromancer, so a payoff seen past a pillar's edge may rise a little short of its spot. That beats rising inside the pillar.

**Next**

Nothing else is buildable in the current section until the builds-pass playtest (E1i waits on Crypt play). The crowded-fight lag item is a measurement, and any fix to it is netcode for a (Fable) card.

## 2026-11-13: Session 195, the Necromancer's mastery twist

**What changed**

Michael's B (13 Nov): the Necromancer gets its rank V mastery twist, as the other nine have. A payoff of a combo the Necromancer has mastered raises a skeleton where it landed (`masteryTwist` in `sim/specs.ts`, `mastery.necromancerSkeletons`, 1, on the panel 0 to 3, 0 turning it off). It asks as Grave Call asks (`askSkeleton`), so prediction's `payCombo` makes no party member and only the server's `stepSummons` raises it; the usual cap holds, the oldest crumbling to make room (and bursting, with Corpse Burst). A payoff that lands after `stepSummons` in the tick (an orb's, in `stepProjectiles`) raises its skeleton the next tick. A case in `mastery.test.ts` (11 now): rank V asks at the spot and the step raises it there, rank IV and a Warlock ask none, 0 on the panel asks none. check 624 green, parity identical, test:net green. Not seen in a browser (rank V takes 300 payoffs; `mastery.rank5` on the panel is the way to try it).

**Learned**

The raise ask was already the right shape for a payoff: it is optional and unlisted on the wire, so a late ask that rides one snapshot to the browser does nothing there.

**Next**

Michael's B is built: every specialization has its twist. Then, as he chose, a pause for a playtest of the builds pass in the Crypt; the builder has nothing left in the current section until it is played (E1i waits on Crypt play).

## 2026-11-12: Session 194, the Necromancer is offered

**What changed**

The Necromancer is `built`, so the Talents tab offers it to a staff hero from level 10 beside the Warlock, the Druid and the Sorcerer, Shadow only, and the server's `readLoadout` takes it with its tree (a tree pick its level has not opened, or another element, is refused). Seen in a browser: `tests/necromancer.e2e.ts` (Playwright, not part of `check`) saves a level-40 staff hero who chose it, wears the starter staff, joins the arena and presses Q; the server's snapshot holds one "Skeleton" whose owner is that player, drawn as bones beside them with "Skeleton · Lv 24" over it (0.6 of 40), the HUD reading "Necromancer · Level 40", Grave Call and Bone Step on the ability slots, no page errors. `summons.test.ts` checks the offer and the server's reading of it; the Druid's offer test now lists four staff specializations. check 623 green, parity identical.

**Learned**

Michael's A on the Necromancer took four sessions as estimated (190 to 194, the look its own). The other nine specializations have a rank V mastery twist (Session 180); the Necromancer has none, so a mastered combo's payoff only adds its 24%.

**Next**

Michael's A on the Necromancer is built, and with it every part of the builds pass's list, none yet played by a person beyond this check. What comes next is asked in `decisions.md` Pending.

## 2026-11-12: Session 193, the Necromancer's tree and Crescendo

**What changed**

The Necromancer's tree, three rows of two at 20, 30 and 40, each strengthening its skeletons, and its Crescendo, all acting in `sim/summons.ts` from the Necromancer's picks (`hasStyleNode`, so a skeleton keeps its Necromancer's tree whatever it holds). Row one: Long Dead (they stand `necro.treeLongLifeS`, 18 s) or Thick Bones (`necro.treeThickBonesMult`, 1.5x health). Row two: Restless Dead (`necro.treeRestlessExtra`, one more may stand, past the usual three) or Grasping Dead (Grave Call raises two, either side of a step ahead). Row three: Corpse Burst (a skeleton crumbling for any reason but its Necromancer leaving bursts in shadow, every enemy within `necro.burstRadiusM`, 2.5 m, taking `necro.burstDamage`, half a Charge's hit, as the Necromancer's staff damage; drawn as a shadow `attune` burst) or Marrow (they fight at the full staff level, `necro.treeMarrowShare`). Army of the Dead, the Crescendo: as many skeletons as may stand, asked in a ring 1.6 m round the Necromancer, raised by the server's step (the old ones crumble to make room). All on the panel. `summons.test.ts`, now 14 cases; check 623 green, parity identical.

**Learned**

Corpse Burst on a replaced skeleton is a choice: Grave Call at the cap crumbles the oldest, so with the node every press past the cap is a free burst where the oldest stood. It reads as the point of the node; worth watching in play.

**Next**

Offering the Necromancer: `built: true`, so the Talents tab lets a staff hero of level 10 choose it and the server takes it; a check that a loadout naming it is read; then the builds pass's list is done.

## 2026-11-12: Session 192, the skeleton's look

**What changed**

A summon is drawn as a skeleton. `buildSkeleton` (`client/src/render/outfits.ts`) is an outfit on the heroes' rig, so it walks, swings and rolls as a hero does: a spine and four open ribs, a collar bone, a skull with a jaw and dark sockets lit violet (the shadow's colour), thin bone limbs with knobbed joints, in two new palette materials (`bone`, `boneDark`) and `soul`. `HeroView` builds it the first time a hero has `summon` (never for anyone else), shows it in place of the style's figure or a worn look, keeps the sword in hand and drops the shield; its swap flash is violet, so it appears in a burst. `FxView`: a `raised` event draws a violet ring with bone dust thrown up, a `crumbled` one a fall of dust and a dim violet puff. `tests/skeleton-look.ts`, run by `npm run check`, builds a `HeroView` in node and counts what is drawn: a hero shows the knight's helm and no bone; a summon shows bones, exactly two violet eyes, the blade and no helm or royal shield. check 617 green plus the new check, parity identical. Not yet seen in a browser: nothing raises one until the Necromancer is offered.

**Learned**

A `HeroView` builds and updates in node with a bare `THREE.Texture` for the palette's environment, so a figure's parts can be checked by material without a browser.

**Next**

The Necromancer's tree and its Crescendo, then offering it on the Talents tab.

## 2026-11-12: Session 191, Grave Call and Bone Step

**What changed**

The Necromancer is the fourth staff specialization (`SpecId` 'necromancer', Shadow), on the Talents tab as "soon" until it is offered. Its Q, Grave Call, is the frost ring in shadow: it hits as the ring does, freezes nothing (it goes through `novaElement`, so the ring's view draws it violet with no new code), and raises a skeleton 1.5 m ahead. Its E, Bone Step, is the Blink, and raises a skeleton where the Necromancer stood. Its signature, Legion, is Session 190's growth: two standing at 25, three at 40, each fighting harder. The abilities only ask (`askSkeleton`, `PlayerState.raise`, optional), in `stepAbility`, so the prediction's hero asks too; `stepSummons`, in `stepSim` and so the server's alone, raises them and clears the ask within the tick, so a summon is never a party member prediction made. `summons.test.ts`, now 8 cases: the ring in shadow hurts, freezes nothing and raises one; the Blink raises one at its start; a Warlock's raises none; prediction's step only asks. check 617 green, parity identical.

**Learned**

The Sorcerer's Nova already carried an element to the ring's view and sound, and froze nothing when it did; Grave Call is the same ring with 'shadow', so it needed no view of its own.

**Next**

The skeleton's look: a bony figure in `HeroView` for a hero with `summon`, a rise and a crumble in `FxView` on the `raised` and `crumbled` events. Then its tree and Crescendo, then offering it.

## 2026-11-12: Session 190, the Necromancer's skeleton

**What changed**

Michael's A on what follows runes (12 Nov, on the control room): the Necromancer, about four sessions. This is the first, the summon itself. A skeleton is a henchman raised in the fight (`sim/summons.ts`, `raiseSkeleton`): a sword henchman named Skeleton, with `PlayerState.summon` (optional) saying whose it is and when it crumbles, so the henchman brain, the fight, the snapshots and the views carry it with nothing new. It stands `necro.skeletonLifeS` (12 s); a Necromancer may have `necro.skeletonsAtStart` (1) standing at the specialization's level 10, one more each `necro.extraSkeletonEveryLevels` (15) staff levels, up to `necro.skeletonMax` (3), and at the cap a new one crumbles the oldest. It fights at `necro.skeletonLevelShare` (0.6) of the staff level (so its hits grow through `hirelings.damagePerLevel`) with `necro.skeletonHealth` (0.5) of a hero's health at that level. `stepSummons` (in `stepSim`, after the revives) crumbles one whose time is up, that has fallen (a summon is never revived) or whose Necromancer has left; `raised` and `crumbled` events. It is not a seat: the party's size (`partyOf`) leaves it out, so a hire and a friend still join; the floor's bank, a room's hand-off of henchmen, a dismissal, the Tavern's count and an arena restart all pass it by; its ids (`k<n>`, from `nextId`) are never reused, so no view mistakes a new one for a crumbled one; it has no party frame. Nothing raises one yet. All on the panel. `summons.test.ts`, 4 cases; check 613 green, parity identical, test:net green.

**Learned**

`restartRun` rebuilds each hero from a fresh `createPlayer` and copies back what it knows, so a summon would have come back from a restart as a permanent henchman without its `summon` flag; it is filtered out first. The arena's antechamber stands a downed hero up before a later step sees it, so the fallen case is tested on the step itself.

**Next**

The Necromancer's Q and E: a fourth staff `SpecId` (Shadow, not yet offered) whose Frost ring and Blink raise skeletons through `raiseSkeleton`, then a skeleton's look in the views, its tree and Crescendo, and offering it.

## 2026-11-12: Session 189, Rune of Embers

**What changed**

The bow's second rune, and with it Michael's A on runes for the bow is built. A bow-style weapon with the Rune of Embers set marks every charged shot it looses (`ProjectileState.embers`, optional; the power and piercing shots, and every heavy that borrows them); where the shot stops (spent in the enemy that ends its pierce, in a crate, stuck in a wall or the floor, or out of flight) a ring of fire `runes.embersRadiusM` (1.75 m) wide hits every enemy in it for `runes.embersDamage` (0.4) of the shot's hit as bow damage, once a shot (`emberBurst` in `sim/projectiles.ts`). With the element states on it leaves them Burning, ready for a Detonate, as the Whip does: fire whatever the hero's element. It is an area hit, so it uproots a Rooted enemy too (a Ranger's Thornshot then a second charged shot). An `embers` event draws two rings of fire on the floor under it and a spray of sparks, with the burst's whoomph. An echo's ghost never bursts. Both numbers on the panel. `runeEmbers.test.ts`: a charged shot bursts once, a light one never, none without the rune; the ring hits the struck enemy and its neighbour and burns them, not one 5 m off; a piercing shot bursts where it is spent, past what it went through; with the element states off it hurts and burns nothing.

**Learned**

A charged shot pierces three, so in a line of two the ring lands at the wall behind them, not on either; that is "where it stops", and reads well as a shot that went through. Worth seeing in play whether it should burst on the first enemy instead.

**Next**

Michael's A on runes for the bow is built: six runes, two a style. The builds pass's list has the Necromancer left; what comes next asked in `decisions.md` Pending.

## 2026-11-12: Session 188, Rune of Echoes

**What changed**

The bow's first rune (Michael's A, 12 Nov, "Runes for the bow"). A bow-style weapon (the bow, the longbow, throwing knives) with the Rune of Echoes set gives each arrow its light finisher looses a ghost (`echoArrows` in `sim/projectiles.ts`): a copy that waits `runes.echoDelayMs` (150 ms) where the arrow was loosed, unseen and hitting nothing (`ProjectileState.waits`, optional), then flies the same line for `runes.echoDamage` (0.5) of its hit, with a `fire` event so it sounds as it goes. It is a second arrow, so it can hit what the first hit again; a piercing finisher's echo pierces too. `ProjectileView` hides a waiting echo and draws it pale blue and see-through. Rare bows now find it (the found-rune roll draws from a weapon's style's runes). Both numbers on the panel. `runeEcho.test.ts`: only the finisher echoes, none without the rune, a level-1 hero's third step is its finisher, and the echo waits in place for the delay, then flies its line at half damage.

**Learned**

The finisher is the chain's last step, so at level 1 to 3 it is the power shot, not the fan; from level 4 the piercing shot before the backflip. An echo of a piercing shot carries the gold streak's pierce but none of the backflip.

**Next**

The Rune of Embers: every charged shot bursts in a small ring of fire where it stops, leaving Burning with the element states on. Then Michael's A on bow runes is built.

## 2026-11-12: Session 187, an arena restart keeps who the hero is

**What changed**

`restartRun` (`shared/src/sim/run.ts`) rebuilt each hero with `createPlayer` and copied back only the slice's fields (style, name, XP, talents, mods, health, lag grace), so an arena restart dropped everything Hearthgate has added to a hero since: specialization, element, tree, combo mastery, champion state, worn look, the bag's room, the belt, and a henchman's flag and brain. The browser sends no loadout after a restart, so the rest of the session played without a specialization, and the first payoff afterwards began a fresh mastery count that the next run's end saved over the real one (the critic's 299 Shatter became 1). Each of those is now carried over when the hero has it; position, state, cooldowns and health still reset. None is the slice's, so the parity hashes are untouched. `shared/src/sim/restart.test.ts`: a specialized hero keeps all of it through a restart, a 299 Shatter count goes to 300 on the next payoff, and a slice hero gains nothing (the first two fail without the fix).

**Learned**

`applyLoadout` is the list of what a hero is; anything added there and not to `restartRun` is lost on F. Floors never restart, so only the arena had it.

**Next**

The builds pass waits on "Runes for the bow" (`decisions.md` Pending). The other open Found-in-play item, late deaths in a crowd, needs a real machine's frame rate.

## 2026-11-11: Session 186, Rune of Splitting

**What changed**

The fourth rune, the last the design doc names, acts. A staff-style weapon with the Rune of Splitting set marks the orb its light finisher looses (`ProjectileState.splits`; the finisher is `isLightFinisher`'s, the light chain's last step, tapped): where it is spent, a burst as it lands or a bolt at the first enemy it strikes, it breaks into `runes.splitBolts` (3) bolts fanned `runes.splitSpreadDeg` (50) across the way it was cast, each for `runes.splitDamage` (0.35) of its hit, flying half a bolt's life, never striking the enemy the orb struck and never splitting again. They are plain bolts, so they draw and sound as bolts and the Sorcerer's and Druid's bolt signatures apply to them. `runeSplit.test.ts`, 3 cases; check 597 green, parity identical, test:net green. Not yet seen in a browser.

**Learned**

At level 3 a staff chain is four steps and its finisher is the nova, a ring of bolts; each of those splits on its first hit, which is a lot of bolts for one step but each a third of a small hit, and the chain is five steps from level 4. Worth watching in play.

**Next**

The four runes the design doc names are built, sword and staff only. A bow rune is not named anywhere: asked in `decisions.md` Pending (A recommended). Without an answer the builder has nothing left in the builds pass's runes.

## 2026-11-11: Session 185, Rune of Draining

**What changed**

The third rune acts, and with it the staff has one. A staff-style weapon (the staff, the wand, the sceptre) with the Rune of Draining set marks every orb its heavies loose (`ProjectileState.drains`, optional, so the slice's projectiles never carry it): a bolt gives its caster back `runes.drainShare` (0.2, on the panel) of the damage it dealt, a burst the share of everything it caught as one heal, never past full health and never to a downed hero; a hit a shield turns deals nothing and so drains nothing. Light orbs never drain. A `runeDrain` event draws a crimson wisp where the orb struck and the caster's own glow (`FxView`). `runeDrain.test.ts`, 3 cases; check 594 green, parity identical, test:net green. Not yet seen in a browser. This is the A's "sockets and three runes": Blades, the Whip and Draining all act.

**Learned**

The heal is the server's alone: projectile hits are the host's call, and prediction restarts the hero's health from each snapshot, so nothing crosses the wire but the flag on the orb. Measuring what was dealt as health before and after `damageEnemy` takes in every bonus and shield on the way without a second copy of the damage rules.

**Next**

The Rune of Splitting (a staff light finisher's orb splits in three), a rune a session after that; the bow has no rune named yet, so a bow rune (or two) will need Michael's word on what it does.

## 2026-11-11: Session 184, Rune of the Whip

**What changed**

The second rune acts. A sword-style weapon with the Rune of the Whip set lashes a fire whip straight ahead on every heavy (a held attack, `attackCharge` set; never a tap), as the heavy's hit opens: a line `runes.whipRangeM` (8 m) long and `runes.whipWidthM` (0.9 m) wide from the hero, stopped by the first wall or pillar (a sphere cast at chest height). Each enemy in it past the heavy's own reach takes `runes.whipDamage` (0.6) of the heavy's hit as sword damage; the ones within reach are the swing's. With the element states on (`combos.elementStates`) whatever it cuts is left Burning for the combo window, ready for a Detonate, whatever the hero's own element. `sim/runeWhip.ts`, called from `fireAttack`; a `whip` event drawn as a lash of fire sparks along the line it reached, brightest at the tip (`FxView`), with the burst's whoomph (`Sfx`); `whip` joins the predicted kinds, so a player's own lash plays from prediction at once and the server's copy is skipped. `runeWhip.test.ts`, 4 cases; check 591 green, parity identical, test:net green. Not yet seen in a browser.

**Learned**

The whip leaves from where the hero stands as the hit opens, before the heavy's lunge carries them on, so at 6 m it reached barely past the heavy's own sweep; 8 m keeps a clear lash beyond it. The arena's centre pillar stops it a quarter metre out, which is the wall rule doing its job, and why the test walks a lane at x = 3.

**Next**

The Rune of Draining (every staff heavy's orb drains health back), then Splitting (a staff light finisher's orb splits in three); a bow's rune is not yet named.

## 2026-11-11: Session 183, Rune of Blades

**What changed**

The first rune acts. A sword-style weapon (the sword and its families) with the Rune of Blades set looses `runes.blades` (2) spectral blades as its light finisher's hit opens: the light chain's last step at the hero's level (the third at levels 1 and 2, the fifth from 4; a family's own last step), tapped, never a held heavy. They fly level and straight from the hero's chest, fanned `runes.bladesSpreadDeg` (6) apart, at `runes.bladesSpeed` (16 m/s) for `runes.bladesRangeM` (8 m), each through `runes.bladesPierce` (3) enemies for `runes.bladesDamage` (0.5) of the finisher's hit, as sword damage, so talents, the mismatch rule and the rest apply; a wall ends them. A new projectile kind, `blade`, drawn as a pale ghost sword point first (`ProjectileView`) with a thin high swoosh (`Sfx`). `isLightFinisher` in `player.ts` is the one test of "the light finisher" the other finisher runes will use. `runeBlades.test.ts`, 5 cases; check 587 green, parity identical (no slice loadout carries runes). Not yet seen in a browser.

**Learned**

At the first spread tried (16 degrees) both blades passed either side of a grunt 4 m out, a gap of over a metre at that range; 6 degrees keeps both on one enemy to about 5 m and still fans past a single target at the far end. The blades spawn in `stepPlayer` as arrows do, so prediction shows them at once.

**Next**

The Rune of the Whip (every sword heavy lashes a fire whip ahead), then Draining (every staff heavy's orb drains health back), then Splitting.

## 2026-11-11: Session 182, Runes: found in rare weapons, the pouch, set on the hero screen

**What changed**

Runes can now be found and moved. A rare weapon rolled from the catalogue comes with one of its style's runes already set `runes.foundChance` of the time (0.35, on the panel), drawn after every other roll so the rest of a drop is as it was; a bow has no rune yet, so a rare bow comes with none. The browser's save has a rune pouch (`ProfileData.runes`, counts by kind, trimmed to known kinds on load). On the hero screen's Bag and body tab, E or Y (or the Runes button) on a weapon with sockets sets the first pouch rune of its style it does not already hold in its next free socket; when none fits, it takes all its runes out into the pouch. A carried find refuses ("Bank it first"), a weapon without sockets says how to get one. Changing the worn weapon's runes sends the loadout, so `Mods.runes` follows. The detail panel lists the pouch and the item line lists each socket. `tests/rune-pouch.ts` (in `npm run check`, a stubbed localStorage) and two cases in `runes.test.ts`; check 582 green, parity identical. Not yet seen in a browser.

**Learned**

Finding a rune already set in a rare weapon needs no new loot kind, pickup event or bag space: it rides the drop, the carry and the bank as the weapon does, and the pouch only ever fills from runes a player took out. A rune as a drop of its own can come with crafting (Rune-crafting is a design-doc skill). One key both sets and empties because the gear tab had only E or Y free; emptying all at once keeps a second rune reachable without a fifth key.

**Next**

The three runes' effects, one a session: Blades (a sword's light finisher looses two spectral blades), the Whip (every sword heavy lashes a fire whip ahead), Draining (every staff heavy's orb drains health back); Splitting after, and a bow's rune is not yet named.

## 2026-11-11: Session 181, Runes: weapon sockets and the path to the fight (Michael's A)

**What changed**

Michael's A on what follows combo mastery, its first part: weapons now have sockets and runes have somewhere to go. `sim/runes.ts` names the design doc's four (Rune of Blades and of the Whip for the sword, of Draining and of Splitting for the staff), each with the style it works in and whether it changes the light finisher or every heavy. A rare weapon has `runes.rareSockets` (2) sockets, a common one of tier `runes.commonSocketTier` (3, steel and its kin) or better has one, below that none, and nothing but a weapon has any (both on the panel, never past two). A `GearItem` carries the runes set in it (`runes`, socket order); `socketRune` and `unsocketRune` set one and take one out, filling in order. `wornMods` passes the worn weapon's acting runes (its style's, as many as its sockets) to the fight as `Mods.runes`, absent when none, so the slice's Mods are untouched. The server's `readLoadout` takes known runes, two at most, each once (and of the family's style where there is a family); `readGearItem` keeps a dropped or sold weapon's runes only if its sockets hold them; the browser's save trims a weapon's runes to its sockets on load. The hero screen's item line lists a weapon's sockets ("2 sockets: Rune of Blades, empty"). `runes.test.ts`, 10 cases; check 580 green, parity identical, test:net green. Nothing finds or sets a rune yet, and no rune does anything yet.

**Learned**

There are only two rarities, so "0 to 2 by rarity" needed the tier for a common's: a bronze sword with a socket would make every starter weapon a rune holder from the first minute, which takes the find out of finding a steel one. A rune of the wrong style rides along idle rather than being refused, as an off-hand of the wrong kind does, so swapping weapons never strips a save.

**Next**

The rune pouch in the save, runes found (a rare drop from fight rooms and the Warden's special drops), and setting and taking them out on the hero screen by key and pad. Then the three runes' effects, one a session: Blades (the sword's finisher looses spectral blades), the Whip (every sword heavy lashes a fire whip), Draining (a staff heavy's orb drains health back); Splitting after.

## 2026-11-10: Session 180, Mastery rank V: the staff's twists (combo mastery built)

**What changed**

The staff's three get their rank V twists from their kits: a Warlock's payoff hexes every enemy within `mastery.warlockHexRadius` (4 m, on the panel) of it, with their own hex's length and nodes; a Druid's grows a Wild Growth grove at their feet (their one grove, as a Blink's is); a Sorcerer's resets Elemental Step (the Blink's cooldown). All nine specializations now have a twist, so Michael's A on what a rank gives is built: +6% a rank to I to IV, a twist at V. A case added to `mastery.test.ts` (10 now); check 570 green, parity identical, test:net green. Not yet seen in a browser.

**Learned**

Three of the nine twists are cooldown resets (Rogue, Assassin, Sorcerer: each style's mobility move), which keeps them felt without new state; the other six reuse grounds and marks the specializations already lay, so nothing new crosses the wire. Rank V takes 300 payoffs of one combo, so no play yet will have seen one: the panel's `mastery.rank5` (and `rank1`–`rank4`) is how to try them.

**Next**

Nothing is left for the builder in the current section: the builds pass's next part (runes in weapon sockets, the rest of the list) and E1i wait on Michael. A playtest of the ranks with `mastery.rank5` lowered on the panel would show whether +6% a rank is felt.

## 2026-11-10: Session 179, Mastery rank V: the bow's twists

**What changed**

The bow's three specializations get their rank V twists, each taken from its own kit since Michael's A named only the sword's: a Ranger's payoff seeds a bramble patch `mastery.rangerBrambleRadius` (2.5 m) across where it landed (their one patch, replacing a Bramble Rain's as a new Rain does); a Scout's marks every enemy within `mastery.scoutMarkRadius` (4 m) of it with the Scout's own mark; an Assassin's resets Smoke Bomb's cooldown, as the Rogue's resets Shadowstep. Both numbers on the panel. A case added to `mastery.test.ts`; check 569 green, parity identical. Not yet seen in a browser.

**Learned**

`createEnemy` already puts the enemy in the state; the first draft of the test pushed each one twice. A Skewer is always a bow payoff, so these three are the twists a bow player meets first.

**Next**

The staff's three (Warlock, Druid, Sorcerer), which finishes Michael's A on combo mastery.

## 2026-11-10: Session 178, Mastery rank V: the sword's twists

**What changed**

A player at rank V in a combo now gets their specialization's twist on each payoff of it, by the specialization of the style they hold (Michael's A). The sword's three: a Paladin's payoff heals every ally within `specs.bulwarkRadius` (4 m) by `mastery.paladinHeal` (5%) of their health, with Bulwark's pulse for its light and sound; a Spellblade's leaves a square patch of their element's ground where it landed (`mastery.spellbladeGroundWidth` 3 m, `spellbladeGroundSeconds` 3 s), burning as Blazing Charge's trail does; a Rogue's resets Shadowstep's cooldown. `masteryTwist` in `sim/specs.ts`, fired from `payCombo` at the rank before the payoff counts (`masteryTwists` in `mastery.ts`). Henchmen get none; off with `mastery.enabled` in the parity test. `TrailView` draws eight strips instead of four so a patch sits beside a Charge's trail. The rank V toast says the twist is on. A case added to `mastery.test.ts`; check 568 green, parity identical. Not yet seen in a browser.

**Learned**

The twist follows the held style's specialization, so Shatter (always a melee finisher) only ever twists for the sword's three, Skewer for the bow's and Detonate for the staff's; Uproot and Wildfire can twist for any. The trail store took a patch with no new state: a strip as long as it is wide, with a seq no Charge has, so Blazing Charge never stretches it.

**Next**

Rank V's twists for the bow's three (Ranger, Scout, Assassin), then the staff's three, a style a session. The design doc names none of them; the builder will keep each to its specialization's existing kit, as the sword's were.

## 2026-11-10: Session 177, Combo mastery ranks I to IV (Michael's A on what a rank gives)

**What changed**

A combo's mastery rank now shows in its payoff: ranks I to IV each add `mastery.payoffPerRank` (6%, on the panel), so rank IV pays 24% more. Shatter's finisher and its splash, a Skewer shot, a Detonate burst and an Uproot hit all scale by the payer's rank in that combo (`masteryPayoffMult` in `sim/mastery.ts`); Wildfire, whose payoff is the spread rather than damage, reaches 6% further a rank. The rank is read before the payoff counts, so the payoff that reaches rank I is still paid at rank 0. Rank V adds no fifth step; it waits for its specialization twist. Henchmen and enemies get nothing; off with `mastery.enabled` (the parity test). The Talents tab shows the bonus beside each rank (Shatter II +12%), and the rank toast says what the new rank gives. Two cases added to `mastery.test.ts`; check 567 green, parity identical. Not yet seen in a browser.

**Learned**

Every payoff already had one place its bonus was applied, so the rank multiplies there; the shatter splash had to read the rank before `payCombo` counted it, or the burst would pay one rank ahead of the finisher on the payoff that crosses a threshold.

**Next**

Rank V's twists, one style's three specializations a session (Michael's A: the Paladin's heals the party a little, the Spellblade's leaves its element's ground, the Rogue's resets Shadowstep, and so on).

## 2026-11-10: Session 176, Combo mastery on the Talents tab

**What changed**

The hero screen's Talents tab gains a line under the three columns: each combo's mastery rank and its count toward the next (Shatter II 34/75, Uproot – 0/10), gold once a rank is reached, from the save's count (the server's, synced as XP is). Read-only, so no key or button is needed. The combos' names (`COMBO_NAMES`, Wildfire for the spread) and the ranks' numerals moved into `sim/mastery.ts` so the callout, the toast and the tab say the same words. A line added to `mastery.test.ts`; check 565 green. Client only; not yet seen in a browser.

**Learned**

Between toasts at 10 and 30 payoffs a player had no way to see how close a rank was; one line on a screen they already open for talents answers it without a new HUD element.

**Next**

What a rank gives waits on `decisions.md` Pending (recommended A: +6% a rank to that payoff, a specialization twist at V). Nothing else is left for the builder in the current section until it is answered.

## 2026-11-10: Session 175, Combo mastery counted (the builds pass, Michael's A on Soaked)

**What changed**

Every combo payoff a player lands now counts toward that combo's mastery, ranks I to V at 10, 30, 75, 150 and 300 payoffs (`tuning.mastery.rank1` to `rank5`, on the panel). The server counts in `payCombo` (`sim/mastery.ts`, `countPayoff`) into an optional `PlayerState.mastery`, one count a combo (Shatter, Skewer, Detonate, Uproot, Wildfire); henchmen count nothing. A rank reached pushes a `masteryRank` event, and the payer's corner toasts "Shatter mastery II" with what the next rank asks for. The count lives in the browser's save (`ProfileData.mastery`, synced from the server's hero as XP is, saved on the rank event) and rides the loadout back (`Loadout.mastery`, `readMastery` refuses unknown combos, negatives and anything past ten million). Prediction puts the server's count back after its replay, as it does XP. Behind `mastery.enabled`, off in the parity test. `mastery.test.ts` (5 cases); check 565 green, parity identical, test:net green (one walkFloor timeout on the first run, green on the two after). Ranks do nothing yet in the fight; not yet seen in a browser.

**Learned**

The design doc says only that ranks exist and that rank V is shaped by the payer's specialization; nothing says what ranks I to IV give. Counting is the part every answer needs, so it went first; what a rank does is asked in `decisions.md` Pending. The count is the browser's to send, like XP, until Phase 3's server-side saves.

**Next**

What a rank gives, and rank V by specialization, once answered. A mastery list on the Talents tab would show progress between toasts; small, and worth doing with the ranks' effects.

## 2026-11-10: Session 174, Marked for everyone (the builds pass, Michael's A on more states)

**What changed**

The Scout's mark becomes a state anyone can leave. With `combos.elementStates`, any hero's charged shot marks the enemy it hits for `combos.huntMarkSeconds` (4 s, on the panel), and every party member's hits on it land `specs.markDamageBonus` (10%) harder, as the design doc's Marked has it (Hunter abilities apply, any party member consumes). It is a plain mark: the Flow it feeds and the Exposed, Rising Tempo and Hunter's Mark nodes stay the Scout's, and it never overwrites a live Scout's mark, which is the stronger; the Scout's own arrows overwrite it. Same `scoutMark` field and `scoutMarked` event, so the sound and nothing on the wire changes. `scoutMark` takes the arrow's `charged`; `markedMult` pays a non-Scout's mark plainly. Two new cases in `states.test.ts`; check 560 green, parity identical (off in the parity test). Not yet seen in a browser.

**Learned**

Marked had its payoff for everyone already (the Scout's signature pays any party hit); what was missing was anyone but a Scout leaving it. The mark has a sound but no look on the enemy, so in a browser a hunter's mark is heard and not seen; worth a small view if the critic or Michael finds it unreadable.

**Next**

Of Michael's A on more states, Rooted (Uproot), Burning's spread (Wildfire) and Marked are built; Soaked waits on its question in `decisions.md` Pending, which also asks what follows (recommended A: leave Soaked for Tidewater, combo mastery next). Nothing else is left for the builder in the current section until that or the next part of the builds pass is answered.

## 2026-11-10: Session 173, Burning's spread: Wildfire (the builds pass, Michael's A on more states)

**What changed**

The fifth state's payoff. A hit in a hero's Air element (a Scout's arrows, an Air Spellblade's chain, an Air Sorcerer's bolts, Nova and Attunement) on a Burning enemy fans the Burning on to every standing enemy within `combos.burnSpreadRadius` (4 m, on the panel), for what is left of the fire and credited to whoever lit it, so the next magic burst detonates the whole group. A fan never lengthens a fire, so two players cannot keep a room alight between them. The call is `fan`, a new `Combo`: "Wildfire!" in amber, a ring the spread's size, a rising whoosh, one call and Flow tier a tick for the fanner and only when the fire reached someone new. `fansFlames` in `combat.ts`, under `combos.elementStates` (off in the parity test); three new cases in `states.test.ts`. check 558 green, parity identical. Not yet seen in a browser.

**Learned**

The design doc consumes Burning with Oil or Wind; no Oil exists, so Wind (Air) is the whole rule, and the Scout's default element is Air, which makes a Fire Sorcerer and a Scout the natural pair: light one, arrow it, burst the group. The fire is not spent by the fan (the table's "consumed" read as "used"), since a spread that put out its source would be a sideways move.

**Next**

Marked for everyone, the last of the four; Soaked waits on `decisions.md` Pending.

## 2026-11-10: Session 172, Rooted as a state: Uproot (the builds pass, Michael's A on more states)

**What changed**

The fourth state. A Rooted enemy (held by a Ranger's Thornshot, Bramble Rain or Snare, or a Druid's Bloom or Thorn Ring) is now cashed in by an area attack: a magic burst (the staff's and sceptre's, Detonate's included), the frost ring and everything it becomes (a Sorcerer's Nova, a Warlock's Curse Ring, a Druid's Thorn Ring), a Whirlwind's tick, Cataclysm and a Fire Attunement's burst. It lands `combos.rootedAreaBonus` (40%, on the panel) harder on each Rooted enemy it catches, with the Finisher and champion combo bonuses Shatter takes, and spends the root. The payoff is `uproot`, a new `Combo`: "Uproot!" in green over the HUD, a green ring and sparks, a cracking snap; one call and one Flow tier an attack per player however many roots it spends (deduped against the tick's events, so prediction and server agree). `HitSpec.area` marks the area hits; `uprootPays` in `combat.ts` is the rule, tested in `states.test.ts` (four new cases). Behind `combos.elementStates`, off in the parity test. check 555 green, parity identical. Not yet seen in a browser.

**Learned**

The design doc's payoff, "enemies cannot dodge the area", has nothing to bite on here (enemies never dodge), so the payoff is the hit itself, and the root is spent as the table's "consumed by" says. Unlike Chill and Burning there was nothing to widen on the setup side: no Nature ground exists (the trails are Fire, Frost, Earth and Air), and rooting on Nature arrows or venom would root every light enemy a Ranger or Assassin touches. Bramble Rain re-roots each tick an enemy stands in it, so a Whirlwind in the brambles uproots on every tick: the strongest pairing, worth watching on the panel. Soaked has no source at all (no Water element, no Tidewater consumables), so it is asked rather than invented.

**Next**

Marked for everyone (the Scout's mark today; the design doc has any party member consume it) or Burning's spread, one a session; Soaked waits on `decisions.md` Pending.

## 2026-11-09: Session 171, a mispredicted swing eases instead of snapping (deep-work session, the bow's backflip snap, part 2)

**What changed**

Session 170 puts the server's hold count right once the inputs are in, but a heavy the server started on a guessed tick cannot be taken back, so a string can still be decided on the other side of the line now and then. The browser now treats that as what it is. `swingMispredicted(predicted, server)` (`game/Session.ts`) compares the hero the browser had predicted with the one it replays from the snapshot: a different attack seq, step, family step, string or string move, or one side attacking and the other not, means the same commands made a different swing, so the error is a lunge run or not run, not a teleport. The fields outlive the swing (the string stands until the chain ends), so a snapshot landing after both sides have finished still tells. For a quarter second of server time after one, `ClientSession` eases a correction up to `swingEaseM()`: the 2.5 m snap limit, the longest lunge in any chain (`longestLungeM()` in `tuning.ts`, from the tables, today the bow's 2.5 m backflip) and the lunge's pull to a target (`targeting.lungeMagnetM`, 1.8), 6.8 m. The window also covers the correction a few ticks later that undoes the first, the second of the critic's pair. Everything else over 2.5 m still snaps.

Tests: `swingEase.test.ts` plays an archer's HH twice through the real `stepPlayer`, once with the second press held to the heavy line and once two ticks short (HL): the two heroes stand exactly 2.500 m apart, the critic's number, over `SNAP_M` and under `swingEaseM()`, and on every tick they differ the swing fields witness it; the same swing on both sides, or no swing, is no witness. check 546, test:net all passed, parity identical.

**Learned**

The dodge cooldown witnessed a refused dodge (Session 37); the string witnesses a mispredicted heavy just as freely. The bow's backflip was the only lunge as long as the snap limit, so the limit had quietly meant "a heavy is never decided a tick apart".

The critic's recipe in two browsers (Alpha in an ash shortbow at 960 x 600, Bravo at 640 x 400, both about 6 fps here, `?play&dungeon`, J tapped every 250 ms with every fifth held 650 ms for 14 s, a scratch driver, not committed), 12 runs each on this machine: main's code snapped in 2 runs of 12, 3 snaps, every one exactly 2.500 m with the predicted and server `attackHold` apart by 1 to 10 ticks (0.217 against 0.233, 0.467 against 0.400, 0.617 against 0.450): the critic's signature, and the cushion ticks' share of it. This branch: 0 snaps in 12 runs; one string mispredicted in the diag, eased; largest correction 2.499 m (a step fired a tick apart, not a string).

**Next**

Nothing more on this card; the PR is #177. A human at 60 fps holding the bow's heavy is the judge of whether anything still shows.

## 2026-11-09: Session 170, the server counts a held attack as the browser does (deep-work session, the bow's backflip snap, part 1)

**What changed**

The root of the critic's 9 Nov snap. A held attack's length (C1, `PlayerState.attackHold`) is counted by the browser one tick per command and by the server one tick per tick, and three things in the input slots made those two counts part: a tick that stands in for a late input guesses the held buttons (a press that came late started the server's count a tick or more after the browser's), a cushion tick (at the start, and each time the cushion widens) stands for no input yet counted a tick of hold, and a fold or a calm narrowing uses two inputs in one tick and counted one. `combo.heavyHoldMs` is 250 ms, and at 7 fps a tap is one or two 140 ms frames, so a tap sits right on that line and a tick either way turned the string HH into HL on one side only: the bow's fifth step backflips 2.5 m, exactly the snap limit.

Now the slots (`inputSlots.ts`) keep the browser's count for each recent seq they use (`Slots.runs`: real where the input arrived, guessed where a tick stood in, corrected as the real one lands) and the count the sim has (`simRun`), and each tick's command carries `holdTicks` (`PlayerCommand`, the server's alone: `readCommand` never passes it from a player) when it should count other than one tick: 0 on a cushion tick, 2 or more when a late press's held ticks or a fold's are owed, less when a guess held and the player had let go. `stepPlayer` adds `dt * (holdTicks ?? 1)` (never below 0). The browser's prediction is unchanged; the server's count lands on it once the inputs are in.

Tests: `inputSlots.test.ts` plays the critic's recipe (a press every 15 ticks held 9, every fifth held 39) from a page sending in uneven 7 fps frames for 2400 ticks; once every input up to the ack has arrived the server's count must be the browser's. Before: 115 ticks off (30 on an uneven 10 fps page); after: none. `HostSession.test.ts`: a press whose first two inputs came late, through the real sim; before, `attackHold` was 13 ticks against the browser's 15; after, 15. `npm run check` 544, parity identical (the strings are off in it, and `holdTicks` is absent outside the slots).

**Learned**

A held field is not a press: a press can be carried to the next tick and nothing is lost, but a count of held ticks is lost for every tick that guessed wrong, and the stand-in's guess is wrong exactly at the edges (a press, a release), which is where a heavy is decided. Prediction cannot know which ticks the server will guess, so the server has to put the count right, not the browser.

**Next**

Part 2: a string decided on the other side of the line can still happen while a guess is outstanding (a heavy the server started on a guessed tick cannot be taken back), so a correction a mispredicted swing explains eases instead of snapping, as the refused dodge does. Then the critic's recipe in two browsers.

## 2026-11-09: Session 169, the focus orb's Focus (the builds pass, the rest of the roster)

**What changed**

The second half of Michael's A on the off-hands, and the last of the roster. The focus orb is a trinket off-hand (copper, silver, gold) of the magic kind, so it goes with the wand or the sceptre; the staff takes both hands. Its ability on 3 is Focus: for 6 s (`abilities.focusSeconds`, cooldown 15 s) the hero's casts come 20% faster (`focusSpeed`, added in `attackSpeed` beside haste and Flow, so prediction steps the same windups) and land 30% harder (`focusDamageMult`, in `damageEnemy` on a staff-style hit, a burn's tick excepted). `PlayerState.focusTime` counts down in `stepPlayer`. An orb mesh in the trinket's metal, a bag icon, an ability icon and a pose (the orb lifted before the face). Every number on the panel. check 546 green, parity identical. Not yet seen in a browser.

**Learned**

The damage is judged as a bolt lands, not as it is cast, so a bolt still in flight when Focus ends lands at the plain rate. At 6 s that is a fraction of a second's casts; carrying it on the projectile would be the fix if it ever reads wrong.

**Next**

The roster is built: every weapon family and every off-hand of the builds pass. Left of the builds pass: more states, combo mastery, runes and the Necromancer, which is a call for Michael, asked in `decisions.md` Pending. There is no on-hero cue for Focus yet beyond the cooldown on 3.

## 2026-11-09: Session 168, the parrying dagger's Riposte (the builds pass, the rest of the roster)

**What changed**

Michael's A on the off-hands, its first half. The parrying dagger is a metal off-hand of the melee kind, so it goes with a one-handed blade (sword, mace, axe or daggers) and nothing else. Its ability on 3 is Riposte: a 300 ms parry (`abilities.riposteDurationMs`, cooldown 5 s), in `hurtHero` beside the buckler's Deflect, so a hit in it is the guard's parry (stagger, hitstop, Flow) from any side. A hit parried in it sets `PlayerState.riposteUntil` 2 s on (`riposteWindowMs`), and the next blow that lands, a bleed's tick excepted, takes `riposteCritMult` (1.5) and shows as a crit; spent either way, as From the shadows is. A Shieldbearer's shield that turns the blow spends nothing. All four numbers on the panel. A blade-with-a-swept-guard mesh, a bag icon, an ability icon and a pose (the off-hand blade brought across). It drops and sells in every metal. check 544 green, parity identical. Not yet seen in a browser.

**Learned**

The parry staggers what it parries, so the riposte's blow usually also takes the stagger bonus: 1.5 times 1.25 on a light enemy. That is the punish Michael asked for, and the test clears the stagger to measure the crit alone.

**Next**

The focus orb's Focus (Michael's A): 6 s of casts 20% faster and 30% harder, with the wand or sceptre. Then the roster is done.

## 2026-11-09: Session 167, the sceptre (the builds pass, the rest of the roster)

**What changed**

The last weapon family of the roster. The sceptre is one-handed Magic, so the tome and its Ward go with it. Four casts (`tuning.sceptreCombo`): a bolt (1.1 damage against the staff's 0.9, a little slower), a burst (heavy), a bolt, and a great burst (heavy, 2.4), on the staff's bolt, burst and great burst. Its bursts, the strings' too, reach 1.35 times as wide (`families.sceptreBurstRadiusMult`), in `fireAttack` as the longbow's speed is. String heavies at 1.1 times the damage and the windup. A crowned rod mesh and a bag icon; it drops and sells in every wood. check 541 green, parity identical. Not yet seen in a browser.

**Learned**

With the sceptre the roster's weapons are built (Melee five, Ranged four, Magic three, the slice's own among them), and every family has its character in one number on the panel (poise, bleed, backstab, arrow speed, reach, burst width), applied where the slice's own code already decided that thing. That is what kept seven families to a session each.

**Next**

The two off-hands left of the roster: the focus orb (magic) and the parrying dagger (with daggers). Each needs an ability of its own on 3, so they may want a design call first.

## 2026-11-09: Session 166, throwing knives (the builds pass, the rest of the roster)

**What changed**

The second Ranged family of the rest of the roster. Throwing knives are one-handed and Ranged, so the buckler or the hand crossbow goes with them. Four throws (`tuning.knivesCombo`): three quick throws on the bow's quick shots (290 ms against 410, 0.7 damage, 0.4 poise) and a fan of knives on its fan (three, heavy). A knife falls after 0.45 of an arrow's life (`families.knivesLifeMult`), about 23 m against the bow's 51: close work at a bow's pace and better. Applied in `fireAttack` to whatever the throw spawned, so strings and prediction agree. String heavies at 0.8 times the damage and 0.75 the windup. Three knives in the hand as the mesh, three in the bag icon; they drop and sell in every metal, as a Ranged item. check 540 green, parity identical. Not yet seen in a browser.

**Learned**

A shape's own `kind` beats its material's, so metal knives are Ranged gear and take the buckler, not the shield; the catalogue already allowed it.

**Next**

The sceptre, then the focus orb (a magic off-hand) and the parrying dagger (the daggers' off-hand), one a session.

## 2026-11-09: Session 165, the longbow (the builds pass, the rest of the roster)

**What changed**

The first Ranged family of the rest of the roster. The longbow takes both hands (no buckler, +20%). Three shots (`tuning.longbowCombo`): two long shots on the bow's quick shot (600 ms each against the bow's 410, 1.5 damage against 0.8) and a war shot on its power shot (heavy, piercing, 3.0). Every arrow it looses, its strings' included, flies 1.35 times as fast (`families.longbowArrowSpeedMult`), so in the same 1.5 s life it carries 1.35 times as far, about 69 m for a quick shot. The speed is applied in `fireAttack`, which prediction shares, so a player's own arrow leaves where it will land. String heavies at 1.25 times the damage and 1.2 the windup. A tall stave mesh (it was falling through to the wand's rod) and a bag icon; it drops and sells in every wood. check 539 green, parity identical (the bow multiplies by 1). Not yet seen in a browser.

**Learned**

`buildFamilyWeapon` drew any family it did not know as the wand; each new family needs its branch there or it holds a rod. A test that measures arrows after a chain finds the fast ones already gone into a wall; measure as they leave.

**Next**

Throwing knives, then the sceptre, focus orb and parrying dagger, one a session.

## 2026-11-09: Session 164, daggers (the builds pass, the rest of the roster)

**What changed**

The third family of the rest of the roster, the last Melee one. Daggers are one-handed (a shield now; the parrying dagger, still to come, is their off-hand). Five blows (`tuning.daggersCombo`): four stabs on the sword's two slashes, 280 ms a stab against the sword's 420 ms slash, 0.6 to 0.7 damage and 0.4 poise each, 70° and 1.7 m; then a hamstring slash (heavy, on the sword's low sweep). Any dagger blow, not a bleed's tick or a projectile, on an enemy whose back is to the wielder (a 120° cone behind its facing) lands 1.5 times as hard (`families.daggersBackstabMult`, `daggersBackstabArcDeg`, `fromBehind` in `combat.ts`). String heavies at 0.85 times the damage and 0.8 the windup. A narrow-blade mesh and a bag icon; it drops and sells in every metal. check 538 green, parity identical. Not yet seen in a browser.

**Learned**

The Rogue's Shadowstep already puts a hero behind an enemy, so daggers and the Rogue meet without a rule joining them; whether a dagger's backstab should also stack with From the shadows' crit (it does, multiplied) is for play to judge.

**Next**

Melee has five families. The longbow, then throwing knives, sceptre, focus orb and the parrying dagger, one a session.

## 2026-11-09: Session 163, the axe (the builds pass, the rest of the roster)

**What changed**

The second family of the rest of the roster. The axe is Melee in one hand, so it takes a shield and its bash. Its chain is three blows (`tuning.axeCombo`): a wide chop (170°, on the sword's low sweep), a backhand chop (150°, on its right slash), and a spinning cleave (heavy, 360°, on its spin). Step for step it hits harder than the sword (1.3, 1.4, 2.0 against 1.0, 1.1, 1.8) and breaks less poise (0.8 against 1; the cleave 2.5 against the sweep's 4): the mace staggers, the axe cuts. Its heavies, the cleave and its strings, open the sword's bleed perk's wound without the perk (`gear.bleedTicks`, ticking to the wielder), melee only. String heavies at 1.15 times the damage and 1.05 the windup (`families.axe*`). A bearded-blade mesh and a bag icon; it drops and sells in every metal. check 536 green, parity identical. Not yet seen in a browser.

**Learned**

The bleed was already a sword finisher's state on the enemy (`bleedTicks`, `bleedOwner`), so the axe's identity cost one condition; the family's character lives best in an existing state rather than a new one.

**Next**

Daggers, then longbow, throwing knives, sceptre, focus orb and the parrying dagger, one a session.

## 2026-11-09: Session 162, the mace (the builds pass, Michael's A on the rest of the roster)

**What changed**

The first of the rest of the roster, on the C5 pattern. The mace is a Melee family in one hand, so it takes a shield and its bash on 3. Its chain is four blunt blows (`tuning.maceCombo`): a bash, a backhand and a bash on the sword's two slashes, then an overhead crush on the sword's leaping slam (heavy, 360°). Each blow is a little slower than the sword's and breaks about twice its poise (2.2 to 2.6 against 1; the crush 7 against 5), so a mace staggers where a sword cuts. Its heavies are the sword's strings at 1.2 times the damage and 1.1 times the windup (`families.mace*`), and a corpse it launches flies 1.25 times as far (`launch.maceMult`), the blunt weapons' own launch from K1. It drops and sells in every metal like the warhammer (`bronze-mace` and on), with a flanged-head mesh in `wardrobe.ts` and a bag icon. On the way: the four family chains (warhammer, crossbow, wand, mace) had no panel ranges; they now do, by the same rules as the slice's chains. check 534 green, parity identical (a family counts only when worn). Not yet seen in a browser.

**Learned**

C5's borrowed poses made a family a table and four map entries; the cost is that the mace's bash looks exactly like the sword's slash until it gets poses of its own.

**Next**

The axe, then daggers, longbow, throwing knives, sceptre, focus orb and the parrying dagger, one a session.

## 2026-11-08: Session 161, Detonate as a state; the three states are built (the builds pass, Michael's A)

**What changed**

The third state. Burning (Detonate's setup, the slice's volley-mark window) is now also left by a hero's Fire: their Fire ground (a Fire Spellblade's Blazing Charge strip, a Fire Sorcerer's Elemental Step) and their light Fire bolts and Attunement bursts. The next magic burst to catch a Burning enemy detonates it, the slice's +50% radius and +30% damage with its `combo` event, the Sorcerer's own burst included. A swing, a heavy and a payoff's own hits never light it, so a burst does not set up the next on the enemy it just detonated. `burns` in `combat.ts`, under `combos.elementStates` (off in the parity test). A fix to Session 159 on the way: a ground tick returned from `damageEnemy` before the setups, so Frost ground did not in fact chill (its test checked `chills` alone); the setups now run before a tick returns, and the tests drive `damageEnemy` for both grounds. check 531 green, parity identical. Not yet seen in a browser.

**Learned**

Shatter, Skewer and Detonate all already had their windows, tints (ice-blue, gold, orange in `EnemyView`), sparks and sounds from the slice, so the three states cost no wire or view work: each is one rule for who opens the window. A rule tested only as a predicate can miss the path that never reaches it; drive the real function.

**Next**

Michael's A covered the first three states, all built. What comes next in the builds pass (the remaining states, runes, the rest of the roster, the Necromancer) is asked in `decisions.md` Pending.

## 2026-11-08: Session 160, Skewer as a state (the builds pass, Michael's A on the states)

**What changed**

The second state. Skewer (Staggered, cashed in by the charged shot that runs an enemy through, the slice's payoff and the "thrust" of Michael's A) is now opened by a stagger dealt in a hero's Earth element from any style, as well as by any melee stagger: an Earth Sorcerer's Attunement bolts and Cataclysm, an Earth Spellblade's, Ranger's or Druid's hits. A Fire, Frost or Air stagger from a bow or staff opens nothing, as in the slice. `skewerSets` in `combat.ts`, under the same `combos.elementStates` switch as Session 159 (off in the parity test); parity identical, check 530 green, test:net green. Not yet seen in a browser.

**Learned**

"For a thrust" was read as the slice's own Skewer payoff, a charged shot through the staggered, rather than a new melee thrust: no weapon has a thrust move today, and the daggers and spear that might are in the roster part of the builds pass. If Michael meant a melee lunge (a Charge or Shield Rush cashing it in), `hitWithProjectile`'s `skewer` test is the one to widen.

**Next**

Detonate from Fire's bursts on a Burning enemy, the third state.

## 2026-11-08: Session 159, Shatter as a state (the builds pass, Michael's A on the states)

**What changed**

The first of the three states. Chill (Shatter's setup, the slice's `shatterUntil` window) is now left by any hero's hit that slows or freezes, whatever its style: frost arrows, the Hunter perk's charged shot, a Frost Sorcerer's bolts and Elemental Nova, the frost ring; and by any ground in a hero's Frost element (a Frost Spellblade's Blazing Charge strip, a Frost Sorcerer's Elemental Step). Any style's heavy cashes it in: a sword's or warhammer's heavy, a charged shot, a staff's heavy, each with the slice's +50% and splash and the `combo` event the HUD, sound and sparks already know. A Frost Spellblade's own chain does not chill, so the state still joins two players rather than one. Behind `combos.elementStates`, which the parity test turns off (the slice: a staff's slow, a sword's heavy); parity identical, check 529 green. `chills` and `shatterPays` in `combat.ts` are the two rules, tested in `states.test.ts`. Not yet seen in a browser.

**Learned**

The slice already had Shatter, Skewer and Detonate as cross-style combos with their windows, views and sounds, so the states are a widening of who sets up and who pays off rather than new state on `EnemyState`; nothing new crosses the wire. The ice-blue tint `EnemyView` gives an open Shatter window is the Chilled look. A charged shot on an enemy both Chilled and Staggered pays both Shatter and Skewer in one hit, which seems right for a party but is worth watching.

**Next**

Skewer from Earth's staggers for a thrust (one state a session, Michael's A), then Detonate from Fire's bursts on a Burning enemy.

## 2026-11-08: Session 158, the Sorcerer's tree; every specialization has its tree (the builds pass, Michael's A)

**What changed**

The Sorcerer's six and its Crescendo, numbers on the panel: at staff level 20 Deep Attunement (Fire's burst and Air's arc 1.6x as hard, Earth's bolt poise 1.6x, Frost freezing on the second bolt instead of the third) or Nova Surge (the frost ring, in any element, Frost's too, 1.5x as hard); at 30 Lasting Step (Elemental Step's trail 5 s, Lingering Flame's number) or Wide Step (twice as wide, Wide Wake's); at 40 Searing Step (twice as hot, Searing Path's) or Far Reach (Fire's burst and Air's arc reach 1.5x as far). Cataclysm at 50: as a Flow Crescendo comes out, every standing enemy within 5 m takes a Charge's hit in the Sorcerer's element (Fire 1.5x, Frost freezing 1.2 s, Earth breaking poise as a heavy, Air throwing twice Attunement's push), with an `attune` event of that radius for the views. The Step nodes reuse the Spellblade's trail numbers, as Elemental Step reused Blazing Charge's (Michael's A on the trail). With Sessions 150 to 157, all nine specializations have three rows of two and a Crescendo. check 525 green, parity identical. Not yet seen in a browser: whether `AttuneView` draws a 5 m burst for Frost, Earth and Air as well as Fire is unchecked.

**Learned**

Every Crescendo fires where `stepPlayer` turns a charged heavy at a full meter into a Crescendo, which is true for any style (C2). So a capstone belongs to the style held, not to the specialization's weapon in general, and a Paladin at sword 50 who switches to a bow earns no Judgement; the tests pin that. Nine capstones in one function (`specCrescendo`) also means one place to look if a Crescendo ever does something in prediction it should not: Doom, Stormcaller and Cataclysm touch only enemies, which prediction never steps, and Vanish, Thousand Cuts and the grounds are the hero's own and already predicted for their pieces.

**Next**

The builds pass's next slice is Michael's: decisions.md Pending, "what comes after the trees" (A recommended, the first three states). Until then the builder has nothing left in the current section.

## 2026-11-08: Session 157, the Druid's tree (the builds pass, Michael's A)

**What changed**

The Druid's six and its Crescendo, numbers on the panel: at staff level 20 Rich Bloom (a bolt heals each ally it passes 8% instead of 4%) or Strangling Thorns (Thorn Ring holds 3.5 s instead of 2); at 30 Early Roots (Bloom's root from Flow I instead of II) or Deep Grove (Wild Growth's grove lasts 8 s instead of 4); at 40 Wide Grove (the grove 1.5x as wide) or Lifespring (the Druid's groves heal twice as fast). Heartwood at 50: as a Flow Crescendo comes out, a Wild Growth grove grows where the Druid stands, with Deep Grove's and Wide Grove's if taken. Groves still do not add up: a hero in two is healed by the better one, which is now chosen per grove by its Druid's Lifespring. check green, parity identical. Not yet seen in a browser.

**Learned**

Heartwood replaces the Druid's last grove (one a Druid, as the Blink's), so a Druid who Blinks and then lands a Crescendo moves the grove to where they stand. That keeps the rule simple and the ground readable; if Michael wants both to stand, `wildGrowth`'s one-a-Druid filter is the place.

**Next**

The Sorcerer's tree (Attunement, Elemental Nova, Elemental Step, and its Crescendo), and every specialization has its tree.

## 2026-11-08: Session 156, the Warlock's tree (the builds pass, Michael's A)

**What changed**

The Warlock's six and its Crescendo, numbers on the panel: at staff level 20 Lasting Hex (a staff hit's hex lasts 8 s instead of 4) or Long Curse (Curse Ring's hex 10 s instead of 6); at 30 Deep Hex (everyone's hits on the Warlock's hexed enemies deal 20% more instead of 10%) or Leech (the Warlock's own hits on the hexed drain 20% back instead of 10%); at 40 Binding Swap (Shadow Swap hexes the enemy traded places with) or Far Swap (it reaches 4 m past a Blink instead of 1). Doom at 50: as a Flow Crescendo comes out, every standing enemy within 8 m is hexed, as a staff hit would hex it. Hexing is one function now (`hexOn`), so a bolt, a swap and Doom hex alike with the same cue; a hex's bonus is read from the Warlock who laid it. check green, parity identical. Not yet seen in a browser.

**Learned**

Deep Hex is the party's node and Leech the Warlock's own: with a party of four Deep Hex adds more damage in total than Leech heals, alone Leech keeps a Warlock standing. That reads like the right split for a co-op game; nothing in the tree yet tells the player which is which beyond the line of text.

**Next**

The Druid's tree (Bloom, Thorn Ring, Wild Growth, and its Crescendo), then the Sorcerer's, and every specialization has its tree.

## 2026-11-08: Session 155, the Assassin's tree; Ranged's trees done (the builds pass, Michael's A)

**What changed**

The Assassin's six and its Crescendo, numbers on the panel: at bow level 20 Cold Eye (Deadeye counts a charged shot within 90 degrees of an enemy's facing, its whole back half, instead of 60) or Virulence (venom stacks to eight instead of five); at 30 Thick Smoke (Smoke Bomb hides 4 s instead of 2) or Lingering Venom (a stack keeps it going 8 s instead of 4); at 40 Killing Blow (Deadeye crits 3x instead of 2x) or Toxic Bite (each stack bites twice as hard). Vanish at 50: as a Flow Crescendo comes out, the Assassin drops a Smoke Bomb where they stand (Thick Smoke's time with it). Venom's nodes are read from the Assassin who laid it, as the trap's and the mark's are. All three Ranged specializations have their trees. check green, parity identical. Not yet seen in a browser.

**Learned**

Virulence and Toxic Bite multiply: eight stacks at twice the bite is 3.2 times a full five-stack poison, about 64 damage a second against one enemy before level health, so the venom line is the Assassin's single-target build and Deadeye's the burst one, which is the split the rows were meant to make. `specs.venomDamage` scales both.

**Next**

Magic's trees: the Warlock's (Hex, Curse Ring, Shadow Swap, and its Crescendo), then the Druid's and the Sorcerer's. Then every specialization has its tree and the builds pass's next slice is Michael's to pick.

## 2026-11-08: Session 154, the Scout's tree (the builds pass, Michael's A)

**What changed**

The Scout's six and its Crescendo, numbers on the panel: at bow level 20 Hunter's Mark (marks last 8 s instead of 4) or Forked Lightning (Storm Volley's arc hops on from each enemy it reaches, two hops more, never back to one already struck); at 30 Exposed (party hits on the Scout's marks deal 20% more instead of 10%) or Long Arc (the arc leaps 9 m instead of 5); at 40 Tailwind (Gale Step's second press waits 2.5 s instead of 1.2) or Rising Tempo (hits on the marks fill the Scout's Flow twice as fast). Stormcaller at 50: as a Flow Crescendo comes out, every standing enemy within 10 m is marked, as an arrow would mark it. A mark's nodes are its Scout's, read from whoever laid it, so a teammate's hit on it gets Exposed's bonus. check green, parity identical. Not yet seen in a browser: each hop draws its own `stormChain` event, so the arc's view should show the fork, but nobody has looked.

**Learned**

Rising Tempo and Stormcaller feed each other: a Crescendo that marks a whole room makes every party hit on it fill the Scout's meter toward the next Crescendo. With Rising Tempo at 2x and a party of four that loop could run fast; `specs.markFlowGain` is the brake.

**Next**

The Assassin's tree (Deadeye, Venom Volley, Smoke Bomb, and its Crescendo); then Magic's three.

## 2026-11-08: Session 153, the Ranger's tree (the builds pass, Michael's A)

**What changed**

The Ranger's six and its Crescendo, numbers on the panel: at bow level 20 Deep Roots (Thornshot roots 2.5 s instead of 1.5) or Thicket (Bramble Rain's patch 1.5x as wide); at 30 Overgrowth (the patch lasts 8 s instead of 4) or Iron Jaws (Snare Trap holds 4 s instead of 2); at 40 Twin Snares (two traps wait at once, the newest old one kept) or Grasping Thorns (Thornshot roots every enemy but a boss, where it only slowed the shielded, heavies and elites). Wildwood at 50: as a Flow Crescendo comes out, a bramble patch twice Bramble Rain's width grows at the Ranger's feet (Thicket widens it too). A trap or an arrow already out keeps its Ranger's nodes even if they have since drawn another weapon (`hasStyleNode`, by the style that laid it, where `hasNode` asks the style held). The patch is one function now (`seedBrambles`). check green, parity identical. Not yet seen in a browser.

**Learned**

Grasping Thorns turns the Knight and the Brute into targets that stand still for a charged shot each, which is the strongest of the six against E1h's tier-3 rooms; if it is too much, `specs.treeThornRootS` and the root's 1.5 s are the panel's levers, or the node could root heavies for half.

**Next**

The Scout's tree (Marked, Storm Volley, Gale Step, and its Crescendo), then the Assassin's; then Magic's.

## 2026-11-08: Session 152, the Rogue's tree; Melee's trees done (the builds pass, Michael's A)

**What changed**

The Rogue's six and its Crescendo, numbers on the panel: at sword level 20 Long Shadow (Shadowstep reaches a target 4 m past the Charge instead of 2) or Knife Storm (Fan of Knives throws twelve instead of eight); at 30 Patient Blade (From the shadows waits 6 s instead of 3) or Honed Knives (each knife twice as hard); at 40 Deep Cut (the primed crit is 3x instead of 2x) or Vanishing Step (a Shadowstep primes From the shadows, which the Charge's own hit from behind then spends: a 2x Charge). Thousand Cuts at 50: as a Flow Crescendo comes out, the Rogue throws a Fan of Knives (with Knife Storm and Honed Knives if taken) and is primed. The priming is one function now (`primeShadow`), so a roll, a step and the Crescendo prime alike, with the same cue. All three Melee specializations have their trees. check 501 green, parity identical. Not yet seen in a browser.

**Learned**

A Vanishing Step's priming is spent by the Charge itself: the step primes, then the Charge's hit lands and `damageEnemy` spends it, so the Charge from behind crits 2x. That is a strong pick at 40 against Deep Cut's bigger but rarer crit, and the panel's `specs.shadowCritMult` tunes both.

**Next**

Ranged's trees, the Ranger's first (Thornshot, Bramble Rain, Snare Trap, and its Crescendo), then the Scout's and the Assassin's; then Magic's.

## 2026-11-08: Session 151, the Spellblade's tree (the builds pass, Michael's A)

**What changed**

The Spellblade's six and its Crescendo, on Session 150's frame, numbers on the panel: at sword level 20 Lingering Flame (Blazing Charge's trail lasts 5 s instead of 3) or Third Blade (three spectral blades instead of two); at 30 Wide Wake (the trail twice as wide) or Eye of the Storm (Blade Storm draws light enemies in from 9 m instead of 6); at 40 Searing Path (the trail burns twice as hard) or Keen Edges (each blade hits for 50% of a Whirlwind's hit instead of 30%). Blade Tempest at 50, Michael's own example on the question ("both trail and blades in one burst"): as a Flow Crescendo comes out, a 6 m trail of their element is laid through where they stand along their facing, and every standing enemy within the Whirlwind's reach plus the blades' band takes every blade's hit at once. `bladeCount(p)` is shared by the sim and `SpectralBladesView`, so a third blade is drawn where it hits. The trail nodes touch only a Spellblade's trail: the Sorcerer's Elemental Step keeps its own numbers. check 496 green, parity identical. Not yet seen in a browser.

**Learned**

Searing Path and Wide Wake multiply each other (twice as wide catches more, twice as hot hurts more), but they sit in different rows, so a Spellblade can take both and give up the blades' two; that is the trade the rows were meant to offer, a burning-ground Spellblade or a blade one.

**Next**

The Rogue's tree (Shadowstep, Fan of Knives, From the shadows, and its Crescendo), then the Ranger's.

## 2026-11-08: Session 150, specialization trees and the Paladin's (the builds pass, Michael's A)

**What changed**

Michael's A on the trees (control room, 8 Nov). A specialization's tree is `SpecInfo.tree` (three rows of two `TreeNode`s, opening at sword, bow or staff level 20, 30 and 40, `TREE_LEVELS`) and `SpecInfo.crescendo` (at 50). The picks are `SpecTree` (node ids by style) on `Loadout.tree` and `PlayerState.tree`; `treeProblem` is the one check, used by `readLoadout` (a node of that style's chosen specialization, one a row, its row opened by the style's level) and by the browser's save. They change only where specializations change (`HostSession` keeps the old ones elsewhere, as it does the specialization), and a new specialization drops the old one's picks. The Paladin's six, each strengthening one of its pieces, numbers on the panel (`specs.tree*`): at 20 Long Grudge (Shield Rush's taunt 5 s instead of 3) or Hallowed Ground (Consecrate's ring 1.5x as wide); at 30 Sanctuary (the ring lasts 10 s instead of 6) or Rallying Light (Bulwark's pulse reaches 7 m instead of 4); at 40 Oath of Mercy (the pulse heals twice as much) or Wide Rush (Shield Rush also taunts every enemy within 3 m of the one it hits). Judgement, the Crescendo at sword level 50: as a Flow Crescendo comes out, the Paladin consecrates where they stand and taunts every enemy inside the ring (`specCrescendo`, called in `stepPlayer` where the Crescendo spends the meter, so prediction draws the ring at once). On the Talents tab the tree's rows sit under the specialization, the cursor reaches them, F or A steps through a row's two and Q or X clears it, a shut row says its level, and the Crescendo's line closes the column. check 491 green, parity identical (no hero in the parity test has a tree), test:net green, `tests/spec-tree.e2e.ts` new and green (the rows, A and X, a shut row, a new specialization clearing the picks).

**Learned**

XP is the server's: the browser's profile takes it back from every snapshot (`syncFrom`), so a test that raises a style's level in the page has to save and come back for the hello to carry it; set in place, the next snapshot puts it back and the tree's rows shut again under the cursor. The Crescendo fires as the charged heavy comes out rather than as it lands, so Judgement's ring is laid even when the blow misses; it reads as the Paladin planting their feet, and the taunt still needs enemies in the ring.

**Next**

The Spellblade's tree (Blazing Charge, Blade Storm and the spectral blades, and its Crescendo), then the Rogue's; one a session. Specializations other than the Paladin show no tree rows yet.

## 2026-11-07: Session 149, the HUD names a specialization (the critic's bug)

**What changed**

The ability bar and the hero's title follow a specialization (the critic, 7 Nov). Two helpers in `specs.ts`, `heroTitle(p, style)` and `abilityTitle(p, style, slot)`, read `SPECS`' `name`, `q` and `e`; with no specialization in that style they give the slice's names (`STYLE_TITLES`, `ABILITY_NAMES`). `Hud.ts` uses them for the corner's title, the two slots' names and the level-up toast; `PartyUi.ts` for the party frame's line. A Druid at staff level 26 now reads "Druid · Level 26" over "Thorn Ring" and "Wild Growth" (checked in headless Chromium, `?play&dungeon` with the critic's save); a Knight with no specialization still reads "Knight", "Charge", "Whirlwind". The icons stay the base abilities'. A unit test covers the names; check 481 green, test:net passed. Client and display only: the fight and parity are untouched.

**Learned**

The hero screen lists specializations from `specsFor`, but the HUD and the party frame each kept their own copy of the style titles, so nothing a specialization named reached them. They now share `STYLE_TITLES` beside `SPECS`.

**Next**

Specializations have no icons of their own; if Michael wants them, that is art, not a bug. The builds pass's next slice still waits on his answer in decisions.md.

## 2026-11-07: Session 148, the Sorcerer's Elemental Step; the Sorcerer offered, specializations done (the builds pass)

**What changed**

Elemental Step (`elementalStep` in `specs.ts`, fired with the Blink in `stepAbility`): a Sorcerer's Blink leaves Blazing Charge's strip, its width, seconds and burn, from where they stood to where they landed, in their element. Michael's A on the Spellblade's trail settled this one too (the question named both), so it reuses Session 146's numbers rather than adding its own: it burns 15% of the Charge's damage a second, credited to the staff (`TrailGround.style`), and `TrailView` draws it. The `blink` event carries `trail`, for a low whoosh as it catches. With Sessions 144 and 145 the Sorcerer is whole, and it is offered from staff level 10, Fire, Frost, Earth or Air. All nine specializations are now built and choosable. Check 480 green, parity identical, test:net passed. Not yet seen in a browser.

**Learned**

Sharing the trail's numbers keeps the panel short, but a Blink's trail is about as long as a Charge's while the Sorcerer's other damage is ranged, so the two may want different burns once played; splitting `specs.blazingTrailDamage` in two is a one-line change if Michael asks.

**Next**

Specializations are done for this pass (trees, runes and states were left for later in Michael's A on the builds pass). The next slice of the builds pass needs Michael's word: what comes after specializations (decisions.md Pending, asked this session).

## 2026-11-07: Session 147, the Spellblade's spectral blades; the Spellblade offered (the builds pass, Michael's A)

**What changed**

Spectral blades (`spectralBlades` and `spectralBladeYaw` in `specs.ts`, stepped each tick of the Whirlwind's spin in `stepAbility`): `specs.spectralBlades` (2) swords circle a spinning Spellblade, evenly spaced, once round over the spin from where they face, in a band from the Whirlwind's reach to `specs.spectralBladeReach` (1 m) past it. Each blade hits every standing enemy its sweep crosses in that band once a spin, for `specs.spectralBladeDamage` (30%) of the Whirlwind's hit, so an enemy at the spin's edge takes 60% from the pair; one inside the reach is the Whirlwind's alone. The hits are kept in `abilityHitIds` (id times eight plus the blade), already on the wire, so no new state. `SpectralBladesView` draws them as ghostly swords in the Spellblade's element, placed by the sim's own `spectralBladeYaw`, fading in and out over the spin's ends. Three numbers on the panel. With Sessions 124, 125 and 146 the Spellblade is whole for this pass, and it is offered from sword level 10, Fire, Frost, Earth or Air: Melee's three are all built. Check 477 green, parity identical. Not yet seen in a browser.

**Learned**

Blade Storm pulls light enemies to 1.4 m, well inside the Whirlwind's 2.4 m reach, so the blades mostly find the heavier enemies Blade Storm leaves standing and light ones still being drawn in through the band. That suits the pair (the pull feeds the spin, the blades reach what it cannot move), but if the blades feel idle against skeleton packs, a smaller `specs.bladeStormRadius` leaves more in the band.

**Next**

The Sorcerer's Elemental Step: the Blink leaves a trail of its element by the same A (Blazing Charge's strip and numbers along the Blink's path), then the Sorcerer is offered and specializations are done for this pass.

## 2026-11-07: Session 146, the Spellblade's Blazing Charge (the builds pass, Michael's A)

**What changed**

Blazing Charge (`blazingTrail` and `stepTrails` in `specs.ts`, laid where the Charge dashes in `stepAbility`, stepped in `stepSim`): a Spellblade's dash leaves a strip `specs.blazingTrailWidth` (1 m) wide along its path, from where the dash began to where it stopped, lasting `specs.blazingTrailSeconds` (3 s) from its last tick; one a Spellblade, a new Charge's replacing their last (`SimState.trails`). Every standing enemy in it takes `specs.blazingTrailDamage` (15%) of the Charge's damage a second, dealt every `specs.blazingTrailTickMs` (500 ms) as damage over time, no flinch or poise, credited to the sword. The element only colours it, as Michael's A says: `TrailView` draws a flickering strip in the element's colour that fades over its last second. Prediction lays its own at once; only the server's burns. Four numbers on the panel. The Spellblade stays "soon" until its spectral blades are in. Check 475 green, parity identical. Not yet seen in a browser.

**Learned**

The Charge's damage is fixed into the trail as it is laid (`tickDamage`), so a talent rank bought mid-trail or a panel edit to the Charge does not change a strip already burning; the panel's trail numbers act on the next Charge.

**Next**

The spectral blades (two swords circling 1 m past the Whirlwind's reach, each hitting an enemy once a spin for 30%), then the Spellblade is offered; then the Sorcerer's Elemental Step, the Blink's trail by the same A, and the Sorcerer is offered.

## 2026-11-06: Session 145, the Sorcerer's Elemental Nova (the builds pass, Michael's A)

**What changed**

Elemental Nova (`novaElement` and `elementalNova` in `specs.ts`, applied to each hit where the frost ring fires in `stepAbility`, both sides): a Sorcerer's frost ring is a ring of their element, doing what Attunement's bolt does and freezing nothing. Fire hits `specs.novaFireDamage` (1.5) times as hard; Earth's poise is multiplied by `specs.attuneEarthPoise`, a stagger the sooner; Air throws what it reaches `specs.attuneAirKnockback` outward. A Frost Sorcerer's ring is the frost ring, freezing as ever. The `frostRing` event carries `element`, so the ring draws in the element's colour with sparks of it and sounds its own (a roaring whump, a deep thud, a rushing gust). One new number on the panel. With Session 144 the Sorcerer has two of its three pieces; it stays "soon" while its Elemental Step waits. Check 471 green, parity identical. Not yet seen in a browser.

**Learned**

The ring's poise of 1 times 2.5 still leaves a Skeleton Warrior (6 poise) standing, so an Earth Nova softens a pack for the next hit rather than staggering it outright; if Michael wants the ring itself to stagger, the panel's `specs.attuneEarthPoise` at 6 does it, for the bolts too.

**Next**

The Sorcerer's Elemental Step and the Spellblade's Blazing Charge trail and spectral blades wait on "The Spellblade's trail and blades" (decisions.md Pending, A recommended); once answered, both are a session each and then offered. Nothing else in the current section is ready for the builder.

## 2026-11-06: Session 144, the Sorcerer's Attunement (the builds pass, Michael's A)

**What changed**

Magic's third specialization, as data and its signature, not yet offered (`built: false`). The Sorcerer (`SPECS` in `specs.ts`): Fire, Frost, Earth or Air, Elemental Nova for the frost ring, Elemental Step for the Blink, from the combat builds page. Its signature, Attunement (`attuneHit` and `attuneAfter`, read where a projectile lands in `hitWithProjectile`, whose hit is now built as a `HitSpec` first so the element can reshape it): a Sorcerer's staff bolt takes their element. Fire bursts, every other standing enemy within `specs.attuneFireRadius` (2 m) taking `specs.attuneFireDamage` (35%) of the bolt; Frost slows `specs.attuneChillS` (2.5 s) and counts on the enemy (`EnemyState.attuneChill`), and the `specs.attuneFreezeHits`th (third) bolt on a still-Chilled enemy freezes it `specs.attuneFreezeS` (1.2 s), a Shatter setup either way; Earth multiplies the bolt's poise by `specs.attuneEarthPoise` (2.5), so a few bolts stagger; Air pushes at least `specs.attuneAirKnockback` (1.2 m) and arcs on to the nearest enemy within `specs.attuneAirRange` (5 m) for `specs.attuneAirDamage` (40%). An `attune` event draws each in the element's colour (Fire's ring, Air's arc) with a sound of its own. All nine numbers on the panel. The Sorcerer stays "soon" while its Elemental Step waits on the Spellblade's trail question. Check 468 green, parity identical. Not yet seen in a browser.

**Learned**

The Sorcerer was not wholly blocked: only its Blink trail is the open question, so its signature and its Nova can go in ahead of the answer, as the Spellblade's Blade Storm did. Attunement touches only the bolts, not the finisher's burst; the builds page says "orbs", and the burst is worth a look once the states pass gives each element a state.

**Next**

Elemental Nova (the Sorcerer's frost ring becomes a ring of their element, doing what Attunement's bolt does), then the Sorcerer and the Spellblade wait only on "The Spellblade's trail and blades" (decisions.md Pending, A recommended).

## 2026-11-06: Session 143, the Druid's Wild Growth; the Druid offered (the builds pass, Michael's A)

**What changed**

Wild Growth (`wildGrowth` and `stepGroves` in `specs.ts`, fired where the Blink goes in `stepAbility`): where a Druid stood as they Blink, a grove `specs.groveRadius` (2.5 m) across grows for `specs.groveSeconds` (4 s), one a Druid, a new one replacing their last (`SimState.groves`). Every standing ally inside, a friend, a henchman or the Druid, heals `specs.groveHealPerS` (3%) of their health a second, never past full; overlapping groves heal once, and a downed hero is not raised. The heal is stepped in `stepSim`, so prediction draws the grove at once but never heals. The Blink still goes and the next bolt still crits; the `blink` event carries `grove`, so leaves spring up where the Druid stood with a soft rustle, and the grove draws as Consecrate's ring in the Druid's element. All three numbers on the panel; at 0 seconds the Blink grows nothing. With Sessions 141 and 142 the Druid is whole for this pass, and it is offered from staff level 10, Nature or Earth. Check 462 green, parity identical. Not yet seen in a browser.

**Learned**

Four heroes' worth of rings, patches, traps and groves now each have their own `ConsecrateView` pool of four; if a fifth ground effect comes, one pooled view with a kind per ring would be tidier than a fifth copy.

**Next**

Magic has two of three; the Sorcerer and the Spellblade both wait on "The Spellblade's trail and blades" (decisions.md Pending, A recommended), since the Sorcerer's Elemental Step trail is the same question. With that unanswered, nothing else in the builds pass is ready.

## 2026-11-06: Session 142, the Druid's Thorn Ring (the builds pass, Michael's A)

**What changed**

Thorn Ring (`isThornRing` and `thornRing` in `specs.ts`, read where the frost ring fires in `stepAbility`, beside Session 139's Curse Ring): a Druid's frost ring is thorns. It still hits for its damage; every light enemy it reaches is rooted for `specs.thornRingRootS` (2 s) and a heavier one slowed as long, and nothing is frozen, so it sets up no Shatter. The `frostRing` event carries `thorns`, so the ring draws green and bark-brown with leaves and sounds a woody crack. On the panel; at 0 the Druid's ring is the frost ring again. Check 458 green, parity identical, test:net passed. Not yet seen in a browser.

**Learned**

Both reshaped rings trade the freeze for their own state, so a party with a Warlock or a Druid loses the staff's Shatter setup; worth asking about once the states pass comes.

**Next**

Wild Growth (the Blink leaves a healing grove for 4 s), then the Druid is offered. The Sorcerer and the Spellblade once the trail is answered.

## 2026-11-06: Session 141, the Druid's Bloom (the builds pass, Michael's A)

**What changed**

Magic's second specialization, as data and its signature, not yet offered (`built: false`). The Druid (`SPECS` in `specs.ts`): Nature or Earth, Thorn Ring for the frost ring, Wild Growth for the Blink, from the combat builds page. Its signature, Bloom (`isBloomBolt`, `bloomHeal` and `bloomRoot`, read in `stepProjectiles` and `hitWithProjectile`): a Druid's staff bolt heals every standing ally it flies through (a friend or a henchman, never the Druid) `specs.bloomHeal` (4%) of their own health, once a bolt (`ProjectileState.healedIds`), and flies on to its enemy; while the Druid is at Flow tier `specs.bloomRootTier` (II) or above, a bolt that lands roots a light enemy for `specs.bloomRootS` (1 s), as a Thornshot does. A heal raises leaf-green motes and a soft chime for the Druid and whoever it healed. All three numbers on the panel. Check 456 green, parity identical, test:net passed. Not yet seen in a browser.

**Learned**

The friend-shaped hit test hostile arrows use (`segmentHitsCapsule`) serves a friendly bolt as well; checking allies before enemies means a bolt that stops on its enemy still heals the friend in front of it on that tick.

**Next**

Thorn Ring (the frost ring roots) and Wild Growth (the Blink leaves a healing grove for 4 s), then the Druid is offered. The Sorcerer and the Spellblade once the trail is answered.

## 2026-11-06: Session 140, the Warlock's Shadow Swap; the Warlock offered (the builds pass, Michael's A)

**What changed**

Shadow Swap (`shadowSwap` in `specs.ts`, tried first where the Blink fires in `stepAbility`): a Warlock who Blinks with an enemy targeted (the soft target or the lock, as the Blink starts), no further than the Blink's own reach plus `specs.swapReach` (1 m) and on the same level, trades places with it; the enemy is turned about, the Warlock faces it, and the next bolt still crits as after any Blink. A boss is too heavy to move, and with no target, or one too far, the Blink goes as ever. Both sides step it, so prediction swaps at once. The `blink` event carries `swap`, so the shimmer at both ends gets a hollow thud. On the panel; below 0 the Warlock never swaps. With Sessions 138 and 139 the Warlock is whole for this pass, and it is offered from staff level 10, Shadow alone. Check 453 green, parity identical, test:net passed. Not yet seen in a browser.

**Learned**

The staff's Blink unlocks with the staff's level, so a test hero needs staff XP before its second ability does anything; the press is simply dropped otherwise.

**Next**

The Druid (Nature or Earth): Bloom (orbs heal allies they pass and root at Flow II and up), Thorn Ring and Wild Growth. The Sorcerer and the Spellblade once the trail is answered.

## 2026-11-06: Session 139, the Warlock's Curse Ring (the builds pass, Michael's A)

**What changed**

Curse Ring (`isCurseRing` and `curseRing` in `specs.ts`, read where the frost ring fires in `stepAbility`): a Warlock's frost ring is the same ring in shadow. It still hits for its damage, and every enemy it reaches is hexed for `specs.curseRingHexS` (6 s, against an orb's 4), past a Shieldbearer's front too; it freezes nothing, since it is shadow and not frost, so it sets up no Shatter. An orb landing later never cuts a ring's longer hex short. The `frostRing` event carries `curse`, so the ring draws violet with dark motes and sounds a deep groan in place of the frost's crack. On the panel; at 0 the Warlock's ring is the frost ring again. Check 450 green, parity identical, test:net passed. Not yet seen in a browser.

**Learned**

Every staff hit already hexed through `damageEnemy`, so the ring hexed before this session; what made it the Curse Ring was trading the freeze for a longer hex. Losing the freeze means a Warlock's ring no longer sets up a friend's Shatter, a trade worth watching in play.

**Next**

Shadow Swap (the Blink swaps places with the targeted enemy), then the Warlock is offered. Then the Druid; the Sorcerer and the Spellblade once the trail is answered.

## 2026-11-06: Session 138, the Warlock's Hex (the builds pass, Michael's A)

**What changed**

Magic's first specialization, as data and its signature, not yet offered (`built: false`, so the staff's Talents row shows it as soon). The Warlock (`SPECS` in `specs.ts`): Shadow, Curse Ring for the frost ring, Shadow Swap for the Blink, from the combat builds page. Its signature, Hex (`hexedMult` and `warlockHex`, read in `damageEnemy`): every staff hit a Warlock lands hexes its enemy (`EnemyState.hex`) for `specs.hexSeconds` (4 s), after the hit's own damage; everyone's hits on a hexed enemy, a friend's sword or a henchman's included, deal `specs.hexDamageBonus` (10%) more, and the Warlock's own staff hits on it heal them `specs.hexDrain` (10%) of the damage, never past full health. A tick of damage over time neither gains nor drains. A fresh hex puts a violet wisp over the enemy and, for the Warlock alone, a low murmur. All three numbers on the panel. Check 447 green, parity identical, test:net passed. Not yet seen in a browser.

**Learned**

The Sorcerer's Elemental Step ("Blink leaves a trail of your element") is the same open question as the Spellblade's Blazing Charge trail, so Magic starts with the Warlock, whose three pieces need no answer; whatever Michael picks for the Spellblade's trail will do for the Sorcerer's too.

**Next**

Curse Ring (the frost ring hexes everything inside) and Shadow Swap (the Blink swaps places with the targeted enemy), then the Warlock is offered. Then the Druid; the Sorcerer and the Spellblade once the trail is answered.

## 2026-11-06: Session 137, the Assassin's Venom Volley; the Assassin offered (the builds pass, Michael's A)

**What changed**

Venom Volley (`venomVolley` and `stepVenom` in `specs.ts`): each Volley arrow an Assassin lands adds a stack of poison to its enemy (`EnemyState.venom`), up to `specs.venomMaxStacks` (5), and keeps it going `specs.venomSeconds` (4 s) from the newest arrow; every `specs.venomTickMs` (500 ms) it deals `specs.venomDamage` (2) a stack as damage over time (no hitstop, flinch or poise, as a bleed's), its XP to the bow. A fresh stack keeps the poison's beat, so it never brings a tick early. Five stacks are 20 a second, about a Volley arrow's worth every half second. A `venom` event plays a few green drops (more as it builds) and, for the Assassin alone, a short wet hiss. All four numbers on the panel. The Assassin is now offered from bow level 10, Shadow or Nature, so Ranged's three are whole. Check 444 green, parity identical, test:net passed. Not yet seen in a browser.

**Learned**

The bleed counts its ticks down from a timer; the poison keeps a sim time for its next tick instead, so stacking and refreshing are one assignment and a hitstop only delays a tick, never loses it.

**Next**

The Spellblade's trail and blades once answered (decisions.md Pending, A recommended); then Magic's three, the Sorcerer, Warlock and Druid, one a session.

## 2026-11-06: Session 136, the Assassin's Smoke Bomb (the builds pass, Michael's A)

**What changed**

Smoke Bomb (`smokeBomb` and `isHidden` in `specs.ts`, fired with the Disengage): as an Assassin's Disengage fires, a dark cloud bursts where they stood and they vanish for `specs.smokeSeconds` (2 s, on the panel; `PlayerState.hiddenUntil`): `nearestTarget` passes them by, so every enemy turns to whoever else stands, and stops if no one does. A strike already swinging and the Assassin's own hits still land. A soft pop and a long hiss play for it. Assassin still not offered. Check 439 green, test:net passed. Not yet seen in a browser.

**Learned**

Taking the hero out of `nearestTarget` is all a vanish needs: tokens, chases and archers' aim all start from it, so nothing else in the brains changed.

**Next**

Venom Volley (the Volley leaves stacking poison), which wants a poison of its own beside the bleed; then the Assassin is offered and Ranged is whole. The Spellblade's trail and blades once answered.

## 2026-11-06: Session 135, the Assassin's Deadeye (the builds pass, Michael's A)

**What changed**

The Assassin as data, not yet offered (`built: false`): Shadow or Nature, Venom Volley for the Volley, Smoke Bomb for the Disengage, from the combat builds page. Its signature, Deadeye (`deadeye` in `specs.ts`, read in `hitWithProjectile`): an Assassin's charged shot, which already pierces, that strikes an enemy in the back (flying within `specs.deadeyeBackDeg`, 60 degrees, of the way it faces) deals `specs.deadeyeCritMult` (2x) and shows as a crit; from the front, or a quick shot, it is a plain hit. Both on the panel. Check 437 green. Not yet seen in a browser.

**Learned**

The page says "backs and heads"; Hearthgate's enemies have no head zone yet, so only the back counts. Heads would want a hit height per kind, worth asking for once a player has felt the backs.

**Next**

Venom Volley (stacking poison) and Smoke Bomb (the Disengage drops smoke and the Assassin vanishes 2 s), then the Assassin is offered and Ranged is whole. The Spellblade's trail and blades once answered.

## 2026-11-06: Session 134, the Scout's Gale Step; the Scout offered (the builds pass, Michael's A)

**What changed**

Gale Step (`galeStep` and `galeReady` in `specs.ts`, read in `stepPlayer`): as a Scout's Disengage fires, a second press of the same key stays open until the backflip ends and `specs.galeWindowS` (1.2 s) after (`PlayerState.galeUntil`); pressed then, it is a full roll (`startDodge` with `free`), its i-frames and distance a roll's even with no direction held, and spends no dodge charge. A rising gust plays for it. Stepped in `stepPlayer`, so prediction rolls at once. With Sessions 132 and 133 the Scout is whole for this pass and offered on the Talents tab from bow level 10, Air alone, beside the Ranger. Check 435 green, test:net passed. Not yet seen in a browser.

**Learned**

Ability presses are edges on the command, so a held key cannot roll the second step by itself; the window opens only as the Disengage fires, so a press during its windup never counts.

**Next**

The Assassin (Shadow or Nature): Deadeye (a fully charged shot pierces and crits from behind), Venom Volley (the Volley leaves stacking poison), Smoke Bomb (the Disengage drops smoke and the Assassin vanishes 2 s). The Spellblade's trail and blades once answered.

## 2026-11-06: Session 133, the Scout's Storm Volley (the builds pass, Michael's A)

**What changed**

Storm Volley (`stormChain` in `specs.ts`, called as a Volley arrow lands in `hitWithProjectile`): each Volley arrow a Scout lands arcs lightning on to the nearest other enemy within `specs.stormChainRange` (5 m) that arrow has not already hit, for `specs.stormChainDamage` (half) of its damage, at once, as a bow hit (XP, Marked's bonus and the shield check as any hit). A `stormChain` event draws a pale crackle of sparks along the jump and plays a short electric snap. Both numbers on the panel. Scout still not offered. Check 432 green. Not yet seen in a browser.

**Learned**

The staff's chain-bolt perk sends a second, homing projectile; the page's "chain lightning" reads better instant, so the arc is a hit at once with a drawn line, and nothing new flies.

**Next**

Gale Step (Disengage twice in a row, the second a full dodge), then the Scout is offered; then the Assassin. The Spellblade's trail and blades once answered.

## 2026-11-06: Session 132, the Scout's Marked (the builds pass, Michael's A)

**What changed**

The Scout as data, not yet offered (`built: false`): Air, Storm Volley for the Volley, Gale Step for the Disengage, from the combat builds page. Its signature, Marked (`scoutMark` and `markedMult` in `specs.ts`): every arrow a Scout lands marks its enemy (`EnemyState.scoutMark`) for `specs.markSeconds` (4 s), after the arrow's own damage; any party hit on a marked enemy, the Scout's own and a henchman's included, deals `specs.markDamageBonus` (10%) more and gives the Scout `specs.markFlowGain` (3) Flow. A bleed's tick neither gains nor pays. A fresh mark plays a high ping for the Scout alone. All three numbers on the panel. Check 430 green, test:net passed. Not yet seen in a browser.

**Learned**

The Detonate setup already "marks" with the Volley (`detonateUntil`); the Scout's mark is kept apart, its own field, so a Scout's quick shots do not start setting up Detonate and the combo stays a Volley's.

**Next**

Storm Volley (Volley arrows chain lightning to one more enemy) and Gale Step (Disengage twice in a row, the second a full dodge), then the Scout is offered; then the Assassin. A mark's own look over the enemy is polish. The Spellblade's trail and blades once answered.

## 2026-11-06: Session 131, the Ranger's Snare Trap; the Ranger offered (the builds pass, Michael's A)

**What changed**

Snare Trap (`snareTrap` in `specs.ts`, fired with the Disengage before the backflip moves the hero): where a Ranger stood as they leapt away, a trap `specs.snareRadius` (1 m) across waits `specs.snareSeconds` (12 s), one a Ranger. The first enemy to step in springs it (`stepSnares`, before the enemy step): a light one is rooted for `specs.snareRootS` (2 s), a heavier one slowed as long, with the `rooted` creak, and the trap is spent. Traps are `SimState.snares`, absent in the slice, drawn by a third ring view in the Ranger's element. With Sessions 129 and 130 the Ranger is whole for this pass, so it is offered on the Talents tab from bow level 10 (`built: true`), Nature or Earth; the server takes it and refuses any other element. Check 427 green, test:net passed. Not yet seen in a browser.

**Learned**

Thornshot, Bramble Rain and the trap all land as one effect, a root that stops the walk but not the swing, so the Ranger's whole kit is one new enemy field (`rootUntil`) and three ways to set it; the later trees (Pinned prey, Overgrowth) can read the same field.

**Next**

The Scout (Air): Marked (shots mark; party hits on a marked enemy deal more and fill the Scout's Flow), Storm Volley (Volley arrows chain lightning to one more enemy), Gale Step (Disengage twice in a row). Then the Assassin. The Spellblade's trail and blades once answered.

## 2026-11-06: Session 130, the Ranger's Bramble Rain (the builds pass, Michael's A)

**What changed**

Bramble Rain (`brambleRain` in `specs.ts`, fired with the Volley in `abilities.ts`): as a Ranger's Volley looses, a patch of brambles takes root `specs.brambleRange` (6 m) ahead, short of a wall, `specs.brambleRadius` (2.5 m) across, for `specs.brambleSeconds` (4 s); one a Ranger, a new Volley moving it. Each tick (`stepBrambles`, before the enemy step) a light enemy standing in it is rooted and a heavier one slowed, letting go a tenth of a second after it steps out. The patches are `SimState.brambles`, absent in the slice; prediction seeds its own at once and the snapshot's copy replaces it. Drawn by a second `ConsecrateView`, tinted by the Ranger's element (Nature green, Earth brown). All three numbers on the panel. Ranger still not offered. Check 423 green, test:net passed. Not yet seen in a browser.

**Learned**

The page says the Volley "seeds brambles", not where; a patch ahead of the Ranger, where the Volley's spread is widest, reads as the arrows planting it and needs no per-arrow ground hit.

**Next**

Snare Trap (the Disengage leaves a trap where the Ranger stood), then the Ranger is offered; then the Scout and the Assassin. The Spellblade's trail and blades once answered.

## 2026-11-06: Session 129, the Ranger's Thornshot (the builds pass, Michael's A)

**What changed**

Ranged's first specialization, as data and its signature, not yet offered (`built: false`, so the bow's Talents row shows the Ranger as soon). The Ranger (`SPECS` in `specs.ts`): Nature or Earth, Bramble Rain for the Volley, Snare Trap for the Disengage, from the combat builds page. Thornshot (`thornshot`, called as an arrow lands in `hitWithProjectile`): a Ranger's charged shot roots a light enemy (the roles Blade Storm draws) for `specs.thornRootS` (1.5 s) and slows a heavier one (`slowTime`) for `specs.thornSlowS` (1.5 s), both on the panel. A root is `EnemyState.rootUntil`, the server's alone: `stepEnemies` stops the walk, so the enemy still turns and strikes, and knockback still moves it. A `rooted` event plays a woody creak. The Spellblade still waits on `decisions.md`, so this went ahead to Ranged as the Next lines said. Check 419 green. Not yet seen in a browser.

**Learned**

A root that stops only the walk is a lighter thing than the frost ring's freeze (no thinking at all), which is what the page's "control" role wants: a rooted archer still shoots, a rooted Skeleton still swings at whoever stands close.

**Next**

Bramble Rain (the Volley's arrows seed brambles that root) and Snare Trap (the Disengage leaves a trap), then the Ranger is offered; then the Scout and the Assassin. The Spellblade's trail and blades once answered.

## 2026-11-06: Session 128, the Rogue's From the shadows; the Rogue offered (the builds pass, Michael's A)

**What changed**

The Rogue's signature, and with it the Rogue is offered on the Talents tab from sword level 10 (`built: true`), with its two elements, Shadow or Nature, which colour the sword's trail. From the shadows (`shadowPass` and `shadowStrike` in `specs.ts`): each tick of a Rogue's roll that overlaps a standing enemy's body primes them (`PlayerState.shadowUntil`, `specs.shadowWindowS` 3 s); their next hit on anything, not a bleed's tick, spends it to deal `specs.shadowCritMult` (2x), shows as a crit and counts as from behind, so a Shieldbearer's or Knight's front shield does not take it. A `shadowPrimed` event plays a soft hush for the Rogue alone. Both numbers on the panel. Check 416 green, test:net passed. Not yet seen in a browser.

**Learned**

"A crit from behind" is two things on our side: the damage and the shield check. Taking it as both makes the Rogue the Shieldbearer's answer from the front, which fits the roles page (a flank or backstab beats a shield) without a turn of the body.

**Next**

The Spellblade's Blazing Charge trail and spectral blades, once Michael answers in `decisions.md`; then Melee is whole and the next style's three (Ranged: Ranger, Scout, Assassin) follow. A knife's own look for Fan of Knives is polish.

## 2026-11-06: Session 127, the Rogue's Fan of Knives (the builds pass, Michael's A)

**What changed**

Fan of Knives (`fanOfKnives` in `specs.ts`, fired with the Whirlwind in `abilities.ts`): as a Rogue's spin starts it throws `specs.fanKnives` (8) knives evenly round, each `specs.fanKnifeDamage` (1.5) of a spin tick's hit, as single-pierce arrows that fly the bow's speed and range; the spin itself is unchanged. Both numbers on the panel. Fired with the ability, so the browser throws its own at once as it does a Volley's. The knives are drawn as arrows for now. Rogue still not offered. Check 413 green, test:net passed. Not yet seen in a browser.

**Learned**

The page says only "throws knives in a circle", so whether they replace the spin was a choice: kept the spin, since a Rogue who loses the Whirlwind's close damage would hit less up close than a plain sword. The panel's `fanKnives` at 0 makes it the spin alone if play says otherwise.

**Next**

From the shadows (dodging through an enemy makes the next hit a crit from behind), then the Rogue is offered; a knife's own look after that. The Spellblade's trail and blades wait on `decisions.md`.

## 2026-11-06: Session 126, the Rogue's Shadowstep (the builds pass, Michael's A)

**What changed**

The Rogue's first piece, not yet offered (`built: false`). Shadowstep (`shadowstep` in `specs.ts`, on the Charge's first active tick in `stepAbility`): a Rogue whose Charge has a target within the Charge's length plus `specs.shadowstepReach` (2 m, on the panel) steps to its far side, opposite where it faces and short of any wall (a sphere cast from the enemy), turns to it, and the Charge lands there as its usual hit, now from behind, so a Shieldbearer's front arc no longer takes it. Nothing in reach, and it is the plain dash. A `shadowstep` event carries where it left and where it stands; the browser plays a short falling whoosh for it. Check 411 green, test:net passed. Not yet seen in a browser.

**Learned**

The Charge already chooses its target at the start (`attackTarget`, the soft target or the lock), so the step needs no new aim; prediction steps it against the last snapshot's enemy, and a target that turned since is corrected with the next snapshot, as a Charge that met a moved enemy already was.

**Next**

Fan of Knives (the Rogue's Whirlwind throws knives in a circle) and From the shadows (dodging through an enemy makes the next hit a crit from behind), then the Rogue is offered. The Spellblade's trail and blades wait on `decisions.md`.

## 2026-11-06: Session 125, the Spellblade's element (the builds pass, Michael's A)

**What changed**

A specialization now carries the elements it may be (`SpecInfo.elements`, the first its own): the Spellblade Fire, Frost, Earth or Air, the Rogue Shadow or Nature, the Paladin Holy. The choice rides as `Loadout.elements` and `PlayerState.elements`, one a style; `readLoadout` refuses an element without a specialization that offers it (`elementProblem`), `HostSession` keeps the old ones where specializations are shut, and `elementFor` reads a hero's (a stale one reads as the specialization's first). The sword trail takes it, so a Frost Spellblade's blade streaks pale blue. The Talents tab's specialization row shows a row of element buttons, each edged in its colour, under a specialization with a choice; F or A on the row now steps through every specialization and element in turn, so the keyboard and pad reach all of them. The Spellblade is still `built: false`, so none of it is offered yet. Check 409 green, test:net passed. Not yet seen in a browser.

Blazing Charge's trail and the spectral blades have one line each on the builds page and no numbers, so what they do is asked in `decisions.md` Pending (A recommended: both deal damage now, coloured by the element; the numbers on the panel).

**Learned**

Stepping a single key through (specialization, element) pairs keeps the hero screen to F and Q; with the Sorcerer's four elements to come the same cycle covers it with no new binding.

**Next**

Blazing Charge and the spectral blades once Michael answers, then the Spellblade is offered. Until then, the Rogue (Shadowstep, Fan of Knives, From the shadows), whose three lines say enough to build.

## 2026-11-06: Session 124, the Spellblade's Blade Storm, first part (the builds pass, Michael's A)

**What changed**

The Spellblade's first piece, not yet offered on the hero screen (`built: false`, so `readLoadout` still refuses it). Blade Storm (`bladeStorm` in `specs.ts`, every tick of a Spellblade's Whirlwind spin): light enemies (fodder, archer, caster, leader and charger roles) within `specs.bladeStormRadius` (6 m) are drawn toward the hero at `specs.bladeStormPull` (4 m/s), set as their knockback so the enemy step slides them along walls, and let go `specs.bladeStormHold` (1.4 m) out so the spin's edge still finds them; Shieldbearers, Brutes, Knights and bosses stand their ground. The Spellblade and Rogue now carry their signatures in `SPECS` for the hero screen. Check 406 green, test:net passed.

**Learned**

A knockback set each tick is a velocity, not a push: the guard's shove multiplies by the friction because it is one impulse that decays, a steady draw must not, or it runs at forty metres a second.

**Next**

The rest of the Spellblade before it is offered: its element chosen from Fire, Frost, Earth or Air (the hero screen and `Specs` need a place for it), Blazing Charge's trail and the spectral blades on the spin. What the trail does and what an extra blade hits for are not on the page; if they need a call, ask in decisions.md.

## 2026-11-06: Session 123, the Paladin's Bulwark (the builds pass, Michael's A; the Paladin built)

**What changed**

Bulwark, the Paladin's signature, from the combat builds page Michael kept. A Paladin's raised guard holds against a heavy hit (`guardHoldsHeavy`, `specs.bulwarkHolds`): it takes the heavy's chip (`guard.heavyBlockDamageFrac`), is shoved like a light block and stays up, where anyone else is broken and stumbles. A Paladin's perfect parry pulses light (`holyPulse`, called from `parry`): every standing hero within `specs.bulwarkRadius` (4 m), the Paladin too, heals `specs.bulwarkHeal` (6%) of their own health, with a `holyPulse` event for a rising chord. The hero screen's specialization row now shows the signature over the two abilities. With Session 121's Shield Rush and 122's Consecrate, the Paladin is whole for this pass (its tree at 20, 30, 40 and the Crescendo wait, as Michael's A says). Check 404 green, test:net passed. Not yet seen in a browser.

**Learned**

The champion constellation already has a slotted perk named Bulwark (less chip on a block); the two stack and read alike on screen. Worth a rename of one when the trees come. The parry heal includes the Paladin: the page says "allies", and a tank who heals everyone but themselves on a perfect parry felt like a trap; the panel's numbers make it easy to change.

**Next**

The Spellblade: its element chosen from Fire, Frost, Earth or Air, Blazing Charge, Blade Storm and spectral blades. Then the Rogue.

## 2026-11-06: Session 122, the Paladin's Consecrate (the builds pass, Michael's A)

**What changed**

A Paladin's Whirlwind now leaves a holy ring where the spin ends (`consecrate` in `specs.ts`, called from `stepAbility` as the spin's active time runs out): `specs.consecrateRadius` 3 m, `specs.consecrateSeconds` 6, one a Paladin (a new spin moves it). Every hero standing in a live ring takes `specs.consecrateDamageTaken` (0.85) of a hit, applied in `hurtHero` beside `damageTakenMult`, before the guard; the design page's "allies inside take 15% less" includes the Paladin. The rings ride as an optional `SimState.consecrated` (with `y`, so a ramp's ring sits on the ramp) and leave the state once faded (`fadeConsecrated` in `stepSim`), so the arena and the parity hashes never see them. `client/src/render/ConsecrateView.ts` draws up to four as a gold edge and a faint wash, built once, breathing, fading over the last second. All three numbers on the panel. Check 400 green, test:net passed. Not yet seen in a browser.

**Learned**

The spin's end is the one tick both prediction and the server agree on without a new field: `t0 < windup + active <= t`. A ring prediction places is thrown away with the next snapshot and the server's drawn instead, so nothing doubles.

**Next**

Bulwark, the Paladin's signature (the guard holds against heavy hits; a perfect parry heals allies within 4 m). Then the Spellblade.

## 2026-11-06: Session 121, specializations and the Paladin's Shield Rush (the builds pass, Michael's A)

**What changed**

The first slice of the builds pass, to Michael's A (specializations first, one style a session, Melee's Paladin, Spellblade and Rogue first). `shared/src/sim/specs.ts` holds the nine-to-be as data (`SPECS`: style, element, the two reshaped abilities, built or not; Melee's three today, from the combat builds page Michael kept on 28 Oct) and the checks. A hero's specializations ride as `Loadout.spec` and `PlayerState.spec`, one a style; `readLoadout` refuses one that is not its style's, not built, or below that style's level 10 (`specs.level`), and `HostSession` keeps the old ones anywhere slotted perks are shut (village, a reached rest room, the antechamber are open). The Paladin's Shield Rush: a Charge that lands taunts the enemy it hit for `specs.tauntSeconds` (3), so `nearestTarget` hands every brain the Paladin while it lasts, nearer friends or not; a downed Paladin lets go. The hero screen's Talents tab has a Specialization row under each kind's board (Paladin choosable, Spellblade and Rogue shown as soon; F or A steps through, Q or X takes it off, 48 px buttons), locked with a note where it cannot change. A Paladin's sword trail is holy gold, and a taunt rings a bell. Nothing the parity test sends carries a spec, so the hashes are untouched. Check 398 green, test:net passed. Not yet seen in a browser.

**Learned**

The Charge stops at the first enemy it meets, so "taunts every enemy it hits" is one enemy a Rush; the design page's wording fits Whirlwind better, but its Q is Charge. Taunt state lives on the enemy and only the server steps enemies, so prediction needs nothing.

**Next**

The Paladin's Consecrate (Whirlwind leaves a holy ring; allies inside take less damage), then Bulwark, the signature (the guard holds against heavy hits; a perfect parry heals allies near). Then the Spellblade.

## 2026-11-06: Session 120, the builds pass asked

**What changed**

Docs only. Nothing in the current section was the builder's: G5 and E1a to E1h are built, E1i waits on Michael's call once the Crypt has been played, and the late-deaths item needs a real machine's frame rate. The one open **(design)** item whose condition is met, the builds pass (Phase 2's carry-overs, "to be cut into items once the feel pass has been played"), had never been asked, so it is now in `decisions.md` Pending: specializations first (A, recommended), elements and the first three states first (B), the rest of the weapon roster first (C), or not yet (D).

**Learned**

Elements and states lean on each other (an element is what leaves a state), so the order of the builds pass is really the order of its two loops; the roster is the only part that needs no new design.

**Next**

Build to Michael's answer. Until then the builder has no item; E1i still waits on a play of the Crypt.

## 2026-11-05: Session 119, the treasure room's guard (G5's C, Michael's B, finished)

**What changed**

The rest of G5's C, B: the "elite pack (a mini-boss's numbers, smaller)" guarding a treasure room's chest. With this, G5's C is built.
- **When it rises** (`wakeTreasureGuards`, `sim/floorRun.ts`). Once the room's portcullis is up, the first standing player (not a henchman) to step a metre past the doorway wakes it, once a floor (`SimState.floor.guarded`). Before the key room falls, or from the hall, nothing stirs, so pressing on past the open gate costs nothing.
- **What rises.** A crowned elite a step in front of the chest, facing the door. It is the mini-boss's kind for the floor's tier (a Barrow Knight from `miniboss.knightFromTier`, a Bone Brute below), with a name and `miniboss.guardHealthMult` (1.75) its health against the mini-boss's 3. `miniboss.guardPack` (2) Skeleton Warriors stand across the room halfway to the door. All three numbers and the switch (`miniboss.treasureGuard`) are on the panel.
- **Its own, not a room's.** Each guard carries `EnemyState.guard` (the room's id, optional, so the wire packs it as an extra and the arena never sees it). A fight room's count ignores it, so a guard that follows the party into the next fight never holds that room shut or brings its reinforcements early. A Haunted guard that will still rise is kept when the next fight clears the corpses.
- **Seen.** The elite wears the mini-boss's crown but has no boss bar, so it keeps its own health bar over its head (`EnemyView`).

**Learned**

Tying the guard to the gate and the player's step, not to the run's phases, kept it out of the fight-room machinery entirely: no shut doors, no banner, no `f.room` for a room that is not a piece. The cost is that nothing tells the party the guard is "theirs" to finish; they can walk away mid-fight and it follows.

`secrets.test.ts` (+2): nothing rises from the hall or before the key room falls; stepped into, the elite and two grunts rise once, inside the room, the elite named, by the chest, at 1.75 times its kind's health; a fight room with only guards alive clears; with the switch off nothing rises. check 391, parity identical, test:net passed, the client builds. Not yet seen in a browser.

**Next**

G5's C is done. Nothing else in E1 is the builder's: E1i waits on Michael's call once the Crypt has been played, and the late-deaths item needs a real machine. A browser look at a crack, a treasure room, its guard and their chests is the first thing a play should check.

## 2026-11-05: Session 118, treasure rooms behind a portcullis, first part (G5's C, Michael's B)

**What changed**

The second of G5's C, in Michael's order. This is a tested first part: the room, its gate and its chest. The elite guard is still to come.
- **Where** (`treasureFor`, `level/secrets.ts`). It is a side room one cell wide and two deep (6 x 12 m) off a hall on the main way, from the entrance to the exit by the generator's links (`mainWay`). The hall needs a fight room still ahead of it. At most one a floor. Like the secrets, the room takes a walled-up doorway whose room is clear of every piece and secret and inside the floor's bounding box. Only junctions have a spare doorway on the main way, so over 100 floor-1 seeds of 24 pieces there are 27, 15 off tees and 12 off crossings.
- **The gate.** A portcullis (`TreasureRoom.gate`) stands in the doorway until the main way's next fight room after the hall (`key`) is cleared. Until then `floorWorldNow` adds it for the server, prediction and the camera alike. `FloorView` drops and raises it like a fight room's gates, from the cleared list `sync` now passes. The room is no secret: the minimap draws it from the start, its doorway iron grey until the key room falls.
- **The chest** is a prop (id 20000) in `smashable`, the same as a secret's (`loop.chest*`). Its spray stays inside the room.

**Learned**

A hall or a corner on the main way uses both of its doorways, so treasure rooms only hang off tees and crossings. To have them in more places, a hall would need a spare socket in the kit, which would change every floor a seed builds.

`secrets.test.ts` (+2): over 100 seeds each treasure room is off a non-fight piece on the main way, its key is the first fight room after it on the way, its room overlaps no piece and no secret, the same every time, on 25 to 75 floors of 100; the portcullis is a wall until its key room is cleared, then the doorway and the room are walkable and the chest sprays inside it. check 389, parity identical, test:net passed, the client builds. Not yet seen in a browser.

**Next**

The rest of G5's C, B: the elite guard, a smaller mini-boss's pack waiting in the room (`spawnMiniboss` for the numbers). The design doc's "spend health for the chest or press on" needs it. Then a browser look at a crack, a treasure room and their chests.

## 2026-11-05: Session 117, cracked walls and the chest behind them (G5's C, Michael's A)

**What changed**

The first of G5's C, in Michael's order (C: both, A first): secret rooms behind cracked walls.
- **Where** (`level/secrets.ts`). A fight room (never the boss's hall) rolls one from the floor's seed at 15%, two a floor at most. It takes one of its walled-up doorways on its own floor whose 6 m cell outside is clear of every piece and every other secret and inside the floor's bounding box, with nothing in front of it on the room's side: no lava, spikes, falling tile, tomb, dais or masonry within reach. Over 100 floor-1 seeds of 24 pieces there are 67, on 48 floors, mostly behind guard rooms (29). They are placed after everything else, so a seed builds the same floor round them; only the cracked doorway's wall pieces change.
- **The wall.** That doorway is built as a gap (lintel above, no portcullis), filled by its cracked wall, `crack-<id>`, which `floorWorldNow` adds until it is broken. Server, prediction and camera all read it from there. The cell has its own three walls (`wall-secret-*`, drawn and faded like the rest) and floor.
- **Breaking it.** The crack and the chest are props, ids from 10000, in a new `FloorLayout.smashable` list (the props, then each secret's two). So the sim keeps only `SimState.floor.broken`, and nothing new travels in a snapshot. `smashArc` takes a `heavy` flag. A sword's heavy or slam (`swordHits`) and the shield's bash set it, and only those meet a crack, within most of the doorway's width (`CRACK_REACH`, 1.6 m). Whirlwinds, bursts, frost rings and shots pass it by.
- **The chest** breaks to any blow and sprays a find like a crate, only more: 2 to 3 lumber, 1 to 2 stone, 15 to 30 coin always, and a potion half the time (`loop.chest*`, on the panel). The spray stays inside the cell. It is carried until banked and lost with a wipe, like every other find.
- **Seen.** The crack is the doorway's stone filled in, a shade off the walls, with a jagged hairline down its face (`PropView`). It disappears when broken. The chest is a banded box with a domed lid and a brass lock. The minimap draws the cell, in gold, only once its wall is broken.

**Learned**

Making the crack and chest props, rather than a new kind of thing, meant the break, the event, the spray, the view's hiding, prediction and the snapshot all came for free. The one new rule is that a crack only counts for a heavy blow.

`secrets.test.ts` (4): over 100 seeds every secret is behind a fight room's walled-up doorway, in a cell clear of every piece and inside the floor, the same every time, on 20 to 90 floors of 100; a light swing leaves the wall standing and a held heavy breaks it, after which the gap and the cell are walkable; a whirlwind-sized blow does not break it and a bash does; the chest breaks to any blow and its spray (coin always, at least the minimum) lands inside the cell. check 387, parity identical, test:net passed, the client builds. Not yet seen in a browser.

**Next**

G5's C, B: gated treasure rooms with an elite guard, opened when the main way's next fight room is cleared. After that, a browser look at a crack and its chest.

## 2026-11-05: Session 116, test:net's bots step round a brazier

**What changed**

Session 114's flake: on floor 2 of test:net's fixed seed a brazier stands on the straight line to the great hall's waypoint, and a bot arriving exactly on that line pushed into it head-on, stopped at (-7.75, 9.00) and timed out, about 1 run in 6. `Bot.walkTo` (`tests/bots.ts`) now watches for a dead stop: when the bot has moved less than 0.1 m for 0.6 s while still short of its mark, it steps half sideways, half on, for 0.4 s, alternating sides each time, and walks on. Test code only; the sim and the server are untouched.

**Learned**

A circle pushed exactly through another's centre has no side to slide off to, so any route that runs a straight line through a round obstacle sticks; the nudge is general, so the next brazier or pillar a seed puts on a route is covered too.

test:net passed (one run; the flake was 1 in 6, so one run proves little on its own). check 383.

**Next**

Watch the next runs of test:net for a "never reached" on floor 2.

## 2026-11-05: Session 115, a tile's fall eases instead of snapping

**What changed**

The critic's bug from 5 Nov (24f5783): when a collapsing tile fell under a hero, their own screen jumped them 2.7 to 2.85 m, a snap, in two falls of three. The server puts the hero back a stride off the hole's edge, and prediction cannot know the tile is about to fall (`stepCrumble` runs in `stepSim`, never in prediction), so the walk predicted onto the tile over the last round trip came back as one correction past the 2.5 m snap limit. Same class as the refused dodge (Session 37) and the downing blow (Session 50), whose easing did not survive the transplant.
- **The event names who it put back.** `tileFell` carries `put`, the ids of the heroes and henchmen it moved. Floor-only, so the arena and the parity hashes do not see it.
- **The browser eases it.** `placedBy(events, id)` (`game/Session.ts`) tells `ClientSession` that this snapshot's jump was the server placing our hero. For half a second of server time after one, a correction eases up to `placedEaseM()`: the 2.5 m snap limit plus half a second of sprinting, 6.5 m, from the movement tuning. It reads as a quick pull back to the edge over `coop.correctionBlendMs` instead of a pop. Such a correction counts as placed in the lab's diagnosis, not as a snap. Any other jump over 2.5 m still snaps.

**Learned**

The snap limit applies to the accumulated offset, not to one correction, and an eased 2.8 m offset takes a few snapshots to fade. So the wider limit has to hold for a short window, not only on the snapshot that carried the fall, or the next snapshot snaps it anyway.

`crumble.test.ts` (+2): a fall names the hero it put back (`placedBy` true for them, false for anyone else), and a sprint across the tile and on for a 300 ms round trip is over the snap limit and under the eased one; a tile that falls empty names nobody. check 383, parity identical, test:net passed. Not yet seen in a browser on a slow link: test:net runs on loopback, where a fall's correction is about 1.6 m and never snapped.

**Next**

The critic's lab or a browser on a 150 ms link: walk onto the seed-513 tile and stand, and count snaps (expected 0).

## 2026-11-05: Session 114, snapshots that stay small in a crowd (Fable)

**What changed**

The card `fable/snapshot-size`, from Session 86's measurement: every snapshot is the whole `SimState`, and in a crowd it was the largest thing the server does. Measured first with `tests/snapshot-size.ts` (Session 86's setup kept as a script: the arena, one hero, three henchmen, 55 enemies placed round the hero, god mode, 1200 ticks). It also weighs the snapshot as msgpack, the way Colyseus actually sends it, which Session 86 did not: the JSON figure overstated the wire by about a third.

| Crowd (40+ live enemies), 600 snapshots | median | worst |
|---|---|---|
| As JSON (Session 86's measure) | 46.1 KB | 55.8 KB |
| On the wire before (msgpack, keyed objects) | 30.3 KB | 35.9 KB |
| On the wire now (rows) | 10.8 KB | 17.2 KB |

In the heaviest snapshot the enemies went from 24.5 KB to 8.9 KB, the players from 4.5 to 2.3 and the projectiles from 1.4 to 0.5. The worst case is mostly a burst of events (51 of them, 6 KB), which is unchanged.

- **Rows, not trimming** (`shared/src/net/pack.ts`). An enemy's 37 fields cost their names on every enemy in every snapshot, and most of them sit at rest (no knockback, no bleed, no combo window, no telegraph). Enemies, players and projectiles now travel as rows: the values in a fixed order with no names, a field at its resting value as nil (one byte), trailing nils left off, and any field the list does not name (the optional ones: `risen`, `crown`, `hitMult`, a henchman's `brain`, `flow`, `ward`, ...) in an object at the row's end. A nested telegraph is a row of its own.
- **Lossless.** The browser unpacks exactly the `SimState` the server stepped, so nothing the views or prediction read could go missing, and nothing had to be argued about field by field. The card's option (a), dropping what the browser never reads, would have saved less (the heavy fields are positions, timers and health, which prediction does read) and needed a proof for each field; option (b), deltas against an acked baseline, is not needed at 11 KB and would have cost every snapshot its independence. Joins and hand-offs need nothing special: every snapshot still stands alone.
- **Where it happens.** `HostSession` still hands its room a plain `snap`; the room packs it once (`toWire`) for everyone it goes to, and `ClientSession` (and the test bots) unpack it on arrival (`fromWire`). Every other message travels as before. `PROTOCOL_VERSION` 17.
- **Kept honest by the typecheck.** Each list is checked against its state type: a required field added to `EnemyState`, `PlayerState` or `ProjectileState` and not to its list fails `npm run check` (`Unlisted`). An optional one needs nothing; it rides in the row's tail.

**Learned**

Session 86's 46 KB was JSON; the wire was 30 KB. Most of that was key names and resting values, not state. Pack and unpack together cost 0.57 ms per crowd snapshot here; the server pays half of that once per broadcast, not per player, and msgpack then has a third as much to encode. A null in a field whose resting value is something else (a `queuedSwap`, for instance, rests at null, but an enemy's `attack` rests at '') goes to the row's tail, so nil in a row always means "at rest".

`pack.test.ts` (6): every snapshot of a 900-tick, 40-enemy arena fight with two players and two henchmen mashing buttons comes back equal after packing and a JSON trip; so does a haunted generated floor on difficulty 3 with a named enemy, a thrown crown, armour and a ward on a hero; a null where rest is not null and an absent optional field survive; each row gets its own resting telegraph; prediction stepped 120 ticks from the unpacked snapshot gives the same hero and enemies as from the server's state; a crowd packs to under half its keyed size. check 381 tests, parity IDENTICAL (not re-recorded). test:net passed 9 of 11 runs, 6 of 6 when run alternately with main (also 6 of 6); the two failures are an old flake in the floor walk, not this change (Next). The lag lab, this machine, against main on the same machine: what the server sends one player fell from 113 to 118 KB/s to 48 KB/s in the lab's small fight. Corrections a minute at 0, 50 and 150 ms were 53, 64 and 114 (main 40, 57 and 61). Two more runs of the 150 ms row gave 90 and 141 (main 98 and 182), so it is noise: three-run means 115 against 114. 0 snaps in every row, and every row under the critic's last 100, 125 and 152.

**Next**

The late deaths and drops item stays open for the browser side (frame rate and drawn-clock lag in a crowd on a real machine). Events are now the largest part of a burst; pack them the same way only if a measurement asks for it.

test:net's floor walk is flaky on its fixed seed: floor 2 (seed 1090731875) puts a brazier (`brazier-3-1`, radius 0.45) at (-8.6, 9), right on the straight line from the entrance to the great hall's waypoint (-24, 9). A bot that arrives at exactly z = 9.0 pushes into it head-on and stops at (-7.75, 9.00) for 30 s; any drift off the line slides it round. Seen 2 times in 11 runs here, never on main in 6, which is luck of timing, since the sim is unchanged. The fix belongs in the test route (`walkRoute` steering round braziers, or a nudge off the line), a builder's item.

## 2026-11-04: Session 113, the L-room (G5's B, Michael's C)

**What changed**

The last of G5's B, in Michael's order: the L-room. `ell` is a 4 x 4 cell kit piece (24 m) titled "The crooked hall". Its north-east quarter (unturned) is solid masonry, a 12 m block made with the round chamber's `blocks`, so the room is two arms 12 m wide meeting at a corner. It has four doorways: one at the end of each arm and one on each outer side. One fire stands in the far corner. The generator grows it off a hall at the round chamber's weight (1.4). Over 100 floor-1 seeds of 24 pieces there are 74 of them, on 55 floors.
- **The elbow.** `PieceDef.elbow` (kept on `PieceInfo`) is a point 2.2 m out from the masonry's inside corner, and it can see down both arms. It is the room's middle for `openMiddle`, so the bots' and henchmen's way through goes round the corner and never into the stone.
- **Enemies go round.** In `around` (enemies.ts), an enemy whose straight line to its goal runs within its radius plus 0.3 m of the masonry heads for the elbow first. Walking straight, a grunt slid along the stone at its own radius and arrived a quarter later. Going by the elbow it keeps at least 0.6 m off the stone. The round chamber has no elbow and is unchanged.
- **Everything else keeps clear,** as in the round chamber. Spawn spots stay 1.4 m from the masonry, props, torches, traps and tombs keep off it, lava never picks it, and a dais never fits it (its middle is the corner). The editor's palette has it as "L-room (for four)".
- Adding a piece changes which floor a seed builds. The arena is untouched, so the parity hashes stay the same.
- **test:net's floor walk** now runs with god mode and the lava burn off. Its bots walk straight lines through the doorways and never hop or fight back. On the floor its fixed seed now builds, one burned down crossing a lava strip and the other was felled by the rest room's mini-boss before the cheat cleared the room. The walk tests the hand-offs, not the fight.

**Learned**

Most enemies already reach a hero round a convex corner by sliding along the wall. The elbow matters less for arriving at all than for not grinding along the stone, so the test holds the grunt's distance from the masonry as well as its hit. The smoke test's floor walk had been passing on luck: any floor 2 with lava or a mini-boss on its straight route would have stopped it.

`ellRoom.test.ts` (3): the masonry is one quarter and every doorway opens clear of it; on 80 seeds it turns up with its spots, props and torches clear of the masonry, no lava and no dais, the elbow in view of every doorway and the bots' route never running into the stone; a grunt goes round by the elbow to a hero down the other arm and hits them, never within 0.6 m of the stone (this fails without the elbow). `dais.test.ts`'s grunt now only has to climb the first step, since the floor it picks changed and from that step the top is in reach. check 375, parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G5's B is done. G5's C, secrets and side rooms, has no shape yet, so it is asked in decisions.md Pending.

## 2026-11-04: Session 112, the dais (G5's B, Michael's C)

**What changed**

The third of G5's B, in Michael's order: a raised dais. Some big fight rooms (15 m or more each way inside the walls) now have a square of dressed stone in the middle, raised in two steps of 0.3 m each (`level/setPieces.ts`, `daisesFor`). It is placed from the seed's own stream, so the generator, props, lava, traps and tombs are untouched. The room's banner reads "The raised dais". Over 100 floor-1 seeds of 24 pieces there are 77 of them, on 58 floors.
- **Fits the room.** The lower step is 8 m square, with the top set 1.5 m in from its edge. A room ringed by pillars takes a smaller one inside the ring: 6.5 m, or 5 m in the halls of pillars and the great hall. In the round chamber it stands between the four fires. It is never in the boss's hall, the lava room or a room with tombs. It keeps clear of doorways (3 m), pillars and fires (a stride), the masonry and the traps.
- **Ground, not wall.** Its two steps are flat surfaces (`daisSurfaces`) that `groundHeight` reads, so the server, prediction and telegraphs all put feet on it with no new code. Each step is under the 0.35 m stride, so heroes, henchmen and enemies walk up it from any side without pathing of their own. The top (0.6 m) is inside every attack's reach (enemies' 0.9 m level gap), so it changes how a fight moves, not who can hit whom. Nobody wakes on its steps. Spawn spots within 0.6 m of it are dropped, and every room keeps at least four.
- **Seen.** Two stone steps, a worn slab on top with a darker inlaid border, built once in `FloorView`. On the minimap it is a lighter square with a lighter top.
- No ring of sunken floor round it. `groundHeight` takes the highest surface under a point, so ground can never sit below a room's own floor. The "sunken ring" is the room's floor, a step below the dais. A true moat would need a change to the ground model.

**Learned**

The generator's test holds every spawn spot to its room's floor height. Spots on the steps broke that, and enemies waking on a step edge would have looked wrong anyway, so they are dropped rather than the test loosened. Every big room but the pit has pillars or fires a few metres from its middle, so an 8 m dais alone landed only in guard rooms and round chambers. The smaller sizes are what put it inside the pillar rings.

`dais.test.ts` (3): over 100 seeds it lands only in fight rooms that are not the boss's hall, the lava room or a tomb room, the same from the same seed, inside the walls and clear of doorways, pillars, fires, traps, props and spawn spots, with the ground reading top, step and floor, and the bots' middle on its top; a hero runs up both steps and off the far side; a grunt walks up to a hero on top and hits them. check 372, parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G5's B ends with the L-room (a new kit piece). Then C, secrets and side rooms.

## 2026-11-04: Session 111, the round chamber (G5's B, Michael's C)

**What changed**

The second of G5's B, in Michael's order: a new room shape. `round` is a 4 x 4 cell kit piece (24 m) titled "The round chamber", with four doorways, one on each side. Its corners are filled with stepped masonry (`PieceDef.blocks`, 48 blocks made by `roundBlocks` in `kit.ts`), so its floor is a circle 23 m across. The edge steps out at most 0.8 m past the circle, and each doorway opens straight into it. Four braziers stand round the middle. With no corner to be pinned in, a fight there circles. The generator grows it off a hall, as it grows the other rooms (weight 1.4 beside the hall of pillars' 2.4). Over 100 floor-1 seeds of 24 pieces there are 62 of them, on 48 floors.
- **Masonry is wall.** Its blocks are wall colliders (`wall-<piece>-block-<k>`), so the server, prediction, the camera's fade and `FloorView`'s wall drawing take them with no new code. The minimap draws them dark.
- **Everything else keeps clear.** Spawn spots stay 1.4 m from the masonry, and props, torches, collapsing tiles and tomb rows keep clear of it. Lava never picks a round room, because its walkway at the strip's end could be walled off. The editor's palette has it as "Round chamber (for four)".
- Adding a piece changes which floor a seed builds. The arena is untouched, so the parity hashes stay the same.

**Learned**

The curve is cut into slices along whichever axis it is shallower to. Cutting along one axis only left notches nearly 5 m deep near the walls. A slice that overlaps a doorway is left out whole, so the floor in front of a door can sit up to 1.1 m outside the circle. That is a doorway alcove, not a gap.

`roundRoom.test.ts` (3): no block reaches inside the circle; just outside it, all round, is masonry except in front of a doorway; on 60 seeds it turns up, with its spots inside the circle and clear of the masonry, props and torches out of it, no lava, and the bots' route through the floor never running into it. check 369, parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G5's B continues: the dais (a raised floor ringed by a sunken one), then the L-room. Then C, secrets and side rooms.

## 2026-11-04: Session 110, tomb rows (G5's B, Michael's C)

**What changed**

The first of G5's B, built to Michael's C (control room, 4 Nov). The order is one a session: the sarcophagus rows, then the round chamber, then the dais, then the L-room. Some big fight rooms (15 m or more each way inside the walls, never the boss's hall or the lava room) now have one or two rows of three stone tombs. Each tomb is 1 x 2.2 m and 1.3 m tall, with 1.1 m gaps between them. Over 100 floor-1 seeds of 24 pieces, 127 of 459 big fight rooms have rows, on 78 floors, and such a room's banner reads "A hall of tombs" (`level/setPieces.ts`, placed from the seed's own stream, so the generator, props, lava and traps are untouched).
- **Cover.** The tombs are solid to walking, to an archer's line of sight and to arrows in flight. That includes the heroes' own arrows. A jump (1 m) does not clear them. A hero crouched behind one is out of an archer's line, so it does not draw. The Wraith now casts only at a hero it can see, using the same check the archer uses. A pillar hides a hero from it too, which it did not before.
- **The way stays open.** Rows keep 1.4 m from the walls, 4 m from a doorway and clear of the room's middle. They also stay 1.6 m clear of the straight line from each doorway to the middle, which is the route bots and henchmen take, and clear of pillars, fires, spikes and collapsing tiles. Spawn spots and props near a tomb are dropped.
- **Seen.** A plinth, a stone chest and an overhanging lid with a worn figure carved on it, built once in `FloorView`. Pale blocks on the minimap.

**Learned**

The Wraith never checked its line of sight before casting. With pillars only in some rooms, nobody noticed. With cover added to rooms, a caster that saw through stone would have made the tombs pointless against it.

`tombs.test.ts` (4): over 60 seeds the rows land only in fight rooms that are not the boss's hall or the lava room, the same from the same seed, inside the walls and clear of doorways, spawn spots, props, traps and the middle, and the bots' route from the way in to the way out never crosses one; a tomb is taller than a jump; a Wraith casts at a hero in the open and not at one behind a tomb; an archer draws on a hero in the open and not on one behind a tomb. check 366, parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G5's B continues: the round chamber next (a new kit piece), then the dais, then the L-room, one a session. Then C, secrets and side rooms.

## 2026-11-04: Session 109, collapsing floor tiles (G5, Michael's B)

**What changed**

G5's third trap, built to Michael's B (control room, 4 Nov). Of the fight rooms with neither lava nor spikes, about three in ten get two collapsing tiles: 1.5 tiles in 0.84 rooms a 24-piece floor, on 56 of 100 seeds. They are never in the boss's hall and never in a hall, where a hole could close the way. Each tile is 2 m, on open floor at least 5 m from a doorway and 5 m from the room's other tile, with a stride of floor all round it (`crumbleFor`, from the seed's own stream, so the generator, props and other traps are untouched). Spawn spots on them are dropped.
- **Stepped on.** A hero (not a henchman) on their feet on a tile starts it shaking (`tileCracked`). It falls after `traps.crumbleShakeS` (0.6 s) plus the lag grace, so a step off that was on time on the player's screen counts.
- **Falls.** A hero on it then loses `traps.crumbleHeroFrac` (25%) of their health and is put back a stride off its nearest edge. A hero high enough in the air (the jump's rule) or in a dodge's i-frames is only put back, and so is a henchman. An enemy on it is gone, so a pack lured onto it falls with it. `tileFell` counts who went.
- **The hole stays.** `SimState.floor.fallen` lists it for the rest of the floor, and `floorWorldNow` adds its wall (`crumbleWalls`, made with the layout). Server, prediction and camera all read colliders from there, so nobody walks into it and prediction agrees. The room changes shape as it is fought.
- **Seen and heard.** A pale slab a little proud of the floor. Through the shake it jitters harder and orange cracks (the colour language's heavy) brighten in it. Once fallen it is a black pit. A grind and crack as it gives, and a rumble as it goes.

**Learned**

`floorWorldNow` returned the prebuilt locked set while the floor's exit was shut and no fight was on, which would have dropped the holes. It now builds the set when there are holes, and still allocates nothing on a floor without them.

`crumble.test.ts` (5): tiles only in fight rooms, clear of doorways and spawn spots, the same from the same seed; a hero on it starts the shake, it has not fallen at 0.6 s and has after the grace, a quarter of their health goes and they stand off the edge; a hero who stepped off in time is spared and a grunt left on it dies (`caught: 1`); the hole adds one collider, walking into it ends outside it, and it never shakes again; nothing with traps off. check 362, parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G5's B: room shapes and set pieces, one per builder session, then C (secrets and side rooms). The collapsing tile, the Hollow King and the Wraith all want a first look in a browser.

## 2026-11-04: Session 108, the Hollow King's second and third phases (G4b)

**What changed**

The rest of Michael's A for the Hollow Crown's boss. Each phase now asks for something new: a dodge, then a split party, then reading a wide sweep in the dark.
- **Phase 2, at 60%.** He roars ("The King calls his knights") and two Barrow Knights rise round the hall (`raiseFromEdges` now takes a kind and a radius; the Warden's call is unchanged). From then on, about three turns in ten (`king.circlesChance`) he puts a violet circle (1.8 m) under every standing hero at once. Each circle lands 1.4 s later, after the lag grace, for 14 damage and a Chill, so the whole party has to move. A dodge or a high enough jump slips it, as with the Wraith's. Each circle is heard landing (`circleLanded`), and `TelegraphView` draws the extra circles beside his own telegraph.
- **Phase 3, at 30%.** He roars again ("The hall goes dark"). The hall dims to 60% of its exposure over 1.5 s (`look.kingDim`, `kingDimS`, browser only) until he falls. His wind-ups take 0.75 of their time, he moves 1.3x faster, and his cooldown is 500 ms. Within 7.5 m, four turns in ten, his crown sweeps a 240-degree yellow arc round him (22 damage, `crownSweep`), drawn as the crown flying across the arc's edge.
- **Panel.** Every new number is in `tuning.king` with a range.

**Learned**

The King's circles hit through `hurtHero` with `late: true`. They already waited out the lag grace before landing, so a second grace would let a hero who was caught step out after the fact. Circles that are cast fade if he is staggered mid-channel, just as a thrown crown is dropped.

`king.test.ts` (9, was 6): at 60% the roar names phase 2 and two Knights rise away from him; the circles go under both heroes, are violet, Chill and hurt the one who stayed and spare the one who stepped out (`caught` 1 then 0); at 30% the roar names phase 3, and the yellow 240-degree sweep winds up at 0.75 pace and hits. check 357, parity identical, test:net all passed, the client builds. None of it seen in a browser yet: the dim, the extra circles and the sweeping crown are the things to look at.

**Next**

G4b is built; it needs a look in a browser, at the end of the Hollow Crown (5 floors on Hard) or through a hand-built floor with `?floor&hand=` and story set. Then G5's collapsing tile, as Michael's B.

## 2026-11-04: Session 107, the Hollow King, phase one (G4b part one)

**What changed**

Michael answered G4b on the control room (A, the Hollow King) and the collapsing tile (B, the hole stays for the floor); both answers reach this branch through the control room ahead of the producer's copy into decisions.md. This session is the King's first part.
- **The kind.** `king`, a new `EnemyKind` in the boss role, "The Hollow King" in the Crypt. Its numbers are `tuning.king` (2400 health, 40 poise, a 1.6x figure), with panel ranges for the string, the crown and the cooldown. A boss keeps a brain of its own (`brainFor` picks `kingBrain` before the role's), so the Warden's is untouched.
- **Where.** `bossOf(story)` in `floorRun.ts`: the Hollow Crown's last hall makes the King and every other run's the Warden, behind `king.hollowCrown`. The Hollow Crown's enemy list on Wren's card names him in the Warden's place, and the boss bar reads "The Hollow King".
- **Phase 1.** Up close, a sword string of three cuts, each a red cone (3.8 m, 110 degrees, 16 damage) that turns with the hero for the first half of its wind-up, the first wound up 0.7 s and the next two 0.38 s. At 6 to 15 m with a clear line, his crown thrown down a yellow line that stops at a wall: 0.9 s to wind up, out and back at 16 m/s, striking each hero it passes once each way (20 damage). He stands still until it is back in his hand, and a stagger drops it.
- **Boss rules follow the role, not the name.** The boss's drop spot, `bossDown` and the parry's poise cost (`parryWardenPoise`) now apply to any boss, so the King's fall banks the run as the Warden's does. The arena has only the Warden, so the parity hashes stay the same.
- **Seen as.** A skeleton at 1.6x with a long blade and the gold crown the mini-bosses wear. The thrown crown is a copy drawn 1.8x larger, spinning along the line from the root (`EnemyView.flying`), with its own wind-up and throw poses.

**Learned**

The roles test asked every role for exactly one brain. Bosses now have one each, so the test says that.

`king.test.ts`: the boss role, its own brain, a red string and a yellow crown; `bossOf` picks him for the Hollow Crown only, and the Warden comes back with the switch off; three swings up close hurt the hero in front; the crown flies out past 9 m and back while he stands still; a sidestep after the line locks takes no damage; a stagger drops the crown in flight. check 354 (was 348), parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G4b part two: phase 2 at 60% (two Barrow Knights rise and violet circles under each hero) and phase 3 at 30% (the hall dims, faster, the crown sweeps an arc), each roar's banner naming its phase. Then G5's collapsing tile as Michael's B.

## 2026-11-04: Session 106, the Wraith's circle is heard landing (E1d polish)

**What changed**

The last polish line on E1d. A Wraith's circle had the magic telegraph's shimmer as it was cast and nothing as it landed, so a player who stepped out heard no miss and one who was caught heard nothing either. Now the caster brain pushes a `circleLanded` event (the enemy, where, and how many it caught) as the circle lands, caught or not, and `Sfx` plays it as a cold thump with a hiss of frost. The `chilled` event, which had no sound, now cracks like ice: full for the hero it caught, quieter for a teammate. Server-side events reach every browser in the snapshot as before; the tint (Session 105) and the corner's line still come from the state.

**Learned**

The arena never has a Wraith, so a new sim event from its brain leaves the parity hashes alone. The arrow test now also proves a broken channel lands nothing, so no landing sound plays for a circle that is gone.

`wraith.test.ts`: the landing is one `circleLanded` at the circle with `caught: 1`; a hero who stepped out still hears it land, `caught: 0`; a broken channel pushes none. check 348 green, parity identical, test:net all passed, the client builds. Not yet heard in a browser.

**Next**

E1d is done, polish included. G4b (the Hollow Crown's boss) and G5's collapsing tile wait on their questions; G5's B (room shapes and set pieces) starts once the tile is answered or dropped. Nothing else in E1 is the builder's.

## 2026-11-04: Session 105, frost on a Chilled hero (E1d polish)

**What changed**

The polish Session 104 left on E1d. A Chilled hero now wears frost: a pale blue (`FROST`, the staff's frost colour) additive shell over the whole figure in `HeroView`, built once and shown only while the hero's `chill` lasts. It rises over `look.chillTintFadeS` (0.35 s) as the Chill lands and is held down to the Chill's own fall over its last 0.35 s, so it is gone when the slow is, and a second Chill restarting the clock does not make it blink. A slow shimmer keeps it from reading as a flat colour. Its brightness is `look.chillTint` (0.3); both are on the panel and stay in the browser (the `look` section is local). The frame step is `frostStep` (`client/src/render/frost.ts`), pure. A shell rather than tinting the figure's materials, because those are shared between heroes and swapped by the wardrobe.

**Learned**

The view reads `chill` from the same `PlayerState` the corner's line does, so a teammate's frost follows the snapshot and the player's own follows prediction, which counts Chill down on the server's tick. Nothing in the sim, server or net changed, so parity and test:net are untouched.

`tests/frost-tint.ts` (in `npm run check`): no frost on a warm hero; in to its peak within the fade and never past it; gone when the Chill ends; a second Chill at 2.8 s keeps it above a third of its peak and back to full. check 348 shared tests plus the two client checks green, the client builds. Not yet seen in a browser. The circle's own landing sound is the other polish line and stays open.

**Next**

The Wraith's landing sound (it uses the magic telegraph's today). G4b (the Hollow Crown's boss) and G5's collapsing tile wait on their questions; G5's B (room shapes and set pieces) starts once the tile is answered or dropped.

## 2026-11-04: Session 104, the Wraith (E1d)

**What changed**

The Crypt's caster, the last of its roster bar E1i's second dungeon.
- **The kind.** `wraith` is a new `EnemyKind` in the caster role (`KIND_ROLE`), called "Wraith" in the Crypt. Its numbers are `tuning.wraith`: 45 health, 3 poise, and panel ranges for health, distances, circle, channel, cooldown and the broken stagger. `casterBrain` keeps 9 m from the nearest hero, as the Priest keeps its distance. With a hero within 14 m on an open line and its 3.5 s cooldown spent, it channels a violet circle (2 m) at that hero's feet. The circle stays where it was cast. It lands after `wraith.channelMs` (1.6 s) plus the lag grace, so a step out that was on time on the player's screen counts. Whoever is in it then and on the ground is Chilled (`chillHero`, Session 103: 35% slower, no sprint, 3 s). A dodge's i-frames slip it, and so does a jump high enough.
- **Ranged beats magic.** Any hit that lands breaks the channel (`breakChannel`, in `damageEnemy` after a shield's block): the circle goes and it reels for `wraith.brokenMs` (0.9 s). An arrow is the natural answer from range.
- **In rooms.** The Wraith costs 3 and joins `SPECIALISTS`, standing `back` with the bows and the Priest behind the shields.
- **Seen as.** The Priest's robe and hood, no legs, floating 0.35 m up with a slow bob. It channels with the Priest's raised hands. The circle draws violet through the existing colour language and sound (`telegraphColour`'s magic).

**Learned**

A sixth specialist changes each room's seeded shuffle, so floors compose differently from before. D1's "a deeper floor fills it more" counted bodies. A Knight, a Priest and two Shieldbearers fill floor 3's great hall with 8 bodies against floor 1's 10, at 21 budget against 13. The test now compares budget spent, which is what it meant. The roles test lists the Wraith with the back line. Spawn protection (`invulnTime`) now also covers a landing circle, as it covers a hit.

`wraith.test.ts`: the caster role, a brain, violet; a hero standing in the circle as it lands is Chilled for 3 s; one who stepped out is not; a hit mid-channel breaks it (`recover`, no circle) and nobody is Chilled; a room that draws it stands it at the back. check 348 (was 343), parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

The Crypt's roster is complete. Polish left on E1d: a frost tint on a Chilled hero's figure. G4b (the Hollow Crown's boss) and G5's collapsing tile wait on their questions. G5's B (room shapes and set pieces) can start once the tile is answered or dropped.

## 2026-11-04: Session 103, Chill on a hero (E1d, part one)

**What changed**

Michael answered the Chill question with A: a Chilled hero moves 35% slower for 3 s and cannot sprint, and attacks, dodges and abilities are unchanged. The Wraith is a whole kind (brain, figure, channel, sound), too much for the time left in this run, so this session builds the state it applies. `PlayerState.chill` holds the seconds left, absent when warm. `chillHero` (`sim/chill.ts`) is the server's call. It sets `chill.durationS` (3) and pushes a `chilled` event; a second Chill restarts the clock, it does not stack. `stepPlayer` counts it down, so prediction runs it out on the same tick as the server. `moveSpeedMult` takes `chill.slow` (0.35) off whatever the hero's speed is, which covers running, walking, the guard's strafe and the cast walk. A Chilled sprint is a run. The dodge is untouched. The HUD shows a frost-blue line under the belt while it lasts: "Chilled · slowed, no sprint · 3". Both numbers are on the panel and go through the server. Nothing applies Chill yet, so nothing changes in play until the Wraith arrives.

**Learned**

The snapshot's hero is cloned whole into prediction (`structuredClone`), so a new optional field on `PlayerState` needs nothing in `ClientSession`. The arena's run lane is short: a second of sprint from z = -6 meets geometry, so the test runs half a second.

`chill.test.ts`: a Chilled run covers 0.65 of a warm one, give or take 0.05. A Chilled sprint equals a Chilled run, while a warm sprint beats a warm run. Chill lasts 3 s to the tick and then is gone, and a copy stepped the same way agrees to the bit. A dodge's distance barely changes. check 343 (was 339), parity identical, test:net all passed, the client builds.

**Next**

The Wraith itself: a `wraith` kind in the caster role that floats at range and channels a violet circle at a hero's feet, broken by any hit, calling `chillHero` on whoever stands in it when it lands. With it come the hero's frost tint, the caster in `SPECIALISTS` standing `back`, and its figure and sound. G4b and G5's collapsing tile wait on their questions.

## 2026-11-04: Session 102, swinging blades (G5)

**What changed**

The second trap. A blade hangs from a pivot under the ceiling in some flat straight halls (`hall`, `hallLong`, a third of them, never one with spikes) and swings across the hall, so the walk through is timed. Its arm is 3.4 m, and the steel crescent at its foot sweeps low. Level data from the seed again (`bladesFor`, `FloorLayout.blades`). Over 100 seeds of a 24-piece floor 2, 84 floors have one or more, 1.7 a floor.
- **The swing** is `bladeOffset`, a sine across the hall over `traps.bladePeriodS` (2.6 s there and back), from the sim's clock. Server and browser compute the same swing, and the view sets the arm's angle so its foot is where the sim says.
- **The hit.** A body within the blade's thickness of its line is hit as the blade passes through it, once each way. This is judged from where the blade was last tick and where it is now, so nothing is kept between ticks. A hero takes `traps.bladeHeroFrac` (20%), or clears it in the air by the jump's rule and gets "Cleared". An enemy takes `traps.bladeEnemyDamage` (40) and is thrown `traps.bladePush` (3 m) the way the blade swings, so a hall with a blade is a place to fight in. Server only, henchmen spared, under `traps.enabled`, like the spikes.

**Learned**

A blade has no wind-up, so it needs no warning glow: the swing itself is the tell, which suits a hall you walk through rather than fight in. The pass rule (the blade's offset crossing the body's) gives exactly two hits a swing with no per-player cooldown in the state.

`traps.test.ts` gains three: blades only in straight halls without spikes, reaching inside the walls, the same each time; a hero in its way is hit exactly twice a swing, untouched 1.5 m along the hall or high in the air; an enemy in its way loses 40 and is thrown along the swing. check 339 (was 336), parity identical, test:net not needed (no server or net file), the client builds. Neither trap has been seen in a browser yet. The crescent's shape and hang were worked out on paper, so the critic's run should look at a bladed hall.

**Next**

The collapsing floor tile, the last of G5's A. Then E1d, the Wraith (Chill as Michael's A). G4b waits on its question.

## 2026-11-04: Session 101, spikes (G5, traps first)

**What changed**

Michael answered G5 with D on the control room: traps, then room shapes and set pieces, then secrets, one per builder session. This session builds the first trap, spikes.
- **Where.** Spikes are level data placed from the floor's seed, like the lava and the props (`level/traps.ts`, `spikesFor`, in `FloorLayout.spikes`). Some flat fight rooms get up to three 2 m tiles on open floor, at least 3 m from a doorway, struck in turn. Some long halls get a row across the middle, struck together, so the walk through is timed. Never in the Warden's hall, the rest room, the lava room or a hand-built floor. Spawn spots and props keep off the tiles. Over 100 seeds of a 24-piece floor 2, 98 floors have spikes, about 2.4 rooms and 1 hall each, 9 tiles a floor.
- **When.** Every tile runs one cycle from the sim's clock: an orange glow for `traps.spikeWarnS` (0.9 s; orange is the colour language's heavy, nothing stops it), then the strike, then spikes up for `traps.spikeUpS` (0.7 s), every `traps.spikeCycleS` (3.2 s). Each tile's place in the cycle is a share, so a panel change to the cycle never moves the level.
- **What it does.** The strike lands `coop.lagGraceMs` after the warning ends, so a step off that was on time on the player's screen counts. It takes `traps.spikeHeroFrac` (15%) of a hero's health and `traps.spikeEnemyDamage` (30) from an enemy, so a pack can be lured across. It comes from below: no shield or guard stops it. A hero high enough in the air clears it by the jump's rule (M1) and is told "Cleared". It runs in stepSim only, as lava does. Henchmen are spared, since their brains do not see traps yet. `traps.enabled` switches it off. The arena has none, so parity is unchanged.
- **Seen as.** `TrapView` draws an iron grate, the orange glow brightening and quickening through the warning, and nine spikes that snap up. The minimap marks tiles with an orange edge.

**Learned**

`stepSim` moves `state.time` on at the end of the step, so a step covers time to time + dt. `stepTraps` judges the strike in that window, and the view draws from the snapshot's time, the same clock.

`traps.test.ts`: over 30 seeds the tiles lie only in fight rooms and long halls, inside the walls, clear of doorways, spawn spots and the lava room, and the same each time. None on a hand-built floor. A hero on a tile loses 15% once, on the tick the warning plus the grace runs out. One beside it, or high in the air, is untouched, and the one in the air gets "Cleared". An enemy on it loses 30. The switch stops it. check 336 (was 331), parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G5's other two traps: swinging blades in halls and a collapsing floor tile. Then E1d, the Wraith, with Chill as Michael's A. G4b, the Hollow Crown's boss, waits on the question Session 100 asked.

## 2026-11-04: Session 100, mini-bosses guard the rest room (G4)

**What changed**

Michael answered G4 with A on the control room. This session builds its mini-boss half. Every floor that ends in a rest room now has one named elite. It waits in the fight room fewest doorways from the rest room (`guardRoomOf`, from the layout alone, so the server and every browser agree), and stands at that room's spot nearest the rest room. Below `miniboss.knightFromTier` (1) it is a Bone Brute, so Normal floor 1 gets a Brute. From there up it is a Barrow Knight. It has `miniboss.healthMult` (3) times its kind's health, after the portal's and the party's scaling, and a name drawn from the Crypt's six (`MINIBOSS_NAMES` in `roles.ts`, e.g. "Sir Aldous the Hollow"). Its health shows on the boss bar under that name in place of the small bar over its head. In the browser it wears a gold crown and stands 15% taller than its kind. The Warden's floor has none, and the arena never meets one, so parity is unchanged. `EnemyState.named` is optional and absent on every other enemy. `miniboss.enabled` switches it off. Both numbers are on the panel and go through the server.

**Learned**

`run.bossId` was only ever set, never reset, on a generated floor. Nothing in the sim reads it; the boss bar does. So a non-boss room now sets it to -1 before it spawns, and the mini-boss sets it after. The rooms before still clear the same way: the mini-boss is one more body in the room's count.

`miniboss.test.ts`: over 12 seeds the guard room is a fight room, never the exit or the Warden's hall, and the same each time; floor 3 of 3 has none. Normal floor 1's guard room meets one named Brute at three times a Brute's health, on the boss bar. A Hard floor 2 meets a Knight there and nobody named in another room. The switch keeps it away. check 331 (was 327), parity identical, test:net all passed, the client builds. Not yet seen in a browser.

**Next**

G4b, the Hollow Crown's own boss. Then G5 in Michael's D order: traps first. E1d (the Wraith) is ready now that Chill is answered (A: 35% slower for 3 s, no sprint).

## 2026-11-04: Session 99, a teammate's name plate that keeps its size

**What changed**

A name plate (a teammate's, a henchman's, a villager's) is sized against the camera as it is drawn (`Nameplate`, from the sprite's `onBeforeRender`, so every owner of a plate gets it without passing the camera in). Its height on screen is capped at `camera.nameplateMaxScreen` (0.06 of the viewport, about its size at the usual 5.5 m camera distance), and it fades out between `camera.nameplateFadeNear` (2.5 m) and `camera.nameplateHideNear` (1.2 m) from the camera, so a teammate standing between the camera and your hero no longer covers your hero and the enemy with their name and bar. Further off it keeps its world size and shrinks with distance as before. All three are on the panel, browser-only (the camera section). The math is `client/src/render/plateFit.ts`, pure and allocation-free.

**Learned**

The renderer takes a sprite's model matrix after `onBeforeRender`, so a scale changed there must be followed by `updateMatrixWorld` to show the same frame. At 960 x 600 the old plate was 173 px tall at 1.2 m from the camera; capped, it is at most 36 px tall and 144 px wide.

`tests/nameplate-fit.ts`, now the end of `npm run check`: near the camera (0.3 to 4 m) the plate is never taller than the cap or a fifth of the screen wide, the cap is about the plate at the usual distance, at 20 m it is untouched, and it fades between the two distances. Against the old fixed size the first check fails. check 327 plus the new check, the client builds. Not yet seen in a browser; the critic's two-browser steps will show it.

**Next**

Nothing else in E1 is the builder's: E1d waits on the Chill answer, G4, G5 and E1i are **(design)**, the snapshot item is **(Fable)**, and the late-deaths measurement needs a real machine.

## 2026-11-04: Session 98, test servers that stop when their test does

**What changed**

`bootServer` (`tests/bots.ts`) starts the server in its own process group and takes the whole group down: `kill()` signals the group, not only the tsx wrapper, and the test's exit, SIGINT, SIGTERM and SIGHUP send it SIGKILL. A test that throws, is stopped by a timeout or by Ctrl-C no longer leaves the wrapper and its node ticking on the port. Windows keeps the plain `kill()`, since it has no process groups. `tests/server-exit.ts` is the proof and now ends `npm run test:net`: a child boots the server and ends three ways (`process.exit` without `kill()`, an uncaught throw, SIGTERM from outside), and the port must stop answering within 5 s. Against the old `bots.ts` all three fail; with the fix all three pass and no `src/index.ts` process is left.

**Learned**

The clean path was never the leak: `server.kill()` in `netcode-smoke.ts`'s `finally` does stop it (the tsx wrapper passes SIGTERM on). The leak is every path that skips the `finally`, and Session 97's was one of those. `tests/gate-party.ts`, the other caller of `bootServer`, gets the same cover.

check 327, test:net all passed (smoke and server-exit), 0 server processes after.

**Next**

Nothing else in E1 is the builder's: E1d waits on the Chill answer, G4, G5 and E1i are **(design)**, the snapshot item is **(Fable)**, and the late-deaths item's remaining measurement needs a real machine.

## 2026-11-04: Session 97, Crypt rooms that split a party's attention (E1h)

**What changed**

A generated floor's fight rooms are composed by role now (`sim/roomMix.ts`, `composeRoom`), in place of Session 92 to 95's rolls for each kind.
- **Roles first, then fodder.** A big room draws `dungeon.rolesBase` (1) specialist roles from a seeded shuffle of shield, charger, leader, heavy and archer, plus `dungeon.rolesPerTier` (1) for each tier, up to `dungeon.maxRoles` (4). A room's tier is one for each difficulty past Normal and one for each floor past the first (`roomTier`). From tier 2, Shieldbearers and Hounds come in pairs where the budget allows. Bows come in pairs. The rest of the budget is grunts, with a bow now and then, and never more bows than blades. A room of grunts takes its first bow once two blades can screen it.
- **Each with its reason.** A Bone Priest is added last, and only when the room holds two or more bodies it can raise. The Barrow Knight joins big rooms from tier 1, after the roles, and only if the budget still has a pack's worth left, so a tight room gains a problem before it gains a Knight. Small and guard rooms are fodder and bows, with one Shieldbearer or Hound from tier 2.
- **Where they stand.** Each kind has a place. The front line (grunts, Shieldbearers, Brutes, the Knight) takes the nearer of the room's far spots. Bows and the Priest take the farthest spots, behind it. Hounds take the room's far end. The heroes meet the shields first and the bows behind them, and the Hounds have the room's length to rush.
- **Harder in kind.** Over five seeds' big rooms on floor 1, Normal averages 2.6 roles a room and no Knight, and Nightmare averages 4.8 roles, with a Knight in 5 of 9. Floor 3 on Nightmare averages 5.9, with a Knight in 8 of 9. G3's health and damage multiplier is unchanged. It is the portal's, and Michael's call. The arena never composes, so parity is unchanged.

**Learned**

A first group is small: a pillared room on Normal has about 7 to spend and a guard room 4. A Knight (6) placed first ate whole rooms, so it comes after the roles. The `test:net` harness leaves its server behind: `bootServer`'s `server.kill()` sends SIGTERM to the tsx wrapper, and both processes stay alive and ticking after "all passed". One left from this run's first check had grown to 6 GB in 10 minutes and held port 2599, so the second run failed with EADDRINUSE until it was killed. That is a harness bug in `tests/bots.ts` (spawn detached and kill the group, or SIGKILL after a grace). It is for the critic or the next builder run. It is not in the backlog yet.

`roomMix.test.ts`: five seeds' floors on Normal, where every room with a budget of 4 or more is a mix, a Priest only comes with two raisable bodies, and no room has more bows than blades; every kind in its place; Nightmare's big rooms hold more than one role more than Normal's and the elite, and Normal floor 1 never does; the composition stays within its budget and repeats from the same stream. check 327 (was 323), test:net all passed (after the stale server was killed), the client builds.

**Next**

E1d waits on the Chill question; with the caster in, it joins `SPECIALISTS` and stands `back` behind a shield. After it, E1i (the Warrens) is **(design)**, so the Crypt roster's builder work is done until Chill is answered. The harness leak above wants a line in the backlog.

## 2026-11-04: Session 96, the Warden's three phases (E1g)

**What changed**

The Warden fights in three phases now, behind `warden.threePhases` (on; the parity test turns it off, so the arena's slice Warden still roars once at half health).
- **Phase 2, at 60% (`phase2At`).** It roars, the banner reads "The Warden calls the dead", and skeletons rise from the edges of the hall: `summonCount` plus one a player beyond the first, spread evenly all round it, each as far out as `raiseRadius` (9 m) allows before a wall, with the Bone Priest's rise effect. Its pace stays phase 1's, so the dead are the change.
- **Phase 3, at 30% (`phase3At`).** It roars again ("The Warden rages"). Telegraphs play at 0.75x (`phase3TelegraphScale`), it moves 1.3x, and its cooldown drops to 450 ms. No second raising.
- **The rolling slam.** In phase 3, half its slams (`chainChance`) roll: the first circle is telegraphed and tracks as a normal slam, then two more land `chainStepM` (3.4 m) further along the same locked line, each with its own 500 ms orange circle (`chainTelegraphMs`). They are slams, so low: a jump clears them (M1). A stagger mid-roll ends it.
- **Announced.** The `roar` event carries the phase it begins, and `RunUi` names each one. The slice's roar has no phase and keeps "It calls for help". Every new number has a panel range.

**Learned**

`wardenPace` now gives the telegraph scale, the speed and the cooldown for each phase in one place, and `attackCooldown` reads it, so the two-phase and three-phase Wardens cannot drift apart. The rolling slam's counter is deleted, not set to undefined, when it ends, so the slice's Warden state keeps its shape and its hash.

`wardenPhases.test.ts`: the 60% roar raises the dead more than 4 m out and all round, the 30% roar quickens it without a second raising, and there is no third roar; the rolling slam lands three circles `chainStepM` apart on one line, each telegraphed, then recovers clean; switched off, it is the slice (one roar at half health, no rising, two phases). check 323 (was 320), parity identical, the client builds.

**Next**

E1h, Crypt rooms that split a party's attention. E1d waits on the Chill question. Nobody has seen the three phases in a browser yet; the gate's "one fight shows all three" wants a real Warden fight, or the critic's.

## 2026-11-04: Session 95, the Barrow Knight (E1f)

**What changed**

The elite role's first enemy, built from the Shieldbearer and the Hound. `knight` is an `EnemyKind` dressed as the elite ("Barrow Knight"), with its own numbers in `tuning.knight` (160 health, poise 18, knockback taken 0.4) and panel ranges.
- **The rush.** From 4 to 10 m it winds up a yellow lane (0.9 s, tracking for the first 60%) and rushes it at 11 m/s for up to 12 m: 20 damage and a 4 m shove to the first hero it meets. During the windup and the rush it can be hurt only from the side or behind. From the front, nothing gets through, a held heavy and magic included. A wall stuns it for 2.6 s, as a Hound is stunned.
- **Close in.** It fights as a Shieldbearer: the 130° front block (magic through it, a held heavy breaks it for 2 s) and a 16-damage bash.
- **Shared brains.** The Hound's and the Shieldbearer's brains read their numbers from the kind (`rushOf`, and the shield's section), and `eliteBrain` asks the rush first and otherwise takes the shield's step. Its turn is undone when the rush does not start, so the Knight never turns twice in a tick.
- **The look.** The Shieldbearer's tall shield and helm on a larger skeleton (1.2x), set low into the rush, with a crown of five pale-fire flames round the brow to mark it out.
- **Where it appears.** At most one a room, in bigger rooms, and only on Hard or harder, or from a run's second floor on (budget cost 6), with the same draws as before. It is named among the Hollow Crown's key enemies.

**Learned**

`noUnusedLocals` aside, TypeScript narrows `e.ai` after a `===` check, so a brain that calls another brain and then asks what state it left must cast back to `EnemyAi`.

`knight.test.ts`: the role and the brain; mid-rush, a held heavy and a bolt of magic from the front do nothing while the side and back take full damage; a sidestep after the lock leaves the hero untouched and the Knight stunned against the wall for `wallStunMs`; close in, a light from the front is blocked, magic is not, and its bash lands for `bashDamage`. check 320 (was 316), parity identical, test:net all passed, the client builds.

**Next**

E1g, the Warden's three phases. E1d waits on the Chill question. None of the four new figures has been seen in a browser yet.

## 2026-11-04: Session 94, the Bone Priest (E1e)

**What changed**

The leader role's first enemy. `priest` is an `EnemyKind` dressed as the leader ("Bone Priest"), with its numbers in `tuning.priest` and panel ranges.
- **The raising.** It keeps 8 m from the nearest hero, behind its pack, and fights no one. Every 4 s (`raiseEveryMs`) it picks the nearest fallen skeleton within 12 m (a Skeleton Warrior, Archer or Shieldbearer, not a Hound, a Brute or a boss) and chants for 1.5 s, with its arms raised and a violet circle on the remains (the magic tell and its shimmer). Then the remains stand again at half health (`raiseHp`), with Haunted's rise event and effect. A stagger breaks the chant. Killing the Priest stops it all.
- **Remains.** While a living Priest is in the room, a fallen skeleton is kept past its death time (`raisable`), so it is there to raise. Once the Priest falls, the remains go as usual. A room's clear count is unchanged: it counts the living, so the Priest holds the room and its remains do not. Under Haunted, Haunted's own rise comes first, and one the Priest has raised does not rise again under Haunted (`risen`).
- **The look.** A skeleton in a long dark robe and hood, carrying a staff topped with a skull and a violet light, in place of the warrior's sword and shield.
- **Where it appears.** One a room at most, in bigger rooms that already hold two others (budget cost 3), with the same draws as before. It is named among Emberhall's and the Hollow Crown's key enemies. The arena never spawns one.

**Learned**

The kill already resets `aiTime`, so "dead for half a second" (the Priest waits that long before choosing remains, so a body is seen to fall) is just `aiTime`. A raised skeleton killed again grants its XP again, from damage, so a Priest left alive is a slow XP source. That is worth watching in play: the answer could be no XP from a raised body, or a cap on raisings a Priest has.

`priest.test.ts`: the role, the brain and the violet tell; a warrior killed three times stands again each time at `raiseHp`, and after the Priest falls its next death is its last; the Priest keeps its distance; a raised one is never Haunted's to raise. check 316 (was 312), parity identical, test:net all passed, the client builds.

**Next**

E1f, the Barrow Knight (elite), which is the Shieldbearer and the Hound in one. E1d waits on the Chill question.

## 2026-11-04: Session 93, the Crypt Hound (E1c)

**What changed**

The charger role's first enemy. `hound` is an `EnemyKind` dressed as the charger ("Crypt Hound"), with its numbers in `tuning.hound` and panel ranges for each.
- **The rush.** It keeps 2.5 to 9 m from a hero, circling. With an attack token and a clear line of sight it winds up for 0.8 s and draws a yellow lane 11 m long along where it faces. For the first 60% of the windup the lane follows the hero, then it locks. Then it rushes the lane at 13 m/s, moving its body itself (faster than steering allows) and steering nothing. The first hero it meets takes 14, heavy, and is shoved 3.5 m (mode `hurt`); the rush ends there. A rush that meets nothing runs its 11 m and recovers.
- **The wall.** If the rush is blocked (a wall, a pillar, a step up), the Hound is stunned: a stagger cut to `wallStunMs` (2.2 s), with the stagger's damage bonus and the dizzy stars. That is the punish window, so a sidestep after the lane locks is the answer, ideally with a wall behind you.
- **The look.** A long, low dog skeleton: spine and ribs, four legs, a long skull with the burning eyes and a hanging jaw, a tail. It is built on the body, not on the biped rig, whose limbs are made and hidden so the shared update has something to pose. Its legs do not walk yet.
- **Lines on the ground.** `TelegraphView` now draws a body's own line (the Hound's rush and the Shieldbearer's bash) as a lane on the ground about a body wide, widening as it fires. An archer's line is still the aim line at bow height.
- **Where it appears.** Bigger rooms on generated floors may roll one or two (budget cost 2), with the same draws as before, so seeds build the same floors. It is named among the Saltmarsh Warrens' and the Hollow Crown's key enemies. The arena never spawns one, so parity is unchanged.

**Learned**

A stagger's length is `combat.staggerMs` for everyone. Starting the stagger with `aiTime` set to `staggerMs - wallStunMs` gives the wall stun its own length and reuses everything else the stagger does (poise refill, the views, the damage bonus) without a new state. The arena's middle has pillars, so a test rush is set up along the open edge.

`hound.test.ts`: the role, the brain and the yellow tell; the windup draws a lane `chargeLength` long, and a hero standing in it takes `chargeDamage` and is staggered; a sidestep after the lock leaves the hero untouched and the Hound stunned against the wall for `wallStunMs`; a rush into open floor runs its length and recovers. check 312 (was 308), parity identical, test:net all passed, the client builds.

**Next**

E1d, the Wraith (the caster), which needs Chill, its first state. Neither new figure has been seen in a browser yet (this box draws in software GL); the critic's next run should look at both, and the Hound's legs want a gait.

## 2026-11-04: Session 92, the Skeleton Shieldbearer (E1b)

**What changed**

The Crypt's first new enemy and the first new role brain. `shieldbearer` is an `EnemyKind` dressed as the shield role (`KIND_ROLE`, "Skeleton Shieldbearer" in the Crypt's roster), with its numbers in `tuning.shieldbearer` and panel ranges for each.
- **The shield.** In `damageEnemy` (`shieldTakes`), a hit whose push comes at its face inside `guardArcDeg` (130) is blocked: no damage, no poise, a short hitstop and a `guarded` event, which draws a pale deflect spark and plays a dull knock. That covers swings, arrows and henchmen alike. Its side and back are open. Magic (the staff) goes through the shield. A held heavy (C1, a charged string step) breaks the guard (a `guardBroken` event, an orange spark and a low crack) and lands, and the front stays open for `guardBreakMs` (2.5 s). A light chain's own finisher is still blocked, so tapping at its face does nothing. A staggered or frozen Shieldbearer is open too. Because it is judged in `damageEnemy`, the browser's prediction of its own swing agrees with the server.
- **The bash.** It walks its shield in (2.6 m/s), turning slowly (140°/s against a Skeleton Warrior's 420, and 50°/s while winding up), so a hero who circles it reaches its side. In range, with an attack token, it draws a red line 2.6 m ahead for 0.7 s, then bashes that line: 12 damage, heavy, so the hero is staggered and shoved 2.2 m.
- **The look.** The Skeleton Warrior's figure with its round shield grown into a tall one (shin to skull) and a rusted helm; the shield is held square in front, drawn back in the windup and driven forward in the bash.
- **Where it appears.** Bigger rooms on generated floors may roll one, at most two a room, at a budget cost of 3. That uses the same random draws as before, so a seed builds the same floor and rooms, with some grunts and archers now Shieldbearers. This holds until E1h composes rooms by role. It is named among the key enemies of the Saltmarsh Warrens, Emberhall and the Hollow Crown. The arena never spawns one, so the parity hashes are untouched.

**Learned**

`damageEnemy`'s return value is ignored by every caller, and each swing remembers who it hit (`attackHitIds`), so a blocked hit can return true and still count as contact without the swing hitting again on the next tick. A hit's push direction (`dirX`, `dirZ`) is set for melee and projectiles alike, which made it the simplest measure of "from the front".

`shieldbearer.test.ts`: the role and brain, the Crypt's name and a red tell; a three-hit chain from the front blocked (finisher included) while the same hit from the side and from behind lands; an arrow from the front blocked and a bolt of magic not; a held heavy breaks the guard and lands, the front stays open until `guardBreakMs` runs out, then blocks again; the windup draws its line and the bash takes exactly `bashDamage` and staggers the hero (mode `hurt`). check 308 (was 302), parity identical, test:net all passed, the client builds.

**Next**

E1c, the Crypt Hound. Not looked at in a browser on this box (headless software GL); the critic's next run will see whether the shield reads from the front and the bash's line is clear.

## 2026-11-04: Session 91, a harder portal's enemies hit harder (G3)

**What changed**

A portal's difficulty now makes every enemy on its floors tougher, not only more of them (Michael, 2 Nov: the story dungeons were "very very easy"). `createEnemy` multiplies an enemy's health by the difficulty's own `DIFFICULTIES[].mult` (Easy 0.75, Normal 1, Hard 1.5, Nightmare 2, Legendary 2.5) and keeps it as `EnemyState.hitMult`, which the grunt's slash, every shove (the Bone Brute's slam, the Warden's sweep and slams) and an archer's arrow multiply their damage by. The room budget's scaling stays as it was, so a Nightmare room has twice the enemies, each with twice the health and twice the bite. Floors only (the multiplier comes from the floor's `FloorSpec.difficulty`), set on the server where an enemy is made, and behind `tuning.dungeon.difficultyScalesEnemies`; the arena never sets it and `hitMult` is left off the state at 1, so the parity hashes are untouched. The story dungeons' difficulties are unchanged: the Old Cellar, Mossgate and the Saltmarsh Warrens at Normal, Emberhall and the Hollow Crown at Hard, which already steps up along the list with the first at Normal and the last two at Hard; the Hard two now bite at 1.5x. Raising any of them further would also lock it behind a higher shrine, since the shrine caps a story dungeon's difficulty as it does a random one's.

**Learned**

A freshly joined hero is invulnerable for a moment (`invulnTime`), so a test that wants a hit to land clears it first. `npm run test:net` left its dev server running on 2599 after the setup run, and the next run failed with EADDRINUSE until it was stopped; worth knowing before reading a red test:net as a regression.

`difficultyScale.test.ts`: the same seed's grunt has twice the health and twice the slash on Nightmare as on Normal; Easy, Hard and Legendary follow the list and no difficulty reads as Normal; the switch off scales nothing, and the arena's enemies carry no `hitMult`. check 302 (was 299), parity identical, test:net all passed.

**Next**

E1b, the Skeleton Shieldbearer. Michael may want a story dungeon past Hard (the Hollow Crown at Nightmare); that is a one-number change in `STORY`, but it raises the shrine tier that opens it.

## 2026-11-03: Session 90, E1a's question answered (deep-work session)

**What changed**

Michael answered the one question E1a left (decisions.md, "Which story dungeon is which dungeon type?"): **A**, all five story dungeons are Haunted Crypts for now, with the Old Cellar's and the Saltmarsh Warrens' words rewritten to the dead, which is how Session 89 built it. No code changed; the question moved to Answered with his line, the backlog item says so, and the branch goes to review.

**Learned**

Building the recommended answer before asking cost nothing here: the answer needed no second pass.

**Next**

Review and merge of PR #150. Then E1b, the Skeleton Shieldbearer, the first new brain.

## 2026-11-03: Session 89, enemy roles and dungeon types (E1a, deep-work session)

**What changed**

The groundwork for the Crypt roster (card `fable/e1a-roles`, branch `auto/fable-e1a-roles`). Nothing a player fights changes; the parity hashes are identical, not re-recorded.
- **Roles.** `shared/src/sim/roles.ts`: the eight roles of the design doc plus `boss`, `KIND_ROLE` (grunt fodder, archer archer, brute heavy, Warden boss), and `ROSTERS`, a dungeon type's names for its kinds. `enemies.ts` steps each enemy through `brainFor(kind)`, its role's brain (`ROLE_BRAINS`); the role, not the kind, now decides who gets up armoured (G1), who never rises again under Haunted, and whose body gives way when pushed. Shield, charger, caster, leader and elite have no brain yet: each arrives with its first enemy (E1b to E1f), and the unit test fails if a kind is dressed as a role with none.
- **The colour language.** `telegraphColour(e)`: red a strike (a Skeleton Warrior's cut, the Warden's sweep), orange heavy (the Bone Brute's and the Warden's slams, anything armoured after a stagger), yellow a projectile or charge (the archer's line, which was red), violet magic (nothing uses it yet). `TelegraphView` draws in it and `Sfx` plays a sound a colour: the slice's growl for a strike, a low growl and rumble for a heavy, a rising whistle for a shot, a shimmer for magic. So the Brute's slam circle is orange now and the archer's line yellow.
- **Dungeon types.** `shared/src/level/dungeonTypes.ts`: the design doc's eight, only the Haunted Crypt open. `DungeonType` is optional on `RunPlan`, `FloorSpec` and a random `PortalChoice`, absent meaning the Crypt, so old saves, hand-built dungeons, the arena and a browser from before all read as the Crypt. `readPortalChoice` (so `validate.ts`) refuses a locked or unknown type; `readRunPlan` ignores one. The type names the run and never touches the generator.
- **Wren's tab and the ring.** The Random tab's Theme row (nine made-up themes) is now "Dungeon type": the eight, the Crypt open, the shared three "not yet", the regional four "Verdant Vale only" and so on, dimmed; left and right move among the open ones, a click works too. Each story dungeon has its type (all five the Crypt, decision pending) shown on its card, and its key enemies by the Crypt's names (Skeleton Warriors, Skeleton Archers, Bone Brutes). The ring's words say it: "A small Haunted Crypt, 2 floors, Normal", "Mossgate Barrow, a Haunted Crypt"; arriving on a floor, "Haunted Crypt, floor 1 of 3".

**Learned**

The parity hash is the JSON of the whole state, events included, so a telegraph event cannot carry its colour without moving the golden hashes; the sound looks the enemy up in the drawn world instead, with the growl when it is not there. A `FloorSpec` echoes into the floor it builds (`FloorDef.spec`), so "the same floor" in the test is everything but that echo. `roles.test.ts`: every kind resolves to its role's brain, the Crypt's names, the colours, eight types with one open, three seeds built the same with and without a type, story types carried to every floor and over the ring, a locked type refused from a browser and ignored from create options. check 299 (was 290), parity identical, test:net all passed. The lag lab here (60 s a condition, headless pages at 6 to 7 fps, so the numbers measure this box) against main on the same box: corrections a minute 166 / 179 / 200 / 152 at 0, 50, 150 ms and the loss row (main 154 / 128 / 176 / 165), holds 8 / 5 / 7 / 9 (main 5 / 4 / 10 / 8), view lag within 40 ms of main's; one snap at 0 ms on the branch was Alpha going down (hp 0, a down), none from the network. Nothing in the netcode moved, and the spread between the two is the box's. The first lab run timed out at "Bravo joined", Vite's cold start as before.

**Next**

Michael's answer on which story dungeon is which type (decisions.md, Pending; built as A). Then E1b, the Skeleton Shieldbearer, the first new brain.

## 2026-11-03: Session 88, henchmen harder to get

**What changed**

G2, Michael's call on henchmen (2 Nov: the same strength, harder to get). `tavernHenchmen` is now none at tier I, then one a tier (1, 2, 3 at II, III, IV), and `village.hireCoin` is 150 (was 60, on the panel). At tier I Old Fenn's card shows "Hire companions" blocked with "Hire from tier II", the hire screen says the same if reached, and the tavern's words at tier I are "a fire and a bed; henchmen for hire from tier II". The server's `onHire` already capped by `tavernHenchmen`, so it refuses a hire at tier I with no change of its own. Their fighting is unchanged, and a village saved before keeps the henchmen it has hired: only a new hire is checked.

**Learned**

The netcode smoke's tavern steps now walk the new rule: no hire at tier I, one at II, two at III (tuning tier III's lumber and stone to nothing for that one raise, since the test village has spent its own), and Hale's village, which hires the henchman that follows the party through every ring, starts with its tavern at II. `test:net` all passed.

**Next**

G3, difficulty that hits harder; then the E1 roster once E1a's deep-work session lands.

## 2026-11-03: Session 87, Brutes and the Warden get up armoured

**What changed**

G1, Michael's call on boss poise (2 Nov): a Brute or the Warden getting up from a broken stagger has `combat.postStaggerArmourMs` (4000, panel 0 to 10000) of hyper-armour, `EnemyState.armour` (seconds left, optional, gone when it runs out). While it lasts a hit still does damage but drains no poise, pushes nothing, freezes nothing and cannot flinch it; a parry stops the blow but does not stagger it or drain the Warden's poise; a launched corpse does not stagger it. So an attack it winds up always comes out. Its telegraphs draw orange instead of red while armoured (`TelegraphView`), the colour language's heavy. Grunts and archers are unchanged. `combat.postStaggerArmour` is off in the parity test (hashes unchanged).

**Learned**

The armour counts down only on ticks the enemy is not in hitstop, so a flurry of hits stretches it a little (each heavy adds its hitstop); the panel value is the floor of the window, not the ceiling. `sim/staggerArmour.test.ts`: a Brute and the Warden broken, risen, hit five times (hurt, poise untouched, not staggered, not pushed), then broken again once the armour is gone; a grunt and a switched-off Brute rise without it.

**Next**

G2, henchmen harder to get; G3, difficulty that hits harder.

## 2026-11-03: Session 86, measuring the crowded fight

**What changed**

The gate evening's third bug (Michael, 2 Nov: "slightly delayed death animations and drop spawns after destroying boxes" with henchmen in a crowd) says measure first. Measured the server with a throwaway probe (not committed): the arena, one hero and three henchmen (sword, bow, staff), 24 enemies placed and the waves left to add more, 1200 ticks.
- `HostSession.tick`: 0.8 ms median, 1.8 ms p95, 2.6 ms p99, 10 ms worst, against 16.7 ms a tick. The server keeps up with 55 live enemies.
- The snapshot (`SimState` as JSON): 46 KB, of which enemies are 37 KB (about 670 bytes each) and the four players 6 KB (a henchman about 1.7 KB, its brain included). The netcode notes' "about 5 KB" was a party of four mid-wave in the slice.
Docs only: the numbers are on the backlog item, which stays open, and a new **(Fable)** item asks for snapshots that stay small in a crowd, since a change to what a snapshot carries is netcode.

**Learned**

A death, a smash's spray and a drop are server-only and drawn when the drawn clock reaches them, so on the hosted build they always show a round trip plus 80 to 150 ms after the blow; with 46 KB snapshots on a home connection, any queueing adds to that. Headless Chromium here runs software GL at about 9 fps, so the browser side (frame rate, how far behind the drawn clock runs) needs a real machine.

**Next**

G1, armour after a stagger; then G2 and G3.

## 2026-11-03: Session 85, the d-pad moves in the hero screen

**What changed**

The gate evening's bug (Michael, 2 Nov): on the hero screen the d-pad changed tabs (left, up, right were the three tabs) instead of moving the cursor. Now, on a pad only:
- **The d-pad moves the cursor** in the bag, the worn slots and both boards, with the stick's repeat (`menuUp`/`Down`/`Left`/`Right`, buttons 12 to 15, read as held in `EquipScreen.handle`). Off the screen they are still zoom, drink and the map, which already wait while it is up.
- **LB and RB step through the tabs** (`tabPrev`, `tabNext`), round from the first to the last; they are also ability 1 and 2, so the screen reads them first and nothing else happens on that press.
- **X drops** (or takes a rank off, or unslots) and **Y twice resets a board**, the jobs LB and RB had; the two-press reset of 30 Oct is kept, on Y. The hints and the controls table say so.
The keyboard is unchanged: 1 to 3 for tabs, Q drops, E twice resets. The new pad-only actions have no keys.

**Learned**

`tests/padmenus.e2e.ts` has a new test that presses each pad button through the screen's handler with exactly the actions `gamepadBindings` gives it (imported from Vite in the page). Holding a stand-in pad's button and polling the screen was flaky in headless Chromium here (a press sometimes not seen within 5 s), so the handler is driven directly, as the first pad test does. A cold first run of the file can time out the existing B test too; it passes warm.

**Next**

Late deaths and drops in a crowd (measure first), then G1 to G3.

## 2026-11-03: Session 84, bodies and heroes stay inside the walls

**What changed**

The gate evening's bug (Michael, 2 Nov): skeletons knocked behind a wall rose there on Haunted, and a hero attacking one through the wall snapped out after it. Under one switch, `combat.sweepFastMoves` (on; the parity test turns it off):
- **A knockback or launch slide stops at the wall.** `sweptDistance` (`level/geometry.ts`) casts a probe of half the body's radius along the tick's move and cuts the move at the first movement-blocking collider; `stepEnemies` uses it on `kbx`/`kbz` and drops the slide where it meets stone.
- **So does a hero's lunge**, in `stepPlayer`'s attack step, which prediction runs too, so the server and the browser cut it at the same point.
- **Soft targeting picks only what the hero can see** (`pickSoftTarget`'s chest-to-chest line, walls and pillars blocking), for attacks and abilities alike; a lock-on still takes its target, and its lunge stops at the wall.
`sim/sweptMoves.test.ts` puts a 0.2 m wall in the arena: a warhammer heavy's launch tunnels through it with the switch off and stops short with it on; a sword swing at a grunt behind it takes no soft target, and a locked one never carries the hero past it. The free-aim test's archer had stood in the antechamber with its grunt behind the antechamber's wall; it now stands in the arena.

**Learned**

A launch starts at about 45 m/s (5 m against a friction of 9; 67 m/s with the warhammer), so a corpse moves 0.75 to 1.1 m in its first tick, more than a body's radius plus half a thin wall, and `resolveCircle` then pushes it out of the far side. The probe is half the body's radius so a body resting against a wall after `resolveCircle` is not already touching it and can still slide away. The item's safety net (put back a body found outside the walkable area) was not built: `pieceAt` returns -1 inside a doorway as well as outside the floor, so it cannot tell them apart, and with the cause gone it is only worth adding if a body is seen outside again.

**Next**

The D-pad on the hero screen, then the crowd measurement, then G1 to G3.

## 2026-11-02: local session, the Phase 2 gate evening filed, and the builder's lock on a branch

**What changed**

Michael played the gate evening solo with three henchmen on the hosted build and passed it ("Pass; bugs first"). Filed in `playtest-notes.md` with his notes against the three gate questions. Four of the notes changed rules already built, so they were asked in chat (decisions.md, "After the Phase 2 gate evening"): the gate passes; Brutes and bosses get about 4 s of hyper-armour after a stagger; henchmen keep their strength but are harder to get (none at Tavern tier I, one a tier after, more coin), which was not the recommendation; and each difficulty also multiplies enemy damage and health. The backlog closes Phase 2 and makes the E1 section current. Three bugs are under Found in play (bodies and a hero through walls, the D-pad on the hero screen, late deaths and drops in a crowd), then G1 to G3 for the three calls and G4 and G5 (a boss for every story dungeon, more dungeon styles and features) as design items.

The builder's lock: its tag push had been refused (HTTP 403) on every run since 31 Oct, because the cloud's git proxy refuses tag pushes and lets `auto/*` branch pushes through. The builder routine's prompt now takes the lock as the branch `auto/builder-lock`, a chain of empty commits saying `taken` or `released`, moved only by fast-forward pushes, so of two runs racing, the second is refused as non-fast-forward. CLAUDE.md's builder line says so.

**Learned**

Michael's own diagnosis of the skeleton behind the wall: on Haunted an enemy knocked outside the play area rises there. Reading the code: a dead enemy's knockback slide and a hero's lunge both move a body far in one tick, and `resolveCircle` afterwards can push it out on the far side of a thin wall; the lunge also takes a soft target with no line-of-sight check, which is how he was pulled through after it. Difficulty today only adds enemies (`DIFFICULTIES[].mult` on a room's budget), which with +10 health a level is why story dungeons felt "very very easy".

**Next**

The builder takes the three Found-in-play bugs, then G1 to G3, once this branch is on main (until then it still sees Phase 2 as current and the gate unrecorded). E1a is **(Fable)**: the producer cards it for Michael to start. The builds pass, G4 and G5 are design items to ask.

## 2026-11-02: Session 83, the shut gate's words read whole

**What changed**

The critic's bug (2 Nov, fae1ee7): the words over a shut rest or boss gate sat 0.6 m above the gate, inside the 1.3 m of wall over the 3.2 m doorway, so only "Clear" stood out of the stone. `FloorView` now hangs them inside the doorway, 0.7 m under the lintel, sized to fit nine tenths of the doorway's width (0.45 m tall at most), drawn over the bars rather than cut by them, and shown only within `look.exitLabelRange` (14 m, on the panel) of the gate, since they now draw through walls. Client and look only.

**Learned**

Checked by eye in headless Chromium on seed 4242's floor 1, standing at the gate head-on and turned half a radian: "Clear 1 more fight room" reads in full from both. A sprite in a doorway's plane with the depth test on would fight the bars for every pixel, so depth testing is off and the range keeps it from showing through other rooms.

**Next**

Phase 2's list is the builds pass (waiting on the feel pass being played) and Michael's gate evening.

## 2026-11-02: Session 82, the smoke walk reaches the rest room again

**What changed**

The critic's bug (2 Nov, fae1ee7): the smoke e2e's floor walk ("the rest room's ring home") had timed out at 120 s since Session 71's exit lock, because seed 4242's way to the rest room passes no fight room, so the gate never opened. The test now tunes `dungeon.clearsBeforeExit` to 0 with the small floor and puts it back to 1 afterwards. Test code only.

**Learned**

The walk now passes in 1.4 min on this box. Session 80's note that this test timed out "with or without the change" was this lock, not the box.

**Next**

The locked exit's words that read only "Clear".

## 2026-11-01: Session 81, buildings that look their part

**What changed**

Michael's A on "Buildings that look their part" (1 Nov): a look for each building within today's four tiers, one step at tier III, marble waiting for tiers past IV.
- **Each its trade from the first build** (`VillageView.buildTrade`): the Storehouse sits squat on a 1.5 m stone footing with an iron-banded door, barred windows and a gold coin on a bracket; the General Store has a red-and-cream awning on two posts over its shopfront, a window either side and crates and a barrel out front; the Tavern has the Rusted Stag's hanging sign on an iron arm, lit windows and a chimney.
- **The step at tier III** (`buildingLook` in `game/villageSave.ts`, the one table the views read; `villageLook.stepTier`, 3, on the panel): the Storehouse's timber gives way to dressed stone with pale quoins up each corner; the Store gains dormers (rooms upstairs) and a chimney; the Tavern a stone ground floor with quoins, dormers and a second chimney. The step shows with the tier's reveal, so an upgrade ceremony to III raises the scaffold over the old look and takes it down on the new one.
- Client and look only: no collider, door or server change; the shrine is untouched.

**Learned**

Everything added stays inside each building's footprint (dormers on the slopes, not a wing), so the village's colliders, doors and the scaffold's size need nothing. Checked by eye in headless Chromium at tiers I and III from two angles. A `test:net` run that is killed leaves its server on port 2599, and the next run fails with EADDRINUSE until it is stopped.

**Next**

Phase 2's list is now the builds pass (waiting on the feel pass being played) and Michael's gate evening.

## 2026-11-01: Session 80, the gold ring home pays the browser again

**What changed**

The critic's bug (1 Nov, auto/build 46f3070): the gold ring banks as it fires, so its `banked` event rides the snapshot just ahead of `handoff`, and the browser holds server events until the drawn time reaches them (80 to 150 ms). `ClientSession.leaveRoom` emptied that inbox, so the coin, the banking of carried finds, the bag's lumber and stone and the run tally were all lost, and arriving in the village then threw the still-carried finds away as unbanked. Now `leaveRoom` keeps the old room's undrawn events that the save reads (`keptAcrossHandoff`: banked, findsLost, bagLost, pickup, lootTaken, levelUp, potions, runWon, runLost) with the player's id there; `Game.update` takes them (`takeDeparted`) before it rebuilds for the next room, so the bank lands before the village's arrival forgets unbanked finds. `progress` takes the id and runs without a hero between rooms. Effects (hurts, sounds) of the old room are still dropped. Check 9d in `test:net`: an undrawn `banked` and `heroHurt` at the hand-off leave only the `banked`, once.

**Learned**

The smoke e2e's floor walk ("the rest room's ring home") times out at 120 s on this box with or without the change, so a coin assertion there could not be proven here and was left out; the check sits in `test:net` against the real `ClientSession` instead. The last few seconds of XP before a hand-off are still not synced into the save (the hero is gone by then); the 5 s save timer usually covers it.

**Next**

Phase 2's other items wait on Michael: "Buildings that look their part" and character creation (both pending), then the gate playtest.

## 2026-11-01: Session 79, character creation asked: Phase 2 or Phase 4

**What changed**

Docs only. Phase 2 had nothing buildable: "Buildings that look their part" is still pending, the builds pass waits on the feel pass being played, and the gate is Michael's. The last open item, character creation with the intro and the tutorial (Michael, 30 Oct, marked "likely Phase 4"), had never been asked, so it is now under Pending in `decisions.md` with three options (A, move it to Phase 4, recommended). check 281/281, test:net all passed on the base.

**Learned**

Races would be the first thing to change the fight per hero rather than per weapon or gear, so whichever phase takes them, their numbers go behind a switch the parity test turns off, as gear's did.

**Next**

Build "Buildings that look their part" when it is answered; move or build character creation by the answer. After that Phase 2's list is the gate playtest.

## 2026-10-31: Session 78, drop a stack of lumber or stone, and the bag-full word

**What changed**

The rest of Session 73 (Michael's A on "Lumber, stone and potions in the bag"), and one hole in it closed.
- **The hole:** lumber and stone still lying on the floor banked anyway (`runPurse` counted all the spray on the ground), so a full bag cost nothing. With `loop.materialsInBag` on, only coin left lying banks; lumber and stone go home only in a bag. A deeper ring leaves them too.
- **Drop a stack:** on the hero screen a lumber or stone cell takes Q, LB or the Drop button, as a find does. The browser takes the stack out and sends `dropMats` (kind, 1 to 99, checked in `validate.ts`); `dropMaterials` in `sim/smash.ts` lays it as one pile at the hero's feet, out of the party's found tally (then the purse from the floors before), capped by what the run has found and by a stack. The browser re-sends its loadout so the server knows the room. The one who dropped it takes it back only once they have stepped 1.8 m away (`FloorLoot.waitAway`), and a pile goes into a bag as far as its room allows, the rest staying on the floor.
- **The bag-full word:** standing on lumber or stone the bag has no room for, the floor's prompt says "Your bag is full: the lumber stays on the floor · I to drop a stack or a find". The browser works it out from its own bag; the server still decides every pickup.
- Tests: four in `sim/bagRoom.test.ts` (the drop and the wait, a pile taken in part, the caps, lying lumber not banked, the message's check); `smashLoot.test.ts`'s rest-room case now expects the lying lumber to stay. check 281/281, test:net all passed.

**Learned**

`runPurse` counting the ground's spray was written for D4, when everything picked itself up; Session 73's "a full bag leaves it on the floor" needed that rule turned off with it, and no test caught it because both were right on their own.

**Next**

Phase 2's builder items are done. Left: the builds pass (**(design)**, cut after the feel pass), "Buildings that look their part" (asked this run in `decisions.md`), character creation (likely Phase 4), and the gate playtest.

## 2026-10-31: Session 77, the gamepad's default layout

**What changed**

Input and the screens that name the buttons. Michael's A on "The gamepad's default layout" (control room, 31 Oct): his layout exactly.
- `bindings.ts`: RT attacks (a hold is the heavy, as before); X is the off-hand's ability (RT's until now); Start pauses; d-pad right opens the map (the village from above, or the floor's corner and whole). LT block, LB and RB the abilities, the stick clicks, Y, B, A, View and the d-pad's up, down and left are as they were.
- A new `pause` action (Start; the keyboard's pause stays Esc): Start opens the pause card with its settings when no screen is up, and Start, A or B closes it. The map waits while a screen or the pause card is up, so d-pad right stays the hero screen's third tab there.
- The hero screen's "wear at once" follows attack to RT ("J or RT"), as do the stash's and the tavern's quick actions; the controls list, the village map's header and Fenn's "let go" say so.
- Tests: a pad e2e case (a stand-in pad: Start pauses and resumes, d-pad right opens the village map and B closes it, RT starts a swing); the earlier pad case still passes. check 277/277.

**Learned**

Two actions on one button work when one of them waits for the screen it belongs to: d-pad left was already drink and the first tab, and d-pad right is now the map and the third.

**Next**

Phase 2's builder items are done: what is left is the builds pass and "buildings that look their part" (both **(design)**, not yet asked), and the gate playtest. Left from this run: a Drop for a lumber or stone stack, a "bag full" word over materials left on the floor.

## 2026-10-31: Session 76, Wren's Random tab opens at Portal tier III

**What changed**

Wren's portal menu and the village room. The second half of Michael's A on "The village's start and the Random tab" (control room, 31 Oct).
- `randomOpen` in `game/portalChoice.ts`: the Random tab opens at `village.randomFromTier` (3, panel 1 to 4). `VillageRoom.onPortalChoice` refuses a random choice below it, so the lock is the server's.
- `PortalScreen`: the Random tab is still there to look at, dashed and dimmed, and shows "Opens at Portal tier III" and how to get there; F does nothing on it. The story dungeons are as they were. Every village today has a tier I shrine, so Random is shut for everyone until a shrine is raised twice.
- Tests: `randomOpen` by tier in `game/plots.test.ts`; the netcode smoke test's village has a tier III shrine, and the refused difficulty is now Legendary. check 277/277, test:net all passed.

**Learned**

Nothing new; the shrine's cap on difficulty already showed how the menu and the room share one rule.

**Next**

The gamepad layout (Michael's A: RT attacks, X the off-hand, Start pauses, d-pad right the map).

## 2026-10-31: Session 75, empty plots, part two: the village starts with only the portal

**What changed**

The browser, and `village.startWithPlots` turned on. Michael's A on "The village's start" (control room, 31 Oct).
- A browser with no village yet starts one with Wren's portal and three empty plots; a village saved before today keeps its buildings (`Profile.loadVillage`, and a P1-era save is read as built).
- `VillageView`: each building's meshes are one group, hidden at tier 0, and a plot is drawn in its place: the footprint's turned earth, a stake at each corner with a rope between, and a board on a post by where the door will be ("General Store: a plot"). The ceremony for a first build raises the scaffold over the plot and reveals the building, as any tier does.
- The keeper waits on the plot, 2 m out from where the door will be (`plotSpot` in `level/village.ts`, `VillageView.keeperSpot`), until the first build is revealed, then keeps the counter inside. Talking finds them there.
- Their card says "This is where the General Store will stand. Raise it for 10 lumber and 8 stone, and I'll open: ..." and offers only "Build the General Store" and Leave; the path shows tier I's price; Confirm reads "Confirm: build the General Store". Their menu never opens at a plot. The village map shows "plot" and what tier I brings.
- A Storehouse still a plot keeps the base pocket of 3 (not 0, as part one had it), so a new hero's first wipe never takes the bow and staff they started with.
- Tests: a smoke e2e case (a fresh browser's village is the shrine and three plots, Aldous waits out on the square, his card offers only the build); the netcode smoke test's villages are saved as built, as they walk into the store and the tavern. check 276/276, test:net all passed, the new e2e and the solo e2e passed.

**Learned**

Hiding a building's group and showing a plot's keeps the ceremony as it was: holding the tier on show at 0 until the reveal gives a plot under scaffolding, then the building.

**Next**

The Random tab at Portal tier III (the same answer), then the gamepad layout.

## 2026-10-31: Session 74, empty plots, part one: the rules

**What changed**

Shared village save, the sim's doors, the village room. Michael's A on "The village's start and the Random tab" (control room, 31 Oct): a new village is Wren's portal and empty plots for the other three, each raised by a first build; the Random tab opens at Portal tier III. This session is the plots' rules, behind `village.startWithPlots` (off), so nothing changes in play until part two draws them.
- `villageSave.ts`: tier 0 is an empty plot, allowed for all but the shrine (`minTier`); `emptyVillage` starts the store, storehouse and tavern at 0 with the switch on; a save that leaves a tier out had it built, so an old village keeps its buildings. A plot gives nothing (`storeStock`, `stashSpaces`, `pocketSpaces`, `tavernHenchmen`, `henchmanCap` all 0) and says "an empty plot, waiting to be built"; its first build costs `village.plotLumber` (10), `plotStone` (8) and `plotCoin` (0), on the panel. `plotsOf` lists them.
- `SimState.plots`, set by `VillageRoom.settlePlots` from the save on the first hello and every build: `stepDoors` leaves a plot's front door shut (`doorBuilding` in `level/village.ts` finds a door's building). `VillageRoom` refuses buy and sell at a plot's store; the Tavern's hires were already capped by tier.
- Tests: `game/plots.test.ts` (4: the start, reading saves, the first build's price and what a plot gives, a plot's door). check 276/276; test:net all passed (on the second run; the first lost a bot walking to Wren, with three orphaned smoke servers on the box).

**Learned**

Keeping the building's collider on a plot keeps the world's colliders the same for prediction and the server, so a plot can be a fenced, marked footprint and nothing in movement changes. In this box the smoke test leaves its server running after it passes, so each later run needs another port.

**Next**

Part two, the browser: draw each plot (a fenced footprint and a sign) instead of the building, the keeper waiting on it whose card offers only the build, the map and the store, stash and tavern menus closed at a plot; then turn `village.startWithPlots` on. Then the Random tab at Portal tier III.

## 2026-10-31: Session 73, lumber and stone in the bag

**What changed**

Shared sim, the loadout, the bag and the hero screen. Michael's A on "Lumber, stone and potions in the bag" (control room, 31 Oct): materials in the bag in stacks of 50, picked up by whoever walks over them, a full bag leaves them on the floor; potions stay on the belt, coin stays a count.
- `sim/bagRoom.ts`: `BagRoom` (empty spaces past the pocket, room left in the part-filled lumber and stone stacks), `bagRoomOf`, `roomFor`, `materialSpaces`. The bag is the browser's until Phase 3, so the browser sends its room on the loadout (`Loadout.bagRoom`, checked whole in `readLoadout`: at most `BAG_SIZE` spaces, a stack's room) and the server spends it: `stepLoot` hands a piece of lumber or stone only to a hero whose bag has room (`PlayerState.bagRoom`), and a carried find takes a space (`spaceTaken` in `stepDrops`). Coin is taken as before. A browser that sends no room is not limited, so bots and the arena are unchanged.
- `loop.materialsInBag` (on) and `loop.bagStack` (50, panel 10 to 99).
- The run's count is unchanged: what is picked up still adds to the party's `found`, carried floor to floor and banked into the run's village at the gold ring home; a wipe loses it.
- `Profile.mats`: the lumber and stone the browser was handed (`lootTaken`), filling the bag's last empty spaces past the pocket, a stack a space; finds, a piece taken off and a stash move into the bag count those spaces as full (`gearRoom`). The bank and a lost bag empty them (`takeMaterials`).
- The hero screen draws each stack (wood or grey, its count) and says it goes to the village at the gold ring home; "N of 28 spaces free" counts them.
- Tests: `sim/bagRoom.test.ts` (6: stacks, a full bag leaves lumber, coin still taken, two units of room take two, a new stack of 50, the loadout's check). check 272/272, test:net all passed.

**Learned**

The server never needed the bag itself, only its room: the browser states it, the server spends it piece by piece, so "is there room" stays the server's call within the accepted Phase 2 exception, and a loadout sent mid-floor re-states it from the real bag. The baseline test:net left its dev server running on port 2599 in this box, so the change's test:net ran the same script on 2619.

**Next**

Not in: a Drop for a stack on the hero screen (to make room for a find mid-run), a "bag full" word over lumber left on the floor, and materials left in a save by a tab closed mid-run (they wait for the next bank or wipe and are then dropped uncounted). Then empty plots with Random at Portal tier III, then the gamepad layout.

## 2026-10-31: Session 72, the Warden's drops and the way home

**What changed**

Shared sim and portals, the run's corner. Michael's A on "The boss's drops and the way home" (control room, 31 Oct), with his note: "a small delay on the ring appearing as well, with a countdown timer ... like a 10 second count".
- The Warden's hall drops `bossDropCount` rares a player (Easy and Normal 1, Hard 2, Nightmare and Legendary 3, at most `loop.bossDropsMax`), a step apart, each of a material from `loop.bossDropMinTier` (IV) up: `rollGear` and `spawnDrop` take an optional `minTier`, so every other roll is unchanged. Cursed's extra drop stays.
- The Warden's fall no longer banks at once, which would have swept the drops into the bags (option B). The drops lie on the floor and the gold ring banks the whole run as it is taken (`leaveFloor`), as a rest room's does.
- `portalsFor`: on a won floor the ring waits `loop.homeRingDelayS` (10 s) after the fall, then opens `loop.homeRingOffset` (8 m) from where the Warden fell, toward the hall's middle (or its doorway), kept off the walls. `homeRingIn` gives the count.
- `RunUi`: no Victory card over a won floor. "Dungeon cleared · 4:12 · the way home opens in 7" in the top-right corner under the timer, then "the gold ring home is open" for 4 s. The run's summary still greets the party in the village. A wipe keeps its card and its button home.
- Tests: the Warden test waits out the count, finds the ring in the hall at least 5 m from the fall, and one tier IV+ rare each at Normal; `bossDrops.test.ts` for the count by difficulty. check 266/266, test:net all passed.

**Learned**

Michael's A put the drops on the floor and the old bank at the fall would have quietly made it B; banking at the ring makes the rest room and the Warden's hall the same rule: only the way home banks.

**Next**

Materials in the bag (A: lumber and stone stack to 50 in bag spaces, picked up by whoever walks over them, a full bag leaves them; potions stay on the belt; coin stays a count), then the village's start and Random at Portal tier III (A), his gamepad layout (A).

## 2026-10-31: Session 71, the way out waits for a fight

**What changed**

Shared level and sim, the floor's view. Michael's A on "Clear the floor before the rest or boss room?" (control room, 31 Oct).
- `floorRun.clearsLeft`: fight rooms still owed before the way out (the rest room, or the Warden's hall on the last floor) opens: `dungeon.clearsBeforeExit` (1), `clearsBeforeExitDeep` (2) from floor `clearsDeepFrom` (3), never more than the floor's fight rooms, the Warden's hall not counted. All three on the panel.
- `buildFloorWorld` keeps the exit's doorway gates as `World.exitGates` and the open floor with them shut as `collidersLocked`; `floorWorldNow` adds them while `clearsLeft` is above 0 (to a fight room's shut set too). It reads only `SimState.floor.cleared`, so the server, prediction and the camera agree as they do for a fight room's doors; the arena never has a floor, so the parity hashes are untouched.
- `FloorView`: the exit's portcullis drops while it is locked, and gold words over the doorway say "Clear N more fight rooms", redrawn only when the count changes.
- Tests: `exitLock.test.ts` (3): a hero running at the rest room's door from outside stays out until one room is cleared and walks in after; floor 3 asks two, capped by the floor; the Warden's hall is shut the same way. test:net's bots walk the shortest route, which may pass no fight, so the smoke test tunes the lock to 0 for its walks. check 265/265, test:net all passed.

**Learned**

Every piece already had its doorway gates built (only fight rooms ever used them), so the lock is the rest room's own gates and its portcullis meshes were already in the view.

**Next**

The boss's drops and the way home (A, with Michael's note: a 10 s countdown before the ring opens), then materials in the bag (A), the village's start and Random at Portal tier III (A), his gamepad layout (A).

## 2026-10-31: Session 70, the rest room is the way out

**What changed**

Shared sim, `HostSession`, `FloorRoom`, client words. Michael's A on "The rest room" (control room, 31 Oct): no heal, nothing banks until home.
- `dungeon.restHeal` is 0 and `loop.bankAtRest` (new, off) keeps P1's rest-room bank behind a switch. Reaching the rest room still raises `rested` (the banner now says "A way out · nothing is banked yet" and that the gold ring banks the run, the violet ring putting all of it at stake).
- `floorRun.ts`: `runPurse` (pure) is the run's unbanked pay, the purse the floors before handed on plus this floor's rooms and smashing at its depth bonus; `bank` pays it, so the Warden's fall banks the whole run too; a wipe drops the purse with the finds. `leaveFloor` runs as a ring is taken: home banks (once: `FloorRunState.home`, so a failed hand-off retaken pays nothing twice), deeper picks up each player's finds still on the ground as carried.
- `HostSession.stepPortal` calls it before `onPortal`, keeps the events in the tick's (so `FloorRoom.onEvents` credits the village) and sends a snapshot at once, so the bank reaches the browser ahead of the hand-off. `runPurse()` and `receivePurse()` for the room.
- `FloorRoom` hands the purse to the next floor through a static map keyed by village code and floor, never create options, which a browser can send for itself.
- Henchman XP needed nothing: it travels in the cards and banks with the run's last `banked` event. The browser's carried marks already lasted across floors.
- Words: the wipe's toast, the hero screen's carried note, a room's clear banner ("Potions and revives are the only heal").
- Tests: the five files that pin P1's bank and D7's heal turn the old switches on; `restRoomStakes.test.ts` (4) proves no heal and no bank on arrival, the gold ring's bank in a snapshot sent first and paid once, the purse carried deeper and banked from floor 2, and lost with a wipe. test:net's run now checks the rest room banks nothing and the run banks once, from floor 2 (105 lumber, 84 stone into the village over both floors). check 262/262, test:net all passed.

**Learned**

`HostSession.between` splices its events out of the tick's array, so a bank raised there would never reach `onEvents` and the village would not be credited; `leaveFloor`'s events are copied to the outbox instead and left in the tick. A test:net server outlived its run here (5 GB, still ticking) and held port 2599 for the next run; killing it was enough.

**Next**

"Clear the floor before the rest or boss room" (A: one fight room, two from floor 3, the count on the door), then the boss's drops and the way home (A, with Michael's note: a 10 s countdown before the ring opens), materials in the bag (A), the village's start and Random at Portal tier III (A), his gamepad layout (A).

## 2026-10-31: Session 69, Michael's 30 Oct board notes asked

**What changed**

Docs only. Nothing in Phase 2 was buildable: every open item is (Fable), (Michael) or an unanswered (design). The 30 Oct board notes had been filed as (design) but never asked, so `decisions.md` Pending now holds six questions covering nine of them, each with today's behaviour, lettered options and a recommendation: the rest room (no heal, no bank: A banks only at the gold ring or a win, so the whole run is at stake), clearing the floor (A: one fight room cleared, two from floor 3, before the rest or boss door opens), the boss's drops and the way home (A: 1 to 3 drops by difficulty, a 4 s corner popup, the gold ring 8 m off and 3 s late), materials and potions in the bag (A: lumber and stone stack to 50 in the bag, the belt stays), the village's start and the Random tab (A: empty plots, Random at Portal tier III), the gamepad layout (A: his layout exactly: RT attack, X the off-hand's ability, Start pause, d-pad right the map). Each backlog item says where it was asked.

**Learned**

The rest-room heal is one panel value (`dungeon.restHeal`), so that half of the first question is trivial to build once answered; the banking half moves the `banked` event from arrival to the gold ring and touches the wipe's losses. The gamepad layout differs from today's in only three buttons.

**Next**

Build whichever answers come back. Not asked: buildings that look their part (art, and tiers past IV) and character creation with a tutorial (likely Phase 4), both larger than a builder question; the builds pass waits on the feel pass.

## 2026-10-31: Session 68, pick up and put down on the hero screen

**What changed**

Client only (`ui/EquipScreen.ts`, `game/Profile.ts`, `game/Game.ts`). The rest of Michael's 30 Oct "Menus with an Xbox pad", as he asked it: A picks an item up and drops it in another space, X quick-equips.
- On the bag and body tab, F or A picks up the item under the cursor (its cell marked as held, "Holding Ash shortbow: F or A puts it down here · Esc or B puts it back" over the detail) and a second F or A puts it down: in another bag space, swapping with what is there (the safe pocket's spaces too), or on the worn slot it fits, which wears it. A worn piece goes into an empty bag space, or swaps with a piece for its slot there; the weapon only swaps, as a hero always holds one. A put-down that cannot go there says why and stays held. Esc or B puts a held item back first and closes the screen on the next press, as the stash does; Tab, a tab change or closing the screen drops the hold.
- J or X (`attack`) wears or takes off at once, what F did before. Q or LB still drops at your feet. The hints say so.
- `Profile.takeOffTo(slot, space)` for the worn-to-bag put-down.
- `tests/padmenus.e2e.ts` gains the moves: the bow to the last bag space, refused on the head and put back by B with the screen still open, then worn from there with the sword taking its space. Passed 3 runs in 3. `smoke.e2e`'s bag test wears the bow with J now.

**Learned**

The stash (P9) already had this exact pick-up-and-put-down and its `back()`, so the hero screen copies its keys and its words; both screens now behave alike under the thumb. `sounds.e2e` and `smoke.e2e`'s bag test fail here on the committed base as well (a held D carries the cursor past the bow on this box's slow pages), so they could not judge this change; the new test drives the screen's handler directly and does not depend on frame rate.

**Next**

Nothing in Phase 2 is the builder's: what is left is (Fable), unanswered (design), or the gate playtest, which is Michael's.

## 2026-10-31: Session 67, B closes menus and a board reset takes two presses

**What changed**

Client only (`input/bindings.ts`, `game/Game.ts`, `ui/EquipScreen.ts`) and one tuning value. Two thirds of Michael's 30 Oct "Menus with an Xbox pad":
- B (button 1) is `menuBack` as well as `dodge`, so it closes the hero screen, the store, the stash, Wren's menu, the tavern's board, a keeper's card and the village map, and resumes from the pause card, as Esc does. `Game.update` notes whether a menu or the run's summary was up when B went down, and drops that frame's dodge press, so the press that closes a menu never rolls the hero (a keeper's card, which read B as its own leave, also no longer steps back twice).
- On the talents and champion boards E or RB arms the reset: the note under the board says "Press E or RB again to reset the whole board", and a second press inside `input.resetConfirmSec` (2 s, on the panel) resets. Moving the cursor or changing tab disarms it. The mouse's Reset buttons are unchanged.
- The controls list gains "Close a menu: Esc · Tab · B"; the pause card says B resumes.
- `tests/padmenus.e2e.ts`: a stand-in pad through `navigator.getGamepads`; RB's arm, reset, timeout and disarm driven straight through `EquipScreen.handle`, then B with the hero screen up closes it and the hero's mode stays out of `dodge` for 1.5 s. Passed 3 runs in 3; with the guard switched off it fails on the first frame's dodge.

**Learned**

The reverted attempt's flake was its way in, not the code: pressing Tab until the hero screen showed raced the page's frames at a few fps. Driving the screen's handler directly for the board and opening the screen with `setVisible` leaves only B going through the real pad poll, which is the part under test.

**Next**

The rest of the item: A picks a bag item up and sets it down in another space (a bag space, the safe pocket or a worn slot), X quick-equips. Then the gate playtest, which is Michael's.

## 2026-10-31: Session 66, the Old Cellar opens the next story

**What changed**

Shared level (`level/floor.ts`); no message change. The critic's bug (c86cbcb), the cause of Michael's 30 Oct "clearing the first story dungeon does not unlock the next": `floorLevel` built a hand-built floor from `checkDungeon`'s own spec, `{ seed, pieces, floor, floors, hand }`, so what Wren's menu chose (`story`, `difficulty`, `modifier`) never reached the level. The welcome sent that spec, and the browser's `runWon` check in `Game.ts` found no story to mark cleared.
- `floorLevel` lays the given spec's `difficulty`, `story` and `modifier` over the checked one; the seed, pieces and joins stay the check's.
- `portalChoice.test.ts`, a new case: every floor of the hand-built story keeps its story, difficulty and modifier, and a spec's Hard and Cursed come through. Fails without the change.

**Learned**

The same drop also kept difficulty and modifiers off any hand-built floor. Today's one hand-built story, the Old Cellar, is Normal with no modifier, so its fights are unchanged; a later hand-built story at Hard or Haunted would have played at Normal with none.

**Next**

Found in play: menus with an Xbox pad (Michael, 30 Oct). I started it this run and reverted it: the code was small, but its e2e passed 1 run in 3 here, so the backlog item now says what was found and what the test needs. Then the gate playtest, which is Michael's.

`test:net` leaves its server on 2599 running after "all passed" (here at 65% CPU and 3 GB until killed), which slowed the next e2e runs to a crawl and makes a second `test:net` fail with EADDRINUSE. Kill it between runs in one session.

## 2026-10-31: Session 65, the village ring a second time

**What changed**

Shared game (`game/HostSession.ts`); no message change, no tuning. The critic's bug (c86cbcb), the cause of Michael's 30 Oct "a second run does not start without a reload": `portalTaken` was set when a ring fired and cleared only by `reopenPortal()` on a failed hand-off, and a village outlives its runs, so the party home again filled the ring to 2 s and nothing happened.
- `stepPortal` clears `portalTaken` whenever nobody is on a ring (the party left the room, or stepped off). While they stand in it during the hand-off it still fires once, and `handingOff` guards the async part as before.
- `portal.test.ts`, a new case: two peers take the village ring, leave, come back, take it again. Fails without the change (1 taken, not 2).
- `test:net` 8b: after the run home and the village's business, Vale and Wren walk into the village ring again and are handed on to a floor.

**Learned**

Michael's "resetting the portal with the portal keeper" was beside the point: Wren's menu sets `choice`, never the taken flag, so any second run from a village was stuck, reset or not. A floor room never met it because each floor is a fresh room.

**Next**

The critic's other bug: `checkDungeon` drops a story floor's `story`, `difficulty` and `modifier`, so clearing the Old Cellar opens nothing (Session 66).

## 2026-10-31: Session 64, a slow page's burst is not folded

**What changed**

Shared netcode (`game/inputSlots.ts`), deep-work card `fable/burst-fold`; no message change, no tuning added. The slots fold the inputs standing past the cushion and four more into one tick, for a server ticking slower than wall time. They used to judge that by the queue's length each tick, which a page at 5 to 10 fps tops up by a frame's six to twelve commands at once, on time; now they judge it by the queue's low point between one message and the next (`Slots.low`, the excess it shows folded at the next tick, presses kept). An on-time burst drains back to the cushion before the next frame and is never folded; a slow server's low point creeps up and still is; a 60 fps sender folds exactly as before, a tick later.
- `inputSlots.test.ts` (6, new): a 5 fps page sending twelve a message is never folded and uses one seq a tick; an uneven 10 fps page is not folded; a slow server (9 ticks in 10) folds a steady sender and keeps its queue short; a slow page on a slow server folds too; a page that was bursty is folded once a slow server makes its inputs stand; a folded input's dodge is kept.
- `test:net` 9c': a 5 fps ClientSession, at most one correction over 10 cm (0 of 25 here, largest 7 cm; main 5 and 7, largest 54 cm, in the same harness).
- CLAUDE.md's Inputs paragraph says what the fold counts.

**Learned**

- At about 10 fps uneven (9c's frames) main never folded at all: 0 folds, 4 stand-ins. Its 3 or 4 corrections over 10 cm all fall in the first 0.4 s, the slots anchored on the 60 ms first frame and widening as the 150 ms ones arrive late; started on the 150 ms frame there are none. The fold was the 5 fps problem, not the 10 fps one.
- The card's shape (a decaying allowance of the largest message, `cushion + burst` before folding) read worse in the lab: 366 corrections a minute and 738 ms in flight against main's 303 and 549 at 0 ms. This box runs two software-GL pages at 7 to 9 fps and the server beside them, so the server ticks slow too, and the allowance kept a queue that really was standing. The low point tells the two apart without a constant.
- Lab, 60 s a condition, pages at 8 to 9 fps unthrottled (this sandbox): corrections a minute 150 / 169 / 189 / 167 at 0, 50, 150 ms and the lossy row, against main 232 / 260 / 205 / 293; over 10 cm 85 / 113 / 123 / 88 against 100 / 104 / 98 / 140. Two more 150 ms runs each: 195 and 215 (103, 103) against 259 and 279 (110, 153). The price: inputs in flight about 60 ms longer at 150 ms (840 against 770 to 790 ms), because the old fold used a burst's inputs ahead of their slots; now each is used at its own tick. A 60 fps page is unchanged.
- `--cpu-throttle 2` here puts Alpha at 5 fps and reads 21 to 29 s in flight on main and the branch alike: that lab row measures this box, not the netcode. The first lab run of a fresh session timed out at "Bravo joined" (Vite's cold start); the second went through.

**Next**

The start-up stand-ins on an uneven slow page (the 0.4 s after a join or a hand-off) would want the first cushion sized from more than the first frame; small, and only on slow pages. The critic's lab on a desktop at 20 to 30 fps would say whether the extra 60 ms in flight on a slow page is felt.
## 2026-10-31: Session 64, the jump clears low attacks (M1)

**What changed**

Shared sim and the HUD; no message change beyond one new event. M1 to Michael's A (control room, 30 Oct): a jump clears low attacks above about half a metre, no i-frames; the air dodge and double jump wait.
- **Which attacks are low.** Everything that goes through `shove` in `enemies.ts`: the Warden's sweep, slam and far slam, and the Brute's slam (a slam is a slam, so the Brute's counts with the Warden's). The grunt's slash and every arrow are not low and still hit a jumper. The Crypt Hound's rush will tag itself the same way when it is built: `low` on its `HeroHit`.
- **The tag** is `HeroHit.low`, the enemy's feet height as it swung: the attack runs along that ground, so a hero over a ledge's lip is measured from the floor the slam struck, not their own. Set only while `jump.clearsLow` is on.
- **The check** (`clearsLow` in `combat.ts`, inside `hurtHero`): in the air and `jump.clearHeight` (0.5 m, panel 0 to 1.5) over the attack's ground, the hit does nothing and pushes a `cleared` event. The HUD shows "Cleared" under the crosshair (pale blue, the parry's slot) and a thin ring passes on the floor beneath. A 1 m jump is above 0.5 m for about 0.4 s of its 0.58 s.
- **When it is judged: as the hit lands, after `coop.lagGraceMs`.** The grace exists so what was on time on the player's screen counts; that screen draws the Warden behind the server and the hero ahead of it, so the slam lands there later than the server swung it. A dodge and a parry are already judged at landing, and the jump now agrees with them: a jump pressed in the 150 ms after the swing clears it, a hero in the air at the swing who has come down by the landing is hit. A hit that lands early because the player rolled or guarded is judged at that moment, as before.
- **Prediction** is untouched: the browser never resolves an enemy's hit on its hero, so the server's verdict reaches it as the snapshot's health and mode, as every hit does. The switch is off in the parity test, and with it off no hit carries the tag, so the golden hashes did not move.
- `sim/jumpClears.test.ts` (10): the Warden's sweep, slam and far slam and the Brute's slam cleared above the height with a `cleared` event and no damage; a 0.3 m hop and standing still are hit; an arrow and a slash still hit a jumper; height measured from the attack's ground; a remote player cleared by a jump after the swing and hit after coming down; off for the slice (no tag, the hit lands); the same inputs twice give the same state. Six of them fail with the check disabled.

**Learned**

Measured on the lag lab locally (30 s a condition, the container drawing at about 12 fps, so noisy): corrections a minute at 0, 50 and 150 ms were 210, 184, 142 on main and 136, 178, 156 here, snaps 0 on both. The lab's bots do not jump, so this says only that nothing else moved.

**Next**

Michael to jump a Warden slam on the hosted build. Not in, by his answer: the air dodge and the double jump (after D6's rooms). The Hound's rush tags itself `low` when the Crypt roster is built.

## 2026-10-31: Session 63, a hall of embers (D6)

**What changed**

Shared level and sim, the floor's view and the minimap; no message change. D6 to Michael's A (control room, 30 Oct): lava only, on today's jump.
- **Where** (`level/lava.ts`, level data from the seed like the props, so every browser and the server lay the same). From a run's second floor, on 60% of floors (by the seed's own hash, so the generator's layout and the props of every seed are untouched), one flat fight room of three cells or more a side, never the Warden's hall, gets strips across its longer run: 1.6 m wide (a running hop is about 3.2 m), 3.4 m of stone between, 3 m clear inside the walls a party enters by, none within 2.5 m of a side wall's doorway. Each strip stops 2 m short of one wall, the next short of the other: the long way round is a zigzag, the hop the quick way. The room's banner reads "A hall of embers"; no enemy wakes within a metre of a strip and no crate stands in one or across its walkway. Hand-built floors have none.
- **The burn** (`sim/lava.ts`, in `stepSim` after the doors, never in prediction: the browser's hero takes its health from the snapshot, as from a hit). A hero on their feet in a strip loses `lava.burnFracPerS` (15%) of max health a second in pulses every `lava.tickS` (0.5 s), the first on the tick they step in, each a `heroHurt` event, so the hurt sound and numbers play; at nothing they go down (`knockDown`, now shared with `hurtHero`). One in the air is spared, and stepping out ends it. Henchmen are spared (their brains do not see lava) and enemies walk it.
- **The look.** A molten strip just above the floor, glowing past the tone map, its crust drifting and its glow breathing, one material for the floor; each strip lights from the torch pool. Orange on the minimap.
- `sim/lava.test.ts` (7): none on floor 1; on 120 deeper floors, between 30% and 90% have one room of lava, and every strip is 1.6 m, inside the walls, clear of doorways, with its walkway alternating, no pillar in a walkway, nobody waking or crate standing in it; the same spec lays the same strips; the burn's rate (30 in two seconds), the hop, the henchman, stepping out, and the down.

**Learned**

The first pulse on the step in and then every 30 ticks needs the countdown to start after the pulse, not before: subtracting first put the second pulse a tick early and five pulses in two seconds.

**Next**

Michael to play a lava room on the hosted build (Wren's Random, any floor past the first). Left out on purpose: lava in the editor's hand-built floors, henchmen that path round it, a chasm (B). The gate playtest is Michael's.

## 2026-10-31: Session 62, the bag cursor one space at a time

**What changed**

Test code only. The critic's bug (7c119bd): `sounds.e2e` held D and polled for the Ash shortbow's name; Playwright's poll waits longer each time (100, 250, 500 ms), and with the menu's repeat at 0.12 s a held D crossed several spaces between looks, carrying the cursor past the bow on a page near 12 fps. Now each step holds D only until `game.equip.cursor` changes (polled every 10 ms), then lets go, up to twelve steps, and the test asserts the bow is chosen.

**Learned**

Old test 3 of 3 failed in this cloud session, the new one 4 of 4 passed. Two earlier failures of the new one were not the test: Vite reloaded the page because I was editing `shared/` while it ran ("Execution context was destroyed", `game` undefined). An e2e run in a session that is also editing the code is not a measurement.

**Next**

D6's lava room (Michael, 30 Oct, A on the control room).

## 2026-10-31: Session 61, the ring's words fade up close

**What changed**

Client only. The critic's bug (7c119bd): the shrine's door stands just behind the village ring, so the camera behind a hero at the door sat in the ring under its "New dungeon" label, letters taller than the hero over a third of the screen.
- `PortalView.update` takes the camera's position and fades the words over it from full at 6 m to gone at 3 m (`LABEL_FADE_FAR`, `LABEL_FADE_NEAR`), hiding the sprite at nothing. Every ring does it, the rest room's two included. A camera 5.5 m behind a hero standing in the ring still reads them at about 80%.
- `tests/smoke.e2e.ts`, a new case: from the square the words are at full; at the shrine door facing it, under 0.3 within 5 s. It fails without the change (1, against < 0.3) and passed 2 of 2 with it.

**Learned**

A label's size on screen is its distance, nothing else, so fading by distance fixes the shrine door and any later spot where a ring sits against a wall, without moving the ring or the door.

**Next**

The flaky `sounds.e2e` (test code), then D6's lava room (Michael, 30 Oct, A on the control room).

## 2026-10-31: Session 60, the shrine's broad door

**What changed**

Shared level data and the door check; no message change. The critic's bug (7c119bd): the shrine's front door is drawn 2.2 m wide but took F only in a 0.8 m circle, so a hero pressed against its planks a metre off the middle got no hint and F did nothing.
- `DoorLink.halfWidth` (optional): the door's circle slides that far either way along its face (the line across `toYawDeg`, as `through` lines henchmen up). `inDoor` in `level/village.ts` is the one test, used by `stepDoors` on the server and the door hint in `Game.doorInReach`, so the hint and the press always agree.
- The shrine's front door has 0.6, so it reaches 1.4 m either side of its middle at the wall: the drawn door's 1.1 m and a little. The other doors are drawn 1.3 m wide and keep their circles.
- `interior.test.ts`: a hero walking north into the planks with F held at x = -1.1, -0.6, 0, 0.6 and 1.1 goes through (fails without the change at the edges); 1.6 m off, or 1 m out in front, it does not. The no-bounce and henchmen checks use `inDoor`.

**Learned**

A hero against the shrine's wall stands at z = -14.6 (the wall at -15, a 0.4 m body), so the critic's (-1.0, -13.6) ends 1.0 m from the circle's centre: the depth was never the problem, only the width.

**Next**

The ring's words at the shrine door, then the flaky `sounds.e2e`, then D6's lava room (Michael, 30 Oct, A on the control room).

## 2026-10-30: Session 59, D6 asked

**What changed**

Docs only. D6 (rooms that need jumping) waited on D2's bigger rooms and M1's answer; both are in, so it is asked in `decisions.md` Pending: A (recommended), a lava room a running hop clears, built by the builder with no change to movement; B, A plus a chasm whose put-back is **(Fable)**; C, after the gate. The backlog marks it asked.

**Learned**

Today's jump (1 m, gravity 24) is about 0.58 s in the air: 3.2 m at a run, 4.6 m at a sprint. A 2 m strip is a hop with room to spare.

**Next**

The producer carries D6 to Michael. The builds pass waits on the feel pass being played; M1 is **(Fable)**; the gate playtest is Michael's.

## 2026-10-30: Session 58, the ceremony at the building

**What changed**

Client only, plus one tuning value; the `upgraded` message is unchanged. Part two of "Building upgrades with ceremony" (Michael, 30 Oct, A), which finishes the item.
- **The ceremony.** When the room answers `upgraded`, the keeper card steps aside and the camera cuts from the counter to the building's front (`VillageView.ceremonyShot`: out from the door and a little to one side, looking up at the roof). Scaffolding climbs the walls over the first quarter (poles every 2.4 m and two rings of planks, built once per building and hidden). Dust puffs rise from the walls' feet while the work goes on. At 60% the new pennant pops onto the ridge, the sign takes its numeral and dust bursts up the walls. Then the scaffold comes down and the camera returns to the keeper, whose card is back with the new tier marked "here". The fanfare and the keeper's line are as in part one.
- **The old tier until the reveal.** The village message can come before or after `upgraded`, so `setTiers` holds the building being raised at its old tier until the reveal (`TierMarks.wanted` is the village's tier, `tier` the one on show).
- **Length and skipping.** `tuning.village.ceremonySeconds` (4; 0 to 10 on the panel, 0 skips it). While it plays it takes every key; A, B, F, Esc or Tab cuts it short and the building stands at its new tier at once. Leaving the village ends it too.
- `tests/smoke.e2e.ts`, a new case: with building free (panel edits, put back after), Confirm on the shrine's tier II hides the card and puts the camera outside the shrine, the ceremony ends by itself with tier II current, and tier III's is cut short by Esc. It passed 3 of 4 runs; the failure was the known flaky walk into the shrine (Session 57), before any of the new code ran.

**Learned**

The cut between the inside and the front needs no camera work: the set shot's blend is already full while a card is up, so changing the shot is a cut, and `setEye` hides the interior shells once the eye is outside.

**Next**

The upgrade item is done. M1 is **(Fable)** and the Phase 2 gate playtest is Michael's. D6 and the builds pass are still **(design)** and not yet asked.

## 2026-10-30: Session 57, a building's tier path and a confirm

**What changed**

Client only; the `upgrade` message is unchanged. Part one of "Building upgrades with ceremony" (Michael, 30 Oct, A).
- **The path.** A keeper's Build button no longer builds: it turns the card to the building's tiers, I to IV in a row (`TierStep`, `.keeper-path`), each with what it gives and, ahead of where the village stands, what it costs; the current tier is marked "here", the next is dashed gold with what the village is short of in ember. Under it, **Confirm: build tier N** (greyed with the shortfall, or "Only <host> can build here" for a guest) and **Back**.
- **Backing out.** Esc, Tab or B step back once: from the path to the keeper's page, then away. Esc was handled twice a frame (the game's menu keys and the card's own), harmless while both closed; the card now leaves Esc to the game and keeps B.
- **A fanfare.** `Sfx.fanfare`: a rising three-note horn call and a held chord when the room answers `upgraded`, with the toast and the keeper's "Done" line as before.
- `tests/smoke.e2e.ts`: by keys, Wren's card, down to Build, four tiers with I current and Confirm chosen, Esc back to the card, Esc away.

**Learned**

The village smoke test is flaky on this box in its walks, not the card: of five runs with the change, two failed (a 25 s walk into the shrine before the card opened, and the ring hand-off), three passed; the base passed its one run.

**Next**

Part two: the ceremony at the building, the camera turning to it (`OrbitCamera.setShot`), dust and scaffolding for a few seconds, and the building changing with its tier. Then M1 is **(Fable)** and the gate playtest is Michael's.

## 2026-10-30: Session 56, launched corpses (K1)

**What changed**

Shared sim and one view; no message change. Michael answered Session 55's three questions on the control room (A each, 30 Oct); this builds K1 to his A.
- **Launched corpses** (`tuning.launch`, every number on the panel). A grunt or archer killed by a melee heavy (the heavy string, the chain's last hit, a slam, Charge, the shield bash: `hit.heavy` and not a projectile) is marked `EnemyState.launched` and slides `distanceM` (5) along the blow instead of the 1.2 m a death had, `warhammerMult` (1.5) farther from the warhammer. `stepLaunched` (combat.ts, called at the end of `stepEnemies`) checks each flying corpse against the living: the first time it meets one, that enemy takes `damageShare` (a third) of the killing blow and is staggered (a roaring Warden excepted, as damage never staggers a roar). The mark drops when the corpse slows under `minSpeed` or stops being dead (a Haunted rise). A corpse's hit is a projectile hit, so it launches nothing in turn and no browser predicts it. Enemies are the server's alone, so prediction is untouched.
- **The arc.** `EnemyView` lifts a launched death on a `arcHeightM` (0.8 m) parabola over `arcSeconds` (0.45 s) from the moment its hitstop ends; the slide itself is the snapshot's.
- **The slice.** `launch.enabled` is off in the parity test; the hashes are unchanged. `shared/src/sim/launch.test.ts`: a heavy kill flies and hurts and staggers the next grunt once; a light kill drops where it stands; the warhammer goes half again as far; switched off, nothing flies.

**Learned**

The kill's slide was already there (knockback steps for the dead too, walls included), so a launch is only a longer push plus the contact check. Corpses stagger the Warden and brutes too, as the decision reads; if that stunlocks the Warden in play, a size rule is one line.

**Next**

Building upgrades with ceremony (answered A): the whole tier path from the Build button, a confirm, the camera and fanfare. M1 (answered A) is now **(Fable)**. Then the Phase 2 gate playtest is Michael's.

## 2026-10-30: Session 55, three design questions asked

**What changed**

Docs only. Every open Phase 2 item left is **(Fable)**, **(Michael)** or an unasked **(design)** pass, so the builder asked three of them in `decisions.md` Pending, each with options and a recommendation: building upgrades with ceremony (A: the whole tier path from the keeper card's Build button, a confirm, and a short ceremony at the building), K1 launched corpses (A: built now behind a switch, a third of the killing blow and a stagger to what a corpse meets), M1 more ways to move (A: the jump clears low attacks with no i-frames; a **(Fable)** item whichever is chosen). The backlog marks each as asked.

**Learned**

D6 (rooms that need jumping) waits on M1's answer, and the builds pass on the feel pass being played, so neither was asked. The builder lock could not be taken this run: the push of the tag was refused by the session's git proxy.

**Next**

The producer carries the three questions to Michael. Once one is answered and not marked **(Fable)**, the builder builds it; otherwise the Phase 2 gate playtest is Michael's.

## 2026-10-30: Session 54, a slow page keeps the server's time

**What changed**

Client and a tuning default; no message change, parity untouched (the sim is not touched).
- **The critic's frame-rate bug** (Found in play, 28 Oct). `Game.update` clamped every frame to 100 ms before the session saw it, and `ClientSession.advance` stepped at most 8 ticks; a page under 10 fps (frames of 100 to 270 ms in the throttled lab) made fewer commands than the server ticked. The server stood in held buttons for the missing ticks, dropped the late ones when they landed, and every key change near a stand-in moved the hero from where the browser had it. The critic's raise of the cap to 16 barely helped because the 100 ms clamp, not the cap, was the limit.
- Now the session takes the frame's whole time (`frameDt`; the views keep the clamped `realDt`), and `sim.maxStepsPerFrame` is 30, half a second, the same catch-up the server allows itself (panel range 1 to 60). Past that a stall still drops time, and the server's 300 ms stall rule picks the player up again.
- `ClientSession.sent`, the commands made so far, for the test.
- Test: `test:net` 9c drives the real ClientSession with uneven frames of 40 to 150 ms (about 10 fps) for 4.5 s of running. Before: 210 commands over 262 ticks of wall time, 17 corrections over 10 cm. After: 262 over 262, 3 over 10 cm, no snap. The count is a check; the corrections over 10 cm are printed as `info` (see Learned). At 13 fps even frames the remainder is 0, at 8 fps 1, at 5 fps 7.
- `smoke.e2e`'s `walkTo` steers by the predicted hero, not a snapshot a round trip old: with a slow headless page now stepping its long frames whole, the old steering circled the 0.6 m mark at Wren's table. Smoke on this box: 5 of 7. The village walk fails at the rest room's gold ring (`steer` home; on the commit before this work it failed earlier, timing out), and the bag test's D-hold timed out once (it passed alone). e2e is not in CI.

**Learned**

- What is left at low frame rates is the server's, not the client's: a frame's commands arrive as one burst (9 to 12 at 5 to 8 fps), and `inputSlots.ts` takes a queue longer than the cushion plus `maxExtra` (4) for a server running slow and folds the excess into one tick. A bursty but on-time page looks the same. Telling them apart (the burst size seen recently, say) is server netcode, so it is a **(Fable)** item now.
- A failed `test:net` leaves its dev server on port 2599; kill it by PID before the next run (`pkill -f` on that pattern also kills the shell that runs it).

**Next**

- Phase 2's builder items are done; the backlog holds (design) and (Fable) work and Michael's gate playtest. The critic's lab at `--cpu-throttle 2` should now read near the desktop's numbers; the fold item is for the deep-work session.

## 2026-10-30: Session 53, item sounds and a coin jingle

**What changed**

Client only; no message change.
- **Every item handled sounds like what it is made of** (Michael, 29 Oct). `Sfx.item(item, putDown)` reads the catalogue's material family: metal clanks (two bright partials, a thud when set down), hide thumps, cloth rustles, wood knocks, arrows rattle, trinkets and dyes chime. Setting down is a little heavier than taking, a two-handed weapon heavier again. Synthesised like the rest of `Sfx` (Michael's M6 call, no recordings).
- **Where**: dropping from the hero screen (Q, LB or the button); the stash both ways, a put-down or a quick move (`BankScreen`'s new `onPut`); a purchase (the item taken) and a sale (the item set down).
- **The coin jingle**: four quick clinks on the room's answer to a buy or a sell (`settleTrades`), so it sounds only when the trade went through, never on the press.
- **The smoke test's walk to Wren's table** goes in two legs: at full speed on a round-trip-old snapshot the one long walk could reach the table at its end and slide round behind it, out of reach of the spot in front. It failed 1 run in 4 on the commit before this work too, so it predates the door change.
- Test: `tests/sounds.e2e.ts` unlocks audio with a key, drops the shortbow from the bag by keys and sees its sound asked for ("ash-shortbow", set down), then plays one item of each family both ways and the coins with no page error. check 222; smoke, loading and sounds 10/10.

**Next**

- Phase 2's builder items are done; what is left is (design) or (Fable) work and Michael's gate playtest. The Found-in-play bug on corrections against frame rate still wants a desktop reading at 20 to 30 fps.

## 2026-10-30: Session 52, doors take a press

**What changed**

Sim (village only), event and client; no message change, parity untouched (the arena has no doors).
- **A door takes F or A** (Michael, 29 Oct: "entering should take a button press (interact), not happen just by walking into the doorway"). `stepDoors` now gets the tick's commands and puts a hero through only while their `interact` is held in the door's circle. Still the server's alone, so prediction never takes a door; the held F rides the input slots like any held button. Henchmen never press, so they still go on touch and with their player, as before.
- **The way out is shut.** An inside's doorway had a gap in its south wall that only the door's circle stopped you walking out of; it now has a `door` collider (no camera block), so walking at it stops in the circle under the daylight, and F takes you out.
- **The hint**: in a door's circle the corner hint reads "F (or A): go into the Portal Shrine" (the building whose front it is) or "F (or A): step outside" (`Game.doorInReach`, through `TalkUi`); a keeper in reach still comes first.
- **The sound**: a new `door` event (player and place) from `stepDoors`; `Sfx.door` synthesises a hinge creak, the latch and the thump of it swinging to, quieter for another player's door.
- Tests: for each of the four buildings, walking straight through a door's circle from the square goes nowhere and makes no door event, F there takes the hero in with the event, and inside, walking at the doorway stops in its circle (fails on the old code: the walk alone went in). check 222, test:net, smoke 7/7 with the shrine's doors now taken with F held (held only once out of Wren's talk range: F by her opens her card, which holds the hero still).

**Learned**

- `npm run test:net` can leave its dev server running when its output is piped and cut short; one left from this run's first check sat at 8 GB and held port 2599, failing the next run with EADDRINUSE. Look for a stray `src/index.ts --dev` before reading a test:net failure.

**Next**

- Item sounds (drop, buy, sell, store, each by item type, a coin jingle on a trade).

## 2026-10-30: Session 51, a loading card while the server wakes

**What changed**

Client only; no message change.
- **After Play, a card instead of a frozen screen** (Michael, 29 Oct). `client/src/ui/LoadingCard.ts`: from the moment the title goes until the room's `welcome`, a card over the level reads "Waking the server", says the free server sleeps and can take about a minute, and shows a bar, the session's own status line ("Starting a game…", "Joining game ABCD…") and the seconds waited. Nothing tells the browser how far the server is, so the bar eases toward full over the expected minute (86% at 60 s, never full) rather than claiming a real percentage.
- After the page has played once, a wait is a portal's hand-off: the card reads "Through the ring" instead, and only past 300 ms, so a quick hand-off never flashes it. A refused or lost connection leaves it to the party panel's message, as before.
- No press on it, no pointer events: it goes on its own. 380 px wide at most, 16 px from the edges on a phone.
- Test: `tests/loading.e2e.ts` points the page at a TCP server that takes the connection and never answers (a server still waking): the card shows, titled, with the bar moving and the seconds counting; against the real dev server the card is gone once playing. Both pass; check 218. At 375 x 667, no sideways scroll.

**Learned**

- The Colyseus client's create starts with an HTTP matchmaking request, so a listener that accepts and never writes is an exact stand-in for a sleeping Render service: the browser waits as it does on the hosted build.

**Next**

- Doors take a press, then item sounds. The open Found-in-play bug (corrections against frame rate) still wants a desktop reading at 20 to 30 fps.

## 2026-10-29: local session, E1 the enemy design pass

**What changed**

`auto/local-e1-design`, stacked on `auto/local-archer-leash`. Docs only.
- **Designed with Michael in chat** (decisions.md, "E1, the enemy design pass"): enemies as eight role behaviours dressed per dungeon type; the Haunted Crypt's roster first, then the Goblin Warrens; the design doc's eight types canonical, Wren's tab to be redrawn to them; built right after the Phase 2 gate. The Crypt adds a Skeleton Shieldbearer, a Crypt Hound, a Wraith (a chill circle), a Bone Priest (raises the fallen), a Barrow Knight (elite), and the Warden's three phases.
- **The design doc** gains the Enemy roles table and the telegraph colour language.
- **The backlog** gains "After the Phase 2 gate: E1, the Crypt roster", E1a (roles and types, deep-work) to E1i (the Warrens, to design after the Crypt is played). E1 is marked designed.

**Next**

- The stack approved and merged (#123 to #126, then this), the builder and the deep-work routine back on, Michael's gate evening; E1a once the gate is recorded.

## 2026-10-30: Session 51 (deep work), lumber, stone and coin as drops

**What changed**

`auto/fable-loot-drops`, the deep-work card "Lumber, stone and coin as drops" (Michael, 29 Oct: "Stone and lumber should be items that drop on the ground and spray out of smashed crates in random quantities. Crates and barrels should hold coins too."). Floors only; the arena and the parity hashes untouched.
- **The spray.** A smashed crate or barrel rolls 1 to 3 lumber and, half the time, 2 to 8 coin; an urn 1 to 3 stone (no coin: Michael named crates and barrels). Every roll is `state.rng` through `nextRandom`. Lumber and stone lie a piece a unit, coin in up to three piles, each thrown 0.56 to 1.4 m out from the prop's wall inside a 120° fan and kept 0.3 m inside the room's open floor (`PropInfo` gained `inward` and `room` for this). They lie in `SimState.floor.loot` (optional, plain data, ids the prop's id times eight plus the piece).
- **The pickup** (`stepLoot`, after `stepPotions` in `stepFloorRun`): once a piece has landed (`loop.smashSettleMs`, 450 ms, so the arc is seen), the first standing player within `loop.lootRadius` (0.9 m) takes it into `floor.found`, now `{ lumber, stone, coin }`, with a `lootTaken` event. Henchmen take no loot (P10) and a downed player takes nothing. The server's alone: prediction runs the smash on its throwaway copy as before and never steps the pickup.
- **Bank and loss.** The rest room or the Warden's fall pays found coin to each player on top of the rooms' coin, as the rooms' coin is paid, with the depth bonus like lumber and stone; anything still on the ground at the bank goes home with the party, as finds on the ground do. A wipe loses the found tally and the ground alike.
- **Tuning.** `smashLumber` and `smashStone` became `smashLumberMin/Max`, `smashStoneMin/Max`; new `smashCoinChance`, `smashCoinMin/Max`, `smashSpray`, `smashSettleMs`, `lootRadius`, all on the panel.
- **The browser.** `PropView` draws each piece (a plank, a grey stone, a stack of one to three glinting coins by the pile's size) built once, flying from the prop to where it lies over the settle time and turning slowly there; one that landed before the view saw it is drawn where it lies. The smash's "+1 lumber" word moved to the pickup ("+3 coin"), with a coin chink or a wood or stone knock. The floor's top-right line says what a wipe would cost: "carrying 5 coin, 1 lumber".
- Tests: `smashLoot.test.ts`, six: the same spray in every run of the same state, inside the room, out from the wall, within the spray; different amounts across a floor's crates; nothing taken in the air, everything taken walking over it into the tally; a henchman and a downed player pass it by; ground loot banked at the rest room (coin to the player) and lost with a wipe. `smash.test.ts` follows the new tally. check 224, parity identical, test:net all passed. In the browser against a dev server: a bot broke floor 1's first crate (seed 202), it threw a plank and three coin piles, the browser drew them and the "+3 coin", "+1 lumber" words, and the bot walked up 7 coin and 1 lumber.

**Learned**

- A fresh state rolls the same dice, so "random quantities" only shows across a floor's props, never across two runs of one test: the variety test breaks a floor's every prop in one state.
- Outside a fight a down does not last a tick, so a test of what a downed player may do steps the system alone.

**Next**

- Michael approves the PR; the critic's play will say whether 0.9 m pickup feels like walking over it or like a vacuum (the smasher at sword range takes the pieces that land at their feet).

## 2026-10-29: local session, a floor's archers come back (and enemies find the doorways)

**What changed**

`auto/local-archer-leash`, stacked on `auto/local-henchmen-grow`. Sim only, floors only; no message or event change.
- **Archers on a floor.** The slice's archer stands on the arena's ledge and only ever moves along x: back along the ledge when you close in, a slow drift otherwise. On a floor, out of sight, that drift ran on for good, and its room never cleared (filed this morning). Now, on a floor only: out of sight or further than `archer.floorRange` (14 m) it comes after its hero through the doorways; nearer than `fleeDistance` it backs straight away in any direction; otherwise it strafes a little across the line.
- **Every enemy on a floor finds the doorways.** `navGoal` on a floor is `floorGoal`: straight at a hero in the same piece, otherwise the next point of `walkRoute` through the doorways, a point counted passed once the enemy is nearer the next (the first sits just inside the door, and turning back for it held enemies jittering in the doorway). A grunt waiting its turn to attack follows the route too when its hero is in another piece. With the doors open (D8) a hero can leave a room, and enemies walking straight at them only pressed into the wall.
- **And steps round a pillar or brazier dead ahead** (`around`): a great hall's brazier stands in front of its north doorway, and an enemy walking straight down the line from the room's middle met it head-on, where the push out is straight back, and stood there for good.
- **The keeper card no longer shuts under the next F** (P11's branch, found by the smoke test): it closed whenever `villagerInReach` lost the keeper, and a hero stopped at the edge of talk range settled a hair past it. It closes now only when the hero is well away (talk range and 1.5 m) or the village is gone.
- **The smoke test's ring**: `walkTo` steers by a snapshot a round trip old at full speed, so the short walk from the shrine's door into the ring could coast through it and out (the hero 2.6 m from its middle, the ring 2.4). `intoRing` walks to its edge, then taps W until the hero stands well inside.
- Tests: on the reported seed, archers in a fight room come within 16 m of a hero two pieces away and closer than they started; a grunt dead in line with the doorway, behind the brazier, reaches its hero; an archer backs away along z. All three fail on the old code, the grunt one without the stepping round too. check 218, parity identical, test:net, smoke 7/7; the two ring tests 8 of 8 repeated.

**Learned**

- The dev server's watcher can keep a half-reloaded module graph after files change under it mid-test (stashing to compare): floor rooms threw `unstickHenchmen is not defined` every tick until a restart. A smoke failure after such checks wants the server's log read first.
- A test that makes enemies with `createEnemy` must not push them again: it adds them itself, and a doubled enemy is stepped twice a tick.

**Next**

- Michael approves the stack (playtest-fixes, keeper-cards, melee-guard, henchmen-grow, this) and plays the gate.

## 2026-10-29: local session, P12 henchmen who grow and P13 the party's frames

**What changed**

`auto/local-henchmen-grow`, stacked on `auto/local-melee-guard`. Event shape changed (`banked` gains an optional `hench`); no message change.
- **Henchmen keep their XP (P12).** By kit (one name a kit) in the village save (`VillageSave.hench`, checked by `readVillageSave`). A floor's bank carries the henchmen's XP in the `banked` event: the village's room keeps it (`credit`, `bankHenchmen`, the most each has banked) and so does the owner's browser, since the village only messages those standing in it. A hire in the village comes at its banked XP, and henchmen coming home are set back to it (`VillageRoom.welcomeHenchmen`, `HostSession.settleHenchmen`), so a wipe loses what they earned since, as finds are lost.
- **The Tavern caps them**: 12 levels a tier, the top tier to 50 (`henchmanCap`, `village.henchmanCapPerTier`); the cap rides on the brain and the card through rings, and `grantXp` earns nothing past it. Raising the Tavern lifts it at once. The Tavern's words and the map say "up to level N".
- **A level is a henchman's build**: `hirelings.damagePerLevel` (2%) a level, as it has no talents, and +10 health as any hero. A new henchman's health now follows its own kit's level from the start.
- **The party's frames (P13)**: a 16-pixel head each (Garrick's plumed helm, Bryn's hood, Tamsin's hat, a player's open helm), "Lv N" beside the name, a line of what they are (a henchman's title and cap, a player's class and weapon), health in numbers; 48 px tall. A henchman's name tag reads "Garrick · Lv 6".
- Two gaps found in the browser and fixed: the browser dropped `hench` reading its save, and the hello rebuilt the village field by field without it.
- Tests: the cap a tier; the save keeps the most banked a kit and reads it back, refusing a bad one; no XP past the cap while a player earns on; settling sets a hire to its banked XP under the cap, quick at the top, the cap on the card; a level's damage and health; a bank with henchmen carries their XP, one without says nothing. check 215, parity identical, test:net, smoke 7/7. In the browser: a tier-3 Tavern's hires came at levels 6 and 3 with 150 and 120 health; on floor 2 their XP climbed in the fight and the rest room banked it into the save (Garrick 12,000 to 13,483, Bryn 2,000 to 3,228). The pane's save put back after.
- Found and filed under Found in play: a fight room's archers left chasing from far off, so the room never cleared.

**Next**

- Michael approves the stack (playtest-fixes, keeper-cards, melee-guard, this) and plays the gate.

## 2026-10-29: local session, C6 melee abilities that protect

**What changed**

`auto/local-melee-guard`, stacked on `auto/local-keeper-cards`. Sim only; no message or event change.
- **Charge's dash is invulnerable**, as a roll is: `stepAbility` sets `invulnerable` while the dash runs and clears it when it lands on someone or runs its length, as Disengage already did. Its windup and recovery stay open. The server's step and the prediction set it alike, and a hit held back by the lag grace that lands during the dash is slipped, as with a dodge.
- **Whirlwind's spin takes `abilities.whirlwindDamageTaken` (0.3) of each hit and is never staggered**: in `hurtHero`, after armour; the windup and recovery take hits as before.
- Behind `abilities.meleeGuard`, off in the parity test. Tests: Charge invulnerable mid-dash and not in recovery; a heavy 20 mid-spin costs 6 and the spin goes on; with the switch off, the slice's. The first two fail on the old code. check 209, parity identical, test:net passed. Not felt by hand yet.

**Next**

- Michael approves the stack (`auto/local-playtest-fixes`, `auto/local-keeper-cards`, this) and feels the abilities in a fight. Then P12 and P13 (henchmen).

## 2026-10-29: local session, P11 keeper cards and P14 the village map

**What changed**

`auto/local-keeper-cards`, stacked on `auto/local-playtest-fixes`. Client only; no message change.
- **A keeper's card (P11).** F (or A) by Wren, Aldous, Marta or Fenn opens it at once: their line and their building's tier, then three 48 px buttons: their menu (choose a portal, browse the shelves, open the stash, hire companions), "Build tier N" with what it brings and its price (greyed with what is missing, or "Only the host can build here", or "As high as it goes"), Leave. Up and down (keys, arrows, stick, d-pad), F or A, Esc or B; a click works. It opens on the keeper's menu, so a second F never spends; building is one press, and the card stays up to say it is done and show the next tier. Walking off or a ring taking the party closes it. The press-again and hold-to-build paths are gone (`talkTo`, `secondTalk`, `upgradeHold`, `village.upgradeHoldMs`); `TalkUi` keeps the hint and lines said in passing (Wren after a portal is chosen).
- **The village map (P14).** M or Start in the village (the floor's map elsewhere): the square drawn from the level's data, each building with its tier, the ring, the well and the party; any direction or a click chooses a building, and beside it are what it gives, what the next tier brings, its price against what the village holds and what you carry, and whose keeper builds it. M, Start, Esc, Tab or B close it. Building stays at the keeper.
- **The corner** is one line top right: whose village, lumber and stone, an M. The party's frames have the top left back.
- Tests: the two smoke tests that talked to Wren use the card. check 206, test:net, smoke 7/7. In the browser by keys: every path above, tier II of the shrine built from the card for 80 coin, the map's five ways to close, and the map at 375 px with no sideways scroll. The pane's save put back after.

**Learned**

- A press that closes a screen must be used up by that screen: the map's own M closed it, then reopened it later in the same frame, until the map took M itself.

**Next**

- Michael approves the stack (`auto/local-playtest-fixes`, then this). The pad by hand on both. Then C6 (melee abilities) and P12, P13 (henchmen).

## 2026-10-29: local session, fixes from Michael's playtest of main 194321a

**What changed**

`auto/local-playtest-fixes`, from `main` (194321a, gate prep merged as #120). No message or event change.
- **Wearing something on a floor no longer heals.** A loadout refilled health while the run was `ante`, meant for between runs; a generated floor is `ante` between its fights, so equipping anything there was a full heal. Not on a floor now.
- **A potion press says why it did nothing.** G was reported as not working. It does (a floor in the browser: 99 to 127, one potion gone), but the sim refuses a drink at full health without a word, which the free heal above made common. Now "Already at full health" or "No health potions".
- **A struck enemy glows softly.** Every hit set the whole enemy to emissive 0.9 for 80 ms, past the bloom's 0.7 threshold, so a chain on pale skeletons was a stream of white flashes. `hitFeel.flashStrength` 0.25, on the panel; sparks unchanged.
- **A stuck henchman is put beside its player.** After `hirelings.stuckMs` (3 s) trying to walk without getting `stuckMoveM` (1 m) from where it started; only a moving command counts as trying, so a bow henchman standing to shoot never jumps. `unstickHenchmen` in `stepSim` after the doors.
- **Health grows with the level of the weapon in hand** (Michael: A, then "a flat like +10 or +25", since +1.5% "feels kind of pathetic"): +10 a level (`progression.healthPerLevel`, on the panel), so 290 at level 20 and 590 at 50 from 100; +25 would make 1,325 at 50 against enemies that do not grow with the hero. The server keeps the base (`PlayerState.hpBase`, gear and Vitality) and `refreshLevelHealth` sets the bar each tick in `stepPlayer`, server and prediction alike, so a level gained mid-fight shows at once; health keeps its share of the bar, so changing weapons is never a heal, and a loadout only caps it. The level-up toast says "+10 health". Off in the parity test (0, and no `hpBase`).
- Tests: a change of gear heals in the antechamber and not on a floor; a henchman behind the tavern's bar stays there at 80% of `stuckMs` and is beside its player at 130%; a bow henchman in a fight is never moved. The first two fail on the old code. Health: 290 at level 20 and 590 at 50, a weapon change keeps the share, a level mid-fight raises the bar on the next tick, a mid-floor loadout never heals, none of it with the switch off. check 206, parity identical, test:net passed. In the browser (at +1.5%), a level-10 sword on a 127 base read 144 / 144; the flat step is the same code with a sum for the product.
- **Asked and answered in chat** (decisions.md): keeper cards with buttons (P11), henchmen with their own XP capped by the Tavern (P12), a village map on M (P14), Charge with i-frames and Whirlwind at 70% less damage (C6); plus the party's frames with a head icon and more stats (P13). All in the backlog. Then asked whether a level should raise health on its own (it was only a talent point, the slice's design): A, built.

**Learned**

- "The potion does not work" was two bugs meeting: a free heal on equipping, and a refusal with no word. A silent refusal reads as a broken key.

**Next**

- Michael approves `auto/local-playtest-fixes`. Then P11 (keeper cards) and P14 (the village map) for the builder or a local session; P12 and C6 are deep-work.

## 2026-10-29: local session, gate prep: the Paused card and a shakedown run

**What changed**

`auto/local-gate-prep`, from `main` (9ef90ac). No message or event change.
- **The Paused card (the critic's bug, 28 Oct)** shows only when the player lets go of the mouse in play (Esc) with no other screen up, not whenever the mouse is unlocked. A join-link arrival who has not clicked, a pad player and a browser without pointer lock never see it over the fight. Esc, Start or A close it as well as Resume or a click. The party line says "1 player".
- **Henchmen come through doors** (found in the shakedown): `stepDoors` brings each henchman whose nearest player took a door through with them, side by side. Before, they stayed inside the tavern when their player walked out, since a door is a jump the server makes and the brain only walks at its leader.
- **Henchmen stand apart** (found in the shakedown): hired together, all three stood on one spot and were drawn as one figure. A henchman steps away from any hero nearer than `hirelings.spacing` (1.3 m); two on the very same point part along a direction from their ids, so the sim has no rolls.
- **The party's frames sit below the village panel**: both were at the top-left corner, so the henchmen's frames covered the village's lumber, stone and tiers.
- **The open Found-in-play bugs**, after the shakedown (Michael: "fix them, black walls first"):
  - The interiors' dark shells show only while the camera is inside one (`VillageView.setEye`); from the square they were the black walls past the palisade.
  - The melee dot holds the centre and reddens while a swing would find someone; a red chevron marks that enemy unless it is locked. With the bow or staff and free aim it was already pinned.
  - A Small run's floor always generates: a 14-piece floor must loop, and one spec in twenty found no seed in 64 that did, so the deeper ring failed for good. After 64 strict tries `generateFloor` tries 64 more without the loop; only specs that used to throw change, so no floor that played before is different. Swept: Small 3 floors 24 of 400 runs broken before, 0 after; the village's own plan 52 of 1000, 0; Small 8 floors 50 of 1000, 0.
  - The bots pace their commands on one clock across drives: back-to-back `drive(4)`s (walkTo) sent the first of each at once, over the server's 75 a second. Now 60.1.
- Tests: a door brings three henchmen through apart and clear of every door circle; three hired on one spot are over 1 m apart within 4 s and still with the party; the critic's Small floor generates, with a staircase and its rest room. Each fails on the old code. check 198, parity identical, test:net passed.

**The shakedown** (the in-app browser with an autopilot in the page, as `gate-party.ts` steers; a level 1 to 3 Knight, the save seeded with 1,500 coin and 400 lumber and stone, put back after):
- The tavern raised to tier III by the hold (272 coin, 136 lumber, 102 stone, as priced); Garrick, Bryn and Tamsin hired for 180 coin; through the shrine's door, Wren's Random tab (medium, 3 floors, Normal), into the ring, every henchman on every floor through every ring.
- Run 1, bronze sword: floor 1 cleared (3 rooms, downed once and picked up by a henchman), banked, rest room healed all; wiped in floor 2's second room. The card, the button home, the summary (2 finds banked, 2 lost from the bag, +36 coin, +18 lumber, +10 stone) all right.
- The store: an iron warhammer for 36 coin, worn from the hero screen by keys. Run 2: floors 1 and 2 cleared with no downs, never under 94%; wiped in floor 3's first room (two brutes and five archers left of it). Home with the henchmen; the summary said floor 3 of 3, +40 coin, the bronze sword lost.
- Two things that looked like bugs were the autopilot: walking round the end of the tavern's bar to stand behind it, and walking back in through a door it had just come out of.

**Learned**

- An autopilot walking straight lines finds door and interior bugs a scripted test does not, but it cannot judge a fight: it never blocks or parries, so its two wipes on floors 2 and 3 say nothing about the difficulty. That is the gate's to judge.
- Not seen yet: a story dungeon cleared, either modifier, the stash, a pad.

**Next**

- Michael approves `auto/local-gate-prep` and plays the gate. The one open Found-in-play bug, corrections climbing as the frame rate falls, needs a desktop reading at 20 to 30 fps.

## 2026-10-29: local session, D3: wear a find straight away

**What changed**

`auto/local-wear-finds`, stacked on `auto/local-tavern-hire`. Event shape changed (`banked` gains `kept`); no message change.
- **A find on a floor goes into the bag at once,** marked carried (`ProfileData.carried`, by uid): wearable outside a fight like anything else, worn straight onto a bare slot as any find is. The server still keeps its own list of what is carried (P1) and decides the loss.
- **The bank:** `banked` now hands over only what still lay on the ground (`items`) and says how many carried finds it made safe (`kept`); the browser clears its marks.
- **A wipe takes every carried find wherever it is,** in the bag, in the pocket or worn (decisions.md 28 Oct: wearing a find is never a way round the risk), then the bag past the pocket (D5). A hero left with nothing in hand takes the best weapon left in the bag, or a plain one of their kind. Marks still there on reaching a village (a floor left early) are lost too.
- **Marked on the hero screen:** a dashed amber cell with "carried", and the item's words say it is lost on a wipe until banked. Also fixed: the bag's pocket stripes (D5) never reached the hero screen's cells, only the stash's.
- Tests: the loop's bank test now expects a carried find as kept, not handed over again. check 195, parity identical, test:net, smoke 7/7. In the browser (the gate): a helm picked up on floor 1 went onto the bare head, marked carried; a wipe took it off the head; picked up again and banked, it stayed and was no longer carried. The pane's save put back after.

**Next**

- Phase 2's backlog is built. The gate is Michael's: a solo evening of three to five runs with henchmen on the hosted build, which needs the stack approved and merged first. The producer words the questions.

## 2026-10-29: local session, P10: the tavern's hires

**What changed**

`auto/local-tavern-hire`, stacked on `auto/local-henchmen-kits`. Protocol 16. Built to Michael's tavern mockup ("The Rusted Stag: Hire Companions").
- **The hires stand in the room:** Garrick (Sellsword), Bryn (Archer) and Tamsin (Hedge-mage) wait in a row before Old Fenn's bar as figures with name tags; one hired leaves the row.
- **The board:** a second F (or A) to Old Fenn opens it, the camera holding on the three, the title top left, a card each along the bottom (name, kit in its colour, a weapon of its kind as the bag draws it, a line on how it fights, and Hire for `village.hireCoin` (60) coin, or "With you, let go"). Left and right choose, F or A hires, X or Q lets one go, Esc leaves; clicking works too.
- **The rules:** a new `hire` message (a kit and the coin held) and `dismiss`; the village's room sends as many at once as the Tavern's tier allows (one, two, three), one of each kit, within the party's four, and a tier-4 Tavern's hires read telegraphs in `hirelings.quickReact` (70%) of the time. The browser pays on `hired`. Anyone in the village may hire, for their own coin.
- **They follow the party:** `HostRoom.handOff` takes the room's henchmen as cards (name, kit, level, quickness) into the next room, new or open, and the last player sent home from an end card takes them too. A friend joining a full party takes a henchman's slot (any room, not only the village or a rest room as the backlog said). Hires last for the session; a new visit to the game starts without them.
- Old Fenn's line, and the debug panel's henchmen now named for their kits.
- Tests: cards carry a henchman out of one room and into another, a friend joining a full party takes a henchman's slot, a quick hire answers sooner, the wire (`henchman.test.ts`); test:net: one hire at tier 1, two at tier 2 after raising the Tavern, a friend joining the full party takes a henchman's slot, and a henchman hired in the village follows the party through the ring onto the floor. check 195, parity identical, test:net, smoke 7/7. In the browser at 1366 by 768: the board over the three, Bryn hired for 60 coin and with the party (`docs/screenshots/tavern-hire.jpg`); the pane's coin put back after.

**Next**

- The Phase 2 gate is Michael's: a solo evening of three to five runs with henchmen on the hosted build (a party of four needs the Tavern at tier 3). The producer words the questions and files it.

## 2026-10-29: local session, P6: the bow and staff henchmen

**What changed**

`auto/local-henchmen-kits`, stacked on `auto/local-henchman`. No protocol change.
- **Three kits in turn:** "Add a henchman" now brings a sword (Garrick), then a bow (Bryn), then a staff (Tamsin); `addHenchman` also takes a kit.
- **Range:** the bow keeps `hirelings.bowRange` (10 m), the staff `staffRange` (8 m), and both step back from anything nearer than `rangedMin` (4.5 m) while still facing it.
- **Abilities:** every `abilityCheckTicks` a henchman with a ready ability and a target in reach uses one on `abilityChance` (40%).
- **Combos, sometimes:** `comboChance` (half) of the time it turns on an enemy someone has set up (Shatter, Skewer or Detonate), to pay it off; which ticks it does so come from the tick and its id, with no roll.
- **Reviving:** with nothing threatening it, a henchman goes to a downed friend (players before other henchmen) and holds talk until they are up. It can go down itself, and players revive it as they would a friend. Party scaling already counted every hero, henchmen included.
- Tests: the kits in turn; a bow steps back, closes and shoots in range; a downed player is revived; three henchmen pay off a combo in a fight (the gate's callout). check 192, parity identical, test:net, smoke 7/7. In the browser, on floor 1 of seed 11, Garrick, Bryn and Tamsin cleared the guard room with none of them hurt, Bryn shooting from 9.8 m and Tamsin from 7.8 m. Three may be too strong for floor 1; the gate's run to floor 3 will say.

**Next**

- P10, the tavern's hiring room (after Michael's mockup: the henchmen standing in the room, each with a card and a price), henchmen following the party through rings and giving their slot to a friend who joins. Then the Phase 2 gate.

## 2026-10-29: local session, P3: a henchman who fights

**What changed**

`auto/local-henchman`, stacked on `auto/local-modifiers`. Protocol unchanged but for a new cheat.
- **The brain** (`shared/src/sim/henchman.ts`): a hero in a party slot with no browser, `PlayerState.henchman`, whose command HostSession writes each tick from the sim (server only, deterministic, its rolls from the sim's rng). It follows the nearest player, fights the nearest enemy near itself or its leader (closing, then pressing attack every `hirelings.attackEveryTicks`, so it chains), and when it stands in an enemy's telegraph it notices only after `hirelings.reactMs` (450 ms; a player about 250), then dodges out (`dodgeChance`, 55%) or raises its guard. Every number is a slider under `hirelings`.
- **In the party:** `HostSession.addHenchman` (a debug cheat, "Add a henchman", until the tavern hires them in P10) adds a sword henchman at the asking hero's level, named Garrick, Bryn, Tamsin or Odo, within the party's four. It is drawn as any other hero with its name over it and listed in the party panel. Rings, the rest room's bank and loot pass it by (the players decide when to go, and loot is theirs); it does not yet follow through a ring (P10).
- **Two smoke-test fixes the run surfaced:** talk now reaches 3 m (it was 2.4), since a hero pressing on a keeper's counter slides along it and can end out of reach; and the test's walks stop when a hand-off takes the hero out of the snapshot.
- Tests: a henchman alone kills three grunts and takes hits; it reads a telegraph only after `reactMs` and answers it once; rings and loot pass it by and the party's cap holds (`henchman.test.ts`). check 188, parity identical, test:net, smoke 7/7 three runs in a row. In the browser: on floor 1 of seed 11, Garrick cleared a guard room and its reinforcements alone in about 20 s while the player stood in the doorway, going from 100 to 66 health (`docs/screenshots/henchman.jpg`).

**Next**

- P6, the bow and staff henchmen (range, abilities, combos now and then, reviving a downed player), then P10, the tavern's hiring room after Michael's mockup, with henchmen following through rings. Then the Phase 2 gate.

## 2026-10-28: local session, P8: Cursed and Haunted; doors made the server's

**What changed**

`auto/local-modifiers`, stacked on `auto/local-interiors`. Protocol 15.
- **Two modifiers** (`portalChoice.ts` `MODIFIERS`): **Cursed**, no revives (`stepRevives` does nothing on a cursed floor; a downed hero still gets up once the room is cleared) and double loot (a big room drops twice); **Haunted**, every enemy but the Warden gets up once, `dungeon.hauntedRiseMs` (1.2 s) after it falls, at `dungeon.hauntedHp` (half) its health, in a green breath with a groan; a room does not clear while a fallen enemy is still to rise.
- **Where they come from:** a fifth row on Wren's Random tab (None, Cursed, Haunted, each with its words), and a story dungeon may carry one (Emberhall is Haunted). The choice, the run's plan, every floor's spec and `SimState.floor` carry it; the ring's label and the floor's line top right name it. Floor-only, so the parity hashes are the slice's.
- **Doors are the server's alone now** (`stepDoors` in `stepSim`, out of `stepPlayer`). The smoke test caught the browser's prediction taking a door the server did not, when a walk grazed its edge, and snapping back from inside; a player brushing a door would have seen the same. The browser's hero now follows the server through a snapshot later, and a jump that long is not counted as a prediction snap.
- Tests: the modifiers on the wire and down to the floor, Cursed blocks a revive (a normal floor allows it) and doubles a big room's drops, Haunted rises once at half health and holds the room until the second fall (`modifiers.test.ts`); doors are not taken by a hero stepped alone (`interior.test.ts`). The smoke test's stop at Wren's table is tighter (it could end past talk range). check 185, parity identical, test:net, smoke 7/7 three runs in a row (two runs before those failed the Wren menu test, which passed alone; watch it).

**Next**

- The henchmen (P3, P6, P10), the tavern's hiring room after Michael's mockup. Then the Phase 2 gate.

## 2026-10-28: local session, interiors: the store, the storehouse and the tavern

**What changed**

`auto/local-interiors`, stacked on `auto/local-shrine-interior`. No protocol change. Michael, 28 Oct, after the shrine's screenshots: "this works for the interiors… just make sure each interior matches its intent and is unique." They can be dressed up later, or stay as the lower tiers' rooms.
- **Three more rooms** in the village level, each far off the square in its own direction, each reached through its building's door, each keeper now inside behind a counter facing the door:
  - **Aldous's General Store** (east): plaster and timber walls, a plank floor, his counter with scales, a till and coin, three boards of jars, bottles and boxed goods behind him, a rack of swords, bows and a shield on the east wall, barrels and sacks by the west, a red rug, two warm lanterns.
  - **Marta's Storehouse** (west): a stone floor and plank walls, racks of crates and chests down both walls, stacked crates in the corners, the strongroom's iron vault (a brass wheel, rivets) behind her desk with its ledger, quill and one candle, cool lanterns.
  - **Old Fenn's Tavern** (south; the Rusted Stag of Michael's mockup): timber walls, the bar with mugs and four kegs behind it, a stone hearth with a fire and a flickering orange light, three tables with stools, mugs and candles, a ring of candles overhead, the stag's head and the order's blue banners over the kegs.
- **Each in its own materials** (`INTERIOR_STYLE`), with candle and hearth light that flickers. Shared door and furniture drawing; furniture the dressing draws itself (barrels, kegs, crates) is no longer a plain box.
- **The store and the stash are framed by their rooms** like Wren's menu: the camera holds a shot of the keeper at their counter, the menu to the right on a wide screen; the talk box closes as a menu opens.
- Tests: every building in and out, its keeper in reach at the counter, every inside far from the square and the others (`interior.test.ts`); the village solidity test now runs into the store's wall away from its door. check 180, parity identical, test:net, smoke 7/7. Screenshots of each room in `docs/screenshots/`.

**Learned**

- **A test that ran into a building's door now walks inside it**: doors are the one place a wall is not a wall.

**Next**

- P8, the two modifiers, then the henchmen; the tavern's hiring room (P10) after Michael's tavern mockup.

## 2026-10-28: local session, interiors: Keeper Wren's shrine

**What changed**

`auto/local-shrine-interior`, stacked on `auto/local-portal-menu`. No protocol change. Michael's call (decisions.md "Wren's portal menu"): interiors you can enter, the shrine first, for him to judge.
- **The inside is part of the village level** (`village.ts`: `InteriorDef`, `DoorLink`): a 14 by 12 m room far north of the square, out of sight, with walls, a table and two bookshelves as colliders. Its walls fade for the camera as a dungeon's do. Keeper Wren stands inside now, at her table.
- **Doors** (`throughDoor` in `stepPlayer`): stepping into the shrine's front door puts the hero inside facing in, and the inside door puts them back on the square before the shrine, past the ring. In `stepPlayer` so the browser's own hero goes through at once and the server agrees; each arrival lies outside the other door's circle. One room, so friends see each other go in; no loading. The camera snaps through with the hero, facing in.
- **The room** (`VillageView.buildInterior`): dark stone and planks, a dark shell hiding the sky and woods, Wren's table with a violet orb (its light) and candles, two candle stands with warm lights, shelves of books, crystals in the far corners, a violet rug and a rune circle before her, and the doorway's daylight.
- **Her menu is framed by the room:** while it is up the camera eases to a set shot from the room's front, Wren and her orb in the left third; on a wide screen the menu sits to the right so she shows (Michael's mockup). Her words close as it opens.
- Tests: a hero walks in through the front door and out through the inside one, no arrival in a door's circle (`interior.test.ts`); the smoke tests that talk to Wren now go round the ring, into the shrine and out. check 176, parity identical, test:net, smoke 7/7 twice. In the browser: in and out with no correction, the room, and the menu over the framed shot at 1366 by 768.

**Learned**

- **A test that steers the camera at a door keeps steering after it,** walking the hero straight back through: the smoke helper stops turning once the hero is on the far side. A player holding W after a door walks on into the room, since the camera turns with them.
- **Wren stood 2.3 m from her table's front** with talk reaching 2.4: she now stands against it.

**Next**

- Michael judges the shrine. Then the store's, the storehouse's and the tavern's insides the same way (the tavern with P10's hiring room, after his mockup), and P8.

## 2026-10-28: local session, P7: Keeper Wren's portal menu

**What changed**

`auto/local-portal-menu`, stacked on `auto/local-stash`. Protocol 14. Built from Michael's mockup and answers (decisions.md "Wren's portal menu").
- **The rules** (`shared/src/game/portalChoice.ts`): five difficulties, Easy (-25%) to Legendary (+150%), each filling every room with that much more of the budget and paying that much more (`depthMult`); the shrine opens Normal at tier 1 and one more a tier. Three sizes (12, 22, 34 pieces on the first floor, more each floor), 1 to 8 floors. Five story dungeons to start: The Old Cellar (hand-built), Mossgate Barrow, The Saltmarsh Warrens, Emberhall, The Hollow Crown, each with a level range (a guide), words, reward slots and key enemies; the generated ones from a fixed seed, so each is the same place every time. A run's plan and every floor's spec carry the difficulty and the story id.
- **The menu** (`client/src/ui/PortalScreen.ts`): a second F (or A) to Wren opens it, violet and candle-coloured after the mockup. Story tab: the dungeons in order, locked until the one before is cleared, each with its picture of rewards (as the bag draws those slots), key enemies and Open Portal; the player's own editor dungeons follow. Random tab: floor count, size, the themes shown locked ("later"), difficulty with the locked ones saying which shrine tier opens them, and Reshape Portal. Q and E (LB, RB) change tab, up and down choose, left and right change a setting, F or A opens, Esc, Tab or B leave; clicking works too.
- **The server**: a new `portal` message; `VillageRoom` refuses a difficulty past its shrine's tier and leads the ring with the choice. Whether a story dungeon is open is the browser's to say (progress is in its save until Phase 3); a win records the story cleared and says which opens next.
- **A second word now acts on letting go of F.** Holding F to build (P4) begins with a press, which at a keeper already talking was taken for opening their menu; now a hold that builds opens nothing.
- Tests: difficulty caps, the wire, plans and specs carrying difficulty and story, a story dungeon the same whatever the server's seed, harder paying more (`portalChoice.test.ts`); test:net: Hard refused at shrine tier 1, a random choice and a story one taken, the ring saying so; the smoke test's Wren case now opens the menu and takes story 1. check 174, parity identical, test:net, smoke 7/7. In the browser: the menu by keys, both tabs, a large 3-floor Normal run reshaped and the ring saying so.

**Learned**

- **Only four enemy kinds exist** (grunt, archer, brute, the Warden), so the key enemies are those until E1's themes. Rewards are slots, not items, until a story dungeon has a loot table of its own.

**Next**

- Wren's shrine interior, enterable, her menu framed by the room (decisions.md, interiors), for Michael to judge before the other three.
- Then P8, and the henchmen with the tavern's hiring room (Michael's tavern mockup).

## 2026-10-28: local session, P9 and D5: Marta's stash, and the bag at risk

**What changed**

`auto/local-stash`, stacked on `auto/local-general-store` (which also gained the store's rows drawn as the bag's cells and the respec at Wren's shrine, after Michael's look). No protocol change.
- **Marta's stash** (P9; Michael's answers, decisions.md "The stash's design"): a second F (or A) to Marta opens it, in the village that is yours. The stash is a wide grid, 8 across like a RuneScape bank, the bag beside it 4 across. It holds `village.stashBase` (16) spaces and `stashPerTier` (8) more a Storehouse tier: 16, 24, 32, 40. F or A (or a click) picks an item up and puts it down, swapping with what is there; X on a pad (Q, or a shift- or right-click) sends it straight to the first free space on the other side; Esc, Tab or B puts a held item back, then leaves. The stash lives in the owner's browser with their village save (P2), never sent to the server, until Phase 3's ledger; the room's word on lumber, stone and tiers no longer overwrites it. A visitor is told their things are in their own village.
- **The bag at risk** (D5; decisions.md 28 Oct, extraction-style): a wipe on a floor now also sends each player `bagLost`, and the browser empties its bag but for the safe pocket, the bag's first `village.pocketBase` (3) spaces and `pocketPerTier` (1) more a Storehouse tier. Worn gear and the stash are never touched. The pocket is marked (striped) on the hero screen and at Marta's; a find never lands in it by itself, so what goes there is the player's choice, made at Marta's. The run summary counts what the wipe took; a toast says so.
- Marta's line, and the Storehouse's words on its tier, say what is safe.
- Tests: the wipe sends `bagLost` to each player (`loop.test.ts`). check 170, parity identical, test:net, smoke 7/7. In the browser: two items quick-moved into the stash, one picked up and put into a pocket space (swapping), the grid and the striped pocket; a `bagLost` took the three items past the pocket and kept the pocket, the two worn pieces and the stash. The pane's save put back after.

**Learned**

- **A find put in the first free space would have gone straight into the pocket,** making the risk vanish for anyone with a near-empty bag. Finds and taken-off gear now skip the pocket.
- **The village's room replaced the whole save,** which would have wiped the stash the moment the village answered. It now replaces only what the room holds.

**Next**

- P7, the portal board, after asking Michael about Wren's dungeon chooser (he has thoughts). Then P8, and the henchmen.

## 2026-10-28: local session, P5: coin and the General Store

**What changed**

`auto/local-general-store`, stacked on `auto/local-village-tiers`. Protocol 13.
- **Aldous's shelves** (`shared/src/game/store.ts`): rolled each day (UTC) from the catalogue, `storeStock` items for the store's tier (4 at tier 1, 2 more a tier). Commons only, of materials up to a tier above the store's; the first three are a melee, a ranged and a magic weapon, so there is always one for another weapon kind. Each place is rolled from the whole catalogue and brought down to the best material the store can get, so raising the store keeps the same things in better materials and adds more. `VillageRoom` keeps the day's shelves (and what was bought from them) and sends them with the village.
- **Prices** in `tuning.village`: a tier-1 common costs 20 coin, each tier 1.8 times more, a rare three times; Aldous pays 30% of his price.
- **Buying and selling.** A second F (or A) to Aldous opens the store: the shelves and the bag side by side with prices and the coin you hold; up and down to choose, left and right to change side, F or A to buy or sell, Esc, Tab or B to leave; clicking works too. New `buy` (a shelf uid and the player's coin) and `sell` (a bag item, checked as D13's drop is) messages; the room answers `bought` (the item, the price) or `sold` (the uid, the price) and the browser changes the bag and the coin. Anyone in the village may trade, visitors too; a bought item is gone from the shelf for everyone until tomorrow.
- **A champion point taken back now costs coin, at Keeper Wren's shrine** (`village.respecCoinPerPoint`, 15 a point, a reset all of them; decisions.md 27 Oct: free until coin came; Michael, 28 Oct, liked the shrine as the place). Within 6 m of Wren the Champion tab takes points back and shows the coin held; elsewhere it says where to go. Wren says so too.
- After Michael's look at the first version: each row on the store's lists is drawn as the bag draws an item (its icon in a cell with the shape's name and rarity), then what it does, then its price.
- Aldous's line no longer says his shelves are bare.
- Tests: prices, the day, the shelves (the same all day, a weapon of each kind first, commons within the tier, the same things better as the store rises), the wire (`store.test.ts`); test:net's village now has a visitor refused short of coin, then buying a shelf item that leaves it for both, and selling it back at Aldous's price. check 170, parity identical, test:net, smoke 7/7. In the browser: the store opened on a second F, a warhammer bought (300 to 264 coin, the shelf one short), a staff sold for 6, Esc closed it; the pane's save put back after.

**Learned**

- **Rolling each tier's shelves from that tier's catalogue reshuffled them** when the store rose (an oak shortbow became an elm one, the cape changed colour). Rolling from the whole catalogue and capping the material keeps a shelf a shelf.
- **Coin is still the browser's,** so the room takes the buyer's word for it, as with upgrades; the item a seller names is checked as an item could be, and the bag is the browser's to empty.

**Next**

- P9 and D5: the Storehouse's stash, and the bag at risk. Then P7, P8.
- Michael: prices are a first guess (`village` sliders).

## 2026-10-28: local session, P4: the four buildings' tiers

**What changed**

`auto/local-village-tiers`, stacked on `auto/local-village-save`. Protocol 12.
- **Prices** in `tuning.village`: tier 2 costs 40 lumber, 30 stone and 80 coin, and each tier after 2.4 times the one before (tier 3: 96, 72, 192; tier 4: 230, 173, 461). Lumber and stone are the village's; coin is the owner's, in their save.
- **What a tier gives** (`villageSave.ts`, for P5, P7, P9 and P10 to use): the shrine opens portals up to one tier above its own; the store stocks 4 items a day and 2 more a tier; the storehouse keeps 12 spaces a tier; the tavern hires a henchman a tier to three, and at tier 4 they are quicker.
- **Building one.** Each building's keeper (Wren, Aldous, Marta, Old Fenn) now says its tier, what it gives, what the next would bring and cost, and what the owner still needs. The owner holds talk (F, or A on a pad) for `village.upgradeHoldMs` (0.9 s) to build it, a hold so spending is never an accident; the hint shows it and fills while held. A new `upgrade` message carries the building and the owner's coin; `VillageRoom` takes it only from the owner, checks the village's lumber and stone and the coin they say they have (their browser holds it until Phase 3), pays, raises the tier, sends everyone the village and the owner an `upgraded` message, whose browser takes the coin and says so. A visitor hears it is the host's to build.
- **The tier shows** on the building: a pennant on the roof for each tier (the top one gold), and the numeral on its sign ("General Store II").
- Tests: prices, what is missing, paying, the top tier, the wire (`villageSave.test.ts`); test:net's village run now has the visitor refused, the owner refused short of coin, then the store raised to tier 2 with the village paying lumber and stone and both players seeing it. check 166, parity identical, test:net. In the browser: Aldous's words, the hold filling, the store raised (coin 300 to 220, lumber 150 to 110, stone 120 to 90), the panel and the sign saying II after a reload. The browser pane's save was put back after.

**Learned**

- **Coin is the player's and lives in their browser,** so the room takes the owner's word for how much they have, as it takes a loadout's. Phase 3's ledger ends that.
- **Wren already uses a second F to turn the ring,** so holding F at her to raise the shrine also turns the ring if her words were already up. Small; a press-on-release for the ring would part them.

**Next**

- P5, coin and the General Store (Aldous's stock, sized by the store's tier), then P9 and D5, P7, P8.
- Michael: the prices are a first guess (`village` sliders); a run banks about 100 lumber and 70 stone over three floors.

## 2026-10-28: local session, P2: the village save

**What changed**

`auto/local-village-save`, stacked on `auto/local-dodge-smash`. Protocol 11.
- **The village is a save of its own** (`shared/src/game/villageSave.ts`): an id, lumber, stone and the four starting buildings' tiers (1 to `village.maxTier`, 4). The browser keeps it under P1's key, which gains the id and the tiers on first load.
- **The hello carries it when joining a village.** The server checks it (`readVillageSave`: an id, whole counts within bounds, tiers that exist; a bad one refuses the hello whole) and `VillageRoom` keeps the first one it is given. From then on the room's copy is the village: a floor's bank adds to it on the server (`FloorRoom.onEvents` credits the village the run came from).
- **A new `village` message** goes to each player on joining and whenever the village changes: the save without its id, the host's name, and whether it is this player's own (their hello carried the same id). Only the owner's browser keeps it, replacing its save with the room's count; a visitor's own save is never touched. A panel top left shows "Your village" or "Vale's village", the lumber and stone and each building's tier.
- The browser still adds its own banks to its save as they happen, so a tab closed mid-run keeps them; the room's count, which has them too, replaces it on the way home.
- Tests: the save's bounds and the hello (`villageSave.test.ts`); test:net's village run now brings two saves and checks the gate: the maker's is the room's, the visitor is told it is the host's, and the run's two banks grew it from 10 lumber and 5 stone to 15 and 9, seen by both. check 163, parity identical, test:net. In the browser: the panel in the village, the save given an id.

**Learned**

- **Ownership by room code broke on the way home,** because a session id changes with every room. An id kept in the save, never sent back to anyone, is what says whose village it is.
- **"Costs it could have paid"** cannot be checked yet: no tier has a price until P4, and the save does not record what was spent. P4 can keep a running total of lumber and stone earned if the check is wanted.

**Next**

- P4, the buildings' tiers: prices in `tuning.village`, an upgrade at each building's villager, and the tier showing on the building.

## 2026-10-28: local session, D9's scaling and D4: a quicker roll with perks, things to smash, the health potion

**What changed**

`auto/local-dodge-smash`, stacked on `auto/local-bigger-rooms`, one commit each (and the docs). Protocol 10.
- **D9's scaling (Michael: option A).** Each Second wind rank (the level-40 row) takes `talents.windCancelMsPerRank` (10 ms) off the point a roll can be cut, and each Light step rank (champion) `champion.lightstepCancelMsPerRank` (4 ms), never under `dodge.cancelFloorMs` (110). Maxed, both bring 170 ms to 110. Both perks' text says so. With neither, it is `cancelAfterMs` to the bit, so parity is untouched.
- **D4, things to smash.** Crates, barrels and urns stand against the walls of a generated floor's rooms and halls (not the rest room or a stair, never within 3 m of a doorway), placed from the floor's seed in `floor.ts` so every browser has the same; the sim keeps only which are broken (`SimState.floor.broken`), so a snapshot grows by a few ids. About 20 to 30 a floor, 4 to 7 a fight room, over five seeds. Any hero's blow breaks one: a swing in its arc, a shot (it stops there), a burst, a whirlwind's turn, a charge, a bash, a frost ring (`sim/smash.ts`). A crate or barrel gives `loop.smashLumber` (1), an urn `loop.smashStone` (1), carried by the party until the floor banks (with the deeper floors' bonus) and lost with a wipe. They do not block movement. Drawn from primitives (`client/src/render/PropView.ts`; the repo has no KayKit models, everything is made in code), with splinters or shards, dust, a sound, and "+1 lumber" floating up.
- **D4, the health potion.** `loop.potionChance` (12%) of smashed props drop one on the floor; the first standing hero over it with room on the belt (`loop.potionMax`, 3) takes it. G, 4 or d-pad left drinks one (`PlayerCommand.drink`, a press, predicted like the rest): `loop.potionHeal` (40%) of max health at once, not at full health, one a second. The belt is `PlayerState.potions` on the server; the browser saves the server's count and brings it into the next room on the loadout (`Loadout.potions`, clamped, taken on joining only; rule 1's accepted exception, like the bag). The HUD shows "Health potion ×N G" under the draughts, and a toast names the keys.
- Tests: the scaling (ranks, the shut row below 40, the floor, i-frames kept); placement (the same every build, against a wall, nowhere it should not be); a swing breaks what is in front and not behind; an arrow stops at a crate; banking pays the smashed lumber and stone, a wipe loses them; a potion rolls out, waits for a belt with room, and is taken; drinking heals, waits a second, refuses at full; the loadout's belt and the `drink` press on the wire. check 160, parity identical, test:net, smoke 7/7. In the browser: a swing broke a crate and an urn (1 lumber, 1 stone), a potion rolled out and went on the belt, the save kept it into the arena, and a drink took 118 back to 127.

**Learned**

- **A level shot flies over a crate.** Arrows leave at chest height and a crate is under a metre, so a crate is broken by aiming down (D12's free aim) or by a swing. The soft target never picks a prop.
- **A handoff carries the loadout ClientSession kept at the last gear change,** so the belt would have been lost at a portal. The browser now refreshes that loadout whenever it saves (`ClientSession.keepLoadout`), without sending it.
- **`Object.assign` cannot set a three.js mesh's position** (it is a read-only property); tsc does not catch it. The first PropView threw on every floor.

**Next**

- Michael plays a floor: smash, drink, and judge how much the props pay and how often a potion drops (sliders under `loop`).
- Then, village first (Michael, 28 Oct): P2, P4, P5, P9 with D5, P7, P8, then the henchmen, then the gate.

## 2026-10-28: local session, D10, D13, D12, D2: death and home, drop to the floor, free aim, bigger rooms

**What changed**

Four stacked branches on `auto/local-dungeon-rules`, one commit each (and the docs): `auto/local-death-home`, `auto/local-drop-to-floor`, `auto/local-free-aim`, `auto/local-bigger-rooms`. Protocol 9.
- **D10, death and going home.** A downed hero lies still (`coop.crawlSpeed` 0; T5's 1.1 is a slider away). A wiped floor's party stays down and no ring opens. The card reads "You died" solo or "Your party was defeated", with a 48 px Return to the village button (F, A). The button sends a new `home` message and `FloorRoom` hands that player alone (`HostRoom.handOne`) to the village the run left from. A win keeps its ring and gains the button. The mouse is freed for the button and the pause card stays away.
- **D13, drop to the floor.** Drop on the hero screen sends the bag's item in a `drop` message, checked as a catalogue item with a bonus a roll could give (`readGearItem`). The server lays it at the hero's feet as a drop only its owner sees, marked `dropped`: taken back only once the owner has stepped away, never banked, carried or lost, and kept when a rest room banks. At most `gear.maxDropped` (12) a player in a room. Handing items over waits for Phase 3.
- **D12, free aim over the shoulder.** With a bow, staff, crossbow or wand out and no lock-on, the camera moves 0.85 m right of the hero (short of any wall) and comes in to 80%, and the reticle pins to the centre. The browser casts from the camera through it against walls, the floor and enemies' bodies (`client/src/game/aim.ts`) and sends the heading and pitch from the hand to what it met (`PlayerCommand.aimPitch`, optional, clamped). A ranged attack or ability with free aim skips soft targeting, tracks the aim while drawn, and leaves along it; lock-on keeps the slice's aim. In the browser, the server's arrow left at pitch 0.154 for an aim of 0.157, on the same heading.
- **D2, rooms a size up.** Four new kit rooms the generator fights in: a 3x3 guard room, a 4x4 hall of pillars, a 6x5 great hall, a 7x7 pit (18 to 42 m across, was 12 to 30). The old four stay in the kit and the editor, so the Old Cellar and any saved hand-built dungeon are unchanged. `dungeon.budgetPerCell` 1 to 0.6. Solo, every enemy a room sends, over 30 seeds:

| Room | Floor 1 | Floor 3 | D1's room, floor 1 / 3 |
| --- | --- | --- | --- |
| Guard room (3x3, was 2x2) | 5.3 | 7.4 | 3.6 / 6.2 |
| Hall of pillars (4x4, was 3x3) | 7.1 | 10.0 | 6.3 / 10.0 |
| Great hall (6x5, was 4x4) | 11.5 | 18.6 | 10.5 / 15.7 |
| The pit (7x7, was 5x5) | 19.0 | 30.5 | 16.6 / 26.2 |

- The floor banners lost "the doors are shut" and the "+40% health" a clear no longer gives (D7, D8 left them).
- Tests: a wipe leaves no ring, keeps the party down and answers `home` only then; a downed hero lies still (and crawls with the slider up); dropping (owner only, after stepping away, not banked, the cap, the item check); free aim (pitch and heading, tracked to release, lock-on and no pitch keep the slice's aim, the wire's clamp). The generator's walk test now checks a big floor has a staircase, not that the way through crosses one. check 151, parity identical, test:net. In the browser: the death card and its button home, a drop round trip in the village, the shoulder camera and an arrow on the aim, a guard room and the hall of pillars.

**Learned**

- **A wiped party used to stand back up to walk to the ring,** because the slice gets heroes up outside a fight. On a floor the end card now holds them down.
- **Picking a dropped item straight back up** is what happens if it lands at your feet with nothing else said, so a dropped item waits for its owner to step away.
- **Free aim needs the shot aimed from the hand, not along the camera.** The camera sits behind and right; aiming along its ray would land every shot left of the reticle, so the browser finds what the ray meets and aims the hand at that.
- **Bigger rooms at D1's density would double the enemies,** so the budget a cell came down to keep D1's counts and give the space to moving.

**Next**

- Michael plays a floor with a bow and a staff (free aim), dies once (the card), drops something, and judges the room sizes and the counts above.
- D9's scaling still wants his answer.
- Then D3 (wear a find straight away), D4 (smashables and the health potion), P9 and D5 (stash, bag at risk).

## 2026-10-28: local session, D7, D8, D9, D11: no heal per room, open doors, a quicker dodge, a reticle

**What changed**

Michael played D1 ("plays pretty well") and sent eight notes (decisions.md, "After playing D1"). The four contained ones are built on `auto/local-dungeon-rules`, stacked on `auto/local-denser-fights`, one commit each.
- **D7, no heal after each room.** A cleared room on a generated floor heals `dungeon.healOnClear` (0) instead of the slice's 40%; the rest room heals every standing hero `dungeon.restHeal` (full) as it banks, and its banner says so. The arena keeps `run.healOnWaveClear`.
- **D8, the doors stay open** (`dungeon.shutDoors`, off). A fight room's fight starts on the first hero in; nobody waits at the door, nobody is pulled in, and the room never walls anyone in or out. T4's shut doors stay behind the switch, and their tests turn it on.
- **D9, a shorter dodge recovery.** `dodge.cancelAfterMs` 240 to 170 ms: any input ends the roll's tail sooner. A roll cut short now keeps the rest of its i-frames (`dodge.keepIframesOnCancel`), because in the slice cutting the tail also ended them, and a held stick cuts it at once, so a shorter tail alone would have made every dodge leakier. The parity test puts back 240 and the slice's ending.
- **D11, a reticle** (`client/src/ui/Reticle.ts`): a dot for melee, a crosshair for the bow and crossbow, a ring for the staff and wand, drawn where the next swing or shot goes. That is the enemy the sim's soft targeting would pick (`pickSoftTarget`, tinted red), or a point ahead along the camera's heading. It glides between targets (`lockOn.reticleRate`) and hides behind the pause card, the hero screen and when down.
- Tests: open doors (a straggler stays where they are, a hero runs out mid-fight), no heal on a clear and a full one in the rest room, the dodge's tail ending under 240 ms with its i-frames kept (and leaking with the switch off). check 142, parity identical, test:net, e2e 14/14 (smoke 7/7). In the browser the dot sits ahead of the knight and the bow's crosshair turned red on a grunt.

**Learned**

- **Soft targeting ignores walls.** The bow's crosshair turned red on a grunt in the next corridor, because the sim would turn a shot toward it. The reticle is honest about that; the sim's choice is D12's to revisit with free aim.
- **With the camera behind the hero, the screen's centre is the hero's head,** so a mark at the screen centre would sit on the hero. Until D12's over-the-shoulder camera, the mark sits on a point 10 to 14 m ahead.

**Next**

- Michael plays a floor: the three rules and the reticle. All the numbers are sliders (`dungeon.healOnClear`, `dungeon.restHeal`, `dodge.cancelAfterMs`, `lockOn.reticleRate`) and `dungeon.shutDoors` a switch.
- D9's scaling with levels and perks needs his answer (Second wind's milestone and a Nimble champion perk, recommended).
- Then D10 (death and the button home), D13 (drop to the floor), D12 (free aim), D2 (bigger rooms): all deep work.

## 2026-10-28: local session, D1: denser fights

**What changed**

- **About twice the enemies a room** (`tuning.dungeon`): a budget of 1 a cell (was 0.45), +35% a floor deeper (was 25%), 2 for each player past the first (was 1.5), and 70% of it in the first group (was 60%), so a room arrives as a fight.
- **Guard rooms mix in archers,** at most one for every two blades. They were grunts only, which made them a queue.
- **Three attackers a hero on a generated floor** (`dungeon.attackersPerHero`). The slice's two (`grunt.maxAttackers`) left most of a fuller room circling. The arena has no `SimState.floor`, so it and the parity test keep two.
- Solo, every enemy a room sends (first group and reinforcements), averaged over 59 seeds:

| Room | Floor 1 before | Floor 1 now | Floor 3 before | Floor 3 now |
| --- | --- | --- | --- | --- |
| Guard room (2x2 cells) | 2.0 | 3.6 | 3.0 | 6.2 |
| Medium | 3.2 | 6.3 | 4.3 | 10.0 |
| Large (4x4) | 4.9 | 10.5 | 6.5 | 15.7 |
| Arena (5x5) | 8.2 | 16.6 | 10.9 | 26.2 |

- Three new floor-run tests: a guard room meets one hero with three or more, a large room has six or more and more again on floor 3, and three enemies hold attack tokens at once on a floor while `grunt.maxAttackers` stays two. All three fail on the old numbers.
- check 138, parity identical, test:net (0 corrections on the floor walks; a four-player snapshot 6.0 KB), smoke 7/7. In the browser, seed 11's large room had seven up at once, three attacking, a brute's slam telegraphed, a 5.9 KB snapshot.

**Learned**

- **Rooms already woke together:** the whole first group spawns when the doors shut. What made a room feel like a queue was the size of the group and the two-attacker cap, not the waking.
- **A guard room's budget was under two,** so with the reinforcement split it sent one grunt, then one more. Most fight rooms are guard rooms, so most fights were one at a time.
- **A scripted bot is no judge of difficulty.** One that walks in and taps attack landed no kills under the old numbers or the new, so the comparison is the per-room counts above, and the feel is Michael's.

**Next**

- Michael plays a floor or two: too much, too little, or right. Every number above is a debug-panel slider.
- D2, bigger rooms (deep work), which these numbers will want to be re-checked against.

## 2026-10-28: local session, quality of life after the feel-pass playtest

**What changed**

Michael played the feel pass and sent a list; the quality-of-life half is built (`auto/local-qol`).
- **Tab opens and closes the hero screen** (it was I). Lock-on moves from Tab to T; middle click and the right stick click stay.
- **Every item has an icon.** `ui/gearIcons.ts` has a 16x16 pixel grid per catalogue shape, in the HUD icons' style, painted in the item's material: base, a lighter and a darker base, and its trim. The cells keep the item's name under the icon; a worn slot's label shows only while it is empty.
- **The three weapon levels are on the Talents tab only.**
- **The HUD's three style chips are gone** (`StyleBar` deleted). A line over the health bar names the hero and the weapon in hand's level ("Knight · Level 6", a gold +N for talent points to spend) with a hairline of progress. The ability slots move under the health bar, in the same corner.
- **The bag tab shows the hero as dressed** (`ui/HeroPreview.ts`): the game's own `HeroView`, put through `applyLoadout` from the profile, facing the player, on a small renderer of its own, drawn only while the tab is open.
- **The mouse wheel zooms the camera**, from half to twice `camera.distance` (`tuning.camera.zoom*`), eased, and kept in the browser. Also - and =, and the d-pad's up and down off the hero screen (rule 4). Over a menu the wheel still scrolls the menu.
- check 135, parity identical, smoke 7/7 (its hero-screen test now opens with Tab and checks the icons, the figure and the levels on the Talents tab). In the browser: icons for all 31 shapes, the dressed figure, the level line, and the zoom from 5.5 m out to 8.5 m on four presses of -.

**Learned**

- **The hero screen redraws by `innerHTML`,** so a WebGL canvas inside it would be thrown away on every keypress. The preview's canvas lives outside and is put back into its slot after each redraw.
- **The game's shared Palette carries the main renderer's reflection map,** which a second renderer cannot use. The preview builds its own from the same `dungeonEnvironment` (now exported), so metal reads the same in both.

**Next**

- Michael's answers on the rest of the list (decisions.md, "After the feel-pass playtest"): the bag at risk with a safe pocket, finds wearable mid-run but still at risk, and the dungeon's feel before the village. The backlog has them as D1 to D5, with P9's stash moved up beside D5.
- D1 (denser fights) is first; it is tuning, so a local session or the builder can take it.

## 2026-10-28: local session, C5: warhammer, crossbow and wand

**What changed**

- **Weapon families.** A family fights its style's fight (its levels, talents and strings) with a chain of its own (`tuning.warhammerCombo`, `crossbowCombo`, `wandCombo`).
- **Each step borrows a pose.** `FAMILY_ANIM` gives each step the pose and projectiles of one of its style's steps, so the views and the shots need nothing new:
  - Warhammer: the sword's sweep, spin and slam.
  - Crossbow: the bow's two quick shots, then the power shot with a long reload. The power shot still sets up Skewer.
  - Wand: the staff's single bolts, five of them, fast.
- **State and checks.** `PlayerState.attackStep` holds the family's step. `Mods.family` travels in the loadout, the server checks it, and it counts only with its own style.
- **A family's heavies** are its style's strings, scaled by `tuning.families`: the warhammer's hit 40% harder and come 30% slower.
- **The warhammer takes both hands** (+20%).
- **The off-hands C4 held back,** each on 3:
  - the tome's **Ward**: the next hit on you and on every ally within 5 m is absorbed, for 8 s
  - the buckler's **Deflect**: every hit is parried for 450 ms
  - the hand crossbow's **Quick shot**: two bolts
- **Drawn as simple meshes in their materials,** on the borrowed poses. The off-hand sits in the off hand with any one-handed weapon. The three abilities have icons.
- **Parity identical.**

**Learned**

- **Borrowing a step's pose made a family cheap.** It carries the slice's swing, its projectiles and its hit timing with it; only the numbers are new. Poses of their own can come later without touching the sim.
- **From behind, the crossbow and the off-hands are hard to see** on the borrowed bow poses. They read in the bag and on the HUD, not yet on the figure.

**Next**

- The feel pass (C1 to C5) is built. It wants a hand on it: heavies, Flow, one weapon per outing, the off-hands and the families.
- Then P2, the village save, or the henchmen (P3).

## 2026-10-28: local session, C4: the off-hand slot

**What changed**

- **The shield slot is the off-hand.** A one-handed weapon takes an off-hand of its kind, and the off-hand brings the third ability.
- **The shield's bash** goes on 3 (or R, or RT). It knocks the nearest enemy in front off its feet and has its own cooldown (`PlayerState.offhandCooldown`).
- **Two-handed weapons** take no off-hand and hit 20% harder (`gear.twoHandDamage`).
- **RuneScape's eleventh slot holds arrows.** With a bow, frost arrows slow what they hit, and a barbed charged shot opens a bleed.
- **What travels and what is checked.** `Mods.offhand` and `Mods.ammo` go in the loadout, and the server checks them against the kinds there are. `PlayerCommand.ability3` is an optional press that a late input carries.
- **On screen:**
  - The HUD shows the third slot only while an off-hand is in use.
  - The hero screen has the ammo cell beside the neck.
  - Item text names the bash, the two-hand bonus and what arrows do.
- **Parity identical.**
- **test:net's flake is fixed.** The netcode test's walk onto floor 2's ring home failed CI four times since 28 Oct (main included, and #89). Both bots stood inside the ring's 2.2 m before the second reached its exact mark, the ring handed the party on, and the bot's walk waited on a room that had stopped sending. A walk now ends once a hand-off arrives.

**Learned**

- **Today's bow and staff take both hands,** so the off-hands for ranged and magic had nothing to go with. The tome, the buckler and the dual hand crossbow moved to C5, beside the one-handed wand and crossbow.
- **The new ammo cell caught the hero screen's cursor.** Right from the head went down to it rather than across to the bag (a tie the ammo cell won). The smoke test walks that route and failed. The cursor now weighs a row change at three steps, so it keeps to its row.
- **One flaky test can hide behind another.** A deterministic floor (`dungeon.seed` pinned) failing only sometimes pointed to timing, not geometry. Checking every CI failure's message found the same waypoint four times.

**Next**

- C5: the warhammer, the one-handed crossbow and the wand, with the tome, the buckler and the dual hand crossbow.

## 2026-10-28: local session, C3: one weapon set per outing

**What changed**

- **The weapon changes only outside a fight** (Michael chose inventory only). The sim holds a requested swap until no fight is on: no doors shut, no waves running. It sits behind `combo.swapInFight`, which the parity test turns on because the slice's scripted parties swap. Parity identical.
- **1 and 2 are the abilities**, beside Q and E; the pad keeps LB and RB. 3 waits for C4's off-hand.
- **The hero screen keeps 1, 2, 3 and the d-pad for its tabs.** New `tab1`, `tab2` and `tab3` actions take the press there before anything else, so a tab change never casts.
- **Gone or changed:**
  - the wheel and d-pad weapon swaps
  - the key numbers on the style bar
  - the HUD's ability keys now read 1 and 2
  - the controls table says how to choose a weapon
- The smoke test that pressed 1 to take the sword back now checks that 1 no longer swaps.

**Learned**

- **The backlog's "move the tabs to free keys" was not needed.** The hero screen already stands the hero still and only opens between fights, so 1, 2 and 3 can mean tabs there and abilities everywhere else, as long as the tab actions are read first.
- **A new hero's 2 does nothing** until the second ability unlocks at level 2. That is the slice's unlock, not a binding fault, and worth knowing when testing keys.

**Next**

- C4, the off-hand slot and its third ability on 3.

## 2026-10-28: local session, C2: Flow

**What changed**

- **A rhythm meter on the hero** (`PlayerState.flow`, `sim/flow.ts`, `tuning.flow`).
- **The beat.** A press as the chain's next step opens (120 ms before to 160 ms after) is on the beat. It is judged on the tick the press was made for, presses during a hit's freeze included, so the server and the prediction agree.
- **What fills it.** An attack's earnings land with its first hit, so swings at the air earn nothing:
  - a light: 8 on the beat, 3 off it
  - a heavy: 14 on the beat, 5 off it
  - the same chain a third time running: half
  - a perfect parry, or a dodge that slips a hit (once a dodge): 20
  - a combo payoff: a whole tier
- **What empties it.** A hit taken costs a tier, and the meter drains after 2.5 s without fighting.
- **The tiers:**
  - I: attacks 5% faster.
  - II: the trail runs hotter.
  - III: a heavy hit lands but does not interrupt.
  - Full: a charged heavy becomes a Crescendo (charge 3, twice the damage) and spends the meter.
- **Harmony:** the payer and another player both at Flow III add 20% to a combo payoff.
- **On screen and in the music.** A thin meter sits under the health bar with tier ticks and a label ("Crescendo: charge a heavy" when full). The fight music adds a layer a tier: hats, then the lead every bar, then bells.
- **Off in the parity test:** parity identical.

**Learned**

- **The first press of a chain from standing is never on the beat;** there is no beat to keep yet. A press that starts a new chain from the last hit's recovery is, so a player who keeps chaining keeps the rhythm.
- **Corrections in a brute fight swing from 11 to 49** over twelve seconds with Flow on or off alike. Flow moves the hero only from tier I (5% faster attacks), so it is not the cause.
- **One smoke failure came from my own scratch runs.** God mode and a Flow switch left on a shared local server failed a test; on fresh servers it was 7/7. Scratch runs should restore what they tune, or use their own server.

**Next**

- C3, one weapon set per outing.
- Flow needs a hand on it: whether the beat window feels like a rhythm, and whether III is reachable in a real fight.

## 2026-10-28: local session, C1: light and heavy strings

**What changed**

- **Hold to go heavy.** Holding attack turns a step into a heavy (`combo.heavyHoldMs`, 250 ms), and holding 450 ms more reaches charge level 2. It is the same on mouse, keyboard and pad: `attackHeld` is a held field on the command, so prediction and the server step it alike.
- **A tap is the slice's light, exactly.** A test compares every tick of the five taps with heavies on and off.
- **Each weapon's string moves** are keyed by the presses that lead to them:
  - Sword: H overhead cleave, LH rising cut, LLH sweeping arc, LLLH pommel break, LLLLH blade spin, HH ground slam, HHH earthsplitter, and HLL whirling counter (Michael's heavy-light-light example).
  - Bow and staff have their own seven.
  - A heavy string without its own move plays H.
- **Each move borrows a chain step's pose, reach and projectiles** (`stringAnim`), so the views follow without knowing about strings until the moves get poses of their own. The numbers are in `tuning` with slider ranges.
- **The HUD names each move** as it fires, so the strings are learned by playing.
- **Behind `combo.heavies`,** which the parity test turns off: parity identical.

**Learned**

- **A hold has to belong to the swing its press started.** The bow's buffer window opens inside the next shot's windup, so pressing and holding for the next heavy turned the *current* light into it. A press made mid-swing now marks its hold as the next swing's (`attackHoldNext`). A test covers it.
- **Heavies add next to no corrections.** In a browser run, the five taps gave 3 to 4 corrections (the known lunge ease); the three heavy moves after them gave 0 to 1 more, and none were snaps.

**Next**

- C2, Flow.
- The heavies need poses of their own: today the overhead cleave is the leaping slam's pose.

## 2026-10-28: local session, P1: the loop's stakes and rewards

**What changed**

- **Carried finds.** On a generated floor a pickup is carried (`SimState.floor.carried`) instead of going straight into the bag.
- **Banking.** The rest room, or the Warden's fall, banks every player's finds in a `banked` event. The event also carries:
  - the coin for the fight rooms cleared on that floor
  - the village's lumber and stone
- **Pay** is `tuning.loop`: 12 coin, 4 lumber and 3 stone for each room cleared, more for the Warden's hall, and 30% more for each floor deeper. Rare drops get likelier deeper too.
- **Losing finds.** A wipe loses what was carried (`findsLost`). A player who leaves mid-floor gives up theirs.
- **The browser saves what the server gives it.**
  - Items go into the bag and coin into the profile.
  - Lumber and stone go into `hearthgate.village.v1`, but only in the browser that opened the village the run set out from. That holds until P2 makes it a real village save.
- **On screen:**
  - The timer line shows what is carried.
  - A summary card greets the party home. F, A or Escape closes it.
  - The equip screen shows coin.
- **Protocol 8.**
- **The slice's arena keeps its own loot**, so parity is identical.

**Learned**

- Banking pays only for rooms actually fought. Since the deeper ring opens on arrival (decisions.md, 27 Oct), skipping rooms is now a real trade: a faster floor for less pay.
- **The summary was hidden at first.** It sat under the Paused card, which shows whenever the mouse is not locked (the critic's open bug). It now sits above that card and below the hero screen.
- The smoke walk's route to the rest room can cross no fight room, so the scratch check steered through one first. One room cleared on floor 1 banked 12 coin, 4 lumber and 3 stone.

**Next**

- C1, light and heavy strings.

## 2026-10-28: local session, combat depth designed with Michael

**What changed**

- A design conversation about combat, drawn up as an interactive page ("Hearthgate Combat Builds") with a Keep, Unsure or Cut on every piece. Michael marked all 43; four conflicts were settled in chat. All of it is in `decisions.md` ("Combat depth").
- **The design doc's Combat section** gains a Builds block, and its Loadout paragraph now says one weapon set per outing. Layer 1 now names the specialization trees.
- **The backlog's Phase 2** gains the feel pass, C1 to C5, after P1: strings, Flow, one weapon set per outing, the off-hand slot, three new families. The builds pass waits as a **(design)** item.

**Learned**

- Michael chose no weapon swap mid-fight. One player can no longer set up and pay off a cross-style combo alone, so combos become party play. That fits pillar 1, and makes the henchmen's combo awareness matter more.
- The slice's parity scenario swaps weapons mid-fight, so the no-swap rule must sit behind a switch the parity test turns back on.

**Next**

- P1 (the loop's stakes), then C1 (light and heavy strings).

## 2026-10-28: local session, Phase 2 planned

**What changed**

- **Phase 2's items** are in the backlog, P1 to P10 and the gate, planned from the design doc with Michael's four answers (`decisions.md`, "Phase 2's shape").
  - The loop's stakes and rewards.
  - The village in the host's browser save.
  - The four starting buildings at tiers 1 to 4.
  - Coin, the General Store and the stash.
  - A portal board with tiers and two modifiers.
  - Three henchmen in three steps.
- The backlog also lists what is not in Phase 2, and three draft gate questions for the producer.

**Learned**

- Nothing in a run is at risk today: a pickup goes straight into the bag, so going deeper costs nothing. P1 fixes that first, because the gate's "holds up" depends on the loop having stakes.
- The fight needs nothing new for henchmen: a henchman is a `PlayerState` whose `PlayerCommand` comes from a brain in `shared/` instead of a browser. Prediction and snapshots carry it as they carry any hero.

**Next**

- The critic's two open bugs, then P1 and P3 (deep work) beside P4 (the builder).

## 2026-10-28: local session, T6c: the slotted perks

**What changed**

- **Nine slotted perks** (`shared/src/sim/champion.ts`), three per constellation, with Michael's answers (`decisions.md`, 28 Oct):
  - Offence: Wide shatter, Teamwork, Deep wounds.
  - Defence: Counterstep, Bulwark, Lifeline.
  - Utility: Long fuse, Momentum, Magnet.
- **Opening and slotting:** a constellation's slotted perks open at 5, 10 and 15 points spent in it; four are slotted at once. They travel as `ChampionState.slots`.
- **Where they change:** `slotsOpen` (coop.ts) allows the village, a floor's rest room once the party has reached it, and the arena's antechamber. Elsewhere `HostSession` keeps the hero's four whatever the browser sends, and the tab says where to change them.
- **The effects** sit where the fight already decides those things: the Shatter splash, the payoff damage, the bleed, the parry, the block, the revive, the combo windows, a new `payCombo` beside the three combo callouts, and the pickup radius.
- **The Champion tab** lists each constellation's slotted perks under its ranked ones, with a slot bar. F or A slots, Q or LB takes one out.
- **Parity identical:** each effect is a branch a hero without champion points never takes. Combo setters (`shatterBy`, `skewerBy`, `detonateBy`, for Teamwork) are recorded only for heroes with champion points.

**Learned**

- A slotted perk whose constellation loses its points stays slotted and does nothing, on both sides. Refusing it instead would make the server drop the whole loadout after a respec on a floor, where the slots are fixed.
- Momentum hooks the combo callout, not the payoff hit, because a Detonate burst lands on every enemy it catches and would otherwise refund once per enemy.

**Next**

- T6 is built. Its gate wants a play past level 50, which today takes a seeded save or the debug panel; the pace of the XP curve is still unjudged.

## 2026-10-28: local session, T6b: champion points

**What changed**

- **Earning** (`shared/src/sim/champion.ts`): once any weapon is at level 50, every weapon's XP also banks toward champion points. The first costs 20,000 XP and each costs 250 more than the last, without end (`tuning.champion`).
- **Nine ranked perks in three constellations:**
  - Offence: Precision (damage), Heft (poise damage), Exploit (combo payoffs).
  - Defence: Vitality (max health), Toughness (damage taken), Steady hands (time to revive a friend).
  - Utility: Will (cooldowns), Light step (dodge recharge), Stride (move speed).
- **The ceiling:** Precision and Vitality stop at +15% damage and +15% health (Michael), and the code holds the ceiling even if the per-rank values are tuned up.
- **The player's, not the hero's:**
  - They are saved under their own key (`hearthgate.champion.v1`), so a second character will share them.
  - They travel in the loadout and `PlayerState.champion`.
  - The server refuses ranks the banked XP could not buy, and applies Vitality to max health itself, so the ceiling holds whatever a browser sends.
- **Parity identical:** the state is optional, and a hero without it (the slice, the parity test) gains exact zeros.
- **The equip screen's third tab, 3 Champion,** works by keys and pad like the talents. Resetting is free between fights until coin. A toast marks each point.
- **The design doc's Layer 1** now says the player moves a little, and chooses how.

**Learned**

- Points come from a closed form (the cost's quadratic, settled to whole points), not a loop: banked XP never stops growing, and the sim asks on every XP grant past 50.
- Health is the one champion number not stepped per tick: it is set when a loadout is applied, so the server applies it rather than taking the browser's max health.

**Next**

- T6c: the four slotted perks, which make a build. They are chosen in the village or a rest room.

## 2026-10-27: local session, T6a: style levels to 50

**What changed**

- **Michael's T6 answers** (decisions.md): a +15% damage and +15% health ceiling on champion points' passive perks, shared across characters, free respec until coin, built in three steps.
- **Levels to 50** on the slice's curve. Levels 2 to 5 are where they were; 10 takes 33,000 XP, 20 takes 120,500, 50 takes 683,000, all on the panel's sliders.
- **Every raw gain is a point.** The slice's flat +10% at level 4 is now Might's top two ranks (7, not 5).
- **Milestone rows** (`talents.ts`): one talent opens at each of 10, 20, 30, 40 and 50, four ranks each.
  - Weight: poise damage.
  - Finisher: this weapon's combo payoff (Shatter, Skewer or Detonate).
  - Riposte: parry window.
  - Second wind: dodge recharge.
  - Mastery: damage.
  - The slice's 29 ranks and these 20 make 49, a point for every level after the first.
- **Checks:** a row below its level is shut in the sim, whatever a save says, and the server refuses a loadout whose board its XP could not have bought (`boardProblem`).
- **The talent tab by keys and pad:** move to choose, F or A adds, Q or LB takes off, E or RB resets that column. It had none: only the mouse worked there.
- **The weapon glow** lights at 25 (was 5) and burns gold at 50.
- **Parity identical:** the parity test sets the slice's level-4 bonus and level cap back, and the new talents add exact zeros (the parry check keeps the slice's milliseconds).

**Learned**

- The curve is long for "about 10 after an evening". A floor-1 clear gave each bot 230 to 380 XP, so 33,000 for level 10 is many evenings. The early gaps (3,500 from 4 to 5) set it, and they are the slice's; T6's gate playtest should judge it before the numbers move.
- `levelFor` built a fresh 50-entry table on every call, and the sim now asks it every tick (rows, dodge recharge). It is cached by the six numbers that shape it.

**Next**

- T6b, champion points: earned past 50 from any style, three constellations of passive perks under the +15% ceiling, shared across characters in the save.
- T6c, the four slotted perks.

## 2026-10-27: local session, the Phase 1 gate played by a bot party

**What changed**

- **`npm run gate:party`** (`tests/gate-party.ts`): the gate's machine stand-in, as Michael asked (decisions.md, 27 Oct).
  - **The party:** four of mixed levels and gear (sword 10 in steel, bow 4 in leather, staff 1 in linen, sword 1 in bronze). They take the village's ring together and clear floor 1 to its rest room with no cheats.
  - **How the bots play:** they follow the floor's doorways, all take the enemy nearest the veteran, and close in or keep their range by weapon. They press their abilities now and then, roll from a wind-up beside them, and pick up a friend who is down.
  - **The browser:** with `--client` the squire is a real browser on the client, steered through the game's own commands, and its screen is saved at every combo and every few seconds of a fight.
  - **The numbers:** counted from the server's events: rooms cleared, combos by kind and finisher, damage share, kills, downs, bleed-outs, revives.
- **`tests/bots.ts`:** a bot can bring its own loadout, keeps the events it was sent, and no longer counts the old room's goodbye after a portal as being kicked (a race that showed up only when the goodbye beat the new seat).
- **Filed:** three runs of three on the hosted build cleared floor 1 with 6 to 12 combos each, numbers in `playtest-notes.md`.

**Learned**

- **Mixed levels hardly matter on floor 1.** The two level-1s did as much damage as the level-10 veteran or more in every run. A style level gives little until its talents are spent.
- **Floor 1 is easy for four.** Nobody went down in any hosted run, so the downs went unexercised here.
- **Two traps for anyone steering the client from a test:**
  - The game lays its pending presses over the command `buildCommand` returns, so attack and ability presses have to go there, not in the command.
  - tsx compiles functions handed to `page.evaluate` with a `__name` helper the page lacks, so the page needs a one-line stand-in.

**Next**

- Michael closed Phase 1 on these runs the same day ("I'm good to close it and move on!"). Phase 2, village and loop, is current.
- T6, progression to 50, carried over as Phase 2's first item. Phase 2's own items still need planning from the design doc.

## 2026-10-27: local session, T5c: every piece drawn on the hero as itself

**What changed**

- **The look travels.** The loadout carries what the hero wears as catalogue ids (`look`), and `applyLoadout` puts it on `PlayerState.look`, so the snapshot gives every player everyone's gear. The server checks each id is in the catalogue and that there is one a slot; a look that fails drops the message whole. Optional, so the slice's state never carries it (parity identical). `PROTOCOL_VERSION` 7. It costs a dressed hero about 100 bytes a snapshot.
- **The wardrobe** (`client/src/render/wardrobe.ts`): every shape in the catalogue has its own build on the slice's skeleton, drawn in its material's base and trim colours.
  - Heads: an open med helm with a nasal bar, the closed full helm with its slit and crest, a hide coif tipped back off the face, a wizard's hat.
  - Bodies: chainbody (a mail texture), platebody (pauldrons, a ridge, a gorget), jerkin (a panel and a strap), robe top (wide sleeves).
  - Legs: platelegs, a flared plateskirt, chaps, a robe skirt to the floor.
  - Hands, feet and the rest: gauntlets, vambraces and gloves; boots (metal ones with a toe cap); capes (the Warden's carries his cross); an amulet; a ring.
  - Square and kite shields.
- **Weapons and shields.** The weapons are the slice's, tinted by their material. A bow or staff in hand slings the shield on the back, and a bow carries a quiver. Nothing worn shows a plain tunic, trousers and shoes. A hero with no look (villagers, the test bots) keeps the slice's three figures.
- **Tests:**
  - A catalogue test for the look and its checks (check 77).
  - A `test:net` step: a look reaches the other player, and an unknown id is dropped.
  - The browser bag test asserts the drawn bow (7/7).
  - Parity identical.

**Learned**

- The look is the views' alone, but the snapshot is the one way a player hears about another, and `PlayerState` already carried the name and the mods: an optional field there was simpler than a message of its own.
- A test page talking to the dev client's default server reaches whatever runs on 2567, another session's included. The local client for these tests now gets `VITE_SERVER_URL` pointing at this session's own server.

**Next**

- Michael: try T5 on the hosted build once merged (#75, #76, this).
- The Phase 1 gate on a generated floor.

## 2026-10-27: local session, T5b: the bag and the body

**What changed**

- **The item catalogue** (`shared/src/sim/catalogue.ts`): every piece is a shape in a slot (med and full helms, chainbody, platebody, jerkin, robe top, platelegs, plateskirt, chaps, robe skirt, gauntlets, vambraces, gloves, boots, square and kite shields, cape, amulet, ring, sword, shortbow, staff) made of a material in a family: metal for melee (bronze, iron, steel, black, wardensteel), hide for ranged (leather, hard leather, studded, wyvernhide, stormhide), cloth for magic (linen, wool, silk, starweave, duskweave), wood for bows and staves (ash, oak, elm, yew, heartwood), trinkets for necks and rings (copper, silver, gold), dyes for capes. The pair gives the name ("Iron full helm", "Black platebody"), the kind, the tier and the stats. Past iron, steel and black the tier names are Hearthgate's own, not RuneScape's.
- **What it does in the fight:** armour cuts damage taken (`Mods.armour`, a piece's tier times its shape's weight, hide and cloth less than metal, capped at 60%); a weapon adds 5% damage a tier; rares carry the slice's bonus stats and perks; each worn armour piece of another kind than the weapon costs that weapon 5% damage (Michael: per piece). A shield does nothing while a bow or staff takes both hands. Capes, necks and rings have no kind and never count against you. All of it travels in the loadout the server already takes, so no fight code changed but the armour line in `hurtHero`.
- **Drops** roll from the catalogue behind `gear.catalogue`; the parity test keeps it off with the downs, since loot is rolled in the fight (identical).
- **The save (v2):** a 28-space bag and RuneScape's ten worn slots. The slice's save carries over: its weapons and body armour become catalogue pieces and its rares keep their names, stats and perks. A new hero holds a bronze sword with an ash shortbow and an ash staff in the bag, and no armour. 1, 2, 3 and the wheel take the best weapon of that kind from the bag; the hero fights with the weapon in hand, whatever changed it.
- **The equip screen:** the body laid out as RuneScape's, the bag beside it, what the chosen piece does and what a mismatch costs now. Keys and pad first (move to choose, F or A to wear or take off, Q or LB to drop, 1 and 2 for the tabs), clicks too; the hero stands still while it is open, and it opens on a floor between rooms as well.
- **Tests:** 9 catalogue tests (check 76); browser smoke 7/7, a bow worn from the bag by keys alone and the sword back on 1; `test:net` passes; parity identical.

**Learned**

- The slice's per-style damage in `Mods` already had room for the mismatch rule: armour of another kind lowers the other styles' numbers, so the weapon in hand picks the right one with no new rule in the fight.
- A key tapped faster than a slow headless frame is never seen by the action layer's held axes; the browser test holds keys as a player does.

**Next**

- Michael: the bag and body on the hosted build once merged.
- T5c, every piece drawn on the hero as itself.

## 2026-10-27: local session, T5a: Hearthgate's downs

**What changed**

- **Hearthgate's downs (5A)** behind one switch, `coop.bleedOut` (on). A hero downed in a fight crawls (`coop.crawlSpeed`, 1.1 m/s) and bleeds out over 30 s; then they are out until the room is cleared. A friend holding F for 3 s picks up the downed for free; the out need the helper's Revive Draught (`coop.draughtsPerFloor`, one per player per floor, a counter until Phase 3's items), used when the revive completes. Out of a fight everyone gets back up (the slice's `downMs`), so a cleared room on a generated floor brings the party back; a party all down or out is wiped.
- New state is optional (`PlayerState.bleed`, `draughts`) and never set with the switch off, so the slice's state never carries it.
- **Parity:** the parity test (and `tests/parity.ts`) plays with the switch off, so it still proves every other rule is the slice's to the bit; identical.
- HUD: the bleed-out clock and "Out until the room is cleared", the draughts under the dodge pips, party frames with the bleed-out left or "out", a revive prompt that knows a draught is needed and how many you carry, toasts for a bleed-out and a draught revive.
- Michael's bag-and-body answers recorded (decisions.md): 28 spaces, RuneScape's ten slots, -5% damage per mismatched piece, every piece drawn as itself. Planned as T5b and T5c.
- Tests: 8 downs unit tests (check 67); `test:net` and browser smoke 6/6 with the downs on in every fight.

**Learned**

- A rule the slice does not have can still be checked against the slice: put it behind a switch the parity test turns off, and keep its state optional so the slice's JSON never grows.
- Solo, going down is a wipe straight away (nobody is left standing), so the bleed-out only shows with a party; the bot harness joins a browser's room by its code for a check like this.

**Next**

- Michael: the downs with a friend on the hosted build once merged.
- T5b, the bag and the body; then T5c, the look.

## 2026-10-27: local session, the T3 / T4 / T4b playtest and its follow-ups

**What changed**

- Michael played T3, T4 and T4b on the hosted build: all three gates passed ("everything looks good for the most part"), filed in `playtest-notes.md`. He answered T5's questions as cards (decisions.md, PR #73, merged into this branch).
- **The HUD overlap he saw** was a T4b regression: both pages imported `theme.css`, so the build moved it into a shared chunk that the game's page loaded before `style.css`, and the base styles won (the weapon chips and abilities fell back to their old centred spots, on top of each other). Dev serves CSS in import order, so only the built game showed it. The editor now keeps its own copy of the colour tokens; checked against a production build.
- **A hand-built dungeon has floors of its own**, his second callout (going deeper fell into generated floors): one to five floors, each its own layout, and a run through it is exactly those floors. Every floor but the last ends in a rest room whose violet ring leads to the next; the last ends at the Warden's hall, or in a rest room with only the ring home. The editor shows floors as tabs ([ and ], the stick clicks, N adds, Shift+Backspace removes), each marked ready or not, and Play starts on the floor being edited. Files from before floors open as one floor. The Old Cellar has a second floor, a drop to the Warden. Protocol 6.
- **Tests**: check 59 (the floor rules, legacy files); `test:net` takes The Old Cellar's deeper ring onto its own second floor; browser smoke 6/6 with two floors built by keys alone.

**Learned**

- A stylesheet two Vite pages share becomes its own chunk, loaded first: the cascade order of the built game is not the order of its imports. Check layout against `npm run build`, not only the dev server, when CSS moves between entries.

**Next**

- Michael: approve #73 (T5's answers, docs) and this branch's PR.
- T5, starting with Hearthgate's downs.

## 2026-10-27: local session, T4b: the dungeon editor

**What changed**

- Michael on T4: the screenshots were as expected; the rest room's rings stay open on arrival ("you should be able to skip rooms and rush the dungeon"). On T4b: dungeons saved in the browser plus an exported file committed to the repo, and Keeper Wren picks where the ring leads (decisions.md).
- **Hand-built dungeons** (`shared/src/level/handmade.ts`): a layout is its placements only (piece, cell, turn, height). `checkDungeon` joins facing doorways at one height as the generator does and says in words what keeps a layout from play (no entrance, no way out, overlaps, a piece cut off; notes for walled-up doorways and ones that meet at another height). `FloorSpec.hand` carries one, so it plays through the floor code T4 built. A run can start on one: ending at the Warden's hall it is that floor alone; ending in a rest room its deeper ring goes on into generated floors. The Old Cellar (9 pieces, a staircase up, three fight rooms) ships in `shared/src/level/dungeons/`.
- **The editor** (`client/editor.html`, `client/src/editor/`): a top-down grid with a ghost of the chosen piece at the cursor, its doorways green where they would join a neighbour and amber where one meets it at another height. Keyboard first (arrows or WASD, Q/E or 1 to 0, R, Z/X, Space, Backspace, F copies the piece under the cursor, U undo, Ctrl+S, P plays), the same on a gamepad, the mouse as an extra; 48 px buttons. Checked as it changes. Saved in the browser (a draft too, so a refresh keeps the work); Export and Import files; Play opens the game on `?floor&play&hand=NAME`. The title screen has a Dungeon editor button.
- **Keeper Wren**: F says where the ring opens; F again while she speaks turns it. A `destination` message, checked whole on the server; the ring carries a label (the dungeon's name, Deeper, Home) drawn over it. Protocol 5.
- **Tests**: 7 unit tests (check 58); `test:net` asks Wren for The Old Cellar, has a broken layout refused, and walks the floor with two bots; browser smoke 6/6, the editor built by keys alone, saved and played, and Wren turning the ring. Parity identical.

**Learned**

- Joining doorways by facing sockets made the hand-built and generated floors one format: nothing downstream of `FloorDef` had to change.
- A synthetic keydown on `window` reaches the game's keyboard, so the browser can be driven for screenshots without the mouse capture.

**Next**

- Michael: approve #71 (T4), then this PR; build a dungeon in the editor, play it, and take it through Wren with a friend. Export the ones worth keeping; committed to `shared/src/level/dungeons/` they ship.
- T5, party rules and the Phase 1 gate.

## 2026-10-27: local session, T4: the dungeon generator

**What changed**

- **The kit** (`shared/src/level/kit.ts`): 13 pieces in code on a 6 m grid (entrance, hall, long hall, corner, junction, crossing, staircase, small, medium and large rooms, the slice-sized arena, rest room, the Warden's hall), each with doorway sockets in the middle of a cell edge, pillars and braziers. Walls stand inside a piece's own cells, so neighbours meet back to back and never overlap.
- **The generator** (`generate.ts`): seeded and pure. A floor grows from its entrance, more than half the time from the newest doorways (paths run on) and otherwise from any doorway (branches); it puts the exit (a rest room, or the Warden's hall on the last floor) at the doorway farthest from the entrance, closes loops with short halls and corners between open doorways at one height that are four or more pieces apart, fills to the piece count with side rooms, and tidies away any hall that leads nowhere. Staircases climb or drop 2.4 m. A try that comes out without a joined staircase, a loop (14 pieces and up) or its exit moves to the next seed, so a spec always gives the same floor. About 2 ms for 50 pieces.
- **Floors as levels** (`floor.ts`): the slice's `LevelDef` and `World`, like the village: walls, lintels, a gate per doorway of each fight room (`World.roomColliders`), raised rooms as flat surfaces, staircases as the slice's ramps between landings.
- **The run, room by room** (`sim/floorRun.ts`): the slice's gate wait, intro, budgeted group (size, floor, party; grunts, archers and brutes), reinforcements and heal, per room; a wipe ends the run where it happens; the rest room banks drops. In `SimState.floor`, never set in the arena. The enemy code's only changes: a floor's open-ground check, and a guard for a level without ledge ramps.
- **Rings** are a list (the rest room's violet deeper and gold home), at their floor's height. **Protocol 4**: `welcome` carries a floor's spec, `snap` the rings.
- **Server**: `FloorRoom` per floor, carrying the run's plan (`runPlan.ts`, `tuning.dungeon`: 3 floors at tier 1, 15 pieces on the first floor growing 6 a floor, more with tier and level). The village's ring starts a run; the arena stays for the tests and the lab.
- **Client**: `FloorView` (pieces at their heights, staircases drawn as steps over the ramp, fading walls, portcullises, ten torch lights following the hero, shadows following the hero), the **minimap** (bottom right, every piece shaded by height, stairs arrowed, fight rooms dotted until cleared, the shut room in red, rings, party and your arrow; M or Start for the whole floor), floor texts in the run UI, `?floor&seed=N&pieces=N`.
- **Tests**: 9 generator tests on five seeds from 10 to 50 pieces (deterministic, distinct shapes, reachable, doorways face to face, no overlapping colliders even shut, branching and loops, a joined staircase, open doorways and spawn spots, a hero walking entrance to exit in the sim); 6 floor-run tests (check 51). `test:net`: two bots village → floor 1 → rest room → deeper → floor 2 → home, and the browser's ClientSession up a staircase with no snap. Browser smoke 4/4 with the round trip now through a floor. Parity identical.

**Learned**

- Growing only from the newest doorway makes one corridor; only from random ones makes a blob. A mix, plus loop-closing paths through empty cells, gives floors that branch and loop.
- A smooth ramp reads as flat floor from behind the hero; drawing steps over it (the sim still walks the ramp, feet within 10 cm) makes a climb obvious.
- One shadow map cannot cover a 150 m floor; the moon's shadow area follows the hero instead.
- A floor carries its corpses in every snapshot unless they go: the dead of the last room are dropped when the next room starts.

**Next**

- Michael: the T4 gate on the hosted build once merged: `?floor&play&seed=101&pieces=10`, `seed=202&pieces=18`, `seed=303&pieces=28&at=2`, `seed=404&pieces=40&floors=5`, `seed=505&pieces=50&floors=5&at=5` (M for the whole floor). (Michael answered the clearing question the same day: rings open on arrival, rooms can be skipped.)
- T4b, the dungeon editor; the builder can take kit pieces (archer ledges in the arena piece, more room shapes) and the minimap's polish.

## 2026-10-27: local session, T3: the village and the portal

**What changed**

- Michael on T1 and T2 (decisions.md): "Feels good"; lag testing waits, content first. T1's gate passed on his solo play (PR #69); T2 (PR #68) is out of draft, waiting for his approval.
- His answers for T3: a portal in the arena brings the party home, and the village is a golden afternoon.
- **The village** (`shared/src/level/village.ts`): a second level kind in the slice's own format. The four starting buildings round a square (Portal Shrine north with the portal before it, General Store east, Storehouse west, Tavern south-west), a villager at each door who answers F (TalkUi), a well, trees inside a palisade and a wood beyond. Its run-start line lies off the map, so the slice's sim runs in it unchanged and no run or enemy ever starts there; the arena's `buildWorld` path is untouched (parity identical).
- **Rooms** (`server/src/rooms/`): HostRoom (the old FightRoom) under VillageRoom and DungeonRoom. Play makes a village; everyone standing in its ring for 2 s is handed into a fresh dungeon run; once the run is won or lost a ring opens in the antechamber and takes the party back to the same village, which stays open while they are away.
- **Client**: ServerLink follows a hand-off (a lost seat lands in a village of our own), ClientSession drops the old room's state and builds the new world, Game rebuilds the level's views without a reload (music and the mouse capture survive). The village is drawn in code (VillageView, villageTextures: grass, packed earth, plaster and timber, shingles, planks, fieldstone) under `tuning.villageLook` (a low western sun, gold-to-blue sky dome, bluish shade, dust motes), tunable live in the panel. PortalView draws the ring, its swirl and the fill as the party holds it.
- **Tests**: portal and village unit tests (check 34); `test:net` takes two bots village -> ring -> one dungeon -> finish -> ring -> the same village; the browser smoke test adds the round trip with Keeper Wren's line (4/4). The lab and the gate test start in a run (`?dungeon`).

**Learned**

- A dungeon room closes as its party leaves it, before they have taken their seats in the village, so a village that closed when its last run closed lost the returning party ("seat reservation expired"). It now waits 30 s.
- The paths are drawn pulled toward the camera so they never flicker against the grass, which hid a ring lying on them; the ring now sits higher with a stronger pull of its own.
- The well's roof stood in the camera's way: its collider now reaches the roof and fades like the trees.
- Bots steering by snapshots overshoot a 2.4 m ring at a run; they ease off near a mark.
- CI found two bugs in T2's input slots, both fixed here (#68 as approved has them): a player stalled past 300 ms whose next input never came was held still for good, and a server ticking slower than wall time (CI's runner at about three quarters speed; a busy free host could do the same) let a player's backlog grow without bound, so inputs landed 0.6 s late. A stalled player now picks up from the first input that arrives, and more than four beyond the cushion are used at once, as the slice folded them. The lossy lab row afterwards, one 120 s run: 57.5 corrections a minute over 2 cm, 13.5 over 10 cm; too noisy against T2's single run to call.
- Bots that fall silent read to the slots as late, which widens the cushion; the test bots keep sending while they stand.

**Next**

- Michael: the village and the portal on the hosted build once #68 and this PR are merged (T3's gate is two players village to dungeon and back, nobody stranded, and the village looks like it belongs to the slice).
- T4, the dungeon generator, from the kit of pieces in decisions.md (27 Oct).

## 2026-10-27: local session, T2: the clean link's corrections were enemy bodies

**What changed**

- The lab splits each correction over 10 cm by what the hero was doing (its own swing or ability, a hit taken, placed by the server, or neither), and `--diag` records, for each, every field where the server's hero at the acked input differs from the browser's prediction of that input. Bravo now fights (it faces the nearest enemy and swings), so a pair can try to finish a run.
- The diagnosis: the 0 ms row's remaining big corrections differed in position alone, mid-dodge or mid-run. The server pushes heroes out of enemy bodies in the enemy step (`settle`), which a joiner's prediction never runs. `separateBodies()` is that push lifted out unchanged (parity with the slice still identical); `ClientSession` applies it after each predicted step against the enemies as the last snapshot had them.

**Lab (local)**

A/B at 0 ms, 180 s each: 231 corrections a minute over 2 cm without the push predicted, 6 with it; over 10 cm 23.7 against 1.7 (of those 1.3 placements, 0 from the network).

| Link (120 s) | Over 2 cm a minute | Over 10 cm | of which placed | Holds a minute | Inputs in flight |
| --- | --- | --- | --- | --- | --- |
| 0 ms | 14 | 3.5 | 1 | 3.5 | 61 ms |
| 50 ms | 31 | 2.5 | 1 | 3 | 240 ms |
| 150 ms | 28 | 6 | 1.5 | 5 | 352 ms |
| 50 ms ±20, 2% loss | 47.5 | 4.5 | 2 | 25 | 358 ms |

The lab against the hosted build with Bravo fighting (main, before these fixes): 5 minutes, 0 network snaps, 54 corrections a minute over 2 cm, 8 runs started and none won.

**Learned**

- My first reading (the clean link's big corrections were the swing's lunge) was wrong; the split and the field diff found the real cause in one run. Measure the cause before naming it.
- Over 10 cm, 0 and 50 ms are inside T2's gate (8 / 3); 150 ms is not (6, or 4.5 without placements, against 1). Lossy holds are 25 a minute, over the lab's line of 20.
- The bots cannot win a run even with Bravo fighting; the T1 gate's two players through a run needs people.

**Next**

- Michael: the T1 gate's two-player run (people), and #68 once he has looked.
- T2: the 150 ms row's remaining big corrections (the diag), and the lossy row's holds.
- The lab against the hosted build once #68 ships.

## 2026-10-27: local session, T2: input slots for the lossy link

**What changed**

- T1 merged (PR #67, Michael on GitHub) and is live. Michael played it solo on the hosted build: "Gameplay looks good." He answered the fight's small corrections A (they stay; T2's gate counts corrections over 10 cm). The T1 gate is filed in `playtest-notes.md` with the lab against the hosted build (PR #69): 5 minutes, two browsers through Render, 0 network snaps, 70 corrections a minute over 2 cm, 2.8 holds a minute, but no run finished, since the bot pair only revives.
- `shared/src/game/inputSlots.ts` replaces the slice host's input queue. Each input has a slot one tick after the one before, behind a cushion. A tick whose input is missing runs on the held buttons and counts as that input (acked); the input is dropped when it lands, its presses carried to the next tick. Late arrivals widen the cushion a tick each (up to 15), five calm seconds narrow it, a player silent 300 ms has stalled. 5 unit tests in `HostSession.test.ts` (check 28); `test:net`'s ack checks now allow the server's 18 stood-in ticks after a bot stops.
- `CLAUDE.md`'s netcode section describes the slots and the adaptive delay.

**Lab (local, 60 s a row)**

| Link | Corrections a minute (over 2 cm) | Over 10 cm | Holds a minute | Inputs in flight |
| --- | --- | --- | --- | --- |
| 0 ms | 77 (repeat: 120) | 16 (repeat: 14) | 0 (repeat: 6) | 74 ms |
| 50 ms | 102 | 5 | 7 | 168 ms |
| 150 ms | 76 | 6 | 5 | 364 ms |
| 50 ms ±20, 2% loss | 92 (before: 277) | 8 (before: 170) | 27 | 360 ms (before: 197) |

**Learned**

- The slice's queue already counted ticks roughly right on a lossy link (repeating held buttons, then folding the burst), but every press and key change in the gap landed ticks from the prediction. Standing in for each missing input and acking it keeps the count exact; widening the cushion after the first retransmit means later ones fit, at the cost of the player's actions reaching the server up to a quarter of a second later on that link.
- One 60-second row is noisy here: the same 0 ms row read 77 and 120 corrections a minute over 2 cm. Compare rows over several runs before calling a change.
- On a clean link the over-10 cm count (14 to 16 at 0 ms) was above the gate's 8. I first put it down to the swing's lunge and turn (decision A); the lab now splits each by what the hero was doing, and that was wrong: with Bravo fighting, the rows read 8 / 5 / 3 over 10 cm at 0 / 50 / 150 ms and 4 lossy, and at 0 ms 6 of the 8 were neither a swing nor a hit taken (50 ms: 3 of 5; 150 ms: 1 of 3).

**Next**

- T2: what the 0 ms row's remaining big corrections are (neither swing nor hit: a dodge, a jump or a stall are the candidates). With Bravo fighting the rows are near the gate (8 / 5 / 3 against 8 / 3 / 1), but rows with a fighting Bravo are not comparable with the earlier ones.
- The lab's bot pair cannot finish a run (5 minutes on the hosted build with Bravo fighting: 8 runs, none won, 0 network snaps), so the T1 gate's two-players-through-a-run needs two people.
- The lab against the hosted build once #68 ships, for the real link.
- Bandwidth stays (about 117 KB/s a player).

## 2026-10-27: local session, T2 begun: where the lab's corrections come from, and the clock back from the shelf

Started on Michael's word ("after this work is finished ... please begin the next step ... I don't want to be a blocker", while T1 waits for its gate), on `auto/local-slice-netcode`, stacked on T1's branch. Nothing here is merged or meant to be before T1's gate.

**What changed**

- `shared/src/net/clock.ts`: Hearthgate's Phase 0 clock, back from the shelf for snapshots only (no pings). The offset is the window's least-delayed snapshot rather than the slice's 5% average, and the interpolation delay follows the longest wait for a snapshot a frame saw: the slice's 80 ms on a clean link, rising on a lossy one up to the lag grace (150 ms), never later, since hits on you wait that long so an on-screen dodge counts. Both slew at 10 ms/s. Its numbers are in `tuning.coop` (`interpDelayMaxMs`, `clockWindowMs`, `clockSlewMsPerS`, `clockSnapMs`). 6 unit tests (check 27).
- The lab: `--tune path=value` sends a tuning edit through the server before the run, to test one cause at a time; it reports corrections over 10 cm and the draw delay.
- `decisions.md`: the small corrections in a fight, three options (recommended A, leave them and judge at the gate).

**Lab (local, 60 s a row)**

| Link | Corrections a minute (over 2 cm) | Over 10 cm | Holds a minute | Draw delay |
| --- | --- | --- | --- | --- |
| 0 ms | 75 | 10 | 1 | 83 ms |
| 50 ms | 65 | 5 | 4 | 83 ms |
| 150 ms | 124 | 3 | 4 | 82 ms |
| 50 ms ±20, 2% loss | 277 | 170 | 22 (T1: 30) | 150 ms |

**Learned**

- The fight's corrections are the hero's own swings, not hits taken and not the input queue: at 0 ms the count was about the same with enemies that never swing (164 a minute counting every difference), higher with god mode (319, Alpha fights longer), and unchanged with a four-tick input cushion (159). A melee swing's lunge stretches to its soft target and the soft target turns the hero, both measured on the client against the last snapshot's enemy. Over 10 cm they read 10 / 5 / 3 a minute at 0 / 50 / 150 ms, near Hearthgate's old 8 / 3 / 1.
- With the delay capped at 200 ms the lossy row held only 12 times a minute, but on clean links the delay drifted to 120 to 160 ms after single slow snapshots, later than the lag grace. Capped at the grace: 22 holds, and clean links stay at the slice's 80.
- The lossy row's 170 big corrections a minute are the slice's input queue under retransmits: a player's inputs held 200 ms, the server repeating their held buttons meanwhile, then folding the late burst into fewer ticks, so a dodge or a turn lands at a different tick than predicted.

**Next**

- Michael: the decision on the fight's corrections (decisions.md); T1's gate first.
- T2: the input queue under loss (the lossy row's 170 a minute over 10 cm). Candidates: count the ticks the server guessed and drop as many late inputs when they arrive (keeping their presses), so a late burst is neither folded nor replayed; or Hearthgate's old input slots. Measured on the lossy row before and after.
- T2: bandwidth stays as it is (about 120 KB/s a player); deltas only if the hosted lab or Render's limits ask.

## 2026-10-27: local session, T1: the combat slice on Hearthgate's server

**What changed**

- The combat slice (`mbuckley616/combat-slice`, 363b726) moved over whole. Its engine-free code (`sim/`, `config/tuning.ts`, `level/`, `net/protocol.ts`, `game/Session.ts`) is in `shared/src/` as it was, imported by path (`@hearthgate/shared/sim/world`); everything else (its `Game`, `ClientSession`, views, camera, UI, sound, input, debug panel, CSS, title screen) is in `client/src/` with only import paths changed. Three.js 0.186. TypeScript and Vite stay at 5.x and 6: the slice typechecks clean on them, and dropping `experimentalDecorators` and `useDefineForClassFields: false` (no schema now) gives its classes their own field semantics.
- The slice's `HostSession` runs on the server (`shared/src/game/HostSession.ts`, in `server/src/rooms/FightRoom.ts`): its input queue, acks, folding and staleness line for line, with the local hero taken out and `send` in place of the relay. The room steps it on Hearthgate's wall-locked 60 Hz pump and broadcasts the slice's `snap` every second tick. One room type, `fight`, with the slice's four-letter codes as room ids: Play creates one (solo is a room of one), Invite shares `?join=CODE`.
- Every player is the slice's joiner: `ClientSession` speaks to the room through `ServerLink` (colyseus.js, the relay's events). Its clock runs at the server's speed so debug slow motion, now the server's, slows prediction and drawing alike. It counts corrections and snaps for the tests and the lab.
- What the slice's host did itself now goes to the server: a lost or won run restarts on anyone's F, tuning edits of values the fight reads are range-checked and passed to everyone (`config/edits.ts`), and the cheat buttons work in a dev build only (`npm run dev`, or `HEARTHGATE_DEV=1`, set in `render.yaml` for Phase 1). Every message is checked before the session sees it (`net/validate.ts`); the rate limit counts commands, 75 a second with a burst of 120.
- Keyboard-only (rule 4, decision 10A): J attacks, L guards, the arrows turn and tilt the camera at the stick's rates. The slice had no attack or camera without a mouse.
- Gone: Hearthgate's `sim.ts` and its modules and ~230 tests, the old client, the schema, the village, dungeon and sim rooms, the levels, the KayKit packs and the art spike images. `clock.ts`, `interp.ts` and `gear.ts` are read-only in `docs/reference/hearthgate-shelf/` for T2 and Phase 3; the hand-off is at 1f4e3e9 for T3.
- Tests: `tests/parity.ts` plays two scripted parties (a party of three to four through four waves with a join and a leave; the Warden, a wipe, a restart and the run again; 9,000 ticks each) through the slice's own `stepSim` from its repo and through Hearthgate's copy: identical every tick. Their hashes are in `shared/src/parity/golden.json`, which `npm test` checks, so CI holds the line without the slice. Unit tests for the room's queue, acks, joins, snapshots and requests, and for the message checks (21 in all). `test:net` rewritten on bots speaking the slice's messages, plus the browser's own `ClientSession` (25 checks). `tests/smoke.e2e.ts`: solo, two players by code, through the gate into wave 1 (3/3). The lab rewritten for the new client.

**Lab (local, this desktop, 60 s a row, both pages at 60 fps on the GPU; a correction is a replay that moves the hero over 2 cm, the old client's line)**

| Link | Corrections a minute | Snaps | Holds a minute | View lag | Inputs in flight | Server to each player |
| --- | --- | --- | --- | --- | --- | --- |
| 0 ms | 59 | 0 (+2 placed) | 0 | 110 ms | 66 ms | 122 KB/s |
| 50 ms | 71 | 0 (+2 placed) | 2 | 215 ms | 175 ms | 119 KB/s |
| 150 ms | 93 | 0 (+2 placed) | 3 | 410 ms | 366 ms | 118 KB/s |
| 50 ms ±20, 2% loss | 379 | 0 (+2 placed) | 30 | 225 ms | 196 ms | 118 KB/s |

Hearthgate's last numbers (step 1, its own fight) were 8 / 3 / 1 and 8 lossy. "Placed" snaps are the server moving the player itself (the gate bringing stragglers in, a restart). Counting every difference instead of those over 2 cm, the same rows read about 210 a minute at 0 ms, 3 cm on average. Without enemies the browser's `ClientSession` makes none at all (`test:net`: four seconds of running, sprinting, dodging and jumping). The same row with enemies that never swing reads about the same as with them, and with god mode more (Alpha fights longer): the corrections come from the hero's own swings, not from hits taken. A melee swing's lunge stretches to reach its soft target and the soft target turns the hero, both measured against the enemy where the last snapshot had it; the server measures a few ticks later.

**Learned**

- The corrections are the slice's own joiner prediction, now every player's: a swing's lunge and soft-target turn are predicted against enemies where the last snapshot had them. In the slice the host never predicted; solo is now a joiner, so solo has them too. They are eased over 120 ms, but the lab's line (30 a minute) calls every row rough. That is T2's first question, and Michael's, since the fixes change the slice's fight or its feel.
- On the lossy link the slice's input queue is the trouble: a retransmit holds a player's inputs 200 ms, the server repeats their held buttons meanwhile, then folds the late burst into fewer ticks. 379 corrections a minute, and Bravo's view of Alpha holds 30 times a minute behind the fixed 80 ms delay.
- The slice's input cushion (two ticks) assumes one tick a frame. At 25 fps (the lab's first run, software WebGL) every frame carried two or three ticks, the queue ran dry between frames, the server repeated the held buttons, and corrections ran 268 a minute at 0 ms. A machine below 60 fps will see the same.
- A restart has to travel as a message: the slice's host read F's *press*, and a tap released inside one frame never shows as interact held in any command. The lab caught it.
- Lag grace (150 ms) now covers every player, solo included; in the slice the host had none. Whether enemy hits feel late solo is a gate question.
- About 120 KB/s a player as msgpack (a snapshot is 5.3 KB as JSON for four players): under the 170 KB/s the plan feared.

**Next**

- Michael's T1 gate: side by side with the slice on his desktop, solo on the hosted build feels the same (movement, the chains at 0.25×, hit feel, the look, the sound); then two players through a run with no snap. Watch for: hits on you landing late solo (lag grace), and small eases in a fight.
- T2, netcode from the lab: the combat corrections, the cushion at low frame rates, the lossy row's holds.

## 2026-10-27: local session, step 1 played; the slice moves over whole

**What changed**

- Step 1 merged (PR #64) and is live on the hosted build. Michael played it: it felt okay, but the combat is still Hearthgate's and the movement is hard to judge under the old animations and meshes, and he feared the system-by-system port would water the slice down.
- New plan, `docs/slice-transplant-plan.md`, replacing `combat-port-plan.md` (except its progression section): copy the slice as it is and run its `HostSession` on Hearthgate's server, with every player on the slice's `ClientSession`; then rebuild the village, the portal, generated dungeons and progression on top of it. It lists what Hearthgate keeps (the server, hosting, rooms and hand-off, the 60 Hz pump, the tuning path, the lab, the team, the design) and what goes (`sim.ts` and its tests, the whole client, the schema, the levels, KayKit). Six steps, T1 to T6; the backlog and `decisions.md` follow.
- Earlier the same day: the port was re-planned once (the slice's look first, a dungeon generator before the gate) and Michael answered the generator's questions; those answers carry into T4. The slice was pushed to the private repo `mbuckley616/combat-slice`.

**Learned**

- The slice's code already has the seam a server needs: `stepSim(state, commands, dt)` is pure and engine-free, `HostSession` is the only thing that runs it, and the view only reads a session. A system-by-system port re-creates what that seam lets us move whole.
- A step that changes only what the player cannot see (the tick rate, prediction) is hard to judge in a playtest under the old look: Michael could not tell the movement from the animations.

**Next**

- T1, the transplant, in a local session with Michael.

## 2026-10-27: local session, the combat port's step 1 finished (camera and keys)

**What changed**

- The camera is the combat slice's orbit camera (`client/src/orbit.ts`), centred behind the hero. It sphere-casts from a pivot 1.7 m up to the eye against the level's walls, roofs and the ground (`shared/src/geometry.ts`, the slice's cast on boxes), eases in early on a wider probe and on a cast where a fast swing is heading, and when the walls would bring it inside 1.5 m it cranes up over the hero instead. Pitch runs from 30 degrees below the pivot to 60 above, the bow's lock swings it round and pulls the look point toward the target, and a sprint widens the view by 5 degrees. Its numbers are `tuning.camera` and `tuning.lockOn`, so the panel tunes it. Hearthgate's swing in behind the travel is gone: with strafe movement the hero faces the camera, so there is no travel to swing behind. The old camera's helpers left `shared/src/camera.ts`; `CAMERA` keeps only the shot the art tools frame and the wall fade's aim height.
- Input goes through the slice's action layer (`client/src/input/`, decision 10A): Ctrl dodge, Space jump, Shift sprint, left click or J attack, right click or L guard, Q and E the two ability slots, Tab or the middle button lock-on, F talks and uses the Revive Draught, WASD moves, the arrows turn the camera (Up still raises the eye; the mouse and the right stick tilt the usual way). The gamepad is the slice's: X attack, Y jump, B dodge, A interact, LB and RB the abilities, LT guard, L3 sprint, R3 lock-on. 1, 2 and 3 do nothing until step 3's weapon swap. The HUD's hints and slot keys say so.
- Ctrl is the dodge and Ctrl+W (dodge while running forward) closes a tab, which no page may stop, so a real join asks before leaving, as the slice did; other Ctrl shortcuts are stopped while playing. Scripted joins (tests, the lab) skip the question.

**Learned**

- Backed flat against a wall the camera cranes nearly overhead (up to 85 degrees), the slice's behaviour, and eases back out as the hero steps away. It never enters a wall: `camera.e2e` backs into the yard's east wall at 20 degrees below the pivot and checks fifty frames that the eye is outside every wall and that no wall stands between it and the head; with the walls left out of the camera the same test fails with the eye inside the wall.
- The browser pane's page runs about one frame a second while the pane is hidden, so camera feel cannot be judged there; the headless browser suite runs at full rate.
- Checks: `npm run check` 229 (the old camera's seven tests out, three for the sphere cast in), `test:net` every step, the browser suite 20/20.

**Next**

- Step 1's gate, Michael's: run round the Warrens on the hosted build once the branch is approved and merged; it should feel like the slice, the camera never clips, the panel tunes it live, keyboard-only works, and the lab is no worse. The lab against the hosted build goes with it.
- Then step 2, the sword's combat.

## 2026-10-26: local session, the combat port begins (step 1, part one)

**What changed**

- Michael's combat slice (a separate repo, M0 to M6 passed today) is now the reference for Hearthgate's combat. `docs/combat-port-plan.md` has the plan: Hearthgate's server and netcode stay, and the slice's simulation, tuning, input, camera, views, effects and sound come across in seven steps, each with a playtest gate. His answers are in `decisions.md`: 1A 2A 3A 4B 5A 7A 8A 9A 10A, and his own progression (the slice's levels to 50 with a talent point a level, then Champion-style points). The steps head Phase 1 in the backlog, all **(Fable)**. A `FREEZE:` issue (#63) keeps the builder idle while the shared sim is rewritten.
- The server ticks at 60 Hz (1A) and sends a patch every second tick, 30 a second (`PATCH_TICKS`, `PATCH_MS`). A tick is 16.7 ms, not a whole number of ms, so every slot and replay time goes through `onTick` (back onto the grid), and every time in the schema is `float64`: Colyseus sends a `number` as float32 whenever that loses under 1e-4, which moved a swing's end a hair off the grid and would have made the replay end it a tick late.
- The slice's movement in `applyInput`, with the slice's numbers in the new `shared/src/tuning.ts`: acceleration toward the stick (velocity `vx`, `vz` is synced and rewound), strafe movement facing the camera's aim (`aimX`, `aimZ` in every frame; a frame with no aim turns to run, so the bots still swing where they walk), walk, run 5.5, sprint 8 forward only, the slice's dodge (two charges, an eased roll, a backstep with no direction, i-frames for the first 300 ms in `isUntouchable`, any input ends the tail past 240 ms, it cuts a swing short), the slice's jump arc (still a pure function of the landing time). Combat on top is still Hearthgate's until step 2.
- The live tuning panel (backtick, lil-gui, `client/src/debug.ts`). An edit goes to the server as `tune`; the server checks it against `tuningRanges`, applies it and every room sends its clients the whole set; a joining client gets it before its first patch.
- CLAUDE.md: rule 2 reads "time comes from the tick count" (2A), `tuning.ts` is the tuning surface, and the netcode and movement notes are rewritten for 60 Hz.

**Learned**

- The 60 Hz tick first made the lag lab much worse on this desktop (corrections a minute at 0 / 50 / 150 ms: 68 / 234 / 46; the 20 Hz build on the same box: 14 at 0 ms). Counters on the input queue showed why: under the lab's load the server stalled 200 to 450 ms several times a run, past its 200 ms catch-up, and dropped that time; every client's frames then sat up to 25 ticks ahead of their slots, and the drain cleared them one tick a second, each a correction. At 20 Hz the same stall dropped four ticks. Three fixes: the pump catches up 500 ms, the drain moves the slots back by the whole standing backlog in one step, and the lag window is 300 ms, so a frame a TCP retransmit held up (200 ms minimum timeout) still lands in its slot (the lossy row went from 34 corrections a minute to 6 with it). After those and the movement: 8 / 3 / 1 at 0 / 50 / 150 ms and 8 on the lossy link, no snaps, every row ok.
- More packets mean more lost packets: at 60 Hz the client sends three times the input messages, so a lossy link holds up frames three times as often. Batching frames is the next lever if the hosted build shows it.
- A Node timer asked for 16.7 ms fires nearer 25 ms on Windows, so the bot harness now paces frames by wall time (`sendPaced`), as the browser's `InputClock` does.
- An idle enemy kept the first player in the room as its target while asleep; at 60 Hz a tick falls between two joins. Asleep, it now wakes for whoever is nearest.
- The browser suite: 19/19 after two fixes. A tap of a key is one frame, which with acceleration moves about a centimetre, so `village.e2e` nudges onto its marks with 150 ms holds. And dungeon rooms are now matched by level (`filterBy(["level"])`): a page asking for `?level=yard` had joined a field room an earlier test left open. A browser-pane tab left in the village also stalls that test's portal, which waits for everyone in the room.

**Next**

- Step 1 is not finished: the 10A key layout through the slice's action layer (Ctrl dodge, left click attack, right click guard, Q/E, F; J, L and the arrows for keyboard-only), and the slice's orbit camera. Then Michael's step 1 gate on the hosted build.

## 2026-10-18: Session 50, a downing blow eases instead of snapping

**What changed**

- The critic's bug (c44600d): on a slow link a downing blow snapped the player back. The client keeps predicting its run for a round trip past the frame the server downed it on, and a downed player's replayed frames only crawl, so the error is run speed times the round trip, over `SNAP_DISTANCE` (2.5 m) once that passes about 420 ms; the lab saw 2.7 m and 2.4 m. Like the refused dodge (Session 37), it is a prediction the client could not make, not a teleport. `reconcile` in `client/src/net.ts` now eases a correction on the patch that takes us from standing to downed up to `DOWNED_SNAP_DISTANCE`: the snap limit plus `DOWNED_EASE_MS` (500 ms) of sprinting, 7.0 m, from `PLAYER`'s own numbers so it follows their tuning. The same error while already down, or with no down in it, still snaps.
- Draw and count only: the server, `shared/` and the prediction are unchanged; the player still ends exactly where the server put them, the offset decays as every correction's does.
- Test: `tests/reconcile-placement.ts` case 6 runs east with eleven frames unconfirmed (550 ms), the server downs us at the first: 2.70 m, the critic's figure, eased with one correction and the exact offset; already down, the same error snaps. Without the fix the case fails ("a 2.70 m downing blow snapped instead of easing"). `npm run check` 226; `test:net` every step.

**Learned**

- The downed crawl replays: ten frames at 1.2 m/s claw back 0.6 m of the run, so a 500 ms round trip alone (2.46 m) stays just under the snap limit and it takes about 550 ms to cross it, near the critic's ~420 ms estimate once a sprint or a knock is in the mix.

**Next**

- Phase 1 has no builder item left: the gate playtest is Michael's. The critic can watch for `hp 0` snaps at 150 ms; there should be none.

## 2026-10-17: Session 49, the two-player test holds until it has moved

**What changed**

- The critic's bug (0f5465b): `tests/two-players.e2e.ts` held D for a fixed 700 ms and then asked for more than 2 m. On a slow headless page one frame gap can cover the whole hold, the input clock makes at most four frames of a gap (4 x 0.3 m), and the test failed at exactly 1.2 m: it measured the page's frame rate. Now Alpha holds D until its own position has moved more than 2 m (polled, 10 s limit), then lets go, the way `village.e2e`'s `walkTo` holds until arrival. The checks that matter are unchanged: Bravo must see Alpha more than 2 m along, and the ping must read. Test-only: nothing in `shared/`, the server or the client changes.
- `two-players.e2e` 8/8 at normal speed and 4/4 with Alpha's page throttled six times by CDP (about 4 fps), the case that used to fail. `npm run check` 226; `test:net` every step (run on the branch before the change; the change touches neither `server/` nor `net.ts`).

**Learned**

- The browser tests share one server and the client joins the first open room for its level, so `--workers` above 1 puts every repeat into one room (the party reads 8, not 2). Repeat them with `--workers 1`.

**Next**

- Phase 1 has no builder item left: the gate playtest is Michael's.

## 2026-10-16: Session 48, no figure where the server never put it

**What changed**

- The critic's bug (2026-10-16): from the `handoff` message to the new room's first patch, `draw()` drew our own player in the new level at the old room's coordinates (the village portal, about (0, -9.3)), then at a fresh player's (0, 0) once the seat was taken, and the camera followed it; 1.35 s on the critic's box. Now `draw()` in `client/src/main.ts` draws the own figure and moves the camera only once `Net.isPlaced` (a new getter on the existing `placed` flag in `net.ts`) says the room's first patch has placed us. Until then the figure is removed and the camera holds where it was; the mouse and arrows still turn it. The hand-off's `resetFollow` keys off the same flag, so the camera starts at the placement.
- The same holds on the first join, where the camera used to start at (0, 0) and glide to the spawn.
- `__hg.ownDrawn` for the tests. Nothing in `shared/`, the server, prediction or the inputs changes: draw-only.
- Test: `tests/village.e2e.ts` records every frame through the portal and fails if the own figure is drawn between the hand-off and the Warrens' first patch. With the fix turned off it fails, the figure at (1.70, -9.72) inside the Warrens. `npm run check` 226; `test:net` every step; the browser suite 19/19; `village.e2e` 9 of 10 repeated, the one failure at the keeper's speech before the portal (main alone failed 1 of 4 here, at the step after arrival).

**Learned**

- Playwright here needs `PW_CHROMIUM=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`: the installed `@playwright/test` looks for headless shell 1243, and the image carries 1194.
- `village.e2e` flakes on this box about one run in five, at different steps (the keeper's speech, the step after arrival), with or without this change: slow headless frames against fixed timeouts. Worth the critic's look if it continues.

**Next**

- Phase 1 has no builder item left: the gate playtest is Michael's. If he sees the figure "at an angle" again after the portal, it is no longer this.

## 2026-10-15: Session 47, the portal can no longer strand a player

**What changed**

- Michael's report (B, 2026-10-15): through the portal, the figure at an angle, no movement at all, the HUD otherwise normal. Not reproduced: five browser runs here, a key held through the hand-off in three, all moved in the Warrens, and the shared sim moves from every spawn point on every level. One path in the code gives exactly those symptoms, and it is now closed: `Net.handoff` (`client/src/net.ts`) waited for the old room to acknowledge the leave, then took the seat, and if the seat was refused or never answered it only logged to the console. The client was then left with no room for good: the player drawn in the new level, the HUD up, every input dropped.
- The hand-off now sends the old room's leave without waiting for it (the seat is ours either way), gives the seat `HANDOFF.seatTimeoutMs` (8 s, in `sim.ts`; the server holds a seat 15 s), and when the seat is refused or times out joins the village under the same name and weapon, with "The way closed: back to the village" on the status line. A join that answers after it was given up is left at once. `__hg.handoffFallbacks` counts them.
- The camera starts over at the hand-off's placement (`View.resetFollow`): it used to glide 10 m from the portal to the new spawn and read the jump as travel, which swings the view round behind it, so the figure arrived seen from an angle.
- Test: `test:net` step 6e drives the real `Net` at the client rate through the village portal (5.1 s) and walks 6.00 m east in the Warrens a second later; then a seat for a room that does not exist (the server answers "seat reservation expired") lands it in the village in 71 ms, where it walks 6.00 m. `npm run check` 226; `test:net` every step; `village.e2e` and `camera.e2e` 5/5.

**Learned**

- The server's refusal for a seat it does not hold is "seat reservation expired", the same error a seat taken after its 15 s gets, so the fallback covers a slow hand-off and a lost room alike.
- In the headless browser here the first key pressed after arriving in the Warrens can be lost: the dressing builds on the first frame in the new level and the stall outlasts a short press. A held key is not lost. On real hardware the build is far shorter.

**Next**

- The critic: the portal on the hosted build (Michael's B), watching `__hg.handoffFallbacks` and the console for "hand-off to warrens failed". A fallback seen there means the seat is being lost and the server side is the next place to look; a stuck player with no fallback means another cause.
- Phase 1 has no builder item left: the gate playtest is Michael's.

## 2026-10-15: Session 46, mouse look and mouse buttons

**What changed**

- Michael's A (2026-10-14): pointer-lock mouse look, the left button attacks, the right blocks. A click on the game view takes the lock (`Input.attachMouse` on the renderer's canvas, from `startLoops`, so the join screen never takes it); under the lock the mouse turns the camera, and with it where W walks; Escape lets go, the browser's own key. The click that takes the lock does nothing else, and buttons are read only under the lock, so a click on the HUD's talk button never swings.
- `mouseTurn` in `shared/src/camera.ts` (pure, beside `turnCamera`): `CAMERA.mouseDegPerPx` 0.15 in `sim.ts`, so 2,400 px is a full turn. Right turns the view right like the Right arrow; up lowers the eye to look up, the usual mouse way and the opposite of the Up arrow's RuneScape tilt; pitch stays in the 5 to 45 degree clamp. A per-pixel turn, not a rate, since the mouse is a position. `View.turnByMouse` counts it as the player's own camera input, so the swing in behind waits its 1.2 s after it as it does after the arrows.
- Left button: the same attack press as J. Right button held: block, as L, Q or LT; let go on release anywhere, on losing the lock and on blur. The context menu is off on the canvas. Nothing in `InputFrame`, `shared/src/sim.ts`'s simulation, the server or the netcode changes: the buttons become the frame's existing `attack` and `block`.
- The HUD's key list has a line for it, hidden on touch screens and on screens under 481 px tall, where it pushed the hint into the top-left panel at 640 x 400. `__hg` gains `mouseLocked`, `me.attackUntil` and `me.guarding`.
- Tests: `camera.test.ts` one case (direction against the arrows, the clamp, a full sweep wraps, no travel no turn); `camera.e2e.ts` a mouse-look case with real pointer lock in headless Chromium: the locking click swings nothing, 200 px right turns 30 degrees, up lowers the pitch, right button guards and lets go, left button attacks, and after the lock is let go the mouse turns nothing (4/4 repeated). `npm run check` 226; browser suite 19/20, the one failure `two-players.e2e` at 1.2 m as on main here (Session 45).

**Learned**

- Headless Chromium grants pointer lock to a Playwright click and reports `movementX` from `page.mouse.move`, so the mouse is testable end to end without stubbing `pointerLockElement`.
- "Turns the camera and aim": the player faces the way they move (`applyInput` sets `facing` from the move vector), so the mouse aims by turning the camera, which turns the move keys. A standing player swinging toward the crosshair would need a facing in `InputFrame`, which is shared-sim work, so it is not built; the bow's lock-on is unchanged.

**Next**

- Michael's feel at the gate playtest: the sensitivity (`CAMERA.mouseDegPerPx`), and whether a standing swing should face the crosshair (a **(Fable)** item if so).
- The portal bug waits on Michael's answer to the critic's question in `decisions.md`.

## 2026-10-15: Session 45, jump, sprint and a separate dodge (Fable)

**What changed**

- Michael answered 1A 2A 3A on the control room. `applyInput` (`shared/src/sim.ts`) has a jump and a sprint; the numbers are in `PLAYER` (`sprintMult` 1.5, `jumpMs` 500, `jumpHeight` 0.6, `jumpSteer` 0.25).
- The sprint: `sprint` held in the frame runs at 9 m/s. Swinging, an ability and the guard's shuffle are unchanged by it, so they stop it; a dodge from a sprint is the same dodge.
- The jump: a `jump` press on the ground, not mid-swing or mid-dodge (a dodge pressed on the same tick wins), sets `jumpUntil` to ten ticks on and keeps this tick's ground velocity as `jumpVx`, `jumpVz`: 3 m walking, 4.5 m sprinting, plus a steer of a quarter of walking speed from the stick. In the air there is no swing, ability, dodge, guard or second jump; walls stop a hop as they stop a walk; a down or a respawn cancels it. `jumpHeight(p, now)` is the parabola, a pure function of the landing time.
- Server: `jumpUntil`, `jumpVx`, `jumpVz` in `PlayerState` and `copyPlayer`. Client: the rewind copies them (so a jump replays like a dodge), remotes keep `jumpUntil` and are lifted by `jumpHeight` at `remoteNow()`, the figure rises by the height and plays `Jump_Full_Short` fitted to the 500 ms.
- Bindings (`client/src/input.ts`): J attacks, Space jumps, Shift held sprints, K or C dodges. Gamepad: X attack, A jump, B dodge, a left-stick click sprints until the stick comes back to rest, slots Y, RT, RB; RT is also the bow's lock-on cycle, which is safe because the bow has no slot 2. The HUD's key list says so.
- Tests: `shared/src/jump.test.ts` (17: speeds, the parabola, landing on a tick, carried speed, steering, what the air forbids, walls, a down, determinism over 200 scripted frames, validation). `test:net` step 5d: 20 sprinting ticks move 9.00 m on the server, a sprint jump carries 4.57 m (4.5 plus the takeoff tick's steer) and the other client sees the same landing time and speed. `figures.e2e` presses Space and sees the landing time come back and the jump clip play (3/3). `npm run check` 225, `npm run test:net` every step.
- CLAUDE.md's netcode section has a line for the jump.

**Learned**

- Keeping the jump's height out of the integrator is what makes it free for the netcode: there is no vertical speed to drift, so nothing new can disagree between prediction and replay, and the remote hop needs no new snapshot field or interpolation. Session 44 planned `y` and a vertical speed in the sim and the schema; the landing time does both jobs.
- Lag lab, 60 s a condition, on this machine at about 12 fps (branch run twice, main once): corrections a minute at 0 / 50 / 150 / 50 lossy were 3 / 5 / 1 / 4 and 6 / 1 / 0 / 1 on the branch, 1 / 2 / 4 / 3 on main; snaps 0 everywhere. Holds read 6 to 10 a minute on the branch and 4 to 10 on main. The lab's schedule never jumps or sprints, so the spread is the slow frames', not the change's; the critic's real-hardware run is the number to trust.
- `two-players.e2e` fails here on main too, every run at exactly 1.2 m for a 700 ms hold of D: the headless software rasteriser of Session 41, not this change. The rest of the browser suite passes (17/18).

**Next**

- The critic: the lab with a schedule that jumps and sprints (it owns `tests/lab/`), and whether `two-players.e2e`'s 1.2 m reproduces off this machine.
- Michael's playtest feel: the hop's height and air time, the sprint's 9 m/s against enemies (kiting), and RT for slot 2 on a pad.

## 2026-10-14: Session 44, jump, sprint and dodge: the design question (Fable)

**What changed**

- Nothing in code. Read the movement path end to end (`applyInput` in `shared/src/sim.ts`, `client/src/input.ts`, the replay in `client/src/net.ts`, `SimRoom`) and wrote the design question under Pending in `decisions.md`: the jump (a hop that clears nothing, a hop that clears low cover, or a hop that is also a defence), the sprint (free, stamina shared with the dodge, or out of combat only), and the buttons (Space jump, hold Shift sprint, K or C dodge; gamepad A jump, B dodge, left-stick click sprint, ability slot 2 to RT).
- FREEZE #50 stays open: the builder must not run while the card holds `shared/`.

**Learned**

- Space is the attack key today (with J) and Shift and K are dodge, so Michael's note moves three bindings, not one; the gamepad has no free face button, which is why slot 2 has to move.
- Walls are footprints with no height in the sim: the 3.2 m dungeon walls and the yard's "low wall" differ only in how they are drawn. Clearing low cover means giving every wall a height, which is why it is its own option.
- A jump is vertical state the server owns: `y` and a vertical speed on `PlayerSim`, `y` in the schema, `y` in the remote pose track, and the replay restoring both. Integrating it per tick with a fixed `dtMs` keeps prediction and replay identical; with g = 20 m/s² a 0.6 m hop is 4.9 m/s up and 0.49 s in the air.

**Next**

- When Michael answers: the sim (jump, sprint, constants in `PLAYER`), `InputFrame` (`jump`, `sprint`), the schema and the replay, the bindings and the HUD hint, unit tests, `test:net`, and the lag lab at 0, 50 and 150 ms against main's 0 / 0 / 0.

## 2026-10-14: Session 43, the Warrens in the KayKit dungeon kit

**What changed**

- `client/src/dungeon.ts` dresses the Warrens (only them: the yard, the cellar, the field and the village stay greybox) from the Dungeon Pack at 0.8 m a kit unit, so a kit wall's 1-unit thickness is the sim's 0.8 m wall and it stands 3.2 m tall. Every long wall rectangle is tiled with `wall` pieces stretched along its length to fill it exactly, with a `wall_endcap` inside each open end (the six doorway sides); the level's edge, a collider already, gets the same walls just outside its bounds in place of the low greybox rim. The floor is 169 `floor_tile_large` tiles. The three cover pillars hold a kit `pillar`, `crates_stacked` and `barrel_large`, each scaled to sit inside its 1.4 m rectangle. 44 `torch_mounted` every 6 m along the room faces, and the torch nearest the middle of each room and of the hall carries a point light (4 in all, warm, 9 m, no shadows). Repeated pieces are one `InstancedMesh` per wall rectangle (so the camera's fade can swap one wall's material), the floor and the torches one each; everything draws with the pack's one material on `dungeon_texture.png`. `level.ts` and collision are untouched.
- The camera: each dressed rectangle goes into the pull-in at the kit's height (3.2 m, a prop at its own), so the eye stops in front of the tall walls (2.7 m from the head with a wall behind it, in a check here); the fade swaps a dressed wall to a see-through copy of the kit material.
- `models.ts` loads the seven pieces with the figures, before anyone joins. `__hg.dressing` gives the instance counts; `village.e2e` checks the Warrens arrive dressed with at most four lit torches.
- Browser suite 18/18, `npm run check` 208, build clean.

**Learned**

- Frame time on the Warrens, one headless page here at 1280 x 720 (software GL, so only the ratios mean anything): 117 ms before, 450 ms with eight torch lights, 260 ms with none, 325 ms with the four kept. Every point light is paid on every lit pixel; the walls and floor (about 85,000 triangles, 50,000 of them in the shadow pass) cost the rest. The critic's lab pages will give the real number.
- Bytes: the seven pieces and the texture add 0.23 MB, so the client loads 6.6 MB of models.
- The kit's `wall_doorway`, `wall_corner` and chests were left out: the doorway piece is solid either side of a narrower opening than the sim's 3 m gaps, a corner and a chest reach outside the rectangles, and nothing in sight may be other than a collider. The end caps fit inside.

**Next**

- The critic's frame time on the Warrens; if it costs, the first cuts are two lit torches, not four, and the torches out of the shadow pass.
- Michael's pick of the village kit from Session 42's shots.

## 2026-10-14: Session 42, the Hexagon tavern scale test

**What changed**

- `npm run tavern-test` (`tests/tavern-test.ts`, page `client/tavern-test.html`, dev only like the turnaround) builds the real village `View`, hides the greybox Tavern (walls, roof, sign; the sim's walls are unchanged), stands KayKit Hexagon's `building_tavern_green` on its spot turned so its arched door faces the square, puts the Knight beside it in its idle, and renders from the game's camera (`CAMERA`'s 5.5 m, 1.6 m look height, 0.55 m shoulder, 50 degree field of view) at 1280 x 720. Two shots, committed: `docs/art/spike/hexagon-tavern-door.png` (at the foot of its steps, starting pitch) and `hexagon-tavern-square.png` (from beside the Storehouse across the square, 18 degrees). `-- --probe` writes turns of the model to `test-results/` to find the door again.
- The tavern is scaled 6x: its door then stands about 2.2 m against the 1.8 m Knight, on a stone plinth about 0.8 m high with three steps, and the building is about 7 m wide, 8 m deep and 8.4 m to the top of the barrel on its roof (the greybox Tavern is 10 x 6 m). The rest of the village is not dressed.

**Learned**

- The Hexagon models carry no door node and no hex tile under the buildings: the scale comes from the shots, not the data. 1 unit of the tavern is 1.4 units tall, so at 6x it is 8.4 m.
- At that scale it reads as a building a Knight walks into, and the pack's villagers stand right beside it. Its footprint is squarer than the greybox's, so taking the kit means re-blocking the Tavern's walls to about 7 x 8 m.

**Next**

- Michael looks at `docs/art/spike/hexagon-tavern-*.png` and picks Hexagon or the Quaternius Medieval Village MegaKit for the village.
- The builder takes part (1) of the item: the KayKit dungeon kit on the Warrens.

## 2026-10-14: Session 41, the KayKit Knight is every player

**What changed**

- `client/src/models.ts` loads the KayKit figures once with three's `GLTFLoader` before anyone joins: the Knight and the four villager bodies, the four held weapons, and five Rig_Medium clip files. The join screen's button reads "Loading" until they are in (a press made while loading joins as soon as they are); a scripted join (`?name=`, tests, the lab) waits for them too. Each figure is a `SkeletonUtils.clone` scaled to 1.8 m, facing +z, returned as the same `Figure` render.ts already used, with a `rig` (one `AnimationMixer`) in place of the hand-posed parts.
- Every player is the Knight, whatever the weapon. The held weapon is the pack's own in the rig's `handslot.r`: `sword_1handed` for the one-handers, `sword_2handed` for the Claymore, `axe_2handed` for the other two-handers, `bow_withString` for the bow, tinted 45% toward its material's colour with the old glow for the high tiers. The party colour is an outline (each body mesh drawn again on the same skeleton, back faces pushed 2.2 cm out along the normals) and the name tag; the outline is what flashes, lightens on a swing and darkens when downed or dead.
- `RigAnimator` maps the timers render.ts already has onto clips: `Idle_A` (`Melee_2H_Idle` with a two-hander, `Ranged_Bow_Idle` with the bow), `Walking_A` under 2.6 m/s and `Running_A` (`Running_HoldingBow`) above, at a time scale from the drawn speed `stepFigureWalk` now also keeps; `Melee_Blocking` while blocking, `Crawling` while downed, `Death_A` held at its end while dead. One-shots play over the base and hand back: `Melee_1H_Attack_Chop`, `Melee_2H_Attack_Chop` or `Ranged_Bow_Release` on a swing (fitted into the swing's time plus 0.3 s), `Dodge_Forward`, `Hit_A` when the drawn hp drops, `Spawn_Ground` on standing up from a down or a respawn. A staggered player still rocks back 0.25 rad. The clips' root translation is dropped at load, so the dodge never draws the figure off the server's spot. No allocation per frame.
- Villagers are the Barbarian, Mage, Ranger and Rogue in turn, each in `Idle_A` at a different phase, stepped in `View.render`.
- The goblin's gear moved onto the dungeon atlas's colours (wood `#A86A4C`, leather `#5E4A40`, iron `#5F676C`, gold `#F0B84A`); its Grub green skin already sits on the atlas's green. The other enemy figures are unchanged. The spike's adventurer code is gone from `figures.ts`.
- `npm run turnaround` renders the Knight (idle, walk, swing; front, side, back, in game) through the real clips, beside the adventurer reference it replaces: `docs/art/spike/knight-*.png`; the goblin sheets are re-rendered in the new colours. The adventurer sheets stay as they were.
- Tests: `figures.e2e` checks the Knight's budget (14,000 drawn triangles), its height, and that it stands in `Idle_A`, runs in `Running_A` and chops on J. `two-players.e2e` now joins the open field (below). Browser suite 18/18, with figures, village, combo and hit-feedback 12/12 over three repeats and two-players 6/6; `npm run check` 208; `npm run test:net` all steps.

**Learned**

- The clips in the pack: General (Death_A, Death_A_Pose, Death_B, Death_B_Pose, Hit_A, Hit_B, Idle_A, Idle_B, Interact, PickUp, Spawn_Air, Spawn_Ground, Throw, Use_Item), MovementBasic (Jump_Full_Long, Jump_Full_Short, Jump_Idle, Jump_Land, Jump_Start, Running_A, Running_B, Walking_A, Walking_B, Walking_C), MovementAdvanced (Crawling, Crouching, Dodge_Backward, Dodge_Forward, Dodge_Left, Dodge_Right, Running_HoldingBow, Running_HoldingRifle, Running_Strafe_Left, Running_Strafe_Right, Sneaking, Walking_Backwards), CombatMelee (Melee_1H_Attack_Chop, _Jump_Chop, _Slice_Diagonal, _Slice_Horizontal, _Stab, Melee_2H_Attack_Chop, _Slice, _Spin, _Spinning, _Stab, Melee_2H_Idle, Melee_Block, Melee_Block_Attack, Melee_Block_Hit, Melee_Blocking, Melee_Dualwield_Attack_Chop/_Slice/_Stab, Melee_Unarmed_Attack_Kick, Melee_Unarmed_Attack_Punch_A, Melee_Unarmed_Idle), CombatRanged (Ranged_1H_/2H_ Aiming, Reload, Shoot, Shooting; Ranged_Bow_Aiming_Idle, _Draw, _Draw_Up, _Idle, _Release, _Release_Up; Ranged_Magic_Raise, _Shoot, _Spellcasting, _Spellcasting_Long, _Summon); every file also has T-Pose. Simulation, Special and Tools are not loaded.
- The Knight is 5,800 triangles (the spike's adventurer was 564), drawn twice for the outline: 13,504 with the sword in hand. The client now loads 6.4 MB of models: 1.97 MB of bodies, 0.16 MB of weapons and textures, 4.25 MB of clip files. The clip files are two thirds of it and carry a mannequin mesh and about 80 clips we do not use; cutting them to the 15 we play would bring the load near 2.5 MB.
- three's loader drops the dots from the pack's bone names: `handslot.r` is `handslotr`.
- The first patch of a join puts the predicted time 200 ms before zero for one frame, so `now < dodgeUntil` reads true; the old figure leaned for a frame, the Knight would play a whole dodge. The animator takes the state as it stands for its first 0.3 s.
- Headless Chromium here draws in software: two pages in the village went from about 183 ms a frame to about 280 ms with the skinned figures, past the input clock's 200 ms catch-up, so `two-players.e2e` held D for 700 ms and moved 1.2 m in one run of four. Turning off the outline, the villagers' shadows or frustum culling each saved about a tenth. The test was written before the village and moved into it silently when the village became the first room; it now joins the open field, which is what it checks. The cost is the software rasteriser's, not the game's; the critic's lab pages (about 31 fps) will say what a real frame costs.

**Next**

- The dungeon kit on the Warrens and the Hexagon tavern test shots (the next item).
- The critic's lab pages give the frame time with the Knight; if it costs, a smaller clip file (the 15 clips we use) and a single-mesh outline are the first cuts.
- Michael's eye at the gate playtest: the swing clips are fitted to the swing's time, not to the server's hit frame.

## 2026-10-14: local session, the art sources picked and the KayKit packs in the repo

**What changed**

- The control room's "Fable routine has not taken the input-timing card" blocker is cleared. It was stale: the routine has run on Opus as the deep-work session since 12 Oct and took the card that day (Session 36, PR #37). CLAUDE.md's Model split and team list say so, and the 9 Oct "wait for the credit reset" decision is marked superseded. The "fable" names on cards, branches and the backlog mark stay, because the producer and the routine match on them.
- `docs/style-guide.md` is one page: rules, palette, camera, lighting, UI, the three reference models and a "Where the art comes from" table. The per-sheet notes and the ChatGPT prompts moved to `docs/art/concept/README.md`. Rule 1 now allows a small colour-swatch texture, since every KayKit pack uses one.
- Michael's calls (`decisions.md`): on the Session 39 spike, KayKit Adventurers for the characters instead of a commission; from a comparison of packs (https://claude.ai/artifact/QqeTEhWyfe9tcpeQFpPyjH), the KayKit Dungeon Pack, a scaled-up KayKit Hexagon tavern tested from the game camera before the village is settled (the Quaternius Medieval Village MegaKit as the fallback), and the spike's goblin kept.
- The free tiers of KayKit Adventurers, Character Animations, Dungeon Pack and Medieval Hexagon are in `client/public/models/kaykit/`: glTF and GLB only, 18 MB, 525 files, each pack's CC0 licence beside it and a README listing what is there. Hexagon is only the eight green buildings the test needs.
- The art direction backlog item is closed; two builder items replace it: the Knight as the player figure, then the dungeon kit on the Warrens plus the tavern test shots.

**Learned**

- The free Adventurers tier has only idle and basic movement clips; the swing, block and dodge clips come from the Character Animations pack, on the same Rig_Medium.
- The Dungeon Pack has torches (`torch`, `torch_lit`, `torch_mounted`), which the pack page did not say.
- KayKit has no goblin, and its character textures are one shared atlas, so the party colour cannot tint a tunic; it stays on the outline and name tag.
- itch.io's free download links expire 60 s after they are issued.

**Next**

- The producer cards this branch: it is no longer docs only (the models are under `client/`), so it needs Michael's approval before it merges, and the builder sees the two new items only once it is on main.
- The builder takes the Knight item, then the dungeon kit and the tavern test; Michael looks at `docs/art/spike/hexagon-tavern-*.png` and picks the village kit.

## 2026-10-14: Session 40, combo.e2e no longer loses the fight standing in the goblin

**What changed**

- `tests/combo.e2e.ts` failed about 1 run in 10 here (3 in 7 on the critic's runs of the branch, 2026-10-14), always at its 30 s limit. A trace of a failing run: the close-in step was timed on the player's speed alone, the goblin closed at its 3.4 m/s too, and the player ended 0.43 m from it, then 0.16 m. That near, "in front" for Cleave's and Execute's cones is a coin toss: one Cleave landed, every Execute after it missed, and the goblin downed the player at 29 s. The camera's swing in behind (Session 38) turns the keys a little between the aim and the press, which makes the overshoot likelier, not the cause.
- The approach step is now timed on both speeds (`PLAYER.speed + ENEMY_KINDS.goblin.speed`), and under 1 m the test backs off to about 1.5 m before it strikes. The stale comment about the camera turning toward the fight now says it swings in behind the travel. No game code changed.
- `combo.e2e` 40/40 in two runs of 20 (7.4 to 9.7 s each; before, 9/10 with the failure at 31 s); the full browser suite 18/18; `npm run check` 208; `npm run test:net` all fifteen steps.

**Learned**

- A player standing inside an enemy happens in play (the drawn goblin sat 0.16 m from the player for 15 s), and at that distance a melee cone misses as often as it hits. For a test that is a steering bug; for a player it would read as "my Execute whiffed point blank". Worth the gate playtest's eye, not a change now.

**Next**

- Phase 1 has no builder item left; the gate playtest and the art spike's keep-or-hire look are Michael's.

## 2026-10-14: Session 39, the art spike: the adventurer and the goblin rebuilt to the references

**What changed**

- `playerFigure` is now the base adventurer from `docs/art/reference-models/adventurer.png`: 1.8 m, a big blocky head (jaw, nose, ears, dark eyes and brows, brown hair with a swept quiff), broad iron shoulder pads, a tunic flaring to a skirt at mid-thigh with a belt, brass buckle and a bandolier front and back, dark sleeves, leather bracers, big gloves, dark trousers and chunky boots with a turned cuff. The party colour tints the tunic only. 38 parts, 564 triangles (budget 1,500).
- `goblinFigure` is now the basic goblin from `goblin.png`: 1.1 m, hunched 0.4 rad with the head lifted out of the hunch, an oversized faceted head, two huge flat ears swept out and up, a drooping nose, glowing torch-orange eyes under angry brows, a leather vest over a pot belly, wrapped wrists, boots, a short iron sword carried point-up and a round oak shield with an iron rim and brass boss on the off arm. 29 parts, 480 triangles (budget 800). Its skin is now Grub green `#A5C83A` (the Warrens accent; the reference is yellow-green), and its windup colour lightens it like the other kinds.
- Both are flat-shaded, one colour per face, with a lighter top baked into vertex colours (0.82 at the feet to 1 at the head), colours from the style guide's neutrals. Geometry is built once per kind and shared by every figure of it; only the tinted material is per figure. The Shieldbearer, Charger and Pack Leader are untouched (they keep `goblinShape`).
- Animation, all in `poseFigure` by moving whole parts: an idle sway (a 3 s breath on the torso and arms, fading out as the walk comes in), the walk (the old stride plus a lean and a shoulder twist against the hips), the swing (the torso twists into it; the goblin's windup lifts the sword overhead, 2.6 rad), and a hit flinch (torso and head rock back). The goblin flinches while its hit flash shows; a player flinches for 220 ms when its drawn hp drops (`render.ts`, draw-only). Nothing allocated per frame.
- `npm run turnaround` (`tests/turnaround.ts`, page `client/turnaround.html`, dev only: the build still has one entry): starts Vite on port 5179, renders each figure on a Bone backdrop under the game's lights from the front, side, back and the game's over-the-shoulder camera (`CAMERA`'s pitch, distance and shoulder, 50 degree field of view), in idle, mid-walk and mid-swing, with the reference crop on the left, and writes six PNGs to `docs/art/spike/` (committed). In a cloud session it needs `PW_CHROMIUM=/opt/pw-browsers/chromium`.
- Tests: `tests/figures.e2e.ts` now checks the triangle budgets (visible meshes, so the held weapon counts); it, `camera`, `hit-feedback` and `village` e2e pass.

**Learned**

- The silhouette carries it: the goblin's ears and the adventurer's head and pads read at once in the turnarounds, and at the in-game distance (a figure about a fifth of the screen tall) the detail below that (buckle, brows, wraps) barely registers. Budget spent on shape beats budget spent on trim.
- What a box-built figure cannot match is the reference's softness: rounded cheeks, the hair's tufts and the cloth folds. That is the line between "good enough to keep" and "hire".

**Next**

- Michael's one look at `docs/art/spike/*.png`: keep (an Artist agent joins and the other kinds follow) or hire (the freelancer commission goes ahead). The spike does not touch the other kinds, `shared/` or the server.
- Phase 1 has no builder item left after this; the gate playtest is Michael's.

## 2026-10-14: Session 38, the camera goes over the shoulder

**What changed**

- The camera sits low and close behind the player (Michael, 2026-10-13, "like RuneScape: Dragonwilds"), replacing Session 29's 35 degrees at 12 m. `CAMERA` in `sim.ts` holds every number: 14 degrees of pitch at 5.5 m, the look target at head height (1.6 m) and 0.55 m to the camera's right, so the player stands left of centre with the way ahead clear.
- The player turns it. Left and Right arrows yaw it at 150 degrees a second, Up and Down tilt it at 75 a second between 5 and 45 degrees (Up raises the eye to look down more, as RuneScape's arrows do), and the right stick does both past a 0.2 deadzone (`Input.look`, `turnCamera`). The arrows no longer move the player: WASD and the left stick are the only movement, still camera-relative through `cameraRelativeMove`. The camera turn never goes in an `InputFrame`, so the server and the replay are unchanged.
- The auto-turn toward the fight is gone (`fightYaw` deleted). In its place, after 1.2 s with no camera input, the camera swings in behind the player's drawn travel (`swingTarget`), at most 45 degrees a second past an 8 degree deadband, and only when the travel is faster than 1.5 m/s and within 75 degrees of the view: the move keys are camera-relative, so swinging behind a strafe or a backpedal would wheel the player round in a circle. While the bow's lock is held the camera keeps the locked enemy within 15 degrees of straight ahead instead (`lockYaw`, `LOCK_TUNING`). Reduced motion turns both off; the player's own turning stays.
- Walls pull the eye in. `clearDistance` casts the head-to-eye segment through every wall as a box from the ground to its height, and every village roof as a slab, and stops the eye 0.3 m short of the first one, never closer than 0.9 m; it comes in at once and eases back out over 350 ms (`easeDistance`) so walking past a pillar does not pump the view. The shoulder offset shrinks with it, so the eye is never in a wall. The pillar fade stays for what the shoulder offset leaves across the body.
- Floor telegraphs got bright rims (a 0.14 m band at the windup wedge's far edge, strips down both sides of the Charger's lane): at 14 degrees the fills flatten to slivers, the rims still read. Teammates' name tags already draw through walls (`depthTest: false`), so a teammate behind a wall stays findable; the local player's own tag is now hidden, since at this distance it hung in the middle of the view.
- HUD hint: "WASD move, arrows camera" and "Gamepad: sticks". README controls updated.
- Tests. `shared/src/camera.test.ts` rewritten (10): the pitch and distance sit in the item's ranges and the look target at head height; Left turns the view left, Up raises the eye, the tilt clamps at 5 and 45; the swing goes behind forward travel and holds for standing, strafing and backing up; it never snaps and rests at the deadband's edge; the lock framing; the pull-in short of a 3 m wall, not for a 1.1 m one the ray climbs over, the minimum when pressed against a wall, a roof overhead; in at once and eased out; the pillar fade. `npm run check` 208. `tests/camera.e2e.ts` rewritten (3): the arrows turn and tilt the camera and leave the player within 0.2 m, then S walks toward the eye at the turned yaw; W+D swings the camera; with reduced motion W+D leaves it at 0 and Right still turns it. e2e 18/18 twice; `combo` missed once in one earlier full-suite run and passed in the five runs since. `npm run test:net` all fifteen steps (nothing in `server/` or `net.ts` changed).

**Learned**

- With camera-relative movement, "swing behind the travel" and "the player strafes" fight each other: any swing during a strafe rotates the strafe with it. A window on the travel's angle to the view is the cheap answer; whether 75 degrees is right is for a playtest.
- At 14 degrees the low walls (1.1 m) almost never block the head ray, the pillars (1.8 m) and the village's walls do; the pull-in mostly happens in the village and against the Warrens' pillars.

**Next**

- The optional mouse look (drag or pointer lock) the item allows is not built; it is never required (CLAUDE.md rule 4) and waits for someone to ask. The swing's window, speed and delay, and the arrows' rates, are first guesses for the gate playtest to judge.
- Phase 1 has no builder item left; the gate playtest is Michael's.

## 2026-10-13: local session, art direction style guide draft

**What changed**

- New `docs/style-guide.md`, the draft of the one-page style guide the backlog's (Michael) art direction item asks for. Part 1: style rules, camera, palette swatches (shared neutrals, the four regions, the dungeon accents, the six states, party outlines), lighting, UI direction, a do / do not table. Part 2: a master style block and five concept-sheet prompts for ChatGPT (world and regions; characters and gear; enemies and combat readability; village and the run; HUD and menus), plus one-line fixes for when an image drifts. Michael read it and approved it as it stands.
- Michael generated the five sheets in ChatGPT; they are in `docs/art/concept/` (WebP, about 450 KB each), and the style guide has a Reference sheets section that links each one with what to use, what to ignore and what is missing.
- A sixth sheet (`06-run-choices.webp`) from a prompt written for the gaps: rest room, go deeper, wipe, combo, downed and revive, the Guide, a corner HUD with three slots, the design's control table, Market Hall trade, the phone layout. It drew all ten and kept the design's bindings.
- Michael's camera direction (decisions.md, 2026-10-13): over the shoulder, like RuneScape: Dragonwilds, not a raised camera that reads as top-down. The design doc's Combat camera paragraph and control table, the style guide's camera rules and prompts, and a new Phase 1 backlog item for the builder carry it. Arrow keys move from walking to turning the camera, so WASD is the only keyboard move.

**Learned**

- The Old Gates concept sheets are painterly and near-realistic; Hearthgate's design doc asks for flat-shaded low-poly. An image model drifts toward painterly unless told otherwise in every prompt, so the guide says so up front and the fixes list leads with it.
- With the style stated that firmly, the look landed on the first try; the content is what drifted. Every sheet invents features the design does not have (classes, a Farm, jumping, a world map and quest log, a centre ability bar, level ranges instead of tiers) and leaves out the rest room choice. Generated sheets are style references only; the notes list each conflict so no one builds from a picture.

**Next**

- The builder takes the over-the-shoulder camera item, then the art spike (decisions.md, 2026-10-13: an agent rebuilds the adventurer and the goblin to match `docs/art/reference-models/` and renders turnarounds beside them for Michael to judge, before any freelancer is hired).
- Michael picked the three reference models (the base adventurer, the basic goblin, the regional building; `decisions.md`). Next for him: the character commission and the asset-pack purchase. A sixth sheet could cover what the five missed: the rest room choice, combo, downed and revive, the Guide, the trade window, a corner HUD with three slots.

## 2026-10-13: Session 37, a refused dodge eases back instead of popping

**What changed**

- `reconcile` (`client/src/net.ts`) tells a refused dodge from a teleport. It keeps the predicted `dodgeCooldownUntil` before it rewinds; a dodge start always sets the cooldown, so a different one after the replay means the server refused or moved a dodge we predicted. Such a correction eases into the visual offset up to `DODGE_SNAP_DISTANCE`, the snap limit plus the dodge's own length (2.5 + 16 m/s x 220 ms = 6.02 m, taken from `PLAYER` so it follows the dodge's tuning), instead of snapping at `SNAP_DISTANCE`. Any other error over 2.5 m still snaps; respawns and hand-offs are placements as before. It still counts as a correction.
- Server and sim unchanged: the server still refuses the dodge and lands the blow, as it should. Only how the client draws the undo changed.
- CLAUDE.md's netcode section names the exception.
- Tests. `tests/reconcile-placement.ts` (part of `npm run test:net`) grew case 5: through the real `Net`, a dodge east predicted over six frames (4.30 m), then a patch where the server applied the dodge frame staggered by a blow (hp down 20, no dodge) and the replay holds us off balance. It eases (0 snaps, 1 correction, a 4.30 m offset to decay); the same 4.30 m error with no dodge in it still snaps. Without the fix the case fails ("a refused 4.30 m dodge snapped instead of easing"). `npm run check` 205; `npm run test:net` all fifteen steps.
- Lag lab, this branch, 60 s a condition on the field: corrections a minute 0 / 1 / 1 / 7 at 0 / 50 / 150 ms / the lossy row, 0 snaps throughout (the critic on main: 0 / 1 / 2 / 2, 0 snaps). The throttled acceptance run (`--only "150 ms" --cpu-throttle 4`, Alpha at 20 to 28 fps), eight runs: corrections a minute 1, 2, 4, 2, 1, 4, 1, 0, walked 181 to 295 m a minute, 0 snaps in all eight. The critic had 4 snaps in 14 runs on main, all with Alpha hurt mid-fight, where the lab's driver dodges while it attacks.

**Learned**

- The dodge was the only predicted move longer than the snap limit, so the limit was really "a dodge is never refused". The cooldown is a free witness: it is set only by a dodge start, so the client needs no new state to know a dodge is what it got wrong.
- A 3.5 m ease over the 90 ms decay is a fast glide back, not a pop; it reads as being caught, which is what happened on the server.

**Next**

- Part 2 of the critic's item, judging a dodge against the swing the player saw (lag compensation of the defender), is not done and not raised: the critic advises holding it until a human says dodges feel late, and the gate playtest's third question will say. The Charger's throw learned a round trip late could in theory exceed 2.5 m too (critic, unconfirmed, not filed). Reconnect is the Phase 1 netcode item left.

## 2026-10-12: Session 36, inputs land in their own slots and come by wall time

**What changed**

- The server applies each input at its slot, not at the tick it arrived in (`shared/src/inputs.ts`, `applyDueInputs`, tuned by `INPUT_TIMING` in `sim.ts`). A player has an input clock, `inputAt` (in `PlayerSim` and the schema): the time their last frame was applied. The next frame belongs one tick after it, never later than the tick (nobody acts in the future, which is also the speed limit), at most two a tick. So a frame that arrived a tick late is applied a tick in the past, where the client predicted it, and two frames that arrive together get two times instead of one. A quiet tick does nothing within 200 ms (`maxLagMs`); past that the player gets a neutral frame at the window's edge (guard kept, so a knock still slides) and the next frame is placed at the tick, the one case the client is corrected for. A frame that waits for its slot is pure latency, so when ticks ending with a frame waiting outnumber those without by 20 (`drainAfterTicks`), the slots move a tick earlier.
- The client replays its pending frames one tick apart from the patch's `inputAt` instead of the patch's tick, so its replay and the server agree on when a dodge, a swing or a cooldown ends. `predictedTime` is now `inputAt` plus a tick per unconfirmed frame.
- The client makes one frame per tick of wall time (`InputClock`, `dueInputTicks`), from a timer scheduled to the next due tick like the server's pump: a timer that runs late sends a frame for every tick it missed, up to four (`clientCatchupTicks`), and drops the rest, so a sleeping tab does not dump stale movement. A held key covers the same ground at 10 fps as at 60.
- A key pressed and released between two samples counts as held for one frame (`input.ts`): on a busy page a short tap of a direction or of block used to vanish, the same frame-rate dependence as a dropped tick.
- Three e2e tests were tuned, without knowing it, to the slow walk the frame-rate bug gave a starved headless page. `combo` walked at the goblin with fixed W+D holds; at full speed it overshot and faced away, so Execute's cone missed. It now aims with the camera's yaw and sizes its steps by distance. `village` stopped within the keeper's talk range on the portal (2.5 m radius, 3.2 m from the keeper) and got handed off mid-walk; it now comes at the keeper from the east, taps the last 2.5 m and checks the portal label while it walks. `camera` held A for 1.2 s and walked 7 m, far enough for the chasing goblin to be in front again; it now takes short steps until the camera turns.
- CLAUDE.md's netcode section describes the slots, the input clock and the replay.
- Tests. `shared/src/inputs.test.ts` (11): a 1.5 s hold covers 9 m within one 10 fps frame at 60, 21 and 10 fps (one frame a callback walked 4.5 m at 10 fps); the catch-up cap; a late frame lands in its slot; nothing applies ahead of the tick; two a tick; the stall rule; the silent-player neutral frame with the guard held; the drain, and no drain for a bunch that comes and goes; determinism. And a client and server over a link that bunches frames (60 ms one way, 0 to 70 ms late, order kept), with dodges, swings and guards: the old timing corrected 30 times in 200 frames, the slots 0. 205 in all.
- `npm run test:net`: all fifteen steps.
- e2e: `two-players`, failing since Session 4, passes. The suite went 17/17, 16/17 and 17/17 in three runs; the miss was `two-players` on a page that got one timer callback in its 700 ms hold (four frames, 1.2 m). On main it fails every run.
- Lag lab, 60 s a condition, main then this branch, corrections a minute: 0 ms 9 and 16 → 0; 50 ms 18 and 15 → 0; 150 ms 31 and 52 → 1; 50 ms ±20 with 2% loss 41 and 21 → 3. Snaps 0 throughout, before and after. View lag 100–110 ms on a clean link before and 115 after; 50 ms 210–240 → 200; 150 ms 395–425 → 405. With `--cpu-throttle 4` (Alpha at about 25 fps) on the 150 ms link: corrections 35 → 1 a minute, walked 174 → 209 m a minute.
- `npm run test:clock` is noisy on main too: its 150 ms pop limit (0.075 m) failed in 2 of the last 4 runs on main (0.225 m) and in about half the runs here (0.1 to 0.25 m). Its held and pop numbers come from late patches and the one-tick projection, not from the inputs. It still needs a look. A guess, not measured: the harness drives Alpha from a `setInterval`, which sends a little under 20 frames a second, and the slots turn that into a frame placed at the tick every few seconds where main gave a neutral frame.

**Learned**

- The corrections on a clean link were never the network: they came from the server and the client giving the same frame different times. Once both count slots from the same `inputAt`, the whole class goes away, not just the dodge cases.
- The first version kept a frame that arrived early until its slot came, which put a standing queue of 0.7 to 1 frames on the driven client (about 40 ms more view lag). A strict "waited every tick for a second" drain never fired, because jitter emptied the queue now and then; counting up and down does.
- A held key that walks the right speed showed up three e2e tests leaning on the bug.

**Next**

- The netcode items left in Phase 1 are reconnect (Fable). The input-path bugs under Found in play are closed. The gate playtest can now judge feel without the clean-link corrections.

## 2026-10-08: Session 35, the event log keeps four lines

**What changed**

- The bottom-right event log holds at most four lines (`EVENT_LOG.maxLines` in `sim.ts`, next to its 2.5 s `showMs`, which moved there from a literal in `main.ts`). A burst drops the oldest line instead of stacking: the critic's case was eight lines in 2.5 s from a Cleave and Execute, which climbed over the ping and corrections panel at 480 x 300 (CLAUDE.md rule 5).
- `pushLogLine` and `expireLogLines` in `shared/src/feedback.ts`, pure, which `main.ts` now calls instead of pushing and shifting by hand.
- Tests. `shared/src/feedback.test.ts` (+2): nine events leave the newest four; a line shows for exactly `showMs`. 194 in all. `tests/mobile.e2e.ts` (+2): four of the longest log lines at 480 x 300 and 568 x 320 sit below the top-right panel and clear of the ability slots. With eight lines the same check fails (log top at 50 px against the panel's bottom at 89 px at 480 x 300), so it catches the bug; with four the log's top is at 130 px, two lines of room to spare. mobile e2e 6 of 6.

**Learned**

- No CSS change was needed: a line is about 20 px, and the gap between the slots and the top-right panel on the smallest landscape phone fits six. A cap in lines is simpler than a max-height and never cuts a line in half.

**Next**

- Phase 1's builder list is empty again: the gate playtest, the art-direction item, and the Fable items (reconnect, the two input-path bugs, whose card is the producer's open question).

## 2026-10-06: Session 34, Execute and the combo callout

**What changed**

- Execute is the melee weapons' slot 2 (key 2, gamepad B), Michael's A on "No combo can fire in play yet". `ABILITIES.execute` in `sim.ts`: 300 ms windup, 650 ms committed, 2.4 m, the sword's 108 degree cone, 18 damage, 5 s cooldown. It takes the nearest Staggered enemy in its cone, else the nearest, with the tags `melee` and `execute`, so `resolveHit` consumes Staggered for the crit (x2) times the combo multiplier: 36 alone, 54 when someone else did the staggering (x1.5 for two players). On an enemy that is not staggered it is an 18 hit that drains posture like Cleave. A goblin (60) is felled by a teammate's Cleave (14) then Execute (54).
- The crit's knockdown is carried out now (`knockDown`): recovery for `COMBO.knockdownMs` (1.2 s), guard down, posture broken for the time, any charge stopped.
- The server no longer drops the payoffs: every hit that consumes a state adds a `combo` event (attacker, enemy, payoff, contributors, multiplier), broadcast with the tick's other events. Marked, which consumes nothing, is not a callout.
- `contributors` ignores the empty applier: a Charger stunned on a wall is Staggered by the level, which set up a crit but is not a second player (it would have read x1.5 alone).
- Client: the callout over the enemy, "Combo x1.5" (or "Critical" alone), gold with a dark outline, rising 0.7 m and fading over a second, from three sprites built once in `render.ts`; a rising chime in `sound.ts`, one note per player (two to four); a log line ("Combo x1.5 from 2 players: the goblin knocked down"); the slot reads "Execute".
- Tests. `shared/src/execute.test.ts` (8): slot 2 commits and cools down; a plain hit with no combo; a solo crit with the knockdown; the two-player x1.5 that kills the goblin; Execute lands inside Staggered's 2.5 s after a teammate's Cleave; it prefers the staggered enemy over a nearer one; a wall stun counts no extra player; a plain swing makes no combo event. 192 in all. `npm run test:net` grew a step: in a cellar Mira cleaves, Nell executes, and both clients get the combo event, x1.5 from 2 players for 54, 2.2 s after setting off. `tests/combo.e2e.ts`: a real browser walks at the cellar's goblin, presses 1 then 2, and sees the callout ("Critical"), the log line and the slot's name, no page errors. camera, figures, join, mobile, village and combo e2e 13 of 13.

**Learned**

- Every piece of the combo was built except the last metre: the states, the multiplier and the contributor count were in `states.ts` since Session 8, but nothing consumed Staggered and the server threw the result away. The gate's "visible" was a missing event and a sprite, not a system.

**Next**

- Phase 1's builder list is empty: what is left is the gate playtest (a mixed-level party clears the Warrens and sees "Combo x1.5"), the art-direction item, and the Fable items (reconnect, the two input-path bugs). Whether Execute's numbers and the callout's size feel right is the playtest's call.

## 2026-10-06: Session 33, the enemy bar stops promising a return on a floor

**What changed**

- The enemy bar's text once nothing lives comes from `clearedBarText(level)` (`shared/src/feedback.ts`): "returning soon" on a level without stairs (the field and the yard, which reset after `ROOM.resetMs`), "floor clear" on one with stairs (the Warrens, the cellar), where nothing returns until the party leaves. The label above it still reads "Stairs open: everyone onto them". Fixes the critic's 2026-10-06 find.
- Test: one unit test over the four combat levels (184 in all).

**Learned**

- The HUD had one level-blind string left from the field's reset loop; the stairs' arrival made it false. Any text that describes what the level does next belongs with the level, not the HUD.

**Next**

- Execute in melee slot 2 and the combo callout (Michael's A).

## 2026-10-06: Session 32, the client walks the village and follows the hand-off

**What changed**

- The client joins the village first: `Net.connect` picks the `village` room when no level is asked for (or the village's id) and a `dungeon` room on that floor otherwise, so the tests and the lab (`?level=field`, `yard`, `warrens`) go where they always did. A `handoff` message from the server (`Net.handoff`) leaves the room, drops everything that was its (the clock, since each room counts ticks from its own zero; the pending inputs, the remotes, the enemies, the placement, the pings) and consumes the seat; the new room's first patch places us as a join does, so the move is neither a correction nor a snap (`tests/village.e2e.ts` checks `snaps` stays 0). A status line ("Through the portal: The Goblin Warrens", "Up the stairs: back to the village") shows until that patch; the event log and any villager's line are cleared with it.
- The town's look, built once per level in `render.ts`: the ground, grid and edge wall now take the level's bounds (the village is 48 m square, the sun's shadow box follows); a wall is drawn at its own `h` when the level gives one, so the buildings stand 3.2 m with a doorway, a flat roof a little proud of the walls and a sign over the door; each villager is the player figure in a plain coat with a name tag; the portal is a blue dais in a ring of stones that glows a little always and brightens as the party's hold fills (`setPortal`), beside the stairs' dais.
- The villager prompt: when a villager is within `NPC.talkRange` of where we are drawn, the top-left panel shows a real button, "E or LB: talk to Keeper Wren", at least 48 px high, that a tap or a click presses as E does (`Input.pressUse`), so the touch layout can keep it as it is. The server's `npcTalk` for us puts the line under it for 8 s ("Keeper Wren: The shrine's portal opens on..."); a friend's talk is a log line. In the village the enemy bar is hidden and its label says where you are, or the portal's hold as it fills. The enemy label is capped at the bar's width so a long one wraps instead of pushing the panel into the top-right one (the mobile test caught it on a 412 px portrait phone).
- Tests. `tests/village.e2e.ts`, a real browser: joins the village (level and room "village", no enemies), walks round the dais to the keeper, sees the prompt (48 px) and the keeper's line on E, stands on the portal, is moved to a Warrens room with nine enemies and one hand-off, no snap, the status line gone, and a step still moves it on the new server clock, with no page errors (25 s). The rest of the suite: `camera`, `figures`, `join`, `mobile` 11 of 11 with it; `two-players` fails on the committed tree as it has since Session 4 (0.3 m in 700 ms headless, the frame-rate item in Found in play) and `hit-feedback` as Session 29 found. `npm run check` 183, `npm run test:net` all fourteen steps.
- The lag lab (`npm run lab`, 60 s a condition, on the field as the critic pins it, so a dungeon room and none of this session's code in the path): corrections a minute 12 / 36 / 59 / 20 and holds 15 / 2 / 20 / 21 at 0 / 50 / 150 ms / the loss row, 0 snaps but one at 150 ms. Against the critic's 13 / 20 / 16 / 52 and 7 / 8 / 4 / 43 on 2026-10-05 that read worse, so the 150 ms condition was run again on main and on this branch back to back on the same box: main 45 corrections and 12 holds, the branch 52 and 5, no snap on either. That is this sandbox's spread (the critic saw 11 to 24 on one build and Session 25 saw 51 on main at 150 ms here, both at about 30 fps under software WebGL), and the corrections are the tick-timing item the critic filed, not the rooms: the dungeon's step is the same code moved into `SimRoom`. The single snap did not come back in either re-run.
- CLAUDE.md's netcode section describes the two room types and the hand-off; the backlog item is checked.

**Learned**

- The hand-off's cost on the client is the clock: it starts over, and the first second in the new room runs on the fast pings (twelve at 250 ms) before the window fills, as a join does. Nothing else about the netcode knew which room it was in, which is what the `SimRoom` split was for.
- A slow walk across the dais is a hold: the first e2e run was handed to the Warrens on its way to the keeper, because the headless page walks at about a metre a second and the portal takes two seconds of everyone standing on it. At 6 m/s a player crosses the 5 m dais in under a second, so in play it needs a stop; the test goes round it. Whether the portal should ask for a press rather than a stand is a feel question for the playtest, noted below.

**Next**

- The greybox is Michael's to walk: the layout (the shrine straight ahead, the tavern behind and to the left so the camera is not inside it from the square), the hold on the portal against a press, whether villagers should face you when you talk, and what the stairs' return should feel like. Then the Phase 1 gate playtest, the combo item (builder), and the Fable items left: reconnect with a grace period, the two input-path bugs the critic filed.

## 2026-10-06: Session 31, the village room and the hand-off between rooms

**What changed**

- The server has two room types, as the design doc's Rooms paragraph says: a `village` room the client joins first and a `dungeon` room a run. Both are a `SimRoom` (`server/src/rooms/SimRoom.ts`): one `Level`, the 20 Hz tick locked to wall time, two queued inputs a player a tick, the patch at the end of each step, the clock pings. `DungeonRoom` and `VillageRoom` only name their level and act on the tick's events, so nothing in the netcode's shape moved.
- The village is a `Level` (`VILLAGE` in `shared/src/level.ts`): four greybox buildings (Portal Shrine north, General Store west, Storehouse east, Tavern south) whose walls are ordinary `WallRect`s made by `buildingWalls` (four faces at 3.2 m, a 2.4 m doorway in the face the door is on), so a building stops a player exactly as a ruin does and the client's prediction already runs it. A villager (`Npc`) stands by each door with one line; a portal on the ground before the shrine leads to the Warrens. No enemies. `WallRect.h` is a drawing height the collision ignores.
- The hand-off. The party moves as the stairs already did: every standing player on the portal (`PORTAL`, 2.5 m, 2 s) or the open stairs (`STAIRS`, unchanged) for the hold. The sim says so once (`portalTaken`, `stairsTaken`; `Encounter.departed` latches) and the server does the rest in `SimRoom.handOffParty`: it locks the room, makes a fresh dungeon room on the portal's level (or finds an open village, or makes one), reserves a seat per client under their own name, weapon and tier, and sends each a `handoff` message with the reservation and the level id. The client leaves and consumes the seat (`colyseus.js` `consumeSeatReservation`); the old room disposes when empty. A refused reservation clears the latch so the portal or the stairs fire again.
- The stairs no longer restart the floor: `floorDescended` and the floor counter are gone, with the enemy reset and the draught refill that rode on them (a fresh run is a fresh dungeon room). `use` (E, LB) is one key: a dead teammate in reach takes the draught, else a villager in reach talks (`talkToNpc`, 2.5 m) and the server broadcasts `npcTalk`; the line itself is level data, never sent.
- `CELLAR`: the smallest floor, one goblin and the stairs, for the tests. `LEVELS` now holds five.
- Tests. `shared/src/village.test.ts` (10, 183 in all): a building's five walls and its doorway on each face, a player through the door and stopped beside it; the village's spawns, villagers and portal clear of its walls and the spawns off the portal; every door reachable from the square and every back wall closed; talk in reach and not out of it or downed; the portal fires once when everyone holds it, resets when one steps off, ignores the dead, and works again after the server clears the latch. The Warrens stairs tests say "taken, once" instead of "restart the floor". `npm run test:net` grew two steps: two bots in a village room (no enemies, four villagers), one talks to the keeper in 1.5 s, both hold the portal and are handed seats in one fresh Warrens room 3.3 s after setting off, there together with the bow Juno picked; then in a cellar Kit kills the goblin in 2.7 s, both hold the open stairs and are handed to a village together, 2.9 s. The server log shows each left room disposing. The old eight steps and the stress run (20.0 patches a second, 54 ms worst gap) are unchanged.
- Client: only what the typecheck needed (the floor counter and its log line); the join, the hand-off, the town's look and the villager prompt are the next session.

**Learned**

- Colyseus's matchmaker does the hand-off's hard part on the server: `createRoom` plus `joinById` per client gives every member a seat in the same new room before any of them moves, and a locked room is skipped by `joinOrCreate`, so a party on its way out cannot be joined. The clients never see a room id they did not get from the server.
- One hold rule for both moves keeps the sim to one new function (`holdOn`) and means the portal needs nothing the stairs did not already have on keyboard, gamepad and a later touch layout.

**Next**

- Session 32: the client joins the village by default and follows a `handoff` (tear down the level, the remotes and the clock, consume the seat, build the new level), draws the buildings with roofs and signs, the villagers and the portal, shows the 48 px talk button and the line, and the e2e test walks a real browser through the portal. Then CLAUDE.md's netcode section, the lab numbers and the backlog.

## 2026-10-05: Session 30, placeholder figures instead of pills

**What changed**

- Every player and enemy is a low-poly figure of flat-shaded parts instead of a capsule or a cone, built once per entity in `client/src/figures.ts`, one function per kind behind `enemyFigure(kind)` and `playerFigure(colour)`, each returning a `Figure` (root, hip and shoulder pivots, the right hand, the flashing material, the height) so a commissioned model can replace a kind without touching `render.ts`.
- Players: broad-shouldered wedge torso in the party colour, a head with a dark brow band on the front (the facing; the old nose block is gone), dark legs, arms. The held weapon now hangs from the right hand, a little oversized per the design doc's Art section, so a swing lifts it with the arm.
- Goblins small and hunched (1.0 m, leaning 0.45 rad) with big ears, glowing eyes and a stubby club. The Shieldbearer the same family at 1.35x, more upright, with a helmet, behind its existing plank shield. The Pack Leader 1.45x and nearly upright with a red crest of spikes under its existing banner: the tallest outline in the room. The Charger a four-legged beast, long and low (wider than it is tall), with a hump, a low head and tusks.
- Animation without a skeleton: `stepFigureWalk` advances a stride from how far the drawn pose moved (a full cycle per 1.3 m; a jump over 1.5 m is a placement, not a stride) and eases the swing in and out over about 100 ms; `poseFigure` swings legs and arms opposite, bobs the root, and raises the weapon arm for a swing. An enemy's windup rears it back with the arm raised (the Charger only rears), replacing the old rising cone. Dodge, stagger, downed and dead lean or lay the whole figure as they did the capsule; hit flash, windup and rally tints are unchanged. Name tags and party colours stay; the HP bar sits above the tallest figures.
- Tests: `tests/figures.e2e.ts` reads a new `__hg.figures()`: each of the four kinds and the player has 7+ parts; goblin shorter than the player, Shieldbearer taller than the goblin, Pack Leader taller still, Charger wider than tall; standing stride under 0.05, over 0.5 while S is held, back under 0.05 after. `camera`, `join`, `mobile` e2e green with it (11 of 11, three runs). `npm run check` 173.
- Follow-up to Session 29: `tests/camera.e2e.ts` walks at the goblin until it wakes instead of for a fixed 1.5 s, and steps west before waiting for the turn: 1 run in 6 had stopped short or left the goblin inside the deadband. 16 of 16 after.

**Learned**

- At the new camera the yard's 1.1 m walls read as big blocks; the figures are scaled to them (the player 1.84 m) rather than the other way round, so the levels' numbers did not move.

**Next**

- The combo item once Michael answers. Then Phase 1 holds only Fable work, the art-direction item and the gate playtest.

## 2026-10-05: Session 29, the camera to the design doc's spec

**What changed**

- Merged main (Fable's extrapolation, PR #17, and the local camera/art backlog) into `auto/build`. Three conflicts, all keep-both: `client/src/net.ts` (each remote player keeps its `weapon` from Session 25 and takes main's `PoseTrack`; the old `sampleSnapshots` and `pushSnapshot` go, `syncWeapon` stays), `decisions.md` (the staff and village answers side by side) and the devlog (both Session 25 entries kept).
- The camera sits at 35 degrees and 12 m from the player instead of 55 degrees and 15.8 m, so it reads as third person, not top-down. It turns toward the fight: the centre of the awake enemies and living teammates within 14 m, the player included. The turn ignores the first 20 degrees of error, eases over 1.5 s and never exceeds 40 degrees a second; out of combat, or with the fight centred on the player, it holds still. All of it is pure in `shared/src/camera.ts`, tuned by `CAMERA` in `sim.ts`, and draw-only.
- Movement is camera-relative: `Input.sample(yaw)` turns WASD and the left stick by the camera's yaw before the vector goes in the `InputFrame`, so the server and the replay still see plain world vectors and nothing in the simulation changed. At yaw 0 the frame is exactly what it was.
- Walls between the eye and the player swap to a see-through material (and stop casting shadows) while they are in the way: the sight line to the player's middle is clipped to each wall's footprint and checked against its top where it leaves. At 35 degrees that is the 1.8 m pillars; a 1.1 m wall would have to stand within 0.3 m of the player's centre.
- Reduced motion (`prefers-reduced-motion`) keeps the camera from turning, as the hit nudge already did; the nudge still rides on top of the follow.
- Tests: 7 in `shared/src/camera.test.ts` (173 in all): 35 degrees and closer than before; yaw 0 moves as before; W away from the eye and D to the screen's right at any yaw; the fight pulls the camera, out of range or out of combat holds; the turn is capped per frame, takes the short way across the back and rests inside the deadband; which pillar hides the player at two yaws. `tests/camera.e2e.ts` (2 of 2): in the yard the camera turns once a goblin wakes and S then walks toward the eye within 35 degrees; with reduced motion the yaw stays 0. `join` and `mobile` e2e 7 of 7. `npm run test:net` green on the merged tree.

**Learned**

- `hit-feedback.e2e.ts` fails without this change too (no hit lands in 20 s headless): the same headless slowness as the critic's frame-rate item, not the camera.
- A sight line falls from the eye to the player, so it is lowest where it leaves a wall's footprint, not where it enters; testing the entry point missed a pillar standing right behind the player.

**Next**

- Placeholder figures instead of pills, the next builder item. Then the combo item once Michael answers.

## 2026-10-05: Session 28, Magic deferred; no combo fires in play

**What changed**

- Michael's answer B on "The staff for Magic missile" (control room, 2026-10-05): Magic and Magic missile wait for Phase 2 or later. The Arrow rain item closes with Arrow rain (Session 27), and the weapon classes item closes too: the staff goes with Magic, and the bow's charge timing is left for the gate playtest to judge. The question moves to Answered in `decisions.md`.
- Checked what the gate's "combo bonus is visible" can rest on, and it is nothing yet. `resolveHit` pays off only when a hit's tags consume a state: Staggered (applied by Cleave, parries and posture breaks) is consumed by `execute` or `backstab`, and no hit carries either tag; Marked, Soaked, Burning, Rooted and Chilled are applied by nothing. The server also ignores the returned `effects`, so even a payoff would reach no client. New question under Pending: "No combo can fire in play yet" (A, Execute in the melee slot 2 plus a combo callout over the enemy, recommended), and a **(design)** item in the backlog for it.
- No code changed. `npm run check` (155 tests) and `npm run test:net` green on the merged tree.

**Learned**

- The states system was built ahead of the abilities that feed it (Session 8), and the abilities that landed since (Cleave, Arrow rain) apply or ignore states without consuming any, so the combo half of the gate fell through a gap no single item owned.

**Next**

- Build to Michael's answer on the combo question. Without it, nothing is left in Phase 1 for the builder: the rest is Fable work and the gate playtest.

## 2026-10-05: Session 27, Arrow rain

**What changed**

- The bow's slot 1 (design doc: "Arrow rain: arrows fall on a marked area"; `ABILITIES.arrowRain` in `sim.ts`, `BOW_SLOTS`). Press 1 (gamepad Y) with a bow: a 650 ms draw and flight, committed for 700 ms, then a volley lands on every living enemy within 3 m of the spot for 16 each, tagged ranged and area for the combos; 8 s cooldown. It comes from above, so a Shieldbearer's raised shield does not cut it, and it breaks no windup (Cleave's job).
- Where it falls (`rainSpot`, server only, chosen when it lands so it falls where the target is now): the bow's lock if it is within 12 m and in sight, else the enemy a bow shot would take, else 7 m ahead inside the level. Session 26's lock is the "mark".
- `SimEvent` gains `arrowRain` (the spot and how many it hit), sent even when it hits nobody; the client flashes a gold disc of the volley's size there for 400 ms (four discs built once in the View, the oldest reused). The log says "Your arrows hit the goblin for 16", or "Your arrows found nothing". The slot reads "Arrow rain".
- Magic missile waits: the staff does not exist in The Old Gates. Question under Pending in `decisions.md` ("The staff for Magic missile"; A, add a Staff with Magic missile, recommended).
- Tests: 4 more in `shared/src/weapons.test.ts` (155 in all): on the lock, three of a pack under it and the fourth outside untouched, once each and not again; the auto target and the miss ahead; full damage on a raised shield; a lock behind a wall is not the spot. An earlier test now checks that an archer's empty slot 2 spends nothing. `npm run test:net`: the lock-on room now casts Arrow rain on the locked goblin and sees it land for 16. `tests/join.e2e.ts` 4 of 4 and `tests/mobile.e2e.ts` 4 of 4, twice; the archer's walk now holds the keys until the goblin is in range, since a fixed 1.5 s walk fell 4.6 m short in one run (the frame-rate bug).

**Learned**

- Choosing the spot when the volley lands, not when it is loosed, keeps it out of prediction entirely: the cast (cooldown, commitment) is predicted from the player alone, and only the server, which knows where every enemy is, picks the spot.
- The client's disc shows where it landed, after the fact. A telegraph before landing would matter if enemies could see it; for now the bow's target ring is the aim.

**Next**

- Magic missile and the staff after Michael's answer.
- The Phase 1 builder list is otherwise done: the gate needs a playtest of a mixed-level party clearing the Warrens, and the combo bonus has nothing on screen beyond the log (Session 22's note), which may be worth a backlog item before that playtest.

## 2026-10-05: Session 26, the bow's lock-on cycle

**What changed**

- The design doc's Targeting line ("ranged weapons use a lock-on cycle rather than free aim"): with a bow, Tab or R (gamepad RT) locks on. The candidates are the living enemies within the bow's 12 m with a clear line, in any direction, nearest first; each press moves the lock to the next, and past the last it goes back to soft auto-targeting, so the same key lets go. Any other weapon clears the lock.
- The server decides it, as the draught is decided: `InputFrame.cycle` (a press; `isValidInput` checks it), and `cycleLock` runs in `DungeonRoom.step` after everyone has moved, from where the archer stands. `PlayerSim.lockId` is in the schema (`lockId`); the client copies it on reconcile and never predicts it, since `applyInput` does not touch it (a unit test proves a cycle frame predicts exactly like one without).
- A locked shot goes to the lock wherever the archer faces, while it is in range and in sight; with a wall between them the shot falls back to the cone and the lock holds. `dropStaleLocks` (once a tick in `stepEncounter`) lets go when the enemy dies, gets past 1.25x the bow's range (`LOCK_ON.keepRangeMult` in `sim.ts`), or the archer is down or dead.
- Client: one ring built once in the View, on the ground under the bow's target: solid gold under a lock, faint under the enemy the cone would pick now (presentation only, from the interpolated poses). The enemy panel follows the lock ("Goblin (locked), 1 of 1 left"). The controls hint lists Tab.
- Tests: 6 in `shared/src/weapons.test.ts` (151 in all): the cycle order through range, sight and direction and back to auto, only a bow locks, a locked shot behind the archer, a lock out of sight falling back without letting go, letting go on death and distance, the input check and prediction parity. `npm run test:net` adds a lock-on room: nothing in range at 17 m, the field goblin locked at 8.3 m after walking toward it, back to auto on the next press. `tests/join.e2e.ts` adds an archer who walks in and presses Tab: the lock reaches `__hg` and the HUD says "(locked)". join 4 of 4 twice, mobile 4 of 4.

**Learned**

- A key that cycles is a toggle in disguise: the first version of the e2e pressed Tab every 300 ms until it read a lock, and a press still in flight let go again. Anything scripted against the cycle should press once and wait for the patch.
- The goblin's aggro (14 m) is longer than the bow's reach (12 m), so a goblin always closes on an archer it has seen; the Shieldbearer (10 m) and the Charger's lane are where the bow's range will matter.

**Next**

- Arrow rain in the bow's slot 1 (Ranged), with a ground marker on the lock. The staff (Magic) and Magic missile need defining, since The Old Gates has no staff; they may want a design question first.

## 2026-10-05: Session 25, pick a weapon before joining

**What changed**

- Michael's answer A (2026-10-05) to "How a player picks a weapon": a join screen before the room (`client/src/join.ts`). Two rows of buttons, the eleven weapon types and the ten materials, and Join. Arrows or WASD move, Enter or Space joins; a gamepad's d-pad or stick moves and A joins (polled per frame, acting on the press, and a button already down when the screen opens is ignored); every choice is a real button of at least 48 px, so a tap works too, and nothing needs hover. A line under the rows says what the pick does and what it is worth here: "Iron Claymore, two-handed: slower, hits up to 3 in front; Cleave on 1. 51 a hit in a tier-1 portal, held to Bronze (a tier-1 portal allows up to tier 2).". The last pick is remembered in the browser (wrapped in try/catch; a private window starts from the sword).
- A scripted join skips the screen: a URL with `?name=` or `?weapon=` connects straight away, which keeps the e2e tests and the critic's lab unchanged; `?weapon=claymore&tier=5` picks for it (Michael's note on A).
- The server trusts only a type name and a number: `weaponFromPick` in `gear.ts` turns an unknown type (or `toString`, or an object) into the starter sword and clamps the tier to 1..10. `DungeonRoom.onJoin` sets the player's weapon from it; `PlayerState` gains `weaponType` and `weaponTier`, so every client sees what everyone holds.
- Prediction: the client starts with its pick and takes the server's checked weapon on every reconcile, before the replay, so a Claymore's 300 ms windup is predicted with a Claymore. Remote players carry theirs for drawing.
- Abilities by style (`slotsFor`): melee weapons (one- and two-handed) carry Cleave in slot 1, the bow's slots are empty until Arrow rain. `abilityInSlot` now takes the weapon; before this an archer would have cleaved.
- Client: one held mesh per class (a blade, a long blade, a bow) and one swing arc per class sized to its range and cone, built once per player and toggled; the held mesh takes the material's colour and its glow from Mithril up, changed only when the weapon changes. The swing flash follows the class's timings instead of the Phase 0 sword's. The HUD's top-left panel shows the weapon under the name.
- Tests: 4 in `shared/src/weapons.test.ts` (145 in all): the pick, the fallbacks and clamps, slots by style, and an archer pressing 1 spending nothing on either side. `npm run test:net` adds a weapon-pick room: a tier-5 Claymore reaches both clients and swings two-handed on the server, a "laser" at tier 99 becomes a tier-1 sword. `tests/join.e2e.ts` (3, all green): keyboard alone picks an Iron Claymore and joins with it; at 360 x 640 every choice is 48 px or more with no sideways scroll, and a tap on Bow then Join works; a scripted join skips the screen. `tests/mobile.e2e.ts` 4 of 4.

**Learned**

- `tests/hit-feedback.e2e.ts` is flaky on this box with or without this session's change (1 of 3 on the merged tree before it, 1 of 2 after): the player walks 1.5 s toward the yard's first goblin and sometimes never trades a hit within 20 s. Likely the frame-rate movement bug (Fable, in Found in play) or the Session 24 chase routes; not chased here.
- Putting the weapon on the name line pushed the top-left panel into the top-right one at 360 px (the mobile e2e caught it); it has its own line now.

**Next**

- The bow's lock-on marker and a key and button to cycle targets, then Arrow rain in the bow's slot 1. The staff (Magic) and Magic missile need defining: The Old Gates has no staff.
- The gate's "mixed-level party" is now possible: two players can join with different tiers.

## 2026-10-05: Session 24, enemies use the doors

(Numbered 24 because the Fable branch, PR #9, already carries a Session 23.)

**What changed**

- The critic's bug (2026-10-05): an awake enemy whose target left its room pressed straight at them into the wall and slid to a corner, where it stayed; a Shieldbearer sat at (-1, 8.9) inside the guard room while its target stood in the hall at (2, 3).
- `Level.waypoints` in `shared/src/level.ts`: points either side of each doorway, 1.8 m out from the wall so the way to them clears the jambs. The Warrens has six (guard room to hall, pens to hall, guard room to den). The field and the yard have none and behave as before.
- `pathClear` (a body of a given radius fits from a to b: the centre line and both edges clear) and `steerToward` (the target itself when the way is clear, else the first waypoint on the shortest route, a Dijkstra over the handful of points with ties to the lower index, so it is deterministic). In `stepEnemy`'s chase, an enemy that cannot walk straight now walks to that waypoint and faces it; arriving hands on to the next leg. With no route it slides as before. The wake rule (line of sight) and the Charger's lane are unchanged.
- Tests: `shared/src/pathing.test.ts`, 6 (136 in all): the critic's exact case reaches the hall, a den goblin reaches the hall through the guard room, a pens goblin uses its door, straight walking when clear and on levels without waypoints, two runs agree. The three chase tests fail on the old code. `npm run test:net` green (no server change; the Warrens and 4-bot stress steps unchanged).

**Learned**

- A single door point in the wall's plane is not enough: a chaser pressed along the wall approaches it nearly parallel and its edge clips the jamb, so the route says blocked. Two points per doorway, set back from the wall, fix that and give the chaser a straight line through.
- Routes are recomputed every tick per enemy; with six points and nine walls that is cheap. A bigger floor would want the waypoint-to-waypoint visibility cached per level.

**Next**

- Still waiting on Michael's answer on picking a weapon (decisions.md); then the rest of the weapon classes, Arrow rain and Magic missile.
- For the critic: re-run the guard-room steps; a chaser should now come out of the door within a few seconds.
## 2026-10-05: Session 25, extrapolation past a late snapshot

**What changed**

- `shared/src/interp.ts`, pure and unit tested: the remote pose lookup the client used to keep in `net.ts` (`sampleSnapshots`, `pushSnapshot`, the 24-deep buffer) moved here as a `PoseTrack` per entity, and learned two things. Past the newest snapshot, `projectPose` moves the pose along the motion of the last tick (the last two snapshots) by at most `INTERP.extrapolateMaxMs` (one tick, 50 ms) and holds there; facing is held, because the sim turns a player to a new heading inside one tick and projecting that would spin them past it. The projection runs through `collideWalls` with the entity's radius (`PLAYER.radius`, or the kind's from `ENEMY_KINDS`), so a goblin walking at a wall is drawn stopped at its face the way the server stops it, never inside. A step faster than `INTERP.extrapolateMaxMps` (20 m/s; the fastest real move, a dodge, a charge or a throw, is 12) is a placement, a respawn or the stairs, and is held rather than flung another 15 m.
- The ease. A projection is a guess, and the snapshot that ends it can disagree: the player stopped, turned, or the stall ran past the cap and they are a metre on. `pushPoseSnapshot` remembers the pose the track last handed out and the draw time it was for; when the newest snapshot arrives for a time the track was already past, it interpolates the new buffer at that same draw time and makes the difference a per-entity offset that `samplePoseTrack` adds to every later pose, decaying with time constant `INTERP.easeMs` (100 ms). So the first frame after the late snapshot continues from the last one drawn, and the remote is on the true path within half a second. Over `INTERP.easeSnapM` (2.5 m) the difference is a placement and pops, as a correction of the own player does over `SNAP_DISTANCE`. Position only: facing was already interpolated across a tick.
- `client/src/net.ts`: `RemotePlayer` and `EnemyView` carry a `track` instead of `snaps`; `remotePose` is `samplePoseTrack` at `remoteNow()` inside `net.level`; the snapshot push passes the level too, so the fold-in sees the same walls. `Pose` is the shared type now, re-exported for `render.ts`. `main.ts` is unchanged: every call site (the draw loop, the HUD's nearest enemy, the revive prompt, `__hg`) goes through `remotePose`, so remote players and every enemy get the projection and the ease together.
- Constants in `INTERP` (`sim.ts`): `extrapolateMaxMs`, `extrapolateMaxMps`, `easeMs`, `easeSnapM`. The server is untouched: this is draw-only, and the shared sim's step does not call any of it.
- `tests/clock-sync.ts` reports five more columns and fails on three of them: `late %` (frames whose newest snapshot was late, what a fixed pose would have held on), `proj %` (late within one tick: projected), `held %` (late past the cap: frozen), `ahead` (the furthest a drawn pose sat from the newest snapshot while projecting, m; one tick of travel is 0.3 m walking and 0.6 when the tick before was a server catch-up of two inputs, so the bar is the code's own guarantee, one tick at `extrapolateMaxMps`, 1.0 m, and the table shows what really happens), and `pop` (the largest change between frames of the drawn pose's error against the true path, rebuilt after the run from every snapshot received; limit a quarter of a tick of travel). The 150 ms link's bar moved from 0.4% held to 0.02%. 10 new unit tests (146 total): interpolation unchanged, the projection and its cap, a standing entity and a respawn held, a wall and the bounds, the ease's continuity and convergence, a hold's end eased, a placement popping, determinism of the whole track.
- `CLAUDE.md`: the interpolation bullet describes the projection and the ease and no longer ends "No extrapolation yet".

`npm run test:clock -- --seconds 30`, before (this branch with only the harness change) and after:

| link | delay mean / max (ms) | late frames | projected | held | ahead max (m) | pop max (m) |
| --- | --- | --- | --- | --- | --- | --- |
| 0 ms, before | 100.0 / 100.0 | 0.00% | | 0.00% | | 0.098 |
| 0 ms, after | 100.0 / 100.0 | 0.00% | 0.00% | 0.00% | 0.000 | 0.001 |
| 50 ms, before | 101.2 / 106.7 | 0.05% | | 0.05% | | 0.039 |
| 50 ms, after | 105.7 / 106.9 | 0.05% | 0.05% | 0.00% | 0.012 | 0.001 |
| 150 ms, before | 157.9 / 165.3 | 0.76% | | 0.76% | | 0.488 |
| 150 ms, after | 165.1 / 175.1 | 0.00% | 0.00% | 0.00% | 0.000 | 0.001 |
| 150 ms, after, 60 s | 157.1 / 165.4 | 0.08% | 0.08% | 0.00% | 0.071 | 0.053 |

Before, every late frame was a held frame (the two columns are the same number) and the pop column is the hold ending. After, the 60 s row is the one where the projection fired: the drawn player ran 7 cm past the newest snapshot at most (a 12 ms guess) and the ease's first frame moved it 5 cm more than the true path did, against the 49 cm jump a hold's end made before. The pop limit (a quarter of a tick of travel) is for this link, whose lateness never passes the cap; a 200 ms TCP stall, the lab's loss row, ends with the ease walking 1.2 m back over a few frames, 18 cm in the first, which is a catch-up rather than a jump but would fail this bar, so the bar stays on the jitter link only. The 150 ms link's late share runs 0.27% to 0.76% from run to run (Sessions 14 and 23 saw 0.2% and 0.1%); the 30 s "after" run happened to see none, hence the 60 s row. The one baseline run with a 0.098 m pop on the clean link was a frame 16 ms late; the first baseline (same code, first version of the metric) had 0.00% late there.

`npm run check` (146 unit tests) and `npm run test:net` (placement, field, flooder, downs, Cleave, draught, the yard wall, 4-bot stress at 20.0 patches/s and tick 1.000 of wall time) green. Lab (`npm run lab -- --seconds 60`, the field level, two headless Chromiums at 48 fps on this box), with the critic's run on main this morning for comparison:

| link | corrections/min, critic / here | holds/min, critic / here |
| --- | --- | --- |
| 0 ms | 13 / 7 | 7 / 7 |
| 50 ms | 20 / 22 | 8 / 12 |
| 150 ms | 16 / 53 (main on this box, same hour: 51) | 4 / 3 |
| 50 ms, ±20 jitter, 2% loss | 52 / 26 | 43 / 32 |

The lab's hold is Bravo's drawn Alpha standing still for four or more samples while Alpha moved. The 0 and 50 ms conditions have no jitter and no late snapshot, so their holds are Bravo's page skipping frames at 48 fps headless (the sampler reads the same `__hg` until the next draw), which no drawing change can remove; they are the same here as on main. The loss row is where the network holds live: a lost segment stalls TCP for 200 ms, four ticks past the one-tick cap, so the projection covers the first tick of each stall and the hold count falls by a quarter rather than to nothing. That cap is the card's; raising it is a design question for Michael, not this session's. Corrections are Alpha's own reconciliation, which this change does not touch (draw-only); the 150 ms figure is this box's: main run here the same hour, same condition, gives 51 a minute and 4 holds, so the box (two browsers, the server and Vite on a small VM) is where the critic's 16 became 53, and the critic's tick-timing item under "Found in play" is the cause either way.

**Learned**

- The first pop metric (the drawn step beyond walking speed in a frame) read 0.1 m on a clean link with no late frames at all. That is the server, not the drawing: a tick that applies two queued inputs moves a player 0.6 m in 50 ms, and interpolating that tick draws 12 m/s for 50 ms. It is the critic's tick-timing finding seen from the other side and the harness cannot fix it, so the metric compares the drawn pose with the true path instead (every snapshot received, interpolated after the run), and a pop is the change in that error between frames. The server's catch-up ticks are then invisible to it and a hold ending is not.
- The 150 ms link's late share is a few events a run and swings fourfold between runs of the same code (0.00, 0.27, 0.76% here). A 30 s run proves the projection works when it fires and says little about how often; the 60 s row and the lab's daily run are the frequency numbers. A run of `npm run check` on the same box while the harness measured the clean link cost that link 11 ms of delay and a 67 ms late patch; the harness measures the box as Session 15 said.
- The ease folds the disagreement in at the arrival, not at the next frame, and compares the pose last handed out (offset included) with what the new buffer says for that same draw time, then replaces the offset rather than adding to it. That is what makes the drawn pose exactly continuous: at the draw time of the fold the new sample plus the new offset equals the old pose by construction. Adding would double count when two late snapshots arrive a frame apart.
- The projection uses the real wall collision rather than clamping to the last snapshot: `collideWalls` is two passes over the level's rectangles, cheap at ten entities and sixty frames, and it draws the one thing a player near a wall expects, the body stopping at the face. A clamp would have made the entity visibly stop a tick early at every wall on a bad link.

**Next**

- Reconnect with a grace period (the last Phase 0 Fable carry-over), then the two items under "Found in play" that share the input path: movement speed falling with frame rate, and corrections from tick timing.
- The lab's `holds/min` already reads the projected pose through `__hg`, so the critic's loss row (TCP stalls of 200 ms, 48 holds a minute before the adaptive delay) will show what the ease does at a hold's end: catching up 1.2 m over a few frames instead of a jump.

## 2026-10-05: Session 23, the adaptive delay merged with the Warrens groundwork

**What changed**

- `origin/main` (the Warrens groundwork, local Session 15: many enemies as an `Encounter`, walls in a `Level`, a snapshot buffer and a mesh per enemy) merged into `auto/fable-interp-budget` again, Michael's answer A of 2026-10-05. The producer counted one conflict (the devlog); there were four. `CLAUDE.md`: the adaptive interpolation bullet now says every enemy and names the per-enemy buffer, and main's `Level` bullet sits between it and the clock bullet. `client/src/net.ts`: both halves of the class comment (the delay from the window's longest wait; prediction inside the level). `client/src/main.ts`: main's `draw()` took `serverNow()` at the top and a literal `serverNow - 100` for every remote timer, the pattern Session 14 removed; the merged `draw()` takes `remoteNow()` once and the remote players' swing, dodge and Cleave flash and every enemy's windup and hit flash run at it, so four goblins are drawn at the adaptive delay like one was. `shared/src/sim.ts` and `server/src/rooms/DungeonRoom.ts` merged on their own: the `INTERP` block beside `ENEMY_KINDS` and `ROOM`, the step's wall time still taken after the patch leaves.
- Numbered 23 because the builder's branch already carries Sessions 16 to 22 (its Slack post of 2026-10-04); two Session 15 entries sit in this file already and a third pair would not help anyone reading it.
- On the merged tree: `npm run check` (77 unit tests), `npm run test:net` (placement, field, flooder, downs, Cleave, draught, the yard wall at x = 5.10, 4-bot stress at 20.0 patches/s and tick 1.000 of wall time) and `npm run test:clock -- --seconds 30`: 0 ms link delay 100.0 / 100.0 ms (mean / max), 0 holds; 50 ms 103.5 / 104.9, 0.1% held frames, 2 holds a minute; 150 ms 155.3 / 165.9, 0.1% held, 2 holds a minute; corrections and snaps 0 on all three. Session 15's run had 0 holds at 50 and 150 ms and Session 14's 6 a minute at 150; this is within that spread and well under the test's 0.4% bar.

**Learned**

- A "docs-only conflict" is what git reports, not what the merge needs: `main.ts` had no textual conflict in the enemies loop, and taking it as it came would have drawn every goblin a fixed 100 ms behind while the players next to them moved at the adaptive delay. The thing to check after any merge touching the client is that `remoteNow()` is still the only subtraction from `serverNow()` (`git grep -n 'serverNow - ' client/src` should find nothing).
- The builder's branch (`auto/build`, Sessions 16 to 22, PR #7) changes `sim.ts`, `net.ts` and `main.ts` again on top of main: a test merge of `auto/build` onto this merged tree conflicts only in the devlog, and its `draw()` keeps `remoteNow()` as the one remote clock, so that merge is a routine one. Whichever of PR #9 and PR #7 merges second needs one more merge of main; #9 is the smaller one, so landing it first costs the builder a routine merge and landing #7 first costs another Fable card.

**Next**

- Michael approves PR #9 and the producer merges it before PR #7; then extrapolation by up to one tick when a snapshot is late, then reconnect with a grace period.

## 2026-10-04: Session 15, the adaptive delay merged with builder Sessions 7 to 13

**What changed**

- `origin/main` (builder Sessions 7 to 13: downs, states, Cleave, the Revive Draught, the placement fix, the stress test) merged into `auto/fable-interp-budget`. Three conflicts, all keep-both: the `INTERP` block and the `STATES`, `COMBO` and `ABILITIES` blocks both added after `GOBLIN` in `shared/src/sim.ts`; the `interpDelayAt` and `isAlive`/`isDead` imports in `client/src/net.ts`; Sessions 13 and 14 both at the top of this file. No code was changed in the merge: `main.ts` merged on its own and already runs the remote swing, dodge, Cleave flash and goblin windup timers at `remoteNow()`, so the builder's Cleave is drawn at the adaptive delay like everything else remote.
- `npm run check` (62 unit tests), `npm run test:net` (placement, downs, Cleave, draught, 4-bot stress) and `npm run test:clock -- --seconds 30` green on the merged tree. The clock run: 0 ms link 100.0 / 100.0 ms delay, 0 holds; 50 ms 102.0 / 103.0, 0 holds; 150 ms 155.3 / 162.8, 0.0% held frames, 0 holds a minute. Same shape as Session 14's table (0.2% held at 150 ms then; the difference is the run, not the code).

**Learned**

- The first `test:clock` on this box failed hard on the 0 and 50 ms links (a patch 540 and 1324 ms late, the server tick at 0.97 of wall time, the clock snapping at 957 ms/s) and passed the 150 ms link that ran last. The VM was two minutes old and still compiling; the second run was clean. The test measures the box as much as the code, so a red clock run on a cold machine is a re-run first. The critic's lab has the same exposure.

**Next**

- Michael approves PR #9 and the producer merges it; then the extrapolation item (one tick when a snapshot is late), then reconnect with a grace period.

## 2026-10-04: Session 14, adaptive interpolation delay

**What changed**

- `INTERP` in `shared/src/sim.ts` (the tuning surface): `baseMs` 100, `maxMs` 200, `slewMsPerS` 10. Michael's answer C to the Session 6 question: 100 ms plus the measured jitter, capped at 200, slewed like the clock.
- `shared/src/clock.ts` estimates the delay from the window it already keeps. At every frame the newest patch is some way behind the clock, `now + offset - stamp`: the wait for the next patch so far. On a punctual link that peaks at one tick; a late patch makes it peak at a tick plus its lateness, and a remote player holds exactly when the wait exceeds the delay. Each patch sample remembers the longest wait a frame saw while it was the newest, the window's largest less the tick is `late`, and the delay target is `late` plus a tick within the bounds. The applied delay slews toward it at 10 ms/s and never jumps (the cap bounds the walk to ten seconds; the offset still snaps over 250 ms, the delay does not). `interpDelayAt` and `remoteTimeAt` are the entry points; `stepClock` slews both.
- `client/src/net.ts`: `INTERP_DELAY_MS` is gone. `remoteNow()` is server time less the delay, `remotePose` samples at it, and `draw()` in `main.ts` runs remote swing, dodge and windup timers at the same `remoteNow()` instead of the literal `serverNow - 100`, which the critic had flagged would run ahead of the bodies once the delay moved. `interpDelayMs` and `lateMs` are debug handles, on `window.__hg` as `interpDelay` and `late`.
- `server/src/rooms/DungeonRoom.ts`: the step's wall time is taken after the patch leaves, not when the step begins. A ping reply was stamped from the step's start while the patch it compares with left at its end, so on a busy box pings beat patches by the step's own duration and the clock sat 5 ms ahead of anything a snapshot could deliver (`vs floor max` 5.0 in the first run here, 0.2 after). The server is otherwise unchanged.
- `tests/clock-sync.ts` reads the live delay, reports the worst lateness the frames saw and the delay's mean and max, and fails if the clean link pays more than the base, the 150 ms link holds more than 0.4% of frames (a third of the fixed delay's), or the delay passes the cap. 5 new unit tests (32 total): base on a link up to 50 ms late, following the longest wait and ageing out through the slew, the slew surviving an offset snap, a client stall not reading as lateness, and the 150 ms simulation where the fixed base holds and the adaptive delay does not.
- `CLAUDE.md`: the interpolation line describes the adaptive delay and names `remoteNow()` as the one place a delay is subtracted.

`npm run test:clock -- --seconds 30`, before (fixed 100 ms, this branch before the change) and after:

| link | delay mean / max (ms) | worst lateness seen (ms) | held frames | holds/min |
| --- | --- | --- | --- | --- |
| 0 ms, before | 100 / 100 | | 0.0% | 0 |
| 0 ms, after | 100.0 / 100.0 | 31 | 0.0% | 0 |
| 50 ms, before | 100 / 100 | | 0.2% | 6 |
| 50 ms, after | 101.3 / 101.9 | 52 | 0.0% | 0 |
| 150 ms, before | 100 / 100 | | 1.6% | 14 |
| 150 ms, after | 145.4 / 158.3 | 108 | 0.2% | 6 |

The clock numbers (wander, drift, position against the floor) and the driven player's corrections and snaps did not change. `npm run test:net` green.

**Learned**

- The first version measured lateness at arrival: the worst sample's distance below the target in the window. It gave 0 holds at 150 ms with the delay at 167 to 179 ms, and the clean link paid 117 ms, because the window had caught the connection's startup burst, patches 80 ms "late" while the client was still joining. In a browser that is every page load: 20 s at the cap while the scene builds. Measuring the wait at the frames that actually ran is immune to it, and to a background tab or a long GC pause: nothing was drawn while the client stalled, and the patches it missed are handled before its next frame (there is a unit test for exactly that).
- Measured against the applied offset the budget came out short: 133 ms mean at 150 ms and 0.8% held, because the offset sags 13 ms below the floor on average while the best sample ages out. Against the floor (the target, or the offset when that is the later) it is 145 ms and 0.2%.
- What is left at 150 ms is the measure being reactive: the first spike after the previous one has left the window holds for a frame or two before the delay has risen to cover it, and the climb from 100 to 180 takes 8 s at 10 ms/s. A guard of one frame above the measured wait, or a faster rise than fall, would take some of those at the cost of 15 to 20 ms on the 50 ms link; the extrapolation item (next) covers a late snapshot by up to a tick and is the designed answer. Not done here, since C says what it says.
- The clock slews at 10 ms/s and so does the delay; when both move the same way the drawn remote runs up to 2% off speed for a few seconds. Nobody saw it in the lab; if someone does, a shared budget is the fix.

**Next**

- Extrapolate remote players by up to one tick when a snapshot is late, then reconnect with a grace period.
- The critic's lab can read `__hg.interpDelay`; its loss row (TCP stalls of 200 ms, 48 holds a minute) should now draw at the cap and hold far less.

## 2026-10-05: Session 22, the Goblin Warrens floor

**What changed**

- `WARRENS` in `shared/src/level.ts`, now the default level (`?level=yard` keeps the yard): an entry hall where the party spawns, with the stairs at its centre, and three rooms off it through 3 m doorways. North-west the guard room (two goblins and a Shieldbearer), through it the den (a Charger watching the door from the far side and a goblin), south the pens (the Pack Leader with two goblins in its rally and one just outside it). Pillars in the den and the pens for cover and for baiting the Charger.
- Rooms (`Level.rooms`, `roomAt`): every enemy belongs to the room it spawned in. When a room's last enemy falls the room is clear ("The guard room: clear"): the downed stand up and the dead come back, as a whole-level clear did before. A level without rooms is one room, so the field and the yard behave as they did.
- Michael's objective (A, 2026-10-04): when every room is clear the stairs open (`Level.stairs`, `STAIRS`): the dais lights up and the HUD says "Stairs open: everyone onto them". Every standing player within 2.5 m of the stairs for 2 s takes the party down (`stepStairs`); the dead do not hold it up. Until a second floor exists, going down starts this floor again: every enemy back at its post, the stairs shut, a draught each, `floor` counting up ("Down the stairs: floor 2"). The stairs sit where the party spawns, so going down moves nobody and the client has nothing to reconcile. Levels without stairs keep `ROOM.resetMs`.
- Enemies need a line of sight to wake (`lineClear`, as Session 15 left for this item): each room sleeps until someone walks in, and an idle enemy behind a wall stays idle. Two Session 15 tests assumed goblins woke through a wall; one now checks both sides of that, the other starts its goblins awake.
- Server: `stairsOpen`, `descendMs` and `floor` in the room state. Client: the stairs built once with the walls and lit while open, brighter as the party's hold fills.
- Tests: 7 in `shared/src/warrens.test.ts` (130 in all): the layout (every enemy in a room, the spawns and stairs in the hall, nothing in a wall), the doorways, every room asleep while the party waits, rooms clearing one by one with the stairs shut until the last, the descent and its refill, the dead not holding it, the yard still on its timer. `npm run test:net` adds a Warrens room (nine enemies asleep, stairs shut, floor 1); the yard and stress steps now ask for the yard by name. `tests/hit-feedback.e2e.ts` joins `?level=yard`, since it walks to the yard's first goblin. e2e mobile and hit feedback 5 of 5.

**Learned**

- Putting the stairs in the spawn hall is what keeps the descent free of netcode: a floor change that moved players would be a teleport, which reconcile counts as a snap unless the client is told it is a placement (Session 12's rule). When a real second floor arrives with its own layout, that placement flag is the work to do, and it is a client netcode change.
- For the critic: the lag lab joins the default level, now the Warrens hall where nothing wakes, so its corrections will fall for a reason unrelated to the network. `level=yard` in its page URL keeps its numbers comparable; the lab is the critic's, so this run left it alone.

**Next**

- Nothing else in Phase 1 is the builder's until Michael answers how a player picks a weapon (decisions.md). Then the rest of the weapon classes, Arrow rain and Magic missile.
- The gate (a mixed-level party clears a Warrens floor, the combo bonus visible) is playable once the weapon pick lands, and the combo bonus has nothing on screen yet beyond the log: worth a look before the playtest.

## 2026-10-05: Session 21, the Pack Leader

**What changed**

- The Pack Leader (`PACK_LEADER` in `sim.ts`), designed in The Old Gates ("buffs nearby enemies") and never built there: a goblin chief with a red banner, 90 hp. Every other living enemy within 7 m of it is rallied: 25% quicker and a third harder (a goblin's 15 becomes 20), tinted war-paint red. While it has a rallied pack it hangs back 5 m from its target instead of closing in; alone, it fights like a goblin. Kill it and the pack is ordinary goblins on the next tick. Leaders do not rally each other.
- `updateRallies` runs at the start of `stepEnemies`, from where everyone stood when the tick began, so the order enemies step in cannot change who is rallied. `rallied` is in the enemy schema for the tint and the HUD ("Goblin, 6 of 7 left, rallied").
- The yard has one at (-15, -13), behind the south-west goblin, which it rallies from the start: the first goblin pack. The yard now holds four goblins, a Shieldbearer, a Charger and a Pack Leader.
- Tests: 4 more in `shared/src/roster.test.ts` (123 in all): who is rallied and only while the leader lives, a rallied goblin's speed and blow, the hang-back and the charge-in once alone, the yard's leader starting with its goblin. `npm run test:net` green (seven enemies in the yard, 4-bot stress at 20.0 patches/s); e2e mobile and hit feedback 5 of 5.

**Learned**

- The three new kinds each ask a different thing of a party: the Shieldbearer a hold and a flank, the Charger reading a lane, the Pack Leader reaching the back line. None is a bigger health bar, which is the design doc's rule for tiers too.
- Goblin packs are placement: a leader and the goblins in its reach. The floor item places them room by room; nothing more is needed in the sim.

**Next**

- The Goblin Warrens floor: rooms as a `Level`, clear every room (Michael's A), stairs in place of `ROOM.resetMs`, packs and the new kinds placed by room.
- Michael's answer on picking a weapon unblocks the rest of the weapon classes, then Arrow rain and Magic missile.

## 2026-10-05: Session 20, the Charger

**What changed**

- The Charger (`CHARGER` in `sim.ts`), designed in The Old Gates and never built there; its charge is the lair beast's (every 7 s, from 5 to 16 units, four times its speed, double damage, a three-unit throw) on a brown brute with 80 hp. When a player is 5 to 14 m away with a clear line and the charge is ready, it plants for 900 ms with a red lane on the ground (`aim`), then runs straight down the lane at 12 m/s (`charge`) for up to 14 m. The first standing player it meets takes 30 (blocked or parried like any blow) and is thrown 3 m along the lane; a dodge goes through it; a wall stops it dead and stuns it for 2 s (Staggered, so the combos pay). Up close it swings like a goblin. Cleave breaks the aim or the run like a windup.
- The throw is a slide, not a teleport (`KNOCKBACK`, `PlayerSim.knockUntil/knockDx/knockDz`): `applyInput` moves a thrown player at 12 m/s for the five ticks after the blow and ignores their input, and the state is in the schema, so the client rewinds to it and replays it like a dodge. The patch that brings a throw is a smoothed correction (the client could not have known), never a snap, and the next patch agrees with the replay; `tests/reconcile-placement.ts` proves both.
- `strikePlayer` takes the blow's size, so the charge goes through the same parry, block and posture rules as a swing.
- The yard has one in the south-east corner (14, -15), open ground in front of it. Client: the Charger's mesh and its lane are built once; the log says "The charger ran you down" and "The charger hit the wall: stunned".
- Tests: 8 more in `shared/src/roster.test.ts` (119 in all): aim and the fixed lane, the run and the 3 m throw with no actions during it, a dodge through, a parry, a wall stun, the cooldown, the swing up close and the line-of-sight wait, Cleave breaking the aim, prediction parity for a slide. `npm run test:net` green (the yard step reads the level's list, now six); e2e mobile and hit feedback 5 of 5.

**Learned**

- The slide runs on the ticks after the blow, because inputs are applied before hits resolve in a tick; a 250 ms window gave four ticks (2.4 m). `KNOCKBACK.ms` is 300 for the 3 m. Anything else that moves a player from the server (a pull, a shove) should reuse this state rather than set a position.
- A Charger aimed at a group hits whoever is first in the lane, sorted along the lane with ids breaking ties, so the server and a replay agree on the victim.

**Next**

- The Pack Leader (buffs goblins near it), then goblin packs placed by the floor item.

## 2026-10-05: Session 19, the Shieldbearer

**What changed**

- The first new kind in the roster, lifted from The Old Gates' enemy table (`SHIELDBEARER` in `sim.ts`): a tall grey figure behind a plank shield. Hits on its front half do 35% while the shield is up (`EnemyDef.frontGuard`, `shieldCovers`), sword and bow alike. The Old Gates' two answers both work: Cleave on the shield (the power attack) breaks the guard outright, staggering it for 1.5 s with the shield down so follow-ups land in full; or go round it, since the shield covers only the front half and turns to face its target, so in a party one player holds it while another hits its back. Any posture break drops the shield (Session 18's posture), and it comes back up when the stagger ends, so a long fight means breaking it again.
- Numbers are The Old Gates' ratios on Hearthgate's goblin: 100 hp (48 to the goblin's 28 there), 2.0 m/s, 20 a blow, an 800 ms tell and 700 ms recovery (slower to read than the goblin's 650), aggro at 10 m so it waits until someone walks up.
- The yard has one, at (0, 15) facing the start, 12 m north of the spawns, out of aggro at join.
- Server and client: `guardUp` in the enemy schema; the renderer builds the shield once per Shieldbearer and hides it while the guard is broken; the HUD label reads "Shieldbearer, 5 of 5 left, shield up"; the log says "You hit the shieldbearer's shield for 7".
- Tests: 8 in `shared/src/roster.test.ts` (111 in all): shield up at spawn, 35% on the front, full from the side and behind, Cleave breaks it and follow-ups land in full, it comes back after the stagger and on a reset, posture damage through the shield drops it, it covers the front half as it turns, the yard spawn is clear of walls. `npm run test:net`: the yard step now checks the level's own enemy list arrives with the Shieldbearer's shield up. e2e: mobile and hit feedback 5 of 5.

**Learned**

- The Shieldbearer is the first enemy that asks for two players (hold and flank) rather than one player doing more damage, which is the design doc's whole point about mixed-level parties; the Charger and the Pack Leader should be judged by the same test.
- Facing the target every chase tick is what makes the flank a co-op move: a lone player circling it is always in front. If playtests find it too hard alone, a slower turn rate is the knob, not a smaller shield.

**Next**

- The Charger (rush plus knockback; The Old Gates' lair-beast charge is the closest built mechanic) and the Pack Leader (buffs goblins nearby), then goblin packs placed by the floor.

## 2026-10-05: Session 18, block, parry and posture

**What changed**

- Block, from The Old Gates' `executeStrike` and parry window, simplified for crowds. Hold L or Q (LT on a gamepad; held, not a press) and the guard goes up: a plate across the front of the character, half walking speed without turning, no swing or ability until you let go, and a dodge drops it. A blow from the front half is cut by the weapon's `blockReduce` (a goblin's 15 becomes 10 with a sword, 8 with a two-hander); from behind it lands in full. `InputFrame` gains an optional `block` (absent means no; `isValidInput` rejects a non-boolean).
- Parry: a blow that lands within 300 ms of raising the guard (`GUARD.parryWindowMs`; The Old Gates' 200 ms, made more generous for crowds as the design doc asks) does nothing to you, staggers the goblin (the Staggered state, so it feeds the combos), drains 40% of its posture and holds it in recovery for 1.2 s. Holding the guard up and waiting is a block, not a parry.
- Posture (`POSTURE` in `sim.ts`). The player has 100: an unblocked blow drains its damage x1.5, a blocked one x1, a parry nothing. Empty, you are off balance for 0.8 s (no move, swing, guard or dodge; rocked back on screen), then the bar is full. A goblin has half its health (30): a weapon hit drains 8 times the weapon's `postureMult` (sword 4 hits, War Hammer 2), Cleave 25, a parry 12; empty, it is staggered and in recovery for 1.5 s, which breaks a windup in progress. Both refill 5 a second after 1.5 s without a blow (`stepPosture`, in `stepEncounter`).
- The guard is predicted like a dodge: `guarding` and `blockSince` are in the schema and the client rewinds and replays them; posture and the stagger come from the server. A starved tick no longer lowers a held guard: the server's fill frame carries `block: p.guarding`, because raising it again on the next frame would hand out a fresh parry window nobody timed. Without that line the guard dropped on every late frame (`test:net` fails on it).
- HUD: "Posture 85 / 100, guard up" (or "off balance") under the health bar; the nearest enemy's label adds "off balance" while its posture is broken; the log says "You parried the goblin: staggered", "The goblin hit your guard for 10", "You are knocked off balance", "The goblin is off balance: hit it now". The controls hint lists the block key and LT.
- Tests: 12 in `shared/src/guard.test.ts` (103 in all): input validation; raise once, shuffle, no swing; a dodge drops it; parry; block; a Claymore blocks more; the back is open; a posture break and recovery; sword and War Hammer breaking a goblin; Cleave's drain; regen; prediction parity. `npm run test:net` adds a guard step: held, a three-tick gap, held again, the window unchanged, Bravo sees it, release lowers it. `tests/mobile.e2e.ts` 4 of 4 with the longer hint (run with `PW_CHROMIUM=/opt/pw-browsers/chromium` in the cloud).

**Learned**

- Holding a guard across a gap in the inputs is the same problem as the critic's frame-rate bug in a smaller form: the server fills a missed tick with a neutral frame, and anything held (movement today, now the guard) is lost for that tick. For the guard the fill keeps it; movement is still the Fable item's.
- A frozen tab keeps its guard up until its inputs resume or it leaves. That is the right side to err on (a stuck guard costs the player speed, not the party a fight).
- The backstab, riposte and finisher multipliers from the same Old Gates files are not in: backstab is already a state consumer (Staggered, design doc) waiting on an ability that tags "backstab", and the riposte would be a second bonus on the same opening. A playtest should say whether the parry's stagger is reward enough first.

**Next**

- Michael's answer on picking a weapon unblocks the rest of the weapon classes and then Arrow rain.
- The enemy roster (Shieldbearer, Charger, Pack Leader) is the next builder item; the Shieldbearer's frontal block can reuse `GUARD.arc` and break on posture.

## 2026-10-05: Session 17, weapon classes in the shared sim

**What changed**

- Every `PlayerSim` holds a `weapon` (a `Gear` from Session 16; the Wooden Sword to start), and the swing comes from its class (`WEAPON_CLASSES` in `sim.ts`, `weaponClassOf` in `gear.ts`). One-handers keep the Phase 0 sword's numbers exactly (2.4 m, 108 degrees, 150 ms windup, 450 ms committed). Two-handers wind up 300 ms, commit 750 ms, reach 2.9 m over 135 degrees, and hit up to the weapon's `cleaveTargets` nearest in the cone (Claymore 3, Great Axe 2, War Hammer and Great Club 1). The bow locks on to the nearest enemy it can see in a 63 degree cone out to 12 m (`lineClear` against the level's walls, its first use) and the hit lands when the 350 ms draw ends; no projectile yet.
- Damage is `weaponStats(weapon, level.tier)`: `Level` gains an optional portal `tier` (1 when absent, as in both levels today), `resolvePlayerAttacks` takes the level, and `stepEncounter` passes the room's. A weapon hit is tagged with the weapon's style (melee or ranged) for the states.
- Nothing changes in play: everyone holds the sword, server and client both build players with `createPlayer`, so prediction and truth agree, and the schema is untouched. How a player picks another weapon is a question for Michael (decisions.md, Pending; A, a pick on the join screen, recommended).
- Tests: 8 in `shared/src/weapons.test.ts` (91 in all): the starter sword swings as before, classes by type, a Claymore hits the three nearest of four, War Hammer one and Great Axe two, the bow hits at 10 m and not 45 degrees off, a wall hides a goblin from the bow, the room's tier caps a Mithril sword through `stepEncounter` (27 at tier 1, 54 at tier 3), and prediction parity for a two-hander. `npm run test:net` green (placement, downs, Cleave, draught, yard wall, 4-bot stress at 20.0 patches/s).

**Learned**

- `sim.ts` and `gear.ts` import each other (gear reads `GEAR`, sim reads the weapon helpers). It is safe because neither touches the other's exports at load time, only inside functions; keep it that way or move `GEAR` across.
- The bow's lock-on is the soft auto-target with a narrower, longer cone plus line of sight. The design doc's lock-on *cycle* (a key to switch targets) and *charge timing* are left for when the bow is in someone's hands and can be felt.

**Next**

- After Michael's answer on picking a weapon: sync `weapon` in the schema, the pick itself, a mesh per class in `render.ts`, the bow's lock-on marker and target cycle, and Arrow rain in the bow's slot 1. The staff (Magic) is not in The Old Gates and needs defining with Magic missile.
- Posture, parry and block is the next builder item that does not wait on the answer.

## 2026-10-05: Session 16, gear and weapon definitions from The Old Gates

**What changed**

- `shared/src/gear.ts`: the lift of `docs/reference/old-gates/14-items.js`. Kept unchanged: the ten materials (Wooden to Cosmic, with the blade colour and the glow from Mithril up), the eleven weapon types with their attack multipliers and the two-hander fields (`twoHand`, `cleaveTargets`, `postureMult`, `blockReduce`), the eight armour types, and the per-tier attack, defence and shield-block curves. Each weapon type gains a `style` (every melee weapon Melee, the bow Ranged; the staff is not in The Old Gates and comes with the weapon classes item). Four weapon enchants (Flames, Frost, Shock, Life Drain) as data; Fatigue, Soul Tap and the armour enchants stayed behind because Hearthgate has no stamina, mana or attributes. Also left behind on purpose: weight and encumbrance, attribute requirements, prices and drop weights (the economy is Phase 3).
- A piece of gear is a plain description (`Gear`: kind, type, material tier, enchant) and its numbers are always derived for a portal tier (`weaponStats`, `armorStats`), so no caller can hold stats that forgot the cap. Nothing here creates or moves an item (rule 3); it only says what one is worth.
- The re-tune, in `GEAR` in `sim.ts`: a portal of tier T lets gear perform up to material tier 2T (ten materials over five portal tiers), and Old Gates attack times 3 is Hearthgate damage, which makes the starter Wooden Sword hit for exactly 20, today's `PLAYER.attackDamage`. Hits are fixed, not rolled: a weapon at or under the cap hits for the middle of its range, a capped one for the top of the capped tier's range. So a Mithril sword in a tier-1 portal hits for 27, a native Bronze sword for 25, an Iron sword in a tier-2 portal for 32: "a strong tier-1 sword", better, never the next tier, and it keeps its enchant.
- Nothing in combat reads it yet: the weapon classes item puts the weapon in the player's hand and the swing.
- Tests: 11 in `shared/src/gear.test.ts` (83 in all): the tables kept, the starter sword equals today's damage, the cap mapping, a capped weapon between native and next tier, the enchant survives the cap, damage rises with tier for every type, style and two-hander fields, armour and shield caps, names, clamping, purity. The code went up in one commit and these docs in the next (a script error split them).

**Learned**

- The Old Gates rolls damage in a range with `Math.random()` on every hit; rule 2 would need a seeded stream for that, and Hearthgate's hits have always been fixed numbers. The midpoint keeps the starter sword at 20 and gives the cap a natural meaning (the top of the range), so no RNG was needed.
- The design doc's "tier-5 sword in a tier-1 portal" uses one scale for gear and portals; The Old Gates has ten materials and Hearthgate five portal tiers. Two materials a portal tier is the number to revisit in playtests (`GEAR.materialsPerPortalTier`).

**Next**

- Weapon classes: put a `Gear` weapon on `PlayerSim`, take damage, reach and swing time from it, add the two-handers' cleave cap and the bow with lock-on, and slots by style.

## 2026-10-04: Session 15 (Fable, local), many enemies and walls, and the Old Gates reference

**What changed**

- Michael's local session, started because the game still looked like the Phase 0 spike: Phase 1 had twelve builder sessions behind it but the four items that lift The Old Gates were blocked (the cloud builder is refused that repo even after his answer A), and the Warrens groundwork he assigned to Fable had no session yet. Both are done here.
- `shared/src/level.ts`: a `Level` is bounds, walls as axis-aligned rectangles and enemy spawns. `collideWalls` keeps a circle inside the bounds and out of the walls (push out along the nearest point; a centre that lands inside a wall leaves by the nearest face; two passes so corners settle), and both sides run it: `applyInput` takes the level, the client passes `net.level` to prediction and replay. `lineClear` (segment against the walls) is there for the floor item's aggro and ranged attacks; nothing uses it yet. Two levels: `field` (the Phase 0 arena, one goblin; the unit tests and the smoke test's downs steps assume it) and `yard` (the default: five ruined walls and four goblins spread so a lone player meets one or two at a time).
- `sim.ts`: enemies are an `Encounter` of keyed `EnemySim`s (`e1`..), each with a `kind` from `ENEMY_KINDS` (`EnemyDef`: hp, speed, reach, telegraph), a `maxHp` and a spawn. The sword hits the nearest living enemy in its cone (`enemiesInCone`, soft auto-targeting from the design doc); Cleave hits every enemy in its wider cone. Enemies no longer respawn one by one: a dead one stays dead, the last kill is `roomCleared` (the downed stand up, the dead come back, as before), and `ROOM.resetMs` (6 s) later `roomReset` puts them all back, the stand-in for stairs. `separateEnemies` keeps living enemies out of each other (pairs in id order, half the overlap each, then back out of the walls). `stepEncounter` is the server's one call per tick. Events carry `enemyId`.
- Server: `EnemyState` gains `id`, `kind`, `maxHp`; the state has an `enemies` map and a `levelId`; `onCreate` takes a `level` option (tests use `field`). Client: `net.enemies` with a snapshot buffer per enemy, `net.level`, `nearestEnemy`; the renderer builds the level's walls once (waist-high ruins, taller pillars) and one mesh per enemy; the HUD shows the nearest enemy's bar and "Goblin, 3 of 4 left"; the log names the enemy and says "Room clear" and "The goblins are back". `?level=field` joins a field room.
- `docs/reference/old-gates/`: copies of `10-player.js`, `14-items.js`, `62-actions.js`, `74-strikes.js` and the enemy tables, with a README mapping each to its Phase 1 item and noting that only the Shieldbearer exists in The Old Gates code; Charger and Pack Leader were designed there and never built. The four lift items lose their (design) mark and name their source files. The roster item notes the groundwork is in.
- The remote playtest, by machine: Michael dropped the "friend on another network" item (no such friend; it would stay a blocker), so the critic's lag lab gained `--server` and `--client`: no local server, no proxy, no Vite, two real Chromium pages on this desktop against the hosted Render build over the public internet. Five minutes at main c064e1a: 19 ms round trip, 1 correction (0.2 a minute), 0 snaps, 0 holds, Bravo drew Alpha 105 ms behind with a 0.45 m mean gap, verdict ok. Filed in `docs/playtest-notes.md`; both Phase 0 (Michael) items and the lag-lab item are checked.
- Tests: 15 new unit tests in `level.test.ts` (a wall stops and slides, a dodge cannot pass one, a circle inside a wall leaves by the nearest face, prediction parity through walls, line of sight, the yard keeps every spawn clear; chase, separation, sliding along a wall, room clear and reset, sword versus Cleave targeting, wipe, determinism), 65 in all. `npm run test:net` runs its downs and Cleave steps on the field (as written for one goblin), then a yard room: four goblins reach the client and the server holds a client walking east from (-3, 3) at x = 5.10, the wall's face less the radius; stress runs in the yard. e2e: 5 pass; `two-players.e2e.ts` fails as it has since Session 4 (the critic's frame-rate bug: 0.9 m in 700 ms headless), not from this change.

**Learned**

- The Old Gates has no Charger or Pack Leader in code (devlog there: designed in the Session 5 monster ladder, only the Shieldbearer shipped). The design doc's "reuse" for those two is a reuse of the design, which is why the roster item now says so.
- With four goblins the old smoke test's downs step is not a fair test any more (two goblins down the rescuer before the 1.5 s pickup finishes), so that step keeps the one-goblin field and the yard gets its own step. A test that depends on a tuning number should pin the level it assumes.
- Enemy order matters for determinism in separation: iterate pairs in id order, not Map order, or a server that rebuilt its map would part a crowd differently.

**Next**

- The builder: gear, weapon classes, posture and parry, the roster, then the Warrens floor as a `Level` with rooms (walls with gaps), the clear-every-room objective and stairs in place of `ROOM.resetMs`.
- Fable: extrapolation, reconnect, the frame-rate input bug (the critic's), and PR #9's conflicts with main.
- Interest management stays out until a floor has more enemies than a patch comfortably carries; measure first.

## 2026-10-04: Session 13, the Revive Draught

**What changed**

- Michael answered the four Phase 1 questions on the control room (all A). The Revive Draught is built to his choice: a plain counter in the sim, not an item, which the Phase 3 ledger replaces (rule 3 stays whole: nothing here creates or moves an item). Every player has one (`DOWNS.draughtsPerFloor`). A standing player presses E, or LB on a gamepad, next to a dead teammate's body (within 2.5 m, centre to centre) and they stand where they lie at 50 hp (`draughtHp`, more than a pickup's 40 because the draught is the scarce one). It only works on the dead: the downed have the free pickup, and the dead already on a respawn timer (room cleared, squad wiped) are coming back anyway. Nothing to target, or no draught left, spends nothing.
- Floors do not exist yet, so a wipe, which the design doc makes the end of the run, refills everyone. The floor item moves the refill to the floor's start.
- `shared/src/sim.ts`: `InputFrame` gains an optional `use` (absent means no, so older frames and the bot harness stay valid; `isValidInput` rejects a non-boolean), `PlayerSim.draughts`, `useDraught()` and the `playerRevived` event. The draught changes another player, so it is not in `applyInput`: the server collects this tick's presses after every player's inputs and resolves them before the attacks, and the client does not predict it.
- Server: the schema carries `draughts`. Client: the top-left panel shows "Revive Draughts: 1", and turns into "E or LB: revive Bram (1 draught)" when a body is in reach; the controls hint lists E and LB; the log says "Orla brought Bram back with a draught"; the dead player's banner says a friend's draught can bring them back.
- Tests: 7 unit tests in `shared/src/draught.test.ts` (57 total): the input flag, the revive where the body lies, out of reach, the downed and the respawning are not targets, one a floor, nearest body first and the dead cannot use one, the wipe refill. `npm run test:net` sends five draught presses with nobody dead and checks they are applied, spend nothing, and both clients see the count. `tests/mobile.e2e.ts` checks the count renders in the top-left panel on all four viewports; 5 of 5 e2e pass (mobile and hit feedback).

**Learned**

- `test:net` cannot cheaply reach a real revive: a bleed-out is 30 s. The sim tests carry the revive and the net test carries the wire and the schema; if that gap ever matters, a test-only room option for a short bleed-out would close it.
- Michael's Old Gates answer (A) did not unblock this run: the clone is still refused by the run's own permission check. It needs the repository added to the routine's sources, which only Michael can do.

**Next**

- Nothing else in Phase 1 is the builder's today: the four Old Gates items wait on that access, Arrow rain and Magic missile wait on the weapon classes, the Warrens groundwork is now a **(Fable)** item ahead of the floor, and the critic's frame-rate bug is likely **(Fable)**.
## 2026-10-04: Session 12, respawns are placements, not snaps

**What changed**

- The critic's bug: `reconcile` counted the server moving us to our spawn as a prediction error over `SNAP_DISTANCE`, so every respawn and wipe raised the HUD's corrections and `__hg.snaps`, and the lag lab's snaps a minute with them. Now a patch that takes us from dead to standing (a bleed-out, a cleared room, a wipe) is a placement: the client takes the server's position, clears the visual offset and counts nothing. The first patch after joining is treated the same, since the client starts at the origin and the server puts us at a spawn (it counted one snap per join before). Real errors are unchanged: a 3.5 m error while standing still snaps and counts.
- `tests/reconcile-placement.ts` feeds the real `Net` class fake patches (no server): joining, downed, dead, respawned 10 m away, then a real error. It fails on the old code (joining alone counted a snap) and passes now. `npm run test:net` runs it first.

**Learned**

- Pickup (downed to standing) is left counted on purpose: the player stays where they crawled, so any error there is a real one.
- `Net` runs under tsx in Node without a browser, so client netcode can be checked headless by calling `onState` with plain objects; useful for later reconcile work.

**Next**

- The critic's first bug (movement speed falls with frame rate) is filed as likely **(Fable)** and waits for a card. The rest of Phase 1 waits on the four questions in `decisions.md`.

## 2026-10-04: Session 11, controls hint clear of the ability slots

**What changed**

- The critic's bug: between 601 and about 750 px wide the bottom-left controls hint ran under ability slots 1 and 2 (109 px of overlap at 640 x 400). The hint is now capped at the width left of the slots (`max-width: calc(100% - 226px)`: the 14 px gutter, the 184 px of slots, their 14 px gutter and a 14 px gap) and wraps upward instead. Under 600 px it is still hidden.
- `tests/mobile.e2e.ts` gains a 640 x 400 viewport and checks, wherever the hint shows, that it stays on screen and clear of the slots and the top panels. Without the fix the new case fails on the overlap; with it, 4 of 4 pass.

**Learned**

- The hint panel had no right edge at all, so any viewport between the breakpoint and the hint's natural one-line width was exposed. A bound tied to the slots' size fixes the whole range rather than one width.

**Next**

- The critic's third bug: respawn and wipe teleports counted as snaps and corrections.

## 2026-10-04: Session 10, ability slots and Cleave

**What changed**

- Three ability slots a player, pressed with 1, 2, 3 (number row or numpad) or Y, B, RB on a gamepad. `InputFrame` gains an optional `ability` (0 to 3; absent means none, so older frames and the bot harness stay valid); `isValidInput` rejects anything else. Which ability sits in a slot comes from the weapon: the sword is the only weapon, so `SWORD_SLOTS` is Cleave, empty, empty. Arrow rain and Magic missile wait for the bow and the staff (weapon classes, blocked on The Old Gates).
- Cleave (`ABILITIES.cleave` in `sim.ts`): a committed move like the sword swing, predicted the same way. 250 ms windup, 600 ms total, 2.8 m reach, a 198 degree arc (the sword's is 108), 14 damage, 6 s cooldown. It hits as melee and area (so it lands in full on a Rooted target), applies Staggered (Session 8's states: the setup for a later Execute or Backstab), and breaks a goblin windup in progress, which is how Melee answers a telegraph. Downed players cannot use it; respawning clears the cooldowns.
- Server: the schema carries `abilityUntil`, `abilityHitAt`, `abilitySlot` and the per-slot `readyAt` as an `ArraySchema`, and Cleave's hit is an `abilityHit` event. Client: the cooldowns come back in `reconcile`; a wide arc flashes when Cleave lands, for you and for others; hits nudge and sound like the sword's; the log says "You cleaved the goblin for 14: staggered, swing broken".
- HUD: the slots sit in the bottom-right corner as three 56 px boxes with the key, the name and a cooldown count (empty slots dashed). The event log moved up above them. The controls hint lists the new keys.
- Tests: 6 unit tests in `shared/src/abilities.test.ts` (50 total): validation, commit and cooldown, empty slots and the downed, the hit with stagger and interrupt, the wider arc, prediction parity. `npm run test:net` has Alpha walk up and Cleave the goblin (landed in 553 ms), and checks Bravo sees Alpha's slot cooling down, which proves the array syncs. The mobile e2e test checks the slots are on screen in the bottom half, at least 48 px, clear of the top panels; 4 of 4 e2e pass.

**Learned**

- The sword swing and Cleave share one rule for "committed" (`isAttacking` covers both), which kept the downs pickup and the movement lock right without touching either.
- A Playwright locator that matches three elements fails in strict mode inside `boundingBox`; pick one slot by its `data-slot`.

**Next**

- Unblocked Phase 1 work left: the Goblin Warrens floor (rooms, an objective, stairs). It turns one goblin into many and adds walls to movement, which reshapes the shared sim and touches server and client together; the builder will raise it as a question before starting.
- Michael's answers on The Old Gates access and the Revive Draught unblock the rest.

## 2026-10-04: Session 9, four-player stress test

**What changed**

- `npm run test:net` ends with a stress run: `STRESS_BOTS` bots (default 4) join a fresh room and, for `STRESS_MS` (default 5 s), each walks a circle at its own phase at the client's 20 Hz, swinging every 15 inputs and dodging every 40. It fails if any client does not see every bot, any bot is dropped (the flood limit must not trip on honest bots), the server has not applied a bot's inputs to within 3 of the last sent, two clients disagree on a bot's position by over 0.5 m, any client gets under 18 patches a second or waits over 200 ms for one, or the server tick strays more than 5% from wall time.
- Measured on loopback, 5 s: 4 bots and 8 bots (the room's maximum) both: 99 inputs each, all applied, clients agree exactly, 20.0 patches a second to every client, worst gap 51 ms, server tick 1.000 of wall time.
- The script's header lists the downs check from Session 7, which it had not.

**Learned**

- Eight players cost the server nothing visible at this size of simulation: the patch cadence is the tick, to the millisecond. The load that will matter is the floor (many enemies) and state sync, not the player count; the stress run is the place to grow that check when the floor lands.
- `tests/clock-sync.ts` has six type errors under the root `tsconfig.json` (narrowing to `never` on line 239). `npm run check` does not typecheck `tests/`, and tsx runs it regardless, so nothing caught it. Left for the Fable session that owns it; the new stress code typechecks clean.

**Next**

- The remaining unblocked Phase 1 items are the ability slots (they change `InputFrame` and lean on weapon styles, which are blocked) and the Goblin Warrens floor. Michael's answers on The Old Gates access and the Revive Draught unblock five more.

## 2026-10-04: Session 8, states and combo payoffs

**What changed**

- `shared/src/states.ts`: the six states from the design doc on a target (`StateSet`), each remembering who applied it. `applyState` applies or refreshes (a refresh extends to a full duration and adds the applier once), `expireStates` drops the old ones each tick, and `resolveHit` takes a hit's damage and tags and returns the final damage, what it consumed, and the payoffs for the caller to carry out. The "Consumed by" column is a table: Soaked by lightning (chain to enemies within 4 m for 60% of the hit) or frost (frozen: rooted and chilled for 2 s); Staggered by backstab or execute (double damage and a 1.2 s knockdown); Burning by oil or wind (spread within 4 m); Rooted by area hits (full multiplier, cannot dodge); Chilled by Shatter (+40). Marked is never consumed: +25% on every hit from anyone.
- The payoff multiplier is 1 + 0.5 per distinct contributor beyond the first (appliers plus the finisher), counted up to 4 (2.5x), so two players setting up and a third finishing is worth 2x what the veteran does alone, and a full room of eight does not one-shot anything. Numbers are `STATES` and `COMBO` in `sim.ts`, first guesses for playtests.
- Wired into the sim already: the goblin carries a `StateSet`, expires it every tick and clears it on death and wipe; the sword hit goes through `resolveHit` (tag "melee", so it only gains from Marked); a Rooted goblin does not move. Nothing applies a state in play yet: that is the abilities item.
- 9 unit tests in `shared/src/states.test.ts` (44 total); `npm run test:net` unchanged and green.

**Learned**

- `sim.ts` imports `states.ts` and `states.ts` reads the tuning from `sim.ts`. That cycle is safe only while `states.ts` touches the constants inside functions, so `STATE_KINDS` is a literal rather than `Object.keys(STATES)`, which would run before `STATES` exists.
- Chain, spread, freeze and knockdown come back as effects rather than being applied, because they need the other enemies and the enemy AI, and there is one goblin. The enemy roster item makes them real.

**Next**

- Three ability slots with Cleave, Arrow rain and Magic missile: they are the first things that apply and consume states. That needs new inputs in `InputFrame`, which changes the wire format the netcode reconciles; the builder will check whether it is a **(Fable)** item before starting.

## 2026-10-04: Session 7, downs, bleed-out and pickup

**What changed**

- `shared/src/sim.ts`: a player at zero health is downed, not dead (design doc, "Downs, revives and wipes"). Tuning is `DOWNS`: a 30 s bleed-out, a 1.2 m/s crawl with no swing or dodge, and a pickup by any standing teammate who stays within 2 m (centre to centre) for 1.5 s without swinging or dodging; walking off breaks the channel and it starts over. Picked-up players stand with 40 hp. Bleeding out is dead for the fight: no timer, back when the room is clear. Felling the goblin stands every downed player up where they lie and brings the dead back at their spawn after the usual 3 s. Nobody standing is a wipe: everyone respawns at their spawn after 3 s and the goblin resets to full health at its post. The goblin ignores the downed and goes for whoever is standing. New: `downPlayer`, `stepDowns`, `isDowned`, `isDead`; events `playerDowned`, `playerPickedUp`, `squadWiped`; `playerDied` now means bled out.
- The pickup is proximity, not a button: it needs no new input, so it works on keyboard, gamepad and a later touch layout alike, and `InputFrame` (the netcode's wire format) is unchanged.
- Server: `stepDowns` runs after the goblin each tick; the schema carries `downedUntil`, `pickupMs`, `pickupBy`. Client: prediction crawls a downed player at the server's speed (the state arrives in `reconcile`); a downed player lies down in their colour, the dead lie dark; a ground ring grows round the downed as the pickup fills; the centre banner shows the bleed-out countdown, the pickup percentage, or "back when the goblin falls".
- Tests: 8 unit tests in `shared/src/downs.test.ts` (crawl, pickup, broken channel, bleed-out without wipe, room clear, wipe once, the goblin's targeting, determinism); 35 total. `npm run test:net` now walks Bravo into the goblin until downed (8.9 s) and Alpha over to pick them up (2.3 s, Bravo at 40 hp). The mobile and hit-feedback e2e tests pass.

**Learned**

- Solo play is unchanged in feel: one player downed is nobody standing, so it wipes at once and respawns in 3 s, as before.
- The first four Phase 1 items and the enemy roster lift code from The Old Gates, and this cloud run is not allowed to clone that repository. They are marked **(design)** with a question for Michael (A: let the builder read it, recommended). The Revive Draught needs an item before the item ledger exists (rule 3), so it is a second question (A: a Phase 1 stand-in counter, recommended).

**Next**

- The state system (Soaked, Staggered, Marked, Burning, Rooted, Chilled) and the three ability slots are the next unblocked items.
- Michael's answers on The Old Gates access and the Revive Draught.

## 2026-10-04: Session 6, clock sync

**What changed**

- `shared/src/clock.ts` (tuned by `CLOCK_SYNC` in `sim.ts`): a pure clock estimator. Every stamped message from the server is a sample `serverTime - recvAt`: the patches (stamped with their tick, 20 a second) and the ping replies (the server's simulation time including the part of the tick elapsed; they also give the HUD its round trip). The largest sample in a 20 s window is the message with the shortest trip from the server, so it is the floor the snapshots can reach, and it is the target. The applied offset slews toward the target at 10 ms/s (a remote player drawn against it runs at most 1% off speed) and snaps only over 250 ms (first sample, a tab that slept). The card asked for the lowest-RTT reply; the shortest *return* trip is the quantity that matters, because the snapshots ride the return path and a quick outbound leg can pick a slow return. 7 unit tests, including a 90 s simulated 150 ms link with jitter and late packets (27 total).
- `server/src/rooms/DungeonRoom.ts`: the tick is locked to wall time. `setInterval(50)` fired every 50-and-a-bit ms, which made simulation time run 0.3 to 1.1% slow (measured as `srv rate` below); any client clock that assumes a second is a second then drifts against it, and the old per-patch EMA was quietly tracking that drift. A self-scheduling timer (`pump`) now runs every tick that is due, catching up at most four, and the patch goes out at the end of `step` with Colyseus's own patch interval off: that interval ran out of phase and sent each snapshot about 49 ms after the tick it carried, which is a whole tick of lag for everyone and would have eaten the interpolation budget once the clock was honest. `ping` is answered with `{ sentAt, serverTime }`.
- `client/src/net.ts`: the clock replaces the patch-offset EMA; `serverNow()` is server time as it reaches us on the least-delayed path and is never mixed with `predictedTime`. Pings go every 250 ms for the first twelve, then once a second. Snapshots carry their arrival time, corrections too big to smooth are counted as `snaps`, and `window.__hg` exposes `minRtt`, `clockOffset` and `snaps`. `Net` no longer touches `window`, so it runs in Node.
- `tests/clock-sync.ts` (`npm run test:clock`): a delay-and-jitter TCP proxy around the real `Net` class. One client walks, the other renders it at 60 Hz, and the run reports the clock's wander and fastest move, where it sits against the best delivery seen, the interpolation margin, held frames, and the driven player's corrections and snaps per minute, at 0, 50 and 150 ms round trips with jitter and 2% late packets. It fails if the clock moves faster than its slew limit, sits ahead of the delivery floor, or a remote player holds on a clean or 50 ms link. The lag lab in `tests/lab/` does not exist yet, so these are the numbers the card asked for; the critic can lift the proxy.
- `CLAUDE.md`: the netcode section describes the wall-locked tick, the patch at the step, and the clock.

Before and after, 30 s per link (the before run is `main` with only the `window` timer change so it runs in Node):

| link | server rate | offset sd (ms) | fastest move (ms/s) | clock vs floor max (ms) | margin p5 (ms) | held frames | corrections/min |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 ms, before | 0.996 | 34.9 | 7.2 | +11.3 | 48 | 0% | 0 |
| 0 ms, after | 1.000 | 4.4 | 10.0 | +0.3 | 51 | 0% | 0 |
| 50 ms, before | 0.996 | 39.2 | 9.6 | n/a | 45 | 0% | 0 |
| 50 ms, after | 1.000 | 5.8 | 10.0 | +0.1 | 38 | 0.1% | 0 |
| 150 ms, before | 0.999 | 29.1 | 17.2 | n/a | 34 | 1.7% | 0 |
| 150 ms, after | 1.001 | 23.7 | 10.1 | 0.0 | 13 | 1.3% | 0 |

The "before" clock's position against the floor is not meaningful (the floor is a run-wide maximum and the drifting server clock set it in the first seconds), so only the 0 ms figure, where drift is smallest, is shown. With 5% late packets instead of 2% the before run moved 39 ms/s at 150 ms (4% speed error) and held 2.6% of frames. Corrections and snaps are the prediction side and were not expected to change; they did not.

**Learned**

- The slew limit is now the fastest the clock moves at every link (10.0 ms/s); what remains at 150 ms is the target hopping between the floor and 25 to 40 ms below it as the best sample ages out, in the safe direction. The holds there are the fixed 100 ms budget, not the clock: a snapshot more than 50 ms late holds whatever the clock does. That is a tuning question for Michael (`decisions.md`, Pending).
- A timer per delayed chunk reorders chunks that arrive in the same event-loop turn, because Node starts timers from the loop's millisecond clock while the delays were computed from `performance.now()`. The proxy's first version did that and the WebSocket upgrade failed at 150 ms about half the time, which looked like a server bug for an hour. One queue per direction, drained from the head, fixed it.
- `tests/two-players.e2e.ts` still fails here (Alpha moves 1.2 m, not over 2) as Session 4 recorded; the other four e2e tests pass. The clock did not change the input path.

**Next**

- Michael's answer on the interpolation budget (A fixed 100, B fixed 150, C adaptive; C recommended).
- Extrapolation by up to one tick when a snapshot is late, then reconnect with a grace period.
- The critic's lag lab can start from `tests/clock-sync.ts`'s proxy.

## 2026-10-03: Session 5, hit feedback

**What changed**

- Landing a hit on the goblin slides the camera 0.12 m toward it for 110 ms; taking a hit shoves it 0.32 m away for 180 ms. The eye and the look target move together, so the view slides without tilting. Skipped under `prefers-reduced-motion`. Tuning is `HIT_FEEDBACK` in `shared/src/sim.ts`; the curve (fast out, eased back, peak early so it lands on contact) is `nudgeOffset` in `shared/src/feedback.ts`.
- `client/src/sound.ts`: a bright thwack for hits on the goblin and a low thud for hits on players, synthesised with WebAudio (filtered noise plus a falling tone), no assets. A friend's hits play at 35% volume and give no nudge. Audio starts on the first key, gamepad or touch, as browsers require.
- Presentation only: both are driven by the server's `playerHit` / `enemyHit` events and never touch the sim.
- Tests: 3 unit tests on the nudge curve (20 total). `tests/hit-feedback.e2e.ts` walks to the goblin, trades blows, and checks every hit you land or take nudged exactly once, with no page errors; 12 of 12 passed with the mobile tests over 3 repeats. `playwright.config.ts` now runs one worker, because every e2e test joins the same room.

**Learned**

- Running e2e tests in parallel put them all in one room, so one test counted another's hits. That also explains part of why `two-players.e2e.ts` waits for exactly 2 players.

**Next**

- Phase 0's builder items are done. What is left is **(Fable)** (extrapolation, clock sync, reconnect), **(Michael)** playtests, and the critic's lag lab. Michael answered the gate card "passed" on the control room; the producer records it and moves the phase.

## 2026-10-03: Session 4, mobile sanity check

**What changed**

- `tests/mobile.e2e.ts`: Playwright opens the client on emulated phones (Pixel 7 portrait and landscape, and a 360 x 640 Android) with touch on, and checks that the canvas fills the screen, the scene draws (more than 8 colours in the frame, so WebGL did not fail silently), both top HUD panels are on screen and do not overlap, HP text shows, there is no page scroll, and there are no page errors. All 3 pass.
- It found a real bug: on portrait phones the top-right net panel (ping, unconfirmed, corrections, room) ran about 300 px wide on one line and covered the health bars. `client/index.html` now drops the panels' desktop `min-width` under 600 px, tightens their padding, and caps the right panel at 36vw so the net line wraps. Checked by screenshot at 360 px.
- `playwright.config.ts` takes an optional `PW_CHROMIUM` executable path, so a machine with a preinstalled Chromium (cloud sessions) can run `npm run test:e2e` without `playwright install`.

**Learned**

- The existing `two-players.e2e.ts` fails here before and after this session: Alpha moves 0.3 to 0.6 m in a 700 ms key hold instead of about 4 m, and `bringToFront()` does not fix it. The server never drops the client, so it is not the new rate limit; it looks like headless Chromium throttling the input `setInterval` when two pages are open. CI does not run the e2e tests, so nothing caught it.
- Emulation is not a phone. A real phone over the LAN is still worth one look (GPU, notch, browser chrome), but nothing blocks it now.

**Next**

- Hit feedback: a camera nudge and a sound on `playerHit` and `enemyHit`.
- Someone should look at why the two-page e2e test barely moves.

## 2026-10-03: Session 3, input rate limiting

**What changed**

- `shared/src/sim.ts`: `INPUT_LIMIT` (25 a second refill, 25 burst) and a pure token bucket, `createInputBucket` / `takeInputToken`, timed by a `now` argument like the rest of the sim.
- `DungeonRoom` keeps one bucket per client and counts every `input` message before validation, so garbage costs the same as real frames. An empty bucket drops the client with close code 4001 (`CLOSE_INPUT_FLOOD`).
- 5 new unit tests (17 total): an honest 20 Hz client with ±30 ms jitter for a minute never trips; a one-second stall plus a 20-frame backlog dump passes; 60/s is dropped inside a second; 30/s is dropped only after more than 3 s; identical arrival times give identical results.
- `npm run test:net` adds a third client sending 80 inputs a second: dropped after 36 inputs in 656 ms with code 4001, while the two honest clients stay connected.

**Learned**

- The client sends from a fixed 50 ms `setInterval`, and background tabs only throttle it, never burst it, so 25/s leaves an honest client 5 inputs a second of headroom plus a full second of backlog.

**Next**

- Hit feedback (camera nudge and sound on hits), then the mobile sanity check.

## 2026-10-03: Session 2, the team, the control room and hosting

**What changed**

- Netcode smoke test runs on Windows: node is launched directly with the tsx loader instead of `npx` (a .cmd shim that spawn() cannot exec), and the server cwd comes from `fileURLToPath` (05e828e).
- Hosting on the free tier, all on Render: `render.yaml` runs the server (sleeps after 15 idle minutes) and builds the client as a static site with `VITE_SERVER_URL` baked in. `client/src/main.ts` reads it; `?server=` still overrides. GitHub Pages was the first plan and was dropped when the repo turned out to be private.
- The agent team, mirroring Neighborhood Airsoft: builder (Opus, every 3 h), Fable session (hourly card check), critic (daily, owns the new lag lab), producer (Sonnet, after each builder run, owns the phase gate). Slack #hearthgate (C0C6LQQF8CC). Control room artifact with a phase-and-gate card, a playtest form and a lag-lab table.
- `docs/decisions.md` with the three answers from today; backlog items marked **(Fable)** and **(Michael)**; a `## Found in play (the critic)` section; CLAUDE.md gained Shipping, The team, The room and the non-code files.

**Learned**

- The desktop app's dev-server preview injects `PORT`, and the Colyseus server honours it, so `npm run dev` through the preview tool makes the server steal Vite's port. `.claude/launch.json` (untracked) runs server and client as separate entries instead.
- A cloud routine cannot be created against a repository the account cannot reach; the routines had to wait for the repo to exist.

**Next**

- Michael connects Render to the repo (one click on the blueprint). If Render renames the server, he sets `VITE_SERVER_URL` on the client site to match.
- Then the builder takes rate limiting, hit feedback and the mobile check; the producer proposes the three Fable cards (extrapolation, clock sync, reconnect); the critic builds the lag lab.

## 2026-10-03: Session 1, Phase 0 scaffold

**What changed**

- New repo. Three npm workspaces: `shared` (deterministic simulation), `server` (Colyseus 0.16 room), `client` (Vite, Three.js, colyseus.js).
- Shared sim: player movement, dodge with i-frames, committed attack with a windup, cone hit test, goblin AI (idle, chase, windup, recover, dead, respawn), player death and respawn. 12 unit tests, including a determinism test.
- Server: `DungeonRoom` steps the sim at 20 Hz, applies at most two queued inputs per player per tick, validates input shape, broadcasts combat events, syncs plain sim objects into schema. Health endpoint.
- Client: prediction with rewind-and-replay reconciliation and a decaying visual error offset; remote players and the goblin interpolated 100 ms behind the server; keyboard and gamepad input; raised third-person follow camera; attack arc flash and a growing red telegraph for the goblin's swing; corner HUD with HP bars, party count, ping, unconfirmed inputs, corrections, and an event log.
- Tests: `npm run test:net` boots the server and joins two headless clients, drives one, and checks the other sees it move and the goblin aggroes. Playwright two-page e2e test written (needs `npx playwright install chromium` locally). CI runs typecheck, unit tests, netcode smoke and the client build.

**Learned**

- `@colyseus/schema` v3 decorators require `useDefineForClassFields: false` in tsconfig. With define semantics the class field initialisers overwrite the decorator's accessors and the encoder crashes with `Cannot read properties of undefined (reading 'Symbol(Symbol.metadata)')`.
- `tsx` only applies a tsconfig to files that tsconfig `include`s, so the server must be launched from `server/` (or with `--tsconfig server/tsconfig.json`) for `experimentalDecorators` to apply.
- Iterating a `Map` with `for...of` yields entries, not values. Caught by the enemy-targeting tests.

**Next**

- Local two-tab playtest, then a remote one with a friend over a tunnel. See the backlog.
