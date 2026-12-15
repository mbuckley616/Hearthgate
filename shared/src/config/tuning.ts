/**
 * Every tuning value in the game lives here (see CLAUDE.md). The debug panel
 * edits this object live; use its "Copy tuning" button and paste the result
 * back here to keep values you like.
 *
 * Units: metres, seconds (ms where the name says so), degrees for angles.
 */
export const tuning = {
  sim: {
    /** Fixed simulation rate. */
    tickRate: 60,
    /**
     * Max sim steps per rendered frame before we drop time (avoids spiral of death). Half a second, as
     * the server catches up: the server ticks on wall time, so a slow page that dropped a long frame's
     * ticks sent fewer commands than it ticked and was corrected for the held buttons it stood in with.
     */
    maxStepsPerFrame: 30,
  },

  movement: {
    walkSpeed: 2.0,
    runSpeed: 5.5,
    /** Hold Shift / left stick click. */
    sprintSpeed: 8.0,
    /** Stick tilt (0..1) above which the hero runs instead of walks. */
    runThreshold: 0.6,
    acceleration: 40,
    deceleration: 30,
    /** How fast the hero turns to face the move direction. */
    turnRateDeg: 900,
    /**
     * Strafe movement: the hero always faces where the camera looks; S backpedals
     * and A/D sidestep instead of turning (Michael's call). Off = turn to run.
     */
    faceCamera: true,
    /** How fast the body follows the camera's facing. */
    faceTurnRateDeg: 1080,
    /** Speed multipliers relative to running forward. */
    strafeSpeedFrac: 0.9,
    backpedalSpeedFrac: 0.72,
    /** Collision radius of the hero in the XZ plane. */
    radius: 0.4,
    /** Collision height of the hero. */
    height: 1.8,
  },

  /** Placeholder dodge; M1 revisits timing alongside the combo. */
  dodge: {
    durationMs: 420,
    distance: 4.0,
    /** 0 = linear, higher = more front-loaded burst that eases out. */
    easeOutPower: 2.0,
    /** Invulnerability window from dodge start (not used until enemies exist). */
    iframesMs: 300,
    /** Min time between dodges, whatever stamina is left. */
    minGapMs: 80,
    /** Michael's call: a dodge interrupts an attack at any point (the brief only allows it in recovery). */
    cancelsAttacks: true,
    /** Dodge with no direction held: a hop backward, this fraction of the roll's distance. */
    backstepDistanceFrac: 0.7,
    /**
     * From this point the roll's slow tail can be cut short: moving, attacking,
     * an ability, guard, jump or another dodge ends it at once (Michael: no
     * dodge recovery). Attacks and Q/E pressed earlier in the roll are kept and fire here.
     * 240 in the slice; 170 since D9 (Michael 28 Oct: recovery too long).
     */
    cancelAfterMs: 170,
    /** Second wind and Light step bring cancelAfterMs down (D9), never below this. */
    cancelFloorMs: 110,
  },

  /**
   * Guard (not in the brief; added at Michael's request after M4). Hold right
   * click / LT to guard. Raising it opens a short parry window: a hit in that
   * window is parried (no damage, the attacker is staggered, enemy arrows fly
   * back). After that, light hits from the front are blocked down to chip
   * damage and heavy hits break the guard.
   */
  guard: {
    /** Movement while guarding, as a fraction of run speed. */
    moveSpeedFrac: 0.45,
    /** Hits from within this arc in front are blocked or parried. */
    arcDeg: 160,
    parryWindowMs: 200,
    /** Raising the guard again sooner than this after the last raise gives no parry window (stops mashing). A parry resets it. */
    parryRearmMs: 600,
    /** Light hits blocked: this fraction of the damage gets through. */
    blockDamageFrac: 0.15,
    /** Heavy hits blocked (not parried): this fraction gets through and the guard breaks. */
    heavyBlockDamageFrac: 0.5,
    guardBreakMs: 650,
    /** Small shove from a blocked light hit. */
    blockPushM: 0.35,
    /** Freeze on both sides of a parry. */
    parryHitstopMs: 140,
    /** Poise damage a parry deals to the Warden (everything else is staggered outright). */
    parryWardenPoise: 6,
    /** Parried enemy arrows fly back with this damage multiplier. */
    reflectDamageMult: 2,
    /** Guard can be raised in the middle of an attack (like the dodge). */
    cancelsAttacks: true,
    /**
     * B8, the tank's stance (Michael, 17 Nov, A; `docs/bosses.md` 1.6): with a shield or a buckler in
     * the off-hand the guard is the stance. It walks at `stanceMoveFrac` of run speed, and a heavy it
     * meets is not a break: `stanceHeavyDamageFrac` gets through and it pushes the hero back
     * `stancePushM`, guard still up. No new key.
     */
    stanceMoveFrac: 0.5,
    stanceHeavyDamageFrac: 0.5,
    stancePushM: 1.2,
  },

  /**
   * Stamina (`docs/progression.md`, "The three bars"; Michael's A, 4 Dec): the green bar that pays for
   * the dodge, sprint, a heavy and a blocked hit, and comes back fast once nothing is spent. It replaced
   * the dodge's two charges. Light attacks never cost, so a hero is never stuck unable to fight.
   */
  stamina: {
    max: 100,
    dodgeCost: 25,
    /** Spent each second of a sprint that is moving. */
    sprintPerS: 15,
    /** Spent as a held attack turns into the heavy. */
    heavyCost: 20,
    blockCost: 10,
    /** A heavy blow taken on the guard. */
    blockHeavyCost: 20,
    regenPerS: 50,
    /** Regen waits this long after the last spend. */
    regenDelayMs: 600,
    /** Emptied, no dodge, sprint or heavy until this fraction of the bar is back (the Elden Ring rule). */
    emptyRecoverFrac: 1 / 3,
  },

  /**
   * Magicka (`docs/progression.md`, "The three bars"): the blue bar every ability, the off-hand's too,
   * spends as it starts. It comes back slowly and always; the abilities' cooldowns came down to a few
   * seconds with it (`abilities.*CooldownMs`), so the bar is their real limit. `<ability>Cost` each.
   */
  magicka: {
    max: 100,
    regenPerS: 5,
    chargeCost: 25,
    whirlwindCost: 35,
    volleyCost: 30,
    disengageCost: 20,
    frostRingCost: 35,
    blinkCost: 20,
    bashCost: 15,
    wardCost: 25,
    deflectCost: 10,
    riposteCost: 10,
    focusCost: 30,
    shadowstepCost: 25,
    fanOfKnivesCost: 35,
    quickShotCost: 10,
  },

  /** Not in the brief's control table; added at Michael's request after M0. */
  jump: {
    /** Apex height of a standing jump. */
    height: 1.0,
    gravity: 24,
    /** Fraction of ground acceleration available in the air. */
    airControl: 0.45,
    /**
     * M1 (Michael, 30 Oct: A): a jump clears low attacks (the Warden's sweep, slam and far slam, the
     * Brute's slam) while the hero's feet are this high over the attack's ground when the hit lands.
     * No i-frames: an arrow or a slash still hits a jumper, so the roll stays the dodge. A 1 m jump is
     * above 0.5 m for about 0.4 s of its 0.58 s in the air.
     */
    clearHeight: 0.5,
    /**
     * Dungeon scale 7, the Double Jump card (level 6): Jump pressed in the air jumps again, once a
     * time off the ground, rising this far from where it is pressed (about 2 m over the floor at the
     * first jump's apex, 6 m across at a run). Only a hero who learned the card; the way through a
     * floor never needs it (`docs/dungeon-scale.md`, "The level rule").
     */
    airJumpHeight: 1.0,
    /** How many jumps in the air a Double Jump allows before landing. */
    airJumps: 1,
    /**
     * Dungeon scale 8, the Glide card (level 15): Jump held while falling slows the fall to this
     * (m/s), steered with `glideControl` of the ground's grip, about 7 m across from a 2.4 m gallery
     * at a run. It costs `glideStaminaPerS` as sprinting does, so it ends; no attacks while gliding.
     */
    glideFallSpeed: 2,
    glideControl: 0.8,
    glideStaminaPerS: 12,
  },

  /**
   * Height inside a room (dungeon scale 5; Michael, 4 Dec, A: "What a fall costs"). A hero whose feet
   * drop this far below where they left the ground has fallen: put back there, with a moment of
   * invulnerability, and charged a share of their health (a henchman is only put back). An enemy
   * knocked over a drop this deep is gone. Less than this is a step down, a ledge jumped from.
   */
  height: {
    fallDepth: 4,
    fallHeroFrac: 0.25,
    fallInvulnMs: 1000,
  },

  /**
   * Rules shared by every style's chain (brief: "Chain rules"). Chains are 5
   * hits (Michael's call; the brief has 3): hits 1-3 follow the brief's table,
   * 4-5 are the showier spins and leaps.
   */
  combo: {
    /** Multiplies every windup/active/recovery below. Above 1 = slower, weightier attacks. */
    durationScale: 1.3,
    /** A click this long before the chain window opens is queued. */
    inputBufferMs: 200,
    /** Max snap toward the move input (camera forward when idle) when an attack starts. */
    maxTurnDeg: 90,
    /** Ranged and magic allow walking during attacks at this fraction of run speed. */
    castMoveSpeedFrac: 0.6,
    /**
     * Light and heavy strings (C1; Michael, 28 Oct). A tap is the chain's light hit as ever; holding
     * attack this long turns the step into the heavy for the string so far, and holding chargeMs more
     * reaches charge level 2.
     */
    /**
     * One weapon set per outing (C3; Michael, 28 Oct): the weapon changes on the hero screen, and only
     * outside a fight. The slice swapped mid-fight with 1, 2 and 3; on, this is Michael's test switch (15 Nov) on the debug panel.
     */
    swapInFight: false,
    heavyHoldMs: 250,
    chargeMs: 450,
    charge2Damage: 1.5,
    charge2Poise: 1.5,
  },

  /**
   * Knight (sword) chain. Damage is a multiplier on combat.baseDamage; poise is
   * stagger damage; heavy hits get the long hitstop, shake and FOV punch.
   * Range and arc describe the swing's hit area in front of the knight.
   */
  meleeCombo: {
    // 1 · left slash
    hit1WindupMs: 120,
    hit1ActiveMs: 80,
    hit1RecoveryMs: 220,
    hit1LungeM: 0.6,
    hit1Damage: 1.0,
    hit1Poise: 1.0,
    hit1KnockbackM: 0.0,
    hit1Heavy: 0,
    hit1RangeM: 2.0,
    hit1ArcDeg: 120,
    // 2 · right slash
    hit2WindupMs: 110,
    hit2ActiveMs: 80,
    hit2RecoveryMs: 240,
    hit2LungeM: 0.6,
    hit2Damage: 1.1,
    hit2Poise: 1.0,
    hit2KnockbackM: 0.0,
    hit2Heavy: 0,
    hit2RangeM: 2.0,
    hit2ArcDeg: 120,
    // 3 · low sweep
    hit3WindupMs: 220,
    hit3ActiveMs: 140,
    hit3RecoveryMs: 420,
    hit3LungeM: 1.0,
    hit3Damage: 1.8,
    hit3Poise: 4.0,
    hit3KnockbackM: 3.0,
    hit3Heavy: 1,
    hit3RangeM: 2.4,
    hit3ArcDeg: 180,
    // 4 · spinning slash
    hit4WindupMs: 100,
    hit4ActiveMs: 300,
    hit4RecoveryMs: 380,
    hit4LungeM: 1.4,
    hit4Damage: 1.3,
    hit4Poise: 1.5,
    hit4KnockbackM: 0.8,
    hit4Heavy: 0,
    hit4RangeM: 2.3,
    hit4ArcDeg: 360,
    // 5 · leaping overhead slam
    hit5WindupMs: 140,
    hit5ActiveMs: 320,
    hit5RecoveryMs: 250,
    hit5LungeM: 2.0,
    hit5Damage: 2.4,
    hit5Poise: 5.0,
    hit5KnockbackM: 2.5,
    hit5Heavy: 1,
    hit5RangeM: 2.8,
    hit5ArcDeg: 360,
  },

  /** Warhammer (C5): two hands, three slow heavy blows a chain, huge stagger. Borrows the sword's sweep, spin and slam. */
  warhammerCombo: {
    // 1 · sweeping blow
    hit1WindupMs: 260,
    hit1ActiveMs: 160,
    hit1RecoveryMs: 460,
    hit1LungeM: 0.8,
    hit1Damage: 2.2,
    hit1Poise: 6,
    hit1KnockbackM: 3,
    hit1Heavy: 1,
    hit1RangeM: 2.6,
    hit1ArcDeg: 160,
    // 2 · wheeling blow
    hit2WindupMs: 200,
    hit2ActiveMs: 340,
    hit2RecoveryMs: 420,
    hit2LungeM: 1,
    hit2Damage: 1.8,
    hit2Poise: 4,
    hit2KnockbackM: 2,
    hit2Heavy: 1,
    hit2RangeM: 2.6,
    hit2ArcDeg: 360,
    // 3 · crushing slam
    hit3WindupMs: 240,
    hit3ActiveMs: 360,
    hit3RecoveryMs: 380,
    hit3LungeM: 1.6,
    hit3Damage: 3.2,
    hit3Poise: 9,
    hit3KnockbackM: 3.5,
    hit3Heavy: 1,
    hit3RangeM: 3,
    hit3ArcDeg: 360,
  },

  /** Mace (the builds pass): one hand, so a shield with it; four blunt blows a chain, each breaking poise more than a sword's, the last an overhead crush. Borrows the sword's slashes and its slam. */
  maceCombo: {
    // 1 · bash
    hit1WindupMs: 160,
    hit1ActiveMs: 90,
    hit1RecoveryMs: 260,
    hit1LungeM: 0.6,
    hit1Damage: 1.1,
    hit1Poise: 2.2,
    hit1KnockbackM: 0.4,
    hit1Heavy: 0,
    hit1RangeM: 1.9,
    hit1ArcDeg: 110,
    // 2 · backhand
    hit2WindupMs: 150,
    hit2ActiveMs: 90,
    hit2RecoveryMs: 280,
    hit2LungeM: 0.6,
    hit2Damage: 1.2,
    hit2Poise: 2.2,
    hit2KnockbackM: 0.4,
    hit2Heavy: 0,
    hit2RangeM: 1.9,
    hit2ArcDeg: 110,
    // 3 · bash
    hit3WindupMs: 160,
    hit3ActiveMs: 90,
    hit3RecoveryMs: 280,
    hit3LungeM: 0.6,
    hit3Damage: 1.2,
    hit3Poise: 2.6,
    hit3KnockbackM: 0.6,
    hit3Heavy: 0,
    hit3RangeM: 1.9,
    hit3ArcDeg: 110,
    // 4 · overhead crush
    hit4WindupMs: 220,
    hit4ActiveMs: 260,
    hit4RecoveryMs: 360,
    hit4LungeM: 1.2,
    hit4Damage: 2.4,
    hit4Poise: 7,
    hit4KnockbackM: 2.5,
    hit4Heavy: 1,
    hit4RangeM: 2.4,
    hit4ArcDeg: 360,
  },

  /** Axe (the builds pass): one hand, so a shield with it; two wide chops and a spinning cleave, more damage than a sword and less poise, and its heavies open a bleed. Borrows the sword's sweep, slash and spin. */
  axeCombo: {
    // 1 · wide chop
    hit1WindupMs: 150,
    hit1ActiveMs: 100,
    hit1RecoveryMs: 260,
    hit1LungeM: 0.7,
    hit1Damage: 1.3,
    hit1Poise: 0.8,
    hit1KnockbackM: 0.3,
    hit1Heavy: 0,
    hit1RangeM: 2.1,
    hit1ArcDeg: 170,
    // 2 · backhand chop
    hit2WindupMs: 140,
    hit2ActiveMs: 100,
    hit2RecoveryMs: 280,
    hit2LungeM: 0.6,
    hit2Damage: 1.4,
    hit2Poise: 0.8,
    hit2KnockbackM: 0.3,
    hit2Heavy: 0,
    hit2RangeM: 2.1,
    hit2ArcDeg: 150,
    // 3 · spinning cleave
    hit3WindupMs: 160,
    hit3ActiveMs: 300,
    hit3RecoveryMs: 400,
    hit3LungeM: 1.2,
    hit3Damage: 2.0,
    hit3Poise: 2.5,
    hit3KnockbackM: 2,
    hit3Heavy: 1,
    hit3RangeM: 2.4,
    hit3ArcDeg: 360,
  },

  /** Daggers (the builds pass): one hand; four quick stabs and a hamstring slash, little damage or poise a blow, and every blow from behind an enemy lands harder (`families.daggersBackstab*`). Borrows the sword's slashes and its sweep. */
  daggersCombo: {
    // 1 · stab
    hit1WindupMs: 70,
    hit1ActiveMs: 60,
    hit1RecoveryMs: 150,
    hit1LungeM: 0.5,
    hit1Damage: 0.6,
    hit1Poise: 0.4,
    hit1KnockbackM: 0,
    hit1Heavy: 0,
    hit1RangeM: 1.7,
    hit1ArcDeg: 70,
    // 2 · stab
    hit2WindupMs: 70,
    hit2ActiveMs: 60,
    hit2RecoveryMs: 150,
    hit2LungeM: 0.5,
    hit2Damage: 0.6,
    hit2Poise: 0.4,
    hit2KnockbackM: 0,
    hit2Heavy: 0,
    hit2RangeM: 1.7,
    hit2ArcDeg: 70,
    // 3 · stab
    hit3WindupMs: 70,
    hit3ActiveMs: 60,
    hit3RecoveryMs: 160,
    hit3LungeM: 0.5,
    hit3Damage: 0.65,
    hit3Poise: 0.4,
    hit3KnockbackM: 0,
    hit3Heavy: 0,
    hit3RangeM: 1.7,
    hit3ArcDeg: 70,
    // 4 · stab
    hit4WindupMs: 70,
    hit4ActiveMs: 60,
    hit4RecoveryMs: 170,
    hit4LungeM: 0.5,
    hit4Damage: 0.7,
    hit4Poise: 0.4,
    hit4KnockbackM: 0,
    hit4Heavy: 0,
    hit4RangeM: 1.7,
    hit4ArcDeg: 70,
    // 5 · hamstring slash
    hit5WindupMs: 120,
    hit5ActiveMs: 120,
    hit5RecoveryMs: 320,
    hit5LungeM: 1.0,
    hit5Damage: 1.4,
    hit5Poise: 2,
    hit5KnockbackM: 1.5,
    hit5Heavy: 1,
    hit5RangeM: 2.0,
    hit5ArcDeg: 140,
  },

  /** Longbow (the builds pass): two hands; two long shots and a war shot that pierces, slower than the bow and harder, its arrows flying faster and so farther (`families.longbowArrowSpeedMult`). Borrows the bow's quick and power shots. */
  longbowCombo: {
    // 1 · long shot
    hit1WindupMs: 280,
    hit1ActiveMs: 60,
    hit1RecoveryMs: 260,
    hit1LungeM: 0,
    hit1Damage: 1.5,
    hit1Poise: 1,
    hit1KnockbackM: 0.3,
    hit1Heavy: 0,
    // 2 · long shot
    hit2WindupMs: 280,
    hit2ActiveMs: 60,
    hit2RecoveryMs: 260,
    hit2LungeM: 0,
    hit2Damage: 1.5,
    hit2Poise: 1,
    hit2KnockbackM: 0.3,
    hit2Heavy: 0,
    // 3 · war shot
    hit3WindupMs: 420,
    hit3ActiveMs: 60,
    hit3RecoveryMs: 380,
    hit3LungeM: 0,
    hit3Damage: 3.0,
    hit3Poise: 4,
    hit3KnockbackM: 1.5,
    hit3Heavy: 1,
  },

  /** Throwing knives (the builds pass): one hand; three quick throws and a fan of knives, quicker than the bow and short of reach (`families.knivesLifeMult`). Borrows the bow's quick shots and its fan. */
  knivesCombo: {
    // 1 · throw
    hit1WindupMs: 90,
    hit1ActiveMs: 50,
    hit1RecoveryMs: 150,
    hit1LungeM: 0,
    hit1Damage: 0.7,
    hit1Poise: 0.4,
    hit1KnockbackM: 0,
    hit1Heavy: 0,
    // 2 · throw
    hit2WindupMs: 90,
    hit2ActiveMs: 50,
    hit2RecoveryMs: 150,
    hit2LungeM: 0,
    hit2Damage: 0.7,
    hit2Poise: 0.4,
    hit2KnockbackM: 0,
    hit2Heavy: 0,
    // 3 · throw
    hit3WindupMs: 90,
    hit3ActiveMs: 50,
    hit3RecoveryMs: 170,
    hit3LungeM: 0,
    hit3Damage: 0.75,
    hit3Poise: 0.4,
    hit3KnockbackM: 0,
    hit3Heavy: 0,
    // 4 · fan of knives
    hit4WindupMs: 180,
    hit4ActiveMs: 70,
    hit4RecoveryMs: 320,
    hit4LungeM: 0,
    hit4Damage: 0.8,
    hit4Poise: 1,
    hit4KnockbackM: 0,
    hit4Heavy: 1,
  },

  /** Sceptre (the builds pass): one hand, so a tome with it; a bolt and a burst, a bolt and a great burst, its bursts wider than the staff's (`families.sceptreBurstRadiusMult`). Borrows the staff's bolt, burst and great burst. */
  sceptreCombo: {
    // 1 · bolt
    hit1WindupMs: 200,
    hit1ActiveMs: 60,
    hit1RecoveryMs: 240,
    hit1LungeM: 0,
    hit1Damage: 1.1,
    hit1Poise: 0.7,
    hit1KnockbackM: 0,
    hit1Heavy: 0,
    // 2 · burst
    hit2WindupMs: 320,
    hit2ActiveMs: 60,
    hit2RecoveryMs: 420,
    hit2LungeM: 0,
    hit2Damage: 1.4,
    hit2Poise: 3,
    hit2KnockbackM: 1.5,
    hit2Heavy: 1,
    // 3 · bolt
    hit3WindupMs: 200,
    hit3ActiveMs: 60,
    hit3RecoveryMs: 240,
    hit3LungeM: 0,
    hit3Damage: 1.1,
    hit3Poise: 0.7,
    hit3KnockbackM: 0,
    hit3Heavy: 0,
    // 4 · great burst
    hit4WindupMs: 440,
    hit4ActiveMs: 80,
    hit4RecoveryMs: 520,
    hit4LungeM: 0,
    hit4Damage: 2.4,
    hit4Poise: 5,
    hit4KnockbackM: 2.5,
    hit4Heavy: 1,
  },

  /** Crossbow (C5): one hand, two quick bolts and a piercing shot, then a long reload. Borrows the bow's shots. */
  crossbowCombo: {
    // 1 · quick bolt
    hit1WindupMs: 140,
    hit1ActiveMs: 60,
    hit1RecoveryMs: 180,
    hit1LungeM: 0,
    hit1Damage: 1.3,
    hit1Poise: 1.2,
    hit1KnockbackM: 0,
    hit1Heavy: 0,
    // 2 · quick bolt
    hit2WindupMs: 140,
    hit2ActiveMs: 60,
    hit2RecoveryMs: 180,
    hit2LungeM: 0,
    hit2Damage: 1.3,
    hit2Poise: 1.2,
    hit2KnockbackM: 0,
    hit2Heavy: 0,
    // 3 · piercing bolt, then the reload
    hit3WindupMs: 120,
    hit3ActiveMs: 60,
    hit3RecoveryMs: 620,
    hit3LungeM: 0,
    hit3Damage: 2,
    hit3Poise: 2.5,
    hit3KnockbackM: 0.5,
    hit3Heavy: 1,
  },

  /** Wand (C5): one hand, five fast small bolts, walking all the while. Borrows the staff's bolts. */
  wandCombo: {
    // 1 · bolt
    hit1WindupMs: 90,
    hit1ActiveMs: 50,
    hit1RecoveryMs: 140,
    hit1LungeM: 0,
    hit1Damage: 0.55,
    hit1Poise: 0.4,
    hit1KnockbackM: 0,
    hit1Heavy: 0,
    // 2 · bolt
    hit2WindupMs: 90,
    hit2ActiveMs: 50,
    hit2RecoveryMs: 140,
    hit2LungeM: 0,
    hit2Damage: 0.55,
    hit2Poise: 0.4,
    hit2KnockbackM: 0,
    hit2Heavy: 0,
    // 3 · bolt
    hit3WindupMs: 90,
    hit3ActiveMs: 50,
    hit3RecoveryMs: 140,
    hit3LungeM: 0,
    hit3Damage: 0.6,
    hit3Poise: 0.4,
    hit3KnockbackM: 0,
    hit3Heavy: 0,
    // 4 · bolt
    hit4WindupMs: 90,
    hit4ActiveMs: 50,
    hit4RecoveryMs: 140,
    hit4LungeM: 0,
    hit4Damage: 0.6,
    hit4Poise: 0.4,
    hit4KnockbackM: 0,
    hit4Heavy: 0,
    // 5 · bolt
    hit5WindupMs: 90,
    hit5ActiveMs: 50,
    hit5RecoveryMs: 220,
    hit5LungeM: 0,
    hit5Damage: 0.8,
    hit5Poise: 0.8,
    hit5KnockbackM: 0,
    hit5Heavy: 0,
  },

  /** A family's string moves (C1) are its style's, scaled: a warhammer's heavies hit harder and come slower. */
  families: {
    warhammerHeavyDamage: 1.4,
    warhammerHeavyWindup: 1.3,
    crossbowHeavyDamage: 1.15,
    crossbowHeavyWindup: 1,
    wandHeavyDamage: 0.8,
    wandHeavyWindup: 0.7,
    maceHeavyDamage: 1.2,
    maceHeavyWindup: 1.1,
    axeHeavyDamage: 1.15,
    axeHeavyWindup: 1.05,
    daggersHeavyDamage: 0.85,
    daggersHeavyWindup: 0.8,
    /** A dagger's blow (not a bleed's tick) on an enemy from behind takes this much more damage. */
    daggersBackstabMult: 1.5,
    /** How wide the cone behind an enemy is that counts as behind it. */
    daggersBackstabArcDeg: 120,
    longbowHeavyDamage: 1.25,
    longbowHeavyWindup: 1.2,
    /** A longbow's arrows fly this much faster than the bow's, and so this much farther in their life. */
    longbowArrowSpeedMult: 1.35,
    knivesHeavyDamage: 0.8,
    knivesHeavyWindup: 0.75,
    /** A thrown knife falls after this share of an arrow's life: a short reach. */
    knivesLifeMult: 0.45,
    sceptreHeavyDamage: 1.1,
    sceptreHeavyWindup: 1.1,
    /** A sceptre's bursts reach this much wider than the staff's. */
    sceptreBurstRadiusMult: 1.35,
  },

  /** Archer (bow) chain. Projectile attacks fire at the end of the windup; active is the release. */
  rangedCombo: {
    // 1 · quick shot
    hit1WindupMs: 150,
    hit1ActiveMs: 60,
    hit1RecoveryMs: 200,
    hit1LungeM: 0,
    hit1Damage: 0.8,
    hit1Poise: 0.5,
    hit1KnockbackM: 0.0,
    hit1Heavy: 0,
    // 2 · quick shot
    hit2WindupMs: 150,
    hit2ActiveMs: 60,
    hit2RecoveryMs: 200,
    hit2LungeM: 0,
    hit2Damage: 0.8,
    hit2Poise: 0.5,
    hit2KnockbackM: 0.0,
    hit2Heavy: 0,
    // 3 · power shot (no hold)
    hit3WindupMs: 320,
    hit3ActiveMs: 60,
    hit3RecoveryMs: 320,
    hit3LungeM: 0,
    hit3Damage: 2.0,
    hit3Poise: 3.0,
    hit3KnockbackM: 1.0,
    hit3Heavy: 1,
    // 4 · spin and loose a fan of arrows
    hit4WindupMs: 380,
    hit4ActiveMs: 80,
    hit4RecoveryMs: 320,
    hit4LungeM: 0,
    hit4Damage: 0.7,
    hit4Poise: 0.8,
    hit4KnockbackM: 0.0,
    hit4Heavy: 0,
    // 5 · piercing shot, then backflip away
    hit5WindupMs: 300,
    hit5ActiveMs: 380,
    hit5RecoveryMs: 420,
    hit5LungeM: -2.5,
    hit5Damage: 2.6,
    hit5Poise: 4.0,
    hit5KnockbackM: 1.5,
    hit5Heavy: 1,
    arrowSpeed: 34,
    /** Power shot (hit 3) and piercing shot (hit 5). */
    powerArrowSpeed: 50,
    fanArrows: 3,
    fanSpreadDeg: 26,
    /** Power and piercing shots pass through this many enemies. */
    powerPierce: 3,
    arrowGravity: 3,
    arrowLifeMs: 1500,
    /** How long an arrow stays stuck in a wall or the floor. */
    stuckArrowLifeMs: 4000,
  },

  /** Mage (staff) chain. */
  magicCombo: {
    // 1 · frost bolt
    hit1WindupMs: 180,
    hit1ActiveMs: 60,
    hit1RecoveryMs: 220,
    hit1LungeM: 0,
    hit1Damage: 0.9,
    hit1Poise: 0.5,
    hit1KnockbackM: 0.0,
    hit1Heavy: 0,
    // 2 · frost bolt
    hit2WindupMs: 180,
    hit2ActiveMs: 60,
    hit2RecoveryMs: 220,
    hit2LungeM: 0,
    hit2Damage: 0.9,
    hit2Poise: 0.5,
    hit2KnockbackM: 0.0,
    hit2Heavy: 0,
    // 3 · frost burst ahead
    hit3WindupMs: 300,
    hit3ActiveMs: 60,
    hit3RecoveryMs: 450,
    hit3LungeM: 0,
    hit3Damage: 1.6,
    hit3Poise: 3.5,
    hit3KnockbackM: 1.5,
    hit3Heavy: 1,
    // 4 · twirl and release a ring of bolts
    hit4WindupMs: 420,
    hit4ActiveMs: 100,
    hit4RecoveryMs: 380,
    hit4LungeM: 0,
    hit4Damage: 0.6,
    hit4Poise: 0.8,
    hit4KnockbackM: 0.3,
    hit4Heavy: 0,
    // 5 · levitate and slam a great burst
    hit5WindupMs: 480,
    hit5ActiveMs: 140,
    hit5RecoveryMs: 600,
    hit5LungeM: 0,
    hit5Damage: 2.4,
    hit5Poise: 5.0,
    hit5KnockbackM: 2.5,
    hit5Heavy: 1,
    boltSpeed: 20,
    boltLifeMs: 1300,
    /** No targets yet, so bursts land this far ahead (or short of a wall). */
    burstRange: 7,
    burstRadius: 3,
    burstLifeMs: 650,
    novaBolts: 8,
    greatBurstRange: 5,
    greatBurstRadius: 4.5,
    /** Bursts slow enemies (brief: 40% for 2 s). */
    burstSlowFrac: 0.4,
    burstSlowMs: 2000,
  },

  /**
   * Each weapon's string moves (C1): a key is the string of light (L) and heavy (H) presses that ends
   * in it. Anim is the chain step whose pose, reach and projectiles it borrows until it has its own;
   * the rest overrides that step. A heavy string with no entry plays H.
   */
  swordStrings: {
    // H · Overhead cleave
    hAnim: 4,
    hWindupMs: 120,
    hDamage: 2.2,
    hPoise: 5,
    hKnockbackM: 1.5,
    hHeavy: 1,
    // L H · Rising cut
    lhAnim: 2,
    lhWindupMs: 110,
    lhDamage: 1.6,
    lhPoise: 6,
    lhKnockbackM: 0.5,
    lhHeavy: 1,
    // L L H · Sweeping arc
    llhAnim: 2,
    llhWindupMs: 140,
    llhDamage: 1.8,
    llhPoise: 3,
    llhKnockbackM: 3.5,
    llhHeavy: 1,
    // L L L H · Pommel break
    lllhAnim: 0,
    lllhWindupMs: 100,
    lllhDamage: 1.2,
    lllhPoise: 9,
    lllhKnockbackM: 1,
    lllhHeavy: 1,
    // L L L L H · Blade spin
    llllhAnim: 3,
    llllhWindupMs: 120,
    llllhDamage: 2,
    llllhPoise: 3,
    llllhKnockbackM: 1.5,
    llllhHeavy: 1,
    // H H · Ground slam
    hhAnim: 4,
    hhWindupMs: 160,
    hhDamage: 2.8,
    hhPoise: 7,
    hhKnockbackM: 3,
    hhHeavy: 1,
    // H H H · Earthsplitter
    hhhAnim: 4,
    hhhWindupMs: 200,
    hhhDamage: 3.6,
    hhhPoise: 9,
    hhhKnockbackM: 4,
    hhhHeavy: 1,
    // H L L · Whirling counter
    hllAnim: 3,
    hllWindupMs: 100,
    hllDamage: 1.6,
    hllPoise: 2,
    hllKnockbackM: 1,
    hllHeavy: 0,
  },
  bowStrings: {
    // H · Charged shot
    hAnim: 2,
    hWindupMs: 160,
    hDamage: 2,
    hPoise: 2.5,
    hKnockbackM: 0.5,
    hHeavy: 1,
    // L H · Pinning shot
    lhAnim: 4,
    lhWindupMs: 140,
    lhDamage: 1.6,
    lhPoise: 4,
    lhKnockbackM: 0,
    lhHeavy: 1,
    // L L H · Fan
    llhAnim: 3,
    llhWindupMs: 150,
    llhDamage: 1.3,
    llhPoise: 1.5,
    llhKnockbackM: 0.5,
    llhHeavy: 1,
    // L L L H · Point blank
    lllhAnim: 2,
    lllhWindupMs: 90,
    lllhDamage: 1.8,
    lllhPoise: 3,
    lllhKnockbackM: 3,
    lllhHeavy: 1,
    // H H · Longshot
    hhAnim: 4,
    hhWindupMs: 220,
    hhDamage: 2.6,
    hhPoise: 3,
    hhKnockbackM: 0.5,
    hhHeavy: 1,
    // H H H · Deadeye
    hhhAnim: 4,
    hhhWindupMs: 260,
    hhhDamage: 3.4,
    hhhPoise: 4,
    hhhKnockbackM: 0.5,
    hhhHeavy: 1,
    // H L L · Quick volley
    hllAnim: 3,
    hllWindupMs: 100,
    hllDamage: 1,
    hllPoise: 1,
    hllKnockbackM: 0,
    hllHeavy: 0,
  },
  staffStrings: {
    // H · Charged orb
    hAnim: 2,
    hWindupMs: 160,
    hDamage: 2,
    hPoise: 2.5,
    hKnockbackM: 1.5,
    hHeavy: 1,
    // L H · Nova
    lhAnim: 3,
    lhWindupMs: 120,
    lhDamage: 1,
    lhPoise: 2,
    lhKnockbackM: 1.5,
    lhHeavy: 1,
    // L L H · Great burst
    llhAnim: 4,
    llhWindupMs: 150,
    llhDamage: 2.2,
    llhPoise: 3,
    llhKnockbackM: 2,
    llhHeavy: 1,
    // L L L H · Twin nova
    lllhAnim: 3,
    lllhWindupMs: 110,
    lllhDamage: 1.3,
    lllhPoise: 2.5,
    lllhKnockbackM: 2,
    lllhHeavy: 1,
    // H H · Elemental storm
    hhAnim: 4,
    hhWindupMs: 220,
    hhDamage: 2.8,
    hhPoise: 4,
    hhKnockbackM: 2.5,
    hhHeavy: 1,
    // H H H · Cataclysm
    hhhAnim: 4,
    hhhWindupMs: 260,
    hhhDamage: 3.6,
    hhhPoise: 5,
    hhhKnockbackM: 3,
    hhhHeavy: 1,
    // H L L · Arcane flurry
    hllAnim: 3,
    hllWindupMs: 100,
    hllDamage: 0.9,
    hllPoise: 1,
    hllKnockbackM: 0.5,
    hllHeavy: 0,
  },

  /** Shared combat numbers (brief: "Hit feel", "Enemies and the room"). */
  combat: {
    /** Damage of a 1.0x hit. */
    baseDamage: 10,
    heroMaxHp: 100,
    /** Seconds down at zero health before getting back up (revives come in M5). */
    downMs: 3000,
    /** Invulnerability after getting up. */
    reviveInvulnMs: 2000,
    /** Poise broken: stagger length and extra damage taken (brief: 1.5 s, +25%). */
    staggerMs: 1500,
    staggerDamageBonus: 0.25,
    poiseRegenDelayMs: 2000,
    poiseRegenPerSec: 4,
    /** Light hits make light enemies flinch: their AI pauses this long. */
    flinchMs: 200,
    /** Heavy enemy attacks interrupt the hero for this long (brief: only heavy attacks interrupt). */
    heroHurtMs: 450,
    /** Ledges and ramp sides taller than this can't be stepped up. */
    stepHeight: 0.35,
    /** Knockback slides with this exponential friction (1/s). */
    knockbackFriction: 9,
    /**
     * Fast moves (a knockback or launch slide, a hero's lunge) stop at the first wall in their path
     * instead of tunnelling through a thin one, and soft targeting picks only enemies the hero can
     * see (Michael's bodies outside the walls, 2 Nov): `sweptDistance` and `canSee` in the sim.
     */
    /**
     * A Brute or a boss getting up from a broken stagger has this long of hyper-armour: hits do
     * damage but build no poise and interrupt nothing, so a wound-up attack always comes out
     * (Michael, 2 Nov: the party gets its window, then the boss gets its turn).
     */
    postStaggerArmourMs: 4000,
    /** Sword slam (hit 5) lands in the last part of its active phase. */
    slamHitFrom: 0.75,
    /** Combo counter resets after this long without a hit. */
    comboResetMs: 2000,
  },

  /**
   * Launched corpses (K1; Michael, 30 Oct, A): a grunt or archer killed by a melee heavy (a heavy,
   * the chain's last hit, a slam) flies along the blow, and the first time it meets each enemy that
   * one takes a share of the killing blow and is staggered.
   */
  launch: {
    /** Metres a launched corpse slides along the blow. */
    distanceM: 5,
    /** The warhammer launches this much farther. */
    warhammerMult: 1.5,
    /** The mace, blunt in one hand, launches this much farther. */
    maceMult: 1.25,
    /** Share of the killing blow's damage each enemy it meets takes. */
    damageShare: 1 / 3,
    /** Knockback (m) on an enemy a corpse meets. */
    impactKnockbackM: 1,
    /** Below this speed (m/s) a corpse has landed and hurts nothing. */
    minSpeed: 2.5,
    /** The arc the views draw it on: peak height (m) and time in the air (s). */
    arcHeightM: 0.8,
    arcSeconds: 0.45,
  },

  /**
   * Rooms that need jumping (D6, Michael 30 Oct: A): a hero standing in a lava strip burns, a share of
   * their health a second, paid in pulses; one in the air does not. The server's alone, as hits are.
   */
  /** Chill on a hero (E1d, Michael's A, 4 Nov): a Wraith's circle slows, nothing more. */
  /**
   * Rooted (towns 6, the Druid Ruins' twist; Michael's A, 14 Dec): a Rooted Cultist's vine circle holds
   * a hero's feet. No walking and no rolling; swings, blocks, abilities and potions still work, and a
   * jump tears free at once. A second root restarts the clock.
   */
  rooted: {
    durationS: 1.5,
    /** The Briar Heart's Rootbreaker Boots (`docs/bosses.md` 2.6): the share of a root their wearer is held. */
    rootbreakerScale: 0.5,
  },

  chill: {
    /** The share of speed it takes. */
    slow: 0.35,
    /** How long it lasts (s); a second Chill restarts it. */
    durationS: 3,
  },

  /**
   * Traps (G5, Michael's D: traps first). Spikes strike on a cycle: an orange warning of `spikeWarnS`,
   * then the strike, judged `coop.lagGraceMs` later so a step off that was on time on the player's
   * screen counts, then up for `spikeUpS`. A hero in the air clears them; enemies are hurt too.
   */
  traps: {
    enabled: true,
    spikeCycleS: 3.2,
    spikeWarnS: 0.9,
    spikeUpS: 0.7,
    /** A hero's share of max health a strike takes. */
    spikeHeroFrac: 0.15,
    /** What a strike deals an enemy (before nothing: traps ignore the portal's multiplier). */
    spikeEnemyDamage: 30,
    /** A swinging blade's full swing, there and back (s). */
    bladePeriodS: 2.6,
    bladeHeroFrac: 0.2,
    bladeEnemyDamage: 40,
    /** Metres it throws an enemy it meets, the way it swings. */
    bladePush: 3,
    /** A collapsing tile (G5, Michael's B): it shakes this long once stepped on (the lag grace is added), then falls for good. */
    crumbleShakeS: 0.6,
    /** A hero's share of max health a fall takes. */
    crumbleHeroFrac: 0.25,
  },

  lava: {
    /** Share of max health a second. */
    burnFracPerS: 0.15,
    /** Seconds between pulses; the first lands the tick a hero steps in. */
    tickS: 0.5,
  },

  /** Volumes (the player's settings override these on their machine). */
  audio: {
    masterVolume: 0.8,
    musicVolume: 0.5,
  },

  hitFeel: {
    /** Attacker and target freeze on contact (brief: 60 ms light, 110 ms finishers). */
    hitstopLightMs: 60,
    hitstopHeavyMs: 110,
    flashMs: 80,
    /**
     * How bright a struck enemy glows for flashMs. At 0.9 the glow cleared the bloom's threshold and a
     * chain on pale skeletons was a stream of white flashes (playtest, 29 Oct); the sparks carry the hit.
     */
    flashStrength: 0.25,
    /** Camera shake on heavy hits only (brief: at most 0.15 m for 150 ms) plus an FOV punch. */
    shakeM: 0.15,
    shakeMs: 150,
    fovPunchDeg: 2,
    /** Smaller shake when the hero is hurt. */
    hurtShakeM: 0.06,
    sparkCount: 14,
    sparkSpeed: 5,
    trailLifeMs: 160,
    damageNumbers: true,
    /** "+N XP" over an enemy as it falls, what the player earned from it (Michael, 4 Dec). */
    xpCallouts: true,
    sfxVolume: 0.5,
    /** Multiplies every camera shake and FOV punch (a player setting). */
    screenShake: 1,
    /** Random pitch variation on every sound so repeats don't drone (brief: 5%). */
    pitchJitter: 0.05,
  },

  /** Grunt: melee fodder in groups of 3-5 (brief). */
  grunt: {
    maxHp: 60,
    maxPoise: 6,
    radius: 0.42,
    height: 1.55,
    moveSpeed: 3.4,
    turnRateDeg: 420,
    /** Turn rate while winding up, so side-stepping the telegraph works. */
    windupTurnRateDeg: 110,
    /** Grunts without an attack token hold at this distance and circle. */
    holdDistance: 4.2,
    /** Token holders close to this range, then start the windup. */
    attackRange: 1.7,
    /** Brief: at most two enemies attack the same player at once. */
    maxAttackers: 2,
    /** Brief: 600 ms raised weapon and red glint. */
    telegraphMs: 600,
    slashActiveMs: 140,
    betweenSlashesMs: 320,
    recoveryMs: 750,
    attackCooldownMs: 900,
    damage: 10,
    reach: 2.0,
    arcDeg: 110,
    spawnMs: 700,
    deathMs: 1600,
    groupMin: 3,
    groupMax: 5,
    respawnDelayMs: 2500,
    /** Fraction of knockback this enemy actually takes. */
    knockbackTaken: 1,
  },

  /** Archer: keeps distance on the ledge; 800 ms visible aim line, then a shot (brief). */
  archer: {
    maxHp: 45,
    maxPoise: 4,
    radius: 0.4,
    height: 1.55,
    moveSpeed: 2.4,
    turnRateDeg: 360,
    aimMs: 800,
    /** The aim follows you for this fraction of the aim time, then locks: side-step late to dodge. */
    aimTrackFrac: 0.7,
    shootRecoverMs: 450,
    cooldownMs: 2600,
    arrowSpeed: 24,
    damage: 8,
    /** Backs away along the ledge when you get this close. */
    fleeDistance: 4.5,
    /**
     * On a generated floor an archer that cannot see its hero, or stands further than this, comes after
     * them through the doorways (found in play, 29 Oct: the slice's ledge archer drifted along x, out of
     * sight, and its room never cleared). The arena keeps the slice's.
     */
    floorRange: 14,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 1,
  },

  /**
   * A Goblin Slinger (E1i, the Warrens' archer): a Skeleton Archer's brain with a goblin's numbers and
   * a lobbed stone in place of an arrow. The stone flies `arrowSpeed` across the ground and falls
   * under `lobGravity` on top of the arrows' own, aimed to come down where the aim locked, so it
   * arcs over a front line and a late side-step still beats it. Blunt.
   */
  slinger: {
    maxHp: 34,
    maxPoise: 3,
    radius: 0.36,
    height: 1.2,
    moveSpeed: 3,
    turnRateDeg: 420,
    aimMs: 900,
    aimTrackFrac: 0.7,
    shootRecoverMs: 450,
    cooldownMs: 2400,
    arrowSpeed: 13,
    damage: 9,
    fleeDistance: 5,
    floorRange: 14,
    spawnMs: 600,
    deathMs: 1400,
    knockbackTaken: 1.3,
    lobGravity: 12,
  },

  /**
   * A Briar Spitter (towns 6, the Druid Ruins' archer; Michael's A, 14 Dec): a Skeleton Archer's brain
   * lobbing a seed pod as a Goblin Slinger lobs its stone, aimed to come down where the aim locked, so
   * it arcs over a front line and a late side-step beats it. A plant rooted where it stands: a longer
   * aim and slower on its feet than the slinger, a slower pod that hits a little harder. Blunt.
   */
  briarSpitter: {
    maxHp: 38,
    maxPoise: 3,
    radius: 0.38,
    height: 1.3,
    moveSpeed: 2.4,
    turnRateDeg: 360,
    aimMs: 1000,
    aimTrackFrac: 0.7,
    shootRecoverMs: 500,
    cooldownMs: 2600,
    arrowSpeed: 11,
    damage: 10,
    fleeDistance: 4.5,
    floorRange: 14,
    spawnMs: 700,
    deathMs: 1400,
    knockbackTaken: 1.2,
  },

  /**
   * A Pot-lid Goblin (E1i, the Warrens' shield): a Skeleton Shieldbearer's brain with a goblin's
   * numbers. Its pot-lid covers less than a tower shield and dents for longer under a heavy, but it
   * turns quicker, so its side is harder to reach and quicker to open.
   */
  potlid: {
    maxHp: 55,
    maxPoise: 7,
    radius: 0.4,
    height: 1.25,
    moveSpeed: 3.2,
    turnRateDeg: 200,
    windupTurnRateDeg: 70,
    attackRange: 1.7,
    telegraphMs: 600,
    bashReach: 2.2,
    bashArcDeg: 40,
    bashDamage: 9,
    bashPush: 1.8,
    bashActiveMs: 150,
    recoveryMs: 800,
    attackCooldownMs: 1300,
    guardArcDeg: 100,
    guardBreakMs: 3000,
    spawnMs: 600,
    deathMs: 1400,
    knockbackTaken: 0.8,
  },

  /**
   * The War Pig (E1i, the Warrens' charger): the Crypt Hound's brain with a goblin pig's numbers.
   * Slower to wind up and to turn, so its line is easier to read, but it runs further, hits harder,
   * throws a hero further, and stands longer stunned against a wall.
   */
  warPig: {
    maxHp: 80,
    maxPoise: 9,
    radius: 0.55,
    height: 1.1,
    moveSpeed: 3.8,
    turnRateDeg: 240,
    chargeRange: 10,
    chargeMinRange: 3,
    telegraphMs: 950,
    trackFrac: 0.6,
    chargeSpeed: 12,
    chargeLength: 12,
    chargeDamage: 16,
    chargePush: 4.2,
    wallStunMs: 2600,
    recoveryMs: 800,
    cooldownMs: 2600,
    spawnMs: 600,
    deathMs: 1500,
    knockbackTaken: 0.6,
  },

  /**
   * The Goblin Chieftain (E1i, the Warrens' elite, in the Barrow Knight's place): a pot-lid behind a war
   * cry. It fights as a Shieldbearer does, with a wider lid than a Pot-lid Goblin's and a harder bash,
   * and when a goblin stands within `cryRange` it stops behind the lid and cries the Pack Leader's war
   * cry (`packLeader.quickMult` for `packLeader.quickMs`). Its lid stays up while it cries, so the cry
   * is broken from the side, by a heavy, or by magic.
   */
  chieftain: {
    maxHp: 190,
    maxPoise: 20,
    radius: 0.5,
    height: 1.5,
    moveSpeed: 3,
    turnRateDeg: 170,
    windupTurnRateDeg: 60,
    attackRange: 1.9,
    telegraphMs: 650,
    bashReach: 2.5,
    bashArcDeg: 50,
    bashDamage: 15,
    bashPush: 2.4,
    bashActiveMs: 160,
    recoveryMs: 850,
    attackCooldownMs: 1400,
    guardArcDeg: 120,
    guardBreakMs: 2500,
    cryRange: 10,
    /** From raising the lid to the cry. */
    cryMs: 1000,
    /** Between one cry, or a broken one, and the next. */
    cryEveryMs: 12000,
    cryRecoveryMs: 500,
    brokenMs: 900,
    spawnMs: 800,
    deathMs: 1800,
    knockbackTaken: 0.5,
  },

  /**
   * The Goblin Pack Leader (E1i, the Warrens' leader, in the Priest's place): keeps behind its pack and
   * cries its war cry, which quickens every goblin within `cryRange` (itself included) by `quickMult`
   * for `quickMs`: they walk, wind up and recover that much faster. A hit during the cry breaks it.
   */
  packLeader: {
    maxHp: 60,
    maxPoise: 5,
    radius: 0.4,
    height: 1.35,
    moveSpeed: 3,
    turnRateDeg: 300,
    keepDistance: 7,
    cryRange: 10,
    /** From drawing breath (the ring at its feet) to the cry. */
    cryMs: 900,
    quickMs: 5000,
    quickMult: 1.25,
    /** Between one cry and the next (its cooldown). */
    cryEveryMs: 9000,
    recoveryMs: 600,
    brokenMs: 900,
    spawnMs: 600,
    deathMs: 1400,
    knockbackTaken: 1,
  },

  /**
   * The Cave Ogre (E1i, the Warrens' heavy): the Bone Brute's brain with an ogre's numbers. Slower to
   * raise its club and wider where it lands, so it is more to roll out of, but it stands longer
   * after, so a hero who did gets a longer turn at it.
   */
  ogre: {
    maxHp: 360,
    maxPoise: 26,
    radius: 0.8,
    height: 2.5,
    moveSpeed: 2.4,
    turnRateDeg: 170,
    slamRange: 3,
    slamOffset: 1.9,
    slamRadius: 2.7,
    telegraphMs: 1150,
    trackFrac: 0.4,
    slamActiveMs: 180,
    recoveryMs: 1800,
    cooldownMs: 1700,
    damage: 32,
    knockbackDealt: 3,
    spawnMs: 1000,
    deathMs: 2200,
    knockbackTaken: 0.2,
  },

  /**
   * A Mossback Treant (towns 6, the Druid Ruins' heavy; Michael's A, 14 Dec): the Bone Brute's brain
   * with a treant's numbers. Slowest of the heavies to raise its arms and to walk, and its slam lands
   * wide, low along the ground (M1), so a jump clears it as well as a roll does; it is the hardest to
   * shift and stands longest after. A Druid Ruins room's Brutes are treants (`ROOM_KINDS`).
   */
  mossbackTreant: {
    maxHp: 400,
    maxPoise: 30,
    radius: 0.85,
    height: 2.7,
    moveSpeed: 1.9,
    turnRateDeg: 140,
    slamRange: 3.1,
    slamOffset: 2,
    slamRadius: 3,
    telegraphMs: 1300,
    trackFrac: 0.35,
    slamActiveMs: 200,
    recoveryMs: 1900,
    cooldownMs: 1900,
    damage: 30,
    knockbackDealt: 2.6,
    spawnMs: 1100,
    deathMs: 2400,
    knockbackTaken: 0.15,
  },

  /**
   * The Goblin Shaman (E1i, the Warrens' caster): the Wraith's brain and violet circle with a goblin's
   * numbers. Its circle is a hex that bursts for damage rather than Chill (the Crypt's twist; the
   * Warrens' is Pilfer), on a shorter channel, so it asks for a quicker step out. Any hit breaks it.
   */
  shaman: {
    maxHp: 36,
    maxPoise: 3,
    radius: 0.36,
    height: 1.25,
    moveSpeed: 3,
    turnRateDeg: 320,
    keepDistance: 8,
    castRange: 13,
    circleRadius: 1.7,
    /** The channel, from the circle appearing to its landing (the lag grace is added on top). */
    channelMs: 1250,
    /** What the circle's burst deals to each hero in it, as it lands. */
    circleDamage: 12,
    cooldownMs: 3800,
    recoveryMs: 600,
    spawnMs: 600,
    deathMs: 1300,
    knockbackTaken: 1.3,
  },

  /**
   * Pilfer (E1i, the Warrens' twist; Michael's A, 19 Nov): a Goblin Cutter's cut that lands snatches
   * `share` of the party's found coin on this floor (at least `min`, never more than there is), and
   * the thief stops fighting and runs from the party with the sack until it dies, when the coin
   * spills back onto the floor where it fell. Nothing is lost if the room is cleared.
   */
  pilfer: {
    enabled: true,
    share: 0.25,
    min: 1,
    /** How far from the party a thief tries to keep, running. */
    fleeDistance: 30,
  },

  /**
   * A Crypt Ghoul (Michael, 4 Dec, B on "More varied enemies"): the Crypt's first resident that is not
   * bones, a dressing of the fodder role on the Skeleton Warrior's brain with numbers of its own. It
   * comes on quicker and hits a little lighter than the skeleton beside it, with more flesh to cut
   * through, so a mixed pack has two rhythms to read. `share` is how many of a Crypt room's Skeleton
   * Warriors it takes the place of (the composer's draws unchanged, so a seed's room keeps its shape);
   * 0 puts the skeletons back.
   */
  ghoul: {
    share: 0.4,
    maxHp: 70,
    maxPoise: 5,
    radius: 0.42,
    height: 1.45,
    moveSpeed: 3.9,
    turnRateDeg: 460,
    windupTurnRateDeg: 120,
    holdDistance: 4,
    attackRange: 1.6,
    maxAttackers: 2,
    telegraphMs: 540,
    slashActiveMs: 130,
    betweenSlashesMs: 280,
    recoveryMs: 700,
    attackCooldownMs: 850,
    damage: 9,
    reach: 1.9,
    arcDeg: 110,
    spawnMs: 700,
    deathMs: 1600,
    groupMin: 3,
    groupMax: 5,
    respawnDelayMs: 2500,
    knockbackTaken: 1.1,
  },

  /**
   * A Crypt Cultist (Michael, 4 Dec, B on "More varied enemies"): the Crypt's second resident that is
   * not bones, a dressing of the archer role on the Skeleton Archer's brain. A living acolyte in a
   * blood-red robe who hurls a violet hex bolt (magic, so the telegraph says magic) in place of an
   * arrow: slower in the air than an arrow and a little longer in the aim, so a side-step beats it, but
   * it hurts more. `share` is how many of a Crypt room's Skeleton Archers it takes the place of.
   */
  cultist: {
    share: 0.4,
    maxHp: 50,
    maxPoise: 4,
    radius: 0.4,
    height: 1.6,
    moveSpeed: 2.6,
    turnRateDeg: 360,
    aimMs: 950,
    aimTrackFrac: 0.65,
    shootRecoverMs: 500,
    cooldownMs: 2800,
    arrowSpeed: 15,
    damage: 10,
    fleeDistance: 5,
    floorRange: 14,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 1,
  },

  /**
   * A grave-rat swarm (Michael, 4 Dec, B on "More varied enemies"): the Crypt's third resident that is
   * not bones, a dressing of the charger role on the Crypt Hound's brain. A low tide of rats that rushes
   * shorter and more often than a hound, bites lighter and shoves less, and goes down easier: a nuisance
   * to side-step, not a blow to fear. `share` is how many of a Crypt room's Hounds it takes the place of.
   */
  rats: {
    share: 0.5,
    maxHp: 36,
    maxPoise: 3,
    radius: 0.55,
    height: 0.5,
    moveSpeed: 5,
    turnRateDeg: 420,
    chargeRange: 7,
    chargeMinRange: 2,
    telegraphMs: 650,
    trackFrac: 0.6,
    chargeSpeed: 12,
    chargeLength: 8,
    chargeDamage: 9,
    chargePush: 1.5,
    wallStunMs: 1800,
    recoveryMs: 600,
    cooldownMs: 1600,
    spawnMs: 600,
    deathMs: 1200,
    knockbackTaken: 1.2,
  },

  /**
   * A road bandit (towns 3, the road's band: "Wolves, an ogre, bandits", `docs/towns.md`): a dressing
   * of the fodder role on the Skeleton Warrior's brain, for the road. A living cutthroat with a short
   * sword: a little quicker on its feet and to the blow than a skeleton, a little more to put down.
   * On a road a room's Skeleton Warriors are bandits (`ROAD_KINDS`).
   */
  bandit: {
    maxHp: 66,
    maxPoise: 6,
    radius: 0.42,
    height: 1.6,
    moveSpeed: 3.7,
    turnRateDeg: 440,
    windupTurnRateDeg: 115,
    holdDistance: 4.2,
    attackRange: 1.7,
    maxAttackers: 2,
    telegraphMs: 560,
    slashActiveMs: 140,
    betweenSlashesMs: 300,
    recoveryMs: 720,
    attackCooldownMs: 880,
    damage: 10,
    reach: 2.0,
    arcDeg: 110,
    spawnMs: 700,
    deathMs: 1600,
    groupMin: 3,
    groupMax: 5,
    respawnDelayMs: 2500,
    knockbackTaken: 1,
  },

  /**
   * A Thornling (towns 6, the Druid Ruins' fodder; Michael's A, 14 Dec): a knot of vines on the
   * Skeleton Warrior's brain, the Ruins' dressing of fodder. Quick and light, as the decision has it:
   * the least health and poise of the fodder, a short wind-up and a light lash of thorns, in bigger
   * knots than skeletons, thrown farther by a blow. A Druid Ruins room's Skeleton Warriors are
   * Thornlings (`ROOM_KINDS`).
   */
  thornling: {
    maxHp: 34,
    maxPoise: 3,
    radius: 0.36,
    height: 1.25,
    moveSpeed: 4.4,
    turnRateDeg: 500,
    windupTurnRateDeg: 140,
    holdDistance: 3.6,
    attackRange: 1.5,
    maxAttackers: 2,
    telegraphMs: 460,
    slashActiveMs: 120,
    betweenSlashesMs: 250,
    recoveryMs: 580,
    attackCooldownMs: 780,
    damage: 6,
    reach: 1.8,
    arcDeg: 110,
    spawnMs: 650,
    deathMs: 1300,
    groupMin: 3,
    groupMax: 6,
    respawnDelayMs: 2500,
    knockbackTaken: 1.35,
  },

  /**
   * A bandit archer (towns 3, the road's band): a dressing of the archer role on the Skeleton Archer's
   * brain, for the road. A living bowman draws a little quicker than bones and keeps a little farther
   * off, for a touch more. On a road a room's Skeleton Archers are bandit archers (`ROAD_KINDS`).
   */
  banditArcher: {
    maxHp: 50,
    maxPoise: 4,
    radius: 0.4,
    height: 1.6,
    moveSpeed: 2.7,
    turnRateDeg: 380,
    aimMs: 740,
    aimTrackFrac: 0.7,
    shootRecoverMs: 450,
    cooldownMs: 2500,
    arrowSpeed: 25,
    damage: 9,
    fleeDistance: 5,
    floorRange: 14,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 1,
  },

  /**
   * A bandit shieldman (towns 3, the road's band): a dressing of the shield role on the Shieldbearer's
   * brain, for the road. A round wooden shield, narrower than the Crypt's tall one, so it turns a
   * little quicker and its guard covers a little less; it shoves a hero rather than bowls them over.
   * On a road a room's Shieldbearers are bandit shieldmen (`ROAD_KINDS`).
   */
  banditGuard: {
    maxHp: 80,
    maxPoise: 9,
    radius: 0.46,
    height: 1.6,
    moveSpeed: 2.9,
    turnRateDeg: 170,
    windupTurnRateDeg: 60,
    attackRange: 1.9,
    telegraphMs: 660,
    bashReach: 2.5,
    bashArcDeg: 40,
    bashDamage: 11,
    bashPush: 1.8,
    bashActiveMs: 160,
    recoveryMs: 850,
    attackCooldownMs: 1400,
    guardArcDeg: 115,
    guardBreakMs: 2500,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 0.7,
  },

  /**
   * A Barkshield (towns 6, the Druid Ruins' shield; Michael's A, 14 Dec): a sapling warrior behind a
   * slab of bark, on the Shieldbearer's brain. The slab is broader than a tower shield, so its guard
   * covers more of the front, but it is a living thing rooted to the ground: slower on its feet and
   * slower to turn than the skeleton, so a hero who circles it finds the bark's edge sooner, and a heavy
   * that splits the slab leaves it open a little longer while the bark knits. Hard to shove off its spot.
   */
  barkshield: {
    maxHp: 90,
    maxPoise: 11,
    radius: 0.48,
    height: 1.6,
    moveSpeed: 2.2,
    turnRateDeg: 115,
    windupTurnRateDeg: 40,
    attackRange: 1.9,
    telegraphMs: 760,
    bashReach: 2.6,
    bashArcDeg: 44,
    bashDamage: 13,
    bashPush: 2.4,
    bashActiveMs: 160,
    recoveryMs: 950,
    attackCooldownMs: 1600,
    guardArcDeg: 150,
    guardBreakMs: 3000,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 0.45,
  },

  /**
   * A bandit captain (towns 3, the road's elite; Michael's B, 7 Dec): a dressing of the elite role on
   * the Barrow Knight's brain, for the road. From afar it rushes behind its shield and close in it
   * guards and bashes, as the Knight does, on lighter numbers: a man in a leather coat is quicker to
   * start and to turn than a knight in barrow plate, and takes a blow less well. On a road a room's
   * Knights, the gatehouse's included, are bandit captains (`ROAD_KINDS`), and a road's mini-boss is
   * a named one.
   */
  banditCaptain: {
    maxHp: 140,
    maxPoise: 15,
    radius: 0.48,
    height: 1.75,
    moveSpeed: 3.0,
    turnRateDeg: 150,
    windupTurnRateDeg: 55,
    attackRange: 2.0,
    telegraphMs: 680,
    bashReach: 2.7,
    bashArcDeg: 45,
    bashDamage: 14,
    bashPush: 2.2,
    bashActiveMs: 170,
    recoveryMs: 850,
    attackCooldownMs: 1600,
    guardArcDeg: 120,
    guardBreakMs: 2200,
    chargeRange: 10,
    chargeMinRange: 4,
    chargeTelegraphMs: 820,
    trackFrac: 0.6,
    chargeSpeed: 11.5,
    chargeLength: 12,
    chargeDamage: 17,
    chargePush: 3.4,
    wallStunMs: 2400,
    spawnMs: 750,
    deathMs: 1700,
    knockbackTaken: 0.55,
  },

  /**
   * A Thorn Warden (towns 6, the Druid Ruins' elite; Michael's A, 14 Dec): a dressing of the elite role
   * on the Barrow Knight's brain. A knight of living wood behind a shield of bark and thorn: it rushes
   * behind it from afar and guards and bashes close in, as the Knight does, heavier and slower to start
   * than the Knight (wood, not plate), its guard a little wider, its rush a little longer, and it is
   * hard to shift. A Druid Ruins room's Knights are Thorn Wardens (`ROOM_KINDS`), and a Ruins mini-boss
   * is a named one.
   */
  thornWarden: {
    maxHp: 180,
    maxPoise: 20,
    radius: 0.52,
    height: 1.9,
    moveSpeed: 2.5,
    turnRateDeg: 120,
    windupTurnRateDeg: 40,
    attackRange: 2.0,
    telegraphMs: 800,
    bashReach: 2.8,
    bashArcDeg: 48,
    bashDamage: 17,
    bashPush: 2.8,
    bashActiveMs: 180,
    recoveryMs: 950,
    attackCooldownMs: 1900,
    guardArcDeg: 140,
    guardBreakMs: 2400,
    chargeRange: 11,
    chargeMinRange: 4,
    chargeTelegraphMs: 980,
    trackFrac: 0.55,
    chargeSpeed: 10.5,
    chargeLength: 13,
    chargeDamage: 20,
    chargePush: 4,
    wallStunMs: 2800,
    spawnMs: 850,
    deathMs: 1900,
    knockbackTaken: 0.3,
  },

  /**
   * A Grove Speaker (towns 6, the Druid Ruins' leader; Michael's A on what it does, 14 Dec): a leader
   * of its own in place of the Priest's raise, since nothing in the Ruins is bones. It keeps behind
   * its folk as the Priest does, and with one of them wounded below `mendBelow` within `mendRange`
   * channels over the most wounded (a circle at its feet, `mendMs`) and, unless struck, heals it
   * `mendFraction` of its health in a green glow. Any hit breaks the channel, so it stays the one to
   * reach first. A Druid Ruins room's Bone Priests are Grove Speakers (`ROOM_KINDS`).
   */
  groveSpeaker: {
    maxHp: 60,
    maxPoise: 5,
    radius: 0.4,
    height: 1.75,
    moveSpeed: 2.7,
    turnRateDeg: 260,
    keepDistance: 8,
    mendRange: 8,
    /** Only a folk below this share of its health is worth a mend. */
    mendBelow: 0.8,
    mendFraction: 0.35,
    /** From the circle on its ally to the mend. */
    mendMs: 1400,
    /** Between one mend and the next (its cooldown). */
    mendEveryMs: 9000,
    recoveryMs: 700,
    brokenMs: 1100,
    spawnMs: 750,
    deathMs: 1600,
    knockbackTaken: 1.1,
  },

  /**
   * A hedge witch (towns 3, the road's caster; Michael's B, 7 Dec): a dressing of the caster role on
   * the Wraith's brain, for the road. She keeps her distance and channels a circle at a hero's feet as
   * the Wraith does, but a living woman's curse is no grave-cold: as it lands it bursts in thorns for
   * damage, as the Goblin Shaman's hex does, on a channel between the two. She walks; she does not
   * float. On a road a room's Wraiths are hedge witches (`ROAD_KINDS`).
   */
  hedgeWitch: {
    maxHp: 42,
    maxPoise: 3,
    radius: 0.4,
    height: 1.65,
    moveSpeed: 2.7,
    turnRateDeg: 300,
    keepDistance: 9,
    castRange: 14,
    circleRadius: 1.9,
    /** The channel, from the circle appearing to its landing (the lag grace is added on top). */
    channelMs: 1400,
    /** What the circle's thorns deal to each hero in it, as it lands. */
    circleDamage: 11,
    cooldownMs: 3700,
    recoveryMs: 650,
    spawnMs: 700,
    deathMs: 1400,
    knockbackTaken: 1.2,
  },

  /**
   * A Rooted Cultist (towns 6, the Druid Ruins' caster; Michael's A, 14 Dec, Rooted): a dressing of the
   * caster role on the Wraith's brain. It keeps its distance and channels a vine circle at a hero's
   * feet as the Wraith does; as the circle lands whoever stands in it is Rooted (`rooted.durationS`)
   * instead of Chilled. A root is short and a jump tears it, so its channel is a little quicker than
   * the Wraith's and it casts a little more often. It walks. A Druid Ruins room's Wraiths are Rooted
   * Cultists (`ROOM_KINDS`).
   */
  rootedCultist: {
    maxHp: 46,
    maxPoise: 3,
    radius: 0.4,
    height: 1.7,
    moveSpeed: 2.6,
    turnRateDeg: 290,
    keepDistance: 8.5,
    castRange: 13,
    circleRadius: 1.9,
    /** The channel, from the circle appearing to its landing (the lag grace is added on top). */
    channelMs: 1300,
    cooldownMs: 3200,
    recoveryMs: 700,
    spawnMs: 700,
    deathMs: 1500,
    knockbackTaken: 1.2,
  },

  /**
   * A bandit hornblower (towns 3, the road's leader; Michael's B, 7 Dec): a leader of its own, not a
   * raise, since nothing on a road is bones. It keeps behind its band as the Priest does, and with one
   * of them in reach draws breath (a ring at its feet, `rallyRange` wide) and blows: every bandit,
   * wolf and ogre in the ring is rallied for `rallyMs`, steadied at once (its poise full again) and
   * hitting `rallyDamageMult` as hard. Any hit breaks the blast, as a channel. On a road a room's Bone
   * Priests are hornblowers (`ROAD_KINDS`).
   */
  hornblower: {
    maxHp: 55,
    maxPoise: 5,
    radius: 0.4,
    height: 1.7,
    moveSpeed: 2.8,
    turnRateDeg: 280,
    keepDistance: 8,
    rallyRange: 11,
    /** From drawing breath (the ring at its feet) to the blast. */
    hornMs: 1000,
    rallyMs: 6000,
    rallyDamageMult: 1.25,
    /** Between one blast and the next (its cooldown). */
    rallyEveryMs: 10000,
    recoveryMs: 700,
    brokenMs: 1000,
    spawnMs: 700,
    deathMs: 1500,
    knockbackTaken: 1.1,
  },

  /**
   * A grey wolf (towns 3, the road's band: "Wolves, an ogre, bandits", `docs/towns.md`): a dressing of
   * the charger role on the Crypt Hound's brain, for the road. Quicker on its feet and to turn than a
   * hound, a shorter, lower lunge that bites rather than bowls a hero over, and it comes again sooner:
   * where a hound is one rush to side-step, a pair of wolves keeps a hero moving. On a road a room's
   * Hounds are wolves (`ROAD_KINDS`).
   */
  wolf: {
    maxHp: 50,
    maxPoise: 4,
    radius: 0.45,
    height: 0.9,
    moveSpeed: 5.2,
    turnRateDeg: 380,
    chargeRange: 8,
    chargeMinRange: 2,
    telegraphMs: 700,
    trackFrac: 0.65,
    chargeSpeed: 13,
    chargeLength: 8,
    chargeDamage: 12,
    chargePush: 2,
    wallStunMs: 1800,
    recoveryMs: 600,
    cooldownMs: 1800,
    spawnMs: 600,
    deathMs: 1400,
    knockbackTaken: 1.1,
  },

  /**
   * A Tusked Boar (towns 6, the Druid Ruins' charger; Michael's A, 14 Dec): a dressing of the charger
   * role on the Crypt Hound's brain. A boar commits: its line locks early in the wind-up, so a hero who
   * reads it has time to step aside, but once it goes it runs farther and faster than a hound and gores
   * with its tusks (pierce). It meets a wall head first, so the punish window after one is the longest
   * of the chargers. A Druid Ruins room's Hounds are boars (`ROOM_KINDS`).
   */
  tuskedBoar: {
    maxHp: 70,
    maxPoise: 7,
    radius: 0.5,
    height: 1.0,
    moveSpeed: 4.0,
    turnRateDeg: 260,
    chargeRange: 11,
    chargeMinRange: 3,
    telegraphMs: 850,
    trackFrac: 0.4,
    chargeSpeed: 15,
    chargeLength: 14,
    chargeDamage: 16,
    chargePush: 3.8,
    wallStunMs: 3000,
    recoveryMs: 750,
    cooldownMs: 2400,
    spawnMs: 600,
    deathMs: 1500,
    knockbackTaken: 0.75,
  },

  /**
   * A Goblin Cutter (E1i, the Goblin Warrens' fodder; Michael's A, 19 Nov): a Skeleton Warrior's
   * dressing for the Warrens, on the same brain with its own numbers. Lighter and quicker than a
   * skeleton: less health and poise, a shorter wind-up and a lighter cut, so it comes in packs.
   */
  cutter: {
    maxHp: 40,
    maxPoise: 4,
    radius: 0.36,
    height: 1.2,
    moveSpeed: 4.2,
    turnRateDeg: 480,
    windupTurnRateDeg: 130,
    holdDistance: 3.8,
    attackRange: 1.5,
    maxAttackers: 2,
    telegraphMs: 480,
    slashActiveMs: 120,
    betweenSlashesMs: 260,
    recoveryMs: 600,
    attackCooldownMs: 800,
    damage: 7,
    reach: 1.75,
    arcDeg: 100,
    spawnMs: 600,
    deathMs: 1400,
    groupMin: 3,
    groupMax: 5,
    respawnDelayMs: 2500,
    knockbackTaken: 1.3,
  },

  /**
   * A Barrow Skirmisher (W1, Michael's A, 17 Nov): a Skeleton Archer's dressing for the Warden's hall,
   * the blade's job (1.3's skirmisher): quick, light, keeping farther off than an archer, and any melee
   * blow that lands staggers it. Same brain as the archer, its own numbers.
   */
  skirmisher: {
    maxHp: 32,
    maxPoise: 4,
    radius: 0.4,
    height: 1.55,
    moveSpeed: 3.6,
    turnRateDeg: 420,
    aimMs: 700,
    aimTrackFrac: 0.7,
    shootRecoverMs: 400,
    cooldownMs: 2200,
    arrowSpeed: 24,
    damage: 7,
    fleeDistance: 6.5,
    floorRange: 16,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 1.2,
  },

  /** Brute: tanky, high poise; telegraphed overhead slam (brief: 1,000 ms ground circle). */
  /**
   * The Skeleton Shieldbearer (E1b, the shield role): a front arc that blocks swings and arrows, a
   * short bash that staggers, a slow turn. Weak to a flank or a backstab, a heavy that breaks its
   * guard, and magic, which its shield does not stop.
   */
  shieldbearer: {
    maxHp: 80,
    maxPoise: 10,
    radius: 0.46,
    height: 1.6,
    moveSpeed: 2.6,
    /** Slow, so a hero who circles it reaches its side. */
    turnRateDeg: 140,
    windupTurnRateDeg: 50,
    /** Closes to this range, then winds up the bash. */
    attackRange: 1.9,
    /** Red, as a strike: the shield drawn back. */
    telegraphMs: 700,
    /** The bash: a short shove line in front, heavy, so it staggers whoever it meets. */
    bashReach: 2.6,
    bashArcDeg: 40,
    bashDamage: 12,
    bashPush: 2.2,
    bashActiveMs: 160,
    recoveryMs: 900,
    attackCooldownMs: 1500,
    /** The arc its shield covers, centred on where it faces. */
    guardArcDeg: 130,
    /** How long a heavy that meets its shield leaves the guard down. */
    guardBreakMs: 2500,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 0.6,
  },

  /**
   * The Crypt Hound (E1c, the charger): winds up with a yellow line along its path, rushes it and
   * knocks down whoever it meets; a wall it meets stuns it for a punish window. A sidestep is the answer.
   */
  hound: {
    maxHp: 45,
    maxPoise: 5,
    radius: 0.45,
    height: 1.0,
    moveSpeed: 4.4,
    turnRateDeg: 320,
    /** It starts a rush at a hero closer than this and farther than chargeMinRange, in its line of sight. */
    chargeRange: 9,
    chargeMinRange: 2.5,
    /** The line follows the hero for the first trackFrac of the windup, then locks: sidestep late. */
    telegraphMs: 800,
    trackFrac: 0.6,
    chargeSpeed: 13,
    /** How far the rush runs, and so how long the line is. */
    chargeLength: 11,
    chargeDamage: 14,
    /** Metres of shove: knocked down and away. */
    chargePush: 3.5,
    /** The punish window after it meets a wall. */
    wallStunMs: 2200,
    recoveryMs: 700,
    cooldownMs: 2200,
    spawnMs: 600,
    deathMs: 1400,
    knockbackTaken: 1,
  },

  /**
   * The Bone Priest (E1e, the leader): hangs behind its group and every few seconds chants over a
   * fallen skeleton, which stands up again at part health. It fights no one; it dies first.
   */
  priest: {
    maxHp: 55,
    maxPoise: 4,
    radius: 0.4,
    height: 1.65,
    moveSpeed: 2.5,
    turnRateDeg: 300,
    /** It keeps about this far from the nearest hero, behind the pack. */
    keepDistance: 8,
    /** Remains farther than this from it are out of its reach. */
    raiseRange: 12,
    /** Between one raising and the next (its cooldown). */
    raiseEveryMs: 4000,
    /** The chant: a violet glow on the remains, then they stand. */
    chantMs: 1500,
    /** The health a raised skeleton stands with, of its full. */
    raiseHp: 0.5,
    recoveryMs: 500,
    spawnMs: 700,
    deathMs: 1600,
    knockbackTaken: 1,
  },

  /**
   * The Wraith (E1d, the caster): floats at range and channels a violet circle at a hero's feet that
   * Chills whoever stands in it as it lands (`chill`). Any hit breaks the channel: ranged beats magic.
   */
  wraith: {
    maxHp: 45,
    maxPoise: 3,
    radius: 0.4,
    height: 1.7,
    moveSpeed: 2.6,
    turnRateDeg: 280,
    /** It keeps about this far from the nearest hero. */
    keepDistance: 9,
    /** It casts at a hero within this. */
    castRange: 14,
    circleRadius: 2,
    /** The channel, from the circle appearing to its landing (the lag grace is added on top). */
    channelMs: 1600,
    cooldownMs: 3500,
    recoveryMs: 700,
    /** How long a broken channel leaves it reeling. */
    brokenMs: 900,
    spawnMs: 700,
    deathMs: 1500,
    knockbackTaken: 1.2,
  },

  /**
   * The Barrow Knight (E1f, the elite): a Shieldbearer and a Hound in one. It rushes along its yellow
   * line behind its shield (nothing reaches it from the front then, not even a heavy or magic), meets a
   * wall as a Hound does, and otherwise fights as a Shieldbearer. One a room, from Hard or floor 2.
   */
  knight: {
    maxHp: 160,
    maxPoise: 18,
    radius: 0.5,
    height: 1.8,
    moveSpeed: 2.8,
    turnRateDeg: 130,
    windupTurnRateDeg: 45,
    attackRange: 2.0,
    telegraphMs: 750,
    bashReach: 2.8,
    bashArcDeg: 45,
    bashDamage: 16,
    bashPush: 2.6,
    bashActiveMs: 180,
    recoveryMs: 900,
    attackCooldownMs: 1800,
    guardArcDeg: 130,
    guardBreakMs: 2000,
    chargeRange: 10,
    chargeMinRange: 4,
    chargeTelegraphMs: 900,
    trackFrac: 0.6,
    chargeSpeed: 11,
    chargeLength: 12,
    chargeDamage: 20,
    chargePush: 4,
    wallStunMs: 2600,
    spawnMs: 800,
    deathMs: 1800,
    knockbackTaken: 0.4,
  },

  /**
   * Mini-bosses (G4, Michael's A, 4 Nov): a named elite, a Barrow Knight (a Bone Brute before the
   * Knight's tier) with a crown, a name and more health, at most one a floor. It waits in the fight
   * room nearest the rest room's door, so the last room before the rest is the floor's hard one.
   * Generated floors only; the arena never meets one.
   */
  miniboss: {
    enabled: true,
    /** Its health over its kind's (after the portal's and the party's scaling). */
    healthMult: 3,
    /** From this room tier a Knight wears the crown; below it a Brute does. */
    knightFromTier: 1,
    /**
     * A treasure room's guard (G5's C, Michael's B, 5 Nov): a mini-boss's numbers, smaller. It rises
     * when a hero first steps into the room once its portcullis is up: a crowned elite at the chest
     * with this health over its kind's, and guardPack Skeleton Warriors between it and the door.
     */
    treasureGuard: true,
    guardHealthMult: 1.75,
    guardPack: 2,
  },

  brute: {
    maxHp: 320,
    maxPoise: 22,
    radius: 0.7,
    height: 2.3,
    moveSpeed: 2.7,
    turnRateDeg: 200,
    slamRange: 2.8,
    /** Slam lands this far in front of the brute, in a circle of slamRadius. */
    slamOffset: 1.7,
    slamRadius: 2.2,
    telegraphMs: 1000,
    /** The brute keeps turning toward you for this fraction of the telegraph. */
    trackFrac: 0.4,
    slamActiveMs: 160,
    recoveryMs: 1400,
    cooldownMs: 1500,
    damage: 28,
    knockbackDealt: 2.2,
    spawnMs: 900,
    deathMs: 2000,
    knockbackTaken: 0.25,
  },

  /** The Warden: two-phase mini-boss; sweep, slam, and a roar that summons at 50% health (brief). */
  warden: {
    /** The Sweepbreaker Greaves (W1, a signature drop): a hero wearing them clears a low attack this much lower. */
    greavesClearLessM: 0.2,
    maxHp: 2000,
    maxPoise: 40,
    radius: 1.0,
    height: 3.1,
    moveSpeed: 2.4,
    turnRateDeg: 150,
    sweepRange: 4.6,
    sweepRadius: 5.2,
    sweepArcDeg: 130,
    sweepTelegraphMs: 900,
    sweepActiveMs: 220,
    sweepRecoveryMs: 750,
    sweepDamage: 22,
    slamOffset: 2.6,
    slamRadius: 3.2,
    slamTelegraphMs: 1200,
    slamActiveMs: 160,
    slamRecoveryMs: 1100,
    /** Beyond this distance it slams where you stand instead of walking over. */
    farSlamDistance: 8,
    farSlamMaxRange: 11,
    cooldownMs: 1100,
    /** The slice's second phase quickened its telegraphs this much; only the Warden's figure still reads it. */
    phase2TelegraphScale: 0.85,
    roarMs: 1600,
    /**
     * W1 (`docs/bosses.md` 2.3; Michael, 17 Nov, A on its adds): phase 2's roar raises adds weak to a
     * style instead of the raised dead, one fewer than the heroes and at least one, in the order a Mortar
     * Guard (magic's), a Grave Cantor (the archer's), then a Barrow Skirmisher (the blade's). `adds` is
     * the most it raises.
     */
    adds: 3,
    /**
     * W1's tuning to 1.2's bar (Session 245, Saltmarsh's bench): under the rules its health is
     * `rulesHpMult` of `maxHp` and a slam (the far and rolling ones too) deals `rulesSlamDamage`, so a
     * lone hero's fight is longer without the slam deciding it.
     */
    rulesHpMult: 2.1,
    rulesSlamDamage: 20,
    /**
     * E1g, three phases: at `phase2At` of its health it roars and raises the dead from the hall's edges;
     * at `phase3At` it roars again and fights faster, with a rolling slam of `chainSlams` circles.
     */
    phase2At: 0.6,
    phase3At: 0.3,
    /** How far from the Warden the dead rise, at most; nearer where a wall is closer. */
    raiseRadius: 9,
    phase3CooldownMs: 450,
    phase3TelegraphScale: 0.75,
    phase3SpeedScale: 1.3,
    /** Phase 3's rolling slam: each circle `chainStepM` beyond the last, each telegraphed `chainTelegraphMs`. */
    chainSlams: 3,
    chainStepM: 3.4,
    chainTelegraphMs: 500,
    chainChance: 0.5,
    knockbackDealt: 2.8,
    spawnMs: 1500,
    deathMs: 3000,
    knockbackTaken: 0.1,
  },

  /**
   * The Hollow King (G4b; Michael's A, 4 Nov): the Hollow Crown's own boss, in place of the Warden at
   * the end of its run. Phase 1 is a three-step sword string (red cones) up close and, at range, his
   * crown thrown along a yellow line, out and back, striking each hero it passes once a way. Phases 2
   * and 3 (Barrow Knights and violet circles; a dimmed hall and a sweeping crown) come next.
   */
  king: {
    /** He ends the Hollow Crown's run; off, the Warden does, as before G4b. */
    hollowCrown: true,
    /**
     * K1 (`docs/bosses.md` 2.4): phase 2's roar also raises `crownbearers` Crownbearers, and while one
     * channels his thrown crown comes back to his hand ready to be thrown again at once.
     */
    crownbearers: 1,
    /**
     * The Crown-catcher Buckler (K1, a signature drop): a parry of the thrown crown sends it back at
     * him for `crownCatchMult` of what it would have dealt, and `crownCatchPoise` off his poise.
     */
    crownCatchMult: 3,
    crownCatchPoise: 15,
    maxHp: 2400,
    maxPoise: 40,
    radius: 0.8,
    height: 2.7,
    moveSpeed: 2.8,
    turnRateDeg: 170,
    /** The sword string: `stringSteps` cones, the first telegraphed `stringTelegraphMs`, each after `stringNextMs`. */
    stringRange: 3.4,
    stringReach: 3.8,
    stringArcDeg: 110,
    stringSteps: 3,
    stringTelegraphMs: 700,
    stringNextMs: 380,
    stringActiveMs: 160,
    stringDamage: 16,
    stringRecoveryMs: 800,
    /** The thrown crown: from `crownMinRange`, along a line `crownRange` long, at `crownSpeed`, `crownRadius` wide. */
    crownMinRange: 6,
    crownRange: 15,
    crownTelegraphMs: 900,
    crownSpeed: 16,
    crownRadius: 0.9,
    crownDamage: 20,
    crownPush: 1.5,
    crownRecoveryMs: 600,
    cooldownMs: 1000,
    /**
     * Phase 2 at `phase2At` of his health: a roar raises `knights` Barrow Knights round the hall, and
     * from then on some of his turns (`circlesChance`) put a violet circle under every hero standing,
     * landing after `circlesChannelMs` (and the lag grace) for `circlesDamage` and a Chill.
     */
    phase2At: 0.6,
    phase3At: 0.3,
    roarMs: 1600,
    knights: 2,
    raiseRadius: 8,
    circlesChance: 0.3,
    circlesRange: 18,
    circlesRadius: 1.8,
    circlesChannelMs: 1400,
    circlesDamage: 14,
    circlesRecoveryMs: 700,
    /**
     * Phase 3 at `phase3At`: the hall dims (in the browser, `kingDim` of the exposure), he is quicker
     * (`phase3*`), and his crown can sweep a wide arc round him (`sweep*`, yellow) instead of a cut.
     */
    phase3TelegraphScale: 0.75,
    phase3SpeedScale: 1.3,
    phase3CooldownMs: 500,
    sweepChance: 0.4,
    sweepRadius: 7.5,
    sweepArcDeg: 240,
    sweepTelegraphMs: 1000,
    sweepActiveMs: 240,
    sweepDamage: 22,
    sweepRecoveryMs: 800,
    knockbackDealt: 1.2,
    spawnMs: 1500,
    deathMs: 3000,
    knockbackTaken: 0.15,
  },

  /**
   * Chief Grubnose's horn (G2b): a Nest Slinger, a Goblin Slinger on the hall's piles behind its sacks,
   * warded (arrows harder, spells turned aside: the archer's job); a Slinger's numbers of its own.
   */
  nestSlinger: {
    maxHp: 34,
    maxPoise: 3,
    radius: 0.36,
    height: 1.2,
    moveSpeed: 3,
    turnRateDeg: 420,
    aimMs: 900,
    aimTrackFrac: 0.7,
    shootRecoverMs: 450,
    cooldownMs: 2400,
    arrowSpeed: 13,
    damage: 9,
    fleeDistance: 5,
    floorRange: 14,
    spawnMs: 600,
    deathMs: 1400,
    knockbackTaken: 1.3,
    lobGravity: 12,
  },

  /**
   * And the Pot-lid Crew: Pot-lid Goblins, armoured (a blade does little, a staff full: the mage's job),
   * that rush the mage first; a Pot-lid's numbers of their own.
   */
  potlidCrew: {
    maxHp: 55,
    maxPoise: 7,
    radius: 0.4,
    height: 1.25,
    moveSpeed: 3.2,
    turnRateDeg: 200,
    windupTurnRateDeg: 70,
    attackRange: 1.7,
    telegraphMs: 600,
    bashReach: 2.2,
    bashArcDeg: 40,
    bashDamage: 9,
    bashPush: 1.8,
    bashActiveMs: 150,
    recoveryMs: 800,
    attackCooldownMs: 1300,
    guardArcDeg: 100,
    guardBreakMs: 3000,
    spawnMs: 600,
    deathMs: 1400,
    knockbackTaken: 0.8,
  },

  /** Grubnose's loot pile (G2b): it stands, refilling his Nests, until the party smashes it. */
  lootPile: {
    maxHp: 220,
    maxPoise: 9999,
    radius: 0.9,
    height: 1.4,
    moveSpeed: 0,
    turnRateDeg: 0,
    spawnMs: 600,
    deathMs: 1500,
    knockbackTaken: 0,
  },

  /**
   * Chief Grubnose and his Pig (G1b; `docs/bosses.md` 2.5): the Saltmarsh Warrens' boss, a goblin chief
   * riding the War Pig. Phase 1, mounted: the Pig's charge, a red line with no rim, which a guard
   * that covers it stops dead (a stagger, the punish window), and the Chief's sling from the saddle at
   * the far hero after each charge. Off, the Warrens end on the Warden as before.
   */
  grubnose: {
    enabled: true,
    /**
     * To 1.2's bar (Session 277, once a brazier no longer kept him from the cornered charge): a lone
     * sword kills 10 of 16 in about 180 s, a duo in under half that. At 4000 the solo killed 2 of 16.
     */
    maxHp: 3000,
    maxPoise: 34,
    radius: 0.9,
    height: 2.1,
    moveSpeed: 4,
    turnRateDeg: 200,
    chargeRange: 13,
    chargeMinRange: 3.5,
    /**
     * A hero inside `chargeMinRange` this long (he backs off, but a wall can stop him) is charged
     * point-blank: cornered, the Pig never had a close attack, and stood still under free hits.
     */
    cornerMs: 1200,
    telegraphMs: 1000,
    trackFrac: 0.6,
    chargeSpeed: 13,
    chargeLength: 14,
    chargeDamage: 24,
    chargePush: 4.5,
    wallStunMs: 2400,
    recoveryMs: 900,
    cooldownMs: 1600,
    /** After a charge it slings at the farthest hero standing at least this far off. */
    slingMinRange: 6,
    aimMs: 800,
    aimTrackFrac: 0.7,
    shootRecoverMs: 400,
    arrowSpeed: 20,
    damage: 12,
    /** Unhorsed (G2b): at this share of health the Pig goes down and the Chief blows his horn. */
    phase2At: 0.6,
    roarMs: 1400,
    /**
     * Remounted (G3b): at this share of health the Pig gets up enraged and he climbs back on. Its
     * charges then come in runs of three, each turning at a wall or the end of its line after
     * `rushTelegraphMs`; the third has the orange rim (no guard stops it) and a wall stuns it.
     */
    phase3At: 0.3,
    rushTelegraphMs: 550,
    /** How far round him his horn's adds come in (G2b). */
    addRadius: 8,
    /** The horn's Pot-lid Crew (armoured, the staff's job) come only with a staff hero; else a Nest. */
    crewNeedsStaff: true,
    /** His loot pile (G2b), raised this far from him as he blows the horn: it pays the goblins. */
    pileRadius: 3,
    /** Each this long the pile stands while he is on foot, a fallen Nest is filled again. */
    pileRefillMs: 10000,
    /** Coin the pile spills when it falls, smashed or with him. */
    pileCoin: 40,
    /** His Slingshot Bracer (G3b, the warded job's drop): its wearer's arrows against goblins. */
    bracerArrowMult: 1.25,
    /** His Horn (G3b, the boss job's drop), in the neck slot: charges a floor its wearer takes without a stagger. */
    hornCharges: 3,
    /** On foot, his looted string: two cuts of edge, a red telegraph, the tank's to take. */
    stringTelegraphMs: 700,
    stringActiveMs: 160,
    stringBetweenMs: 380,
    stringRecoveryMs: 900,
    stringCooldownMs: 1100,
    stringDamage: 18,
    stringReach: 2.4,
    stringArcDeg: 120,
    stringRange: 2,
    spawnMs: 900,
    deathMs: 2200,
    knockbackTaken: 0.2,
  },

  /**
   * The Gravehand (H1; `docs/bosses.md` 2.1): a floating bone hand that ends Mossgate Barrow. It
   * hangs `hoverM` up, out of a blade's reach (only arrows and spells touch it there), and drifts
   * after a hero. Phase 1's gestures: the palm slam (a circle with the orange rim: a jump does not
   * clear it, a dodge out does), after which the palm rests on the floor `slamRestMs` taking
   * `restDamageTaken` of every hit; the backhand sweep (a low cone along the ground: jump it or block
   * it); and the flick (`flickShards` bone shards in a yellow fan at one hero).
   */
  gravehand: {
    /** Mossgate Barrow ends on it; off, the Warden does, as before H1. */
    enabled: true,
    maxHp: 2300,
    maxPoise: 40,
    radius: 1.1,
    height: 1.6,
    moveSpeed: 3.2,
    turnRateDeg: 160,
    /** Height of its palm above the floor while it floats: over a blade's reach. */
    hoverM: 3.5,
    /** It drifts to hang this far short of its hero. */
    followM: 2.2,
    /**
     * Metres a tick its body may shove a hero, under a hero's radius: come down on a hero by a wall,
     * a bigger shove put their middle into the stone and out its far side (Session 224).
     */
    shoveMaxM: 0.15,
    /** Palm slam: picked within `slamRange`, a circle `slamRadius` across where the hero stood, wound up `slamTelegraphMs`. */
    slamRange: 7,
    slamRadius: 2.4,
    slamTelegraphMs: 1100,
    /** For this share of the wind-up the circle follows its hero; then it locks and the hand drops. */
    slamTrackFrac: 0.55,
    slamActiveMs: 200,
    slamDamage: 26,
    slamPush: 3,
    /** The palm rests on the floor after a slam: the punish window. */
    slamRestMs: 1000,
    restDamageTaken: 1.5,
    /** Backhand sweep: a low cone along the ground, `sweepRadius` and `sweepArcDeg`, wound up `sweepTelegraphMs`. */
    sweepRange: 4.5,
    sweepRadius: 5,
    sweepArcDeg: 120,
    sweepTelegraphMs: 900,
    sweepActiveMs: 220,
    sweepDamage: 18,
    sweepPush: 2.5,
    sweepRecoveryMs: 700,
    /** Flick: `flickShards` shards in a fan `flickArcDeg` wide at one hero from `flickMinRange`, wound up `flickTelegraphMs`. */
    flickMinRange: 4,
    flickRange: 16,
    flickShards: 3,
    flickArcDeg: 30,
    flickTelegraphMs: 700,
    flickDamage: 12,
    flickSpeed: 18,
    flickRecoveryMs: 500,
    /**
     * Phase 2 (H2) at `phase2At` of its health: a roar of `roarMs`, and it twists its rings off, one a
     * hero (at most three: Iron, then Silver, then Bone), dropping `ringRadius` round it. While a
     * Silver Ring channels its ward, the hand takes `wardTaken` of every hit.
     */
    phase2At: 0.6,
    roarMs: 1600,
    ringRadius: 7,
    wardTaken: 0.5,
    /**
     * The grab (H2), phase 2 on: a red ring with the orange rim round its hero within `grabRange`,
     * following them for half of `grabTelegraphMs`, then locked. Caught, a hero is held `grabHoldMs`,
     * squeezed `squeezeDamage` each `squeezeEveryMs`. It lets go to a partner's heavy, to
     * `grabBreakDamage` dealt to it, or to `grabEscapePresses` dodge presses each at least
     * `grabBeatMs` after the last (a press sooner starts the count again: mashing does not work).
     */
    grabChance: 0.35,
    grabRange: 8,
    grabRadius: 1.6,
    grabTelegraphMs: 1000,
    grabHoldMs: 3000,
    squeezeDamage: 5,
    squeezeEveryMs: 1000,
    grabBreakDamage: 40,
    grabEscapePresses: 3,
    grabBeatMs: 250,
    /** Untouchable this long after a hero gets out, so the same grip cannot close on them at once. */
    grabFreedInvulnMs: 500,
    /** The Grave-cloth Wraps (H3, a signature drop): a hero wearing them is held only this long. */
    looseGripMs: 1500,
    /** Phase 3's shatter flick (H3): each shard that lands splits into two, `shatterSplitDeg` either side, flying `shatterFlightS` more. */
    shatterSplitDeg: 35,
    shatterFlightS: 0.4,
    /**
     * Phase 3 (H3) at `phase3At`: a roar, and it clenches into a fist. Its palm rests `phase3RestMs`
     * instead of `slamRestMs`, and some turns (`knuckleChance`) roll a knuckle chain: `knuckles`
     * circles `knuckleRadius` across, each `knuckleStepM` beyond the last along the line to its hero,
     * the first wound up `knuckleTelegraphMs`, each next `knuckleNextMs`; blunt, low (a jump clears
     * it), with the orange rim. Every ring kind with an add still standing rises once more.
     */
    phase3At: 0.3,
    phase3RestMs: 900,
    knuckleChance: 0.4,
    knuckleRange: 9,
    knuckles: 3,
    knuckleRadius: 1.8,
    knuckleStepM: 2.8,
    knuckleTelegraphMs: 900,
    knuckleNextMs: 420,
    knuckleDamage: 20,
    knuckleRecoveryMs: 700,
    /** Its picks between slam and sweep when both are in reach. */
    sweepChance: 0.4,
    cooldownMs: 900,
    knockbackDealt: 2,
    spawnMs: 1500,
    deathMs: 3000,
    knockbackTaken: 0.05,
  },

  /**
   * The Gravehand's rings (H2; `docs/bosses.md` 2.1), its phase-2 adds, one of each weakness. The Iron
   * Ring (armoured: the mage's) rolls at a hero, a slow charger's line, blunt; numbers over the
   * Hound's.
   */
  ironRing: {
    maxHp: 170,
    maxPoise: 30,
    radius: 0.6,
    height: 1.3,
    moveSpeed: 2.4,
    turnRateDeg: 200,
    chargeRange: 8,
    chargeMinRange: 2,
    telegraphMs: 1000,
    trackFrac: 0.6,
    chargeSpeed: 7,
    chargeLength: 8,
    chargeDamage: 16,
    chargePush: 3,
    wallStunMs: 1600,
    recoveryMs: 900,
    cooldownMs: 2000,
    spawnMs: 900,
    deathMs: 1400,
    knockbackTaken: 0.3,
  },

  /**
   * The Silver Ring (H2; warded: the archer's): floats `keepDistance` from the party and channels a
   * violet ward on the hand for `wardMs` at a time; any hit that lands breaks it, and its ward turns a
   * spell aside, so an arrow is the answer.
   */
  silverRing: {
    maxHp: 90,
    maxPoise: 10,
    radius: 0.45,
    height: 2.2,
    moveSpeed: 3,
    turnRateDeg: 240,
    keepDistance: 9,
    wardMs: 6000,
    cooldownMs: 1500,
    spawnMs: 900,
    deathMs: 1400,
    knockbackTaken: 0.6,
  },

  /**
   * The Bone Ring (H2; the skirmisher: the melee hero's): small and quick, a skeleton warrior's cut on
   * a body with almost no poise, so one blow staggers it.
   */
  boneRing: {
    maxHp: 60,
    maxPoise: 1,
    radius: 0.35,
    height: 0.8,
    moveSpeed: 5.5,
    turnRateDeg: 400,
    spawnMs: 700,
    deathMs: 1200,
    knockbackTaken: 1.2,
  },

  /**
   * The Briar Heart (towns 6, the Druid Ruins' boss; Michael's A, 14 Dec, `docs/bosses.md` 2.6): the
   * heart of the grove's oldest oak, rooted at its hall's centre, never moving until its last phase.
   * Its bark is closed and takes `barkTaken` of every hit, except for `barkOpenMs` after the third of a
   * Thorn lash string, when it takes `barkOpenTaken`: melee stands in front to punish the opening.
   * The lash: `lashSteps` edge cones at the hero in front, blockable, no rim (the tank's string).
   */
  briarHeart: {
    maxHp: 2400,
    maxPoise: 60,
    radius: 1.1,
    height: 3.6,
    moveSpeed: 0,
    turnRateDeg: 70,
    /** Its turn while a lash winds up: slow, so a step round it is a way out. */
    windupTurnRateDeg: 30,
    barkTaken: 0.4,
    barkOpenTaken: 1.5,
    barkOpenMs: 1500,
    /** The Thorn lash: `lashSteps` cones, the first wound up `lashTelegraphMs`, each next after `lashNextMs`. */
    lashRange: 4.2,
    lashReach: 4.6,
    lashArcDeg: 80,
    lashSteps: 3,
    lashTelegraphMs: 850,
    lashNextMs: 500,
    lashActiveMs: 180,
    lashDamage: 16,
    lashPush: 1.5,
    lashRecoveryMs: 900,
    /**
     * The Root ring: a violet circle at its feet for `ringTelegraphMs`, then a wave rolling out along
     * the floor at `ringSpeed` to `ringRadius`; low, so a jump clears it, and a hero it reaches on the
     * ground is Rooted (`rootHero`) and takes `ringDamage`. The first `ringFirstMs` into the fight, then
     * every `ringEveryMs`.
     */
    ringRadius: 10,
    ringSpeed: 6,
    /** How deep the rolling front is: a hero this far behind it has been passed. */
    ringBand: 1,
    ringTelegraphMs: 900,
    ringDamage: 8,
    ringFirstMs: 4000,
    ringEveryMs: 9000,
    ringRecoveryMs: 600,
    /**
     * Phase 2's bramble wall: once a Root ring has rolled out, a ring of thorns stands where it stopped
     * for `thornLifeMs`, posts of `thornPostRadius` every `thornSpacingM` round it, `thornHeightM` tall
     * (over a jump and a double jump), open in `thornGaps` gaps `thornGapM` wide at random angles, so a
     * hero who jumped the ring must still pick a gap. A hero who touches it takes `thornDamage` (blunt),
     * once a wall.
     */
    thornLifeMs: 4000,
    thornPostRadius: 0.5,
    thornSpacingM: 1,
    thornHeightM: 2.2,
    thornGaps: 3,
    thornGapM: 3,
    thornDamage: 6,
    /**
     * The seed volley (the Briar Spitter's lob, grown): three pods at the two heroes farthest from it,
     * at least `seedMinRange` off, yellow circles of `seedRadius` for `seedAimMs` that land (pierce,
     * from above: a dodge out, not a jump) after the lag grace. A lone hero takes all three, a spread
     * `seedSpread` apart across the line from the Heart. At most every `seedEveryMs`.
     */
    seedMinRange: 6,
    seedRange: 22,
    seedRadius: 1.4,
    seedSpread: 2.4,
    seedAimMs: 1000,
    seedDamage: 12,
    seedEveryMs: 5000,
    seedRecoveryMs: 700,
    /** Between one string and the next (its cooldown). */
    cooldownMs: 2200,
    /**
     * Phase 2, the stones wake (`docs/bosses.md` 2.6): at `phase2At` of its health it roars for
     * `roarMs` and raises its adds, one of each weakness up to the heroes there (a solo hero one, a duo
     * two), `addRadius` out: a Stone-singer first. While any Stone-singer channels it mends
     * `mendPerS` of its health a second and its bark does not open.
     */
    phase2At: 0.6,
    roarMs: 1400,
    addRadius: 9,
    mendPerS: 0.01,
    /** How many Thornlings its knot is (the third add, for a trio). */
    knot: 3,
    /**
     * Phase 3, uprooted: at `phase3At` of its health it roars for `uprootMs` as it tears itself out of
     * the floor, then walks on its roots at `uprootedSpeed` (slower than a Mossback Treant) to the hero
     * it means, lashing in reach. The stones go dark: no more mending, no bramble walls, and the
     * Stone-singers flee. Its Root ring comes every `uprootedRingEveryMs` from wherever it stands.
     */
    phase3At: 0.3,
    uprootMs: 1600,
    uprootedSpeed: 1.4,
    uprootedRingEveryMs: 12000,
    /**
     * Uprooted, on its way: with a hero within `stompRadius` it stamps its roots, a red circle at its
     * feet for `stompTelegraphMs` that lands low (blunt, blockable; a jump clears it) for `stompDamage`,
     * at most every `stompEveryMs`, and its bark stands open after it as after a lash string. Its lash
     * string's last lash gains the orange rim: heavy, it breaks a guard (dodge, do not block).
     */
    stompRadius: 3.2,
    stompTelegraphMs: 800,
    stompDamage: 20,
    stompEveryMs: 5000,
    stompRecoveryMs: 700,
    spawnMs: 1200,
    deathMs: 2600,
    knockbackTaken: 0,
  },

  /**
   * A knot Thornling (towns 6, the Briar Heart's phase 2 add; `docs/bosses.md` 2.6): the Thornling knot
   * comes `briarHeart.knot` at a time, quicker than the Ruins' own and on the Skeleton Warrior's brain.
   * The blade's job, as the Barrow Skirmisher is: any melee blow that lands staggers one. They run at the
   * archer first while one stands.
   */
  knotling: {
    maxHp: 40,
    maxPoise: 3,
    radius: 0.36,
    height: 1.2,
    moveSpeed: 5.2,
    turnRateDeg: 540,
    windupTurnRateDeg: 150,
    holdDistance: 3.2,
    attackRange: 1.5,
    maxAttackers: 3,
    telegraphMs: 440,
    slashActiveMs: 120,
    betweenSlashesMs: 240,
    recoveryMs: 560,
    attackCooldownMs: 760,
    damage: 6,
    reach: 1.8,
    arcDeg: 110,
    spawnMs: 650,
    deathMs: 1300,
    /** Fodder's group numbers, unread: the Heart raises its knot, no room composes one. */
    groupMin: 3,
    groupMax: 3,
    respawnDelayMs: 2500,
    knockbackTaken: 1.35,
  },

  /**
   * A Bark Elder (towns 6, the Briar Heart's phase 2 add; `docs/bosses.md` 2.6): a Barkshield grown old,
   * plated in bark, on the Shieldbearer's brain. Armoured (a blade does little, a staff full: the mage's
   * job), it walks at the mage first while one stands, as the Pot-lid Crew does: slower and heavier than
   * a Barkshield, its slab as broad, harder to shove.
   */
  barkElder: {
    maxHp: 170,
    maxPoise: 18,
    radius: 0.55,
    height: 1.95,
    moveSpeed: 2,
    turnRateDeg: 110,
    windupTurnRateDeg: 40,
    attackRange: 2,
    telegraphMs: 820,
    bashReach: 2.8,
    bashArcDeg: 46,
    bashDamage: 16,
    bashPush: 2.6,
    bashActiveMs: 170,
    recoveryMs: 1000,
    attackCooldownMs: 1700,
    guardArcDeg: 150,
    guardBreakMs: 3000,
    spawnMs: 900,
    deathMs: 1800,
    knockbackTaken: 0.3,
  },

  /**
   * A Stone-singer (towns 6, the Briar Heart's phase 2 add; `docs/bosses.md` 2.6): the Grove Speaker's
   * figure, warded (arrows 1.5x, spells turned aside): the archer's job. It keeps `keepDistance` from
   * the heroes and, while its Heart stands, channels a violet circle at its own feet for `channelMs`,
   * then rests `cooldownMs`. While it channels the Heart mends and its bark stays shut. Any hit that
   * lands breaks the channel.
   */
  stoneSinger: {
    maxHp: 90,
    maxPoise: 10,
    radius: 0.4,
    height: 1.8,
    moveSpeed: 2.8,
    turnRateDeg: 240,
    keepDistance: 9,
    channelMs: 6000,
    cooldownMs: 2500,
    spawnMs: 900,
    deathMs: 1600,
    knockbackTaken: 1,
  },

  /**
   * The Ossuary Mason (M1; `docs/bosses.md` 2.2): a hulking skeleton with a maul that ends Emberhall.
   * Tanky by rule, not by health: while any of its `wardstones` stand it is Bound and takes
   * `boundTaken` of every hit, so the party's damage goes into the stones first. Phase 1: the maul
   * string (`stringSteps` blockable blunt cones at the front hero) and the hod throw (a rimmed circle
   * where a skull-load lands, at a hero `hodMinRange` or more away). Its adds (M2) and phases (M3) come next.
   */
  mason: {
    /** Emberhall ends on it; off, the Warden does, as before M1. */
    enabled: true,
    maxHp: 2600,
    maxPoise: 50,
    radius: 0.95,
    height: 3.2,
    moveSpeed: 2.4,
    turnRateDeg: 150,
    /** Taken of every hit while a Wardstone stands. */
    boundTaken: 0.25,
    /** Wardstones raised round the hall as it wakes, `wardstoneRadius` from it. */
    wardstones: 3,
    wardstoneRadius: 7,
    /**
     * Its adds (M2), raised with the stones: `guards` Mortar Guards near it and `chanters` Bone Chanters
     * at `chanterRadius`, each up to one fewer than the heroes standing (one at least), so a trio meets two.
     */
    guards: 2,
    chanters: 2,
    guardRadius: 4,
    chanterRadius: 11,
    /** The maul string: `stringSteps` cones, the first wound up `stringTelegraphMs`, each next after `stringNextMs`. */
    stringRange: 3.2,
    stringReach: 3.6,
    stringArcDeg: 100,
    stringSteps: 3,
    stringTelegraphMs: 800,
    stringNextMs: 450,
    stringActiveMs: 180,
    stringDamage: 18,
    /** The third swing comes over the top: heavier and pushes. */
    overheadDamage: 26,
    stringPush: 2,
    stringRecoveryMs: 1000,
    /** The hod throw: a skull-load lands on a circle where its hero stood, `hodRadius` across, after `hodTelegraphMs`. */
    hodMinRange: 6,
    hodRange: 16,
    hodRadius: 2,
    hodTelegraphMs: 1200,
    hodDamage: 20,
    hodPush: 2,
    hodRecoveryMs: 700,
    /**
     * Phase 2 at `phase2At` (M3): a roar raises `phase2Guards` more Mortar Guards (one fewer than the
     * heroes, as M2's, but none for a lone hero), and from then on some of its turns (`groutChance`) put a violet circle of grout
     * under every hero within `groutRange`, landing after `groutChannelMs` (and the lag grace) for
     * `groutDamage` and a Chill.
     */
    phase2At: 0.6,
    phase3At: 0.3,
    roarMs: 1600,
    phase2Guards: 2,
    groutChance: 0.35,
    groutRange: 18,
    groutRadius: 1.8,
    groutChannelMs: 1400,
    groutDamage: 10,
    groutRecoveryMs: 700,
    /**
     * Phase 2's bone ridges: each overhead raises a short wall (`ridgeLengthM` by `ridgeThickM`,
     * `ridgeHeightM` tall, over a jump and an arrow) across its swing, `ridgeAheadM` past the maul's
     * reach, so it splits the hall behind the hero it struck. It stands `ridgeLifeMs`; at most
     * `maxRidges` stand at once (the oldest crumbles), and all of them crumble when the Mason falls.
     */
    ridgeLengthM: 5,
    ridgeThickM: 0.8,
    ridgeHeightM: 2.2,
    ridgeAheadM: 1.5,
    ridgeLifeMs: 12000,
    maxRidges: 3,
    /**
     * Phase 3 at `phase3At`: the Wardstones go out for good (never Bound again, none raised), and it
     * enrages: its string runs `enragedSteps` swings, and the last lands as a slam whose shockwave
     * rolls `shockwaveRadius` round it, low (jump it), for `shockwaveDamage`.
     */
    enragedSteps: 4,
    shockwaveRadius: 5.5,
    shockwaveDamage: 16,
    shockwavePush: 2.5,
    cooldownMs: 1100,
    knockbackDealt: 2,
    spawnMs: 1500,
    deathMs: 3000,
    knockbackTaken: 0.05,
  },

  /** A Mortar Guard (M2): a plated Shieldbearer (its shield, bash and turn are `shieldbearer`'s), armoured: the mage's job. */
  mortarGuard: {
    maxHp: 150,
    maxPoise: 30,
    radius: 0.5,
    height: 2,
    moveSpeed: 2.2,
    turnRateDeg: 140,
    spawnMs: 900,
    deathMs: 1500,
    knockbackTaken: 0.3,
  },

  /**
   * A Bone Chanter (M2): a Wraith's body, warded (arrows 1.5x, spells turned aside): the archer's job.
   * It keeps `keepDistance` from the heroes; when a Wardstone has fallen it walks within
   * `rebuildRange` and channels a violet circle on it for `rebuildMs`, which stands it back up at
   * `rebuildHpFrac` of its health. Any hit that lands breaks the channel.
   */
  chanter: {
    maxHp: 80,
    maxPoise: 12,
    radius: 0.4,
    height: 2.1,
    moveSpeed: 3,
    turnRateDeg: 240,
    keepDistance: 9,
    rebuildRange: 14,
    rebuildMs: 5000,
    rebuildHpFrac: 1,
    cooldownMs: 1500,
    /** The Gallery Longbow (the Mason's signature bow, Michael's A, 17 Nov): an arrow of it that breaks a rebuild stuns the Chanter this long. */
    galleryStunMs: 1000,
    spawnMs: 900,
    deathMs: 1400,
    knockbackTaken: 0.6,
  },

  /**
   * A Crownbearer (K1): a Wraith's body, warded (arrows 1.5x, spells turned aside): the archer's job.
   * It keeps `keepDistance` from the heroes and, while its King stands, channels a violet circle at
   * its own feet for `channelMs`, then rests `cooldownMs`. While it channels the King's crown returns
   * to his hand ready to throw. Any hit that lands breaks the channel.
   */
  crownbearer: {
    maxHp: 90,
    maxPoise: 12,
    radius: 0.4,
    height: 2.1,
    moveSpeed: 3,
    turnRateDeg: 240,
    keepDistance: 10,
    channelMs: 6000,
    cooldownMs: 2000,
    spawnMs: 900,
    deathMs: 1400,
    knockbackTaken: 0.6,
  },

  /**
   * A Grave Cantor (W1, Michael's A, 17 Nov): a Bone Priest's dressing for the Warden's hall, warded
   * (arrows 1.5x, spells turned aside): the archer's job. It raises the fallen as the Priest does, on
   * the Priest's brain with its own numbers, and an arrow or a stagger breaks the chant.
   */
  cantor: {
    maxHp: 80,
    maxPoise: 6,
    radius: 0.4,
    height: 1.75,
    moveSpeed: 2.5,
    turnRateDeg: 300,
    keepDistance: 10,
    raiseRange: 14,
    raiseEveryMs: 5000,
    chantMs: 2500,
    raiseHp: 0.5,
    recoveryMs: 500,
    spawnMs: 900,
    deathMs: 1600,
    knockbackTaken: 0.8,
  },

  /** A Wardstone (M1): a pillar of bound bone that holds the Mason Bound. Any style breaks it; it never moves or strikes. */
  wardstone: {
    maxHp: 260,
    maxPoise: 9999,
    radius: 0.7,
    height: 2.6,
    moveSpeed: 0,
    turnRateDeg: 0,
    spawnMs: 600,
    deathMs: 1500,
    knockbackTaken: 0,
  },

  /**
   * Style levels (brief: "Progression taste"): damage dealt with a hero earns
   * that hero XP. Cumulative XP per level; level 3 in one hero should take
   * about one run (a run is roughly 4,000 damage in total).
   *   2: second ability (E)   3: combo step 4   4: combo step 5 and +10% damage   5: weapon glow
   * Hearthgate (T6, plan 3a): levels run to 50; the flat bonus at 4 became two ranks of Might, so
   * every raw gain is a point the player chose; the glow moves to 25 and turns gold at 50.
   */
  progression: {
    xpPerDamage: 1,
    level2Xp: 400,
    level3Xp: 2000,
    level4Xp: 4500,
    level5Xp: 8000,
    /** Levels carry on past 5 (each one is a talent point). Each level after 5 costs this much more than the one before. */
    levelGapGrowthXp: 500,
    maxLevel: 50,
    /** The weapon glow lights at this level (the slice's was 5); at maxLevel it burns gold. */
    glowLevel: 25,
    /**
     * Max health gained each level of the weapon in hand, flat, on top of the hero's base (gear and
     * Vitality): 190 at level 10 and 590 at 50 from 100 (Michael, 29 Oct: a flat gain, "+1.5% feels
     * kind of pathetic"). Damage, armour and speed stay with talents and gear. The slice's heroes
     * gained nothing.
     */
    healthPerLevel: 10,
    /** The blue bar's growth each hero level (`docs/progression.md`, "The three bars"): 345 at 50. */
    magickaPerLevel: 5,
    /** The green bar's growth each hero level: 198 at 50. */
    staminaPerLevel: 2,
  },

  /**
   * Champion points are gone (the removal item). What is left prices an old save's points for their
   * refund as coin (`village.championRefundCoinPerPoint`): past the top level, each point cost pointXp
   * XP, and each pointXpGrowth more than the one before (T6b).
   */
  champion: {
    pointXp: 20000,
    pointXpGrowth: 250,
  },

  /** Gear drops (brief: three per run, one guaranteed from the Warden). */
  gear: {
    rareChance: 0.3,
    /** A piece the hero puts down waits until they are this many pickup radii away before it can be taken again. */
    dropAwayMult: 2,
    /**
     * Regular enemies on a generated floor drop gear of their kind now and then (Michael, 4 Dec):
     * archers ranged, casters and leaders magic, the rest melee. The chance a fallen enemy: fodder,
     * archers, casters and chargers tiers 1 to 2; heavies, shields and leaders tiers 2 to 3; elites tier 3.
     */
    enemyDrops: true,
    enemyDropChance: 0.05,
    enemyDropChanceStrong: 0.15,
    enemyDropChanceElite: 0.35,
    /** A smashed crate, barrel or urn's chance of a piece of gear, tier 1 or 2 (Michael, 4 Dec). */
    propDropChance: 0.04,
    /** Armour a piece gives per tier and per unit of its shape's weight (a platebody weighs 2). */
    armourPerTierWeight: 0.012,
    /** Hide and cloth give less armour than metal. */
    hideArmourFactor: 0.75,
    clothArmourFactor: 0.5,
    /** No amount of armour takes off more than this. */
    armourCap: 0.6,
    /** A weapon adds this much damage per tier above the first. */
    weaponDamagePerTier: 0.05,
    amuletHpPerTier: 5,
    ringCooldownPerTier: 0.02,
    capeDodgePerTier: 0.02,
    /** Walk within this distance of a drop to pick it up. */
    pickupRadius: 1.4,
    /** Items one player may leave on the floor of a room at once (D13); past it the oldest goes. */
    maxDropped: 12,
    // Perks.
    bleedTicks: 4,
    bleedTickMs: 500,
    /** A two-handed weapon (C4) takes no off-hand and hits this much harder for it. */
    twoHandDamage: 0.2,
    /** Frost arrows (C4, the ammo slot) slow what they hit this long. */
    frostArrowSlowS: 1.5,
    bleedDamage: 3,
    chainBoltRange: 8,
    chainBoltDamageFrac: 0.6,
    /** Dodging this soon after landing a finisher costs the dodge no stamina. */
    dodgeRefundWindowMs: 600,
    hunterSlowMs: 1500,
  },

  /**
   * Healing (Michael, 15 Nov, A: "Heals can happen mid-combat, self-heals only"; "Maybe regen health
   * out of combat, but slowly"). Potions stay the party's one answer for each other mid-fight.
   */
  heal: {
    /**
     * Self-heals only (Michael, 15 Nov, A): the Druid's Bloom and Wild Growth, the Paladin's Bulwark and
     * its rank V twist heal their caster alone. A Druid's bolt that lands heals the Druid this share of
     * their health, once a bolt (Rich Bloom doubles it).
     */
    bloomSelf: 0.015,
    /** Out of a fight a standing hero regains this share of their health a second (0 turns it off). */
    regenPerS: 0.01,
    /** Seconds with no fight on before the regen starts. */
    regenDelayS: 5,
  },

  /**
   * Bosses under the boss document's rules (`docs/bosses.md` 1.2, B1; Michael's A, 16 Nov): a duo
   * should kill a boss in under half a solo hero's time, and a hero with three henchmen should not
   * meet a boss of four. Every other enemy keeps `run.extraPlayerHealth`.
   */
  bosses: {
    /** A boss's extra health for the second player (a duo crushes: `docs/bosses.md` 1.2). */
    extraPlayerHealth: 0.35,
    /**
     * A boss's extra health for each player past the second, a henchman `henchmanHealthWeight` of one
     * (Michael, 7 Dec: a full party killed Grubnose in 42 s and the Hollow King in 52; 1.2's trio bar is
     * 2 to 3 minutes).
     */
    partyHealthPastTwo: 1.8,
    /** What a henchman counts as, of a player, for a boss's health. On the bench one deals about a hero's damage. */
    henchmanHealthWeight: 1,
    /** What a henchman counts as, of a player, for a boss's armour after a stagger. */
    henchmanWeight: 0.5,
    /** With one hero standing and no henchman, a boss's recoveries and cooldowns are this much longer. */
    soloCooldownScale: 2,
    /** While a henchman stands, a boss recovers and attacks this much sooner (its health no longer counts them in full). */
    henchmanPace: 1.4,
    /**
     * Attacks a boss winds up and finishes, armoured, after getting up from a stagger, however long they
     * take past `combat.postStaggerArmourMs` (Michael, 7 Dec: a full party stun-locked Grubnose and the
     * Hollow King). 0 keeps the timer alone.
     */
    armourTells: 1,
    /**
     * A boss's armour after a stagger (`combat.postStaggerArmourMs`) grows by this for each player past
     * the first, a henchman `henchmanWeight` of one, so a party cannot stun-lock it (Michael, 7 Dec).
     */
    extraPlayerArmour: 1,
    /** A boss's stagger window runs in real time: hitstop does not pause it and a slow does not stretch it. */
    staggerRealTime: true,
    /** Seconds past the timer that armour may hold waiting for those attacks, for a boss that cannot reach anyone. */
    armourHoldMaxS: 10,
    /** B2: a boss chooses its target from who hit it lately, not the nearest. Seconds a hit keeps a hero in a boss's mind. */
    attentionWindowS: 4,
    /** Attacks running on one hero before a boss turns to another who stands. */
    attentionRun: 3,
    /** B5: an add's weakness (armoured, warded) by its kind's `ADD_WEAKNESS` in `roles.ts`. What an armoured add takes of a sword's or a bow's hit; a staff's ignores the plate. */
    armourTaken: 0.35,
    /** A bow's hit on a warded add lands this much harder; a staff's is turned aside. */
    wardArrowMult: 1.5,
    /** B6: a boss's signature drops (`resist`, `castSpeed`, `bane` on `Mods`). What a piece that resists a damage type takes off a hit of that type; two pieces against one type give one. */
    resist: 0.2,
    /** How much faster a quick-casting weapon's chain and its abilities' windups run. */
    castSpeed: 0.15,
    /** A bane weapon's damage on its boss's kind. */
    baneMult: 1.25,
  },

  /**
   * Drop-in co-op (brief: "Co-op"). The host runs the fight; every other
   * player predicts their own hero and sees the rest slightly in the past.
   */
  coop: {
    maxPlayers: 4,
    /**
     * Hearthgate's downs (decision 5A, T5): a downed hero crawls and bleeds out over bleedOutMs, then is
     * out of the fight; a friend holding interact brings back the downed for free and the out with a
     * Revive Draught; clearing the room brings everyone back.
     */
    bleedOutMs: 30000,
    /** A downed hero drags themselves along this fast (m/s). 0 since D10 (Michael 28 Oct: down is still); T5 had 1.1. */
    crawlSpeed: 0,
    /** Revive Draughts each player starts a floor with: a counter until Phase 3's items (decisions.md, 4 Oct). */
    draughtsPerFloor: 1,
    /** Hold interact this long next to a downed ally to bring them back (brief: 3 s). */
    reviveMs: 3000,
    reviveRadius: 1.6,
    /** Health a revived hero gets back, as a fraction of max. */
    reviveHpFrac: 0.4,
    /** A friend joining mid-run spawns beside the host with this much invulnerability (brief: 2 s). */
    joinInvulnMs: 2000,
    /**
     * Hits on a remote player wait this long before landing, so a dodge or
     * parry that was on time on their screen (which runs behind the host's)
     * still counts. Favours the defender.
     */
    lagGraceMs: 150,
    /**
     * The host keeps this many of a joiner's input ticks in hand before using
     * them, so network jitter doesn't leave gaps (gaps make the joiner's
     * prediction and the host disagree). Costs the host's view of them this
     * many ticks; the joiner's own feel is unaffected.
     */
    inputBufferTicks: 2,
    /** The host sends a snapshot every this many ticks (2 = 30 per second). */
    snapshotEveryTicks: 2,
    /**
     * Joiners draw everything but their own hero this far in the past, between snapshots: the
     * whole delay on a clean link. On a late or lossy one it grows to what the worst recent
     * snapshot needed, up to interpDelayMaxMs (shared/src/net/clock.ts, T2).
     */
    interpDelayMs: 80,
    /** Capped by lagGraceMs as well, so an enemy is never drawn later than the grace that keeps a dodge fair. */
    interpDelayMaxMs: 200,
    /** The server clock is the least-delayed snapshot in this window; the delay follows its longest wait. */
    clockWindowMs: 20000,
    /** Fastest the drawn clock and the delay move, ms per second, so the drawn world never skips. */
    clockSlewMsPerS: 10,
    /** A clock this far off is taken at once (the first snapshot, a tab that slept). */
    clockSnapMs: 250,
    /** When a snapshot disagrees with a joiner's prediction, the visible hero eases over this long. */
    correctionBlendMs: 120,
    /** Debug: fake one-way network delay added to every message this browser sends. */
    fakeLatencyMs: 0,
  },

  /**
   * Cross-style combos (brief): each setup opens a 2 s window on the enemy,
   * and any hero (or a solo player who swaps in time) can cash it in.
   */
  combos: {
    windowMs: 2000,
    /**
     * The states (the builds pass, Michael's A, 8 Nov): Shatter's Chill set by any style's slow or
     * freeze and any Frost ground, and cashed in by any style's heavy; Skewer set by an Earth stagger
     * from any style as well as a melee one; Detonate's Burning left by Fire ground and Fire bolts as
     * well as a volley's mark.
     */
    /** Shatter: magic slows/freezes, then a melee finisher. */
    shatterDamageBonus: 0.5,
    shatterRadius: 2.5,
    /** Enemies around the shattered one take this fraction of the finisher. */
    shatterSplashFrac: 0.5,
    /** Skewer: melee staggers, then a charged shot through them. */
    skewerDamageBonus: 0.5,
    /** Detonate: volley marks, then a magic burst. */
    detonateRadiusBonus: 0.5,
    detonateDamageBonus: 0.3,
    /**
     * Rooted as a state (the builds pass, Michael's A on more states, 10 Nov): an area attack (a burst,
     * a ring, a Whirlwind's tick, Cataclysm, a Fire Attunement's burst) on a Rooted enemy uproots it,
     * landing this much harder and spending the root.
     */
    rootedAreaBonus: 0.4,
    /**
     * Marked for everyone (10 Nov): seconds any hero's charged shot marks an enemy for, a plain mark
     * whose party bonus is `specs.markDamageBonus`.
     */
    huntMarkSeconds: 4,
  },

  /**
   * The Necromancer's summons (the builds pass's last part; Michael's A, 12 Nov, "what after runes"):
   * skeletons raised as short-lived henchmen (`sim/summons.ts`), more and stronger as its staff level grows.
   */
  necro: {
    /** Seconds a raised skeleton stands before it crumbles. */
    skeletonLifeS: 12,
    /** Skeletons standing at once at the specialization's level, one more each so many staff levels past it, up to the most. */
    skeletonsAtStart: 1,
    extraSkeletonEveryLevels: 15,
    skeletonMax: 3,
    /** A skeleton fights at this share of its Necromancer's staff level, so its hits grow with it (hirelings.damagePerLevel). */
    skeletonLevelShare: 0.6,
    /** Its health, as a share of a hero's at that level. */
    skeletonHealth: 0.5,
    /** The tree: Long Dead's life (s), Thick Bones' health, Restless Dead's extra skeleton, Marrow's share of the staff level. */
    treeLongLifeS: 18,
    treeRestlessExtra: 1,
    /** Corpse Burst: a crumbling skeleton hits every enemy this near for this share of a Charge's hit. */
    burstRadiusM: 2.5,
    burstDamage: 0.5,
  },

  /**
   * The loop's stakes and rewards (P1; design doc: Core loop, Rest rooms). On a generated floor finds
   * are carried until a rest room or the Warden's fall banks them, and a wipe loses them. Banking pays
   * for the fight rooms cleared on that floor: coin to each player, lumber and stone to the village
   * the run set out from. Each floor deeper pays depthBonus more, and makes a rare drop that much likelier.
   */
  /** The host's village (P2, P4): its four starting buildings go up to this tier in Phase 2. */
  village: {
    maxTier: 4,
    /**
     * A new village is Wren's portal and three empty plots (Michael, 31 Oct, A), each raised by a
     * first build costing plotLumber, plotStone and plotCoin. An old village keeps its buildings.
     */
    startWithPlots: true,
    /** Wren's Random tab opens at this Portal tier (Michael, 31 Oct, A: tier III); story dungeons before it. */
    randomFromTier: 3,
    plotLumber: 10,
    plotStone: 8,
    plotCoin: 0,
    /**
     * Raising a building to tier 2 costs this (P4; Michael, 28 Oct: lumber, stone and coin); each
     * tier after costs upgradeGrowth times the one before. About a run buys tier 2 of one building.
     */
    upgradeLumber: 40,
    upgradeStone: 30,
    upgradeCoin: 80,
    upgradeGrowth: 2.4,
    /**
     * Towns 2 (docs/towns.md, "What each town's upgrades need"): tier III also asks one other town's
     * material, tier IV two others', this much of each. Off until Michael answers whether Hearthwick's
     * tier III waits for Mossford (decisions.md, 7 Dec); off, tiers III and IV cost what they always did.
     */
    materialPrices: false,
    materialTierIII: 12,
    materialTierIV: 20,
    /**
     * Mossford's Alchemist (towns 5; towns.md: "its tiers make red and blue potions stronger and the
     * belt longer, everywhere"): each tier a red potion heals and a blue one restores this share more
     * of what it gives, and every alchemistBeltEvery tiers the belt holds one more of each colour.
     */
    alchemistPotencyPerTier: 0.1,
    alchemistBeltEvery: 2,
    /** What a tier gives (P5, P9, P10 use these): the store's daily stock and the storehouse's stash. */
    stockBase: 4,
    stockPerTier: 2,
    /** The share of the store's places rolled from what the owner's class or a hired henchman's can wear (the progression cut's store item). */
    storeClassShare: 0.75,
    /** Marta's stash (P9; Michael, 28 Oct: 10 to 20 spaces to begin, growing with the Storehouse). */
    stashBase: 16,
    stashPerTier: 8,
    /** The bag's first spaces are its safe pocket (D5): never lost on a wipe; more with the Storehouse. */
    pocketBase: 3,
    pocketPerTier: 1,
    /**
     * The General Store (P5): a common of tier 1 costs priceBase, each tier priceTierGrowth more, a
     * rare rarePriceMult more; Aldous pays sellShare of what he would ask.
     */
    priceBase: 20,
    priceTierGrowth: 1.8,
    rarePriceMult: 3,
    sellShare: 0.3,
    /**
     * Champion points are gone (the removal item); an old save's earned points come back as this much
     * coin each, once, as it loads: the price a point was taken back for while they lasted (P5).
     */
    championRefundCoinPerPoint: 15,
    /** Hiring a henchman at the Tavern (P10), paid once; they stay with the party until dismissed. 150 since G2 (Michael, 2 Nov: harder to get). */
    hireCoin: 150,
    /**
     * A henchman's level is capped by the Tavern (P12; Michael, 29 Oct): this many levels a tier, and
     * the top tier lets them reach progression.maxLevel.
     */
    henchmanCapPerTier: 12,
    /**
     * The upgrade ceremony's length (Michael, 30 Oct, A): the camera on the building while scaffolding
     * goes up, dust, the new tier revealed, the scaffold down. 0 skips it. Any key cuts it short.
     */
    ceremonySeconds: 4,
  },

  loop: {
    depthBonus: 0.3,
    coinPerRoom: 12,
    lumberPerRoom: 4,
    stonePerRoom: 3,
    /** The Warden's hall pays this on top of its room. */
    bossCoin: 60,
    bossLumber: 12,
    bossStone: 12,
    /**
     * Grave silver (towns 2): town one's material, from every one of its dungeons (all of today's),
     * scarcer than stone: this much a fight room cleared and more for the Warden's hall, at the same
     * depth and difficulty bonus. Banked with the run and lost with a wipe, as lumber is.
     */
    graveSilverPerRoom: 1,
    bossGraveSilver: 6,
    /**
     * The handful of heartwood in the Briar Heart's chest (towns 6, bosses.md 2.6): its hall pays this,
     * at the floor's depth and difficulty bonus, in place of the boss's grave silver.
     */
    bossHeartwood: 6,
    /**
     * Bank on reaching a rest room, as P1 did. Off since Michael's 31 Oct A: finds, coin, lumber,
     * stone and the henchmen's XP stay carried from floor to floor and bank only when the gold ring
     * takes the party home or the Warden falls, so a wipe on floor 4 loses floors 1 to 4.
     */
    bankAtRest: false,
    /**
     * Coin is always safe (Michael, 4 Dec: "coins be something that you keep even if you die"): a
     * wipe pays each player the run's coin (`runPurse`) in a `coinKept` event, and loses the rest.
     */
    coinSafe: true,
    /**
     * The Warden's fall on a generated floor (Michael, 31 Oct, A): each player gets one rare a
     * difficulty step past Normal (Easy and Normal 1, Hard 2, Nightmare and up 3), at most
     * bossDropsMax, of a material from bossDropMinTier up, above what the rooms drop.
     */
    bossDropsMax: 3,
    bossDropMinTier: 4,
    /** The gold ring home opens this long after the Warden falls (his note: "like a 10 second count"), this far from where it fell (m). */
    homeRingDelayS: 10,
    homeRingOffset: 8,
    /**
     * Things to smash (D4; Michael, 28 Oct): a crate or barrel sprays out lumber, an urn stone, a
     * piece at a time, between these many each (Michael, 29 Oct: "in random quantities"). What is
     * picked up is carried until the floor banks (and the deeper floors' bonus with it).
     */
    smashLumberMin: 1,
    smashLumberMax: 3,
    smashStoneMin: 1,
    smashStoneMax: 3,
    /**
     * Lumber and stone in the bag (Michael, 31 Oct, A): a piece is taken only by a player whose bag
     * has room, stacking to bagStack a space, so materials compete with finds for the bag's spaces.
     * Off, they are the party's count as before (a browser that sends no room is not limited either).
     */
    materialsInBag: true,
    bagStack: 50,
    /** Crates and barrels hold coin too (Michael, 29 Oct): this often, between these many, in up to three piles. */
    smashCoinChance: 0.5,
    smashCoinMin: 2,
    smashCoinMax: 8,
    /**
     * How far the spray throws a piece from the prop (m), at most, out into the room; a piece can
     * be taken once it lands, smashSettleMs after the break, by a hero within lootRadius.
     */
    smashSpray: 1.4,
    smashSettleMs: 450,
    lootRadius: 0.9,
    /** The chance a smashed prop holds a health potion, the heal between rest rooms since D7. */
    potionChance: 0.12,
    /**
     * A secret room's chest (G5's C, Michael's A): more lumber and stone than a crate, coin always,
     * and a potion half the time. A find like the rest: carried until banked, lost with a wipe.
     */
    chestLumberMin: 2,
    chestLumberMax: 3,
    chestStoneMin: 1,
    chestStoneMax: 2,
    chestCoinMin: 15,
    chestCoinMax: 30,
    chestPotionChance: 0.5,
    /** A potion gives back this share of max health at once. */
    potionHeal: 0.4,
    potionMax: 3,
    /** Between one potion and the next, so a held key drinks one. */
    potionCooldownMs: 1000,
    /** The share of potions out of a prop or a chest that are blue (Magicka) rather than red. */
    bluePotionShare: 0.4,
    /** A blue potion gives back this share of the Magicka bar at once (the progression note: half). */
    bluePotionRestore: 0.5,
  },

  /** The run (brief: "A run"): antechamber, then waves, then the Warden. */
  run: {
    introMs: 1500,
    /**
     * Co-op: once one hero steps into the arena, the gate waits this long for
     * the rest of the party, then closes and brings anyone still outside in.
     * It closes at once when everyone is through (and always solo).
     */
    gateWaitMs: 10000,
    restMs: 5000,
    wave1Grunts: 4,
    wave1Archers: 0,
    wave1Brutes: 0,
    wave2Grunts: 3,
    wave2Archers: 2,
    wave2Brutes: 0,
    wave3Grunts: 2,
    wave3Archers: 1,
    wave3Brutes: 1,
    /** Clearing a wave restores this fraction of max health to every hero still standing. */
    healOnWaveClear: 0.4,
    /** A second group joins each wave once the first is down to this fraction. */
    reinforceAt: 0.35,
    wave1ReinforceGrunts: 3,
    wave1ReinforceArchers: 0,
    wave1ReinforceBrutes: 0,
    wave2ReinforceGrunts: 3,
    wave2ReinforceArchers: 1,
    wave2ReinforceBrutes: 0,
    wave3ReinforceGrunts: 2,
    wave3ReinforceArchers: 1,
    wave3ReinforceBrutes: 1,
    /** Brief: each extra player adds 60% enemy health and one enemy per wave. */
    extraPlayerHealth: 0.6,
  },

  /**
   * Generated dungeons (T4, decisions.md 27 Oct): a run of 3 to 5 floors, each 10 to 50 pieces,
   * growing with the floor, the dungeon's tier and the party's level. The server reads these when
   * it makes a floor; the layout itself comes from the seed, so browsers never need them.
   */
  /**
   * Henchmen (P3; Michael, 28 Oct): heroes the server plays. Slower to read a telegraph than a player
   * and not always quick enough to dodge, so a friend is still the better partner.
   */
  hirelings: {
    /** How long a henchman stands in a telegraph before it notices (a player takes about 250 ms). */
    reactMs: 450,
    /** Once it notices, the chance it dodges out; otherwise it raises its guard. */
    dodgeChance: 0.55,
    guardMs: 700,
    /** It fights enemies this near itself or its leader, and keeps this near its leader otherwise. */
    aggroRange: 12,
    /**
     * An archer, slinger or caster this near itself or its leader is a foe too, past `aggroRange`: one
     * holding at its range across the chasm hall's drop shot the party for good, unanswered (7 Dec).
     */
    answerShotRange: 16,
    followDistance: 3,
    /** It steps apart from another hero nearer than this, so three never stand as one figure. */
    spacing: 1.3,
    /**
     * A henchman that has tried to walk for stuckMs without getting stuckMoveM from where it started
     * (a tight corner, the far side of a counter) is put beside its player (playtest, 29 Oct).
     */
    stuckMs: 3000,
    stuckMoveM: 1,
    /** Its reach to start swinging, and how often it presses attack (a player mashes faster). */
    reach: 1.8,
    attackEveryTicks: 9,
    /** The bow and staff henchmen (P6) shoot from this far, and step back from anything nearer than rangedMin. */
    bowRange: 10,
    staffRange: 8,
    rangedMin: 4.5,
    /** Every abilityCheckTicks a henchman with a ready ability and a target in reach uses it on this chance. */
    abilityCheckTicks: 40,
    abilityChance: 0.4,
    /** The share of the time it turns on an enemy someone has set up for a combo, to pay it off. */
    comboChance: 0.5,
    /** A top-tier Tavern's hires read telegraphs in this share of the time (P10). */
    quickReact: 0.7,
    /**
     * Damage a henchman gains each level (P12): it has no talents to spend, so its level is its build.
     * Its health grows with the level as any hero's does (progression.healthPerLevel).
     */
    damagePerLevel: 0.02,
    /** It sprints only while its stamina is above this (the three bars), keeping a dodge in hand. */
    sprintKeep: 40,
  },

  dungeon: {
    /** The dungeon's difficulty until the portal offers a choice: floors per run are 2 + tier (3 to 5). */
    tier: 1,
    /**
     * Rooms that rise (dungeon scale 2): a room three cells across or more has walls this high, a great
     * room (the great hall, the cavern, the arena room, the boss's hall) these; halls stay at the kit's
     * 4.5 m. A floor's walls are built when it is made, so an edit shows on the next floor.
     */
    risingWalls: true,
    wallRoomH: 7,
    wallGreatH: 10,
    /**
     * Set pieces (dungeon scale 4): one nave on a Crypt floor gets a portcullis glowing violet at its far
     * end, and its fight comes from there down the hall (`level/processional.ts`). Built with the floor.
     */
    processional: true,
    /**
     * The chasm hall (dungeon scale 4, the Warrens'): on this share of Warrens floors one fight room is
     * split by a drop, crossed by one or two bridges (`level/chasm.ts`). Built with the floor.
     */
    chasmHall: true,
    chasmShare: 0.7,
    /**
     * The gallery hall (dungeon scale 6, rooms with height): on this share of typed floors (a portal's
     * Crypt or Warrens) the largest bare fight room no set piece took gets a 2.4 m gallery along a wall
     * with no doorway and its stair (`level/heights.ts`). Only where it fits: about half of Crypt floors
     * have such a room. Built with the floor.
     */
    galleryHall: true,
    galleryShare: 0.5,
    /**
     * The split hall (dungeon scale 6; Michael, 7 Dec, A): of the floors the gallery hall's share picks,
     * this share of seeds raises the back half of a great hall (about 22 m and more) by one great stair
     * instead (`placeSplit`), and takes the gallery where no hall that size is free. Built with the floor.
     */
    splitShare: 0.5,
    /** The road's last fight (towns 3): the gatehouse's band is this many times a room's budget for its size, the tougher band `docs/towns.md` asks for. */
    gatehouseBudget: 1.6,
    /**
     * The ember lake (dungeon scale 4, the Forge-Depths'): on this share of Forge floors one fight room is
     * a lake of lava with a causeway from every doorway to its middle and islands a running hop off it
     * (`level/emberLake.ts`). Built with the floor.
     */
    emberLake: true,
    emberLakeShare: 0.7,
    /**
     * The bosses' halls by type (dungeon scale 4): a Crypt run's Warden's hall lines the walls beside
     * its way in with a gallery of tombs (`level/setPieces.ts` `galleryFor`). Built with the floor.
     */
    bossHalls: true,
    /**
     * A portal's difficulty (portalChoice.ts DIFFICULTIES) also multiplies every enemy's health and
     * the damage it deals by the difficulty's own mult, set where the enemy is made (Michael, 2 Nov:
     * the story dungeons were "very very easy"). Floors only.
     */
    difficultyScalesEnemies: true,
    /** Pieces on a tier-1 run's first floor with new heroes. */
    basePieces: 14,
    piecesPerFloor: 6,
    piecesPerTier: 8,
    /** Per style level of the party's best hero, averaged over the party. */
    piecesPerLevel: 0.5,
    /**
     * A fight room's enemy budget (a grunt costs 1, an archer 2, a brute 4) per 6 m cell of floor.
     * Doubled and more after the feel pass (D1, Michael 28 Oct: three or four a room was easy), then
     * 1 to 0.6 when D2's rooms grew a size: about D1's counts a room, with twice the room to move.
     */
    budgetPerCell: 0.6,
    /** Each floor deeper adds this fraction of the budget. */
    budgetPerFloor: 0.35,
    /** Each player past the first adds this much budget (the slice: one grunt a wave). */
    budgetPerExtraPlayer: 2,
    /**
     * E1h: a big fight room draws `rolesBase` specialist roles (shield, charger, leader, heavy, archer),
     * `rolesPerTier` more for each difficulty past Normal and each floor past the first, up to `maxRoles`.
     */
    rolesBase: 1,
    rolesPerTier: 1,
    maxRoles: 4,
    /** The rest comes as reinforcements once the first group is mostly down. */
    firstGroupShare: 0.7,
    /**
     * Enemies that may attack each standing hero at once on a generated floor; the arena keeps the
     * slice's grunt.maxAttackers (two). With rooms this full, two at a time left the rest circling.
     */
    attackersPerHero: 3,
    /** Haunted (P8): how long a fallen enemy lies before it gets up, and the share of its health it gets up with. */
    hauntedRiseMs: 1200,
    hauntedHp: 0.5,
    /**
     * A cleared fight room's heal, of max health, on a generated floor (D7, Michael 28 Oct: not
     * after every encounter). The arena keeps run.healOnWaveClear. The rest room heals instead.
     */
    healOnClear: 0,
    /**
     * Of max health, given to every standing hero on reaching the rest room. Nothing since Michael's
     * 31 Oct A: the rest room is a way out, not a free heal; potions and revives are the heal.
     */
    restHeal: 0,
    /**
     * Fight rooms to clear before the rest room's or the Warden's door opens (Michael, 31 Oct, A):
     * no floor can be walked straight through, but rushing stays a choice. From floor
     * clearsDeepFrom, clearsBeforeExitDeep. Never more than the floor has.
     */
    clearsBeforeExit: 1,
    clearsBeforeExitDeep: 2,
    clearsDeepFrom: 3,
    /**
     * Shut a fight room's doors behind the party, waiting for them and pulling in stragglers (T4).
     * Off since D8 (Michael 28 Oct: locking a party in is annoying with several players); the
     * kit keeps its gates for a room that wants them.
     */
    shutDoors: false,
    /** Debug: 0 = a fresh seed each run; anything else pins the run's seed (the gate's five floors). */
    seed: 0,
    /** Debug: 0 = pieces from the tier, floor and level; 10 to 50 forces every floor's size. */
    pieces: 0,
  },

  /**
   * Style abilities (brief: "Abilities"): Q / E, LB / RB, cooldowns only.
   * The second ability per style unlocks at style level 2 once levels exist
   * (M4); until then all six are available. Damage is x combat.baseDamage.
   */
  /**
   * Specializations (the builds pass, Michael's A, 6 Nov): one of a style's three, chosen on the hero
   * screen once that style reaches `level`, changed where slotted perks change. Each reshapes its
   * style's two abilities; the Paladin's Shield Rush taunts what its Charge hits for `tauntSeconds`.
   */
  specs: {
    level: 10,
    tauntSeconds: 3,
    /** Consecrate (the Paladin's Whirlwind): the ring it leaves where the spin ends, how long it lasts, and the share of a hit an ally inside still takes. */
    consecrateSeconds: 6,
    consecrateRadius: 3,
    consecrateDamageTaken: 0.85,
    /** Bulwark (the Paladin's signature): the guard holds against heavy hits; a perfect parry heals every standing hero within `bulwarkRadius` by `bulwarkHeal` of their health. */
    bulwarkHolds: true,
    bulwarkRadius: 4,
    bulwarkHeal: 0.06,
    /** B8 (Michael, 17 Nov, A): after Bulwark's pulse fires, the Paladin takes this much less damage for `bulwarkReductionMs`. */
    bulwarkReduction: 0.3,
    bulwarkReductionMs: 3000,
    /** The Paladin's tree (Michael's A, 8 Nov): Long Grudge's taunt, Hallowed Ground's ring width, Sanctuary's ring time, Rallying Light's pulse reach, Oath of Mercy's heal multiple, Wide Rush's reach about the enemy hit. */
    treeTauntSeconds: 5,
    treeHallowedRadiusMult: 1.5,
    treeSanctuarySeconds: 10,
    treeRallyingRadius: 7,
    treeMercyMult: 2,
    treeWideRushRadius: 3,
    /** The Spellblade's tree: Lingering Flame's trail time, Wide Wake's width multiple, Searing Path's burn multiple, Eye of the Storm's pull reach, Keen Edges' share a blade; Blade Tempest's trail length. */
    treeLingerSeconds: 5,
    treeWakeWidthMult: 2,
    treeStormRadius: 9,
    treeKeenBladeDamage: 0.5,
    tempestTrailLength: 6,
    /** The Rogue's tree: Long Shadow's reach past the Charge, Knife Storm's knives, Patient Blade's window, Honed Knives' multiple, Deep Cut's crit. */
    treeShadowstepReach: 4,
    treeFanKnives: 12,
    treeShadowWindowS: 6,
    treeKnifeMult: 2,
    treeShadowCritMult: 3,
    /** The Ranger's tree: Deep Roots' root, Thicket's patch width multiple, Overgrowth's patch time, Iron Jaws' hold; Wildwood's width multiple of a patch. */
    treeThornRootS: 2.5,
    treeThicketMult: 1.5,
    treeBrambleSeconds: 8,
    treeSnareRootS: 4,
    wildwoodRadiusMult: 2,
    treeForkHops: 2,
    treeExposedBonus: 0.2,
    treeArcRange: 9,
    treeGaleWindowS: 2.5,
    stormcallRadius: 10,
    /** The Assassin's tree: Cold Eye's back arc, Virulence's stack cap, Thick Smoke's hide, Lingering Venom's time, Killing Blow's crit, Toxic Bite's multiple. */
    treeDeadeyeBackDeg: 90,
    treeVenomStacks: 8,
    treeSmokeSeconds: 4,
    treeVenomSeconds: 8,
    treeDeadeyeCritMult: 3,
    treeVenomMult: 2,
    treeHexDrain: 0.2,
    /** The Druid's tree: Strangling Thorns' hold, Deep Grove's time, Wide Grove's width multiple, Lifespring's heal multiple (Rich Bloom doubles `heal.bloomSelf`). */
    treeThornRingRootS: 3.5,
    treeGroveRadiusMult: 1.5,
    treeGroveHealMult: 2,
    cataclysmRadius: 5,
    cataclysmDamage: 1,
    /** Blade Storm (the Spellblade's Whirlwind): light enemies within `bladeStormRadius` are drawn in at `bladeStormPull` m/s, to `bladeStormHold` m from the hero. */
    bladeStormRadius: 6,
    bladeStormPull: 4,
    bladeStormHold: 1.4,
    /** Shadowstep (the Rogue's Charge): how far past the Charge's length a target may stand and still be stepped behind. */
    shadowstepReach: 2,
    /** Fan of Knives (the Rogue's Whirlwind): knives thrown evenly round as the spin starts, each this share of a spin tick's hit. */
    fanKnives: 8,
    fanKnifeDamage: 1.5,
    /** From the shadows (the Rogue's signature): a roll through an enemy primes the next hit for this long, to crit for `shadowCritMult`. */
    shadowWindowS: 3,
    shadowCritMult: 2,
    /** Thornshot (the Ranger's signature): a charged shot roots a light enemy this long, and slows a heavier one this long. */
    thornRootS: 1.5,
    thornSlowS: 1.5,
    /** Bramble Rain (the Ranger's Volley): a patch this far ahead, this wide, for this long, rooting light enemies in it and slowing heavier ones. */
    brambleRange: 6,
    brambleRadius: 2.5,
    brambleSeconds: 4,
    /** Snare Trap (the Ranger's Disengage): a trap this wide where the Ranger stood, waiting this long; the first enemy in it is rooted (or, heavier, slowed) for `snareRootS`. */
    snareRadius: 1,
    snareSeconds: 12,
    snareRootS: 2,
    /** Marked (the Scout's signature): a Scout's arrow marks for this long; party hits on the mark deal `markDamageBonus` more. */
    markSeconds: 4,
    markDamageBonus: 0.1,
    /** Storm Volley (the Scout's Volley): each Volley arrow that lands arcs to the nearest other enemy this close, for this share of its damage. */
    stormChainRange: 5,
    stormChainDamage: 0.5,
    /** Gale Step (the Scout's Disengage): how long after the backflip a second press still rolls. */
    galeWindowS: 1.2,
    /** Deadeye (the Assassin's signature): a charged shot flying within this many degrees of the way an enemy faces hits its back, for this multiple. */
    deadeyeBackDeg: 60,
    deadeyeCritMult: 2,
    /** Smoke Bomb (the Assassin's Disengage): how long enemies lose the Assassin. */
    smokeSeconds: 2,
    /** Vanish (the Rogue's card): every dodge hides him from enemies this long, a puff of the Smoke Bomb's smoke. */
    vanishSeconds: 0.75,
    /** Venom Volley (the Assassin's Volley): each Volley arrow that lands adds a stack of poison, up to `venomMaxStacks`, each dealing `venomDamage` every `venomTickMs`; a new stack keeps it going `venomSeconds` more. */
    venomSeconds: 4,
    venomMaxStacks: 5,
    venomTickMs: 500,
    venomDamage: 2,
    /** Hex (the Warlock's signature): a Warlock's staff hit hexes for this long; everyone's hits on a hexed enemy deal `hexDamageBonus` more, and the Warlock's own heal them `hexDrain` of the damage. */
    hexSeconds: 4,
    hexDamageBonus: 0.1,
    /** Curse Ring (the Warlock's frost ring): everything the ring reaches is hexed this long, and nothing is frozen. */
    curseRingHexS: 6,
    /** Shadow Swap (the Warlock's Blink): how much further than a Blink's reach a targeted enemy may stand to trade places; below 0, never. */
    swapReach: 1,
    /** Thorn Ring (the Druid's frost ring): light enemies the ring reaches are rooted this long, heavier ones slowed as long, and nothing is frozen. */
    thornRingRootS: 2,
    /** Wild Growth (the Druid's Blink): where the Druid stood, a grove this wide for this long; every standing ally in it, the Druid too, heals this share of their health a second. */
    groveSeconds: 4,
    groveRadius: 2.5,
    groveHealPerS: 0.03,
    /**
     * Attunement (the Sorcerer's signature): a Sorcerer's bolt takes their element. Fire bursts, the
     * enemies within attuneFireRadius of the one it hits taking attuneFireDamage of the bolt; Frost
     * slows attuneChillS and the attuneFreezeHits-th bolt on a still-Chilled enemy freezes it
     * attuneFreezeS; Earth's poise is multiplied by attuneEarthPoise; Air pushes attuneAirKnockback and
     * arcs on to the nearest enemy within attuneAirRange for attuneAirDamage.
     */
    attuneFireRadius: 2,
    attuneFireDamage: 0.35,
    attuneChillS: 2.5,
    attuneFreezeHits: 3,
    attuneFreezeS: 1.2,
    attuneEarthPoise: 2.5,
    attuneAirKnockback: 1.2,
    attuneAirRange: 5,
    attuneAirDamage: 0.4,
    /** Elemental Nova (the Sorcerer's frost ring): a Fire Sorcerer's ring hits this many times as hard; Earth and Air take Attunement's poise and push. */
    novaFireDamage: 1.5,
    /**
     * Blazing Charge (the Spellblade's Charge; Michael, 6 Nov, A): the dash leaves a strip
     * blazingTrailWidth wide along its path for blazingTrailSeconds; every standing enemy in it takes
     * blazingTrailDamage of the Charge's damage a second, dealt each blazingTrailTickMs. The element
     * only colours it until the states come.
     */
    blazingTrailSeconds: 3,
    blazingTrailWidth: 1,
    blazingTrailDamage: 0.15,
    blazingTrailTickMs: 500,
    /**
     * Spectral blades (the Spellblade's signature; Michael, 6 Nov, A): spectralBlades swords circle a
     * spinning Spellblade once over the Whirlwind, in a band from its reach to spectralBladeReach past
     * it; each blade hits an enemy it passes once a spin for spectralBladeDamage of the Whirlwind's hit.
     */
    spectralBlades: 2,
    spectralBladeReach: 1,
    spectralBladeDamage: 0.3,
  },
  abilities: {
    /**
     * Melee abilities that protect (C6; Michael, 29 Oct: they "make you really vulnerable, especially
     * the Whirlwind"): Charge's dash is invulnerable like a roll, and Whirlwind's spin takes
     * whirlwindDamageTaken of each hit and is never staggered.
     */
    whirlwindDamageTaken: 0.3,
    // Knight Q: dash, staggering the first enemy hit.
    chargeWindupMs: 120,
    chargeDashMs: 300,
    chargeRecoveryMs: 260,
    chargeDistance: 6,
    chargeDamage: 1.2,
    chargeCooldownMs: 3000,
    // Knight E: spin in place (you can drift slowly), hitting everything around repeatedly.
    whirlwindWindupMs: 120,
    whirlwindDurationMs: 1200,
    whirlwindRecoveryMs: 300,
    whirlwindTickMs: 200,
    whirlwindRadius: 2.4,
    whirlwindDamage: 0.5,
    whirlwindMoveFrac: 0.45,
    whirlwindSpinsPerSec: 2.5,
    whirlwindCooldownMs: 4000,
    // Archer Q: five arrows in a cone.
    volleyWindupMs: 360,
    volleyRecoveryMs: 320,
    volleyArrows: 5,
    volleySpreadDeg: 40,
    volleyDamage: 0.8,
    volleyCooldownMs: 3500,
    // Archer E: backflip away and fire a slowing arrow.
    disengageWindupMs: 100,
    disengageDurationMs: 450,
    disengageRecoveryMs: 220,
    disengageDistance: 4,
    disengageDamage: 1.0,
    disengageSlowMs: 2000,
    disengageCooldownMs: 3000,
    // Mage Q: freeze everything nearby.
    frostRingWindupMs: 320,
    frostRingRecoveryMs: 380,
    frostRingRadius: 4,
    frostRingDamage: 0.5,
    frostFreezeMs: 1500,
    frostRingCooldownMs: 4000,
    // Mage E: teleport; the next bolt crits.
    blinkWindupMs: 90,
    blinkRecoveryMs: 160,
    blinkDistance: 7,
    blinkCritMultiplier: 2,
    blinkCooldownMs: 3000,
    /**
     * The Rogue's two (class abilities, `docs/progression.md` 7): the class's own, with daggers and
     * knives alike. Shadowstep steps behind a target within shadowstepReachM and strikes it from
     * there; with none in reach it is a dash of shadowstepDistance. Fan of Knives throws
     * fanOfKnivesKnives knives evenly round the Rogue, each fanOfKnivesDamage.
     */
    shadowstepWindupMs: 100,
    shadowstepDurationMs: 250,
    shadowstepRecoveryMs: 260,
    shadowstepReachM: 8,
    shadowstepDistance: 5,
    shadowstepDamage: 1.4,
    shadowstepCooldownMs: 3500,
    fanOfKnivesWindupMs: 150,
    fanOfKnivesRecoveryMs: 300,
    fanOfKnivesKnives: 10,
    fanOfKnivesDamage: 0.6,
    fanOfKnivesCooldownMs: 4000,
    // Off-hand (C4): the shield's bash on 3, knocking the nearest enemy in front off its feet.
    bashWindupMs: 100,
    bashDurationMs: 120,
    bashRecoveryMs: 300,
    bashCooldownMs: 2500,
    bashRangeM: 2.2,
    bashArcDeg: 100,
    bashDamage: 0.8,
    bashKnockbackM: 2,
    // The tome's ward (C5): the next hit on you and every ally near you is absorbed, for a while.
    wardWindupMs: 200,
    wardDurationMs: 100,
    wardRecoveryMs: 300,
    wardCooldownMs: 4000,
    wardRadiusM: 5,
    wardSeconds: 8,
    // The buckler's deflect (C5): for a moment every hit on you is parried.
    deflectWindupMs: 0,
    deflectDurationMs: 450,
    deflectRecoveryMs: 150,
    deflectCooldownMs: 2500,
    /** Steady Guard (the Ranger's card): the deflect parries this much longer. */
    steadyGuardMs: 150,
    // The parrying dagger's riposte (the builds pass, Michael's A, 9 Nov): a short parry on 3, and a hit
    // parried in it makes the next blow within the window a crit.
    riposteWindupMs: 0,
    riposteDurationMs: 300,
    riposteRecoveryMs: 150,
    riposteCooldownMs: 2500,
    riposteWindowMs: 2000,
    riposteCritMult: 1.5,
    /** Quick Riposte (the Rogue's card): the riposte's cooldown is this share of its own. */
    quickRiposteCooldownMult: 0.6,
    /** Quick Draw (the Ranger's card): a bow's heavy and its second charge need this share of the hold. */
    quickDrawMult: 0.6,
    // The focus orb's Focus (the builds pass, Michael's A, 9 Nov): for a while every cast comes
    // faster and hits harder.
    focusWindupMs: 150,
    focusDurationMs: 100,
    focusRecoveryMs: 200,
    focusCooldownMs: 5000,
    focusSeconds: 6,
    focusSpeed: 0.2,
    focusDamageMult: 1.3,
    // The hand crossbow's quick shot (C5): two bolts from the off hand.
    quickShotWindupMs: 100,
    quickShotDurationMs: 60,
    quickShotRecoveryMs: 250,
    quickShotCooldownMs: 2000,
    quickShotDamage: 0.9,
    /** Triple Shot (the Rogue's card): a third bolt between the two, and the outer two this far apart (radians). */
    tripleShotSpread: 0.08,
  },

  /** Soft targeting (brief: "Camera and controls"). */
  targeting: {
    /** Cone around the aim (camera forward) that attacks look for a target in. */
    coneDeg: 70,
    meleeRange: 4,
    rangedRange: 25,
    /** Melee lunges stop this far short of the target. */
    lungeStopShort: 0.8,
    /** With a target, a swing's lunge may stretch by up to this much to close the gap. */
    lungeMagnetM: 1.8,
    /** Bolts curve toward their target by at most this much in total. */
    boltHomingDeg: 15,
    boltHomingRateDeg: 180,
  },

  /** Lock-on (Tab, middle click, right stick click). */
  lockOn: {
    range: 25,
    /** Targets within this angle of the camera's view are considered. */
    acquireConeDeg: 70,
    /** How quickly the camera swings to keep the target framed (1/s). */
    cameraYawRate: 8,
    /** How far the camera's look point moves from the hero toward the target (0..1). */
    framing: 0.35,
    /** A mouse/stick flick of this much yaw (deg) within flickWindowMs switches targets. */
    flickDeg: 7,
    flickWindowMs: 250,
    breakDistance: 30,
    /** How fast the aim mark (D11) glides to a new target or point (1/s). */
    reticleRate: 22,
  },

  camera: {
    distance: 5.5,
    /** The player's zoom (the wheel, - and =, the d-pad): a multiple of distance, kept in the browser. */
    zoomMin: 0.5,
    zoomMax: 2,
    /** Each wheel notch or press multiplies or divides the zoom by this. */
    zoomStep: 1.12,
    /** The pad's d-pad down steps through near, middle (1) and far, and back round (Michael, 6 Dec, A). */
    zoomNear: 0.7,
    zoomFar: 1.5,
    /** How fast the camera eases to a new zoom (1/s). */
    zoomRate: 12,
    /**
     * Free aim over the shoulder (D12, Michael 28 Oct): with a ranged weapon out and no lock-on, shots
     * go through the reticle at the screen's centre, up and down too, and the camera sits over the
     * right shoulder so the hero is not in the way. Off is the slice's aim at the soft target.
     */
    freeAim: true,
    /** How far right of the hero the camera's pivot moves (m), and how fast it gets there (1/s). */
    shoulderOffset: 0.85,
    shoulderRate: 8,
    /** Over the shoulder, the camera comes in to this share of its distance. */
    shoulderZoom: 0.8,
    /** With nothing under the reticle, shots aim at a point this far along it (m). */
    aimRange: 40,
    pivotHeight: 1.7,
    fovDeg: 60,
    /** Field of view widens this much at full sprint. */
    sprintFovBoostDeg: 5,
    fovBlendRate: 6,
    pitchMinDeg: -30,
    pitchMaxDeg: 60,
    /** Pitch the camera starts at. Positive = camera above the pivot looking down. */
    startPitchDeg: 15,
    minDistance: 1.5,
    /** Radius of the sphere cast that stops the camera at walls and the floor. */
    collisionRadius: 0.25,
    /** Extra radius for the "soft" cast so the camera starts easing in before it touches anything. */
    softMargin: 0.35,
    /** Exponential rate (1/s) when pulling in toward an obstruction. */
    pullInRate: 14,
    /** Exponential rate (1/s) when easing back out after an obstruction clears. */
    pushOutRate: 3,
    /** When walls force the camera closer than minDistance, it cranes upward instead (max extra pitch). */
    craneMaxDeg: 85,
    craneRate: 8,
    /** Collision also checks where the orbit will be this far ahead (s), so fast swings into walls ease in early. */
    anticipationSec: 0.15,
    /** Smoothing (1/s) on the orbit speed estimate used for anticipation. */
    orbitVelocitySmoothing: 20,
    /** How tightly the pivot tracks the hero (1/s). Higher = stiffer. */
    followRate: 25,
    /** Separate, softer vertical tracking so jumps don't yank the camera. */
    verticalFollowRate: 7,
    mouseSensitivity: 0.12,
    invertY: false,
    gamepadYawDegPerSec: 220,
    gamepadPitchDegPerSec: 150,
    /** Pillars between camera and hero fade to this opacity. */
    occluderOpacity: 0.18,
    occluderFadeRate: 10,
    /** Radius of the line-of-sight cast used to detect occluding pillars. */
    occluderProbeRadius: 0.3,
    nearPlane: 0.1,
    farPlane: 200,
    /**
     * A teammate's name plate is drawn over everything, so one standing just in front of the camera
     * would fill a third of the screen (the critic, 4 Nov). Its height is capped at this share of the
     * viewport (about its size at the usual camera distance), and it fades out between these two
     * distances from the camera (m).
     */
    nameplateMaxScreen: 0.06,
    nameplateFadeNear: 2.5,
    nameplateHideNear: 1.2,
  },

  /** Procedural animation for the primitive knight; goes away with real animation clips. */
  heroAnim: {
    /** Metres travelled per full gait cycle (two steps). */
    strideLength: 2.2,
    stepHeight: 0.16,
    bobHeight: 0.05,
    runLeanDeg: 10,
    /** Extra lean and stride length at full sprint. */
    sprintLeanDeg: 8,
    sprintStrideScale: 1.3,
    armSwing: 0.6,
    /** Blend rate (1/s) between locomotion, attacks and air poses. */
    blendRate: 14,
    /** How much attacks sweep through their key poses instead of stopping at each (0..1). */
    attackFlow: 0.55,
    /** Crouch on landing, in metres of hip drop. */
    landCrouch: 0.12,
  },

  input: {
    stickDeadzone: 0.18,
    /** Exponent on look-stick magnitude; >1 gives finer control near center. */
    lookStickCurve: 2.0,
    /** Two W presses this close start the keyboard's sprint (Michael, 16 Nov, A and his note). */
    sprintDoubleTapMs: 300,
    /** The keyboard's sprint ends after this long with no move key held, so changing keys does not end it. */
    sprintStopGraceMs: 150,
  },

  /**
   * The look. M6 art direction (Michael): dark fantasy in an 80s-90s pixel
   * style on a CRT, purple shadows against orange firelight.
   */
  look: {
    exposure: 1.35,
    /** How far the Hollow King's third phase dims the hall (G4b): this share of the exposure, eased in over `kingDimS`. */
    kingDim: 0.4,
    kingDimS: 1.5,
    /** A Chilled hero's frost shell (E1d): its brightest, and the seconds it fades in and out over. */
    chillTint: 0.3,
    chillTintFadeS: 0.35,
    /** Metres from a shut rest or boss gate within which its "Clear N more" words show (they draw through walls). */
    exitLabelRange: 14,
    /** Device pixel ratio cap, used only when pixelSize is 1 (retro pixels off). */
    maxPixelRatio: 2,
    /**
     * A figure's parts (an enemy's or a hero's) smaller than this (bounding radius, metres, as drawn) cast no shadow: each
     * was a second draw call for a shadow inside a limb's. Read as a figure is built.
     */
    shadowMinPartM: 0.07,
    /** A figure's rigid parts joined into one mesh a bone and material and its limbs skinned (render/merge.ts), enemies and heroes alike. Read as a figure is built. */
    mergeFigures: true,
    /**
     * Enemies cast nothing into the moon's shadow map and draw a soft disc under their feet instead (3 Dec desktop rerun:
     * the shadow pass was a third of a crowded frame); heroes and henchmen keep real shadows. Read as a figure is built.
     */
    enemyBlobShadows: true,
    /**
     * The big gold banners over a dungeon floor ("Room 2", "Room cleared", a boss's roar): off since Michael's 4 Dec note
     * ("a bit heavy handed in explaining what's happening, we can let the players figure it out"). The arena keeps its waves'.
     */
    floorBanners: false,
    /**
     * The enemies that are not bones, livelier against the grey stone (Michael, 4 Dec): their
     * materials' saturation times this, and their lightness lifted this share of the way to white.
     */
    enemySaturation: 1.5,
    enemyLift: 0.12,
    /** The blob's radius as a multiple of the enemy's collision radius, and its darkness at the centre. Read as a figure is built. */
    blobScale: 1.5,
    blobOpacity: 0.55,
    /** A floor's stone, walls and props keep the matrices they were built with, and so does the scene, instead of three recomposing them every frame (render/freeze.ts). Read as a floor is built and when the renderer starts. */
    freezeStatic: true,
    /** Screen pixels per game pixel: the scene renders this much smaller and is scaled up with hard edges. 1 = off. */
    pixelSize: 3,
    /** The colour grade, palette and fringing below (off = clean modern image). */
    retro: true,
    /** Levels per colour channel after dithering (lower = chunkier palette). */
    colorLevels: 24,
    ditherStrength: 0.85,
    contrast: 1.12,
    saturation: 1.15,
    /** Split tone: shadows pulled toward the first colour, highlights toward the second. */
    shadowTint: 0x6a58b0,
    highlightTint: 0xffae6a,
    splitTone: 0.28,
    /** Colour fringing at the screen's sides, in game pixels. */
    aberration: 0.9,
    vignette: 0.45,
    /** CRT glass over everything (scanlines, aperture mask, rounded screen). */
    crt: true,
    scanlines: 0.3,
    /** Rounded-corner radius of the screen, in CSS pixels. */
    crtCornerPx: 26,
    fogColor: 0x1d1030,
    fogDensity: 0.018,
    backgroundColor: 0x0b0712,
    hemiSkyColor: 0x5c4e86,
    hemiGroundColor: 0x2a1610,
    hemiIntensity: 1.1,
    /** High key light: violet, as if from a moonlit opening. */
    moonColor: 0xc8bcff,
    moonIntensity: 1.6,
    shadowMapSize: 2048,
    shadowRadius: 4,
    torchColor: 0xff8a3a,
    torchIntensity: 40,
    torchRange: 18,
    torchFlicker: 0.22,
    rimColor: 0xb08aff,
    rimIntensity: 0.8,
    /** Strength of the reflection map on the knight's armour. */
    metalEnvIntensity: 1.0,
    bloomStrength: 0.75,
    bloomRadius: 0.55,
    bloomThreshold: 0.7,
    /** Embers drifting up from torches and braziers, and dust hanging in the air. */
    embers: 140,
    dust: 220,
    /**
     * The look note's item 1 (`docs/look.md`): the dungeon's stone violet-grey under the torches, the
     * base every dungeon's tint multiplies, in place of the old warm brown. Read when a floor's
     * textures are made, so an edit shows on the next floor.
     */
    violetStone: true,
    /**
     * Lava's glow (look 1): its brightest vein stays under the bloom's threshold, so it reads orange by
     * its own colour instead of blooming white over the telegraphs and the party; `lavaPulse` either side.
     */
    lavaGlow: 0.95,
    lavaPulse: 0.08,
    /** Heroes', henchmen's and keepers' heads at this scale (look 2: about seven heads tall). Read when a figure is built. */
    figureHeadScale: 0.78,
    /** Capes and cloaks at this size, width and length (look 2: half the figure). Read when a figure is built. */
    capeScale: 1.25,
    /**
     * Faces as a pixel texture on the head's front (look 2): eyes, brows, the nose's shadow and the
     * mouth drawn on the face, in place of the two eye spheres. Off: the plain faces and their eyes. Read when a figure is built.
     */
    faceTextures: true,
    /** Hair that falls past the shoulders in two or three masses (look 2): the ranger's fall and braid, the sorceress's curls. Read when a figure is built. */
    hairMasses: true,
    /** A great helm's visor plate, its slit either side of a bar and breaths below (look 2), in place of the slice's T. Read when a figure is built. */
    visorPlate: true,
    /** Capes as cloth (look 2): folds, a torn hem and the class's emblem (the ranger's leaf, the sorceress's star) in a texture. Read when a figure is built. */
    capeCloth: true,
    /**
     * Materials that read apart (look 2): plate with a bright rim and dents, cloth a matte weave,
     * leather a dark grain, as small pixel maps on the shared materials (heroes and worn gear). Read when a palette is built.
     */
    materialFinish: true,
    /**
     * No mannequins (look 3): a hero wearing no armour (only a weapon, a shield or trinkets, as a fresh
     * save does) is their weapon's class figure holding what they wear, not the plain-clothed body. Read when a look changes.
     */
    classFigures: true,
    /** The knight's helm off in the village, his bearded face and dark hair; on in a dungeon (look 3). Read each frame. */
    helmOffInVillage: true,
    /** The staff topped with a burning orb that flickers, as the cover's sorceress holds it (look 3); off, the slice's frost crystal. Read when a figure is built. */
    burningOrb: true,
    /** Keeper Wren as the art's seer: a violet robe, a violet cape with a gold star, her own face (look 3). Read when a figure is built. */
    seerWren: true,
    /** Aldous, Old Fenn and Marta dressed for their trades: shirt, waistcoat and apron, the innkeeper's white beard, the warden's dress and keys; no weapons (look 3). Read when a figure is built. */
    keeperTrades: true,
    /** Armour drawn over the class figure slot by slot: a slot with nothing in it shows the class figure's part (the knight's helm, cape, greaves), not plain clothes (look 3). Read when a hero's look changes. */
    armourOverClass: true,
    /** A hanging sign by each door, a sack, a mug, a chest or the ring, with a gold stud a tier; the board over the door names the building alone (look 4). Read when the village is built. */
    hangingSigns: true,
    /** Lanterns by the shop doors and on posts round the square and down the south path, lit with the windows; the order's banners on the shrine and by the wall (look 4). Read when the village is built. */
    squareLamps: true,
    /** The village's ring on a fieldstone dais with a step and a kerb, a brazier burning violet either side (look 4). Read when the village is built. */
    ringDais: true,
    /** The Ossuary Mason's Bound drawn: a violet bond from each standing Wardstone to it and a ward round it, gone with the last stone (Michael, 7 Dec). Read each frame. */
    masonBonds: true,
    /** The square's well as a fountain: a stone basin on its footprint, a column, a warden's statue with a sword held up, water falling into the basin (look 4). Read when the village is built. */
    fountain: true,
    /** Each telegraph colour its own edge as well as its colour, so a player who cannot tell orange from red still reads the floor: a strike solid, a heavy double, a projectile dashed, magic runed (menus 8). Read as a telegraph is made. */
    telegraphEdges: true,
    /** A jump icon riding the front edge of a low blow's telegraph (M1's: a heavy's slam, the Warden's sweep and slams, the Gravehand's knuckles and sweep, the Mason's shockwave), so the floor says a jump clears it (menus 8). Read as a telegraph is made. */
    jumpIcons: true,
    /** Over each add with a weakness, the style that hurts it: a staff over the armoured (the Gravehand's Iron Ring), a bow over the warded (its Silver Ring), so the rings' lesson is seen, not said (menus 8). Read when an enemy's figure is built. */
    weaknessIcons: true,
    /** Grubnose's loot pile flares gold and spills a stream of coins to each Nest Slinger it pays for, so the pile and the goblins are seen to be linked (menus 8). Read as the events are drawn. */
    pileSpill: true,
    /** The boss bar tells its lessons without words: a notch at each phase's share of health (bright ahead, dim once passed), and while the Mason is Bound the Wardstones' icon with how many stand, in place of "Bound: break the Wardstones" (menus 8). Read each frame. */
    bossBarIcons: true,
    /** The rest room's choice as pictures over its rings: a house with the bag over the gold ring home, stairs down with the bag and a plus over the violet ring deeper (menus 8). Read as a ring's words are drawn. */
    ringIcons: true,
    /** The village fills as it grows: what each building's tiers add out on the square, the store's stalls, awning and cart first (look 5). Read when the village is built. */
    villageFills: true,
    /** The village's people as cheap figures (one mesh, one material, a blob each): sellers, drinkers, a hired hand, an acolyte and a child, each from its building's tier, walking a short beat (look 5). Read when the village is built. */
    villageCrowd: true,
    /** The village's loose static meshes joined a material at a time, the square's and the interiors' apart (look 5, to pay for the crowd). Read when the village is built. */
    villageMerge: true,
    /** The village's skyline over the wall: hills in two violet layers, the castle on its crag with lit windows, the blood moon low and large, a few birds; five draws (look 6). Read when the village is built. */
    skyline: true,
  },

  /**
   * The village's mood (T3; Michael, 27 Oct: a golden afternoon): these replace the matching look
   * values while the party is in the village. Low warm sun from the west, honey light, bluish shade,
   * a clear sky fading to a gold horizon, motes of dust in the light and no embers. The player's own
   * settings (pixel size, the CRT, scanlines) still come from look.
   */
  villageLook: {
    exposure: 1.2,
    contrast: 1.06,
    saturation: 1.12,
    shadowTint: 0x4f5c9c,
    highlightTint: 0xffc47a,
    splitTone: 0.2,
    vignette: 0.3,
    fogColor: 0xe9bf8c,
    fogDensity: 0.006,
    skyTopColor: 0x8fb8e2,
    skyHorizonColor: 0xffd49a,
    hemiSkyColor: 0xffe4b8,
    hemiGroundColor: 0x5e4a32,
    hemiIntensity: 1.25,
    /** The sun: in the look's moon slot (the one shadow-casting light), low in the west. */
    moonColor: 0xffc27a,
    moonIntensity: 3.0,
    sunHeightDeg: 24,
    sunBearingDeg: 250,
    rimColor: 0xffd59a,
    rimIntensity: 0.45,
    bloomStrength: 0.4,
    bloomRadius: 0.5,
    bloomThreshold: 0.82,
    embers: 0,
    dust: 160,
    /** Window glass's glow in the afternoon; dusk and night below raise it, so the bloom catches lit windows. */
    windowGlow: 0.35,
    /**
     * The day turning (Michael, 4 Dec, B on "The village's time of day"; `docs/look.md` 1): the values
     * above are the afternoon, and the village turns through dusk (the boards' sky: blood-moon orange
     * under night violet, a low warm moon) to night and back over real time. Every browser reads the
     * same wall clock, so a party sees the same sky. Only the browser reads these.
     */
    dayCycle: true,
    /** A whole day, afternoon round to afternoon, in real minutes. */
    dayMinutes: 40,
    /** Hold the day here, for tuning and screenshots: 0 afternoon, 0.5 dusk, 1 night; below 0 the clock runs. */
    dayHold: -1,
    duskExposure: 1.05,
    duskFogColor: 0x3e2c4e,
    duskFogDensity: 0.009,
    duskSkyTopColor: 0x1e1430,
    duskSkyHorizonColor: 0xe0582a,
    duskHemiSkyColor: 0x7a6aa8,
    duskHemiGroundColor: 0x2e2436,
    duskHemiIntensity: 1.1,
    duskMoonColor: 0xffa070,
    duskMoonIntensity: 1.8,
    duskSunHeightDeg: 10,
    duskSunBearingDeg: 255,
    duskRimColor: 0xff9a6a,
    duskRimIntensity: 0.6,
    duskShadowTint: 0x40347a,
    duskHighlightTint: 0xffb488,
    duskBloomThreshold: 0.78,
    duskWindowGlow: 1.4,
    nightExposure: 0.95,
    nightFogColor: 0x1c1a30,
    nightFogDensity: 0.011,
    nightSkyTopColor: 0x07081a,
    nightSkyHorizonColor: 0x2a2450,
    nightHemiSkyColor: 0x46508a,
    nightHemiGroundColor: 0x1a1622,
    nightHemiIntensity: 0.7,
    nightMoonColor: 0xa8b8ff,
    nightMoonIntensity: 1.4,
    nightSunHeightDeg: 38,
    nightSunBearingDeg: 140,
    nightRimColor: 0x9aaaff,
    nightRimIntensity: 0.5,
    nightShadowTint: 0x2a3060,
    nightHighlightTint: 0xc8d0ff,
    nightBloomThreshold: 0.74,
    nightWindowGlow: 2.2,
    /**
     * Each building's look steps up once at this tier (Michael, 1 Nov, A: within the four tiers, one
     * step at III): the Storehouse to dressed stone, the Store and the Tavern a lived-in upper floor.
     */
    stepTier: 3,
  },

  /**
   * Each dungeon its own stone, light and fog (Michael, 4 Dec, A on "Dungeons that look different":
   * the dungeon-scale note's step 1, on today's pieces). A story dungeon's prefix is its id in camel
   * case; a random run takes its type's. Floor and wall tint the stone; the rest replace the look's
   * fog, fill, key light and torches while on that dungeon's floors. Only the browser reads these.
   */
  dungeonLook: {
    /** Off: every floor in the slice's violet stone, as before. */
    enabled: true,
    /** Each dungeon's one dressing (dressing.ts): skulls, candles, moss, puddles, embers or crystals. */
    dressing: true,
    /** The Warrens drawn as a cave (rock walls, rock columns, timber shoring, earth, no vault); off, the Crypt's stone in brown. */
    caves: true,
    /** At most this many in each room: corners for the upright ones, open floor for the flat. */
    dressingPerRoom: 2,
    /** A random Haunted Crypt: the slice's violet dungeon, as it always was. */
    hauntedCryptFloorColor: 0xffffff,
    hauntedCryptWallColor: 0xffffff,
    hauntedCryptFogColor: 0x1d1030,
    hauntedCryptHemiSkyColor: 0x5c4e86,
    hauntedCryptHemiGroundColor: 0x2a1610,
    hauntedCryptMoonColor: 0xc8bcff,
    hauntedCryptTorchColor: 0xff8a3a,
    hauntedCryptBackgroundColor: 0x0b0712,
    hauntedCryptFogDensity: 0.018,
    /** The processional nave's portcullis (dungeon scale 4): the violet light behind its bars, `03`'s glow. */
    processionalGlowColor: 0x9b5cff,
    processionalGlowOpacity: 0.6,
    /**
     * The road (towns 3): outdoors, lit by the village's sky and sun at the same time of day; only its
     * ground, rock and fires are its own. No fog or fill of its own, so it is never a dungeon's look.
     */
    roadFloorColor: 0x7f8a52,
    roadWallColor: 0x9a9484,
    roadTorchColor: 0xffa860,
    /** The dirt track worn along a road, over its grass (towns 3). */
    roadTrackColor: 0x9a7f58,
    /** The trees standing in an ambush's clearing (the pieces' pillars on a road): bark and leaves. */
    roadBarkColor: 0x5a4030,
    roadLeafColor: 0x4f7a3a,
    /** The overturned cart that blocks some ambushes' shut ways in place of a fallen tree (towns 3). */
    roadCartColor: 0x7a5636,
    /** A random Goblin Warrens: mud and smoke. */
    goblinWarrensFloorColor: 0xb09470,
    goblinWarrensWallColor: 0xa08460,
    goblinWarrensFogColor: 0x1e180c,
    goblinWarrensHemiSkyColor: 0x6a5c38,
    goblinWarrensHemiGroundColor: 0x2c2010,
    goblinWarrensMoonColor: 0xe6d39a,
    goblinWarrensTorchColor: 0xff7c2a,
    goblinWarrensBackgroundColor: 0x0c0904,
    goblinWarrensFogDensity: 0.02,
    /** The Old Cellar: brown brick under the inn. */
    oldCellarFloorColor: 0xd0a47c,
    oldCellarWallColor: 0xc08a66,
    oldCellarFogColor: 0x26170c,
    oldCellarHemiSkyColor: 0x80603f,
    oldCellarHemiGroundColor: 0x2e1c0c,
    oldCellarMoonColor: 0xffd6a6,
    oldCellarTorchColor: 0xff9a48,
    oldCellarBackgroundColor: 0x100a05,
    oldCellarFogDensity: 0.016,
    /** Mossgate Barrow: a mossy green barrow. */
    mossgateFloorColor: 0xa2c08c,
    mossgateWallColor: 0x90b07a,
    mossgateFogColor: 0x0f2216,
    mossgateHemiSkyColor: 0x4f805c,
    mossgateHemiGroundColor: 0x1c2610,
    mossgateMoonColor: 0xc2ecc2,
    mossgateTorchColor: 0xffb060,
    mossgateBackgroundColor: 0x060e08,
    mossgateFogDensity: 0.02,
    /** The Saltmarsh Warrens: wet mud. */
    saltmarshFloorColor: 0xa89068,
    saltmarshWallColor: 0x96805c,
    saltmarshFogColor: 0x1a1c10,
    saltmarshHemiSkyColor: 0x5e6a40,
    saltmarshHemiGroundColor: 0x262010,
    saltmarshMoonColor: 0xdcd8a0,
    saltmarshTorchColor: 0xff8434,
    saltmarshBackgroundColor: 0x0a0a05,
    saltmarshFogDensity: 0.022,
    /** Emberhall: soot and ember glow. */
    emberhallFloorColor: 0x8c7470,
    emberhallWallColor: 0x705c58,
    emberhallFogColor: 0x2c0c06,
    emberhallHemiSkyColor: 0x6e3020,
    emberhallHemiGroundColor: 0x3c1006,
    emberhallMoonColor: 0xffa070,
    emberhallTorchColor: 0xff6420,
    emberhallBackgroundColor: 0x120402,
    emberhallFogDensity: 0.022,
    /** The Hollow Crown: cold blue-violet. */
    hollowCrownFloorColor: 0xaab6e6,
    hollowCrownWallColor: 0x9ca6dc,
    hollowCrownFogColor: 0x0c1432,
    hollowCrownHemiSkyColor: 0x4a60a6,
    hollowCrownHemiGroundColor: 0x141a32,
    hollowCrownMoonColor: 0xaccaff,
    hollowCrownTorchColor: 0x96b8ff,
    hollowCrownBackgroundColor: 0x050818,
    hollowCrownFogDensity: 0.017,
  },

  debug: {
    /** 0.25 when slow motion is on; read by the main loop. */
    slowMoScale: 0.25,
    slowMo: false,
    showColliders: false,
    /** Draw attack hit areas, hurt cylinders and enemy swings (brief: hitbox overlay). */
    showHitboxes: false,
    /** Grunts spawn in waves. */
    enemiesEnabled: true,
    /** Grunts still move and telegraph but never swing. */
    passiveEnemies: false,
    godMode: false,
  },
};

