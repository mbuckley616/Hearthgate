# Progression and stats, simple (draft for Michael's approval)

Drafted by Claude (local) on 4 Dec 2026 from the 3 Dec playtest. Nothing here is built, and nothing is a spec until `decisions.md` has Michael's answer to "The progression note: approve it?". The questions it could not settle alone are under `## Pending` there.

## What Michael asked

- "I'm starting to really dislike the talents and champion points system. I might prefer to have a more dumbed-down version that again is more akin to Kingdom Hearts."
- "I also think we should have Health, Magicka, and Stamina. Stamina should recover at a reasonable rate, like in Elden Ring. Magicka should recover a bit slower."
- "I think we can get rid of the whole 'rhythm' bar."
- "It feels too serious and math-heavy. I want it to be more streamlined and obvious. People playing a browser game are not going to want to get entrenched in a really intricate system."

## What a new player meets today

In the first hour: about 14 numbers or currencies (three weapon levels and their XP, health, dodge charges, potions, draughts, three cooldowns, the Flow tier, Focus, talent points, coin, lumber and stone) and a hero screen whose Talents tab alone shows over 100 lines of text. Behind it:

| System | What it is | Size |
| --- | --- | --- |
| Weapon levels | A level each for sword, bow and staff, to 50; +10 health a level for the weapon in hand | `progression`, `gear.ts` |
| Talent board | 12 talents per weapon, 49 ranks, rows at 10 to 50 | `talents.ts` |
| Specializations | 10 (Paladin to Necromancer), one per weapon from level 10, each with a tree and a capstone | `specs.ts`, 1,718 lines |
| Combo mastery | 5 combos ranked I to V | `mastery.ts` |
| Champion points | Past 50: 9 ranked perks, 9 slotted perks, 4 slots, respec for coin | `champion.ts` |
| Flow | The rhythm bar: on-beat hits fill it, tiers speed attacks | `flow.ts` |
| Focus | +3% a floor in one weapon, lost on a swap | `focus.ts` |
| Runes | 6 runes, sockets on weapons | `runes.ts` |
| Abilities | Two a weapon and one for the off-hand, cooldowns only; no resource is spent anywhere | `tuning.abilities` |
| Dodge | 2 charges, each back in 1.2 s | `dodge.charges` |

## The proposal in one paragraph

One hero, one level. Three bars you can read at a glance: Health (red), Magicka (blue), Stamina (green). Stamina pays for dodging, sprinting, heavy attacks and blocking, and comes back fast once you stop. Magicka pays for abilities and spells, and comes back slowly. Every level makes all three bars a little longer on its own; at set levels you learn something new, chosen from two or three cards with a picture and a line each. That is the whole system. Gear stays as it is. The talent board, champion points, Flow, Focus, combo mastery and runes go.

## The three bars

