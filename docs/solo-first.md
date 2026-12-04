# Solo first, friends optional (draft for Michael's approval)

Drafted by Claude (local) on 4 Dec 2026 from the 3 Dec playtest. Nothing here is built, and nothing is a spec until `decisions.md` has Michael's answers to its three questions under `## Pending`: approve the note, the two rules it would change, and when a solo game becomes a party. CLAUDE.md's rules are unchanged until he answers.

## What Michael asked

- 3 Dec: "Maybe having it be more single-player oriented, with the OPTION to invite friends."
- 3 Dec: trade between players is scrapped with Phase 3 as planned (`decisions.md`, Answered).
- The same evening the hosted server dropped him mid-run twice: two docs pushes redeployed it (fixed in Session 293 with a build filter), and the free server still sleeps after 15 idle minutes and wakes in about a minute.

## Where it stands today

Every game, solo included, is a room on the Render server. The fight (`HostSession`, `shared/src/game/`) steps there at 60 Hz; the browser is the slice's joiner (`ClientSession`): it sends numbered commands, predicts its own hero, and draws everyone else 80 ms behind the server's clock. The village's rules (hires, the store, upgrades, Wren's menu) and the run's (purses, banks, which village a floor belongs to) live in the server's Colyseus rooms (`server/src/rooms/`, about 650 lines).

The hero, the bag, the stash and the village are already the browser's: three keys in localStorage (`Profile.ts`), sent in each hello and taken by the server on trust, checked only for shape and for a talent board the XP could not buy. So a solo player today depends on the server for everything they do and the server guards nothing they own.

## The proposal in one paragraph

A solo game runs its host in the player's own browser, in a Web Worker: the same `HostSession` and the same village and floor rules, lifted out of the server's rooms into `shared/` so the server and the worker run one copy of them. The page does not change how it plays: it stays a joiner, talking to the worker over a link that looks exactly like the server's, so prediction, the clock and the views are untouched and every player is still a joiner. The server is only for a party. Pressing Invite in your village moves it to the server (your hires and save go with it in the hello, as they do today) and gives you the code; while the server wakes you keep playing. Your hero and village stay in your browser's save, with a file you can export, because there is now nothing to guard: no item ever passes from one player's save to another's. The free server's sleep, its deploys and a poor connection no longer touch a solo player at all, and a solo game gains a real pause.

## Running the host in the browser

- **What moves.** `HostSession` and the sim already run anywhere (`shared/` is typed against the ES library alone). What does not is the room layer: `HostRoom`'s tick pump and hand-offs, `VillageRoom`'s hires, store, upgrades and portal choice, `FloorRoom`'s purses and banks. Their rules move to `shared/src/game/` as plain classes behind a small interface (make a room, hand the party to another, find the village a run came from); the server's Colyseus rooms and the worker become two thin adapters around them. One copy of the rules, two places to run it.
- **The worker.** `client/src/host/` runs those rooms in a Web Worker with its own 60 Hz pump, locked to wall time as the server's is. A portal's hand-off moves the party between rooms inside the worker: the village, each floor, home again, the run's purse and everyone's health carried as they are today. The worker never touches localStorage (a worker cannot); it sends the `village`, `banked` and other messages the server sends, and the page saves them as now.
- **The link.** `ServerLink`'s events (`joined`, `msg`, `closed`) get a second implementation, `WorkerLink`, over `postMessage`, carrying the same packed snapshots (`toWire`, `fromWire`) so the page reads one wire. `ClientSession` takes either link; it is otherwise unchanged.
- **Why a worker and not the page.** The slice hosted on the page's own thread. A worker keeps the fight's 1 to 2 ms a tick (10 ms at worst, in a crowd of 55) off the thread that draws, which matters on the GTX 1660 Super's frame budget, and a dedicated worker's timer keeps time when the tab is hidden, which the page's does not (the keep-alive worker in `Game.ts` exists for exactly that).
- **Why still a joiner.** Prediction against a host a millisecond away just always agrees, so it costs little and keeps one code path for solo and party alike: a fix to prediction is tested by both. On the worker link the drawing delay can fall from 80 ms toward one snapshot interval (33 ms) and the lag grace toward nothing, so enemies are drawn closer to true time and a dodge reads tighter than it does online. Those two numbers are tuned in play, not here.
- **A real pause.** The pump already runs at the debug slow motion's scale; solo, Esc sets it to 0 and the world stops. In a party Esc stays a menu over a running game.
- **Cheats** stay a dev build's alone, in the worker as on the server. A player can always edit their own save; that was true before and costs no one else anything.
- **Phones.** A phone steps the same sim more slowly. If the touch phase (Phase 5) finds a phone that cannot keep 60 Hz in a crowd, it plays solo on the server instead: the server stays able to host a room of one, as it does today, and a setting chooses.

