import * as THREE from 'three';
import { Music, type Mood } from '../audio/Music';
import { Sfx } from '../audio/Sfx';
import { OrbitCamera } from '../camera/OrbitCamera';
import { tuning, type EnemyKind } from '@hearthgate/shared/config/tuning';
import { DebugPanel } from '../debug/DebugPanel';
import { HitboxOverlay } from '../debug/HitboxOverlay';
import { GamepadSource } from '../input/GamepadSource';
import { InputManager } from '../input/InputManager';
import { KeyboardMouseSource } from '../input/KeyboardMouseSource';
import { emptyFrame, type ActionFrame } from '../input/actions';
import { OtherTabCard } from '../ui/OtherTabCard';
import { holdTheSave, takeOver } from './tabLock';
import { GAME_KEYS } from '../input/bindings';
import { nameOf } from '../ui/gearText';
import type { World } from '@hearthgate/shared/level/arena';
import { inDoor, strongboxInReach, TALK_RANGE, type Villager } from '@hearthgate/shared/level/village';
import { AmbientView } from '../render/AmbientView';
import { DropView } from '../render/DropView';
import { EnemiesView, frostShellWarm } from '../render/EnemyView';
import { FxView } from '../render/FxView';
import { HeroView } from '../render/HeroView';
import { Nameplate } from '../render/Nameplate';
import { TrapView } from '../render/TrapView';
import { TrailView } from '../render/TrailView';
import { SpectralBladesView } from '../render/SpectralBladesView';
import { RidgeView } from '../render/RidgeView';
import { ThornView } from '../render/ThornView';
import { MasonBondView } from '../render/MasonBondView';
import { ConsecrateView } from '../render/ConsecrateView';
import { ProjectileView } from '../render/ProjectileView';
import { Palette } from '../render/props';
import { FloorView } from '../render/FloorView';
import { PropView } from '../render/PropView';
import { RoomView } from '../render/RoomView';
import { PortalView } from '../render/PortalView';
import { VillageView } from '../render/VillageView';
import { setLookMood } from '../render/look';
import { SceneRenderer } from '../render/SceneRenderer';
import { TelegraphView } from '../render/TelegraphView';
import { CATALOGUE, rollGear } from '@hearthgate/shared/sim/catalogue';
import type { PlayerCommand, PlayerState, SimEvent, SimState } from '@hearthgate/shared/sim/types';
import { slotsOpen } from '@hearthgate/shared/sim/coop';
import { worldNow } from '@hearthgate/shared/sim/world';
import { clearsLeft, floorBoss } from '@hearthgate/shared/sim/floorRun';
import { CrtOverlay } from '../ui/CrtOverlay';
import { EquipScreen } from '../ui/EquipScreen';
import { Hud, abilityShort } from '../ui/Hud';
import { staminaReady } from '@hearthgate/shared/sim/stamina';
import { Reticle } from '../ui/Reticle';
import { freeAimFrom, type FreeAim } from './aim';
import { Minimap } from '../ui/Minimap';
import { PartyUi } from '../ui/PartyUi';
import { RunUi } from '../ui/RunUi';
import { promptDevice } from '../ui/prompts';
import { controlsPictureHtml } from '../ui/controlsPicture';
import { ControlsList } from '../ui/ControlsList';
import { emptyFall, type FallCost } from '../ui/fallCost';
import { LoadingCard } from '../ui/LoadingCard';
import { RunSummary, newTally, type RunTally } from '../ui/RunSummary';
import { sealRowHtml } from '../ui/sealRow';
import { KeeperCard, type KeeperChoice, type TierStep } from '../ui/KeeperCard';
import { VillageMap, type VillageMapData } from '../ui/VillageMap';
import { VillagePanel } from '../ui/VillagePanel';
import { StoreScreen } from '../ui/StoreScreen';
import { BankScreen } from '../ui/BankScreen';
import { PortalScreen } from '../ui/PortalScreen';
import { PromptStrip } from '../ui/prompts';
import { MenuFocus, focusShown, reachable } from '../ui/menuFocus';
import { HireScreen } from '../ui/HireScreen';
import { HIRES } from '@hearthgate/shared/sim/henchman';
import { HENCH_KITS, kitOf, type HenchKit } from '@hearthgate/shared/sim/classes';
import { STORY, choiceLabel } from '@hearthgate/shared/game/portalChoice';
import { ROAD_DEFS, roadFrom, TOWN_NAMES, townsOpened, type TownId } from '@hearthgate/shared/game/towns';
import { BUILDING_NAMES, capital, roman } from '../ui/villageWords';
import { bankHenchmen, tierGives, tierOf, upgradeProblem, villageUpgradeCost, type BuildingId } from '@hearthgate/shared/game/villageSave';
import { amountsOf, type Amounts } from '../ui/costIcons';
import { Settings } from '../ui/Settings';
import { TitleScreen } from '../ui/TitleScreen';
import { TalkUi } from '../ui/TalkUi';
import { FINAL_WAVE } from '@hearthgate/shared/sim/run';
import { isServerTuning } from '@hearthgate/shared/config/edits';
import type { Cheat } from '@hearthgate/shared/net/protocol';
import { ClientSession } from './ClientSession';
import { WorkerLink } from '../net/WorkerLink';
import { ServerLink, wakeServer } from '../net/ServerLink';
import { stepFrameClock } from './frameClock';
import { findDungeon, playableDungeons } from '../editor/store';
import { LockOn } from './LockOn';
import { JumpDemo } from './jumpDemo';
import { Profile } from './Profile';
import { CardScreen } from '../ui/CardScreen';
import { nextChoice } from '@hearthgate/shared/sim/cards';
import { heroLevel } from '@hearthgate/shared/sim/gear';
import { fightOn } from '@hearthgate/shared/sim/player';
import { demoFightOn, jumpById } from '@hearthgate/shared/game/jumps';
import { restartJump, showJumpBanner } from '../ui/jumps';

/** Another player's hero on screen. */
interface RemoteHero {
  view: HeroView;
  plate: Nameplate;
}

/**
 * Name a view's top object in the scene, so the lab's `--frames` owner path (`Mesh<Group<Group<...`) says which
 * view drew a program compiled mid-fight (the critic, 17 Dec: one transparent material it could not place).
 */
function named<T extends THREE.Object3D>(o: T, name: string): T {
  if (!o.name) o.name = name;
  return o;
}

/**
 * Client loop: input -> commands -> session (a joiner's prediction plus the
 * server's snapshots) -> interpolated render. The fight runs on Hearthgate's
 * server, so every player is the slice's joiner; solo is a room of one.
 *
 * Since T3 the session moves between rooms (the village, a dungeon run, home
 * again); whenever it joins one, enterLevel() rebuilds what belongs to a level
 * (its room view, embers and dust, floor telegraphs, the camera's walls and the
 * lighting mood) and drops what was the old room's.
 */
export class Game {
  /** First, so saved settings are in tuning before anything reads it. */
  private readonly settings = new Settings();
  private readonly session: ClientSession;
  /** This browser's own host (Solo first 2), when the game began solo: Invite moves the game off it and back (Solo first 3). */
  private worker: WorkerLink | null;

  private readonly music = new Music();
  private readonly title: TitleScreen;
  /** The controls list, shown from the title screen or the pause menu. */
  private readonly controlsEl: HTMLElement;
  /** The Controls list under the picture: the player's own keys and buttons (rebindable controls, part two). */
  private controlsList!: ControlsList;
  private titleTime = 0;
  /** Button presses waiting for the next sim tick (a frame can run zero ticks). */
  private pending = Game.noPresses();
  private lastTime = performance.now();
  private presentTime = 0;

  private readonly input = new InputManager();
  private readonly kbm: KeyboardMouseSource;
  private readonly cam: OrbitCamera;
  private readonly gfx: SceneRenderer;
  private room: RoomView | VillageView | FloorView;
  private ambient: AmbientView;
  /** Which level's world the views were built for (a new floor is a new world), and the session's room count they last followed. */
  private builtWorld: World;
  private shownLevel = 0;
  /** The open rings: one in the village or the arena, two in a rest room (T4). */
  private readonly portals = [new PortalView(), new PortalView()];
  private readonly minimap = new Minimap();
  private readonly talk = new TalkUi();
  private readonly hero: HeroView;
  private readonly remoteHeroes = new Map<string, RemoteHero>();
  private readonly palette: Palette;
  private readonly projectiles: ProjectileView;
  private readonly enemies: EnemiesView;
  private telegraphs: TelegraphView;
  private readonly runUi = new RunUi();
  private readonly summary = new RunSummary();
  /** Between Play and the room's welcome, which the free server can take a minute to send. */
  private readonly loading = new LoadingCard();
  /** One tab at a time (Solo first 5): up once another tab holds the save; this tab has stopped. */
  private readonly otherTab = new OtherTabCard(() => takeOver());
  /** This page has been in a room once: a wait after that is a portal's hand-off, not the server waking. */
  private playedOnce = false;
  /**
   * Whether the village the party is in, or last set out from, is this browser's own (its room says
   * so, P2): lumber and stone banked on its runs are added to the save here as they are banked.
   */
  private homeIsOurs = false;
  private readonly villagePanel = new VillagePanel();
  private shownVillage = -1;
  /** A keeper's card (P11): their menu, building the next tier, leaving. */
  private readonly keeperCard = new KeeperCard(
    (id) => this.keeperChose(id),
    () => this.sfx.refuse(),
  );
  /** What the keeper last said on their card (a tier built, a word on it), under their usual line. */
  private keeperNote = '';
  /** The keeper card shows its building's tier path (the upgrade ceremony; Michael, 30 Oct, A). */
  private keeperPath = false;
  /** The ceremony at a building just raised: the camera holds on it and the keeper card stands aside. */
  private rite: BuildingId | null = null;
  /** The village from above (P14, M or Start in the village). */
  private readonly villageMap = new VillageMap(() => this.closeVillageMap());
  /** The card screen (the cards item): a choice waiting opens it once no fight is on. */
  private readonly cardScreen = new CardScreen(
    (id) => this.learnCard(id),
    () => {
      this.cardsLater = true;
      this.kbm.requestPointerLock();
    },
  );
  /** Later on the card screen: it waits for the next fight to end. */
  private cardsLater = false;
  /** The shot behind Old Fenn's hiring board: the three for hire, in a row before his bar. */
  private hireShot(): { from: THREE.Vector3; at: THREE.Vector3 } | null {
    const tavern = this.world.level.village?.interiors.find((r) => r.building === 'tavern');
    if (!tavern) return null;
    const cx = (tavern.minX + tavern.maxX) / 2;
    const z = tavern.minZ + 8.3;
    return { from: new THREE.Vector3(cx, 2.4, z + 5.2), at: new THREE.Vector3(cx, 1.6, z - 1) };
  }

  /** Where the hero was drawn last frame, to know a door's jump from a step. */
  private lastHeroAt: THREE.Vector3 | null = null;
  /** The run's tally so far; null outside a run. */
  private tally: RunTally | null = null;
  /** What this floor's wipe took and kept, for the death card (menus 9). */
  private fall: FallCost = emptyFall();
  private lastKind = '';
  private readonly drops = new DropView();
  /** A generated floor's crates, barrels and urns, and the potions out of them (D4); null elsewhere. */
  private propView: PropView | null = null;
  /** A Paladin's Consecrate rings (the builds pass), on any level. */
  private consecrate = new ConsecrateView();
  /** A Ranger's Bramble Rain patches (the builds pass), drawn as Consecrate's rings in the Ranger's element. */
  private brambles = new ConsecrateView();
  /** A Ranger's Snare Traps, likewise. */
  private snares = new ConsecrateView();
  /** A Druid's Wild Growth groves, likewise. */
  private groves = new ConsecrateView();
  /** The Ossuary Mason's bone ridges (M3). */
  private ridges = new RidgeView();
  /** The Briar Heart's bramble walls (towns 6). */
  private thorns = new ThornView();
  /** The Mason's Bound drawn: its Wardstones' bonds and its ward (Michael, 7 Dec). */
  private masonBonds = new MasonBondView();
  /** A Spellblade's Blazing Charge trails. */
  private trails = new TrailView();
  /** A spinning Spellblade's spectral blades. */
  private spectral = new SpectralBladesView();
  private trapView: TrapView | null = null;
  /** A jump-in (docs/jump-ins.md): the room, hero and company from `JUMPS` by the id in `?jump=`. */
  private readonly jump = jumpById(new URLSearchParams(location.search).get('jump'));
  /** The jump's scripted keys, when its link asks for them (`&demo`). */
  private readonly demo = this.jump && new URLSearchParams(location.search).has('demo') ? new JumpDemo(this.jump.demo) : null;
  /** A jump plays on a throwaway profile; the real save is never written. */
  private readonly profile = new Profile(this.jump);
  private readonly equip: EquipScreen;
  /** Aldous's General Store (P5), opened by a second F (or A) to him. */
  private readonly store: StoreScreen;
  /** Marta's stash (P9), opened by a second F (or A) to her, in the village that is yours. */
  private readonly bank: BankScreen;
  /** Keeper Wren's portal menu (P7), opened by a second F (or A) to her. */
  private readonly portalMenu: PortalScreen;
  /** Old Fenn's hiring board (P10), opened by a second F (or A) to him. */
  private readonly hire: HireScreen;
  private readonly party: PartyUi;
  private saveTimer = 0;
  private readonly fx: FxView;
  private readonly hitboxes = new HitboxOverlay();
  private readonly sfx = new Sfx();
  private readonly hud = new Hud();
  private readonly reticle = new Reticle();
  /** Free aim (D12): what the screen's centre pointed at last frame, while a ranged weapon is out unlocked. */
  private aim: FreeAim | null = null;
  private readonly crt = new CrtOverlay();
  private readonly lockOn = new LockOn();
  private readonly debug: DebugPanel;
  private readonly overlay: HTMLElement;
  private endedHandled = false;
  /** The run's phase last frame: a won or lost run going back to the antechamber is a restart. */
  private lastPhase = '';
  /** The party wiped on a generated floor (D10): the mouse is freed for the end card's button. */
  private wiped = false;
  /**
   * The pause card is up because the player let go of the mouse in play (Esc), not merely because
   * the mouse is unlocked: a join-link arrival, a pad player and a browser without pointer lock
   * never locked it, and the fight runs on regardless.
   */
  private paused = false;
  private resumeBtn: HTMLButtonElement | null = null;
  /** Keys and a pad on the title and the pause card (menus 2). */
  private readonly titleFocus = new MenuFocus(() => (this.title?.visible ? this.title.root : null));
  private readonly pauseFocus = new MenuFocus(() => (this.paused ? this.overlay : null));
  private pausedAt = 0;
  private shownTuning = 0;
  /** When the last animation frame ran (the worker takes over if they stop). */
  private lastFrameAt = performance.now();

