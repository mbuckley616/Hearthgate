# Progression and stats, simple

Drafted by Claude (local) on 4 Dec 2026 from the 3 Dec playtest. **Approved by Michael on 4 Dec** (`decisions.md`, Answered): the note as written (A), **strict classes** (C: each class has its own weapons and cannot use the others'), and the ten specializations' best abilities as cards with the trees gone (A). This version, rewritten the same day, puts those answers in: the Classes section, the card list the note promised on approval, and a build cut with classes in it. Nothing here is built yet; it all waits for the parity hashes to be retired. Two questions the answers left open are under `## Pending` in `decisions.md`: a second hero of another class, and which classes a drop is for.

## What Michael asked

- "I'm starting to really dislike the talents and champion points system. I might prefer to have a more dumbed-down version that again is more akin to Kingdom Hearts."
- "I also think we should have Health, Magicka, and Stamina. Stamina should recover at a reasonable rate, like in Elden Ring. Magicka should recover a bit slower."
- "I think we can get rid of the whole 'rhythm' bar."
- "It feels too serious and math-heavy. I want it to be more streamlined and obvious. People playing a browser game are not going to want to get entrenched in a really intricate system."
- On 4 Dec, of classes: strict, each with its own weapons.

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
| Classes | None: any hero wears any weapon; armour of another kind costs damage (the mismatch rule) | `catalogue.ts` |

## The proposal in one paragraph

One hero, one class, one level. You pick your class when you make your hero: Knight, Sorceress, Rogue or Ranger, the four on the cover, each with its own weapons. Three bars you can read at a glance: Health (red), Magicka (blue), Stamina (green). Stamina pays for dodging, sprinting, heavy attacks and blocking, and comes back fast once you stop. Magicka pays for abilities and spells, and comes back slowly. Every level makes all three bars a little longer on its own; at set levels you learn something new, chosen from two or three cards with a picture and a line each, drawn from your class's list. That is the whole system. Gear stays as it is, limited to your class. The talent board, the specialization trees, champion points, Flow, Focus, combo mastery and runes go.

## Classes

Four classes, the cover's four (`docs/art/look/00` and `05`, `docs/style-guide.md`). A class is the set of weapons, off-hands and armour a hero may wear, the abilities it starts with and the cards it is offered. Underneath, the sim's three fighting styles stay as they are (sword, bow and staff: their chains, strings and projectiles); a class sits on top of them.

| Class | Weapons | Off-hands | Armour | Style underneath | Starts with (slots 1 and 2; slot 3 is the off-hand's own) |
| --- | --- | --- | --- | --- | --- |
| **Knight** (blue cape, white cross, kite shield) | sword, mace, axe; warhammer (two hands) | square shield, kiteshield | metal: full helm, chainbody, platebody, platelegs, plateskirt, gauntlets | sword | Charge, Whirlwind; the shield's Shield Bash |
| **Sorceress** (white hair, gold-and-white robe, burning staff) | staff (two hands); wand, sceptre | tome, focus orb | cloth: hat, robe top, robe skirt, gloves | staff | Frost Ring, Blink; the tome's Ward or the orb's Focus |
| **Ranger** (elf, green cloak, longbow) | shortbow, longbow (two hands); crossbow | buckler; arrows in the ammo slot | hide: coif, jerkin, chaps, vambraces | bow | Volley, Disengage; the buckler's Deflect |
| **Rogue** (crimson hood, dark leather, daggers) | daggers; throwing knives | parrying dagger (with daggers), hand crossbow (with knives) | hide, as the Ranger | daggers fight as the sword, knives as the bow | Shadowstep, Fan of Knives; the parrying dagger's Riposte or the hand crossbow's Quick Shot |

Every class wears boots of its own armour, and any cape, amulet and ring. The off-hand rule stands (an off-hand counts only beside a one-handed weapon of its kind).

- **Choosing.** A new hero picks a class on a class screen: the four side by side in their looks, each with its weapon and one line ("Knight: steel, shield and a charge that turns enemies on you"). The class is kept; whether a player may have a second hero of another class is asked in `decisions.md`.
- **The look follows the class.** Each class has its default figure and colours from the cover; gear drawn over it as today (`wardrobe.ts`). The Phase 4 character screen (race, hair; `decisions.md`, 1 Nov) builds on the class screen later.
- **What you cannot wear.** Another class's piece in your bag is drawn with a small crossed crest of its class and cannot be worn. The server refuses it in a loadout (`readLoadout`, as it refuses a talent board its XP could not have bought), so the rule is never the browser's alone. It can be sold, kept in Marta's stash, or, once henchmen wear gear (backlog, 4 Dec), given to a henchman of that class.
- **The mismatch rule goes.** It cost damage for armour of another kind than the weapon; with armour limited by class there is nothing left to mismatch. Limiting armour as well as weapons goes one step past Michael's answer (it said weapons), but the mismatch rule already pushed every hero into one kind of armour, so play barely changes and a rule goes.
- **Abilities belong to the class,** not the style: every ability a class learns works with every weapon it may hold. For three classes that is already so (each class's weapons share one style). The Rogue is the new work: Shadowstep and Fan of Knives, today the Rogue specialization's versions of Charge and Whirlwind, become abilities of their own that work with daggers and knives alike.
- **An old save** opens the class screen once, on its first load after the change, with a class already picked from its highest weapon level: sword to Knight, bow to Ranger, staff to Sorceress, and Rogue instead when its worn weapon is daggers or throwing knives. The player may keep it or pick another; the hero's one level is that highest weapon level either way. Gear that no longer fits stays in the bag and the stash.
- **Henchmen are a class each.** The Tavern's three hires become Garrick the Knight, Bryn the Ranger and Tamsin the Sorceress, and a fourth hire, a Rogue, joins them (a new name, the crimson hood, daggers). A henchman fights with its class's weapons and starting abilities, on the same three bars, and banks XP to its one level as now; a save's henchman XP by kit carries over (sword to the Knight, bow to the Ranger, staff to the Sorceress). A player may hire a henchman of their own class.
- **The store** stocks every class, as the village is shared: about half the shelves are the owner's class, the rest spread over the classes of the hired henchmen and the others. What you cannot wear shows its class's crest, and buying it is still allowed (for the stash or a henchman).
- **Drops** respect class: how is asked in `decisions.md` (A recommended: a gear drop is for a class in the party, players and henchmen, leaning to the dropping enemy's kind as Michael asked on 4 Dec; a drop for a class nobody has turns to coin).
- **A party** may be any mix, two players of one class included.

## The three bars

| Bar | Pays for | Comes back | Starts at | Grows |
| --- | --- | --- | --- | --- |
| **Health** (red) | Hits taken | Red potions; slow regen out of a fight (today's 1% a second after 5 s) | 100 | +10 a level (as today, but for the hero, not the weapon) |
| **Magicka** (blue) | Abilities, off-hand abilities, a staff's spells | About 5 a second, always; blue potions restore half | 100 | +5 a level |
| **Stamina** (green) | Dodge (25), sprint (about 15 a second), a heavy attack (20), a blocked hit (10, more for a heavy blow) | About 50 a second after 0.6 s without spending, so empty to full in about 2.5 s | 100 | +2 a level |

- **Empty stamina** means no dodge or sprint until a third has come back: the Elden Ring rule that stops a player rolling forever and makes a dodge a choice. Light attacks never cost stamina, so a player is never stuck unable to fight.
- **Abilities keep a short cooldown** (a few seconds, so one cannot be spammed) but their real limit is Magicka. Today's 8 to 15 s cooldowns come down.
- **The dodge's two charges go**; stamina replaces them.
- **Every class has all three bars.** A Knight's abilities cost Magicka as a Sorceress's do; the classes differ in what they spend it on, not in which bars they have.
- **Potions:** the belt holds red and blue. The HUD's action bar shows both, as the concept art does.
- **On screen:** the three bars stacked under each portrait, top left, as `docs/art/look/05` and every concept screen show them. A cost the bar cannot pay flashes the bar, with a sound.
- **Henchmen** have the same three bars, and their brains spend them the same way.
- All of it is plain sim state on `PlayerState`, stepped in `stepPlayer`, so prediction and the server agree as they do on cooldowns today.

## One level, and what a level gives

- **One level for the hero**, whatever weapon is in hand: XP from every fight goes to it (1 a point of damage, as now). The curve stays as today's up to 50 to start with; it is tuned when the towns note says how long each town takes.
- **Every level, automatically:** the three bars grow (the table above) and a light chime plays. No points to spend.
- **Set levels, a choice:** at levels 2, 4, 6, 8, 10 and every 5 after (13 choices to 50), a card screen offers two or three things to learn, each a picture, a name and one line, from your class's list and the shared one (below). Pick one; the others stay on offer at the next choice, so nothing is lost for good.
- **Abilities are equipped, not bought:** what you have learned sits in a list on the hero screen, and you put two on slots 1 and 2; slot 3 is your off-hand's own ability, as today (empty with a two-handed weapon). Changing them is free in the village and at a rest room (`slotsOpen` already decides where).
- **Nothing to read twice:** no percentages on cards, no ranks, no trees, no respec.

## The cards

Each class starts with its two abilities (the Classes table) and learns the rest from cards. A choice shows the cards new at that level first, then the oldest left over, three at most. Four kinds of card, marked on the card's corner:

- **Ability:** a new ability for the list, to put on slot 1 or 2.
- **Upgrade:** makes an ability you know better. It is offered only once you know that ability; until then it waits.
- **Passive:** always on.
- **Move:** a new way to get about.

An ability that changes your bolts (the Sorceress's Fire, Frost, Storm and Stone bolts) is an **attunement**: you may know several and wear one at a time, chosen in the Abilities tab where the slots change.

The "From" column is for the builder: where the card's effect is today. *New* marks the few with nothing behind them yet; each is small. Numbers in a card's effect come from today's tuning (a tree node's longer root, say) and are tuned in play, never shown.

### Shared by every class

| Level | Card | Kind | What it says | From |
| --- | --- | --- | --- | --- |
| 2 | **Full Chain** | Passive | Your weapon's chain of attacks gains its last, strongest step. | Each chain's last step, held back until this card |
| 6 | **Double Jump** | Move | Jump again in the air. | *New* (`jump`) |
| 10 | **Fleet** | Passive | You run faster. | The `fleet` talent |
| 15 | **Glide** | Move | Hold Jump in the air to glide. | *New*; waits for floors with height (the dungeon-scale note) |
| 20 | **Second Wind** | Passive | Once a fight, dodge even with no stamina left. | *New* |
| 30 | **Deep Belt** | Passive | Carry one more red and one more blue potion. | `Loadout.potions` |

### Knight

From the Paladin and the Spellblade.

| Level | Card | Kind | What it says | From |
| --- | --- | --- | --- | --- |
| 2 | **Shield Rush** | Ability | Charge into an enemy and it turns on you. | Paladin's Shield Rush |
| 4 | **Consecrate** | Ability | Spin, and leave a holy ring where friends inside take less harm. | Paladin's Consecrate |
| 4 | **Blazing Charge** | Ability | Charge, and leave a trail of fire behind you. | Spellblade's Blazing Charge (fire) |
| 6 | **Bulwark** | Passive | Your block holds against heavy blows. | Paladin's Bulwark |
| 8 | **Blade Storm** | Ability | Spin, and drag small enemies in to you. | Spellblade's Blade Storm |
| 8 | **Spectral Blades** | Passive | Your spins conjure two blades that circle you. | Spellblade's signature |
| 10 | **Mercy** | Passive | A perfectly timed block heals you. | Bulwark's heal on a perfect parry |
| 15 | **Shield Slam** | Upgrade | Shield Bash knocks down every enemy in front of you. | *New* |
| 20 | **Wide Rush** | Upgrade | Shield Rush turns every enemy near the one you hit. | Paladin tree, Wide Rush |
| 25 | **Hallowed Ground** | Upgrade | Consecrate's ring is wider and lasts longer. | Paladin tree, Hallowed Ground and Sanctuary |
| 25 | **Third Blade** | Upgrade | Your spins conjure a third blade. | Spellblade tree, Third Blade |
| 30 | **Lingering Flame** | Upgrade | Blazing Charge's trail is wider and burns longer. | Spellblade tree, Wide Wake and Lingering Flame |
| 35 | **Rallying Light** | Upgrade | A perfect block heals friends near you too. | Paladin tree, Rallying Light |
| 35 | **Eye of the Storm** | Upgrade | Blade Storm drags enemies in from further away. | Spellblade tree, Eye of the Storm |
| 40 | **Frost Charge** | Ability | Charge, and leave a trail of frost that chills. | Spellblade's Blazing Charge (frost) |
| 40 | **Long Grudge** | Upgrade | Enemies you turn on you stay turned longer. | Paladin tree, Long Grudge |
| 45 | **Oath of Mercy** | Upgrade | Your healing blocks heal twice as much. | Paladin tree, Oath of Mercy |
| 45 | **Keen Edges** | Upgrade | Your spinning blades hit harder. | Spellblade tree, Keen Edges |
| 50 | **Judgement** | Ability | Hallow the ground around you and turn every enemy on it to face you. | Paladin's Crescendo |
| 50 | **Blade Tempest** | Ability | Your blades strike everything around you at once, and the ground burns. | Spellblade's Crescendo |

### Sorceress

From the Warlock, the Druid, the Sorcerer and the Necromancer.

| Level | Card | Kind | What it says | From |
| --- | --- | --- | --- | --- |
| 2 | **Thorn Ring** | Ability | A ring of thorns that roots enemies where they stand. | Druid's Thorn Ring |
| 4 | **Curse Ring** | Ability | A ring that hexes; everyone hits hexed enemies harder. | Warlock's Curse Ring and Hex |
| 4 | **Grave Call** | Ability | Raise a skeleton to fight beside you. | Necromancer's Grave Call |
| 6 | **Fire Bolts** | Ability (attunement) | Your bolts burst in flame. | Sorcerer's Attunement (fire) |
| 8 | **Wild Growth** | Ability | Blink away and leave a grove that heals you while you stand in it. | Druid's Wild Growth |
| 8 | **Shadow Swap** | Ability | Trade places with the enemy you target. | Warlock's Shadow Swap |
| 10 | **Frost Bolts** | Ability (attunement) | Your bolts chill, then freeze. | Sorcerer's Attunement (frost) |
| 15 | **Bone Step** | Ability | Blink, and leave a skeleton where you stood. | Necromancer's Bone Step |
| 20 | **Bloom** | Passive | Your bolts heal you a little as they land. | Druid's Bloom |
| 25 | **Legion** | Upgrade | Your skeletons stay longer, and one more may stand at once. | Necromancer's Legion; tree, Long Dead and Restless Dead |
| 25 | **Leech** | Upgrade | Your hits on hexed enemies heal you. | Warlock's Hex drain; tree, Leech |
| 30 | **Fire Step** | Ability | Blink, and leave a trail of fire behind you. | Sorcerer's Elemental Step |
| 35 | **Storm Bolts** | Ability (attunement) | Your bolts knock enemies back and leap to the next one. | Sorcerer's Attunement (air) |
| 35 | **Strangling Thorns** | Upgrade | Thorn Ring holds longer. | Druid tree, Strangling Thorns |
| 40 | **Stone Bolts** | Ability (attunement) | Your bolts stagger. | Sorcerer's Attunement (earth) |
| 40 | **Corpse Burst** | Upgrade | Your skeletons burst in shadow as they fall. | Necromancer tree, Corpse Burst |
| 45 | **Lifespring** | Upgrade | Your groves are wider and heal faster. | Druid tree, Wide Grove and Lifespring |
| 45 | **Binding Swap** | Upgrade | Shadow Swap hexes the enemy you trade places with. | Warlock tree, Binding Swap |
| 50 | **Army of the Dead** | Ability | Raise a whole legion of skeletons around you. | Necromancer's Crescendo |
| 50 | **Cataclysm** | Ability | A burst of your bolts' element all around you. | Sorcerer's Crescendo |

### Ranger

From the Ranger and the Scout, with the Assassin's venom.

| Level | Card | Kind | What it says | From |
| --- | --- | --- | --- | --- |
| 2 | **Snare Trap** | Ability | Leap back and leave a trap where you stood. | Ranger's Snare Trap |
| 4 | **Bramble Rain** | Ability | A volley that seeds brambles that root. | Ranger's Bramble Rain |
| 4 | **Storm Volley** | Ability | A volley whose arrows chain lightning to one more enemy. | Scout's Storm Volley |
| 6 | **Thornshot** | Passive | Your charged shots root small enemies and slow big ones. | Ranger's Thornshot |
| 8 | **Gale Step** | Ability | Leap back twice in a row; the second is a full dodge. | Scout's Gale Step |
| 8 | **Marked** | Passive | Your shots mark enemies, and the whole party hits marked enemies harder. | Scout's Marked |
| 10 | **Venom Volley** | Ability | A volley that poisons; every arrow that lands adds to it. | Assassin's Venom Volley |
| 15 | **Iron Jaws** | Upgrade | Your snare holds longer, and two can wait at once. | Ranger tree, Iron Jaws and Twin Snares |
| 20 | **Deep Roots** | Upgrade | Thornshot roots longer. | Ranger tree, Deep Roots |
| 25 | **Thicket** | Upgrade | Bramble Rain's patch is wider and lasts longer. | Ranger tree, Thicket and Overgrowth |
| 25 | **Forked Lightning** | Upgrade | Storm Volley's lightning leaps further, to two more enemies. | Scout tree, Forked Lightning and Long Arc |
| 30 | **Exposed** | Upgrade | Party hits on your marks land harder still. | Scout tree, Exposed |
| 35 | **Tailwind** | Upgrade | Gale Step's second leap waits longer for you. | Scout tree, Tailwind |
| 35 | **Grasping Thorns** | Upgrade | Thornshot roots every enemy but a boss. | Ranger tree, Grasping Thorns |
| 40 | **Steady Guard** | Upgrade | Deflect holds a moment longer. | *New* |
| 40 | **Quick Draw** | Passive | Your charged shots are ready sooner. | *New* (the bow's charge time) |
| 45 | **Lingering Venom** | Upgrade | Your venom lasts longer and builds higher. | Assassin tree, Lingering Venom and Virulence |
| 45 | **Toxic Bite** | Upgrade | Your venom bites harder. | Assassin tree, Toxic Bite |
| 50 | **Wildwood** | Ability | Brambles burst from the ground all around you. | Ranger's Crescendo |
| 50 | **Stormcaller** | Ability | Mark every enemy near you at once. | Scout's Crescendo |

### Rogue

From the Rogue and the Assassin. Every card works with daggers and with throwing knives unless it names one.

| Level | Card | Kind | What it says | From |
| --- | --- | --- | --- | --- |
| 2 | **From the Shadows** | Passive | Dodge through an enemy and your next hit lands from behind, hard. | Rogue's From the shadows |
| 4 | **Smoke Bomb** | Ability | Drop smoke and vanish from sight for a moment. | Assassin's Smoke Bomb |
| 4 | **Venom Blades** | Passive | Your daggers and knives poison; every hit adds to it. | Assassin's venom |
| 6 | **Deadeye** | Passive | A knife thrown into an enemy's back always lands a critical hit. | Assassin's Deadeye |
| 8 | **Long Shadow** | Upgrade | Shadowstep reaches an enemy further away. | Rogue tree, Long Shadow |
| 8 | **Knife Storm** | Upgrade | Fan of Knives throws twice as many. | Rogue tree, Knife Storm |
| 10 | **Vanishing Step** | Upgrade | Shadowstep readies From the Shadows. | Rogue tree, Vanishing Step |
| 15 | **Thick Smoke** | Upgrade | Smoke Bomb hides you longer. | Assassin tree, Thick Smoke |
| 20 | **Patient Blade** | Upgrade | From the Shadows waits longer for your next hit. | Rogue tree, Patient Blade |
| 25 | **Honed Knives** | Upgrade | Fan of Knives hits twice as hard. | Rogue tree, Honed Knives |
| 25 | **Cold Eye** | Upgrade | Deadeye counts any knife that lands in an enemy's back half. | Assassin tree, Cold Eye |
| 30 | **Lingering Venom** | Upgrade | Your venom lasts longer and builds higher. | Assassin tree, Lingering Venom and Virulence |
| 35 | **Deep Cut** | Upgrade | From the Shadows hits far harder. | Rogue tree, Deep Cut |
| 35 | **Triple Shot** | Upgrade | Quick Shot fires three bolts. | *New* |
| 40 | **Toxic Bite** | Upgrade | Your venom bites harder. | Assassin tree, Toxic Bite |
| 40 | **Killing Blow** | Upgrade | Deadeye hits far harder. | Assassin tree, Killing Blow |
| 45 | **Quick Riposte** | Upgrade | Riposte comes back sooner. | *New* |
| 45 | **Smoke Step** | Upgrade | Smoke Bomb readies From the Shadows. | *New*, after the Assassin's Crescendo |
| 50 | **Thousand Cuts** | Ability | A storm of knives all around you, and your next hit lands from behind. | Rogue's Crescendo |
| 50 | **Vanish** | Passive | Every dodge leaves a puff of smoke that hides you for a moment. | Assassin's Crescendo |

Each class has 20 cards and the shared list 6, so a hero at 50 has made 13 choices out of 26: two heroes of one class can end up different, and a player who wants a card they passed by still meets it at the next choice.

## What becomes of today's systems

| Today | Becomes |
| --- | --- |
| Three weapon levels | One hero level. An old save keeps its highest weapon level. |
| Any weapon on any hero | Strict classes: a class's own weapons, off-hands and armour (the Classes section). |
| The mismatch rule | Gone; armour is limited by class. |
| Talent board | Gone. Its best few effects return as cards (`fleet` as Fleet). |
| Specializations (10) | Gone as choices, with their trees, their level-10 pick and their elements menu. Their best pieces are class cards (Michael, 4 Dec, A): the Paladin and Spellblade the Knight's, the Warlock, Druid, Sorcerer and Necromancer the Sorceress's, the Ranger and Scout the Ranger's (with the Assassin's venom), the Rogue and Assassin the Rogue's. The Crescendos, which fired on Flow, become level-50 abilities of their own. |
| Combo mastery | Gone; each chain's last step arrives as the Full Chain card. The combos themselves (Shatter, Skewer and the rest) stay as the fight's own. |
| Champion points and slots | Gone; points already earned are refunded as coin. |
| Flow, the rhythm bar | Gone (off since Session 301; the code goes with the parity hashes). |
| Focus | Gone. |
| Runes | Gone for now; gear sockets come back only if gear needs them. |
| Signature boss drops | Kept: Michael asked for bosses whose drops help against them. Each falls for a class in the party. |
| Gear, bag, materials | Kept as they are, worn by class. |
| Dodge charges | Replaced by stamina. |
| Ability cooldowns | Shortened; Magicka is the limit. |
| The Tavern's kits | Classes: three hires become Knight, Ranger and Sorceress, and a Rogue joins them. |
| Henchmen levels | One level each as now, the same three bars. |

## The screens

- **Class screen:** the four heroes side by side, as the cover stands them; each with its weapon and one line; keys, a pad, a click or a tap picks (rule 4). Opens for a new hero, and once for an old save.
- **HUD:** portraits with three bars top left (the party's too, each with its class's crest), the round map top right, the action bar bottom left: two abilities, the off-hand's, red and blue potions, each with its key and a Magicka cost shown as a blue pip when it cannot be paid. The level shows as a number on the portrait with a thin XP line under it.
- **Level up:** a short burst on the HUD; at a choice level, the card screen opens when the fight ends, never mid-fight.
- **Hero screen:** two tabs, Gear and Abilities. Gear marks what your class cannot wear. Abilities is the list of what you have learned with the slots at the top, and the bolt attunement for a Sorceress. No talent, specialization or champion tabs.

## The build cut

One line a builder session unless marked, each with its gate, in this order. Every one changes the fight on purpose, so each waits for the parity hashes to be retired (the first line). The same list is in `docs/backlog.md`.

1. **(Fable)** Retire the parity hashes (backlog). Gate: `npm run check` green with the determinism tests widened.
2. **Stamina:** the bar, dodge, sprint, heavy and block costs, the empty rule, regen; the dodge charges go. Gate: unit tests of each cost and the empty rule; a dodge spam test runs dry and recovers in 2.5 s.
3. **Magicka:** the bar, ability costs, regen, shorter cooldowns; blue potions on the belt and in drops. Gate: unit tests; an ability with too little Magicka is refused on both sides alike.
4. **The HUD's three bars** and the action bar, to the concept art. Gate: a screenshot at 1920x1080 and 390x844 beside `docs/art/look/03`.
5. **One hero level:** XP to the hero, the old save's highest weapon level kept, bar growth per level. Gate: an old save loads at its highest level; a level-up grows the bars.
6. **Classes:** the class on the save and the loadout, the class screen (new heroes, and once for an old save with its class picked as the Classes section says), the wear rule in `readLoadout` and on the hero screen, the class's look, the mismatch rule gone, the design doc's Loadout paragraph rewritten. Gate: a new hero picks a class; an old save with a staff worn opens the screen with the Sorceress picked and keeps its level; a Knight's loadout with a bow worn is refused by the server and the bow shows crossed in the bag.
7. **Class abilities:** abilities belong to the class, not the style; each class starts with its two (Knight Charge and Whirlwind, Sorceress Frost Ring and Blink, Ranger Volley and Disengage, Rogue Shadowstep and Fan of Knives), the Rogue's working with daggers and knives alike. Gate: each class's two fire with each of its weapons, the same on the server and in prediction (a determinism test with a Rogue switching daggers for knives between floors).
8. **Cards and the ability list:** the choice levels, the card screen, the four kinds (an upgrade waits for its ability), the Sorceress's attunements, the Abilities tab, slotting in the village and rest rooms; the cards as listed here, Glide left out until floors have height. Gate: reaching level 2 offers cards; a pick shows in the list and slots; an upgrade is never offered before its ability; an unpicked card comes back at the next choice.
9. **Removal:** the talent board, the specializations and their trees, champion points (refunded as coin), Flow, Focus, mastery and runes come out with their screens and saves. Gate: an old save with all of them loads clean, with the coin refunded.
10. **The store and drops by class:** the shelves weighted to the owner's class and the hired henchmen's, the crest on what you cannot wear, and drops as `decisions.md` answers (the question on drops and classes). Gate: a Knight alone with a hired Sorceress finds only Knight and Sorceress gear in drops over a scripted floor, and the store shows mostly Knight gear.
11. **Henchmen as classes, on the three bars:** the Tavern's four (a new Rogue hire), each fighting with its class's weapons and starting abilities, their brains spending stamina and Magicka; old saves' henchman XP carried to the class of its kit. Gate: the Tavern offers four classes; a henchman dodges and casts within its bars; a Rogue henchman fights with daggers.

Later, with the dungeon-scale note's floors at different heights: the Glide card. With the second-hero answer, if it is A: more than one hero on a save.

## Decided, and what is still open

Decided by Michael on 4 Dec (`decisions.md`, Answered): this note as written; strict classes; the specializations' best abilities as cards, the trees gone. Still open, under `## Pending` in `decisions.md`, each with A recommended:

1. A second hero of another class: several heroes on one save sharing the village and the stash (A), a class change for coin, or one hero for good.
2. Which classes a drop is for: a class in the party, leaning to the enemy's kind (A), the enemy's kind whatever the party, or the player's own class only.