## Items, trust and the two rules

Trade is gone, so no item ever leaves the save it was found in. That settles what the item ledger was for.

- **Rule 3 (the item ledger)** was written so trade could not duplicate an item: every item created, moved and destroyed in a database transaction on the server. With nothing passing between players there is nothing for it to guard, and keeping it would mean accounts and a database, the paid, always-on server this note exists to avoid. The proposal retires it for a smaller rule: *an item lives in one player's save and never moves to another's*. Henchmen's gear (backlog, 4 Dec) is inside one save, so it fits.
- **Rule 1 (the server is the only truth)** stays true in its point, that the page which draws never decides, and changes in its word: *the host is the only source of truth: the server's room for a party, a Web Worker in the player's own browser alone. The page sends numbered commands and draws snapshots, whichever host it talks to.* Nothing in prediction, the clock or the views starts deciding anything.
- **What a party trusts.** As today: each player's hero, bag and village come from their own browser and are checked for shape and for what their XP could have bought (`readLoadout`, and the class wear rule from the progression note). A friend who edits their save can make a shared run easier; they cannot put anything into yours, because what you pick up is rolled by the host and saved by your own browser. Among friends this is the risk Phase 1 already accepted (`slice-transplant-plan.md`), now accepted for good.
- **What would bring the server back as the truth:** anything where one player's save matters to another (trade, a leaderboard, a shared market). None is planned; any one of them reopens this section.

Both rule changes are asked in `decisions.md`, not made here. The design doc's Architecture paragraph ("a database persists characters, villages and the item ledger") and its Persistence paragraph are rewritten from the answer.

## Sleep, deploys and bad connections

- **Solo needs no server at all.** The client is a static site (Render's static sites are served from its CDN and never sleep), so a solo evening runs with the server asleep, mid-deploy, or with the network cable out. Neither of Michael's 3 Dec drops could happen.
- **A party still meets them.** The first friend's code may wait up to a minute for a sleeping server; Invite wakes it (a call to `/health`) while you go on playing in the worker, and moves your village only once it answers. A deploy mid-party still ends the party, but lands each player in their own village in their own browser at once, with no retrying for a server (Session 293's fallback, pointed at the worker instead).
- **If parties become the common case,** Render's paid instance (about $7 a month) ends the sleep; it is not needed for this note.

## How a solo game becomes a party