export type Tuning = typeof tuning;

/** Slider ranges for the debug panel: "section.key" -> [min, max, step]. */
export const tuningRanges: Record<string, [number, number, number]> = {
  'heal.bloomSelf': [0, 0.1, 0.005],
  'heal.regenPerS': [0, 0.05, 0.001],
  'heal.regenDelayS': [0, 30, 0.5],
  'bosses.extraPlayerHealth': [0, 1, 0.05],
  'bosses.partyHealthPastTwo': [0, 4, 0.05],
  'bosses.henchmanHealthWeight': [0, 1.5, 0.05],
  'bosses.henchmanWeight': [0, 1, 0.05],
  'bosses.soloCooldownScale': [0.5, 3, 0.05],
  'bosses.henchmanPace': [0.5, 3, 0.05],
  'bosses.armourTells': [0, 4, 1],
  'bosses.extraPlayerArmour': [0, 3, 0.05],
  'bosses.armourHoldMaxS': [0, 30, 1],
  'bosses.attentionWindowS': [0.5, 15, 0.5],
  'bosses.attentionRun': [1, 10, 1],
  'bosses.armourTaken': [0, 1, 0.05],
  'bosses.wardArrowMult': [1, 3, 0.05],
  'bosses.resist': [0, 0.6, 0.05],
  'bosses.castSpeed': [0, 0.5, 0.05],
  'bosses.baneMult': [1, 2, 0.05],
  'sim.tickRate': [20, 120, 1],

  'coop.bleedOutMs': [5000, 90000, 1000],
  'coop.crawlSpeed': [0, 3, 0.1],
  'coop.draughtsPerFloor': [0, 5, 1],

  'dungeon.tier': [1, 3, 1],
  'dungeon.basePieces': [10, 50, 1],
  'dungeon.piecesPerFloor': [0, 15, 1],
  'dungeon.piecesPerTier': [0, 20, 1],
  'dungeon.piecesPerLevel': [0, 3, 0.1],
  'dungeon.budgetPerCell': [0.1, 3, 0.05],
  'dungeon.budgetPerFloor': [0, 1, 0.05],
  'dungeon.budgetPerExtraPlayer': [0, 5, 0.5],
  'dungeon.rolesBase': [0, 5, 1],
  'dungeon.rolesPerTier': [0, 3, 0.5],
  'dungeon.maxRoles': [0, 5, 1],
  'dungeon.firstGroupShare': [0.2, 1, 0.05],
  'dungeon.attackersPerHero': [1, 6, 1],
  'hirelings.reactMs': [0, 2000, 10],
  'hirelings.dodgeChance': [0, 1, 0.05],
  'hirelings.guardMs': [0, 3000, 50],
  'hirelings.aggroRange': [2, 40, 1],
  'hirelings.answerShotRange': [2, 40, 1],
  'hirelings.followDistance': [1, 12, 0.5],
  'hirelings.spacing': [0, 4, 0.1],
  'hirelings.stuckMs': [500, 10000, 100],
  'hirelings.stuckMoveM': [0.2, 4, 0.1],
  'hirelings.reach': [0.5, 4, 0.1],
  'hirelings.attackEveryTicks': [1, 60, 1],
  'hirelings.bowRange': [3, 20, 0.5],
  'hirelings.staffRange': [3, 20, 0.5],
  'hirelings.rangedMin': [0, 10, 0.5],
  'hirelings.abilityCheckTicks': [1, 240, 1],
  'hirelings.abilityChance': [0, 1, 0.05],
  'hirelings.comboChance': [0, 1, 0.05],
  'hirelings.quickReact': [0.1, 1, 0.05],
  'hirelings.damagePerLevel': [0, 0.1, 0.005],
  'hirelings.sprintKeep': [0, 200, 1],
  'village.hireCoin': [0, 500, 5],
  'village.henchmanCapPerTier': [1, 50, 1],
  'village.ceremonySeconds': [0, 10, 0.5],
  'dungeon.hauntedRiseMs': [0, 5000, 50],
  'dungeon.hauntedHp': [0.1, 1, 0.05],
  'dungeon.healOnClear': [0, 1, 0.05],
  'dungeon.restHeal': [0, 1, 0.05],
  'dungeon.clearsBeforeExit': [0, 5, 1],
  'dungeon.clearsBeforeExitDeep': [0, 5, 1],
  'dungeon.clearsDeepFrom': [1, 5, 1],
  'dungeon.seed': [0, 99999, 1],
  'dungeon.pieces': [0, 50, 1],
  'sim.maxStepsPerFrame': [1, 60, 1],

  'movement.walkSpeed': [0.5, 5, 0.1],
  'movement.runSpeed': [2, 12, 0.1],
  'movement.sprintSpeed': [2, 16, 0.1],
  'movement.runThreshold': [0.1, 1, 0.05],
  'movement.acceleration': [5, 120, 1],
  'movement.deceleration': [5, 120, 1],
  'movement.turnRateDeg': [90, 2000, 10],
  'movement.faceTurnRateDeg': [90, 3000, 10],
  'movement.strafeSpeedFrac': [0.2, 1, 0.01],
  'movement.backpedalSpeedFrac': [0.2, 1, 0.01],
  'movement.radius': [0.2, 0.8, 0.01],
  'movement.height': [1, 3, 0.05],

  'dodge.durationMs': [150, 1000, 10],
  'dodge.distance': [1, 10, 0.1],
  'dodge.easeOutPower': [0, 5, 0.1],
  'dodge.iframesMs': [0, 1000, 10],
  'magicka.max': [20, 300, 1],
  'magicka.regenPerS': [0, 50, 0.5],
  'magicka.chargeCost': [0, 100, 1],
  'magicka.shadowstepCost': [0, 100, 1],
  'magicka.fanOfKnivesCost': [0, 100, 1],
  'magicka.whirlwindCost': [0, 100, 1],
  'magicka.volleyCost': [0, 100, 1],
  'magicka.disengageCost': [0, 100, 1],
  'magicka.frostRingCost': [0, 100, 1],
  'magicka.blinkCost': [0, 100, 1],
  'magicka.bashCost': [0, 100, 1],
  'magicka.wardCost': [0, 100, 1],
  'magicka.deflectCost': [0, 100, 1],
  'magicka.riposteCost': [0, 100, 1],
  'magicka.focusCost': [0, 100, 1],
  'magicka.quickShotCost': [0, 100, 1],
  'stamina.max': [20, 300, 1],
  'stamina.dodgeCost': [0, 100, 1],
  'stamina.sprintPerS': [0, 60, 1],
  'stamina.heavyCost': [0, 100, 1],
  'stamina.blockCost': [0, 100, 1],
  'stamina.blockHeavyCost': [0, 100, 1],
  'stamina.regenPerS': [5, 200, 1],
  'stamina.regenDelayMs': [0, 3000, 50],
  'stamina.emptyRecoverFrac': [0, 1, 0.01],
  'dodge.minGapMs': [0, 500, 10],
  'dodge.backstepDistanceFrac': [0.1, 1.5, 0.05],
  'coop.maxPlayers': [1, 4, 1],
  'coop.reviveMs': [0, 10000, 100],
  'coop.reviveRadius': [0.5, 5, 0.1],
  'coop.reviveHpFrac': [0.05, 1, 0.05],
  'coop.joinInvulnMs': [0, 5000, 100],
  'coop.lagGraceMs': [0, 400, 10],
  'coop.snapshotEveryTicks': [1, 6, 1],
  'coop.inputBufferTicks': [0, 8, 1],
  'coop.interpDelayMs': [0, 300, 5],
  'coop.interpDelayMaxMs': [0, 500, 10],
  'coop.clockWindowMs': [1000, 60000, 1000],
  'coop.clockSlewMsPerS': [1, 100, 1],
  'coop.clockSnapMs': [50, 1000, 10],
  'coop.correctionBlendMs': [0, 500, 10],
  'coop.fakeLatencyMs': [0, 300, 5],
  'combos.windowMs': [0, 6000, 100],
  'combos.shatterDamageBonus': [0, 2, 0.05],
  'combos.shatterRadius': [0, 6, 0.1],
  'combos.shatterSplashFrac': [0, 2, 0.05],
  'combos.skewerDamageBonus': [0, 2, 0.05],
  'combos.detonateRadiusBonus': [0, 2, 0.05],
  'combos.detonateDamageBonus': [0, 2, 0.05],
  'combos.rootedAreaBonus': [0, 2, 0.05],
  'necro.skeletonLifeS': [1, 60, 1],
  'necro.skeletonsAtStart': [1, 5, 1],
  'necro.extraSkeletonEveryLevels': [1, 40, 1],
  'necro.skeletonMax': [1, 6, 1],
  'necro.skeletonLevelShare': [0.1, 1.5, 0.05],
  'necro.skeletonHealth': [0.1, 2, 0.05],
  'necro.treeLongLifeS': [1, 60, 1],
  'necro.treeRestlessExtra': [0, 3, 1],
  'necro.burstRadiusM': [0.5, 6, 0.25],
  'necro.burstDamage': [0, 2, 0.05],
  'combos.huntMarkSeconds': [0, 12, 0.5],
  'dodge.cancelAfterMs': [0, 1000, 10],
  'dodge.cancelFloorMs': [0, 500, 10],
  'guard.moveSpeedFrac': [0, 1, 0.05],
  'guard.arcDeg': [30, 360, 5],
  'guard.parryWindowMs': [0, 600, 10],
  'guard.parryRearmMs': [0, 2000, 10],
  'guard.blockDamageFrac': [0, 1, 0.05],
  'guard.heavyBlockDamageFrac': [0, 1, 0.05],
  'guard.guardBreakMs': [0, 2000, 10],
  'guard.blockPushM': [0, 3, 0.05],
  'guard.parryHitstopMs': [0, 400, 5],
  'guard.stanceMoveFrac': [0, 1, 0.05],
  'guard.stanceHeavyDamageFrac': [0, 1, 0.05],
  'guard.stancePushM': [0, 4, 0.05],
  'guard.parryWardenPoise': [0, 30, 0.5],
  'guard.reflectDamageMult': [0, 5, 0.1],

  'jump.height': [0.2, 3, 0.05],
  'jump.gravity': [5, 60, 0.5],
  'jump.airControl': [0, 1, 0.05],
  'jump.clearHeight': [0, 1.5, 0.05],
  'jump.airJumpHeight': [0.2, 3, 0.05],
  'jump.airJumps': [0, 3, 1],
  'jump.glideFallSpeed': [0.5, 6, 0.1],
  'jump.glideControl': [0, 1, 0.05],
  'jump.glideStaminaPerS': [0, 40, 1],
  'height.fallDepth': [2.5, 10, 0.1],
  'height.fallHeroFrac': [0, 1, 0.05],
  'height.fallInvulnMs': [0, 3000, 50],

  'combo.durationScale': [0.5, 3, 0.05],
  'combo.inputBufferMs': [0, 500, 10],
  'combo.heavyHoldMs': [100, 600, 10],
  'combo.chargeMs': [100, 1500, 10],
  'combo.charge2Damage': [1, 3, 0.05],
  'combo.charge2Poise': [1, 3, 0.05],
  'combo.maxTurnDeg': [0, 180, 5],
  'combo.castMoveSpeedFrac': [0, 1, 0.05],

  'meleeCombo.hit1WindupMs': [20, 1200, 5],
  'meleeCombo.hit1ActiveMs': [20, 800, 5],
  'meleeCombo.hit1RecoveryMs': [20, 1500, 5],
  'meleeCombo.hit1LungeM': [-5, 5, 0.05],
  'meleeCombo.hit2WindupMs': [20, 1200, 5],
  'meleeCombo.hit2ActiveMs': [20, 800, 5],
  'meleeCombo.hit2RecoveryMs': [20, 1500, 5],
  'meleeCombo.hit2LungeM': [-5, 5, 0.05],
  'meleeCombo.hit3WindupMs': [20, 1200, 5],
  'meleeCombo.hit3ActiveMs': [20, 800, 5],
  'meleeCombo.hit3RecoveryMs': [20, 1500, 5],
  'meleeCombo.hit3LungeM': [-5, 5, 0.05],
  'meleeCombo.hit4WindupMs': [20, 1200, 5],
  'meleeCombo.hit4ActiveMs': [20, 800, 5],
  'meleeCombo.hit4RecoveryMs': [20, 1500, 5],
  'meleeCombo.hit4LungeM': [-5, 5, 0.05],
  'meleeCombo.hit5WindupMs': [20, 1200, 5],
  'meleeCombo.hit5ActiveMs': [20, 800, 5],
  'meleeCombo.hit5RecoveryMs': [20, 1500, 5],
  'meleeCombo.hit5LungeM': [-5, 5, 0.05],

  'rangedCombo.hit1WindupMs': [20, 1200, 5],
  'rangedCombo.hit1ActiveMs': [20, 800, 5],
  'rangedCombo.hit1RecoveryMs': [20, 1500, 5],
  'rangedCombo.hit1LungeM': [-5, 5, 0.05],
  'rangedCombo.hit2WindupMs': [20, 1200, 5],
  'rangedCombo.hit2ActiveMs': [20, 800, 5],
  'rangedCombo.hit2RecoveryMs': [20, 1500, 5],
  'rangedCombo.hit2LungeM': [-5, 5, 0.05],
  'rangedCombo.hit3WindupMs': [20, 1200, 5],
  'rangedCombo.hit3ActiveMs': [20, 800, 5],
  'rangedCombo.hit3RecoveryMs': [20, 1500, 5],
  'rangedCombo.hit3LungeM': [-5, 5, 0.05],
  'rangedCombo.hit4WindupMs': [20, 1200, 5],
  'rangedCombo.hit4ActiveMs': [20, 800, 5],
  'rangedCombo.hit4RecoveryMs': [20, 1500, 5],
  'rangedCombo.hit4LungeM': [-5, 5, 0.05],
  'rangedCombo.hit5WindupMs': [20, 1200, 5],
  'rangedCombo.hit5ActiveMs': [20, 800, 5],
  'rangedCombo.hit5RecoveryMs': [20, 1500, 5],
  'rangedCombo.hit5LungeM': [-5, 5, 0.05],

  'magicCombo.hit1WindupMs': [20, 1200, 5],
  'magicCombo.hit1ActiveMs': [20, 800, 5],
  'magicCombo.hit1RecoveryMs': [20, 1500, 5],
  'magicCombo.hit1LungeM': [-5, 5, 0.05],
  'magicCombo.hit2WindupMs': [20, 1200, 5],
  'magicCombo.hit2ActiveMs': [20, 800, 5],
  'magicCombo.hit2RecoveryMs': [20, 1500, 5],
  'magicCombo.hit2LungeM': [-5, 5, 0.05],
  'magicCombo.hit3WindupMs': [20, 1200, 5],
  'magicCombo.hit3ActiveMs': [20, 800, 5],
  'magicCombo.hit3RecoveryMs': [20, 1500, 5],
  'magicCombo.hit3LungeM': [-5, 5, 0.05],
  'magicCombo.hit4WindupMs': [20, 1200, 5],
  'magicCombo.hit4ActiveMs': [20, 800, 5],
  'magicCombo.hit4RecoveryMs': [20, 1500, 5],
  'magicCombo.hit4LungeM': [-5, 5, 0.05],
  'magicCombo.hit5WindupMs': [20, 1200, 5],
  'magicCombo.hit5ActiveMs': [20, 800, 5],
  'magicCombo.hit5RecoveryMs': [20, 1500, 5],
  'magicCombo.hit5LungeM': [-5, 5, 0.05],

  'rangedCombo.arrowSpeed': [5, 80, 1],
  'rangedCombo.powerArrowSpeed': [5, 100, 1],
  'rangedCombo.fanArrows': [1, 9, 1],
  'rangedCombo.fanSpreadDeg': [0, 90, 1],
  'rangedCombo.arrowGravity': [0, 20, 0.5],
  'rangedCombo.arrowLifeMs': [200, 4000, 50],
  'rangedCombo.stuckArrowLifeMs': [0, 15000, 250],
  'magicCombo.boltSpeed': [5, 60, 0.5],
  'magicCombo.boltLifeMs': [200, 4000, 50],
  'magicCombo.burstRange': [1, 25, 0.5],
  'magicCombo.burstRadius': [0.5, 8, 0.1],
  'magicCombo.burstLifeMs': [100, 2000, 25],
  'magicCombo.novaBolts': [3, 24, 1],
  'magicCombo.greatBurstRange': [0, 20, 0.5],
  'magicCombo.greatBurstRadius': [0.5, 10, 0.1],

  'meleeCombo.hit1Damage': [0, 5, 0.05],
  'meleeCombo.hit1Poise': [0, 10, 0.1],
  'meleeCombo.hit1KnockbackM': [0, 6, 0.1],
  'meleeCombo.hit1Heavy': [0, 1, 1],
  'meleeCombo.hit1RangeM': [0.5, 5, 0.05],
  'meleeCombo.hit1ArcDeg': [10, 360, 5],
  'meleeCombo.hit2Damage': [0, 5, 0.05],
  'meleeCombo.hit2Poise': [0, 10, 0.1],
  'meleeCombo.hit2KnockbackM': [0, 6, 0.1],
  'meleeCombo.hit2Heavy': [0, 1, 1],
  'meleeCombo.hit2RangeM': [0.5, 5, 0.05],
  'meleeCombo.hit2ArcDeg': [10, 360, 5],
  'meleeCombo.hit3Damage': [0, 5, 0.05],
  'meleeCombo.hit3Poise': [0, 10, 0.1],
  'meleeCombo.hit3KnockbackM': [0, 6, 0.1],
  'meleeCombo.hit3Heavy': [0, 1, 1],
  'meleeCombo.hit3RangeM': [0.5, 5, 0.05],
  'meleeCombo.hit3ArcDeg': [10, 360, 5],
  'meleeCombo.hit4Damage': [0, 5, 0.05],
  'meleeCombo.hit4Poise': [0, 10, 0.1],
  'meleeCombo.hit4KnockbackM': [0, 6, 0.1],
  'meleeCombo.hit4Heavy': [0, 1, 1],
  'meleeCombo.hit4RangeM': [0.5, 5, 0.05],
  'meleeCombo.hit4ArcDeg': [10, 360, 5],
  'meleeCombo.hit5Damage': [0, 5, 0.05],
  'meleeCombo.hit5Poise': [0, 10, 0.1],
  'meleeCombo.hit5KnockbackM': [0, 6, 0.1],
  'meleeCombo.hit5Heavy': [0, 1, 1],
  'meleeCombo.hit5RangeM': [0.5, 5, 0.05],
  'meleeCombo.hit5ArcDeg': [10, 360, 5],
  'rangedCombo.hit1Damage': [0, 5, 0.05],
  'rangedCombo.hit1Poise': [0, 10, 0.1],
  'rangedCombo.hit1KnockbackM': [0, 6, 0.1],
  'rangedCombo.hit1Heavy': [0, 1, 1],
  'rangedCombo.hit2Damage': [0, 5, 0.05],
  'rangedCombo.hit2Poise': [0, 10, 0.1],
  'rangedCombo.hit2KnockbackM': [0, 6, 0.1],
  'rangedCombo.hit2Heavy': [0, 1, 1],
  'rangedCombo.hit3Damage': [0, 5, 0.05],
  'rangedCombo.hit3Poise': [0, 10, 0.1],
  'rangedCombo.hit3KnockbackM': [0, 6, 0.1],
  'rangedCombo.hit3Heavy': [0, 1, 1],
  'rangedCombo.hit4Damage': [0, 5, 0.05],
  'rangedCombo.hit4Poise': [0, 10, 0.1],
  'rangedCombo.hit4KnockbackM': [0, 6, 0.1],
  'rangedCombo.hit4Heavy': [0, 1, 1],
  'rangedCombo.hit5Damage': [0, 5, 0.05],
  'rangedCombo.hit5Poise': [0, 10, 0.1],
  'rangedCombo.hit5KnockbackM': [0, 6, 0.1],
  'rangedCombo.hit5Heavy': [0, 1, 1],
  'magicCombo.hit1Damage': [0, 5, 0.05],
  'magicCombo.hit1Poise': [0, 10, 0.1],
  'magicCombo.hit1KnockbackM': [0, 6, 0.1],
  'magicCombo.hit1Heavy': [0, 1, 1],
  'magicCombo.hit2Damage': [0, 5, 0.05],
  'magicCombo.hit2Poise': [0, 10, 0.1],
  'magicCombo.hit2KnockbackM': [0, 6, 0.1],
  'magicCombo.hit2Heavy': [0, 1, 1],
  'magicCombo.hit3Damage': [0, 5, 0.05],
  'magicCombo.hit3Poise': [0, 10, 0.1],
  'magicCombo.hit3KnockbackM': [0, 6, 0.1],
  'magicCombo.hit3Heavy': [0, 1, 1],
  'magicCombo.hit4Damage': [0, 5, 0.05],
  'magicCombo.hit4Poise': [0, 10, 0.1],
  'magicCombo.hit4KnockbackM': [0, 6, 0.1],
  'magicCombo.hit4Heavy': [0, 1, 1],
  'magicCombo.hit5Damage': [0, 5, 0.05],
  'magicCombo.hit5Poise': [0, 10, 0.1],
  'magicCombo.hit5KnockbackM': [0, 6, 0.1],
  'magicCombo.hit5Heavy': [0, 1, 1],
  'rangedCombo.powerPierce': [1, 10, 1],
  'magicCombo.burstSlowFrac': [0, 1, 0.05],
  'magicCombo.burstSlowMs': [0, 6000, 100],

  'combat.baseDamage': [1, 50, 1],
  'combat.heroMaxHp': [10, 500, 5],
  'combat.downMs': [500, 10000, 100],
  'combat.reviveInvulnMs': [0, 5000, 100],
  'combat.staggerMs': [100, 4000, 50],
  'combat.staggerDamageBonus': [0, 2, 0.05],
  'combat.poiseRegenDelayMs': [0, 6000, 100],
  'combat.poiseRegenPerSec': [0, 20, 0.5],
  'combat.flinchMs': [0, 800, 10],
  'combat.knockbackFriction': [1, 30, 0.5],
  'combat.postStaggerArmourMs': [0, 10000, 100],
  'combat.slamHitFrom': [0, 1, 0.05],
  'combat.comboResetMs': [200, 6000, 100],

  'launch.distanceM': [0, 12, 0.5],
  'launch.warhammerMult': [1, 3, 0.1],
  'launch.maceMult': [1, 3, 0.05],
  'launch.damageShare': [0, 1, 0.05],
  'launch.impactKnockbackM': [0, 4, 0.1],
  'launch.minSpeed': [0, 10, 0.5],
  'launch.arcHeightM': [0, 3, 0.1],
  'launch.arcSeconds': [0.1, 1.5, 0.05],
  'chill.slow': [0, 0.9, 0.01],
  'chill.durationS': [0, 10, 0.1],
  'rooted.durationS': [0, 6, 0.1],
  'rooted.rootbreakerScale': [0, 1, 0.05],
  'traps.spikeCycleS': [1.5, 8, 0.1],
  'traps.spikeWarnS': [0.3, 3, 0.05],
  'traps.spikeUpS': [0.2, 3, 0.05],
  'traps.spikeHeroFrac': [0, 1, 0.01],
  'traps.spikeEnemyDamage': [0, 200, 1],
  'traps.bladePeriodS': [1, 8, 0.1],
  'traps.bladeHeroFrac': [0, 1, 0.01],
  'traps.bladeEnemyDamage': [0, 200, 1],
  'traps.bladePush': [0, 10, 0.1],
  'lava.burnFracPerS': [0, 1, 0.01],
  'lava.tickS': [0.1, 2, 0.05],

  'hitFeel.hitstopLightMs': [0, 300, 5],
  'hitFeel.hitstopHeavyMs': [0, 400, 5],
  'hitFeel.flashMs': [0, 300, 5],
  'hitFeel.flashStrength': [0, 1, 0.05],
  'hitFeel.shakeM': [0, 0.5, 0.01],
  'hitFeel.shakeMs': [0, 600, 10],
  'hitFeel.fovPunchDeg': [0, 10, 0.1],
  'hitFeel.hurtShakeM': [0, 0.3, 0.01],
  'hitFeel.sparkCount': [0, 60, 1],
  'hitFeel.sparkSpeed': [0, 15, 0.5],
  'hitFeel.trailLifeMs': [0, 600, 10],
  'hitFeel.sfxVolume': [0, 1, 0.05],
  'hitFeel.pitchJitter': [0, 0.3, 0.01],

  'grunt.maxHp': [5, 400, 5],
  'grunt.maxPoise': [1, 40, 0.5],
  'grunt.radius': [0.2, 1, 0.01],
  'grunt.height': [0.8, 3, 0.05],
  'grunt.moveSpeed': [0.5, 10, 0.1],
  'grunt.turnRateDeg': [30, 1000, 10],
  'grunt.windupTurnRateDeg': [0, 720, 10],
  'grunt.holdDistance': [1, 10, 0.1],
  'grunt.attackRange': [0.5, 4, 0.05],
  'grunt.maxAttackers': [1, 6, 1],
  'grunt.telegraphMs': [100, 2000, 10],
  'grunt.slashActiveMs': [20, 500, 10],
  'grunt.betweenSlashesMs': [50, 1000, 10],
  'grunt.recoveryMs': [100, 2500, 10],
  'grunt.attackCooldownMs': [0, 4000, 50],
  'grunt.damage': [0, 60, 1],
  'grunt.reach': [0.5, 4, 0.05],
  'grunt.arcDeg': [10, 360, 5],
  'grunt.spawnMs': [0, 2000, 50],
  'grunt.deathMs': [200, 5000, 50],
  'grunt.groupMin': [1, 10, 1],
  'grunt.groupMax': [1, 12, 1],
  'grunt.respawnDelayMs': [0, 10000, 250],

  'abilities.chargeWindupMs': [0, 4000, 10],
  'abilities.shadowstepWindupMs': [0, 4000, 10],
  'abilities.shadowstepDurationMs': [0, 4000, 10],
  'abilities.shadowstepRecoveryMs': [0, 4000, 10],
  'abilities.shadowstepReachM': [0, 18, 0.1],
  'abilities.shadowstepDistance': [0, 18, 0.1],
  'abilities.shadowstepDamage': [0, 5, 0.05],
  'abilities.shadowstepCooldownMs': [0, 24000, 10],
  'abilities.fanOfKnivesWindupMs': [0, 4000, 10],
  'abilities.fanOfKnivesRecoveryMs': [0, 4000, 10],
  'abilities.fanOfKnivesKnives': [0, 24, 1],
  'abilities.fanOfKnivesDamage': [0, 5, 0.05],
  'abilities.fanOfKnivesCooldownMs': [0, 24000, 10],
  'abilities.chargeDashMs': [0, 4000, 10],
  'abilities.chargeRecoveryMs': [0, 4000, 10],
  'specs.level': [1, 50, 1],
  'specs.tauntSeconds': [0, 10, 0.5],
  'specs.treeTauntSeconds': [0, 15, 0.5],
  'specs.treeHallowedRadiusMult': [1, 3, 0.1],
  'specs.treeSanctuarySeconds': [0, 30, 0.5],
  'specs.treeRallyingRadius': [0, 15, 0.5],
  'specs.treeMercyMult': [1, 5, 0.1],
  'specs.treeWideRushRadius': [0, 8, 0.25],
  'specs.treeLingerSeconds': [0, 15, 0.5],
  'specs.treeWakeWidthMult': [1, 4, 0.1],
  'specs.treeStormRadius': [0, 15, 0.5],
  'specs.treeKeenBladeDamage': [0, 2, 0.05],
  'specs.tempestTrailLength': [0, 15, 0.5],
  'specs.treeShadowstepReach': [0, 8, 0.25],
  'specs.treeFanKnives': [0, 24, 1],
  'specs.treeShadowWindowS': [0, 15, 0.5],
  'specs.treeKnifeMult': [1, 5, 0.1],
  'specs.treeShadowCritMult': [1, 6, 0.1],
  'specs.treeThornRootS': [0, 8, 0.25],
  'specs.treeThicketMult': [1, 3, 0.1],
  'specs.treeBrambleSeconds': [0, 20, 0.5],
  'specs.treeSnareRootS': [0, 10, 0.25],
  'specs.wildwoodRadiusMult': [1, 4, 0.1],
  'specs.treeForkHops': [0, 5, 1],
  'specs.treeExposedBonus': [0, 1, 0.05],
  'specs.treeArcRange': [0, 15, 0.5],
  'specs.treeGaleWindowS': [0, 5, 0.1],
  'specs.stormcallRadius': [0, 20, 0.5],
  'specs.treeDeadeyeBackDeg': [0, 180, 5],
  'specs.treeVenomStacks': [1, 15, 1],
  'specs.treeSmokeSeconds': [0, 10, 0.25],
  'specs.treeVenomSeconds': [0, 20, 0.5],
  'specs.treeDeadeyeCritMult': [1, 6, 0.1],
  'specs.treeVenomMult': [1, 5, 0.1],
  'specs.treeHexDrain': [0, 1, 0.05],
  'specs.treeThornRingRootS': [0, 10, 0.25],
  'specs.treeGroveRadiusMult': [1, 3, 0.1],
  'specs.treeGroveHealMult': [1, 5, 0.1],
  'specs.cataclysmRadius': [0, 12, 0.5],
  'specs.cataclysmDamage': [0, 4, 0.1],
  'specs.consecrateSeconds': [0, 20, 0.5],
  'specs.consecrateRadius': [0.5, 8, 0.1],
  'specs.consecrateDamageTaken': [0, 1, 0.05],
  'specs.bulwarkRadius': [0, 10, 0.5],
  'specs.bulwarkHeal': [0, 0.5, 0.01],
  'specs.bulwarkReduction': [0, 1, 0.05],
  'specs.bulwarkReductionMs': [0, 10000, 100],
  'specs.bladeStormRadius': [0, 12, 0.5],
  'specs.bladeStormPull': [0, 12, 0.5],
  'specs.bladeStormHold': [0, 4, 0.1],
  'specs.shadowstepReach': [0, 8, 0.25],
  'specs.fanKnives': [0, 24, 1],
  'specs.fanKnifeDamage': [0, 5, 0.05],
  'specs.shadowWindowS': [0, 10, 0.25],
  'specs.shadowCritMult': [1, 5, 0.05],
  'specs.thornRootS': [0, 4, 0.1],
  'specs.thornSlowS': [0, 4, 0.1],
  'specs.brambleRange': [0, 12, 0.5],
  'specs.brambleRadius': [0.5, 5, 0.1],
  'specs.brambleSeconds': [0, 10, 0.5],
  'specs.snareRadius': [0.3, 3, 0.1],
  'specs.snareSeconds': [0, 30, 1],
  'specs.snareRootS': [0, 5, 0.1],
  'specs.markSeconds': [0, 12, 0.5],
  'specs.markDamageBonus': [0, 0.5, 0.01],
  'specs.stormChainRange': [0, 10, 0.5],
  'specs.stormChainDamage': [0, 2, 0.05],
  'specs.galeWindowS': [0, 3, 0.1],
  'specs.deadeyeBackDeg': [0, 90, 5],
  'specs.deadeyeCritMult': [1, 5, 0.05],
  'specs.smokeSeconds': [0, 6, 0.1],
  'specs.vanishSeconds': [0, 3, 0.05],
  'specs.venomSeconds': [0, 12, 0.5],
  'specs.venomMaxStacks': [1, 10, 1],
  'specs.venomTickMs': [100, 2000, 50],
  'specs.venomDamage': [0, 20, 0.5],
  'specs.hexSeconds': [0, 12, 0.5],
  'specs.hexDamageBonus': [0, 0.5, 0.01],
  'specs.curseRingHexS': [0, 15, 0.5],
  'specs.swapReach': [-1, 8, 0.25],
  'specs.thornRingRootS': [0, 6, 0.1],
  'specs.groveSeconds': [0, 12, 0.5],
  'specs.groveRadius': [0.5, 6, 0.1],
  'specs.groveHealPerS': [0, 0.2, 0.005],
  'specs.blazingTrailSeconds': [0, 10, 0.5],
  'specs.blazingTrailWidth': [0.25, 4, 0.05],
  'specs.blazingTrailDamage': [0, 1, 0.01],
  'specs.blazingTrailTickMs': [100, 2000, 50],
  'specs.spectralBlades': [0, 4, 1],
  'specs.spectralBladeReach': [0, 3, 0.1],
  'specs.spectralBladeDamage': [0, 1, 0.01],
  'specs.attuneFireRadius': [0, 6, 0.1],
  'specs.attuneFireDamage': [0, 2, 0.05],
  'specs.attuneChillS': [0, 8, 0.1],
  'specs.attuneFreezeHits': [0, 8, 1],
  'specs.attuneFreezeS': [0, 5, 0.1],
  'specs.attuneEarthPoise': [1, 8, 0.1],
  'specs.attuneAirKnockback': [0, 5, 0.1],
  'specs.attuneAirRange': [0, 12, 0.25],
  'specs.attuneAirDamage': [0, 2, 0.05],
  'specs.novaFireDamage': [0, 4, 0.05],
  'abilities.chargeDistance': [0, 18, 0.1],
  'abilities.chargeDamage': [0, 5, 0.05],
  'abilities.chargeCooldownMs': [0, 24000, 10],
  'abilities.bashWindupMs': [0, 1000, 10],
  'abilities.bashDurationMs': [0, 1000, 10],
  'abilities.bashRecoveryMs': [0, 1500, 10],
  'abilities.bashCooldownMs': [0, 24000, 100],
  'abilities.bashRangeM': [0.5, 5, 0.1],
  'abilities.bashArcDeg': [10, 360, 5],
  'abilities.bashDamage': [0, 5, 0.05],
  'abilities.bashKnockbackM': [0, 6, 0.1],
  'abilities.wardCooldownMs': [0, 30000, 100],
  'abilities.wardRadiusM': [0, 15, 0.5],
  'abilities.wardSeconds': [0, 30, 0.5],
  'abilities.deflectDurationMs': [0, 1500, 10],
  'abilities.deflectCooldownMs': [0, 20000, 100],
  'abilities.riposteDurationMs': [0, 1500, 10],
  'abilities.riposteCooldownMs': [0, 20000, 100],
  'abilities.riposteWindowMs': [0, 6000, 100],
  'abilities.riposteCritMult': [1, 3, 0.05],
  'abilities.quickRiposteCooldownMult': [0.1, 1, 0.05],
  'abilities.steadyGuardMs': [0, 600, 10],
  'abilities.quickDrawMult': [0.2, 1, 0.05],
  'abilities.tripleShotSpread': [0, 0.5, 0.01],
  'abilities.focusCooldownMs': [0, 40000, 500],
  'abilities.focusSeconds': [0, 20, 0.5],
  'abilities.focusSpeed': [0, 1, 0.05],
  'abilities.focusDamageMult': [1, 3, 0.05],
  'abilities.quickShotCooldownMs': [0, 20000, 100],
  'abilities.quickShotDamage': [0, 5, 0.05],
  'families.warhammerHeavyDamage': [0.5, 3, 0.05],
  'families.warhammerHeavyWindup': [0.5, 3, 0.05],
  'families.maceHeavyDamage': [0.5, 3, 0.05],
  'families.maceHeavyWindup': [0.5, 3, 0.05],
  'families.axeHeavyDamage': [0.5, 3, 0.05],
  'families.axeHeavyWindup': [0.5, 3, 0.05],
  'families.daggersHeavyDamage': [0.5, 3, 0.05],
  'families.daggersHeavyWindup': [0.5, 3, 0.05],
  'families.daggersBackstabMult': [1, 3, 0.05],
  'families.daggersBackstabArcDeg': [0, 360, 5],
  'families.longbowHeavyDamage': [0.5, 3, 0.05],
  'families.longbowHeavyWindup': [0.5, 3, 0.05],
  'families.longbowArrowSpeedMult': [0.5, 3, 0.05],
  'families.knivesHeavyDamage': [0.5, 3, 0.05],
  'families.knivesHeavyWindup': [0.5, 3, 0.05],
  'families.knivesLifeMult': [0.1, 1, 0.05],
  'families.sceptreHeavyDamage': [0.5, 3, 0.05],
  'families.sceptreHeavyWindup': [0.5, 3, 0.05],
  'families.sceptreBurstRadiusMult': [0.5, 3, 0.05],
  'families.crossbowHeavyDamage': [0.5, 3, 0.05],
  'families.crossbowHeavyWindup': [0.5, 3, 0.05],
  'families.wandHeavyDamage': [0.5, 3, 0.05],
  'families.wandHeavyWindup': [0.3, 3, 0.05],
  'gear.twoHandDamage': [0, 1, 0.05],
  'gear.frostArrowSlowS': [0, 5, 0.1],
  'abilities.whirlwindWindupMs': [0, 4000, 10],
  'abilities.whirlwindDurationMs': [0, 4000, 10],
  'abilities.whirlwindRecoveryMs': [0, 4000, 10],
  'abilities.whirlwindTickMs': [0, 4000, 10],
  'abilities.whirlwindDamageTaken': [0, 1, 0.05],
  'abilities.whirlwindRadius': [0, 10, 0.1],
  'abilities.whirlwindDamage': [0, 5, 0.05],
  'abilities.whirlwindMoveFrac': [0, 1, 0.05],
  'abilities.whirlwindSpinsPerSec': [0, 10, 0.1],
  'abilities.whirlwindCooldownMs': [0, 42000, 10],
  'abilities.volleyWindupMs': [0, 4000, 10],
  'abilities.volleyRecoveryMs': [0, 4000, 10],
  'abilities.volleyArrows': [1, 15, 1],
  'abilities.volleySpreadDeg': [0, 180, 1],
  'abilities.volleyDamage': [0, 5, 0.05],
  'abilities.volleyCooldownMs': [0, 30000, 10],
  'abilities.disengageWindupMs': [0, 4000, 10],
  'abilities.disengageDurationMs': [0, 4000, 10],
  'abilities.disengageRecoveryMs': [0, 4000, 10],
  'abilities.disengageDistance': [0, 12, 0.1],
  'abilities.disengageDamage': [0, 5, 0.05],
  'abilities.disengageSlowMs': [0, 6000, 10],
  'abilities.disengageCooldownMs': [0, 36000, 10],
  'abilities.frostRingWindupMs': [0, 4000, 10],
  'abilities.frostRingRecoveryMs': [0, 4000, 10],
  'abilities.frostRingRadius': [0, 12, 0.1],
  'abilities.frostRingDamage': [0, 5, 0.05],
  'abilities.frostFreezeMs': [0, 4500, 10],
  'abilities.frostRingCooldownMs': [0, 42000, 10],
  'abilities.blinkWindupMs': [0, 4000, 10],
  'abilities.blinkRecoveryMs': [0, 4000, 10],
  'abilities.blinkDistance': [0, 21, 0.1],
  'abilities.blinkCritMultiplier': [0, 5, 0.05],
  'abilities.blinkCooldownMs': [0, 30000, 10],
  'targeting.coneDeg': [10, 180, 1],
  'targeting.meleeRange': [1, 10, 0.1],
  'targeting.rangedRange': [5, 50, 0.5],
  'targeting.lungeStopShort': [0, 3, 0.05],
  'targeting.lungeMagnetM': [0, 5, 0.05],
  'targeting.boltHomingDeg': [0, 90, 1],
  'targeting.boltHomingRateDeg': [10, 720, 10],
  'lockOn.range': [5, 60, 0.5],
  'lockOn.acquireConeDeg': [10, 180, 1],
  'lockOn.cameraYawRate': [0.5, 30, 0.5],
  'lockOn.framing': [0, 1, 0.01],
  'lockOn.flickDeg': [1, 45, 0.5],
  'lockOn.flickWindowMs': [50, 1000, 10],
  'lockOn.breakDistance': [5, 80, 0.5],
  'lockOn.reticleRate': [1, 60, 1],
  'camera.shoulderOffset': [0, 2, 0.05],
  'camera.shoulderRate': [1, 30, 0.5],
  'camera.shoulderZoom': [0.4, 1.2, 0.05],
  'camera.aimRange': [10, 80, 1],

  'combat.heroHurtMs': [0, 2000, 10],
  'combat.stepHeight': [0, 1, 0.01],
  'grunt.knockbackTaken': [0, 2, 0.05],
  'archer.maxHp': [0, 135, 0.1],
  'archer.maxPoise': [0, 12, 0.1],
  'archer.radius': [0, 10, 0.1],
  'archer.height': [0, 10, 0.1],
  'archer.moveSpeed': [0, 10, 0.1],
  'archer.turnRateDeg': [0, 360, 1],
  'archer.aimMs': [0, 3000, 10],
  'archer.aimTrackFrac': [0, 2, 0.01],
  'archer.shootRecoverMs': [0, 3000, 10],
  'archer.cooldownMs': [0, 7800, 10],
  'archer.arrowSpeed': [0, 72, 0.1],
  'archer.damage': [0, 24, 0.1],
  'archer.fleeDistance': [0, 13.5, 0.1],
  'archer.floorRange': [4, 40, 0.5],
  'archer.spawnMs': [0, 3000, 10],
  'archer.deathMs': [0, 4800, 10],
  'archer.knockbackTaken': [0, 2, 0.01],
  'shieldbearer.maxHp': [5, 600, 5],
  'shieldbearer.maxPoise': [1, 60, 0.5],
  'shieldbearer.moveSpeed': [0.5, 8, 0.1],
  'shieldbearer.turnRateDeg': [20, 720, 10],
  'shieldbearer.windupTurnRateDeg': [0, 360, 5],
  'shieldbearer.attackRange': [0.5, 4, 0.05],
  'shieldbearer.telegraphMs': [100, 2000, 10],
  'shieldbearer.bashReach': [0.5, 5, 0.05],
  'shieldbearer.bashArcDeg': [5, 120, 1],
  'shieldbearer.bashDamage': [0, 60, 1],
  'shieldbearer.bashPush': [0, 8, 0.1],
  'shieldbearer.recoveryMs': [0, 3000, 10],
  'shieldbearer.attackCooldownMs': [0, 5000, 50],
  'shieldbearer.guardArcDeg': [0, 360, 5],
  'shieldbearer.guardBreakMs': [0, 8000, 100],
  'hound.maxHp': [5, 400, 5],
  'hound.maxPoise': [1, 40, 0.5],
  'hound.moveSpeed': [0.5, 10, 0.1],
  'hound.turnRateDeg': [20, 720, 10],
  'hound.chargeRange': [2, 20, 0.5],
  'hound.chargeMinRange': [0, 10, 0.5],
  'hound.telegraphMs': [100, 2000, 10],
  'hound.trackFrac': [0, 1, 0.05],
  'hound.chargeSpeed': [2, 30, 0.5],
  'hound.chargeLength': [2, 25, 0.5],
  'hound.chargeDamage': [0, 60, 1],
  'hound.chargePush': [0, 8, 0.1],
  'hound.wallStunMs': [0, 6000, 100],
  'hound.recoveryMs': [0, 3000, 10],
  'hound.cooldownMs': [0, 8000, 50],
  'priest.maxHp': [5, 400, 5],
  'priest.maxPoise': [1, 40, 0.5],
  'priest.moveSpeed': [0.5, 8, 0.1],
  'priest.keepDistance': [2, 16, 0.5],
  'priest.raiseRange': [2, 30, 0.5],
  'priest.raiseEveryMs': [500, 15000, 100],
  'priest.chantMs': [100, 5000, 50],
  'priest.raiseHp': [0.05, 1, 0.05],
  'priest.recoveryMs': [0, 3000, 10],
  'knight.maxHp': [5, 1200, 5],
  'knight.maxPoise': [1, 80, 0.5],
  'knight.moveSpeed': [0.5, 8, 0.1],
  'knight.turnRateDeg': [20, 720, 10],
  'knight.bashDamage': [0, 80, 1],
  'knight.guardArcDeg': [0, 360, 5],
  'knight.guardBreakMs': [0, 8000, 100],
  'knight.chargeRange': [2, 20, 0.5],
  'knight.chargeMinRange': [0, 10, 0.5],
  'knight.chargeTelegraphMs': [100, 2000, 10],
  'knight.chargeSpeed': [2, 30, 0.5],
  'knight.chargeLength': [2, 25, 0.5],
  'knight.chargeDamage': [0, 80, 1],
  'knight.wallStunMs': [0, 6000, 100],
  'wraith.maxHp': [5, 600, 5],
  'king.maxHp': [100, 8000, 50],
  'king.stringTelegraphMs': [100, 2000, 10],
  'king.stringNextMs': [50, 1500, 10],
  'king.stringDamage': [0, 80, 1],
  'king.crownMinRange': [2, 20, 0.5],
  'king.crownRange': [4, 30, 0.5],
  'king.crownTelegraphMs': [100, 3000, 50],
  'king.crownSpeed': [2, 40, 0.5],
  'king.crownDamage': [0, 80, 1],
  'king.crownCatchMult': [0, 10, 0.1],
  'king.crownCatchPoise': [0, 60, 1],
  'king.cooldownMs': [0, 5000, 50],
  'king.phase2At': [0, 1, 0.05],
  'king.phase3At': [0, 1, 0.05],
  'king.knights': [0, 4, 1],
  'king.circlesChance': [0, 1, 0.05],
  'king.circlesRadius': [0.5, 5, 0.1],
  'king.circlesChannelMs': [200, 4000, 50],
  'king.circlesDamage': [0, 80, 1],
  'king.phase3SpeedScale': [1, 2, 0.05],
  'king.phase3TelegraphScale': [0.3, 1, 0.05],
  'king.sweepChance': [0, 1, 0.05],
  'king.sweepRadius': [2, 14, 0.5],
  'king.sweepArcDeg': [60, 360, 10],
  'king.sweepDamage': [0, 80, 1],
  'gravehand.maxHp': [100, 8000, 50],
  'gravehand.hoverM': [1.5, 6, 0.1],
  'gravehand.shoveMaxM': [0.02, 0.38, 0.01],
  'gravehand.slamTelegraphMs': [300, 3000, 50],
  'gravehand.slamRadius': [0.5, 5, 0.1],
  'gravehand.slamDamage': [0, 80, 1],
  'gravehand.slamRestMs': [0, 4000, 50],
  'gravehand.restDamageTaken': [1, 3, 0.05],
  'gravehand.sweepTelegraphMs': [300, 3000, 50],
  'gravehand.sweepRadius': [1, 10, 0.1],
  'gravehand.sweepDamage': [0, 80, 1],
  'gravehand.flickTelegraphMs': [200, 2000, 50],
  'gravehand.flickDamage': [0, 60, 1],
  'gravehand.flickArcDeg': [0, 90, 1],
  'gravehand.sweepChance': [0, 1, 0.05],
  'gravehand.cooldownMs': [0, 5000, 50],
  'mason.maxHp': [100, 10000, 50],
  'mason.boundTaken': [0, 1, 0.05],
  'briarHeart.maxHp': [200, 8000, 50],
  'briarHeart.barkTaken': [0, 1, 0.05],
  'briarHeart.barkOpenTaken': [1, 3, 0.05],
  'briarHeart.barkOpenMs': [0, 5000, 50],
  'briarHeart.lashTelegraphMs': [200, 2500, 10],
  'briarHeart.lashNextMs': [100, 1500, 10],
  'briarHeart.lashDamage': [0, 80, 1],
  'briarHeart.lashArcDeg': [20, 200, 5],
  'briarHeart.cooldownMs': [500, 10000, 100],
  'briarHeart.ringRadius': [2, 25, 0.5],
  'briarHeart.ringSpeed': [1, 20, 0.25],
  'briarHeart.ringTelegraphMs': [200, 3000, 50],
  'briarHeart.ringDamage': [0, 60, 1],
  'briarHeart.ringEveryMs': [1000, 30000, 250],
  'briarHeart.phase3At': [0, 1, 0.05],
  'briarHeart.uprootedSpeed': [0, 5, 0.1],
  'briarHeart.uprootedRingEveryMs': [1000, 30000, 250],
  'briarHeart.stompRadius': [1, 8, 0.1],
  'briarHeart.stompTelegraphMs': [200, 2500, 10],
  'briarHeart.stompDamage': [0, 80, 1],
  'briarHeart.stompEveryMs': [1000, 20000, 250],
  'briarHeart.thornLifeMs': [0, 12000, 250],
  'briarHeart.thornGaps': [1, 6, 1],
  'briarHeart.thornGapM': [1.5, 8, 0.25],
  'briarHeart.thornDamage': [0, 40, 1],
  'briarHeart.seedRadius': [0.5, 4, 0.1],
  'briarHeart.seedAimMs': [200, 3000, 50],
  'briarHeart.seedDamage': [0, 60, 1],
  'briarHeart.seedEveryMs': [1000, 30000, 250],
  'briarHeart.phase2At': [0, 1, 0.05],
  'briarHeart.mendPerS': [0, 0.05, 0.0025],
  'briarHeart.knot': [1, 6, 1],
  'knotling.maxHp': [10, 300, 5],
  'knotling.moveSpeed': [1, 10, 0.1],
  'barkElder.maxHp': [20, 1000, 10],
  'barkElder.bashDamage': [0, 60, 1],
  'stoneSinger.maxHp': [20, 1000, 10],
  'stoneSinger.channelMs': [500, 15000, 100],
  'stoneSinger.cooldownMs': [0, 10000, 100],
  'mason.wardstones': [0, 6, 1],
  'mason.stringTelegraphMs': [300, 3000, 50],
  'mason.stringNextMs': [100, 2000, 50],
  'mason.stringDamage': [0, 80, 1],
  'mason.overheadDamage': [0, 80, 1],
  'mason.hodTelegraphMs': [300, 3000, 50],
  'mason.hodRadius': [0.5, 5, 0.1],
  'mason.hodDamage': [0, 80, 1],
  'mason.cooldownMs': [0, 5000, 50],
  'mason.phase2At': [0, 1, 0.05],
  'mason.phase3At': [0, 1, 0.05],
  'mason.groutChance': [0, 1, 0.05],
  'mason.groutDamage': [0, 60, 1],
  'mason.groutChannelMs': [300, 4000, 50],
  'mason.ridgeLengthM': [0, 12, 0.5],
  'mason.ridgeThickM': [0.2, 2, 0.1],
  'mason.ridgeHeightM': [0.5, 4, 0.1],
  'mason.ridgeAheadM': [0, 6, 0.1],
  'mason.ridgeLifeMs': [0, 30000, 500],
  'mason.maxRidges': [0, 6, 1],
  'mason.enragedSteps': [3, 6, 1],
  'mason.shockwaveRadius': [1, 10, 0.1],
  'mason.shockwaveDamage': [0, 60, 1],
  'wardstone.maxHp': [20, 2000, 10],
  'mason.guards': [0, 4, 1],
  'mason.chanters': [0, 4, 1],
  'mortarGuard.maxHp': [20, 1000, 10],
  'chanter.maxHp': [20, 1000, 10],
  'cantor.maxHp': [20, 1000, 10],
  'skirmisher.maxHp': [10, 500, 2],
  'skirmisher.moveSpeed': [0, 8, 0.1],
  'skirmisher.fleeDistance': [0, 15, 0.5],
  'cutter.maxHp': [10, 500, 2],
  'grubnose.maxHp': [100, 6000, 50],
  'grubnose.telegraphMs': [300, 2500, 25],
  'grubnose.chargeDamage': [0, 80, 1],
  'grubnose.chargePush': [0, 10, 0.1],
  'grubnose.chargeLength': [4, 24, 0.5],
  'grubnose.chargeSpeed': [4, 24, 0.5],
  'grubnose.wallStunMs': [0, 5000, 50],
  'grubnose.cooldownMs': [0, 6000, 50],
  'grubnose.slingMinRange': [0, 20, 0.5],
  'grubnose.cornerMs': [200, 5000, 50],
  'grubnose.aimMs': [200, 2000, 25],
  'grubnose.damage': [0, 60, 1],
  'grubnose.phase2At': [0, 1, 0.05],
  'grubnose.phase3At': [0, 1, 0.05],
  'grubnose.rushTelegraphMs': [200, 2000, 25],
  'nestSlinger.maxHp': [10, 500, 2],
  'nestSlinger.damage': [0, 60, 1],
  'potlidCrew.maxHp': [10, 600, 5],
  'lootPile.maxHp': [20, 2000, 10],
  'grubnose.pileRefillMs': [1000, 30000, 500],
  'grubnose.pileCoin': [0, 300, 5],
  'grubnose.bracerArrowMult': [1, 3, 0.05],
  'grubnose.hornCharges': [0, 10, 1],
  'grubnose.stringTelegraphMs': [200, 2000, 25],
  'grubnose.stringRecoveryMs': [100, 3000, 25],
  'grubnose.stringCooldownMs': [0, 5000, 50],
  'grubnose.stringDamage': [0, 80, 1],
  'grubnose.stringReach': [1, 5, 0.1],
  'warPig.maxHp': [10, 600, 5],
  'chieftain.maxHp': [20, 1500, 10],
  'chieftain.guardArcDeg': [0, 360, 5],
  'chieftain.bashDamage': [0, 60, 1],
  'chieftain.cryMs': [100, 3000, 50],
  'chieftain.cryEveryMs': [1000, 30000, 250],
  'packLeader.maxHp': [10, 500, 5],
  'packLeader.cryRange': [1, 25, 0.5],
  'packLeader.cryMs': [100, 3000, 50],
  'packLeader.quickMs': [0, 15000, 250],
  'packLeader.quickMult': [1, 2, 0.05],
  'packLeader.cryEveryMs': [1000, 30000, 250],
  'ogre.maxHp': [20, 1500, 10],
  'ogre.telegraphMs': [200, 3000, 25],
  'ogre.slamRadius': [0.5, 6, 0.1],
  'ogre.damage': [0, 100, 1],
  'ogre.recoveryMs': [0, 4000, 50],
  'mossbackTreant.maxHp': [20, 1500, 10],
  'mossbackTreant.moveSpeed': [0.5, 6, 0.1],
  'mossbackTreant.telegraphMs': [200, 3000, 25],
  'mossbackTreant.slamRadius': [0.5, 6, 0.1],
  'mossbackTreant.damage': [0, 100, 1],
  'mossbackTreant.recoveryMs': [0, 4000, 50],
  'shaman.maxHp': [5, 500, 2],
  'shaman.channelMs': [200, 5000, 50],
  'shaman.circleRadius': [0.5, 5, 0.1],
  'shaman.circleDamage': [0, 60, 1],
  'shaman.cooldownMs': [0, 10000, 100],
  'warPig.telegraphMs': [200, 2500, 25],
  'warPig.chargeDamage': [0, 80, 1],
  'warPig.chargePush': [0, 10, 0.1],
  'potlid.maxHp': [10, 500, 2],
  'potlid.turnRateDeg': [30, 720, 10],
  'potlid.guardArcDeg': [0, 360, 5],
  'potlid.guardBreakMs': [0, 8000, 100],
  'slinger.maxHp': [10, 500, 2],
  'slinger.arrowSpeed': [4, 40, 0.5],
  'slinger.lobGravity': [0, 40, 0.5],
  'slinger.damage': [0, 60, 1],
  'briarSpitter.maxHp': [10, 500, 2],
  'briarSpitter.aimMs': [200, 3000, 10],
  'briarSpitter.arrowSpeed': [4, 40, 0.5],
  'briarSpitter.damage': [0, 60, 1],
  'pilfer.share': [0, 1, 0.05],
  'cutter.moveSpeed': [0, 8, 0.1],
  'cutter.telegraphMs': [100, 1500, 10],
  'cutter.damage': [0, 60, 1],
  'ghoul.share': [0, 1, 0.05],
  'ghoul.maxHp': [10, 500, 2],
  'ghoul.moveSpeed': [0, 8, 0.1],
  'ghoul.telegraphMs': [100, 1500, 10],
  'ghoul.damage': [0, 60, 1],
  'cultist.share': [0, 1, 0.05],
  'cultist.maxHp': [10, 500, 2],
  'cultist.aimMs': [100, 3000, 10],
  'cultist.arrowSpeed': [4, 40, 0.5],
  'cultist.damage': [0, 60, 1],
  'rats.share': [0, 1, 0.05],
  'rats.maxHp': [10, 500, 2],
  'rats.telegraphMs': [100, 2000, 10],
  'rats.chargeDamage': [0, 60, 1],
  'rats.cooldownMs': [200, 8000, 100],
  'wolf.maxHp': [10, 500, 2],
  'wolf.moveSpeed': [1, 10, 0.1],
  'wolf.telegraphMs': [100, 2000, 10],
  'wolf.chargeDamage': [0, 60, 1],
  'wolf.cooldownMs': [200, 8000, 100],
  'tuskedBoar.maxHp': [10, 500, 2],
  'tuskedBoar.telegraphMs': [100, 2000, 10],
  'tuskedBoar.trackFrac': [0, 1, 0.05],
  'tuskedBoar.chargeSpeed': [2, 30, 0.5],
  'tuskedBoar.chargeLength': [2, 25, 0.5],
  'tuskedBoar.chargeDamage': [0, 60, 1],
  'tuskedBoar.wallStunMs': [0, 6000, 100],
  'bandit.maxHp': [10, 500, 2],
  'bandit.moveSpeed': [1, 10, 0.1],
  'bandit.telegraphMs': [100, 2000, 10],
  'bandit.damage': [0, 60, 1],
  'bandit.attackCooldownMs': [200, 8000, 50],
  'thornling.maxHp': [10, 500, 2],
  'thornling.moveSpeed': [1, 10, 0.1],
  'thornling.telegraphMs': [100, 2000, 10],
  'thornling.damage': [0, 60, 1],
  'thornling.attackCooldownMs': [200, 8000, 50],
  'banditArcher.maxHp': [10, 500, 2],
  'banditArcher.aimMs': [100, 3000, 10],
  'banditArcher.arrowSpeed': [4, 40, 0.5],
  'banditArcher.damage': [0, 60, 1],
  'banditArcher.cooldownMs': [200, 8000, 100],
  'banditGuard.maxHp': [10, 500, 2],
  'banditGuard.telegraphMs': [100, 2000, 10],
  'banditGuard.bashDamage': [0, 60, 1],
  'banditGuard.guardArcDeg': [30, 220, 5],
  'banditGuard.attackCooldownMs': [200, 8000, 50],
  'barkshield.maxHp': [10, 500, 2],
  'barkshield.moveSpeed': [0.5, 8, 0.1],
  'barkshield.turnRateDeg': [20, 720, 10],
  'barkshield.telegraphMs': [100, 2000, 10],
  'barkshield.bashDamage': [0, 60, 1],
  'barkshield.guardArcDeg': [0, 360, 5],
  'barkshield.guardBreakMs': [0, 8000, 100],
  'banditCaptain.maxHp': [20, 1000, 5],
  'banditCaptain.telegraphMs': [100, 2000, 10],
  'banditCaptain.bashDamage': [0, 60, 1],
  'banditCaptain.chargeTelegraphMs': [100, 2500, 10],
  'banditCaptain.chargeDamage': [0, 80, 1],
  'banditCaptain.guardArcDeg': [30, 220, 5],
  'thornWarden.maxHp': [20, 1000, 5],
  'thornWarden.telegraphMs': [100, 2000, 10],
  'thornWarden.bashDamage': [0, 60, 1],
  'thornWarden.chargeTelegraphMs': [100, 2500, 10],
  'thornWarden.chargeDamage': [0, 80, 1],
  'thornWarden.guardArcDeg': [30, 220, 5],
  'hedgeWitch.maxHp': [10, 500, 2],
  'hedgeWitch.channelMs': [200, 5000, 50],
  'hedgeWitch.circleDamage': [0, 60, 1],
  'hedgeWitch.circleRadius': [0.5, 5, 0.1],
  'hedgeWitch.cooldownMs': [500, 15000, 100],
  'rootedCultist.maxHp': [10, 500, 2],
  'rootedCultist.channelMs': [200, 5000, 50],
  'rootedCultist.circleRadius': [0.5, 5, 0.1],
  'rootedCultist.cooldownMs': [500, 15000, 100],
  'groveSpeaker.maxHp': [10, 500, 2],
  'groveSpeaker.mendRange': [2, 30, 0.5],
  'groveSpeaker.mendBelow': [0.1, 1, 0.05],
  'groveSpeaker.mendFraction': [0, 1, 0.05],
  'groveSpeaker.mendMs': [100, 5000, 50],
  'groveSpeaker.mendEveryMs': [1000, 30000, 250],
  'hornblower.maxHp': [10, 500, 2],
  'hornblower.rallyRange': [2, 30, 0.5],
  'hornblower.hornMs': [100, 4000, 50],
  'hornblower.rallyMs': [500, 20000, 250],
  'hornblower.rallyDamageMult': [1, 3, 0.05],
  'hornblower.rallyEveryMs': [1000, 30000, 250],
  'cantor.chantMs': [500, 10000, 100],
  'cantor.raiseEveryMs': [500, 15000, 100],
  'warden.adds': [0, 3, 1],
  'warden.rulesHpMult': [0.5, 4, 0.05],
  'warden.rulesSlamDamage': [0, 80, 1],
  'crownbearer.maxHp': [20, 1000, 10],
  'crownbearer.channelMs': [500, 15000, 100],
  'crownbearer.cooldownMs': [0, 10000, 100],
  'king.crownbearers': [0, 3, 1],
  'chanter.rebuildMs': [500, 15000, 100],
  'chanter.galleryStunMs': [0, 5000, 50],
  'chanter.rebuildHpFrac': [0.1, 1, 0.05],
  'gravehand.phase2At': [0, 1, 0.05],
  'gravehand.wardTaken': [0, 1, 0.05],
  'gravehand.grabChance': [0, 1, 0.05],
  'gravehand.grabTelegraphMs': [300, 3000, 50],
  'gravehand.grabHoldMs': [500, 8000, 100],
  'gravehand.squeezeDamage': [0, 40, 1],
  'gravehand.grabBreakDamage': [0, 300, 5],
  'gravehand.grabEscapePresses': [1, 6, 1],
  'gravehand.grabBeatMs': [0, 1000, 10],
  'gravehand.phase3At': [0, 1, 0.05],
  'gravehand.phase3RestMs': [0, 4000, 50],
  'gravehand.knuckleChance': [0, 1, 0.05],
  'gravehand.knuckleTelegraphMs': [200, 3000, 50],
  'gravehand.knuckleNextMs': [100, 2000, 10],
  'gravehand.knuckleDamage': [0, 80, 1],
  'ironRing.maxHp': [10, 1000, 10],
  'ironRing.chargeSpeed': [2, 20, 0.5],
  'ironRing.chargeDamage': [0, 60, 1],
  'silverRing.maxHp': [10, 600, 10],
  'silverRing.wardMs': [500, 15000, 250],
  'boneRing.maxHp': [10, 400, 10],
  'boneRing.moveSpeed': [1, 10, 0.25],
  'wraith.keepDistance': [2, 20, 0.5],
  'wraith.castRange': [2, 30, 0.5],
  'wraith.circleRadius': [0.5, 5, 0.1],
  'wraith.channelMs': [200, 5000, 50],
  'wraith.cooldownMs': [0, 10000, 100],
  'wraith.brokenMs': [0, 4000, 100],
  'miniboss.healthMult': [1, 10, 0.1],
  'miniboss.knightFromTier': [0, 8, 1],
  'miniboss.guardHealthMult': [1, 6, 0.05],
  'miniboss.guardPack': [0, 6, 1],
  'brute.maxHp': [0, 960, 5],
  'brute.maxPoise': [0, 66, 0.1],
  'brute.radius': [0, 10, 0.1],
  'brute.height': [0, 10, 0.1],
  'brute.moveSpeed': [0, 10, 0.1],
  'brute.turnRateDeg': [0, 360, 1],
  'brute.slamRange': [0, 10, 0.1],
  'brute.slamOffset': [0, 10, 0.1],
  'brute.slamRadius': [0, 10, 0.1],
  'brute.telegraphMs': [0, 3000, 10],
  'brute.trackFrac': [0, 2, 0.01],
  'brute.slamActiveMs': [0, 3000, 10],
  'brute.recoveryMs': [0, 4200, 10],
  'brute.cooldownMs': [0, 4500, 10],
  'brute.damage': [0, 84, 0.1],
  'brute.knockbackDealt': [0, 10, 0.1],
  'brute.spawnMs': [0, 3000, 10],
  'brute.deathMs': [0, 6000, 10],
  'brute.knockbackTaken': [0, 2, 0.01],
  'warden.greavesClearLessM': [0, 0.5, 0.05],
  'warden.maxHp': [0, 4200, 5],
  'warden.maxPoise': [0, 120, 0.1],
  'warden.radius': [0, 10, 0.1],
  'warden.height': [0, 10, 0.1],
  'warden.moveSpeed': [0, 10, 0.1],
  'warden.turnRateDeg': [0, 360, 1],
  'warden.sweepRange': [0, 13.8, 0.1],
  'warden.sweepRadius': [0, 15.6, 0.1],
  'warden.sweepArcDeg': [0, 360, 1],
  'warden.sweepTelegraphMs': [0, 3000, 10],
  'warden.sweepActiveMs': [0, 3000, 10],
  'warden.sweepRecoveryMs': [0, 3000, 10],
  'warden.sweepDamage': [0, 66, 0.1],
  'warden.slamOffset': [0, 10, 0.1],
  'warden.slamRadius': [0, 10, 0.1],
  'warden.slamTelegraphMs': [0, 3600, 10],
  'warden.slamActiveMs': [0, 3000, 10],
  'warden.slamRecoveryMs': [0, 3300, 10],
  'warden.farSlamDistance': [0, 24, 0.1],
  'warden.farSlamMaxRange': [0, 33, 0.1],
  'warden.cooldownMs': [0, 3300, 10],
  'warden.phase2TelegraphScale': [0, 2, 0.01],
  'warden.roarMs': [0, 4800, 10],
  'warden.phase2At': [0.05, 1, 0.05],
  'warden.phase3At': [0, 0.95, 0.05],
  'warden.raiseRadius': [3, 20, 0.5],
  'warden.phase3CooldownMs': [0, 3000, 10],
  'warden.phase3TelegraphScale': [0.3, 2, 0.01],
  'warden.phase3SpeedScale': [0.5, 3, 0.05],
  'warden.chainSlams': [1, 6, 1],
  'warden.chainStepM': [1, 8, 0.1],
  'warden.chainTelegraphMs': [150, 2000, 10],
  'warden.chainChance': [0, 1, 0.05],
  'warden.knockbackDealt': [0, 10, 0.1],
  'warden.spawnMs': [0, 4500, 10],
  'warden.deathMs': [0, 9000, 10],
  'warden.knockbackTaken': [0, 2, 0.01],
  'village.maxTier': [1, 10, 1],
  'village.upgradeLumber': [0, 500, 5],
  'village.upgradeStone': [0, 500, 5],
  'village.upgradeCoin': [0, 1000, 10],
  'village.plotLumber': [0, 200, 1],
  'village.plotStone': [0, 200, 1],
  'village.plotCoin': [0, 500, 5],
  'village.randomFromTier': [1, 4, 1],
  'village.upgradeGrowth': [1, 5, 0.1],
  'village.stockBase': [1, 20, 1],
  'village.stockPerTier': [0, 10, 1],
  'village.storeClassShare': [0, 1, 0.05],
  'village.stashBase': [1, 80, 1],
  'village.stashPerTier': [0, 40, 1],
  'village.pocketBase': [0, 28, 1],
  'village.pocketPerTier': [0, 7, 1],
  'village.priceBase': [1, 200, 1],
  'village.priceTierGrowth': [1, 4, 0.1],
  'village.rarePriceMult': [1, 10, 0.5],
  'village.sellShare': [0, 1, 0.05],
  'village.championRefundCoinPerPoint': [0, 200, 1],
  'loop.depthBonus': [0, 1, 0.05],
  'loop.coinPerRoom': [0, 100, 1],
  'loop.lumberPerRoom': [0, 40, 1],
  'loop.bagStack': [10, 99, 1],
  'loop.stonePerRoom': [0, 40, 1],
  'loop.bossCoin': [0, 500, 5],
  'loop.bossLumber': [0, 100, 1],
  'loop.bossStone': [0, 100, 1],
  'loop.graveSilverPerRoom': [0, 20, 1],
  'village.materialTierIII': [0, 100, 1],
  'village.materialTierIV': [0, 200, 1],
  'village.alchemistPotencyPerTier': [0, 0.5, 0.01],
  'village.alchemistBeltEvery': [1, 4, 1],
  'loop.bossGraveSilver': [0, 60, 1],
  'loop.bossHeartwood': [0, 60, 1],
  'loop.bossDropsMax': [1, 5, 1],
  'loop.bossDropMinTier': [1, 5, 1],
  'loop.homeRingDelayS': [0, 30, 1],
  'loop.homeRingOffset': [0, 20, 0.5],
  'loop.smashLumberMin': [0, 10, 1],
  'loop.smashLumberMax': [0, 10, 1],
  'loop.smashStoneMin': [0, 10, 1],
  'loop.smashStoneMax': [0, 10, 1],
  'loop.smashCoinChance': [0, 1, 0.05],
  'loop.smashCoinMin': [0, 50, 1],
  'loop.smashCoinMax': [0, 50, 1],
  'loop.smashSpray': [0.3, 3, 0.1],
  'loop.smashSettleMs': [0, 1500, 50],
  'loop.lootRadius': [0.3, 3, 0.1],
  'loop.potionChance': [0, 1, 0.01],
  'loop.chestLumberMin': [0, 10, 1],
  'loop.chestLumberMax': [0, 10, 1],
  'loop.chestStoneMin': [0, 10, 1],
  'loop.chestStoneMax': [0, 10, 1],
  'loop.chestCoinMin': [0, 100, 1],
  'loop.chestCoinMax': [0, 100, 1],
  'loop.chestPotionChance': [0, 1, 0.05],
  'loop.potionHeal': [0, 1, 0.05],
  'loop.potionMax': [0, 9, 1],
  'loop.potionCooldownMs': [0, 5000, 50],
  'loop.bluePotionShare': [0, 1, 0.05],
  'loop.bluePotionRestore': [0, 1, 0.05],
  'run.introMs': [0, 4500, 10],
  'run.gateWaitMs': [0, 30000, 500],
  'run.restMs': [0, 15000, 10],
  'run.wave1Grunts': [0, 12, 1],
  'run.wave1Archers': [0, 12, 1],
  'run.wave1Brutes': [0, 12, 1],
  'run.wave2Grunts': [0, 12, 1],
  'run.wave2Archers': [0, 12, 1],
  'run.wave2Brutes': [0, 12, 1],
  'run.wave3Grunts': [0, 12, 1],
  'run.wave3Archers': [0, 12, 1],
  'run.wave3Brutes': [0, 12, 1],
  'run.healOnWaveClear': [0, 1, 0.05],
  'run.reinforceAt': [0, 1, 0.05],
  'run.wave1ReinforceGrunts': [0, 12, 1],
  'run.wave1ReinforceArchers': [0, 3, 1],
  'run.wave1ReinforceBrutes': [0, 4, 1],
  'run.wave2ReinforceGrunts': [0, 12, 1],
  'run.wave2ReinforceArchers': [0, 3, 1],
  'run.wave2ReinforceBrutes': [0, 4, 1],
  'run.wave3ReinforceGrunts': [0, 12, 1],
  'run.wave3ReinforceArchers': [0, 3, 1],
  'run.wave3ReinforceBrutes': [0, 4, 1],
  'run.extraPlayerHealth': [0, 2, 0.01],

  'progression.xpPerDamage': [0, 10, 0.1],
  'gear.enemyDropChance': [0, 1, 0.01],
  'gear.enemyDropChanceStrong': [0, 1, 0.01],
  'gear.enemyDropChanceElite': [0, 1, 0.01],
  'gear.propDropChance': [0, 1, 0.01],
  'progression.healthPerLevel': [0, 50, 1],
  'progression.magickaPerLevel': [0, 20, 1],
  'progression.staminaPerLevel': [0, 10, 0.5],
  'progression.level2Xp': [10, 20000, 10],
  'progression.level3Xp': [10, 20000, 10],
  'progression.level4Xp': [10, 30000, 10],
  'progression.level5Xp': [10, 40000, 10],
  'progression.levelGapGrowthXp': [0, 5000, 50],
  'progression.maxLevel': [5, 50, 1],
  'progression.glowLevel': [2, 50, 1],
  'champion.pointXp': [1000, 200000, 1000],
  'champion.pointXpGrowth': [0, 5000, 50],
  'gear.dropAwayMult': [1, 4, 0.1],
  'gear.rareChance': [0, 1, 0.05],
  'gear.armourPerTierWeight': [0, 0.05, 0.001],
  'gear.hideArmourFactor': [0, 1, 0.05],
  'gear.clothArmourFactor': [0, 1, 0.05],
  'gear.armourCap': [0, 0.9, 0.05],
  'gear.weaponDamagePerTier': [0, 0.2, 0.01],
  'gear.amuletHpPerTier': [0, 30, 1],
  'gear.ringCooldownPerTier': [0, 0.1, 0.01],
  'gear.capeDodgePerTier': [0, 0.1, 0.01],
  'gear.pickupRadius': [0.3, 4, 0.1],
  'gear.maxDropped': [1, 28, 1],
  'gear.bleedTicks': [1, 20, 1],
  'gear.bleedTickMs': [50, 2000, 10],
  'gear.bleedDamage': [0, 30, 0.5],
  'gear.chainBoltRange': [1, 20, 0.5],
  'gear.chainBoltDamageFrac': [0, 2, 0.05],
  'gear.dodgeRefundWindowMs': [0, 2000, 10],
  'gear.hunterSlowMs': [0, 6000, 100],

  'camera.distance': [2, 12, 0.1],
  'camera.nameplateMaxScreen': [0.02, 0.2, 0.005],
  'camera.nameplateFadeNear': [0, 6, 0.1],
  'camera.nameplateHideNear': [0, 4, 0.1],
  'camera.zoomMin': [0.2, 1, 0.05],
  'camera.zoomMax': [1, 4, 0.05],
  'camera.zoomStep': [1.01, 1.5, 0.01],
  'camera.zoomNear': [0.3, 1, 0.05],
  'camera.zoomFar': [1, 3, 0.05],
  'camera.zoomRate': [1, 40, 0.5],
  'camera.pivotHeight': [0.5, 3, 0.05],
  'camera.fovDeg': [30, 100, 1],
  'camera.sprintFovBoostDeg': [0, 20, 0.5],
  'camera.fovBlendRate': [0.5, 30, 0.5],
  'camera.pitchMinDeg': [-89, 0, 1],
  'camera.pitchMaxDeg': [0, 89, 1],
  'camera.startPitchDeg': [-30, 60, 1],
  'camera.minDistance': [0.5, 4, 0.05],
  'camera.collisionRadius': [0.05, 1, 0.01],
  'camera.softMargin': [0, 1.5, 0.01],
  'camera.pullInRate': [1, 60, 0.5],
  'camera.pushOutRate': [0.5, 20, 0.1],
  'camera.craneMaxDeg': [60, 89, 1],
  'camera.craneRate': [0.5, 30, 0.5],
  'camera.anticipationSec': [0, 0.5, 0.01],
  'camera.orbitVelocitySmoothing': [1, 60, 0.5],
  'camera.followRate': [1, 60, 0.5],
  'camera.verticalFollowRate': [1, 60, 0.5],
  'camera.mouseSensitivity': [0.01, 0.5, 0.005],
  'camera.gamepadYawDegPerSec': [30, 600, 5],
  'camera.gamepadPitchDegPerSec': [30, 600, 5],
  'camera.occluderOpacity': [0, 1, 0.01],
  'camera.occluderFadeRate': [1, 40, 0.5],
  'camera.occluderProbeRadius': [0, 1.5, 0.01],
  'camera.nearPlane': [0.01, 1, 0.01],
  'camera.farPlane': [20, 500, 1],

  'heroAnim.strideLength': [0.5, 5, 0.05],
  'heroAnim.stepHeight': [0, 0.5, 0.01],
  'heroAnim.bobHeight': [0, 0.3, 0.005],
  'heroAnim.runLeanDeg': [0, 30, 0.5],
  'heroAnim.sprintLeanDeg': [0, 30, 0.5],
  'heroAnim.sprintStrideScale': [1, 2, 0.05],
  'heroAnim.armSwing': [0, 1.5, 0.05],
  'heroAnim.blendRate': [1, 40, 0.5],
  'heroAnim.attackFlow': [0, 1, 0.05],
  'heroAnim.landCrouch': [0, 0.4, 0.01],

  'input.stickDeadzone': [0, 0.5, 0.01],
  'input.lookStickCurve': [1, 4, 0.1],
  'input.sprintDoubleTapMs': [100, 600, 10],
  'input.sprintStopGraceMs': [0, 600, 10],

  'look.exposure': [0.2, 3, 0.01],
  'look.kingDim': [0, 0.9, 0.05],
  'look.enemySaturation': [1, 2.5, 0.05],
  'look.enemyLift': [0, 0.4, 0.01],
  'traps.crumbleShakeS': [0.1, 3, 0.05],
  'traps.crumbleHeroFrac': [0, 1, 0.05],
  'look.kingDimS': [0, 5, 0.1],
  'look.chillTint': [0, 1, 0.01],
  'look.chillTintFadeS': [0, 1.5, 0.05],
  'look.exitLabelRange': [4, 40, 1],
  'look.maxPixelRatio': [0.5, 3, 0.25],
  'look.shadowMinPartM': [0, 0.3, 0.01],
  'look.blobScale': [0.5, 3, 0.05],
  'look.blobOpacity': [0, 1, 0.05],
  'look.pixelSize': [1, 6, 1],
  'audio.masterVolume': [0, 1, 0.01],
  'audio.musicVolume': [0, 1, 0.01],
  'hitFeel.screenShake': [0, 2, 0.05],
  'look.colorLevels': [4, 64, 1],
  'look.ditherStrength': [0, 2, 0.05],
  'look.contrast': [0.5, 2, 0.01],
  'look.saturation': [0, 2, 0.01],
  'look.splitTone': [0, 1, 0.01],
  'look.aberration': [0, 4, 0.1],
  'look.vignette': [0, 1.5, 0.01],
  'look.scanlines': [0, 1, 0.01],
  'look.crtCornerPx': [0, 80, 1],
  'look.embers': [0, 600, 10],
  'look.dust': [0, 800, 10],
  'look.fogDensity': [0, 0.1, 0.001],
  'dungeon.wallRoomH': [4.5, 12, 0.5],
  'dungeon.wallGreatH': [4.5, 14, 0.5],
  'dungeonLook.dressingPerRoom': [0, 4, 1],
  'dungeonLook.processionalGlowOpacity': [0, 1, 0.05],
  'dungeon.chasmShare': [0, 1, 0.05],
  'dungeon.galleryShare': [0, 1, 0.05],
  'dungeon.splitShare': [0, 1, 0.05],
  'dungeon.gatehouseBudget': [1, 3, 0.1],
  'dungeon.emberLakeShare': [0, 1, 0.05],
  'dungeonLook.hauntedCryptFogDensity': [0, 0.1, 0.001],
  'dungeonLook.goblinWarrensFogDensity': [0, 0.1, 0.001],
  'dungeonLook.oldCellarFogDensity': [0, 0.1, 0.001],
  'dungeonLook.mossgateFogDensity': [0, 0.1, 0.001],
  'dungeonLook.saltmarshFogDensity': [0, 0.1, 0.001],
  'dungeonLook.emberhallFogDensity': [0, 0.1, 0.001],
  'dungeonLook.hollowCrownFogDensity': [0, 0.1, 0.001],
  'look.hemiIntensity': [0, 3, 0.01],
  'look.moonIntensity': [0, 5, 0.01],
  'look.shadowMapSize': [512, 4096, 512],
  'look.shadowRadius': [0, 12, 0.5],
  'look.torchIntensity': [0, 80, 0.5],
  'look.torchRange': [2, 40, 0.5],
  'look.torchFlicker': [0, 1, 0.01],
  'look.rimIntensity': [0, 5, 0.01],
  'look.metalEnvIntensity': [0, 3, 0.01],
  'look.bloomStrength': [0, 3, 0.01],
  'look.bloomRadius': [0, 1, 0.01],
  'look.bloomThreshold': [0, 1.5, 0.01],
  'look.lavaGlow': [0.2, 2, 0.01],
  'look.lavaPulse': [0, 0.5, 0.01],
  'look.figureHeadScale': [0.5, 1.2, 0.01],
  'look.capeScale': [0.5, 2, 0.01],
  'villageLook.exposure': [0.2, 3, 0.01],
  'villageLook.contrast': [0.5, 2, 0.01],
  'villageLook.saturation': [0, 2, 0.01],
  'villageLook.splitTone': [0, 1, 0.01],
  'villageLook.vignette': [0, 1.5, 0.01],
  'villageLook.fogDensity': [0, 0.1, 0.001],
  'villageLook.hemiIntensity': [0, 3, 0.01],
  'villageLook.moonIntensity': [0, 6, 0.01],
  'villageLook.sunHeightDeg': [5, 85, 1],
  'villageLook.stepTier': [1, 10, 1],
  'villageLook.sunBearingDeg': [0, 360, 1],
  'villageLook.rimIntensity': [0, 5, 0.01],
  'villageLook.bloomStrength': [0, 3, 0.01],
  'villageLook.bloomRadius': [0, 1, 0.01],
  'villageLook.bloomThreshold': [0, 1.5, 0.01],
  'villageLook.embers': [0, 600, 10],
  'villageLook.dust': [0, 800, 10],
  'villageLook.windowGlow': [0, 5, 0.05],
  'villageLook.dayMinutes': [2, 240, 1],
  'villageLook.dayHold': [-1, 1, 0.01],
  'villageLook.duskExposure': [0.2, 3, 0.01],
  'villageLook.duskFogDensity': [0, 0.1, 0.001],
  'villageLook.duskHemiIntensity': [0, 3, 0.01],
  'villageLook.duskMoonIntensity': [0, 6, 0.01],
  'villageLook.duskSunHeightDeg': [5, 85, 1],
  'villageLook.duskSunBearingDeg': [0, 360, 1],
  'villageLook.duskRimIntensity': [0, 5, 0.01],
  'villageLook.duskBloomThreshold': [0, 1.5, 0.01],
  'villageLook.duskWindowGlow': [0, 5, 0.05],
  'villageLook.nightExposure': [0.2, 3, 0.01],
  'villageLook.nightFogDensity': [0, 0.1, 0.001],
  'villageLook.nightHemiIntensity': [0, 3, 0.01],
  'villageLook.nightMoonIntensity': [0, 6, 0.01],
  'villageLook.nightSunHeightDeg': [5, 85, 1],
  'villageLook.nightSunBearingDeg': [0, 360, 1],
  'villageLook.nightRimIntensity': [0, 5, 0.01],
  'villageLook.nightBloomThreshold': [0, 1.5, 0.01],
  'villageLook.nightWindowGlow': [0, 5, 0.05],

  'debug.slowMoScale': [0.05, 1, 0.05],
};

