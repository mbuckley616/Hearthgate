# Jump-ins and clips

Drafted by Claude (chat) on 5 Dec 2026 from Michael's words the same day. His approval of the pull request that adds this file is his word on it; until then it is a proposal.

## Why

Michael works full time and tests in what is left. Asked what stops him playtesting (chat, 5 Dec 2026):

> "Honestly if we can add 'jump-in' links that would be HUGE. That is my biggest pain point by far. And recordings to react to would be incredible as well. […] It's just the tedium of grinding to get to certain areas in each game to even begin testing them. If I can immediately test them, this pain point vanishes."

On 3 Dec he could not reach some of the bosses at all. So: nobody asks Michael to play through the game to judge one thing. Every request for his eyes carries a link that puts him in that moment, and where it helps, a short clip he can watch on his phone.

## A jump point

A jump point is a named, saved setup that puts a player in one moment of the game within about fifteen seconds of opening a link on the hosted build:

`https://hearthgate-client.onrender.com/?jump=<id>`

`?jump` with no id shows the list, one line each, as buttons.

A jump point says: the room (the village, a floor of a story dungeon or a generated one by type and seed, a boss's hall, the arena), where in it the party stands, the hero (class or style, level, worn gear, abilities, potions), the company (which henchmen, at what level), the village's tiers when it is the village, and optionally a `demo`: a few seconds of scripted input for the clip (walk here, fight this).

Rules:
1. **The server builds it from the id alone.** The browser sends the id as a room create option; the presets live in `shared/` (one table, `JUMPS`, an entry a few lines long) and the server makes the room, the floor, the heroes' loadouts and the henchmen from the preset. The browser decides nothing, so architecture rule 1 stands. It extends what `?floor`, `?dungeon&play` and `?floor&hand=` already do and adds no netcode.
2. **It never touches the real save.** A jump runs on a throwaway profile and village under their own storage keys. Nothing a jump earns, loses or banks reaches the player's own hero, bag, stash or village, and closing the tab leaves the real save exactly as it was.
3. **It opens ready to play.** No title, no village walk, no tutorial lines. A small banner at the top for about six seconds: the jump's name, the build, and the question being asked. One key restarts the jump.
4. **It starts the same way every time.** A fixed seed, so two looks see the same room and a clip matches its link.
5. **It works on the hosted build.** The link is what Michael taps; a jump that only works in a dev build does not count.
6. **One test boots them all.** A check in `test:net` opens every id in `JUMPS` and confirms it reaches play with no page error. Basic, not bulletproof.

## The first jump points

`village-new` (a fresh hero at the gate), `village-built` (tiers raised, hires in the Tavern), `crypt-first-room` (a level 1 hero at the first fight), `crypt-crowd` (a full room with three henchmen: the heavy case), `rest-room`, `warden`, `grubnose`, `gravehand` (each boss's hall, the party at the level its dungeon expects), `warrens-cave`, `chasm-hall`, `ember-lake`, `nave`. Then one for whatever each new session builds (below).

## The standing rule for every session

A session whose devlog entry leaves something only a person can judge (its **Next** list, a "desktop look", a feel question) names the jump point for it, adding one when none fits: `jump: gravehand`. A request for Michael's eyes without a jump id is not finished, unless the thing cannot be jumped to, and then the entry says why. This starts once the mechanism is on main.

A jump link shows `main`. Work Michael is asked to look at has to be on `main` first.

## The playtest list (the producer)

Playtests are their own list, apart from decisions (Michael, chat, 5 Dec: "Could we also have a tab logging needed playtests in the control rooms … I want to differentiate it from the 'decisions' lists a bit."). The control room's **Playtests** tab shows the collection `jumpins`, one document a playtest, never a `decisions` card:

`{title, question, jump, jump_url, clip_url, refs, status: needed|played|dropped, asked, batch, answer: {key: good|off|broken, note, at}, frames: {median, worst}, rank, filed_at, filed_to, slack_ts}`

- `title`: what to look at, in a few plain words. `question`: one sentence a player can answer after two minutes ("Does the Gravehand's grab give you time to dodge?").
- `jump` and `jump_url`: the jump id and its hosted link. `clip_url`: the clip, when one exists. `refs`: the sessions it covers.
- The tab lists what is `needed` first, each with **Jump in** and **Clip** buttons, three answers (good, off, broken) and a note box; under it, the log of what was `played`, newest first, with his answer.

Once a week, for the first run after 08:00 Central on Saturday, the producer adds a batch of at most five: the changes since the last batch that most alter how the game plays or looks, not the newest. The batch is one Slack message listing them with their links, not one message each; he may answer there or on the tab. An answer of off or broken is filed as his note in the backlog in his words; good closes the item's wait for eyes. Playtests are not decisions and not stalls: they are not counted among the decisions waiting on him, never nudged and never raised as blockers, and one still `needed` when the next batch goes out is set `dropped` (its item still waits for eyes). A merge card that waits for his look carries a jump link the same way. When the producer has filed an answer it sets `filed_at` and `filed_to` (where it went), which ends the page's Undo. The tab has been on the control room's page since 5 Dec 2026; it shows whatever is in `jumpins`.

## The one-time backfill (Michael, 5 Dec 2026)

Michael (chat, 5 Dec 2026), asked whether what was already waiting would reach the list: "Do a one time backfill, all at once please." The weekly batch only looks forward, so the producer sweeps once what is already waiting for his eyes and puts all of it on the Playtests tab at once, in the tab's **Backlog** section, apart from the week's five.

- **What is swept:** the backlog items marked **(Michael)** or **(local)** that ask for a look or a feel; the bosses and halls Michael did not reach on 3 Dec; and the feel questions left in the **Next** lists of the devlog since Session 293.
- **One playtest a thing, not a session.** Fold every entry about the same place, fight, screen or creature into one playtest; leave out anything since replaced, removed or already answered by him; leave out what a person cannot judge in a few minutes from a link.
- **Each is a `jumpins` document** like any other, with `batch: "backfill"`, `status: "needed"`, and `rank` (1 first): the order he should take them in, what most changes how the game plays or looks first. `refs` names the sessions and backlog lines it covers. `jump` is the id it needs; `jump_url` stays empty until that jump point is on main, and the tab says so.
- **It never crowds the week.** Backfill playtests are not part of the Saturday five, are never nudged and are never dropped when a new batch goes out. They leave the Backlog only when he answers them or the thing they ask about is gone (then `dropped`).
- **Clips:** the desktop runner records them in rank order as it has time, the first ten before the rest.
- **Done once.** When the sweep is written, the producer adds a line under this section, `Done: <date>, <N> playtests`, and never sweeps again; after that, new work reaches the list only through the weekly batch.

Done: 5 Dec 2026, 18 playtests (the producer). Ranked: the Gravehand, Grubnose, the Mason, the Hollow King, bigger Crypt rooms, Ctrl dodge windowed, the Warden, the built village at dusk, the four heroes side by side, the new Crypt residents, the Warrens against the Crypt, finding your way in a new village, hiring and dressing a companion, the nave, the chasm hall, the rest room's rings, loot rates, the ember lake. Fourteen use the first twelve ids; four need new ones for the builder: `mason` (the Ossuary Mason's hall), `hollow-king` (the Hollow King's hall), `party-four` (the square with the hero and three hires, one of each class look), `crypt-residents` (a Crypt room with a ghoul, a cultist and a grave-rat swarm). Left out: desktop screenshot and frame-cost chores, crowd lag (not measured yet), duo and trio boss checks (need a second person), notes on things not built, and anything Michael has answered.

## Clips (the desktop runner)

With each batch the producer queues one desktop-runner to-do, "Record this week's clips", listing the jump ids. On Michael's PC, with its real GPU, the runner opens each link in a headed browser, plays the jump's `demo` (or stands and fights with the test bot when it has none), and records 45 to 60 seconds at 1280 x 720 as an mp4. It notes the median frame rate and the worst frame of the recording on the card, uploads the clip to the batch's Slack thread, and sets the card's `Clip` link. Clips never go in the repository. A clip it cannot record comes back on the to-do with the reason, and the batch goes out with links alone.