  constructor(container: HTMLElement) {
    // A ?join=CODE link joins a friend's room; anything else makes a village of our own on the server (solo until someone joins).
    const params = new URLSearchParams(location.search);
    const join = params.get('join');
    // ?dungeon (with ?play) makes the slice's arena straight away: the lab and the browser tests start in a fight.
    // ?floor makes a generated floor (T4), ?seed=N&pieces=N picking which: the gate's five floors.
    // ?jump=<id> makes the jump's floor on the server from its id alone (docs/jump-ins.md).
    const create = this.jump ? (this.jump.village ? 'village' : 'floor') : params.has('floor') ? 'floor' : params.has('dungeon') ? 'dungeon' : 'village';
    const num = (k: string) => (params.has(k) ? Number(params.get(k)) : undefined);
    // ?hand=NAME plays a hand-built dungeon from this browser or the game's own (the editor's Play, T4b).
    const hand = params.has('hand') ? findDungeon(params.get('hand')!) : null;
    const floorOptions = { seed: num('seed') ?? Math.floor(Math.random() * 1e9), pieces: num('pieces'), floors: num('floors'), floor: num('at'), ...(hand ? { hand } : {}) };
    // Solo Play runs its host in this browser's worker (Solo first 2): no server to sleep, deploy or lag.
    // ?host=server (or a ?server= of its own) keeps a solo game on the server, for comparison and the tests;
    // a join, Host and Invite, and the tests' ?dungeon and ?floor, play on the server.
    // ?host=worker puts the tests' floors and arena in the worker too (the frame-cost comparison).
    const host = params.get('host');
    const solo = !join && typeof Worker !== 'undefined' && (host === 'worker' || (create === 'village' && !this.jump && host !== 'server' && !params.has('server')));
    const createOptions = this.jump ? { jump: this.jump.id } : create === 'floor' ? floorOptions : {};
    this.worker = solo ? new WorkerLink() : null;
    this.session = new ClientSession(join ? join.toUpperCase() : null, this.profile.loadout(), this.worker ?? undefined, create, createOptions);
    this.session.homeLink = this.worker;
    // A game begun on the server (a join, a jump, ?host=server) lands in a worker village if that server goes away.
    if (typeof Worker !== 'undefined') this.session.makeHome = () => (this.worker ??= new WorkerLink());
    this.session.setVillageSave(this.profile.village);
    // The towns (towns 4): a road walked opens a town in this world only (Michael, 4 Dec, A); a hand-off into a town plays its save.
    this.session.towns = {
      walked: (road, world) => {
        if (world === this.profile.village.id) this.profile.walkRoad(road);
      },
      enter: (town) => {
        // What the old room owed (the gatehouse's bank) goes into the town being left before its save is folded away.
        const departed = this.session.takeDeparted();
        if (departed) this.progress(departed.events, 0, departed.id);
        this.profile.goTo(town);
        return this.profile.village;
      },
    };
    this.builtWorld = this.world;
    setLookMood(this.session.kind, this.world.level.dungeon?.def.spec);

    const level = this.world.level;
    this.cam = new OrbitCamera(window.innerWidth / window.innerHeight, this.world.colliders, (level.spawn.yawDeg * Math.PI) / 180);
    this.gfx = new SceneRenderer(container, this.cam.camera, level.floorSize / 2);
    this.palette = new Palette(this.gfx.envMap);
    this.room = this.buildRoomView();
    this.ambient = new AmbientView(this.room.fireSources, level.floorSize / 2);
    this.buildPropView();
    this.enemies = new EnemiesView(this.palette);
    this.telegraphs = new TelegraphView(this.world);
    this.hero = new HeroView(this.palette);
    this.projectiles = new ProjectileView(this.palette);
    this.fx = new FxView(this.cam.camera);
    this.gfx.scene.add(
      named(this.room.group, 'room'),
      named(this.ambient.group, 'ambient'),
      named(this.hero.root, 'hero'),
      named(this.hero.effects, 'hero-effects'),
      named(this.enemies.group, 'enemies'),
      named(this.telegraphs.group, 'telegraphs'),
      named(this.drops.group, 'drops'),
      named(this.projectiles.group, 'projectiles'),
      named(this.consecrate.group, 'consecrate'),
      named(this.brambles.group, 'brambles'),
      named(this.snares.group, 'snares'),
      named(this.groves.group, 'groves'),
      named(this.ridges.group, 'ridges'),
      named(this.thorns.group, 'thorns'),
      named(this.masonBonds.group, 'mason-bonds'),
      named(this.trails.group, 'trails'),
      named(this.spectral.group, 'spectral'),
      named(this.fx.group, 'fx'),
      named(this.hitboxes.lines, 'hitboxes'),
      named(this.lockOn.marker, 'lock-on'),
      ...this.portals.map((p) => named(p.group, 'portal')),
    );
    this.warmLevel();

    const canvas = this.gfx.renderer.domElement;
    this.kbm = new KeyboardMouseSource(canvas);
    this.input.add(this.kbm);
    this.input.add(new GamepadSource());

    // Debug tools change the fight itself, so the server runs them (in a dev build only).
    const cheat = (c: Cheat) => () => this.session.request({ k: 'cheat', cheat: c });
    this.debug = new DebugPanel({
      'Restart run': cheat('restart'),
      'Skip to wave 2': cheat('wave2'),
      'Skip to wave 3': cheat('wave3'),
      'Skip to the Warden': cheat('warden'),
      'Spawn grunt group': cheat('spawnGrunts'),
      'Spawn brute ahead': cheat('spawnBrute'),
      'Spawn archer on ledge': cheat('spawnArcher'),
      '+1000 XP to current hero': () => {
        const p = this.me();
        if (!p) return;
        this.profile.syncFrom(p);
        this.profile.data.xp[p.style] += 1000;
        this.profile.save();
        this.applyProfile(false);
      },
      'Give a rare item': () => {
        this.profile.addItem(rollGear(Math.random, true));
        this.applyProfile(false);
      },
      'Reset saved progress': () => {
        this.profile.reset();
        this.applyProfile(true);
      },
      'Kill all enemies': cheat('killAll'),
      'Add a henchman': cheat('henchman'),
    }, (path, value) => this.tune(path, value));
    this.equip = new EquipScreen(
      this.profile,
      () => this.applyProfile(this.session.view().curr.run.phase === 'ante'),
      () => slotsOpen(this.session.view().curr, !!this.world.level.village),
      (item) => {
        this.session.request({ k: 'drop', item });
        this.sfx.item(item, true);
      },
      (kind, n) => {
        this.session.request({ k: 'dropMats', kind, n });
        // The bag has room again: the server learns it with the loadout.
        this.applyProfile(false);
      },
      () => this.myHenchmen(),
      (kit) => {
        // A henchman's gear (Michael, 4 Dec): the whole set to the server, and the bag's room with the loadout.
        this.session.request({ k: 'henchGear', kit, worn: this.profile.henchWorn(kit) });
        this.applyProfile(false);
      },
    );
    this.bank = new BankScreen(
      this.profile,
      (item) => this.sfx.item(item, true),
      (item) => {
        this.applyProfile(this.session.view().curr.run.phase === 'ante');
        this.sfx.item(item, true);
      },
    );
    this.hire = new HireScreen(
      (kit) => {
        // They come in what your save has them wear (Michael, 4 Dec).
        const worn = this.profile.henchWorn(kit);
        this.session.request({ k: 'hire', kit, coin: this.profile.data.coin, ...(Object.keys(worn).length > 0 ? { worn } : {}) });
      },
      (kit) => {
        this.session.request({ k: 'dismiss', kit });
        this.hire.say(`${HIRES[kit].name} goes back to the hearth.`);
      },
    );
    this.portalMenu = new PortalScreen(
      (choice) => {
        this.session.request({ k: 'portal', choice });
        this.closeMenu();
        this.talk.say('Keeper Wren', `There: the ring opens on ${choiceLabel(choice).replace(/^A /, 'a ')}. Step in together when you are ready.`);
      },
      (dungeon) => {
        this.session.request({ k: 'destination', dungeon });
        this.closeMenu();
        this.talk.say('Keeper Wren', `There: the ring opens on ${dungeon.name}, as you laid it out.`);
      },
    );
    this.store = new StoreScreen(
      this.profile,
      (item) => this.session.request({ k: 'buy', uid: item.uid, coin: this.profile.data.coin }),
      (item) => this.session.request({ k: 'sell', item }),
    );
    // Back on each menu's prompt strip (menus 1): a click or a tap closes it as Esc, Tab or B does.
    this.store.onBack = () => this.closeStore();
    this.portalMenu.onBack = () => this.closeMenu();
    this.hire.onBack = () => this.closeHire();
    this.bank.onBack = () => this.backBank();
    this.equip.onBack = () => {
      if (!this.equip.back()) return;
      this.equip.setVisible(false);
      this.kbm.requestPointerLock();
      this.updateOverlay();
    };
    // Every player may invite: the room is the server's, not one player's.
    this.party = new PartyUi(this.profile.data.name, {
      // A solo game's worker has no door for friends: Invite moves the game to the server (Solo first 3).
      invite: () => (this.session.local ? this.inviteFromSolo() : this.whenCode()),
      rename: (name) => {
        this.profile.data.name = name;
        this.profile.save();
        this.applyProfile(false);
      },
      playSolo: () => {
        location.href = `${location.origin}${location.pathname}`;
      },
    });
    this.controlsEl = this.buildControls();
    this.overlay = this.buildOverlay(container);
    this.sfx.onUnlock = (ctx, noise) => this.music.attach(ctx, noise);
    this.title = new TitleScreen(
      {
        play: () => this.withClass(() => this.leaveTitle()),
        host: () =>
          this.withClass(() => {
            this.leaveTitle(false);
            this.party.inviteNow();
          }),
        join: (code) => {
          location.href = `${location.origin}${location.pathname}?join=${code}`;
        },
      },
      this.settings.panel,
      this.controlsEl,
    );
    // Following a join link skips the title; so does ?play (the tests and the lag lab).
    if (join || params.has('play') || this.jump) this.title.setVisible(false);
    // A join link skips the title, but a hero with no class still picks one first (the classes item);
    // the party's room is joined meanwhile and takes the class with the loadout that follows.
    if (join && !this.jump && this.profile.needsClass()) {
      this.title.setVisible(true);
      this.withClass(() => this.leaveTitle());
    }
    if (this.jump) showJumpBanner(this.jump, () => this.session.playing);
    // Host, or Invite from a solo game, lands here on the server with the invite open.
    if (params.has('invite') && !this.session.local) this.party.inviteNow();
    // Ctrl dodges, and a windowed page can never block Ctrl+W: ask before leaving mid-play. In full
    // screen the keys are locked (`GAME_KEYS`) and Ctrl+W is the game's.
    document.addEventListener('fullscreenchange', () => {
      const kb = (navigator as Navigator & { keyboard?: { lock?: (codes: string[]) => Promise<void>; unlock?: () => void } }).keyboard;
      if (document.fullscreenElement) kb?.lock?.(GAME_KEYS).catch(() => {});
      else kb?.unlock?.();
    });
    window.addEventListener('beforeunload', (e) => {
      // A jump is throwaway: nothing to lose, and Backspace restarts it with a reload.
      if (!this.kbm.pointerLocked || this.jump) return;
      e.preventDefault();
      e.returnValue = '';
    });
    canvas.addEventListener('click', () => this.kbm.requestPointerLock());
    this.runUi.onHome = () => this.session.request({ k: 'home' });
    document.addEventListener('pointerlockchange', () => {
      // A lock asked for as one card was taken can land after the next choice opened: the pointer is the screen's.
      if (this.kbm.pointerLocked && this.cardScreen?.visible) {
        this.kbm.exitPointerLock();
        return;
      }
      if (this.kbm.pointerLocked) this.paused = false;
      else if (!this.panelOpen()) {
        this.paused = true;
        this.pausedAt = performance.now();
      }
      this.updateOverlay();
    });
    window.addEventListener('resize', () => {
      this.cam.setAspect(window.innerWidth / window.innerHeight);
      this.gfx.resize(window.innerWidth, window.innerHeight);
    });

    // Handy for poking at state from the console; also proves it serializes.
    Object.assign(window, { game: this, tuning });
  }