/** Snapshot of the shipped values, for the debug panel's reset button. */
export const tuningDefaults: Tuning = structuredClone(tuning);

export type Style = 'sword' | 'bow' | 'staff';
export const STYLES: readonly Style[] = ['sword', 'bow', 'staff'];
/** Full chain length; heroes unlock steps 4 and 5 with levels. */
export const CHAIN_LENGTH = 5;

/** One attack of a style's chain, in seconds and metres (durationScale applied). */
export interface ComboHit {
  windup: number;
  /** Melee: when it can hit. Ranged/magic: the release after the projectile leaves (leaps happen here). */
  active: number;
  recovery: number;
  /** Distance carried along facing during the active phase; negative leaps backward. */
  lunge: number;
  /** Damage in hit points (baseDamage x the hit's multiplier). */
  damage: number;
  poise: number;
  knockback: number;
  heavy: boolean;
  /** Sword only: hit area in front of the knight. */
  range: number;
  arcDeg: number;
}

const COMBO_TABLES: Record<Style, object> = {
  sword: tuning.meleeCombo,
  bow: tuning.rangedCombo,
  staff: tuning.magicCombo,
};

const STRING_TABLES: Record<Style, object> = {
  sword: tuning.swordStrings,
  bow: tuning.bowStrings,
  staff: tuning.staffStrings,
};