- **Invite in the village moves it at once.** A village has no fight to carry: what makes it is your save, your hires and your loadout, which your hello already brings, and `VillageRoom` already rebuilds a village from a hello (that is how hires survive a reload since Session 296). So Invite makes a server village from your save, hands you to it the way a portal hands you to a floor (a second's fade), and shows the code. Your hires come with you at their banked XP.
- **Invite during a run waits for the next ring.** The pause menu's Invite says "Your next ring opens to friends"; the deeper ring makes the next floor on the server (carrying the run's purse and everyone's health, as a hand-off does now), or the ring home makes your village there. A friend's code then lands them beside you. This is the design doc's "next safe point (village or a dungeon rest room)". A floor's fight is never moved mid-room: it could be (the state is plain JSON), but nothing asks for it yet.
- **Joining a friend** is unchanged: their code, their server room, your own hero and bag; at the end you go home to your own village in your browser.
- **Back to solo.** A village open to friends stays on the server until the last friend has gone and you next take a ring, or you reload, or the server goes away; then you are in your browser again, with whatever the party banked already in your save.
- **Towns** (`docs/towns.md`) fit as they are drawn: the world save is the browser's, a friend plays in your world, and a town's room is one more room kind the worker and the server both run.

## Saves

Today the browser keeps the hero (`hearthgate.profile.v2`), the champion points and the village. With solo first that save is the whole game, so it is worth guarding:

- **Ask the browser to keep it** (`navigator.storage.persist()`), so it is not cleared to make room. Browsers still clear site data when a player tells them to, and some clear a site left unvisited for long enough, which is what the exported file is for.
- **One tab hosts at a time.** Two tabs each running a worker on one save would write over each other; a second tab says "Hearthgate is open in another tab" with a button to take over (a Web Lock).
- **Export and import** a save file from the settings screen: one `.json` with the hero, the village and the stash, for a backup or another machine. Import replaces the save after a confirm.
- **Later, not now:** a run that survives a reload (the worker checkpoints the floor's plain state every few seconds) and saves in the cloud for playing on two machines, which needs accounts and a database and is a note of its own if Michael wants it.

## Tests and the lag lab

- **The rules get unit tests.** Lifted into `shared/`, the village's and the run's rules (hire caps, buy and sell, upgrades, purses, banks, hires kept) are tested in plain Node by `npm run check`, where today only `test:net`'s server runs reach them.
- **Solo is tested with the network off.** A Playwright test plays with the browser offline: Play, the village, a floor, a bank, the ring home, and the save written.
- **The two hosts agree.** One scripted party plays one seeded floor through the worker's rooms and through the server's, and the final states' hashes match. With one copy of the rules this guards the adapters, not the fight.
- **Invite is tested in `test:net`:** a worker village (its code run in Node over a fake link) invites, a bot joins by code, they clear a floor and come home, and the host's hires and banked lumber are in the save.
- **The lag lab** measures parties, as now; its rows and the critic's daily run are unchanged. The critic adds one solo run in the browser, offline, and its frame time, so the solo path is played every day too.
- **The parity hashes** are untouched: none of this changes the fight.

## The order of work

None of this changes the fight, so it does not wait on the parity hashes or the progression note's cut, and the builder's fight work runs beside it. It should land before the towns note's "towns as rooms" (its line 4), so town rooms are written once, in `shared/`. Each line is one card or one builder session unless marked.

1. **(Fable)** Lift the room rules into `shared/`: `HostRoom`, `VillageRoom` and `FloorRoom` become rules in `shared/src/game/` and thin Colyseus adapters in `server/`. No behaviour changes. A `FREEZE:` issue holds the builder off the rooms meanwhile. Gate: `check` and `test:net` green, the rules' new unit tests in `check`, and the lab's numbers within noise of the run before.
2. **(Fable)** The worker host and `WorkerLink`: solo Play runs in the worker, with the pause; `?host=server` keeps a solo game on the server for comparison and the tests; CLAUDE.md's rules and netcode section rewritten from Michael's answers in the same change. Gate: the offline Playwright run; the two-host hash test; the frame-cost test on the desktop no worse than the server's solo.
3. **(Fable)** Invite moves the game to the server: at once in the village, at the next ring in a run; waking the server while you play; back to the worker when the party is over. Gate: the `test:net` invite test; a hire and a bank survive the move both ways.
4. A party's server going away lands each player in their own village in the browser at once, with a line that says so. Gate: `tests/server-restart.ts` shows the worker village with no retry.
5. Saves: `persist()`, one tab at a time, export and import. Gate: an e2e test exports, clears storage, imports, and finds the same hero, bag and village.
6. **(Michael)** The gate: a solo evening on the hosted build with the server asleep (or the network off), then a friend, or the lab's bot, invited from the village and taken through a run. Asked: did solo ever stall or drop; did inviting feel like one step; did anything go missing on the way to the party or back.

The honest cost: three deep-work cards (the lift is the biggest, as it touches every room the builder has been adding to since T3), two builder sessions and an evening's playtest. What it does not touch: the sim, prediction, the clock, snapshots, the views.

## Open questions (in `decisions.md`)

1. Approve this note? (A as written, B with changes, C rework.)
2. Rules 1 and 3: rule 1 names the browser's worker as a solo game's host and rule 3 retires for "an item never moves between saves" (A); or rule 1 changes and the ledger is kept for later (B); or both stand and the server stays for solo, paid to stay awake (C).
3. When a solo game becomes a party: in the village at once and at the next ring in a run (A); only in the village (B); anywhere, mid-fight (C).