  /** The room's code once the server answers (a sleeping server takes up to a minute to wake). */
  private async whenCode(): Promise<string> {
    const t0 = performance.now();
    while (!this.session.code) {
      if (this.session.ended || performance.now() - t0 > 90_000) throw new Error('not connected yet');
      await new Promise((r) => setTimeout(r, 100));
    }
    return this.session.code;
  }

  /**
   * Invite from a solo game (Solo first 3, docs/solo-first.md "How a solo game becomes a party"): wake
   * the server while the player plays on in the worker; once it answers, a village moves there at once
   * (a server village made from the save, the hires with it, the way a portal hands on), and a run's
   * next ring opens there instead. Resolves to the code once the game is on the server.
   */
  private async inviteFromSolo(): Promise<string> {
    this.party.notice('Waking the server…');
    if (!(await wakeServer())) {
      this.party.notice('');
      this.hud.toast('<b>The server did not answer</b><span>You play on in your own game; try Invite again in a minute</span>', 'common');
      throw new Error('the server is asleep');
    }
    if (this.session.local && this.session.kind === 'village') {
      this.session.moveTo(new ServerLink(), 'village');
    } else if (this.session.local && this.worker) {
      this.worker.awayNext(true);
      this.party.notice('Your next ring opens to friends');
      this.hud.toast('<b>Your next ring opens to friends</b><span>Take a ring and the code comes up here</span>', 'common');
    }
    // The code is the server room's: wait until the game has moved there (during a run, the next ring).
    while (this.session.local || !this.session.code || !this.session.playing) {
      if (this.session.ended) throw new Error('not connected');
      await new Promise((r) => setTimeout(r, 100));
    }
    return this.session.code;
  }

  /**
   * Follow a hand-off to the other host (Solo first 3), after the old room's events are saved: from the
   * worker to the server once the player has invited, or from the server home to the worker when they are
   * alone again after a party.
   */
  private followAway(): void {
    const away = this.session.takeAway();
    if (!away) return;
    const toServer = this.session.local || !this.worker;
    this.session.followAway(away, toServer ? new ServerLink() : this.worker!);
    if (toServer) return;
    this.hud.toast('<b>The party is over</b><span>You play on in your own game; Invite opens it to friends again</span>', 'common');
    this.party.reset();
  }

  start(): void {
    // The lock's answer comes later; the game starts now and stops only if another tab has the save.
    if (!this.jump) holdTheSave(() => this.elsewhere());
    this.lastTime = performance.now();
    this.updateOverlay();
    requestAnimationFrame(this.frame);
    this.keepAliveWhenHidden();
  }

  /**
   * Another tab holds the save, or has just taken it: stop saving, pause a solo world and say so. A
   * party's room plays on without this tab's keys, as it would for a player who stepped away.
   */
  private elsewhere(): void {
    this.profile.readOnly = true;
    this.kbm.exitPointerLock();
    this.otherTab.show();
  }

  /**
   * Browsers stop animation frames in background tabs and covered windows,
   * which would freeze the fight for everyone if the host tabs away. A
   * worker's timer isn't paused, so when frames stall it drives the loop
   * (without drawing).
   */
  private keepAliveWhenHidden(): void {
    try {
      const src = 'setInterval(() => postMessage(0), 1000 / 60);';
      const worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      worker.onmessage = () => {
        const now = performance.now();
        if (now - this.lastFrameAt > 100) this.update(now, false);
      };
    } catch {
      // No workers: a hidden host just pauses.
    }
  }

  /** JSON snapshot of the fight as this player sees it. */
  snapshot(): string {
    return JSON.stringify(this.session.view().curr);
  }

  /** The level the session is in now (it changes at each portal). */
  private get world(): World {
    return this.session.world;
  }

  /** Ready the level's programs before its first frame, with what its fight will add or fade later (the critic, 16 Dec). */
  private warmLevel(): void {
    const room = this.room;
    this.gfx.warm(this.cam.camera, {
      extras: [...(this.propView?.warmExtras() ?? []), frostShellWarm(), ...this.enemies.ready(bossFigure(this.world))],
      faded: room instanceof VillageView ? [] : room.fadeMaterials(),
    });
  }

  /** The props of the floor the session is on, in place of the last floor's. */
  private buildPropView(): void {
    if (this.propView) {
      this.gfx.scene.remove(this.propView.group);
      disposeTree(this.propView.group);
    }
    // The props and each secret's crack and chest (G5's C): all hidden as they break.
    const props = this.world.level.dungeon?.smashable;
    this.propView = props ? new PropView(props) : null;
    if (this.propView) this.gfx.scene.add(named(this.propView.group, 'props'));
    // The floor's traps (G5) go with its props.
    if (this.trapView) {
      this.gfx.scene.remove(this.trapView.group);
      disposeTree(this.trapView.group);
    }
    const d = this.world.level.dungeon;
    this.trapView = d && (d.spikes.length || d.blades.length || d.crumble.length) ? new TrapView(d.spikes, d.blades, d.crumble) : null;
    if (this.trapView) this.gfx.scene.add(named(this.trapView.group, 'traps'));
  }

  private buildRoomView(): RoomView | VillageView | FloorView {
    if (this.world.level.village) {
      const v = new VillageView(this.world, this.palette);
      v.setSeals(this.profile.seals);
      return v;
    }
    return this.world.level.dungeon ? new FloorView(this.world) : new RoomView(this.world);
  }

  /**
   * The session joined a room (the first, or the next through a portal): rebuild the views that
   * belong to a level when it changed, and drop everything that was the old room's (the other
   * heroes, the lock, the gear screen, a villager's words), facing the camera the way the level does.
   */
  private enterLevel(): void {
    this.shownLevel = this.session.levelVersion;
    const kind = this.session.kind;
    const level = this.world.level;
    if (this.world !== this.builtWorld) {
      this.builtWorld = this.world;
      this.gfx.scene.remove(this.room.group, this.ambient.group, this.telegraphs.group);
      for (const g of [this.room.group, this.ambient.group, this.telegraphs.group]) disposeTree(g);
      this.room = this.buildRoomView();
      // A new village view shows its tiers from the village the room last sent.
      this.shownVillage = -1;
      this.ambient = new AmbientView(this.room.fireSources, level.floorSize / 2);
      this.telegraphs = new TelegraphView(this.world);
      this.gfx.scene.add(named(this.room.group, 'room'), named(this.ambient.group, 'ambient'), named(this.telegraphs.group, 'telegraphs'));
      this.buildPropView();
      // A generated floor is too big for one shadow map: the shadows follow the hero over a room's width instead.
      this.gfx.setLevel(level.dungeon ? 26 : level.floorSize / 2);
      if (!level.dungeon) this.gfx.followShadow(0, 0);
      setLookMood(kind, level.dungeon?.def.spec);
      // A new level's programs compile while the page keeps answering its room (a joiner's Mossford froze it 8 to 15 s).
      this.warmLevel();
    }
    this.minimap.setFloor(level.dungeon ?? null);
    this.runUi.setFloor(level.dungeon?.def.spec ?? null);
    this.fall = emptyFall();
    this.runUi.setFall(this.fall);
    this.runTally(kind);
    for (const [id, r] of this.remoteHeroes) {
      this.gfx.scene.remove(r.view.root, r.view.effects);
      r.plate.dispose();
      this.remoteHeroes.delete(id);
    }
    this.lockOn.targetId = -1;
    this.equip.setVisible(false);
    this.store.setVisible(false);
    this.bank.setVisible(false);
    this.portalMenu.setVisible(false);
    this.hire.setVisible(false);
    this.talk.clear();
    this.lastPhase = '';
    this.pending = Game.noPresses();
    this.cam.setColliders(this.world.colliders);
    this.cam.yaw = (level.spawn.yawDeg * Math.PI) / 180 + Math.PI;
  }

  /**
   * A run is village to village (P1): leaving a village for a floor starts its tally, and the first
   * village after it shows the summary. Lumber and stone go to our own village, as its room said it was.
   */
  private runTally(kind: string): void {
    if (kind === 'village') {
      // Carried finds still marked on reaching a village were never banked (the floor was left early): gone (D3).
      const stale = this.profile.loseCarried();
      if (stale > 0) {
        if (this.tally) this.tally.lost += stale;
        this.applyProfile(false);
        this.hud.toast(`<b>${stale} unbanked find${stale === 1 ? '' : 's'} lost</b><span>The run was left before the gold ring banked them</span>`, 'common');
      }
      if (this.tally && (this.tally.banked > 0 || this.tally.lost > 0 || this.tally.deepest > 0)) this.summary.show(this.tally);
      this.tally = null;
    } else if (kind === 'floor') {
      if (this.lastKind === 'village' || !this.tally) {
        this.tally = newTally();
        this.tally.ownVillage = this.homeIsOurs;
      }
      const spec = this.world.level.dungeon?.def.spec;
      if (spec) {
        this.tally.deepest = Math.max(this.tally.deepest, spec.floor);
        this.tally.floors = spec.floors;
      }
    }
    this.lastKind = kind;
  }

  /**
   * Talking (T3): F (or A) by a building's keeper opens their card at once (P11; Michael, 29 Oct: no
   * press-again, no hold), anyone else says their line. While the card is up it has the keys.
   */
  private talkTo(near: Villager | null, pressed: boolean, dt: number): void {
    if (this.keeperCard.visible) {
      const keeper = this.world.level.village?.villagers.find((n) => n.id === this.keeperCard.keeper);
      // The village gone (a ring took the party) or the hero well away (pushed, handed off): the card goes
      // too. The card holds the keys, so the hero stands still; a hero stopped at the very edge of talk range
      // settles a hair past it, and closing on that shut the card under the next F (the smoke test, 29 Oct).
      const me = this.me();
      const at = keeper ? this.spotOf(keeper) : { x: 0, z: 0 };
      const away = !me || Math.hypot(me.x - at.x, me.z - at.z) > TALK_RANGE + 1.5;
      if (!keeper || !this.session.village || away) this.closeKeeper();
      else this.keeperCard.update(keeper.name, this.keeperLine(keeper), this.keeperChoices(keeper), this.keeperSteps(keeper));
      return this.talk.update(null, false, dt);
    }
    if (near && pressed && (near.building || near.gate) && this.session.village) {
      this.keeperNote = '';
      this.keeperPath = false;
      // The gate-warden's road map draws the Hearthgate with its seals over the towns (towns 8).
      this.keeperCard.open(near.id, near.name, this.keeperLine(near), this.keeperChoices(near), near.gate ? sealRowHtml(this.profile.seals) : '');
      this.talk.clear();
      this.kbm.exitPointerLock();
      this.updateOverlay();
      return;
    }
    // The strongbox (towns 5): a later town's one place to Marta's stash, opened as her storehouse is.
    // A keeper in reach keeps the F; Mossford's square puts none near it.
    const box = !near && this.strongboxNear(this.me());
    if (box && pressed && this.session.village) {
      if (this.session.village.yours) this.openBank();
      else this.talk.say('Strongbox', 'It is locked. Your own things are kept in your own town’s strongbox.');
      return;
    }
    this.talk.update(near, pressed, dt, box ? 'open the strongbox' : this.doorInReach(this.me()));
  }

  /** Whether the hero stands at their town's strongbox, on its square (not downed). */
  private strongboxNear(me: PlayerState | null): boolean {
    const v = this.world.level.village;
    return !!v && !!me && me.mode !== 'down' && strongboxInReach(v, me.x, me.z);
  }

  /**
   * What the door the hero stands in leads to, for the hint (a door takes a press, Michael 29 Oct):
   * from the square, into the building whose front it is; from inside, out. The server takes the press.
   */
  private doorInReach(me: PlayerState | null): string | null {
    const v = this.world.level.village;
    if (!v || !me || me.mode === 'down') return null;
    const d = v.doors.find((d) => inDoor(d, me.x, me.z));
    if (!d) return null;
    const h = this.world.level.floorSize / 2;
    if (Math.abs(d.x) > h || Math.abs(d.z) > h) return 'step outside';
    let best = v.buildings[0];
    for (const b of v.buildings) if (Math.hypot(b.door.x - d.x, b.door.z - d.z) < Math.hypot(best.door.x - d.x, best.door.z - d.z)) best = b;
    return `go into the ${best.name}`;
  }