/** The string moves each weapon has (C1), by key, and what they are called. */
export const STRING_MOVES: Record<Style, Record<string, string>> = {
  sword: { H: 'Overhead cleave', LH: 'Rising cut', LLH: 'Sweeping arc', LLLH: 'Pommel break', LLLLH: 'Blade spin', HH: 'Ground slam', HHH: 'Earthsplitter', HLL: 'Whirling counter' },
  bow: { H: 'Charged shot', LH: 'Pinning shot', LLH: 'Fan', LLLH: 'Point blank', HH: 'Longshot', HHH: 'Deadeye', HLL: 'Quick volley' },
  staff: { H: 'Charged orb', LH: 'Nova', LLH: 'Great burst', LLLH: 'Twin nova', HH: 'Elemental storm', HHH: 'Cataclysm', HLL: 'Arcane flurry' },
};

/** The move a string of presses plays: its own entry, H for a heavy string without one, or none (the chain's light). */
export function stringMoveFor(style: Style, s: string): string | undefined {
  if (STRING_MOVES[style][s]) return s;
  return s.endsWith('H') ? 'H' : undefined;
}

/** A string move's attack (C1): the chain step it borrows, with its own windup, damage, poise and knockback; charge 2 hits harder. */
const FAMILY_TABLES: Record<WeaponFamily, object> = {
  warhammer: tuning.warhammerCombo,
  crossbow: tuning.crossbowCombo,
  wand: tuning.wandCombo,
  mace: tuning.maceCombo,
  axe: tuning.axeCombo,
  daggers: tuning.daggersCombo,
  longbow: tuning.longbowCombo,
  knives: tuning.knivesCombo,
  sceptre: tuning.sceptreCombo,
};

