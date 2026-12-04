# Playtest notes

One entry per session. Keep the gate questions verbatim so answers are comparable over time.

## Template

```
## YYYY-MM-DD: <who played>, <connection types, e.g. "host on fibre, friend on hotel wifi">

Ping (HUD): host __ ms, friend __ ms
Corrections (HUD, after 5 minutes): host __, friend __
Session length: __ min

Gate questions
1. Does your own movement feel instant? (yes / mostly / no, and what felt late)
2. Do hits land where they look like they land, for you and for the other player?
3. Did anything teleport, rubber-band, or freeze? When?

Other notes
- 

Decisions
- 
```

## Sessions

## 2026-12-03: E1 gate: Michael solo on the hosted build (main b32c073, then 4fa05b8), home wifi

Filed by Claude (local) from Michael's notes the same night.

Ping (HUD): not read
Corrections (HUD, after 5 minutes): not read
Session length: one evening

Gate questions (not asked tonight: the evening's notes are about design, below)
1. Does your own movement feel instant? Not answered. "Movement is alright."
2. Do hits land where they look like they land, for you and for the other player? Not answered (solo).
3. Did anything teleport, rubber-band, or freeze? When? "I wasn't able to get to some of the bosses, as the server kept crashing." Main was pushed twice during the evening (22:56 and 23:02 Central: Sessions 290 and 291, then the producer's notes), and Render restarts the server on every push to main, docs included, so at least two of the drops were deploys. A crash of the server's own is not ruled out: Render's logs were not read.

Michael on the gate: "Let's assume those all played fine - please unblock anything holding back further development." E1 is closed on his word; the bosses he did not reach (the Gravehand among them) are judged in a later playtest.

Other notes (Michael's, verbatim)
- Control and Shift should swap back. Shift is better for sprint.
- The companion hiring interface needs to be polished. You cannot click with the mouse to hire companions. Also there is no sound that confirms the purchase / hire. I also feel like I am constantly having to re-hire companions, so i just keep burning gold on them.
- Safe pocket doesn't work / it's not clear how to move things into the safe pocket. Moving things in the inventory/in the bank feels odd/clunky. It should be left-click to select, which lifts it from the container. You can then place it in a new spot, whether that be another place in your bag, in the safe slot, or also potentially in the bank as well when in that interface. Double-clicking should equip if it can be equipped.
- I'm starting to really dislike the talents and champion points system. I might prefer to have a more dumbed-down version that again is more akin to Kingdom Hearts. I also think we should have Health, Magicka, and Stamina. Stamina should recover at a reasonable rate, like in Elden Ring. Magicka should recover a bit slower.
- I think we can get rid of the whole 'rhythm' bar. I hardly notice it and don't find it that compelling after playing with it a bunch. Would rather have magicka / stamina.
- I think we need to do a comprehensive deep dive session on what this skill tree / levelling system needs to look like. It feels to serious and math-heavy. I want it to be more streamlined and obvious. People playing a browser game are not going to want to get entrenched in a really intricate system.
- I am also wondering if making this server-based is a bad idea. Maybe having it be more single-player oriented, with the OPTION to invite friends, is the way to go.
- Interfaces and menus need to be a bit more user-friendly. If we're having to explain what to do / how to do it with text, we've missed the mark. Let's use UI/UX best practices and make sure accessibility is really strong & that the interfaces are intuitive and simple.
- The village is cool, but it is really simple. I wonder if we need to add more overworld elements.
- Dungeons are functionally solid but still feeling pretty repetitive. I think we need to get more creative and maybe be open to making much larger / more imposing rooms and dungeons overall. The rooms don't all need to be 10x10 boxes. I want to give the player a sense of exploration and awe.
- Movement is alright, but I think making sure we have a double-jump added, as well as a 'glide' mechanic like in Kingdom Hearts that we can unlock, would be awesome, and it would make it feel worth having especially if we made our dungeons much larger, added more verticality, and some platforming elements. Again, we can take heavy inspiration from Kingdom Hearts on those elements.

Found while filing
- Hired henchmen live only in the village room's session (`VillageRoom.onHire` adds a player; `VillageSave` keeps only their XP by kit), so a server restart, a reload or the room closing sends them away and they must be hired again. Tonight's two deploys would each have done it.

Decisions
- E1 closed (Michael, 3 Dec). What comes next, and whether Phase 3 waits, is in `decisions.md` Pending.

## 2026-10-03: Michael, two tabs on one machine (local, no real network)

Ping (HUD): host 13 ms, friend 15 ms
Corrections (HUD, after 5 minutes): host 0, friend not recorded
Session length: 5 min

Gate questions
1. Does your own movement feel instant? (yes / mostly / no, and what felt late) — Yes, pretty instant.
2. Do hits land where they look like they land, for you and for the other player? — Yes!
3. Did anything teleport, rubber-band, or freeze? When? — No, both looked fairly smooth.

Other notes
- Everything worked fairly well. Michael only wanted to confirm that multiple users can share a session; he is not concerned about testing with other people or machines yet.
- This was local, so it does not meet the gate's "different networks" condition.

Decisions
- Gate: passed (2026-10-03). Michael called it on the control room: option A, on to Phase 1. The remaining Phase 0 backlog items (the Fable netcode items) stay open as carry-over.

## 2026-10-04: the lag lab against the hosted build (two headless Chromium clients on Michael's desktop in Central US, to the Render server over the public internet; no human)

Ping (HUD): host 19 ms, friend 19 ms (both clients on the same desktop; the server is on Render)
Corrections (HUD, after 5 minutes): host 1 (0.2 a minute), friend not driven
Session length: 5 min (plus a 1 min run first: 0 corrections, 0 snaps, 1 hold a minute)

Gate questions
1. Does your own movement feel instant? (yes / mostly / no, and what felt late) — Measured, not felt: 1 reconciliation correction in 5 minutes of continuous driven movement, 0 snaps, so the predicted player was where the server put it the whole time.
2. Do hits land where they look like they land, for you and for the other player? — Not judged by this run (no human eyes); the hit tests in `npm run test:net` cover the mechanism. Alpha was downed once by the goblin, as expected from standing in its reach.
3. Did anything teleport, rubber-band, or freeze? When? — No: 0 snaps and 0 holds a minute (Bravo's view of Alpha never froze while Alpha moved); Bravo drew Alpha 105 ms behind, 0.45 m mean gap at speed.

Other notes
- Run with `npm run lab -- --server wss://hearthgate-8lrq.onrender.com --client https://hearthgate-client.onrender.com --seconds 300` (Session 15 added the hosted mode to the critic's lab). Hosted build at main c064e1a. Verdict "ok" by the lab's rule (snaps 0, under 30 corrections and 20 holds a minute).
- This is the machine stand-in for the "two people on different networks" test: a real network between browser and server, but one machine and no second person, so the 19 ms ping is a best case (Render is near).

Decisions
- Michael, 2026-10-04 (in chat): no friend on another network is available and it would stay a blocker, so the human remote playtest is dropped; this run and the critic's daily lab stand in for it. The gate was already passed on 2026-10-03.

## 2026-10-27: Phase 1 gate (a mixed-level party clears a generated floor, the combo bonus visible): a bot party and one browser on the hosted build

The machine stand-in Michael asked for ("Play it with bots for me please!", decisions.md, 27 Oct): no second person was available.
- **The party:** three bots and one real browser, all from Michael's desktop (Central US) to the Render server over the public internet, on hosted main f24ea00 (T5 complete).
  - Veteran: sword, level 10, steel plate.
  - Hunter: bow, level 4, leather.
  - Novice: staff, level 1, linen.
  - Squire: sword, level 1, bronze. A headless Chromium on the hosted client, steered by an autopilot through the game's own commands. Its screen was captured.
- **How they got there:** the party took the village's ring together into a planned run. On floor 1 they followed the doorways to the rest room and fought every room that shut on the way. No cheats; every command was one a keyboard could send.
- **Command:** `npm run gate:party -- --server wss://hearthgate-8lrq.onrender.com --client https://hearthgate-client.onrender.com`

Ping (HUD): not shown by the slice's HUD
Corrections (HUD, after 5 minutes): not measured by this run (the lab measures them)
Session length: three runs of 23 to 45 s on floor 1, plus the village and the ring

| Run | Floor 1 (seed) | Rooms fought and cleared | Time | Combos (Shatter / Skewer / Detonate) | Damage share: Veteran / Hunter / Novice / Squire* | Downs |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 16 pieces (1698453946) | 1 of 1 | 37 s | 7 (6 / 1 / 0) | 18 / 22 / 31 / 28 % | 0 |
| 2 | 16 pieces (3638544713) | 2 of 2 | 45 s | 12 (7 / 3 / 2) | 20 / 24 / 26 / 31 % | 0 |
| 3 | 16 pieces (2102951595) | 1 of 1 | 23 s | 6 (5 / 1 / 0) | 15 / 26 / 25 / 34 % | 0 |

Gate questions
1. Does your own movement feel instant? (yes / mostly / no, and what felt late) — Not felt (no human). The browser player moved, fought and followed the party with no page errors.
2. Do hits land where they look like they land, for you and for the other player? — Not judged by eye. On the browser player's screen, hits, numbers and combo bursts drew on the enemies being struck (screenshots).
3. Did anything teleport, rubber-band, or freeze? When? — Nothing seen in the 30 screenshots. No disconnects.

The Phase 1 gate itself
- **A mixed-level party clears a generated floor:** yes, three runs of three on the hosted build. Levels 10, 4, 1 and 1 cleared floor 1 to its rest room and banked their finds.
- **The combo bonus is visible:** yes, 6 to 12 combos a run. Every player's HUD draws them with the burst and the chime: SHATTER! (staff freeze, then a sword finisher), SKEWER! (a sword stagger, then a charged arrow) and DETONATE! (volley marks, then a magic burst). The browser player's screenshots show the callouts.

Other notes
- **The low levels pull their weight.** The level-1s did as much damage as the level-10 veteran or more in every run. The veteran had the smallest share in all three, and the two level-1 sword users finished most of the combos. A style level adds little until talents are spent, and the bots spend none. "Nothing extra for mixed levels" holds on floor 1.
- **Floor 1 was easy.** Nobody went down in any run (the lowest was the veteran at 79 HP), so the downs, bleed-out and Revive Draughts were not exercised here; their unit tests and `test:net` cover them. The run plan gave this party a 16-piece floor with one or two fight rooms on the way.
- **Local runs while building it:** the stand-in ran about a dozen times against a local server. Three faults found in it were fixed: the party waiting on each other forever, a ranged bot walking into a wall back to the route, and the harness reading a portal's own goodbye as a kick. One run after the fixes stalled before its first fight, cause not found.
- **Screenshots:** sent to Michael in the session (a Shatter, a Detonate and a Skewer callout, a guard room fight, the rest room).

Decisions
- Gate: met by the stand-in (2026-10-27). Michael closed Phase 1 on it the same day: "I'm good to close it and move on!"

## 2026-10-27: T3, T4 and T4b gates (the village and portal, generated dungeons, the dungeon editor): Michael on the hosted build

Played on the hosted build after #71 and #72 merged (main b9811c5). Who else joined and over what connection was not said.
Ping (HUD): not recorded (the slice's HUD has no ping readout)
Corrections (HUD, after 5 minutes): not recorded
Session length: not recorded

Gate questions
1. Does your own movement feel instant? (yes / mostly / no, and what felt late) — Not answered one by one. Michael, in chat: "Playtest of T3, T4, and T4b is cleared - everything looks good for the most part."
2. Do hits land where they look like they land, for you and for the other player? — As above.
3. Did anything teleport, rubber-band, or freeze? When? — As above.

The steps' own gates (slice-transplant-plan.md)
- T3: village to dungeon and back, nobody stranded, the village belongs to the slice — passed.
- T4: five floors from five seeds, each a different shape with a climb or drop, none broken, readable, the minimap showing where you are — passed (his screenshots of the five, earlier the same day: "as expected").
- T4b: lay out a dungeon by hand and save one the portal can offer — passed ("creating a dungeon works great").

Other notes
- The editor makes one floor; going deeper from its rest room goes on into generated floors. Not wrong, he said, but a hand-built dungeon should be able to have several floors of its own, shown as tabs or similar. Taken up straight away (auto/local-t4-followups).
- The ability squares and the weapon chips overlapped at the bottom of the screen (his screenshot). A regression from T4b: the built game loaded the theme before the base styles. Fixed the same day (auto/local-t4-followups).

Decisions
- Gates: T3, T4 and T4b passed (2026-10-27). T5 (party rules and the Phase 1 gate) is next; its answers are in decisions.md.

## 2026-10-27: T1 gate (the combat slice on the server): Michael solo on the hosted build, and the lag lab against it for two players

Half 1: Michael, solo, side by side with the combat slice on his desktop, on the hosted build (main 9b6c0f2).
Ping (HUD): not recorded (the slice's HUD has no ping readout)
Corrections (HUD, after 5 minutes): not recorded (the slice's HUD has no counter)
Session length: not recorded

Gate questions
1. Does your own movement feel instant? (yes / mostly / no, and what felt late) — Not answered one by one. Michael, in chat: "Gameplay looks good."
2. Do hits land where they look like they land, for you and for the other player? — As above.
3. Did anything teleport, rubber-band, or freeze? When? — As above.

Half 2: the lag lab against the hosted build, two headless Chromium clients on Michael's desktop (Central US) to the Render server over the public internet, GPU rendering at 60 fps; no human. `npm run lab -- --server wss://hearthgate-8lrq.onrender.com --client https://hearthgate-client.onrender.com --seconds 300`, main's lab at 9b6c0f2.
Ping (HUD): not shown by the slice's HUD; inputs in flight averaged 79 ms (round trip plus the server's two-tick cushion)
Corrections (lab, 5 minutes): Alpha 350 over 2 cm (70 a minute); Bravo not driven
Session length: 5 min

Gate questions
1. Does your own movement feel instant? (yes / mostly / no, and what felt late) — Measured, not felt: 70 corrections a minute over 2 cm, eased over 120 ms. They come from Alpha's own swings (lunge and soft-target turn predicted against the last snapshot's enemy), which Michael chose to keep (decisions.md, 27 Oct, A).
2. Do hits land where they look like they land, for you and for the other player? — Not judged by this run (no human eyes). Alpha was downed 4 times and revived by Bravo.
3. Did anything teleport, rubber-band, or freeze? When? — No network snap: 0. The 12 the lab saw were all placements by the server itself (the gate bringing a straggler in, a restart). Bravo's view of Alpha held still 2.8 times a minute; Bravo drew Alpha 125 ms behind, 0.08 m mean gap.

Other notes
- The lab pair started 13 runs in 5 minutes and finished none: Bravo only stands and revives, so the two lose each run and restart it. This covers "no snap" over five minutes of fighting, not "two players through a whole run", which needs two people or a bot that fights.
- 0 page errors on either client.
- A second run the same day, with the lab's Bravo made to fight (it faces the nearest enemy, closes in and swings, and still revives; PR #68's lab against the hosted build): 5 minutes, 0 network snaps (7 placements), 54 corrections a minute over 2 cm, 0.6 holds a minute, 0 page errors. 8 runs started, none won: Bravo charges in and goes down, then Alpha. The bots cannot finish a run, so "two players through a whole run" needs two people.

Decisions
- Gate: passed on Michael's solo play (2026-10-27, "Feels good"). The two-player run and lag testing wait: he wants content first (decisions.md, 27 Oct).

## 2026-10-29: Michael solo on the hosted build (main 194321a, gate prep merged as #120), a shakedown before the Phase 2 gate

Filed by the producer from the local session's notes (`auto/local-playtest-fixes`: devlog 29 Oct, decisions.md "After the playtest of main 194321a"). Not the gate playtest: Michael's notes, not the three gate answers.
Ping (HUD): not recorded
Corrections (HUD, after 5 minutes): not recorded
Session length: not recorded

Gate questions (Phase 2)
1. Over three to five runs in one evening, did the loop hold you: did you want another run each time you got home? — Not answered.
2. Did the henchmen pull their weight without feeling like a friend: useful, but taking hits you would have dodged? — Not answered; he asked for henchmen who level, their level shown by their names.
3. Did anything break the evening: a lost item, a stuck portal, a village that forgot what you built, a crash? — Not answered one by one; the bugs below.

Other notes
- Equipping on a floor healed to full, and the potion key seemed not to work (it refused at full health without a word). Fixed on `auto/local-playtest-fixes`.
- Hit flashes turned enemies white. Fixed (`hitFeel.flashStrength` 0.25).
- Henchmen stuck on corners. Fixed (a stuck henchman is put beside its player).
- Keepers: F to talk, F again or hold F to build "feels very unclear, and there's a weird timing component." Backlog P11, keeper cards with buttons.
- Henchmen "should have a progression ... their level / tier listed next to their names." Backlog P12 (Fable).
- The party's frames want a head icon and more than health. Backlog P13.
- The village panel: a map on M instead. Backlog P14.
- Melee abilities "need to have invulnerability or highly reduced damage while they're being used ... especially the Whirlwind." Backlog C6 (Fable).
- Health did not grow with level. Built: +10 max health a level of the weapon in hand.

Decisions
- Keepers A, henchmen A, village map A, melee abilities A, health with level A then flat +10 (decisions.md, 29 Oct). The gate playtest is still to come.

## 2026-11-02: Phase 2 gate: Michael solo with three henchmen on the hosted build (main c03093d)

Michael's notes, given in chat to a local session (`auto/local-gate-playtest`) and filed by it. Played solo, through the hosted server, with three henchmen: story dungeons first, then Random runs up to Haunted on Nightmare.
Ping (HUD): not recorded
Corrections (HUD, after 5 minutes): not recorded
Session length: not recorded; several runs, story and Random

Gate questions (Phase 2)
1. Over three to five runs in one evening, did the loop hold you: did you want another run each time you got home? — Not answered in so many words. He kept going, and went to Haunted on Nightmare to find a challenge. "Dungeon styles and designs, while they work great procedurally, already are starting to feel a little dry and repetitive."
2. Did the henchmen pull their weight without feeling like a friend: useful, but taking hits you would have dodged? — More than their weight: "Henchmen are incredibly effective and useful, almost to a fault. If they remain as-is, there needs to be a harder path to unlocking them, or we just need to focus on expanding the enemy types and mechanics."
3. Did anything break the evening: a lost item, a stuck portal, a village that forgot what you built, a crash? — Nothing broke it, but one near-miss: "A skeleton fell between a wall when descending a staircase and was almost impossible to reach, which would have locked me in the dungeon." And some lag: "A bit laggy when a lot of enemies were present & using henchmen, but not horrific - just slightly delayed death animations and drop spawns after destroying boxes."

Other notes
- "Story mode gameplay feels very very easy, especially if you have henchmen." Haunted on Nightmare was the first thing that felt "even close to difficult" with three henchmen.
- "You can bully any single-target brute or boss with henchmen, because of how poise works & attack interrupting. The Warden basically never gets an attack off because we are all constantly raining down attacks on him. It was fun the first time, but gets lame quickly, as there's no real threat and you're just spamming attack."
- "Using D Pad in inventory menu doesn't work, it tries to tab between the different select menu tabs. Flipping between tabs there should be controlled by RB and LB on the controller."
- "We really need to add more styles, more dungeon features, more enemy types, everything."
- "Warden is great as a first boss, but we also at least need 1 unique boss for every story dungeon, and maybe a few mini bosses / special bosses."

Decisions
- **Gate: passed** (Michael, 2 Nov 2026, in chat): "Pass; bugs first." Phase 2 is closed. The skeleton in the wall and the D-pad come first, then E1, the Crypt roster.
- Bosses and Brutes get armour after a stagger; henchmen stay as strong but are harder to get; difficulty makes enemies hit harder (decisions.md, 2 Nov).

## 2026-11-15: Michael (host, home wifi in Chicago) and his friend Nick (his wifi in California) on the hosted build (main 836cf8e or near it)

Michael's notes, given in chat to a local session (`auto/local-playtest-nick`) and filed by it, his wording kept; the connections and his verdict on the link added on 28 Nov (`auto/local-remote-playtest`). Two people on two networks, half a continent apart, in one village and its runs, Nick on a fresh character. It is the first remote playtest with a friend: Phase 0's (Michael) item, dropped on 4 Oct for want of a friend on another network and stood in for by the lag lab, now done by people. Before it Nick was given gear by editing his browser save (a console snippet: Yew bow, crossbow, staff, wand and tome, 2,000 coin), since a fresh character has only the starter Ash bow and staff.
Ping (HUD): not recorded
Corrections (HUD, after 5 minutes): not recorded
Session length: not recorded
Connection types: host on home wifi in Chicago, friend on home wifi in California, both to the Render server

Gate questions (Phase 0's, the netcode: "two people on different networks fight together and both say it feels responsive"). Michael answered them as one, on 28 Nov: "It was pretty smooth with minimal issues."
1. Does your own movement feel instant? (yes / mostly / no, and what felt late) — Not answered one by one; "pretty smooth".
2. Do hits land where they look like they land, for you and for the other player? — Not answered one by one; "pretty smooth with minimal issues". Nothing about hits in his notes.
3. Did anything teleport, rubber-band, or freeze? When? — Not answered one by one; "minimal issues", none of them the netcode's in his notes (the issues he named were henchmen, drops, controls and graphics, below).

The builds-pass playtest too: Michael counted the evening as it on 15 Nov (Decisions, below).

Controls and settings
- "Space to jump and interact." (Space jumps today; F interacts.)
- "Shift for dodge instead of control." (Dodge on Ctrl and sprint on Shift were Michael's call after M4.)
- "Have bag be B." (Tab opens the hero screen.)
- "Esc and settings, retro CRT is better performance, but worse graphics - nick liked regular graphics but performance hit was noticeable."
- "For testing - to experience breadth of game, let me swap between attack styles quickly, even mid combat." (C3 holds a weapon change until the fight ends, `combo.swapInFight` false.)

Bugs and gaps
- "Henchmen follow the visiting player instead of me." Confirmed in code: a henchman keeps to the nearest standing player who is not a henchman (`HenchmanBrain`, `sim/henchman.ts`), never to the one who hired it.
- "Drops don't show for other players on server - can't share gear." As built: loot is each player's own (`spawnDrop`, `sim/drops.ts`, "Loot is each player's own"), and there is no way to hand an item over until Phase 3's trade. "Trading system?"

Design direction (Michael's notes; each needs a call before it is a spec)
- "One core concept - Idea of bossing drop loot makes killing that boss easier (i.e. spine from Scurrius, Yama drops something that is good against him)."
- "Boss idea - Boss has 2 different types of adds - one weak to mage, one to range, and boss is very tanky. Boss drops a shield that reduces blunt damage, drops a staff that reduces casting time, etc."
- "Also - bosses and boss mechanics should be designed first, and rest of gameplay fills in around that."
- "Design every boss as if you were doing 3 players - trio based game."
- "Early game bosses - any individual character should beat them. 2 characters, you should be able to crush."
- "Do you want people to specialize, or do you want people to switch? Give benefits to when people specialize."
- "Don't worry about healing - potions work, be strategic." "Maybe regen health out of combat, but slowly." "Heals can happen mid-combat, self-heals only." (Built today: the Druid's Bloom and Wild Growth and the Paladin's Bulwark and rank V twist heal allies; the rest room does not heal, Michael 31 Oct.)
- "Tank should be centered around damage reduction."
- "'Master Hand' boss inspired by Smash Bros." (A floating-hand boss in that spirit, not a copy of it.)
- "When designing bosses - color-coded based on attack types." (Telegraphs are coloured by kind today, E1a: red strike, orange heavy or unblockable, yellow projectile or charge; whether this means by damage type, melee, ranged and magic, is asked.)

Decisions
- Three questions raised in `decisions.md` (15 Nov): the controls, healing, and a boss-first pass before E1i. The henchman bug is under **Found in play**; the style-swap test switch and the graphics cost are in the current section of the backlog.
- **A on all three** (Michael, 15 Nov, in chat): dodge on Shift, sprint on Ctrl, Space interacts at a prompt, B for the bag, X for the next weapon; self-heals only with a slow regen out of a fight; a boss design pass (Fable) before E1i.
- **This counts as the builds-pass playtest** (Michael, 15 Nov, in chat), so the builder is no longer paused for it.