  /** A keeper's words on their card: their line, their building's tier and what it gives, any news. */
  private keeperLine(near: Villager): string {
    // One line in the keeper's voice at most (menus 5): a note from just now (a tier built) takes its place;
    // the tier, the price and where the portal opens are on the choices under it.
    if (this.keeperNote) return this.keeperNote;
    if (near.gate) return this.gateLine();
    const building = near.building!;
    if (tierOf(this.session.village!.view.tiers, building) < 1) return `The ${BUILDING_NAMES[building]} will stand here.`;
    return near.line;
  }

  /** A keeper's buttons, each a picture and two or three words (menus 5): their menu, Build, Leave. */
  private keeperChoices(near: Villager): KeeperChoice[] {
    if (near.gate) return this.gateChoices();
    const v = this.session.village!;
    const building = near.building!;
    if (this.keeperPath) return this.pathChoices(building);
    const NEW = 'A new dungeon';
    const opens = this.session.portals[0]?.label ?? NEW;
    const menu: KeeperChoice =
      building === 'shrine'
        ? { id: 'menu', icon: 'portal', label: 'Portal', detail: opens === NEW ? 'Now: a new dungeon' : `Now: ${opens}` }
        : building === 'store'
          ? { id: 'menu', icon: 'shop', label: 'Shop' }
          : building === 'tavern'
            ? v.view.tiers.tavern >= 2
              ? { id: 'menu', icon: 'hire', label: 'Hire', cost: { need: { lumber: 0, stone: 0, coin: tuning.village.hireCoin } } }
              : { id: 'menu', icon: 'hire', label: 'Hire', blocked: 'From tier II' }
            : { id: 'menu', icon: 'stash', label: 'Stash', ...(v.yours ? {} : { blocked: 'In your own village' }) };
    const leave: KeeperChoice = { id: 'leave', icon: 'leave', label: 'Leave' };
    const tier = tierOf(v.view.tiers, building);
    if (tier < 1) return [{ id: 'path', icon: 'build', label: 'Build', cost: { need: amountsOf(villageUpgradeCost(v.view, 1)), have: this.villageHave() } }, leave];
    const top = tuning.village.maxTier;
    const build: KeeperChoice = { id: 'path', icon: 'build', label: 'Build', detail: tier >= top ? `Tier ${roman(tier)}, the top` : `Tier ${roman(tier)} of ${roman(top)}` };
    return [menu, build, leave];
  }

  /** The tier path's buttons: build the next tier (greyed with why it cannot be), or back to the keeper. */
  private pathChoices(building: BuildingId): KeeperChoice[] {
    const v = this.session.village!;
    const tier = tierOf(v.view.tiers, building);
    const back: KeeperChoice = { id: 'back', icon: 'back', label: 'Back' };
    if (tier >= tuning.village.maxTier) return [{ id: 'confirm', icon: 'build', label: `Tier ${roman(tier)}`, blocked: 'The top, for now' }, back];
    const need = amountsOf(villageUpgradeCost(v.view, tier + 1));
    const have = this.villageHave();
    // Short of the price, the cost row's ember icons say so (menus 4): the choice is locked, with no sentence.
    const confirm: KeeperChoice = {
      id: 'confirm',
      icon: 'build',
      label: tier < 1 ? `Build the ${BUILDING_NAMES[building]}` : `Build tier ${roman(tier + 1)}`,
      cost: { need, have },
      ...(!v.yours ? { blocked: `${v.host || 'The host'} builds here` } : upgradeProblem(v.view, building, have.coin) ? { locked: true } : {}),
    };
    return [confirm, back];
  }

  /** A building's whole path, I to the top, while the card shows it: built, here, next (and what is short), later. */
  private keeperSteps(near: Villager): TierStep[] | undefined {
    if (!this.keeperPath || !near.building) return undefined;
    const v = this.session.village!;
    const building = near.building;
    const tier = tierOf(v.view.tiers, building);
    const steps: TierStep[] = [];
    for (let t = 1; t <= tuning.village.maxTier; t++) {
      const c = t > 1 || tier < 1 ? villageUpgradeCost(v.view, t) : null;
      const state = t < tier ? 'built' : t === tier ? 'current' : t === tier + 1 ? 'next' : 'later';
      steps.push({
        tier: roman(t),
        gives: capital(tierGives(building, t)),
        ...(c && t > tier ? { cost: amountsOf(c) } : {}),
        state,
        ...(state === 'next' ? { have: this.villageHave() } : {}),
      });
    }
    return steps;
  }

  /** What the village holds and its owner carries, as a building's price reads it. */
  private villageHave(): Amounts {
    const v = this.session.village!;
    return { lumber: v.view.lumber, stone: v.view.stone, coin: this.profile.data.coin, ...v.view.materials };
  }

  /** Turn the card to its tier path or back to the keeper's page. */
  private turnKeeper(near: Villager, path: boolean): void {
    this.keeperPath = path;
    this.keeperCard.turn(near.name, this.keeperLine(near), this.keeperChoices(near), this.keeperSteps(near));
  }

  private keeperChose(id: string): void {
    const near = this.world.level.village?.villagers.find((n) => n.id === this.keeperCard.keeper);
    const v = this.session.village;
    // Esc or B backs out a step at a time: from the path to the keeper, then away.
    if (id === 'leave' && this.keeperPath && near) return this.turnKeeper(near, false);
    if (near?.gate && v && id !== 'leave') return this.gateChose(id);
    if (id === 'leave' || !near?.building || !v) return this.closeKeeper();
    if (id === 'path') this.turnKeeper(near, true);
    else if (id === 'back') this.turnKeeper(near, false);
    else if (id === 'menu' && tierOf(v.view.tiers, near.building) >= 1) {
      this.keeperCard.close();
      this.openKeeperMenu(near);
      this.updateOverlay();
    } else if (id === 'confirm' && v.yours && !upgradeProblem(v.view, near.building, this.profile.data.coin)) {
      this.session.request({ k: 'upgrade', building: near.building, coin: this.profile.data.coin });
    }
  }

  /** The town this page's village room is (towns 4). */
  private hereTown(): TownId {
    return this.session.village?.view.town ?? 'hearthwick';
  }

  /**
   * What the gate's road still wants (towns.md, "The road onward"), or null when it is open: the owner's
   * world alone walks it, the shrine at the road's tier, and the town's last boss fallen, which the
   * browser keeps as it keeps which story dungeons are open; the room checks the shrine again.
   */
  private roadWants(): string | null {
    const v = this.session.village!;
    const road = roadFrom(this.hereTown());
    const def = road ? ROAD_DEFS[road] : undefined;
    if (!def) return 'No road yet';
    if (!v.yours) return `${v.host || 'The host'} leads`;
    if (v.view.tiers.shrine < def.shrine) return `Shrine tier ${roman(def.shrine)}`;
    if (!this.profile.data.storyCleared?.includes(def.lastBoss)) return STORY.find((s) => s.id === def.lastBoss)?.name ?? 'The last boss';
    return null;
  }

  /** The gate-warden's one line: where the road goes, or that it is not open yet. */
  private gateLine(): string {
    const road = roadFrom(this.hereTown());
    const def = road ? ROAD_DEFS[road] : undefined;
    if (!def) return 'No road leads on from here yet.';
    return this.roadWants() ? `The road to ${TOWN_NAMES[def.to]} is not safe yet.` : `The road to ${TOWN_NAMES[def.to]} is open. Keep together.`;
  }

  /**
   * The road map at the gate (towns 4, towns.md "Moving between towns"): each other town the world has
   * opened, a moment away; the road out, greyed with what it still wants; Leave. The owner's choices:
   * a visitor sees them greyed. Through the keeper card, so keys, the pad and 48 px targets come with it.
   */
  private gateChoices(): KeeperChoice[] {
    const v = this.session.village!;
    const here = this.hereTown();
    const out: KeeperChoice[] = [];
    for (const t of townsOpened(v.view.roads ?? [])) {
      if (t === here) continue;
      out.push({ id: `travel:${t}`, icon: 'road', label: `To ${TOWN_NAMES[t]}`, detail: 'At once', ...(!v.yours ? { blocked: `${v.host || 'The host'} leads` } : {}) });
    }
    const road = roadFrom(here);
    const def = road ? ROAD_DEFS[road] : undefined;
    if (def) {
      const wants = this.roadWants();
      out.push({ id: 'road', icon: 'road', label: 'Walk the road', detail: `To ${TOWN_NAMES[def.to]}, ${def.stretches} stretches`, ...(wants ? { blocked: wants } : {}) });
    }
    out.push({ id: 'leave', icon: 'leave', label: 'Leave' });
    return out;
  }

  private gateChose(id: string): void {
    const road = roadFrom(this.hereTown());
    if (id === 'road' && road && !this.roadWants()) this.session.request({ k: 'road', road });
    else if (id.startsWith('travel:') && this.session.village?.yours) {
      const town = id.slice('travel:'.length) as TownId;
      if (townsOpened(this.session.village.view.roads ?? []).includes(town)) this.session.request({ k: 'travel', town });
    } else return;
    this.closeKeeper();
  }

  private closeKeeper(): void {
    if (!this.keeperCard.visible) return;
    this.keeperCard.close();
    this.keeperPath = false;
    this.kbm.requestPointerLock();
    this.updateOverlay();
  }

  /**
   * The henchmen whose gear this player manages on the hero screen (Michael, 4 Dec): those they lead
   * here, and any their save dresses who is back at the Tavern, so a dismissed one's things are never
   * out of reach.
   */
  private myHenchmen(): HenchKit[] {
    const me = this.session.localId;
    const here = this.session.view().curr?.players.filter((p) => p.henchman && !p.summon && p.brain?.leader === me).map((p) => kitOf(p)) ?? [];
    const dressed = Object.entries(this.profile.village.gear ?? {}).filter(([, w]) => w && Object.keys(w).length > 0).map(([k]) => k as HenchKit);
    return HENCH_KITS.filter((s) => here.includes(s) || dressed.includes(s));
  }

  /** A keeper's menu, from their card: Wren's portal menu (P7), Aldous's shop (P5), Fenn's board (P10), Marta's stash (P9). */
  private openKeeperMenu(near: Villager): void {
    const v = this.session.village;
    if (!v) return;
    if (near.building === 'shrine') {
      this.portalMenu.open(this.profile.data.storyCleared ?? [], v.view.tiers.shrine, playableDungeons(), this.profile.seals);
      this.talk.clear();
      this.kbm.exitPointerLock();
      this.updateOverlay();
    } else if (near.building === 'store') this.openStore();
    else if (near.building === 'tavern') {
      const hired = this.session.view().curr.players.filter((p) => p.henchman && !p.summon).map((p) => kitOf(p));
      this.hire.open(hired, v.view.tiers.tavern, this.profile.data.coin);
      this.talk.clear();
      this.kbm.exitPointerLock();
      this.updateOverlay();
    }
    else if (near.building === 'storehouse') {
      if (v.yours) this.openBank();
      else this.talk.say(near.name, 'Your own things are kept in your own village’s storehouse, not this one.');
    }
  }


  /**
   * The shot behind a keeper's menu: from the room's front, a little to their right, looking past them,
   * so they and their counter stand in the third of the screen the menu leaves open (Michael's mockup).
   * Every keeper faces their door, so one shot fits them all.
   */
  private keeperShot(building: BuildingId): { from: THREE.Vector3; at: THREE.Vector3 } | null {
    const keeper = this.world.level.village?.villagers.find((n) => n.building === building);
    return keeper ? { from: new THREE.Vector3(keeper.x + 1.2, 2.1, keeper.z + 4.6), at: new THREE.Vector3(keeper.x + 2.6, 1.25, keeper.z) } : null;
  }

  /** Close Keeper Wren's menu and take the hero back. */
  private closeMenu(): void {
    this.portalMenu.setVisible(false);
    this.kbm.requestPointerLock();
    this.updateOverlay();
  }

  private openBank(): void {
    this.bank.setVisible(true);
    this.talk.clear();
    this.kbm.exitPointerLock();
    this.updateOverlay();
  }

  private openStore(): void {
    this.store.setStock(this.session.village?.view.stock ?? []);
    this.talk.clear();
    this.store.setVisible(true);
    this.kbm.exitPointerLock();
    this.updateOverlay();
  }

  private closeStore(): void {
    if (!this.store.visible) return;
    this.store.setVisible(false);
    this.kbm.requestPointerLock();
    this.updateOverlay();
  }

  /** The tavern's room took a hire (P10): pay its coin and say who joins. */
  private payHires(): void {
    for (const h of this.session.hires.splice(0)) {
      this.profile.data.coin = Math.max(0, this.profile.data.coin - h.coin);
      this.profile.save();
      this.hire.say(`${HIRES[h.kit].name} joins you, for ${h.coin} coin.`);
      // A hire is paid for like a purchase, and sounds like one (3 Dec playtest).
      this.sfx.coins();
      this.hud.toast(`<b>${HIRES[h.kit].name} joins the party</b><span>${HIRES[h.kit].title}  ·  -${h.coin} coin</span>`, 'level');
    }
  }