/** The longest lunge any step of any chain carries, forward or back (m): what a mispredicted swing can move a hero. */
export function longestLungeM(): number {
  let most = 0;
  for (const table of [...Object.values(COMBO_TABLES), ...Object.values(FAMILY_TABLES)]) {
    for (const [k, v] of Object.entries(table)) if (/^hit\dLungeM$/.test(k) && typeof v === 'number') most = Math.max(most, Math.abs(v));
  }
  return most;
}

/** Step i of a weapon family's chain (C5), with its style's borrowed reach where it has none of its own. */
export function familyHit(family: WeaponFamily, i: number, speed = 1): ComboHit {
  const c = FAMILY_TABLES[family] as Record<string, number>;
  const step = Math.max(0, Math.min(FAMILY_ANIM[family].length - 1, i));
  const k = `hit${step + 1}`;
  const scale = tuning.combo.durationScale / 1000 / speed;
  const borrowed = comboHit(FAMILY_STYLE[family], FAMILY_ANIM[family][step], speed);
  return {
    windup: c[`${k}WindupMs`] * scale,
    active: c[`${k}ActiveMs`] * scale,
    recovery: c[`${k}RecoveryMs`] * scale,
    lunge: c[`${k}LungeM`],
    damage: c[`${k}Damage`] * tuning.combat.baseDamage,
    poise: c[`${k}Poise`],
    knockback: c[`${k}KnockbackM`],
    heavy: c[`${k}Heavy`] >= 1,
    range: c[`${k}RangeM`] ?? borrowed.range,
    arcDeg: c[`${k}ArcDeg`] ?? borrowed.arcDeg,
  };
}