| Bar | Pays for | Comes back | Starts at | Grows |
| --- | --- | --- | --- | --- |
| **Health** (red) | Hits taken | Red potions; slow regen out of a fight (today's 1% a second after 5 s) | 100 | +10 a level (as today, but for the hero, not the weapon) |
| **Magicka** (blue) | Weapon abilities, off-hand abilities, a staff's spells | About 5 a second, always; blue potions restore half | 100 | +5 a level |
| **Stamina** (green) | Dodge (25), sprint (about 15 a second), a heavy attack (20), a blocked hit (10, more for a heavy blow) | About 50 a second after 0.6 s without spending, so empty to full in about 2.5 s | 100 | +2 a level |

- **Empty stamina** means no dodge or sprint until a third has come back: the Elden Ring rule that stops a player rolling forever and makes a dodge a choice. Light attacks never cost stamina, so a player is never stuck unable to fight.
- **Abilities keep a short cooldown** (a few seconds, so one cannot be spammed) but their real limit is Magicka. Today's 8 to 15 s cooldowns come down.
- **The dodge's two charges go**; stamina replaces them.
- **Potions:** the belt holds red and blue. The HUD's action bar shows both, as the concept art does.
- **On screen:** the three bars stacked under each portrait, top left, as `docs/art/look/05` and every concept screen show them. A cost the bar cannot pay flashes the bar, with a sound.
- **Henchmen** have the same three bars, and their brains spend them the same way.
- All of it is plain sim state on `PlayerState`, stepped in `stepPlayer`, so prediction and the server agree as they do on cooldowns today.

## One level, and what a level gives

- **One level for the hero**, whatever weapon is in hand: XP from every fight goes to it (1 a point of damage, as now). The curve stays as today's up to 50 to start with; it is tuned when the towns note says how long each town takes.
- **Every level, automatically:** the three bars grow (the table above) and a light chime plays. No points to spend.
- **Set levels, a choice:** at levels 2, 4, 6, 8, 10 and every 5 after, a card screen offers two or three things to learn, each a picture, a name and one line ("Glide: hold Jump in the air to glide"; "Second Wind: a dodge with empty stamina, once a fight"; "Frost Ring: your staff's ring Chills"). Pick one; the others stay on offer at the next choice, so nothing is lost for good. What is on the cards (new abilities, a weapon's next combo step, traversal such as the double jump and glide, a few passives) is listed when the note is approved.
- **Abilities are equipped, not bought:** what you have learned sits in a list on the hero screen, and you put two on your weapon's slots and one on the off-hand's. Changing them is free in the village and at a rest room (`slotsOpen` already decides where).
- **Nothing to read twice:** no percentages on cards, no ranks, no trees, no respec.

## What becomes of today's systems

| Today | Becomes |
| --- | --- |
| Three weapon levels | One hero level. An old save keeps its highest weapon level. |
| Talent board | Gone. Its best few effects return as cards (for example the +move speed of `fleet` as a "Fleet" card). |
| Specializations (10) | Asked in `decisions.md` (A recommended: folded into classes, or their best abilities become cards). |
| Combo mastery | Gone; a weapon's combo steps arrive as cards. |
| Champion points and slots | Gone; points already earned are refunded as coin. |
| Flow, the rhythm bar | Gone (the builder turns it off now; the code goes with the parity hashes). |
| Focus | Gone. |
| Runes | Gone for now; gear sockets come back only if gear needs them. |
| Signature boss drops | Kept: Michael asked for bosses whose drops help against them. |
| Gear, bag, materials | Kept as they are. |
| Dodge charges | Replaced by stamina. |
| Ability cooldowns | Shortened; Magicka is the limit. |
| Henchmen levels | One level each as now, the same three bars. |

## The screens

- **HUD:** portraits with three bars top left (the party's too), the round map top right, the action bar bottom left: two weapon abilities, the off-hand, red and blue potions, each with its key and a Magicka cost shown as a blue pip when it cannot be paid. The level shows as a number on the portrait with a thin XP line under it.
- **Level up:** a short burst on the HUD; at a choice level, the card screen opens when the fight ends, never mid-fight.
- **Hero screen:** two tabs, Gear and Abilities. Abilities is the list of what you have learned with three slots at the top. No talent or champion tabs.

## The build cut (after approval)

One line a builder session unless marked, each with its gate. Every one changes the fight on purpose, so each waits for the parity hashes to be retired (the first line).

1. **(Fable)** Retire the parity hashes (backlog). Gate: `npm run check` green with the determinism tests widened.
2. **Stamina:** the bar, dodge, sprint, heavy and block costs, the empty rule, regen; the dodge charges go. Gate: unit tests of each cost and the empty rule; a dodge spam test runs dry and recovers in 2.5 s.
3. **Magicka:** the bar, ability costs, regen, shorter cooldowns; blue potions on the belt and in drops. Gate: unit tests; an ability with too little Magicka is refused on both sides alike.
4. **The HUD's three bars** and the action bar, to the concept art. Gate: a screenshot at 1920x1080 and 390x844 beside `docs/art/look/03`.
5. **One hero level:** XP to the hero, the old save's highest weapon level kept, bar growth per level. Gate: an old save loads at its highest level; a level-up grows the bars.
6. **Cards and the ability list:** the choice levels, the card screen, the Abilities tab, slotting in the village and rest rooms. Gate: reaching level 2 offers cards; a pick shows in the list and slots.
7. **Removal:** the talent board, champion points (refunded as coin), Flow, Focus, mastery and runes come out with their screens and saves. Gate: an old save with all of them loads clean, with the coin refunded.
8. **Henchmen** on the three bars. Gate: a henchman dodges and casts within its bars.

## Open questions (in `decisions.md`)

1. Approve this note? (A as written, B with changes, C rework.)
2. Classes: the concept art shows a knight, a sorceress, a rogue and a ranger as a party, and the style board says "classes". Today any hero uses any weapon.
3. What happens to the ten specializations.