  /** What the store's room did with a purchase or a sale (P5): the bag and the coin follow it. */
  private settleTrades(): void {
    for (const t of this.session.trades.splice(0)) {
      if (t.k === 'bought') {
        this.profile.data.coin = Math.max(0, this.profile.data.coin - t.coin);
        const worn = JSON.stringify(this.profile.data.worn);
        if (!this.profile.addItem(t.item)) this.hud.toast(`<b>Your bag is full</b><span>${nameOf(t.item)} was left on the counter</span>`, 'common');
        if (JSON.stringify(this.profile.data.worn) !== worn) this.applyProfile(false);
        this.store.say(`Bought ${nameOf(t.item)} for ${t.coin} coin.`);
        this.sfx.coins();
        this.sfx.item(t.item, false);
      } else {
        const item = this.profile.data.bag.find((i) => i?.uid === t.uid);
        if (!item || !this.profile.removeByUid(t.uid)) continue;
        this.profile.data.coin += t.coin;
        this.store.say(`Sold ${nameOf(item)} for ${t.coin} coin.`);
        this.sfx.coins();
        this.sfx.item(item, true);
      }
      this.profile.save();
      this.store.refresh();
    }
  }

  /** The room built what the owner asked for (P4): pay its coin from the save and say so. */
  private payUpgrades(): void {
    for (const u of this.session.upgraded.splice(0)) {
      this.profile.data.coin = Math.max(0, this.profile.data.coin - u.coin);
      this.profile.save();
      const keeper = this.world.level.village?.villagers.find((n) => n.building === u.building);
      this.sfx.fanfare();
      if (this.room instanceof VillageView && tuning.village.ceremonySeconds > 0) {
        this.room.ceremony(u.building, u.tier, tuning.village.ceremonySeconds);
        this.rite = u.building;
        this.keeperCard.veil(true);
      }
      this.hud.toast(`<b>${BUILDING_NAMES[u.building]}: tier ${roman(u.tier)}</b><span>${tierGives(u.building, u.tier)}  ·  -${u.coin} coin</span>`, 'level');
      const words = `Done: the ${BUILDING_NAMES[u.building]} stands at tier ${roman(u.tier)} now.`;
      if (keeper && this.keeperCard.keeper === keeper.id) this.keeperNote = words;
      else if (keeper) this.talk.say(keeper.name, `${words} ${capital(tierGives(u.building, u.tier))}.`);
    }
  }

  /** The ceremony over or cut short: the building at its new tier, the camera back on the keeper and their card. */
  private endRite(): void {
    if (this.room instanceof VillageView) this.room.endCeremony();
    this.rite = null;
    this.keeperCard.veil(false);
  }