export function stringHit(style: Style, key: string, speed = 1, charge = 1, family?: WeaponFamily): ComboHit {
  const t = STRING_TABLES[style] as Record<string, number>;
  const k = key.toLowerCase();
  const base = comboHit(style, Math.max(0, Math.min(4, Math.round(t[`${k}Anim`]))), speed);
  const c = tuning.combo;
  const two = charge >= 2;
  return {
    ...base,
    windup: (t[`${k}WindupMs`] * c.durationScale) / 1000 / speed,
    // Charge 3 is a Crescendo (C2): a charged heavy at a full Flow meter.
    damage: t[`${k}Damage`] * tuning.combat.baseDamage * (two ? c.charge2Damage : 1),
    poise: t[`${k}Poise`] * (two ? c.charge2Poise : 1),
    knockback: t[`${k}KnockbackM`],
    heavy: t[`${k}Heavy`] >= 1,
    ...(family ? familyHeavy(family, t[`${k}WindupMs`], t[`${k}Damage`], t[`${k}Poise`], speed, charge) : {}),
  };
}

/** A family's take on its style's string move (C5): its damage, poise and windup scaled. */
function familyHeavy(family: WeaponFamily, windupMs: number, damage: number, poise: number, speed: number, charge: number): Partial<ComboHit> {
  const f = tuning.families as Record<string, number>;
  const c = tuning.combo;
  const dmg = f[`${family}HeavyDamage`];
  return {
    windup: (windupMs * f[`${family}HeavyWindup`] * c.durationScale) / 1000 / speed,
    damage: damage * dmg * tuning.combat.baseDamage * (charge >= 2 ? c.charge2Damage : 1),
    poise: poise * dmg * (charge >= 2 ? c.charge2Poise : 1),
  };
}

/** The chain step a string move borrows its pose and projectiles from. */
export function stringAnim(style: Style, key: string): number {
  return Math.max(0, Math.min(4, Math.round((STRING_TABLES[style] as Record<string, number>)[`${key.toLowerCase()}Anim`])));
}

/** Read hit i (0-based) of a style's chain from tuning. speed > 1 shortens every phase (haste talent). */
export function comboHit(style: Style, i: number, speed = 1): ComboHit {
  const c = COMBO_TABLES[style] as Record<string, number>;
  const k = `hit${i + 1}`;
  const scale = tuning.combo.durationScale / 1000 / speed;
  return {
    windup: c[`${k}WindupMs`] * scale,
    active: c[`${k}ActiveMs`] * scale,
    recovery: c[`${k}RecoveryMs`] * scale,
    lunge: c[`${k}LungeM`],
    damage: c[`${k}Damage`] * tuning.combat.baseDamage,
    poise: c[`${k}Poise`],
    knockback: c[`${k}KnockbackM`],
    heavy: c[`${k}Heavy`] >= 1,
    range: c[`${k}RangeM`] ?? 0,
    arcDeg: c[`${k}ArcDeg`] ?? 0,
  };
}

export type AbilityKind = 'charge' | 'whirlwind' | 'volley' | 'disengage' | 'frostRing' | 'blink' | 'shadowstep' | 'fanOfKnives' | 'bash' | 'ward' | 'deflect' | 'quickShot' | 'riposte' | 'focus';