  /** The villager the hero can talk to now: the nearest in reach, in the village. */
  private villagerInReach(me: PlayerState | null): Villager | null {
    const v = this.world.level.village;
    if (!v || !me || me.mode === 'down') return null;
    let best: Villager | null = null;
    let bestD = TALK_RANGE;
    for (const n of v.villagers) {
      const at = this.spotOf(n);
      const d = Math.hypot(at.x - me.x, at.z - me.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  /** Where a villager stands: a keeper waits on their plot until its first build (Michael, 31 Oct, A). */
  private spotOf(n: Villager): { x: number; z: number } {
    return this.room instanceof VillageView ? this.room.keeperSpot(n) : n;
  }

  /** The local hero, latest state (predicted on a joiner). */
  private me(): PlayerState | null {
    return this.session.hero()?.curr ?? null;
  }

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    this.lastFrameAt = performance.now();
    this.update(now, true);
  };

  private update(now: number, draw: boolean): void {
    // Long stalls shouldn't teleport (realDt's clamp), and a stamp behind the clock (a
    // late frame after the keep-alive worker stepped) is a zero step that never moves it back.
    const clock = stepFrameClock(this.lastTime, now);
    const frameDt = clock.dt;
    const realDt = Math.min(0.1, frameDt);
    this.lastTime = clock.last;
    // A solo game's host is this browser's own: the pause card stops its world (Solo first 2). A party's runs on.
    this.session.setPaused(this.paused || this.otherTab.visible);

    let actions = this.input.poll(realDt);
    // A Controls row waiting for its new key or button: that press rebinds and nothing else acts on it.
    if (this.controlsList.listening) {
      this.controlsList.poll();
      actions = emptyFrame();
    }
    // A tab that has lost the save takes only Play here: F or a pad's A.
    if (this.otherTab.visible) {
      if (actions.pressed.has('interact')) takeOver();
      actions = emptyFrame();
    }
    // Before the next room's level: arriving in a village forgets carried finds the old room never banked.
    const departed = this.session.takeDeparted();
    if (departed) this.progress(departed.events, 0, departed.id);
    this.followAway();
    if (this.session.levelVersion !== this.shownLevel) this.enterLevel();
    if (this.session.playing) this.playedOnce = true;
    this.loading.update(!this.title.visible && !this.session.playing && !this.session.ended, !this.playedOnce, this.session.status());
    if (this.session.playing && this.session.takeDroppedHome()) {
      this.hud.toast('<b>The run was cut short</b><span>The server restarted or the connection dropped, so you were brought home</span>', 'common');
    }
    if (this.title.visible) {
      this.titleFocus.handle(actions, realDt);
      this.titleFrame(realDt, draw);
      return;
    }
    // The upgrade ceremony takes every key while it plays; a press of A, B, F or Esc cuts it short.
    if (this.rite) {
      const skip = (['interact', 'menuBack', 'dodge', 'inventory'] as const).some((a) => actions.pressed.has(a));
      if (skip || !(this.room instanceof VillageView) || !this.room.ceremonyRunning) this.endRite();
      actions = emptyFrame();
    }
    // A jump's demo (`&demo` on its link, for the clip) plays a player's keys from the first frame of play.
    if (this.demo && this.session.playing && !this.paused) {
      const curr = this.session.view().curr;
      actions = this.demo.frame(curr.time, actions, this.cam.basis(), this.me() ?? null, demoFightOn(curr.floor));
    }
    // Space (Michael, 15 Nov, A): F while a prompt is showing (a keeper, a door, a revive, the run's end, a menu), else a jump.
    if (actions.pressed.has('jumpOrUse') || actions.held.has('jumpOrUse')) {
      const use = this.promptShowing();
      const pressed = new Set(actions.pressed);
      const held = new Set(actions.held);
      if (actions.pressed.has('jumpOrUse')) pressed.add(use ? 'interact' : 'jump');
      if (actions.held.has('jumpOrUse')) held.add(use ? 'interact' : 'jump');
      actions = { ...actions, pressed, held };
    }
    // B is the pad's dodge and its menu-back alike: the press that closes a menu (or the run's summary)
    // must not also reach the hero as a dodge.
    const backing = actions.pressed.has('menuBack') && (this.menuUp() || this.summary.visible);
    this.handleMetaActions(actions);
    if (backing && actions.pressed.has('dodge')) {
      const pressed = new Set(actions.pressed);
      pressed.delete('dodge');
      actions = { ...actions, pressed };
    }
    // The bag and body take the keys and the pad while they are open (T5b): the hero stands still.
    if (this.equip.visible) {
      this.equip.handle(actions, realDt);
      actions = emptyFrame();
    } else if (this.store.visible) {
      this.store.handle(actions, realDt);
      actions = emptyFrame();
    } else if (this.bank.visible) {
      this.bank.handle(actions, realDt);
      actions = emptyFrame();
    } else if (this.portalMenu.visible) {
      this.portalMenu.handle(actions, realDt);
      actions = emptyFrame();
    } else if (this.hire.visible) {
      this.hire.handle(actions, realDt);
      actions = emptyFrame();
    } else if (this.keeperCard.visible) {
      this.keeperCard.handle(actions, realDt);
      actions = emptyFrame();
    } else if (this.villageMap.visible) {
      this.villageMap.handle(actions, realDt);
      actions = emptyFrame();
    } else if (this.cardScreen.visible) {
      this.cardScreen.handle(actions, realDt);
      actions = emptyFrame();
    }

    // Slow motion is the server's (debug.slowMo through the panel or backslash); each snapshot says how fast it runs.
    const timeScale = this.session.timeScale;
    const dt = realDt * timeScale;
    this.presentTime += dt;

    // Lock-on: toggle, validate, flick to switch; then hand the camera its framing point.
    let world = this.session.view().curr;
    const me0 = this.me();
    if (me0) {
      if (actions.pressed.has('lockOn')) {
        const b = this.cam.basis();
        this.lockOn.toggle(world, me0, { x: b.fx, z: b.fz });
      }
      this.lockOn.update(world, me0, actions.look.x, realDt);
    }
    this.cam.setLock(this.lockOn.lookPoint(world));
    // While a keeper's menu is up the camera holds a shot of them at their counter: the room is the menu's backdrop.
    const carded = this.world.level.village?.villagers.find((n) => n.id === this.keeperCard.keeper)?.building ?? null;
    const framed = this.portalMenu.visible ? 'shrine' : this.store.visible ? 'store' : this.bank.visible ? 'storehouse' : this.keeperCard.visible ? carded : null;
    const riteShot = this.rite && this.room instanceof VillageView ? this.room.ceremonyShot(this.rite) : null;
    this.cam.setShot(riteShot ?? (framed ? this.keeperShot(framed) : this.hire.visible ? this.hireShot() : null));
    // Who is with the party (P10): their figure leaves the tavern's row, and the board keeps up.
    const hiredKits = new Set<HenchKit>(world.players.filter((p) => p.henchman && !p.summon).map((p) => kitOf(p)));
    if (this.room instanceof VillageView) this.room.setHired(hiredKits);
    if (this.hire.visible) this.hire.update([...hiredKits], this.session.village?.view.tiers.tavern ?? 1, this.profile.data.coin);
    this.cam.applyLook(actions.look);
    // d-pad up is both the pad's zoom in and its blue potion; in play the potion has it, and d-pad down cycles the zoom (`bindings`).
    if (actions.pressed.has('zoomIn') && !actions.pressed.has('drinkBlue')) this.cam.zoomBy(1);
    if (actions.pressed.has('zoomOut')) this.cam.zoomBy(-1);
    if (actions.pressed.has('zoomCycle')) this.cam.cycleZoom();
    if (actions.pressed.has('dodge')) this.pending.dodge = true;
    if (actions.pressed.has('attack')) this.pending.attack = true;
    if (actions.pressed.has('jump')) this.pending.jump = true;
    if (actions.pressed.has('ability1')) this.pending.ability1 = true;
    if (actions.pressed.has('ability2')) this.pending.ability2 = true;
    if (actions.pressed.has('ability3')) this.pending.ability3 = true;
    // A cost the bar cannot pay flashes that bar with the refuse knock (the progression note's HUD); the
    // hero screen reads 1 to 3 as its tabs, so not there.
    const payer = this.equip.visible ? undefined : this.me();
    if (payer && payer.mode !== 'down') {
      const short = abilityShort(payer);
      const asked = (['ability1', 'ability2', 'ability3'] as const).some((a, i) => actions.pressed.has(a) && short[i] === '1');
      const tired = actions.pressed.has('dodge') && !staminaReady(payer);
      if (asked) this.hud.costShort('magicka');
      if (tired) this.hud.costShort('stamina');
      if (asked || tired) this.sfx.refuse();
    }
    // On the hero screen the d-pad's left moves its cursor.
    if (actions.pressed.has('drink') && !this.equip.visible) {
      this.pending.drink = true;
      // The sim turns a drink down without a word; a press that did nothing read as a broken key (playtest, 29 Oct).
      const me = this.me();
      if (me && me.mode !== 'down' && !me.potions) this.hud.toast('<b class="potion">No health potions</b><span>Break crates, barrels and urns to find them</span>', 'common');
      else if (me && me.mode !== 'down' && me.hp >= me.maxHp) this.hud.toast('<b class="potion">Already at full health</b><span>The potion stays on your belt</span>', 'common');
    }
    if (actions.pressed.has('drinkBlue') && !this.equip.visible) {
      this.pending.drinkBlue = true;
      const me = this.me();
      if (me && me.mode !== 'down' && !me.bluePotions) this.hud.toast('<b class="potion blue">No Magicka potions</b><span>Break crates, barrels and urns to find them</span>', 'common');
      else if (me && me.mode !== 'down' && me.magicka >= tuning.magicka.max) this.hud.toast('<b class="potion blue">Magicka already full</b><span>The potion stays on your belt</span>', 'common');
    }
    // The hero fights with the weapon in hand (T5): after a change on the hero screen, or on joining, follow it.
    // Mid-fight the server holds the change until the fight is over (C3), so it is asked for again each tick.
    const meNow = this.me();
    if (meNow && !this.pending.swapTo && meNow.mode !== 'down' && meNow.style !== this.profile.style) this.pending.swapTo = this.profile.style;
    const cmd = this.buildCommand(actions);

    // Run the fight (host) or predict our hero (joiner); collect what happened.
    // The session takes the frame's whole time (it drops what passes sim.maxStepsPerFrame): the server
    // ticks on wall time, and every tick a slow page leaves out is one it plays on held buttons.
    const result = this.session.advance({ ...cmd, ...this.pending }, frameDt * timeScale);
    if (result.ticks > 0) this.pending = Game.noPresses();
    const localId = this.session.localId;
    // Loot is personal: only our own drops make a beam and a sound.
    const events = result.events.filter((ev) => !(ev.kind === 'dropSpawned' && ev.owner !== localId));

    const view = this.session.view();
    world = view.curr;
    const heroBlend = this.session.hero();
    const curr = heroBlend?.curr ?? null;

    // React to what happened.
    this.cameraFeel(events, localId);
    this.fx.handle(events, world, localId);
    this.sfx.handle(events, localId, world);
    this.hud.handle(events, localId, world);
    this.runUi.handle(events);
    this.progress(events, realDt);
    // Run over: anyone's F / A asks the server to start again (the slice's host did it itself); the view follows the snapshot.
    const village = !!this.world.level.village;
    // On a generated floor F, A or the end card's button goes home instead (D10).
    if (!village && (world.run.phase === 'won' || world.run.phase === 'lost') && actions.pressed.has('interact')) {
      this.session.request(this.world.level.dungeon ? { k: 'home' } : { k: 'restart' });
    }
    const wiped = !!this.world.level.dungeon && world.run.phase === 'lost';
    if (wiped !== this.wiped) {
      this.wiped = wiped;
      if (wiped) this.kbm.exitPointerLock();
      this.updateOverlay();
    }
    // The run's summary takes the first F (or A, or Escape) home, before any villager does.
    const closeSummary = this.summary.visible && (actions.pressed.has('interact') || actions.pressed.has('menuBack'));
    if (closeSummary) this.summary.hide();
    this.talkTo(this.villagerInReach(this.me()), actions.pressed.has('interact') && !closeSummary, realDt);
    if ((this.lastPhase === 'won' || this.lastPhase === 'lost') && world.run.phase === 'ante') this.restarted();
    this.offerCards(world);
    this.lastPhase = world.run.phase;

    // Present.
    this.palette.update();
    this.hero.bareHeaded = !!this.world.level.village;
    if (heroBlend) this.hero.update(heroBlend.prev, heroBlend.curr, heroBlend.alpha, dt);
    this.hero.root.visible = !!heroBlend;
    this.updateRemoteHeroes(view.prev, world, view.alpha, dt, localId);
    this.enemies.update(view.prev.enemies, world.enemies, view.alpha, dt, world.time);
    this.projectiles.update(view.prev, world, view.alpha, dt);
    this.fx.update(dt);
    this.ambient.update(dt);
    this.hitboxes.update(world);
    this.telegraphs.update(world.enemies, this.presentTime);
    this.drops.update(
      world.drops.filter((d) => d.owner === localId),
      this.presentTime,
    );
    this.propView?.update(world.floor, this.presentTime, world.time);
    this.trapView?.update(world.time, world.floor);
    this.consecrate.update(world.consecrated, world.time);
    this.brambles.update(world.brambles, world.time);
    this.snares.update(world.snares, world.time);
    this.groves.update(world.groves, world.time);
    this.ridges.update(world.ridges, world.time);
    this.thorns.update(world.thorns, world.time);
    this.masonBonds.update(view.prev.enemies, world.enemies, view.alpha, this.presentTime);
    this.trails.update(world.trails, world.time);
    this.spectral.update(world.players, world.time);
    this.syncVillage();
    this.payUpgrades();
    this.settleTrades();
    this.payHires();
    if (village) this.runUi.hide();
    else this.runUi.update(world, realDt, 'host', world.floor?.carried[localId]?.length ?? 0, this.bagFullUnder(world, localId));
    this.portals.forEach((v, i) => v.update(this.session.portals[i] ?? null, dt, this.cam.camera.position));
    // M or d-pad right: the village from above in the village (P14), the floor's map in a dungeon. On
    // the hero screen d-pad right moves its cursor, and the map waits.
    const mapPress = actions.pressed.has('map') && !this.panelOpen() && !this.paused;
    if (mapPress && village) this.openVillageMap();
    else if (mapPress) this.minimap.toggle();
    if (this.villageMap.visible) this.villageMap.update(this.villageMapData(world));
    this.minimap.update(world, curr, localId, this.session.portals, realDt);
    this.lockOn.updateMarker(world, dt);
    const ended = this.session.ended;
    this.party.update(this.session.status(), world, curr, localId, ended);
    if (ended && !this.endedHandled) {
      this.endedHandled = true;
      this.kbm.exitPointerLock();
    }
    if (curr) {
      const inRun = world.run.phase === 'intro' || world.run.phase === 'wave' || world.run.phase === 'rest';
      this.hud.update(curr, realDt, inRun);
      const mv = tuning.movement;
      const sprint = Math.min(1, Math.max(0, (Math.hypot(curr.vx, curr.vz) - mv.runSpeed) / Math.max(0.1, mv.sprintSpeed - mv.runSpeed)));
      this.cam.setColliders(worldNow(this.world, world).colliders);
      // Through a door (an interior) the hero is somewhere else at once: so is the camera, facing in.
      if (this.lastHeroAt && this.lastHeroAt.distanceTo(this.hero.root.position) > 6) {
        this.cam.snap();
        this.cam.yaw = curr.yaw + Math.PI;
      }
      (this.lastHeroAt ??= new THREE.Vector3()).copy(this.hero.root.position);
      this.cam.update(realDt, this.hero.root.position, sprint);
    }
    // Free aim (D12): over the shoulder, and the reticle pinned to the centre, where the shots go.
    const free = !!curr && tuning.camera.freeAim && curr.style !== 'sword' && !this.lockOn.locked;
    this.cam.setShoulder(free);
    this.aim = free && curr ? freeAimFrom(this.cam.camera, curr, world, worldNow(this.world, world).colliders) : null;
    const aim = this.cam.basis();
    this.reticle.update(this.cam.camera, world, curr, this.hero.root.position, { x: aim.fx, z: aim.fz }, this.lockOn.targetId, !this.equip.visible && !this.store.visible && !this.bank.visible && !this.portalMenu.visible && !this.hire.visible && !this.keeperCard.visible && !this.villageMap.visible && !this.cardScreen.visible && !ended && this.overlay.style.display === 'none', realDt, this.aim);
    if (this.room instanceof FloorView) {
      this.room.sync(world.floor && world.run.gateClosed ? world.floor.room : -1, this.hero.root.position, clearsLeft(this.world, world), world.floor?.cleared);
      this.gfx.followShadow(this.hero.root.position.x, this.hero.root.position.z);
      this.room.setEye(this.cam.camera.position);
    }
    if (this.room instanceof VillageView) this.room.setEye(this.cam.camera.position);
    this.room.update(realDt, this.presentTime, this.cam.occluders, world.run.gateClosed);
    // The Hollow King's last phase dims the hall (G4b) until he falls.
    this.gfx.setDimmed(world.enemies.some((e) => e.kind === 'king' && e.phase >= 3 && e.ai !== 'dead'), realDt);
    if (draw) this.gfx.render();
    this.crt.update();
    this.music.setMood(Game.moodFor(world));
    this.music.update(realDt);

    this.debug.setExtra(
      `${this.session.status()}\n` +
        (curr
          ? `tick ${world.tick}  speed ${Math.hypot(curr.vx, curr.vz).toFixed(2)} m/s\n` +
            `cam dist ${this.cam.currentDistance.toFixed(2)} m  stamina ${Math.round(curr.stamina)}${curr.staminaOut ? ' out' : ''}` +
            (curr.invulnerable ? '  [iframes]' : '') +
            `\n${curr.style} ${curr.mode}` +
            (curr.mode === 'attack' ? ` hit ${curr.attackHit + 1}${curr.attackString ? ` ${curr.attackString}` : ''}  ${(curr.attackTime * 1000).toFixed(0)} ms` : '') +
            (curr.grounded ? '' : `  airborne y ${curr.y.toFixed(2)}`) +
            `\nhp ${Math.ceil(curr.hp)}  enemies ${world.enemies.filter((e) => e.ai !== 'dead').length}  run ${world.run.phase} wave ${world.run.wave}`
          : ''),
    );
    if (this.shownTuning !== this.session.tuningVersion) {
      this.shownTuning = this.session.tuningVersion;
      this.debug.refresh();
    }
    this.debug.frame(realDt);
  }

  /** Title screen: the level idles behind a slow camera drift (over the village square, or inside the arena's entrance). */
  private titleFrame(realDt: number, draw: boolean): void {
    this.titleTime += realDt;
    this.presentTime += realDt;
    const idle = this.buildCommand({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: new Set(), pressed: new Set() });
    this.session.advance(idle, realDt);
    const view = this.session.view();
    const hero = this.session.hero();
    this.hero.bareHeaded = !!this.world.level.village;
    if (hero) this.hero.update(hero.prev, hero.curr, hero.alpha, realDt);
    this.palette.update();
    this.enemies.update(view.prev.enemies, view.curr.enemies, view.alpha, realDt, view.curr.time);
    this.ambient.update(realDt);
    this.fx.update(realDt);
    this.portals.forEach((v, i) => v.update(this.session.portals[i] ?? null, realDt, this.cam.camera.position));
    const sway = Math.sin(this.titleTime * 0.08);
    const cam = this.cam.camera;
    if (this.world.level.village) {
      // Over the square from the south, looking up the path to the shrine and its ring.
      cam.position.set(sway * 5, 4.6 + Math.sin(this.titleTime * 0.13) * 0.3, 19);
      cam.lookAt(sway * 2, 2.4, -12);
    } else if (this.world.level.dungeon) {
      // A generated floor: from behind the way in, looking north into it.
      const sp = this.world.level.spawn;
      cam.position.set(sp.x + sway * 2, 4.5, sp.z + 3);
      cam.lookAt(sp.x, 1.5, sp.z - 10);
    } else {
      // A slow sway just inside the entrance, looking up the arena past the braziers.
      cam.position.set(sway * 3.2, 3.4 + Math.sin(this.titleTime * 0.13) * 0.3, 11.2);
      cam.lookAt(sway * 1.5, 2.3, -6);
    }
    cam.updateMatrixWorld();
    this.room.update(realDt, this.presentTime, new Set(), false);
    if (draw) this.gfx.render();
    this.crt.update();
    this.music.setMood('calm');
    this.music.update(realDt);
  }

  /** Off the title screen into the level; lock the mouse unless a menu should stay up. */
  /**
   * Play and Host from the title go through the class screen first while the hero has no class (a new
   * hero, and once for an old save, opening on its pick); the class is saved and sent before going on.
   */
  private withClass(then: () => void): void {
    if (!this.profile.needsClass()) return then();
    this.title.showClasses(this.profile.suggestedClass(), (cls) => {
      this.profile.chooseClass(cls);
      this.applyProfile(false);
      then();
    });
  }

  private leaveTitle(lock = true): void {
    this.title.setVisible(false);
    const me = this.me();
    if (me) this.cam.yaw = me.yaw + Math.PI;
    if (lock) this.kbm.requestPointerLock();
    this.updateOverlay();
  }

  /** Music follows the run: calm between fights, driving in waves, heavier for the Warden. */
  private static moodFor(world: SimState): Mood {
    const r = world.run;
    if (r.phase === 'won') return 'victory';
    if (r.phase === 'lost') return 'defeat';
    if (r.phase === 'wave' || r.phase === 'intro') return r.wave >= FINAL_WAVE ? 'boss' : 'combat';
    return 'calm';
  }

  /** Everyone else's hero, with a nameplate; views come and go with the party. */
  private updateRemoteHeroes(prev: SimState, curr: SimState, alpha: number, dt: number, localId: string): void {
    const live = new Set<string>();
    for (const p of curr.players) {
      if (p.id === localId) continue;
      live.add(p.id);
      let r = this.remoteHeroes.get(p.id);
      if (!r) {
        r = { view: new HeroView(this.palette), plate: new Nameplate() };
        r.view.root.add(r.plate.sprite);
        r.plate.sprite.position.y = 2.25;
        this.gfx.scene.add(named(r.view.root, 'remote-hero'), named(r.view.effects, 'remote-hero-effects'));
        this.remoteHeroes.set(p.id, r);
      }
      r.view.bareHeaded = !!this.world.level.village;
      r.view.update(prev.players.find((o) => o.id === p.id) ?? p, p, alpha, dt);
      r.plate.update(p, tuning.coop.reviveMs);
    }
    for (const [id, r] of this.remoteHeroes) {
      if (live.has(id)) continue;
      this.gfx.scene.remove(r.view.root, r.view.effects);
      r.plate.dispose();
      this.remoteHeroes.delete(id);
    }
  }

  /** Shake and FOV punch on finishers and slams; a small shake when hurt (brief: "Hit feel"). */
  private cameraFeel(events: SimEvent[], localId: string): void {
    const hf = tuning.hitFeel;
    for (const ev of events) {
      if ((ev.kind === 'hit' && ev.heavy && ev.attackerId === localId) || (ev.kind === 'land' && ev.playerId === localId)) {
        this.cam.shake(hf.shakeM, hf.shakeMs / 1000);
        this.cam.punchFov(hf.fovPunchDeg);
      } else if (ev.kind === 'enemySlam') {
        // Brief: shake on boss slams too; a brute's slam a little less.
        this.cam.shake(ev.boss ? hf.shakeM : hf.shakeM * 0.7, hf.shakeMs / 1000);
      } else if (ev.kind === 'parry' && ev.playerId === localId) {
        this.cam.shake(hf.hurtShakeM, 0.12);
        this.cam.punchFov(-hf.fovPunchDeg);
      } else if (ev.kind === 'heroHurt' && ev.playerId === localId) {
        this.cam.shake(ev.heavy ? hf.shakeM : hf.hurtShakeM, 0.12);
      } else if (ev.kind === 'combo') {
        this.cam.shake(hf.shakeM * 0.8, 0.2);
        this.cam.punchFov(hf.fovPunchDeg * 1.5);
      } else if (ev.kind === 'runStart' || ev.kind === 'roar') {
        this.cam.shake(hf.hurtShakeM, 0.4);
      }
    }
  }

  /** Debug: jump straight to a wave (also handy from the console as game.skipToWave(n)); the server does it in a dev build. */
  skipToWave(n: 2 | 3 | 4): void {
    this.session.request({ k: 'cheat', cheat: n === 4 ? 'warden' : n === 2 ? 'wave2' : 'wave3' });
  }

  /** A debug-panel edit: values the fight reads go to the server, which applies them and tells everyone. */
  private tune(path: string, value: number | boolean): void {
    if (isServerTuning(path)) this.session.request({ k: 'tune', edit: { path, value } });
  }

  /** Levels and loot: save what the fight earned (brief: "in co-op each player keeps their own"). */
  private progress(events: SimEvent[], realDt: number, localId = this.session.localId): void {
    // Between rooms there is no hero, but the old room's last events are still this player's (a hand-off).
    const p = this.me();
    if (!p && events.length === 0) return;
    let dirty = false;
    for (const ev of events) {
      // On a floor a find goes in the bag at once, marked carried (D3): wearable now, lost on a wipe until banked.
      if (ev.kind === 'pickup' && ev.playerId === localId && ev.carried) {
        const worn = JSON.stringify(this.profile.data.worn);
        if (!this.profile.addItem(ev.item, true)) this.hud.toast(`<b>Your bag is full</b><span>${nameOf(ev.item)} was left behind</span>`, 'common');
        if (JSON.stringify(this.profile.data.worn) !== worn) this.applyProfile(false);
        dirty = true;
        continue;
      }
      if (ev.kind === 'banked' && ev.playerId === localId) {
        // What was carried is safe now; what still lay on the ground comes into the bag. The lumber
        // and stone in it go to the village with the rest of the run's (the event's count has them).
        this.profile.bankCarried();
        this.profile.takeMaterials();
        let left = 0;
        for (const item of ev.items) if (!this.profile.addItem(item)) left++;
        if (left > 0) this.hud.toast(`<b>Your bag is full</b><span>${left} banked find${left === 1 ? ' was' : 's were'} left behind</span>`, 'common');
        this.profile.data.coin += ev.coin;
        const own = this.tally ? this.tally.ownVillage : false;
        if (own) {
          this.profile.village.lumber += ev.lumber;
          this.profile.village.stone += ev.stone;
          if (ev.graveSilver > 0) this.profile.village.materials = { ...this.profile.village.materials, graveSilver: (this.profile.village.materials?.graveSilver ?? 0) + ev.graveSilver };
          const heartwood = ev.heartwood ?? 0;
          if (heartwood > 0) this.profile.village.materials = { ...this.profile.village.materials, heartwood: (this.profile.village.materials?.heartwood ?? 0) + heartwood };
          // The village's room keeps the henchmen's XP too, but says so only to those in the village (P12).
          if (ev.hench) bankHenchmen(this.profile.village, ev.hench);
        }
        if (this.tally) {
          this.tally.banked += ev.items.length + ev.kept;
          this.tally.coin += ev.coin;
          this.tally.lumber += ev.lumber;
          this.tally.stone += ev.stone;
          this.tally.graveSilver += ev.graveSilver;
          this.tally.heartwood += ev.heartwood ?? 0;
        }
        this.applyProfile(false);
        dirty = true;
      }
      if (ev.kind === 'findsLost' && ev.playerId === localId && this.tally) this.tally.lost += ev.count;
      // Coin is always safe (Michael, 4 Dec): a wipe pays the run's coin as a bank would.
      if (ev.kind === 'coinKept' && ev.playerId === localId) {
        this.profile.data.coin += ev.coin;
        if (this.tally) this.tally.coin += ev.coin;
        this.fall.coin += ev.coin;
        this.runUi.setFall(this.fall);
        dirty = true;
      }
      // A wipe takes the bag but its pocket (D5): the server says so, and the bag is this browser's to empty.
      if (ev.kind === 'bagLost' && ev.playerId === localId) {
        // Carried finds go wherever they are, worn or pocketed (D3; findsLost has counted them); then the bag.
        // The death card shows what went and what the pocket kept (menus 9), read before it goes.
        const preview = this.profile.fallPreview();
        const finds = this.profile.loseCarried();
        const bag = this.profile.loseBag();
        const mats = this.profile.takeMaterials();
        Object.assign(this.fall, { lost: preview.lost, kept: preview.kept, lumber: mats.lumber, stone: mats.stone });
        this.runUi.setFall(this.fall);
        if (this.tally) this.tally.lost += bag;
        const lost = finds + bag;
        this.applyProfile(false);
        if (lost > 0) this.hud.toast(`<b>Your bag was lost: ${lost} item${lost === 1 ? '' : 's'}</b><span>The pocket kept its ${this.profile.pocketSize()}; the stash and what you wear are safe</span>`, 'common');
        dirty = true;
      }
      if (ev.kind === 'pickup' && ev.playerId === localId) {
        // Found gear goes in the bag, or on the body if that slot is bare; a full bag leaves it behind.
        const worn = JSON.stringify(this.profile.data.worn);
        if (!this.profile.addItem(ev.item)) this.hud.toast(`<b>Your bag is full</b><span>${nameOf(ev.item)} was left behind</span>`, 'common');
        if (JSON.stringify(this.profile.data.worn) !== worn) this.applyProfile(false);
        dirty = true;
      }
      // Lumber and stone go in the bag (Michael, 31 Oct, A); the server took only what it had room for.
      if (ev.kind === 'lootTaken' && ev.playerId === localId && ev.loot !== 'coin' && tuning.loop.materialsInBag) {
        this.profile.addMaterial(ev.loot, ev.amount);
        dirty = true;
      }
      // Pilfer (E1i): a Goblin Cutter ran off with some of the party's coin; killing it spills it back.
      if (ev.kind === 'pilfered') this.hud.toast(`<b>A Goblin Cutter snatched ${ev.coin} coin</b><span>${ev.playerId === localId ? 'From you' : 'From your party'}: catch it to get it back</span>`, 'common');
      if (ev.kind === 'levelUp' && ev.playerId === localId) dirty = true;
      // The belt is the server's; it is saved as it changes so the next room starts with it (D4).
      if ((ev.kind === 'potionTaken' || ev.kind === 'drank') && ev.playerId === localId) dirty = true;
      // A story dungeon won opens the next at Keeper Wren's (P7).
      const story = this.world.level.dungeon?.def.spec.story;
      if (ev.kind === 'runWon' && story && !(this.profile.data.storyCleared ?? []).includes(story)) {
        (this.profile.data.storyCleared ??= []).push(story);
        const at = STORY.findIndex((s) => s.id === story);
        const next = STORY[at + 1];
        this.hud.toast(`<b>${STORY[at]?.name ?? 'The dungeon'} cleared</b><span>${next ? `${next.name} is open at Keeper Wren's` : 'Every story dungeon so far is yours'}</span>`, 'level');
      }
      if (ev.kind === 'runWon' || ev.kind === 'runLost') {
        this.profile.data.runs++;
        if (ev.kind === 'runWon') this.profile.data.wins++;
        dirty = true;
      }
    }
    // Save XP regularly so a closed tab mid-run keeps most of it.
    this.saveTimer += realDt;
    if (dirty || this.saveTimer > 5) {
      this.saveTimer = 0;
      if (p) this.profile.syncFrom(p);
      this.profile.save();
      this.session.keepLoadout(this.profile.loadout());
    }
  }

  /**
   * The village room's word on its village (P2): show it to everyone there, and keep it when it is
   * this browser's own. Its banks were added to the save as they happened; the room's count, which
   * has them too, replaces it.
   */
  private syncVillage(): void {
    if (this.session.villageVersion === this.shownVillage) return;
    this.shownVillage = this.session.villageVersion;
    const v = this.session.village;
    this.villagePanel.show(v);
    if (!v) return;
    if (this.room instanceof VillageView) this.room.setTiers(v.view.tiers);
    this.store.setStock(v.view.stock ?? []);
    this.homeIsOurs = v.yours;
    if (!v.yours) return;
    // Only the town this page is playing takes the room's tiers (towns 4).
    if ((v.view.town ?? 'hearthwick') !== (this.profile.village.town ?? 'hearthwick')) return;
    // The room's count of lumber, stone and tiers; the stash is this browser's alone (P9).
    this.profile.village = { ...this.profile.village, lumber: v.view.lumber, stone: v.view.stone, tiers: { ...v.view.tiers }, ...(v.view.hench ? { hench: { ...v.view.hench } } : {}), hired: [...(v.view.hired ?? [])], materials: { ...v.view.materials } };
    this.profile.save();
    if (this.room instanceof VillageView) this.room.setSeals(this.profile.seals);
    this.session.setVillageSave(this.profile.village);
  }

  /**
   * Lumber or stone under the hero that the bag has no room for (Michael's A on materials in the
   * bag), so the HUD can say why it stays on the floor. A word only: the server decides the pickup.
   */
  private bagFullUnder(world: SimState, localId: string): 'lumber' | 'stone' | null {
    const l = tuning.loop;
    const me = world.players.find((p) => p.id === localId);
    if (!l.materialsInBag || !me || me.mode === 'down' || !world.floor?.loot) return null;
    for (const d of world.floor.loot) {
      if (d.kind === 'coin' || d.waitAway === localId || world.time - d.at < l.smashSettleMs / 1000) continue;
      if (Math.hypot(me.x - d.x, me.z - d.z) > l.lootRadius * 1.5 || Math.abs(me.y - d.y) > 1.2) continue;
      if (!this.profile.hasRoomFor(d.kind)) return d.kind;
    }
    return null;
  }

  /** Re-send saved levels and gear to the fight (refill = full health, between runs). */
  private applyProfile(refill: boolean): void {
    const p = this.me();
    if (p) this.profile.syncFrom(p);
    this.session.setLoadout(this.profile.loadout(), refill);
  }

  /** The server started a fresh run (everyone keeps their heroes): save, close the gear screen, face the gate. */
  private restarted(): void {
    const p = this.me();
    if (p) this.profile.syncFrom(p);
    this.profile.save();
    this.equip.setVisible(false);
    this.lockOn.targetId = -1;
    const me = this.me();
    if (me) this.cam.yaw = me.yaw + Math.PI;
  }

  /** Camera-relative stick/WASD -> world-space command. */
  private buildCommand(actions: ActionFrame): PlayerCommand {
    const b = this.cam.basis();
    const { x, y } = actions.move;
    // Free aim (D12) points from the hand at what the reticle is on; otherwise the camera's heading.
    const free = this.aim;
    // A demo aims where its first frame's camera faced, as its stick walks (`JumpDemo.aim`).
    const demo = this.demo?.aim;
    return {
      moveX: b.fx * y + b.rx * x,
      moveZ: b.fz * y + b.rz * x,
      sprint: actions.held.has('sprint'),
      aimX: free ? free.aimX : (demo?.x ?? b.fx),
      aimZ: free ? free.aimZ : (demo?.z ?? b.fz),
      ...(free ? { aimPitch: free.aimPitch } : {}),
      dodge: false,
      attack: false,
      jump: false,
      swapTo: null,
      ability1: false,
      ability2: false,
      lockTarget: this.lockOn.targetId,
      block: actions.held.has('block'),
      interact: actions.held.has('interact'),
      // Held, not just pressed: a long enough hold turns the swing into a heavy (C1).
      attackHeld: actions.held.has('attack'),
      // Held: the Glide card glides while Jump is held and the hero falls (dungeon scale 8).
      ...(actions.held.has('jump') ? { jumpHeld: true } : {}),
    };
  }

  private static noPresses(): Pick<PlayerCommand, 'dodge' | 'attack' | 'jump' | 'swapTo' | 'ability1' | 'ability2' | 'ability3' | 'drink' | 'drinkBlue'> {
    return { dodge: false, attack: false, jump: false, swapTo: null, ability1: false, ability2: false, ability3: false, drink: false, drinkBlue: false };
  }

  /**
   * Whether Space should interact (Michael, 15 Nov, A): a screen or card is up, a hint or prompt says
   * F (a villager or a door in reach, a downed ally to revive), or the run's end card is showing.
   */
  private promptShowing(): boolean {
    if (this.paused || this.menuUp() || this.summary.visible || this.rite) return true;
    const me = this.me();
    if (!me || me.mode === 'down') return false;
    if (this.villagerInReach(me) || this.doorInReach(me) || this.strongboxNear(me)) return true;
    const world = this.session.view().curr;
    if (!this.world.level.village && (world.run.phase === 'won' || world.run.phase === 'lost')) return true;
    const r = tuning.coop.reviveRadius;
    return world.players.some((p) => p.id !== me.id && p.mode === 'down' && Math.hypot(p.x - me.x, p.z - me.z) <= r && Math.abs(p.y - me.y) < 1.2);
  }

  /** Whether a screen that takes the keys is up. */
  private menuUp(): boolean {
    return this.equip.visible || this.store.visible || this.bank.visible || this.portalMenu.visible || this.hire.visible || this.keeperCard.visible || this.villageMap.visible || this.cardScreen.visible;
  }

  /**
   * The card screen opens on a choice waiting (`nextChoice`) when no fight is on, never mid-fight
   * (the progression note's screens), and not over another screen, the pause card, the run's card or a
   * downed hero. A jump is a set moment, so only a jump made for it opens the screen.
   */
  private offerCards(world: SimState): void {
    if (fightOn(world)) {
      this.cardsLater = false;
      return;
    }
    if (this.cardScreen.visible || this.cardsLater || this.paused || this.menuUp() || this.summary.visible || this.rite || this.title.visible || this.wiped) return;
    if (!this.session.playing || (this.jump && !this.jump.cardChoice)) return;
    const me = this.me();
    const cls = this.profile.data.heroClass;
    if (!me || me.mode === 'down' || !cls) return;
    const choice = nextChoice(cls, heroLevel(this.profile.data), this.profile.cards);
    if (!choice) return;
    this.cardScreen.open(choice.level, choice.cards);
    this.kbm.exitPointerLock();
    this.updateOverlay();
  }

  /** A card taken: on the save, then the loadout to the room, which checks it (`cardsProblem`). */
  private learnCard(id: string): void {
    const p = this.me();
    if (p) this.profile.syncFrom(p);
    if (this.profile.learnCard(id)) {
      this.profile.save();
      this.sfx.fanfare();
      this.applyProfile(false);
    } else this.sfx.refuse();
    // Another choice waiting opens next frame; the pointer stays free for it.
    const cls = this.profile.data.heroClass;
    if (!cls || !nextChoice(cls, heroLevel(this.profile.data), this.profile.cards)) this.kbm.requestPointerLock();
  }

  private handleMetaActions(actions: ActionFrame): void {
    // Keys and a pad walk the pause card (menus 2): F or A presses what is focused, Resume when it opens.
    if (this.paused && performance.now() - this.pausedAt > 250 && this.pauseFocus.handle(actions, 1 / 60)) return;
    // Esc or Start closes the pause card; the press that opened it is not the one that closes it.
    if (this.paused && performance.now() - this.pausedAt > 250 && (['menuBack', 'pause'] as const).some((a) => actions.pressed.has(a))) {
      this.resume();
      return;
    }
    // Start pauses (Michael, 31 Oct, A): the card with its settings, as Esc gives the keyboard.
    if (!this.paused && actions.pressed.has('pause') && !this.panelOpen()) {
      this.paused = true;
      this.pausedAt = performance.now();
      this.kbm.exitPointerLock();
      this.updateOverlay();
      return;
    }
    if (actions.pressed.has('debugPanel')) {
      this.debug.toggle();
      if (this.debug.visible) this.kbm.exitPointerLock();
      else this.kbm.requestPointerLock();
      this.updateOverlay();
    }
    if (actions.pressed.has('slowMo')) {
      tuning.debug.slowMo = !tuning.debug.slowMo;
      this.tune('debug.slowMo', tuning.debug.slowMo);
    }
    if (actions.pressed.has('hitboxes')) tuning.debug.showHitboxes = !tuning.debug.showHitboxes;
    // The equip screen is for between runs.
    const between = ['ante', 'won', 'lost'].includes(this.session.view().curr.run.phase);
    // The store closes on Tab, Esc or B, and opens only by talking to Aldous.
    if (this.store.visible && (actions.pressed.has('inventory') || actions.pressed.has('menuBack'))) {
      this.closeStore();
      return;
    }
    if (this.keeperCard.visible && (actions.pressed.has('inventory') || actions.pressed.has('menuBack'))) {
      this.keeperChose('leave');
      return;
    }
    // M, Start and B the map takes itself (VillageMap.handle), so the press that closes it never reopens it.
    if (this.cardScreen.visible && actions.pressed.has('menuBack')) {
      this.cardScreen.later();
      return;
    }
    if (this.villageMap.visible && (actions.pressed.has('inventory') || actions.pressed.has('menuBack'))) {
      this.closeVillageMap();
      return;
    }
    if (this.hire.visible && (actions.pressed.has('inventory') || actions.pressed.has('menuBack'))) {
      this.closeHire();
      return;
    }
    if (this.portalMenu.visible && (actions.pressed.has('inventory') || actions.pressed.has('menuBack'))) {
      this.closeMenu();
      return;
    }
    if (this.bank.visible && (actions.pressed.has('inventory') || actions.pressed.has('menuBack'))) {
      this.backBank();
      return;
    }
    // With the test switch on (combo.swapInFight, Michael 15 Nov) a weapon can change mid-fight, so the screen opens there too.
    const bag = actions.pressed.has('bag');
    if ((actions.pressed.has('inventory') || bag) && (between || tuning.combo.swapInFight || this.equip.visible)) {
      if (bag) this.equip.toggleBag();
      else this.equip.toggle();
      if (this.equip.visible) this.kbm.exitPointerLock();
      else this.kbm.requestPointerLock();
      this.updateOverlay();
    }
    // X (Michael, 15 Nov, A): the next kind of weapon in the bag, where a weapon may change (between fights, or the test switch).
    if (actions.pressed.has('nextWeapon') && !this.menuUp()) {
      if (!(between || tuning.combo.swapInFight)) this.hud.toast('<b>One weapon for the fight</b><span>X changes weapon between fights (or with the debug panel\'s Swap style mid-fight)</span>', 'common');
      else {
        const p = this.me();
        if (p) this.profile.syncFrom(p);
        const id = this.profile.nextWeapon();
        if (!id) this.hud.toast('<b>No other weapon in the bag</b>', 'common');
        else {
          this.applyProfile(false);
          this.hud.toast(`<b>${CATALOGUE.get(id)?.name ?? id}</b><span>in hand</span>`, 'common');
        }
      }
    }
    if (actions.pressed.has('menuBack') && this.equip.visible && this.equip.back()) {
      this.equip.setVisible(false);
      this.updateOverlay();
    }
    if (!between && this.equip.visible) this.equip.setVisible(false);
  }

  private closeHire(): void {
    this.hire.setVisible(false);
    this.kbm.requestPointerLock();
    this.updateOverlay();
  }

  /** Back at Marta's: a lifted item goes back first, then the stash closes. */
  private backBank(): void {
    if (!this.bank.back()) return;
    this.bank.setVisible(false);
    this.kbm.requestPointerLock();
    this.updateOverlay();
    this.applyProfile(false);
  }

  /** The pause menu: resume, settings, controls, the party panel and quitting to the title. */
  private buildOverlay(container: HTMLElement): HTMLElement {
    const el = document.createElement('div');
    el.className = 'overlay';
    const card = document.createElement('div');
    card.className = 'overlay-card';
    card.addEventListener('click', (e) => e.stopPropagation());
    card.innerHTML = '<h1>Paused</h1>';
    const buttons = document.createElement('div');
    buttons.className = 'pause-buttons';
    const drawer = document.createElement('div');
    drawer.className = 'pause-drawer';
    const button = (label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.className = 'menu-btn';
      b.textContent = label;
      b.addEventListener('click', fn);
      buttons.appendChild(b);
      return b;
    };
    const toggle = (panel: HTMLElement) => {
      const same = drawer.firstChild === panel;
      drawer.innerHTML = '';
      if (!same) {
        drawer.appendChild(panel);
        focusShown(reachable(panel)[0]);
      }
    };
    this.resumeBtn = button('Resume', () => this.resume());
    button('Settings', () => toggle(this.settings.panel));
    button('Controls', () => {
      this.controlsList.redraw();
      toggle(this.controlsEl);
    });
    // Full screen also locks the keys, so Ctrl (the dodge) with W never closes the tab.
    button('Full screen', () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    });
    // A jump starts again from its id (Backspace on keys; here for a pad, Start then this).
    if (this.jump) button('Restart jump', restartJump);
    button('Quit to title', () => {
      location.href = `${location.origin}${location.pathname}`;
    });
    // The prompt strip (menus 1) in place of the card's sentence of keys: Esc on keys, Start on a pad.
    const strip = new PromptStrip([{ actions: ['pause'], word: 'Resume', run: () => this.resume() }]);
    card.append(strip.el, buttons, drawer, this.party.panel);
    el.appendChild(card);
    el.addEventListener('click', () => this.resume());
    container.appendChild(el);
    return el;
  }

  /** Every control, keyboard and pad, as a picture from the bindings (menus 10), and the list that changes them. */
  private buildControls(): HTMLElement {
    const el = document.createElement('div');
    el.className = 'controls-panel';
    const picture = document.createElement('div');
    const draw = () => (picture.innerHTML = controlsPictureHtml(promptDevice() === 'playstation' ? 'playstation' : 'xbox'));
    draw();
    this.controlsList = new ControlsList(() => {
      draw();
      // Full screen's key lock follows a newly bound letter.
      const kb = (navigator as Navigator & { keyboard?: { lock?: (codes: string[]) => Promise<void> } }).keyboard;
      if (document.fullscreenElement) kb?.lock?.(GAME_KEYS).catch(() => {});
    });
    el.append(picture, this.controlsList.el);
    el.addEventListener('click', (e) => e.stopPropagation());
    return el;
  }

  /** Close the pause card, taking the mouse back where the browser allows it. */
  private resume(): void {
    this.paused = false;
    this.kbm.requestPointerLock();
    this.updateOverlay();
  }

  /** A screen of its own is up: the hero screen, a keeper's menu, the title or the end card. */
  private panelOpen(): boolean {
    return this.debug.visible || this.equip.visible || !!this.store?.visible || !!this.bank?.visible || !!this.portalMenu?.visible || !!this.hire?.visible || !!this.keeperCard?.visible || !!this.villageMap?.visible || !!this.cardScreen?.visible || !!this.title?.visible || this.wiped;
  }

  private openVillageMap(): void {
    const data = this.villageMapData(this.session.view().curr);
    if (!data) return;
    this.villageMap.open(data);
    this.kbm.exitPointerLock();
    this.updateOverlay();
  }

  private closeVillageMap(): void {
    if (!this.villageMap.visible) return;
    this.villageMap.close();
    this.kbm.requestPointerLock();
    this.updateOverlay();
  }

  /** What the village map shows (P14): the square, its buildings and their tiers, the party, what there is to spend. */
  private villageMapData(world: SimState): VillageMapData | null {
    const def = this.world.level.village;
    const v = this.session.village;
    if (!def || !v) return null;
    return {
      def,
      half: this.world.level.floorSize / 2,
      view: v.view,
      yours: v.yours,
      host: v.host,
      coin: this.profile.data.coin,
      // Heroes inside a building stand in its room far off the square: only those on it are drawn.
      party: world.players.filter((p) => Math.abs(p.x) <= this.world.level.floorSize / 2 && Math.abs(p.z) <= this.world.level.floorSize / 2).map((p) => ({ x: p.x, z: p.z, me: p.id === this.session.localId })),
    };
  }

  private updateOverlay(): void {
    // A screen opened over the pause card replaces it; closing that screen goes back to play.
    if (this.panelOpen()) this.paused = false;
    const opening = this.paused && this.overlay.style.display !== 'flex';
    this.overlay.style.display = this.paused ? 'flex' : 'none';
    // The pause card opens on Resume (menus 2), its main action.
    if (opening) focusShown(this.resumeBtn ?? undefined);
    else if (!this.paused && this.overlay.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }
}

/** Free the GPU side of a level's views when the party leaves it. */
function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}

/** The floor's boss, for its figure to be built with the level (`EnemiesView.ready`), or none. */
function bossFigure(world: World): EnemyKind[] {
  const boss = floorBoss(world);
  return boss ? [boss] : [];
}