/** What an off-hand is (C4, C5): its ability is the third, on 3. */
export type OffhandKind = 'shield' | 'tome' | 'buckler' | 'handCrossbow' | 'parryingDagger' | 'focusOrb';
export const OFFHAND_ABILITY: Record<OffhandKind, AbilityKind> = { shield: 'bash', tome: 'ward', buckler: 'deflect', handCrossbow: 'quickShot', parryingDagger: 'riposte', focusOrb: 'focus' };

/**
 * Weapon families (C5; Michael, 28 Oct): more than one weapon to a style. A family fights its style's
 * fight (its levels, talents and strings) with a chain of its own, each step borrowing the pose and
 * the projectiles of one of its style's chain steps (FAMILY_ANIM).
 */
export type WeaponFamily = 'warhammer' | 'crossbow' | 'wand' | 'mace' | 'axe' | 'daggers' | 'longbow' | 'knives' | 'sceptre';
export const FAMILY_STYLE: Record<WeaponFamily, Style> = { warhammer: 'sword', crossbow: 'bow', wand: 'staff', mace: 'sword', axe: 'sword', daggers: 'sword', longbow: 'bow', knives: 'bow', sceptre: 'staff' };
export const FAMILY_ANIM: Record<WeaponFamily, readonly number[]> = { warhammer: [2, 3, 4], crossbow: [0, 1, 2], wand: [0, 1, 0, 1, 0], mace: [0, 1, 0, 4], axe: [2, 1, 3], daggers: [0, 1, 0, 1, 2], longbow: [0, 0, 2], knives: [0, 1, 0, 3], sceptre: [0, 2, 0, 4] };
/** Arrows in the ammo slot (C4): frost slows, barbed charged shots bleed. */
export type AmmoKind = 'frost' | 'barbed';

/** Q and E for each style (brief: "Abilities"); a hero with a class takes its class's (`heroAbilities`). */
export const ABILITIES: Record<Style, [AbilityKind, AbilityKind]> = {
  sword: ['charge', 'whirlwind'],
  bow: ['volley', 'disengage'],
  staff: ['frostRing', 'blink'],
};

export const ABILITY_NAMES: Record<AbilityKind, string> = {
  charge: 'Charge',
  whirlwind: 'Whirlwind',
  volley: 'Volley',
  disengage: 'Disengage',
  frostRing: 'Frost ring',
  blink: 'Blink',
  shadowstep: 'Shadowstep',
  fanOfKnives: 'Fan of Knives',
  bash: 'Shield bash',
  ward: 'Ward',
  deflect: 'Deflect',
  quickShot: 'Quick shot',
  riposte: 'Riposte',
  focus: 'Focus',
};

/** An ability's phases in seconds: the effect fires at the end of the windup, then active, then recovery. */
export function abilityTiming(kind: AbilityKind): { windup: number; active: number; recovery: number; cooldown: number } {
  const a = tuning.abilities as unknown as Record<string, number>;
  const ms = (k: string) => (a[`${kind}${k}`] ?? 0) / 1000;
  const active = kind === 'charge' ? ms('DashMs') : ms('DurationMs');
  return { windup: ms('WindupMs'), active, recovery: ms('RecoveryMs'), cooldown: ms('CooldownMs') };
}

export type EnemyKind = 'grunt' | 'archer' | 'brute' | 'warden' | 'shieldbearer' | 'hound' | 'priest' | 'knight' | 'wraith' | 'king' | 'gravehand' | 'ironRing' | 'silverRing' | 'boneRing' | 'mason' | 'wardstone' | 'mortarGuard' | 'chanter' | 'crownbearer' | 'cantor' | 'skirmisher' | 'cutter' | 'slinger' | 'potlid' | 'warPig' | 'shaman' | 'ogre' | 'packLeader' | 'chieftain' | 'grubnose' | 'nestSlinger' | 'potlidCrew' | 'lootPile' | 'ghoul' | 'cultist' | 'rats' | 'wolf' | 'bandit' | 'banditArcher' | 'banditGuard' | 'banditCaptain' | 'hedgeWitch' | 'hornblower' | 'thornling' | 'briarSpitter' | 'barkshield' | 'tuskedBoar' | 'rootedCultist' | 'mossbackTreant' | 'thornWarden' | 'groveSpeaker' | 'briarHeart' | 'stoneSinger' | 'barkElder' | 'knotling';

/** Stats every enemy kind has, read from its tuning section. */
export interface EnemyStats {
  maxHp: number;
  maxPoise: number;
  radius: number;
  height: number;
  moveSpeed: number;
  turnRateDeg: number;
  spawnMs: number;
  deathMs: number;
  knockbackTaken: number;
}

export function enemyStats(kind: EnemyKind): EnemyStats {
  return tuning[kind];
}

// A family's chain (C5 and the builds pass) on the panel, as the slice's chains are.
for (const section of ['warhammerCombo', 'crossbowCombo', 'wandCombo', 'maceCombo', 'axeCombo', 'daggersCombo', 'longbowCombo', 'knivesCombo', 'sceptreCombo'] as const) {
  for (const key of Object.keys(tuning[section])) {
    const path = `${section}.${key}`;
    if (key.endsWith('WindupMs')) tuningRanges[path] = [20, 1200, 5];
    else if (key.endsWith('ActiveMs')) tuningRanges[path] = [20, 800, 5];
    else if (key.endsWith('RecoveryMs')) tuningRanges[path] = [20, 1500, 5];
    else if (key.endsWith('LungeM')) tuningRanges[path] = [-5, 5, 0.05];
    else if (key.endsWith('Damage')) tuningRanges[path] = [0, 6, 0.05];
    else if (key.endsWith('Poise')) tuningRanges[path] = [0, 15, 0.1];
    else if (key.endsWith('KnockbackM')) tuningRanges[path] = [0, 8, 0.1];
    else if (key.endsWith('Heavy')) tuningRanges[path] = [0, 1, 1];
    else if (key.endsWith('RangeM')) tuningRanges[path] = [0.5, 6, 0.05];
    else if (key.endsWith('ArcDeg')) tuningRanges[path] = [10, 360, 5];
  }
}

for (const section of ['swordStrings', 'bowStrings', 'staffStrings'] as const) {
  for (const key of Object.keys(tuning[section])) {
    const path = `${section}.${key}`;
    if (key.endsWith('Anim')) tuningRanges[path] = [0, 4, 1];
    else if (key.endsWith('WindupMs')) tuningRanges[path] = [0, 1000, 10];
    else if (key.endsWith('Damage')) tuningRanges[path] = [0, 6, 0.05];
    else if (key.endsWith('Poise')) tuningRanges[path] = [0, 15, 0.1];
    else if (key.endsWith('KnockbackM')) tuningRanges[path] = [0, 8, 0.1];
    else if (key.endsWith('Heavy')) tuningRanges[path] = [0, 1, 1];
  }
}
