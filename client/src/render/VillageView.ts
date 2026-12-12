import * as THREE from 'three';
import { villageDayTime, villageLight } from './look';
import { tuning } from '@hearthgate/shared/config/tuning';
import { HIRES } from '@hearthgate/shared/sim/henchman';
import { HENCH_KITS, KIT_CLASS, KIT_STYLE, type HenchKit } from '@hearthgate/shared/sim/classes';
import type { World } from '@hearthgate/shared/level/arena';
import { plotSpot, STRONGBOX_HALF, type Building, type InteriorDef, type VillageDef, type Villager } from '@hearthgate/shared/level/village';
import { buildingLook } from '@hearthgate/shared/game/villageSave';
import { createPlayer } from '@hearthgate/shared/sim/player';
import type { PlayerState } from '@hearthgate/shared/sim/types';
import { HeroView } from './HeroView';
import { Nameplate } from './Nameplate';
import { glowMaterial, type Palette } from './props';
import type { Trade } from './outfits';
import { FOUNTAIN, GATEHOUSE, daisBraziers, fillIn, propsIn, lampPosts, signTextureFor, stoneWallUp, type SignIcon } from './signs';
import { capeTexture } from './faces';
import { joinLoose, mergeRigidParts } from './merge';
import { buildBrazier } from './decor';
import { Skyline } from './Skyline';
import { beatAt, crowdIn, crowdGeometry, crowdMaterial, type CrowdBeat } from './crowd';
import { BLOB_LIFT, blobGeometry, blobMaterial } from './EnemyView';
import { earthTextures, fieldstoneTextures, grassTextures, plankTextures, roofTextures, timberTextures, type TexturePair } from './villageTextures';

const DEG = Math.PI / 180;

/** Small deterministic PRNG so the trees stand in the same places every load. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function standard(t: TexturePair, bumpScale: number, roughness = 0.9): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale, roughness, metalness: 0 });
}

/** A villager on screen: the slice's hero figure standing idle, with their name above. */
interface VillagerFigure {
  def: Villager;
  view: HeroView;
  state: PlayerState;
}

/**
 * The village (T3), built in code like the slice's arena (RoomView): a grassy square inside a
 * palisade, packed-earth paths to each door, the four starting buildings in plaster and timber over
 * fieldstone (the Portal Shrine all stone), a well, trees inside and a wood beyond the fence, and a
 * villager at each door. Lit by the golden-afternoon mood (look.ts); nothing here moves on its own
 * but the villagers' breathing and the trees fading when they hide the hero.
 *
 * Same surface as RoomView so the game swaps one for the other: a group, fire sources for embers
 * (none here), and update().
 */
interface TierMarks {
  flags: THREE.Object3D[];
  sign: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  /** The hanging sign's board (look 4): its icon and a stud a tier, or none with the switch off. */
  hanging: { mat: THREE.MeshStandardMaterial; icon: SignIcon } | null;
  name: string;
  /** The tier on show; `wanted` is the village's, which a ceremony holds back until its reveal. */
  tier: number;
  wanted: number;
  /** The building itself, and the marked plot shown instead at tier 0 (the shrine has none). */
  body: THREE.Group;
  plot: THREE.Group | null;
  /** What each tier adds out on the square (look 5), shown from its tier up. */
  fill: { tier: number; obj: THREE.Object3D }[];
  /** The look's parts before and after its step at tier III (Michael, 1 Nov, A). */
  low: THREE.Object3D[];
  high: THREE.Object3D[];
}

/** Each building's hanging sign (look 4). */
const SIGN_ICONS: Record<Building['id'], SignIcon> = { store: 'sack', tavern: 'mug', storehouse: 'chest', shrine: 'ring', alchemist: 'flask' };

/** The keepers dressed for their trades (look 3), by villager id; Wren is the seer. */
const KEEPER_TRADES: Partial<Record<string, Trade>> = { storekeeper: 'merchant', innkeeper: 'innkeeper', warden: 'warden' };

export class VillageView {
  readonly group = new THREE.Group();
  /** No torches or braziers burn in the afternoon. */
  readonly fireSources: THREE.Vector3[] = [];
  private villagers: VillagerFigure[] = [];
  private buildings: readonly Building[] = [];
  /** The well the square's paths start from, so a later town's dressing flanks its own paths (towns 5). */
  private well = { x: 0, z: 0 };
  private half = 0;
  /** The Tavern's hires standing by the hearth (P10), hidden while one is with the party. */
  private hires: { kit: HenchKit; view: HeroView; state: PlayerState }[] = [];
  /** Candle and hearth light in the interiors, wobbling a little each frame. */
  private flickers: { light: THREE.PointLight; base: number; amount: number; seed: number }[] = [];
  /** The fountain's falling water (look 4), shimmered in update. */
  private jets: THREE.Mesh[] = [];
  /** The ring's braziers' flames (look 4), swayed in update. */
  private daisFlames: THREE.Mesh[] = [];
  /** The square's people (look 5), each on its beat; moved in update while shown. */
  /** Hills, the castle on its crag and the moon over the wall (look 6); null with the switch off. */
  private skyline: Skyline | null = null;
  private walkers: { beat: CrowdBeat; root: THREE.Group; body: THREE.Mesh; offset: number }[] = [];
  private clock = 0;
  /** Every building's window glass, lit as the day turns. */
  private readonly windows: THREE.MeshStandardMaterial[] = [];
  /**
   * Each building's tier, shown (P4): a pennant on its roof for every tier, and the numeral on its
   * sign. Built once at the top tier the save allows; setTiers shows as many as the village has.
   */
  private tierMarks = new Map<Building['id'], TierMarks>();
  /** Each building's scaffolding for its upgrade ceremony, built once and hidden until a tier goes up. */
  private scaffolds = new Map<Building['id'], { root: THREE.Group; building: Building }>();
  /** The dust a ceremony raises: one pool of puffs, reused. */
  private dust: { sprite: THREE.Sprite; age: number; life: number; vy: number; size: number }[] = [];
  /** The upgrade ceremony under way (Michael, 30 Oct, A): which building, how far along, the tier it reaches. */
  private rite: { id: Building['id']; t: number; dur: number; tier: number; revealed: boolean; puff: number } | null = null;
  /** The new tier's pennant, growing in at the reveal. */
  private pop: { flag: THREE.Object3D; t: number } | null = null;
  /** Trees inside the fence and the well's roof, by collider id: they fade when they stand between camera and hero. */
  private trees = new Map<string, { mats: THREE.MeshStandardMaterial[]; opacity: number }>();
  /**
   * Each interior's dark shell and the box it covers. A shell hides the sky and the woods only from
   * inside its room: seen from the square, the shells were great black walls past the palisade.
   */
  private shells: { mesh: THREE.Mesh; box: THREE.Box3 }[] = [];
  /** The palisade's parts and the stone wall that replaces them when every building is at IV (look 5). */
  private palisade: THREE.Object3D[] = [];
  private stoneWall: THREE.Group | null = null;

  constructor(world: World, palette: Palette) {
    const level = world.level;
    const v = level.village!;
    const h = level.floorSize / 2;

    this.buildGround(h, v.buildings, v.well);
    this.buildPalisade(h, level.wallHeight);
    if (tuning.look.villageFills) this.buildStoneWall(h);
    this.buildings = v.buildings;
    this.well = v.well;
    this.half = h;
    for (const b of v.buildings) this.buildBuilding(b);
    if (tuning.look.villageFills) this.buildFill();
    if (tuning.look.villageCrowd) this.buildCrowd();
    if (tuning.look.fountain) this.buildFountain(v.well.x, v.well.z, v.well.radius);
    else this.buildWell(v.well.x, v.well.z, v.well.radius);
    if (v.strongbox) this.buildStrongbox(v.strongbox);
    if (tuning.look.squareLamps) this.buildLamps(h, v.buildings, v.well);
    if (tuning.look.ringDais) this.buildDais(v.portal);
    this.buildWood(h);
    if (tuning.look.skyline) {
      this.skyline = new Skyline();
      this.group.add(this.skyline.group);
    }
    v.trees.forEach((t, i) => this.buildTree(t.x, t.z, 1, i, `tree-${i}`));
    this.buildProps();
    for (const r of v.interiors) this.buildInterior(r);
    this.buildDust();
    if (tuning.look.villageMerge) this.mergeStill(h);

    // The Rusted Stag's four for hire, in a row before the bar (Michael's mockup: the companions in the room), each its class's figure.
    const tavern = v.interiors.find((r) => r.building === 'tavern');
    if (tavern) {
      const cx = (tavern.minX + tavern.maxX) / 2;
      HENCH_KITS.forEach((kit, i) => {
        const state = createPlayer(`hire-${kit}`, cx - 3.6 + i * 2.4, tavern.minZ + 8.3, 0);
        state.style = KIT_STYLE[kit];
        state.heroClass = KIT_CLASS[kit];
        state.name = HIRES[kit].name;
        const view = new HeroView(palette);
        view.bareHeaded = true;
        const plate = new Nameplate();
        view.root.add(plate.sprite);
        plate.sprite.position.y = 2.25;
        plate.update(state, tuning.coop.reviveMs);
        this.group.add(view.root, view.effects);
        this.hires.push({ kit, view, state });
      });
    }

    for (const def of v.villagers) {
      const state = createPlayer(def.id, def.x, def.z, def.facingYawDeg * DEG);
      state.style = def.look;
      state.name = def.name;
      const view = new HeroView(palette, { seer: def.id === 'keeper', trade: KEEPER_TRADES[def.id] });
      view.bareHeaded = true;
      const plate = new Nameplate();
      view.root.add(plate.sprite);
      plate.sprite.position.y = 2.25;
      plate.update(state, tuning.coop.reviveMs);
      this.group.add(view.root, view.effects);
      this.villagers.push({ def, view, state });
    }
  }

  /** The villagers, for talking (the game finds the nearest in reach). */
  /** Show only the shell around the camera, if it is in an interior's. */
  setEye(eye: THREE.Vector3): void {
    for (const s of this.shells) s.mesh.visible = s.box.containsPoint(eye);
  }

  /** Where a villager stands now: a keeper on their plot until its first build is revealed. */
  keeperSpot(n: Villager): { x: number; z: number } {
    const m = n.building ? this.tierMarks.get(n.building) : undefined;
    const b = this.buildings.find((x) => x.id === n.building);
    return m && b && m.plot && m.tier < 1 ? plotSpot(b) : { x: n.x, z: n.z };
  }

  private idOf(m: TierMarks): Building['id'] | undefined {
    for (const [id, x] of this.tierMarks) if (x === m) return id;
    return undefined;
  }

  /**
   * An empty plot (Michael, 31 Oct, A): stakes and a rope round the building's footprint, the earth
   * turned inside it, and a board on a post by where the door will be, naming what is to stand there.
   */
  private buildPlot(b: Building): THREE.Group {
    const root = new THREE.Group();
    root.visible = false;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const earth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: 1 }));
    earth.position.set(cx, 0.03, cz);
    earth.receiveShadow = true;
    root.add(earth);
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.95 });
    const stake = new THREE.CylinderGeometry(0.06, 0.08, 0.9, 5).translate(0, 0.45, 0);
    const corners: [number, number][] = [
      [b.minX, b.minZ],
      [b.maxX, b.minZ],
      [b.maxX, b.maxZ],
      [b.minX, b.maxZ],
    ];
    const rope = new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 0.9 });
    corners.forEach(([x, z], i) => {
      const post = new THREE.Mesh(stake, wood);
      post.position.set(x, 0, z);
      post.castShadow = true;
      root.add(post);
      const [nx, nz] = corners[(i + 1) % 4];
      const len = Math.hypot(nx - x, nz - z);
      const line = new THREE.Mesh(new THREE.BoxGeometry(len, 0.03, 0.03), rope);
      line.position.set((x + nx) / 2, 0.75, (z + nz) / 2);
      line.rotation.y = -Math.atan2(nz - z, nx - x);
      root.add(line);
    });
    const face = b.door.facingYawDeg * DEG;
    const out = new THREE.Vector3(Math.sin(face), 0, Math.cos(face));
    const side = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
    const at = new THREE.Vector3(b.door.x, 0, b.door.z).addScaledVector(out, 0.8).addScaledVector(side, 1.6);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.9, 5).translate(0, 0.95, 0), wood);
    post.position.copy(at);
    post.castShadow = true;
    root.add(post);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: signTexture(`${b.name}: a plot`), roughness: 0.8, side: THREE.DoubleSide }));
    board.position.copy(at).setY(1.6).addScaledVector(out, 0.1);
    board.rotation.y = face;
    root.add(board);
    this.group.add(root);
    return root;
  }

  get villagerDefs(): readonly Villager[] {
    return this.villagers.map((v) => v.def);
  }

  /**
   * @param occluders fadeable collider ids currently hiding the hero (trees)
   */
  update(dt: number, _time: number, occluders: ReadonlySet<string>, _gateClosed = false): void {
    for (const v of this.villagers) v.view.update(v.state, v.state, 1, dt);
    for (const h of this.hires) if (h.view.root.visible) h.view.update(h.state, h.state, 1, dt);
    this.clock += dt;
    this.stepCeremony(dt);
    // Windows light up as the day turns (the look note's item 1): one number for every pane.
    const day = villageDayTime();
    const light = villageLight(day);
    const glow = light.windowGlow;
    for (const m of this.windows) m.emissiveIntensity = glow;
    this.skyline?.update(dt, light.skyHorizonColor, day);
    this.jets.forEach((j, i) => {
      const t = this.clock * 5 + i * 1.7;
      j.scale.set(1 + Math.sin(t * 1.9) * 0.06, 1 + Math.sin(t) * 0.05, 1 + Math.cos(t * 1.4) * 0.06);
      (j.material as THREE.MeshStandardMaterial).opacity = 0.35 + Math.sin(t * 2.3) * 0.06;
    });
    for (const w of this.walkers) {
      if (!w.root.visible) continue;
      const t = this.clock + w.offset;
      const at = beatAt(w.beat, t);
      w.root.position.set(at.x, 0, at.z);
      w.root.rotation.y = at.yaw;
      // A stride is a bob and a roll; standing is a slow breath and a glance about.
      w.body.position.y = at.walking ? Math.abs(Math.sin(t * 7)) * 0.05 : 0;
      w.body.rotation.z = at.walking ? Math.sin(t * 7) * 0.05 : 0;
      w.body.rotation.y = at.walking ? 0 : Math.sin(t * 0.6 + w.offset) * 0.35;
      w.body.scale.y = at.walking ? 1 : 1 + Math.sin(t * 1.8) * 0.01;
    }
    this.daisFlames.forEach((f, i) => {
      const t = this.clock * 7 + i * 2.1;
      f.scale.set(1 + Math.sin(t * 1.3) * 0.08, 1 + Math.sin(t) * 0.14 + Math.sin(t * 2.7) * 0.06, 1 + Math.cos(t * 1.1) * 0.08);
    });
    for (const f of this.flickers) {
      const t = this.clock * 9 + f.seed;
      f.light.intensity = f.base * (1 + f.amount * (Math.sin(t) * 0.5 + Math.sin(t * 2.3 + 1.7) * 0.3 + Math.sin(t * 5.1) * 0.2));
    }
    const cam = tuning.camera;
    for (const [id, t] of this.trees) {
      const target = occluders.has(id) ? cam.occluderOpacity : 1;
      t.opacity += (target - t.opacity) * (1 - Math.exp(-cam.occluderFadeRate * dt));
      for (const m of t.mats) {
        m.opacity = t.opacity;
        m.transparent = t.opacity < 0.99;
        m.depthWrite = t.opacity >= 0.99;
      }
    }
  }

  private buildGround(h: number, buildings: Building[], well: { x: number; z: number }): void {
    const size = 140;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(size, size), standard(grassTextures(size, size), 1.2, 0.95));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.group.add(grass);

    const earth = (w: number, d: number, y: number) => {
      const m = standard(earthTextures(w, d), 1.4, 0.95);
      m.polygonOffset = true;
      m.polygonOffsetFactor = -1 - y * 100;
      return m;
    };
    // The square round the well.
    const square = new THREE.Mesh(new THREE.CircleGeometry(8.5, 40), earth(17, 17, 0.01));
    square.rotation.x = -Math.PI / 2;
    square.position.set(well.x, 0.01, well.z);
    square.receiveShadow = true;
    this.group.add(square);
    // A path from the square to each door, and one south to where the party arrives.
    const path = (x0: number, z0: number, x1: number, z1: number, width: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, len), earth(width, len, 0.012));
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.atan2(x1 - x0, z1 - z0);
      mesh.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };
    for (const b of buildings) {
      const out = { x: Math.sin(b.door.facingYawDeg * DEG), z: Math.cos(b.door.facingYawDeg * DEG) };
      path(well.x, well.z, b.door.x + out.x * 1.5, b.door.z + out.z * 1.5, b.id === 'shrine' ? 5 : 2.6);
    }
    path(well.x, well.z, 0, h - 1, 3.2);
  }

  /** A fence of sharpened stakes round the square, with a rail along it. */
  private buildPalisade(h: number, height: number): void {
    const spacing = 0.36;
    const perSide = Math.ceil((h * 2) / spacing);
    const count = perSide * 4;
    const rand = rng(77);
    const wood = standard(plankTextures(1, 3), 1.2);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.19, 1, 7), wood, count);
    const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 0.4, 7), wood, count);
    const m = new THREE.Matrix4();
    let i = 0;
    const r = h + 0.2;
    for (let side = 0; side < 4; side++) {
      for (let k = 0; k < perSide; k++) {
        const u = -h + (k + 0.5) * spacing;
        const [x, z] = side === 0 ? [u, -r] : side === 1 ? [u, r] : side === 2 ? [-r, u] : [r, u];
        const ph = height + (rand() - 0.5) * 0.35;
        m.compose(new THREE.Vector3(x, ph / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6), new THREE.Vector3(1, ph, 1));
        posts.setMatrixAt(i, m);
        m.makeTranslation(x, ph + 0.2, z);
        tips.setMatrixAt(i, m);
        i++;
      }
    }
    for (const mesh of [posts, tips]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.palisade.push(mesh);
    }
    const rail = standard(plankTextures(8, 1), 1);
    for (const [x, z, w, d] of [
      [0, -h, h * 2, 0.12],
      [0, h, h * 2, 0.12],
      [-h, 0, 0.12, h * 2],
      [h, 0, 0.12, h * 2],
    ]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), rail);
      mesh.position.set(x, height * 0.55, z);
      mesh.castShadow = true;
      this.group.add(mesh);
      this.palisade.push(mesh);
    }
  }

  /**
   * The palisade rebuilt in stone (the look note's item 5: "the palisade rebuilt as a stone wall with a
   * gatehouse and banners"), built once on the palisade's line and hidden until every building is at IV
   * (`stoneWallUp`). A wall of fieldstone with merlons along its top, and on the south path two square towers
   * with the order's banners on their faces and shut doors between. Dressing only: the sim's wall is the same.
   */
  private buildStoneWall(h: number): void {
    const { towerX, towerSize, towerHeight, wallHeight, wallDepth } = GATEHOUSE;
    const r = h + 0.2;
    const len = h * 2 + wallDepth;
    const wall = new THREE.Group();
    const stone = standard(fieldstoneTextures(len, wallHeight), 2);
    const blocks = standard(fieldstoneTextures(towerSize * 2, towerHeight), 2);
    const add = (m: THREE.Mesh, x: number, y: number, z: number, yaw = 0) => {
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      m.castShadow = m.receiveShadow = true;
      wall.add(m);
      return m;
    };
    // The four runs, the south one in two halves either side of the gatehouse.
    add(new THREE.Mesh(new THREE.BoxGeometry(len, wallHeight, wallDepth), stone), 0, wallHeight / 2, -r);
    add(new THREE.Mesh(new THREE.BoxGeometry(wallDepth, wallHeight, len), stone), -r, wallHeight / 2, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(wallDepth, wallHeight, len), stone), r, wallHeight / 2, 0);
    const half = r + wallDepth / 2 - towerX;
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(half, wallHeight, wallDepth), stone), s * (towerX + half / 2), wallHeight / 2, r);
    // Merlons along every run's top, one a stride, gaps left where the towers stand.
    const stride = 1.1;
    const spots: [number, number][] = [];
    for (let u = -h; u <= h; u += stride) {
      spots.push([u, -r], [-r, u], [r, u]);
      if (Math.abs(u) > towerX + towerSize / 2) spots.push([u, r]);
    }
    const merlons = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.4, wallDepth), stone, spots.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    spots.forEach(([x, z], i) => {
      q.setFromAxisAngle(up, Math.abs(z) === r ? 0 : Math.PI / 2);
      m.compose(new THREE.Vector3(x, wallHeight + 0.2, z), q, new THREE.Vector3(1, 1, 1));
      merlons.setMatrixAt(i, m);
    });
    merlons.castShadow = true;
    // The gatehouse: a tower either side, a lintel of stone over the doors, the doors shut.
    for (const s of [-1, 1]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(towerSize, towerHeight, towerSize), blocks), s * towerX, towerHeight / 2, r);
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), blocks), s * towerX + cx * (towerSize / 2 - 0.22), towerHeight + 0.22, r + cz * (towerSize / 2 - 0.22));
      }
    }
    const gap = towerX * 2 - towerSize;
    add(new THREE.Mesh(new THREE.BoxGeometry(gap, 0.9, wallDepth + 0.2), blocks), 0, towerHeight - 0.9, r);
    const plank = standard(plankTextures(2, 2), 1);
    const doorH = towerHeight - 1.35;
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(gap / 2 - 0.02, doorH, 0.18), plank), (s * gap) / 4, doorH / 2, r + 0.05);
    for (const y of [0.7, doorH - 0.6]) add(new THREE.Mesh(new THREE.BoxGeometry(gap, 0.1, 0.06), IRON()), 0, y, r - 0.07);
    // The order's banners on the towers' faces to the square.
    const cloth = new THREE.MeshStandardMaterial({ map: capeTexture(0x4a2d78, 'star', 0xe8c868), alphaTest: 0.5, roughness: 0.92, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const z = r - towerSize / 2 - 0.03;
      add(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2).translate(0, -1.1, 0), cloth), s * towerX, towerHeight - 0.4, z, Math.PI).castShadow = false;
      add(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.06), IRON()), s * towerX, towerHeight - 0.38, z);
    }
    mergeRigidParts(wall, new Set());
    wall.add(merlons);
    wall.visible = false;
    this.group.add(wall);
    this.stoneWall = wall;
  }

  /**
   * The village's still meshes joined a material at a time (the look note's item 5: "the village's static
   * props merged", to pay for the crowd). Only the loose meshes straight under the village's group are
   * taken: groups (buildings, figures, the furniture by tier) keep their own parts, and anything shown,
   * hidden or moved on its own (the palisade, the interiors' shells, the fountain's water, a building's
   * tier marks) is left as it is. The square's and the interiors' are joined apart, so a join never spans
   * the square and a room far off it and the camera still culls each.
   */
  private mergeStill(h: number): void {
    const keep = new Set<THREE.Object3D>([...this.palisade, ...this.shells.map((s) => s.mesh), ...this.jets]);
    for (const m of this.tierMarks.values()) {
      for (const o of [...m.flags, ...m.low, ...m.high, m.sign, m.body]) keep.add(o);
      if (m.plot) keep.add(m.plot);
    }
    joinLoose(this.group, keep, (o) => Math.abs(o.position.x) < h + 2 && Math.abs(o.position.z) < h + 2);
  }

  /** Every building at IV: the stone wall stands and the palisade's posts go. */
  private showWall(): void {
    if (!this.stoneWall) return;
    const up = stoneWallUp([...this.tierMarks.values()].map((m) => m.tier));
    this.stoneWall.visible = up;
    for (const o of this.palisade) o.visible = !up;
  }

  private buildBuilding(b: Building): void {
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    const shrine = b.id === 'shrine';
    // The Storehouse sits squat on a tall stone footing, a strongroom from its first build.
    const plinth = shrine ? b.height : b.id === 'storehouse' ? 1.5 : 0.7;
    const look = { low: [] as THREE.Object3D[], high: [] as THREE.Object3D[] };
    // Everything of the building but its scaffold, hidden while it is an empty plot (Michael, 31 Oct, A).
    const body = new THREE.Group();
    this.group.add(body);

    const stone = new THREE.Mesh(new THREE.BoxGeometry(w, plinth, d), standard(fieldstoneTextures(Math.max(w, d), plinth), 2));
    stone.position.set(cx, plinth / 2, cz);
    stone.castShadow = stone.receiveShadow = true;
    body.add(stone);
    if (!shrine) {
      const upper = b.height - plinth;
      const walls = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, upper, d - 0.1), standard(timberTextures(Math.max(w, d), upper), 1.5, 0.85));
      walls.position.set(cx, plinth + upper / 2, cz);
      walls.castShadow = walls.receiveShadow = true;
      body.add(walls);
      // Tier III's step (Michael, 1 Nov, A): the timber gives way to dressed stone, all of the
      // Storehouse's walls and the Tavern's ground floor.
      const hi = buildingLook(b.id, tuning.village.maxTier);
      if (hi.stone || hi.stoneBase) {
        const sh = hi.stone ? upper : Math.min(upper, 2.2);
        const stoneWalls = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, sh, d - 0.06), standard(fieldstoneTextures(Math.max(w, d), sh), 2));
        stoneWalls.material.color.setHex(0xd8d2c6);
        stoneWalls.position.set(cx, plinth + sh / 2, cz);
        stoneWalls.castShadow = stoneWalls.receiveShadow = true;
        body.add(stoneWalls);
        look.high.push(stoneWalls);
        if (hi.stone) look.low.push(walls);
        // Pale quoins up each corner, so the step reads from across the square.
        const quoin = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.85 });
        for (const qx of [b.minX, b.maxX])
          for (const qz of [b.minZ, b.maxZ]) {
            const q = new THREE.Mesh(new THREE.BoxGeometry(0.5, plinth + sh, 0.5), quoin);
            q.position.set(qx, (plinth + sh) / 2, qz);
            q.castShadow = true;
            body.add(q);
            look.high.push(q);
          }
      }
    }

    // A pitched roof, its ridge along the longer side, overhanging the walls.
    const alongX = w >= d;
    const span = (alongX ? d : w) + 0.9;
    const length = (alongX ? w : d) + 0.9;
    const rise = span * (shrine ? 0.32 : 0.42);
    const shape = new THREE.Shape([new THREE.Vector2(-span / 2, 0), new THREE.Vector2(span / 2, 0), new THREE.Vector2(0, rise)]);
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
    roofGeo.translate(0, 0, -length / 2);
    const colour: Record<Building['id'], [number, number, number]> = {
      shrine: [92, 96, 118],
      store: [150, 70, 48],
      storehouse: [120, 92, 64],
      tavern: [140, 60, 42],
      alchemist: [62, 104, 82],
    };
    const roof = new THREE.Mesh(roofGeo, standard(roofTextures(length, span, colour[b.id], b.id.length * 13 + 7), 1.6, 0.8));
    roof.position.set(cx, b.height, cz);
    if (alongX) roof.rotation.y = Math.PI / 2;
    roof.castShadow = roof.receiveShadow = true;
    body.add(roof);

    // The door: planks in a dark frame, standing a little proud of the face it is on.
    const face = b.door.facingYawDeg * DEG;
    const out = new THREE.Vector3(Math.sin(face), 0, Math.cos(face));
    const doorW = shrine ? 2.2 : 1.3;
    const doorH = shrine ? 3.2 : 2.3;
    const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.12), standard(plankTextures(doorW, doorH), 1.2));
    door.position.set(b.door.x, doorH / 2, b.door.z).addScaledVector(out, 0.05);
    door.rotation.y = face;
    door.castShadow = true;
    body.add(door);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, 0.22, 0.2), frameMat);
    frame.position.set(b.door.x, doorH + 0.1, b.door.z).addScaledVector(out, 0.06);
    frame.rotation.y = face;
    body.add(frame);

    // A painted sign over the door with the building's name.
    const side = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: signTexture(b.name), roughness: 0.8 }));
    sign.position.set(b.door.x, doorH + 0.75, b.door.z).addScaledVector(out, 0.08);
    sign.rotation.y = face;
    body.add(sign);
    if (!shrine) this.buildTrade(b, body, look, { cx, cz, alongX, span, length, rise, out, side, face, doorW, doorH });
    const hanging = tuning.look.hangingSigns ? this.hangSign(b, body, out, side, face, doorW, doorH) : null;
    this.tierMarks.set(b.id, { flags: this.buildPennants(b, cx, cz, alongX, length, rise, colour[b.id]), sign, hanging, fill: [], name: b.name, tier: 1, wanted: 1, body, plot: shrine ? null : this.buildPlot(b), ...look });
    for (const o of look.high) o.visible = false;
    this.buildScaffold(b);

    if (shrine) this.buildShrineFront(b, out, side);
  }

  /**
   * A building's inside (Michael, 28 Oct: each matching its use, each its own). Walls and floor in the
   * building's own materials and light, its furniture (the colliders) drawn as what it is, then its
   * dressing. Walls fade like a dungeon's (registered by their collider ids), and a dark shell hides
   * the sky and the woods. Firelight flickers (update).
   */
  private buildInterior(r: InteriorDef): void {
    const cx = (r.minX + r.maxX) / 2;
    const cz = (r.minZ + r.maxZ) / 2;
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const H = 4;
    const t = 0.4;
    const style = INTERIOR_STYLE[r.building];
    const shell = new THREE.Mesh(new THREE.BoxGeometry(w + 30, 24, d + 30), new THREE.MeshBasicMaterial({ color: 0x06040a, side: THREE.BackSide, fog: false }));
    shell.position.set(cx, 8, cz);
    shell.visible = false;
    this.group.add(shell);
    this.shells.push({ mesh: shell, box: new THREE.Box3().setFromObject(shell) });

    const floorTex = style.floor === 'stone' ? fieldstoneTextures(w, d) : plankTextures(w, d);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w + 2 * t, d + 2 * t).rotateX(-Math.PI / 2), standard(floorTex, 1.2));
    floor.material.color.setHex(style.floorTint);
    floor.position.set(cx, 0.01, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    const wallTex = style.walls === 'stone' ? fieldstoneTextures(6, H) : style.walls === 'timber' ? timberTextures(6, H) : plankTextures(6, H);
    const wallMat = standard(wallTex, 1.6);
    wallMat.color.setHex(style.wallTint);
    const half = r.doorWidth / 2;
    const walls: [string, number, number, number, number][] = [
      ['wall-n', r.minX - t, r.maxX + t, r.minZ - t, r.minZ],
      ['wall-w', r.minX - t, r.minX, r.minZ, r.maxZ],
      ['wall-e', r.maxX, r.maxX + t, r.minZ, r.maxZ],
      ['wall-sw', r.minX - t, r.doorX - half, r.maxZ, r.maxZ + t],
      ['wall-se', r.doorX + half, r.maxX + t, r.maxZ, r.maxZ + t],
    ];
    for (const [id, x0, x1, z0, z1] of walls) {
      const mat = wallMat.clone();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), mat);
      mesh.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2);
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      this.trees.set(`interior-${r.building}-${id}`, { mats: [mat], opacity: 1 });
    }
    // The way out: a timber frame and the square's daylight beyond it.
    const timber = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 });
    for (const s of [-1, 1]) this.add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 3, 0.5), timber), r.doorX + s * (half + 0.12), 1.5, r.maxZ + t / 2);
    this.add(new THREE.Mesh(new THREE.BoxGeometry(r.doorWidth + 0.5, 0.3, 0.5), timber), r.doorX, 3, r.maxZ + t / 2);
    const day = new THREE.Mesh(new THREE.PlaneGeometry(r.doorWidth, 2.85), new THREE.MeshBasicMaterial({ color: 0xffe2a8, fog: false }));
    day.rotation.y = Math.PI;
    this.add(day, r.doorX, 1.43, r.maxZ + t + 0.02);

    for (const f of r.furniture) {
      if (CUSTOM_FURNITURE.has(f.id)) continue;
      const mat = f.id === 'vault' ? IRON() : f.id === 'hearth' ? standard(fieldstoneTextures(2, 2), 2) : standard(plankTextures(2, 1), 1);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(f.maxX - f.minX, f.height, f.maxZ - f.minZ), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      this.add(mesh, (f.minX + f.maxX) / 2, f.height / 2, (f.minZ + f.maxZ) / 2);
    }
    const byId = (id: string) => r.furniture.find((f) => f.id === id)!;
    if (r.building === 'shrine') this.buildShrineInside(r, cx, byId);
    if (r.building === 'store') this.buildStoreInside(byId);
    if (r.building === 'storehouse') this.buildStorehouseInside(r, byId);
    if (r.building === 'tavern') this.buildTavernInside(r, byId);
  }

  /** Put a mesh at a place in the group. */
  private add<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
    o.position.set(x, y, z);
    this.group.add(o);
    return o;
  }

  /** A point light; flickering ones (candles, a hearth) wobble in update. */
  private light(colour: number, intensity: number, distance: number, x: number, y: number, z: number, flicker = 0): void {
    const l = new THREE.PointLight(colour, intensity, distance, 1.5);
    this.add(l, x, y, z);
    if (flicker > 0) this.flickers.push({ light: l, base: intensity, amount: flicker, seed: x * 3.1 + z * 1.7 });
  }

  private candle(x: number, y: number, z: number, h = 0.22): void {
    this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, h, 8), WAX()), x, y + h / 2, z);
    const f = this.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), FLAME()), x, y + h + 0.05, z);
    f.scale.y = 1.8;
  }

  /** A barrel standing up (or lying, for a keg on its rack), hooped in iron. */
  private barrel(x: number, y: number, z: number, lying = false, scale = 1): THREE.Group {
    const g = new THREE.Group();
    const staves = new THREE.Mesh(new THREE.CylinderGeometry(0.36 * scale, 0.36 * scale, 0.95 * scale, 14), new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.85 }));
    g.add(staves);
    for (const dy of [-0.32, 0.32]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.37 * scale, 0.025, 6, 18).rotateX(Math.PI / 2), IRON());
      hoop.position.y = dy * scale;
      g.add(hoop);
    }
    if (lying) g.rotation.z = Math.PI / 2;
    g.traverse((c) => (c.castShadow = true));
    return this.add(g, x, y, z);
  }

  /** Rows of coloured spines along a shelf's face toward the room. */
  private buildBooks(f: InteriorDef['furniture'][number]): void {
    const colours = [0x6a2a2a, 0x2a4a6a, 0x5a4a1a, 0x3a5a2a, 0x4a2a5a, 0x7a5a2a];
    const rand = rng(f.minX * 31 + f.minZ);
    const faceX = Math.abs(f.minX) < Math.abs(f.maxX) ? f.minX - 0.01 : f.maxX + 0.01;
    const inward = faceX === f.minX - 0.01 ? -1 : 1;
    for (const y of [0.55, 1.25, 1.95]) {
      for (let z = f.minZ + 0.2; z < f.maxZ - 0.2; ) {
        const width = 0.08 + rand() * 0.1;
        const tall = 0.35 + rand() * 0.2;
        this.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, tall, width), new THREE.MeshStandardMaterial({ color: colours[Math.floor(rand() * colours.length)], roughness: 0.8 })), faceX + inward * 0.03, y + tall / 2, z + width / 2);
        z += width + 0.01;
      }
    }
  }

  /** Wren's orb on her table, candles, a rune circle on the floor and crystals in the corners: the portal's light. */
  private buildShrineInside(r: InteriorDef, cx: number, byId: (id: string) => InteriorDef['furniture'][number]): void {
    this.buildBooks(byId('shelf-w'));
    this.buildBooks(byId('shelf-e'));
    const table = byId('wren-table');
    const tz = (table.minZ + table.maxZ) / 2;
    const top = table.height;
    this.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshStandardMaterial({ color: 0xb58aff, emissive: 0x8a5cff, emissiveIntensity: 1.3, roughness: 0.2 })), cx, top + 0.42, tz);
    this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.12, 10), BRASS()), cx, top + 0.06, tz);
    this.light(0xa070ff, 4, 9, cx, top + 0.8, tz + 0.4, 0.08);
    for (const [dx, h] of [[-1.05, 0.26], [-0.85, 0.18], [0.9, 0.3], [1.1, 0.2]] as const) this.candle(cx + dx, top, tz + 0.15, h);
    for (const s of [-1, 1]) {
      this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.8 })), cx + s * 3.6, 0.7, tz + 1.6);
      for (const dx of [-0.1, 0.1]) this.candle(cx + s * 3.6 + dx, 1.4, tz + 1.6, 0.24);
      this.light(0xffa850, 7, 9, cx + s * 3.6, 2, tz + 1.6, 0.18);
    }
    // A rune circle where a visitor stands before her.
    this.add(new THREE.Mesh(new THREE.RingGeometry(1.25, 1.35, 48).rotateX(-Math.PI / 2), glowMaterial(0x9a6aff, 0.55)), cx, 0.03, tz + 2.4);
    this.add(new THREE.Mesh(new THREE.RingGeometry(0.85, 0.9, 6).rotateX(-Math.PI / 2), glowMaterial(0x9a6aff, 0.4)), cx, 0.03, tz + 2.4);
    const crystal = new THREE.MeshStandardMaterial({ color: 0xb58aff, emissive: 0x8a5cff, emissiveIntensity: 1.8, roughness: 0.3 });
    for (const x of [r.minX + 0.9, r.maxX - 0.9]) this.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.45), crystal), x, 0.8, r.minZ + 0.9).scale.y = 1.8;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(2, r.maxZ - tz - 1.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a1f5a, roughness: 1 }));
    rug.receiveShadow = true;
    this.add(rug, cx, 0.02, (r.maxZ + tz + 1.2) / 2);
  }

  /**
   * Aldous's shop: a counter with scales and a till, shelves behind it of jars, bottles and boxed
   * goods, a rack of arms on the east wall, barrels and sacks by the west, lanterns hung low.
   */
  private buildStoreInside(byId: (id: string) => InteriorDef['furniture'][number]): void {
    const counter = byId('counter');
    const ccx = (counter.minX + counter.maxX) / 2;
    const ccz = (counter.minZ + counter.maxZ) / 2;
    const top = counter.height;
    // The counter's top, darker, and on it the scales and a stack of coin.
    this.add(new THREE.Mesh(new THREE.BoxGeometry(counter.maxX - counter.minX + 0.1, 0.06, counter.maxZ - counter.minZ + 0.1), new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.7 })), ccx, top + 0.03, ccz);
    this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 6), BRASS()), ccx - 1.6, top + 0.3, ccz);
    this.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.03), BRASS()), ccx - 1.6, top + 0.55, ccz);
    for (const s of [-1, 1]) this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.04, 10), BRASS()), ccx - 1.6 + s * 0.33, top + 0.38, ccz);
    for (let i = 0; i < 5; i++) this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), GOLD()), ccx + 1.4 + (i % 2) * 0.03, top + 0.07 + i * 0.022, ccz + 0.1);
    this.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.35), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.8 })), ccx + 2.2, top + 0.15, ccz);

    // Goods on the shelves behind him: three boards of jars, bottles and boxes.
    const shelf = byId('shelf-n');
    const rand = rng(77);
    const jarColours = [0x7a9a6a, 0xa87a4a, 0x6a7aa8, 0xc8b88a, 0x8a4a3a];
    for (const y of [0.7, 1.5, 2.3]) {
      this.add(new THREE.Mesh(new THREE.BoxGeometry(shelf.maxX - shelf.minX, 0.05, 0.6), new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.85 })), (shelf.minX + shelf.maxX) / 2, y, shelf.maxZ + 0.25);
      for (let x = shelf.minX + 0.3; x < shelf.maxX - 0.3; x += 0.32 + rand() * 0.2) {
        const kind = rand();
        const colour = jarColours[Math.floor(rand() * jarColours.length)];
        if (kind < 0.45) this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 10), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.4 })), x, y + 0.16, shelf.maxZ + 0.25);
        else if (kind < 0.75) {
          this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 8), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.2, transparent: true, opacity: 0.85 })), x, y + 0.18, shelf.maxZ + 0.25);
          this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a22 })), x, y + 0.38, shelf.maxZ + 0.25);
        } else this.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.3), new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.9 })), x, y + 0.14, shelf.maxZ + 0.25);
      }
    }

    // The rack of arms: swords upright, bows hung, a shield.
    const rack = byId('rack-e');
    const rx = rack.minX - 0.05;
    for (let i = 0; i < 4; i++) {
      const z = rack.minZ + 0.6 + i * 0.5;
      this.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.1, 0.09), STEEL()), rx, 1.35, z);
      this.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.3), BRASS()), rx, 0.8, z);
    }
    for (const z of [rack.minZ + 2.9, rack.minZ + 3.6]) {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x6a4a28, roughness: 0.7 }));
      bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
      this.add(bow, rx, 1.4, z);
    }
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a2a2a, roughness: 0.7 }));
    this.add(shield, rx, 1.5, rack.maxZ - 0.45);

    // Barrels and sacks by the west wall, a rug before the counter.
    const barrels = byId('barrels-w');
    for (const [x, z] of [
      [barrels.minX + 0.45, barrels.minZ + 0.45],
      [barrels.minX + 0.45, barrels.minZ + 1.3],
      [barrels.minX + 1.15, barrels.minZ + 0.85],
    ])
      this.barrel(x, 0.48, z);
    const sack = new THREE.MeshStandardMaterial({ color: 0xb8a070, roughness: 1 });
    for (const [x, z] of [
      [barrels.minX + 0.4, barrels.maxZ - 0.6],
      [barrels.minX + 1.1, barrels.maxZ - 0.4],
    ])
      this.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), sack), x, 0.3, z).scale.set(1, 0.85, 0.8);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7a3a22, roughness: 1 }));
    rug.receiveShadow = true;
    this.add(rug, ccx, 0.02, counter.maxZ + 1.6);
    // Two lanterns over the counter: warm, steady.
    for (const dx of [-2, 2]) {
      this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4), IRON()), ccx + dx, 3.4, ccz + 0.8);
      this.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshStandardMaterial({ color: 0xffd090, emissive: 0xffa040, emissiveIntensity: 1.4 })), ccx + dx, 2.9, ccz + 0.8);
      this.light(0xffc070, 8, 10, ccx + dx, 2.7, ccz + 0.8, 0.04);
    }
  }

  /**
   * Marta's storehouse: racks of crates and chests down both walls, stacks in the corners, the
   * strongroom's iron vault behind her ledger desk; cool lantern light, the one candle on her desk.
   */
  private buildStorehouseInside(r: InteriorDef, byId: (id: string) => InteriorDef['furniture'][number]): void {
    const rand = rng(53);
    const crate = (x: number, y: number, z: number, s: number) => {
      const c = this.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), standard(plankTextures(1, 1), 1)), x, y + s / 2, z);
      c.rotation.y = (rand() - 0.5) * 0.3;
      c.castShadow = c.receiveShadow = true;
    };
    for (const id of ['rack-w', 'rack-e']) {
      const rack = byId(id);
      const rx = (rack.minX + rack.maxX) / 2;
      for (const y of [0, 1, 2]) {
        this.add(new THREE.Mesh(new THREE.BoxGeometry(rack.maxX - rack.minX + 0.1, 0.06, rack.maxZ - rack.minZ), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.9 })), rx, y + 0.03, (rack.minZ + rack.maxZ) / 2);
        for (let z = rack.minZ + 0.5; z < rack.maxZ - 0.4; z += 0.9 + rand() * 0.3) {
          if (rand() < 0.75) crate(rx, y + 0.06, z, 0.55 + rand() * 0.25);
          else this.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: 0x5a2e1a, roughness: 0.8 })), rx, y + 0.3, z);
        }
      }
    }
    for (const id of ['crates-nw', 'crates-ne']) {
      const c = byId(id);
      const w = c.maxX - c.minX;
      crate(c.minX + w * 0.3, 0, c.minZ + 0.6, 1);
      crate(c.minX + w * 0.72, 0, c.minZ + 0.8, 0.9);
      if (c.height > 1.4) crate(c.minX + w * 0.4, 1, c.minZ + 0.6, 0.6);
    }
    // The vault's door: a wheel and rivets in its iron face.
    const vault = byId('vault');
    const vx = (vault.minX + vault.maxX) / 2;
    const face = vault.maxZ + 0.02;
    this.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 20), BRASS()), vx, 1.3, face);
    for (let i = 0; i < 4; i++) {
      const spoke = this.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.04, 0.04), BRASS()), vx, 1.3, face);
      spoke.rotation.z = (i * Math.PI) / 4;
    }
    for (const [dx, y] of [
      [-1.2, 0.3],
      [1.2, 0.3],
      [-1.2, 2.1],
      [1.2, 2.1],
    ])
      this.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), IRON()), vx + dx, y, face);
    // Her desk: a ledger, a quill, a candle.
    const desk = byId('desk');
    const dx = (desk.minX + desk.maxX) / 2;
    const dz = (desk.minZ + desk.maxZ) / 2;
    this.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.42), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.9 })), dx - 0.3, desk.height + 0.03, dz);
    this.add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.3), new THREE.MeshStandardMaterial({ color: 0xf0f0f0 })), dx + 0.15, desk.height + 0.06, dz).rotation.y = 0.5;
    this.candle(dx + 0.9, desk.height, dz, 0.2);
    this.light(0xffb060, 3, 5, dx + 0.9, desk.height + 0.5, dz, 0.2);
    // Lanterns on the walls: cool, a storehouse's light.
    for (const [x, z] of [
      [r.minX + 1.4, -1],
      [r.maxX - 1.4, -1],
      [(r.minX + r.maxX) / 2, r.minZ + 2.2],
    ]) {
      this.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), new THREE.MeshStandardMaterial({ color: 0xd8e8ff, emissive: 0x88a8d8, emissiveIntensity: 1.2 })), x, 2.8, z);
      this.light(0xb8d0ff, 6, 10, x, 2.6, z);
    }
  }

  /**
   * Old Fenn's tavern, the Rusted Stag (Michael's mockup): the bar with mugs and the kegs behind it,
   * a hearth burning on the west wall, tables and stools, a ring of candles overhead, the stag's
   * head over the kegs and the order's banners either side of it.
   */
  private buildTavernInside(r: InteriorDef, byId: (id: string) => InteriorDef['furniture'][number]): void {
    const cx = (r.minX + r.maxX) / 2;
    const bar = byId('bar');
    const bz = (bar.minZ + bar.maxZ) / 2;
    this.add(new THREE.Mesh(new THREE.BoxGeometry(bar.maxX - bar.minX + 0.2, 0.08, bar.maxZ - bar.minZ + 0.2), new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.5 })), cx, bar.height + 0.04, bz);
    const mug = (x: number, y: number, z: number) => {
      this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.7 })), x, y + 0.08, z);
      this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10), new THREE.MeshStandardMaterial({ color: 0xf0e8d0 })), x, y + 0.165, z);
    };
    for (const x of [-3, -2.6, 1.8, 3.1]) mug(cx + x, bar.height + 0.08, bz + 0.1);
    // Kegs on their side behind the bar, a tap each.
    const kegs = byId('kegs');
    for (let i = 0; i < 4; i++) {
      const x = kegs.minX + 0.9 + i * 1.75;
      this.barrel(x, 0.5, kegs.minZ + 0.6, true, 1.1);
      this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6).rotateX(Math.PI / 2), BRASS()), x, 0.5, kegs.maxZ + 0.08);
    }
    // The stag's head over the kegs, on a shield-shaped plaque, and a banner either side.
    const wallZ = r.minZ + 0.02;
    this.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 0.8 })), cx, 3, wallZ + 0.05);
    const hide = new THREE.MeshStandardMaterial({ color: 0x8a5a38, roughness: 0.9 });
    this.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.6), hide), cx, 2.95, wallZ + 0.4);
    this.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.4), hide), cx, 2.8, wallZ + 0.8);
    const antler = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6 });
    for (const s of [-1, 1]) {
      const a = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.9, 6), antler), cx + s * 0.35, 3.55, wallZ + 0.35);
      a.rotation.z = -s * 0.6;
      for (const k of [0.25, 0.5]) {
        const tine = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.35, 5), antler), cx + s * (0.3 + k * 0.5), 3.4 + k * 0.6, wallZ + 0.35);
        tine.rotation.z = s * 0.4;
      }
    }
    for (const s of [-1, 1]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2), new THREE.MeshStandardMaterial({ color: 0x2a3a7a, roughness: 0.9, side: THREE.DoubleSide }));
      this.add(banner, cx + s * 3, 2.6, wallZ + 0.04);
      this.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 16), new THREE.MeshBasicMaterial({ color: 0xd8b25a, side: THREE.DoubleSide })), cx + s * 3, 2.8, wallZ + 0.06);
    }
    // The hearth: a fire in its mouth, its light flickering over the room.
    const hearth = byId('hearth');
    const hz = (hearth.minZ + hearth.maxZ) / 2;
    const mouth = hearth.maxX + 0.01;
    this.add(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a0c06 })), mouth, 0.55, hz);
    const fire = new THREE.MeshBasicMaterial({ color: 0xffa030 });
    for (const [dz, h] of [
      [-0.4, 0.5],
      [0, 0.7],
      [0.4, 0.45],
    ])
      this.add(new THREE.Mesh(new THREE.ConeGeometry(0.18, h, 6), fire), mouth + 0.25, 0.12 + h / 2, hz + dz);
    for (let i = 0; i < 3; i++) this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 6).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a2010 })), mouth + 0.3, 0.1, hz + (i - 1) * 0.15).rotation.y = i * 0.5;
    this.light(0xff8a30, 12, 12, mouth + 0.8, 1, hz, 0.3);
    this.fireSources.push(new THREE.Vector3(mouth + 0.3, 0.6, hz));
    // Tables with stools and a mug or two.
    const stool = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.85 });
    for (const id of ['table-a', 'table-b', 'table-c']) {
      const tb = byId(id);
      const tx = (tb.minX + tb.maxX) / 2;
      const tz = (tb.minZ + tb.maxZ) / 2;
      for (const [sx, sz] of [
        [-1.15, 0],
        [1.15, 0],
        [0, 1.15],
      ])
        this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.5, 8), stool), tx + sx, 0.25, tz + sz);
      mug(tx - 0.3, tb.height, tz + 0.2);
      if (id !== 'table-b') this.candle(tx + 0.3, tb.height, tz - 0.2, 0.14);
    }
    // A ring of candles hung over the room.
    const ringY = 3.3;
    const ringZ = (r.minZ + r.maxZ) / 2 + 1.5;
    this.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 6, 24).rotateX(Math.PI / 2), IRON()), cx, ringY, ringZ);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.candle(cx + Math.cos(a) * 1.2, ringY, ringZ + Math.sin(a) * 1.2, 0.18);
    }
    this.light(0xffb060, 9, 14, cx, ringY - 0.3, ringZ, 0.1);
  }

  /**
   * A hanging sign beside the door (the look note's item 4): an icon a player reads without a word, a sack,
   * a mug, a chest or the ring, on a board swung out on an iron arm, with a gold stud for each tier, half-turned
   * so it reads from the square and along the street, clear of the windows and the awning.
   */
  private hangSign(
    b: Building,
    body: THREE.Group,
    out: THREE.Vector3,
    side: THREE.Vector3,
    face: number,
    doorW: number,
    doorH: number,
  ): { mat: THREE.MeshStandardMaterial; icon: SignIcon } {
    const icon = SIGN_ICONS[b.id];
    // Along the face from the door: where each front has room (the Tavern's old stag board, the
    // Storehouse's coin, past the end of the store's awning, beside the shrine's arch).
    const along = { store: 3.5, storehouse: 1.3, tavern: -doorW / 2 - 1.2, shrine: doorW / 2 + 1.1, alchemist: 1.3 }[b.id];
    const y = doorH + (b.id === 'shrine' ? 0.6 : 0.55);
    const at = (o: number, dy: number) => new THREE.Vector3(b.door.x, y + dy, b.door.z).addScaledVector(side, along).addScaledVector(out, o);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.3), IRON());
    arm.position.copy(at(0.65, 0.55));
    arm.rotation.y = face;
    const mat = new THREE.MeshStandardMaterial({ map: signTextureFor(icon, 1), roughness: 0.8, side: THREE.DoubleSide });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), mat);
    board.position.copy(at(0.85, 0));
    // Half-turned to the square: edge-on it is lost to anyone walking up to the door, and the camera mostly
    // looks at a front from the square.
    board.rotation.y = face + Math.PI / 4;
    for (const c of [-1, 1]) {
      const chain = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.1, 0.025), IRON());
      chain.position.copy(at(0.85, 0.58)).addScaledVector(side, c * 0.39).addScaledVector(out, -c * 0.39);
      body.add(chain);
    }
    arm.castShadow = board.castShadow = true;
    body.add(arm, board);
    return { mat, icon };
  }

  /**
   * Each building dressed for its trade (Michael, 1 Nov, A): the Storehouse an iron-banded door, barred
   * windows and a coin sign; the General Store an awning over a shopfront with its goods out front; the
   * Tavern a hanging sign and a chimney. Tier III's step adds rooms upstairs (dormers) and chimneys, as
   * buildingLook says; the parts of each look go in `look`, low before the step and high after it.
   */
  private buildTrade(
    b: Building,
    body: THREE.Group,
    look: { low: THREE.Object3D[]; high: THREE.Object3D[] },
    f: { cx: number; cz: number; alongX: boolean; span: number; length: number; rise: number; out: THREE.Vector3; side: THREE.Vector3; face: number; doorW: number; doorH: number },
  ): void {
    const { out, side, face, doorW, doorH } = f;
    // A point on the door's face: `a` along it, `y` up, `o` out from it.
    const at = (a: number, y: number, o: number) => new THREE.Vector3(b.door.x, y, b.door.z).addScaledVector(side, a).addScaledVector(out, o);
    const put = (mesh: THREE.Object3D, p: THREE.Vector3, list?: THREE.Object3D[]) => {
      mesh.position.copy(p);
      mesh.rotation.y = face;
      mesh.castShadow = true;
      body.add(mesh);
      list?.push(mesh);
      return mesh;
    };
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x2a2a30, emissive: 0xffb860, emissiveIntensity: tuning.villageLook.windowGlow, roughness: 0.4 });
    this.windows.push(glass);
    const pane = (a: number, y: number, bars: boolean) => {
      put(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.06), glass), at(a, y, 0.04));
      put(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.16), wood), at(a, y - 0.46, 0.08));
      if (bars) for (const k of [-0.25, 0, 0.25]) put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), IRON()), at(a + k, y, 0.1));
    };

    if (b.id === 'storehouse') {
      // Iron bands across the door and studs down its middle: what is kept here stays kept.
      for (const y of [0.45, 1.15, 1.85]) put(new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.04, 0.1, 0.06), IRON()), at(0, y, 0.12));
      pane(-2.2, 2.4, true);
      pane(2.2, 2.4, true);
      // A coin on a bracket beside the door, gold enough to read across the square (the chest's hanging sign, look 4, in its place).
      if (!tuning.look.hangingSigns) {
        put(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.0), IRON()), at(1.3, 3.3, 0.5));
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 20).rotateX(Math.PI / 2), GOLD());
        put(coin, at(1.3, 2.75, 0.85)).rotation.y = face + Math.PI / 2;
      }
    } else if (b.id === 'store') {
      // A striped awning over the shopfront, its windows either side of the door, goods out front.
      const awning = new THREE.Mesh(new THREE.BoxGeometry(f.length - 1.6, 0.08, 1.6), new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.8 }));
      awning.rotation.x = 0.32;
      const g = new THREE.Group();
      g.add(awning);
      put(g, at(0, doorH + 0.25, 0.8));
      for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, doorH + 0.1, 6), wood), at(s * (f.length / 2 - 1.1), (doorH + 0.1) / 2, 1.5));
      pane(-2.1, 1.6, false);
      pane(2.1, 1.6, false);
      const plank = standard(plankTextures(1, 1), 1);
      put(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.6), plank), at(-2.1, 0.4, 0.75));
      put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), plank), at(-1.9, 1.05, 0.75)).rotation.y = face + 0.3;
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.9, 10), plank), at(2.2, 0.45, 0.75));
    } else if (b.id === 'tavern') {
      // An inn's hanging sign on an iron arm, swung out over the street (the mug's, look 4, in its place).
      if (!tuning.look.hangingSigns) {
        put(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), IRON()), at(-doorW / 2 - 1.2, 3.4, 0.7));
        const board = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ map: innSignTexture(), roughness: 0.8, side: THREE.DoubleSide }));
        put(board, at(-doorW / 2 - 1.2, 2.85, 1.2)).rotation.y = face + Math.PI / 2;
      }
      pane(-3.1, 1.7, false);
      pane(2.2, 1.7, false);
    }

    // Chimneys and dormers: what tier III adds, or the Tavern's first chimney from the start.
    const lo = buildingLook(b.id, 1);
    const hi = buildingLook(b.id, tuning.village.maxTier);
    const ridge = (along: number, across: number, y: number) =>
      new THREE.Vector3(f.cx + (f.alongX ? along : across), y, f.cz + (f.alongX ? across : along));
    const stoneMat = standard(fieldstoneTextures(1, 2), 2);
    for (let i = 0; i < hi.chimneys; i++) {
      const along = (i === 0 ? 1 : -1) * (f.length / 2 - 1.4);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, f.rise + 1.4, 0.8), stoneMat);
      c.position.copy(ridge(along, f.span * 0.12, b.height + (f.rise + 1.4) / 2));
      c.castShadow = true;
      body.add(c);
      if (i >= lo.chimneys) look.high.push(c);
    }
    if (hi.dormers) {
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x6a3a2a, roughness: 0.85 });
      const wall = new THREE.MeshStandardMaterial({ color: 0xe0d0b0, roughness: 0.9 });
      const tri = new THREE.Shape([new THREE.Vector2(-0.7, 0), new THREE.Vector2(0.7, 0), new THREE.Vector2(0, 0.55)]);
      const cap = new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: false }).translate(0, 0, -0.7);
      for (const across of [-1, 1])
        for (const along of [-0.25, 0.25]) {
          // Each sits on a slope, half way up it, looking out over the eave.
          const g = new THREE.Group();
          const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), wall);
          box.position.y = 0.6;
          const top = new THREE.Mesh(cap, roofMat);
          top.position.y = 1.2;
          const lit = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.55), glass);
          lit.position.set(0, 0.7, 0.61);
          g.add(box, top, lit);
          // Its foot a little under the slope, so no gap shows beneath its window.
          g.position.copy(ridge(along * f.length, across * f.span * 0.3, b.height + f.rise * 0.2));
          // Facing straight down its slope.
          g.rotation.y = f.alongX ? (across > 0 ? 0 : Math.PI) : across > 0 ? Math.PI / 2 : -Math.PI / 2;
          g.traverse((o) => (o.castShadow = true));
          body.add(g);
          look.high.push(g);
        }
    }
  }

  /** A row of pennants along the roof's ridge, one a tier; the top tier's is gold. */
  private buildPennants(b: Building, cx: number, cz: number, alongX: boolean, length: number, rise: number, rgb: [number, number, number]): THREE.Object3D[] {
    // Big enough to count from across the square: a 2 m pole and a metre of cloth.
    const pole = new THREE.CylinderGeometry(0.07, 0.07, 2, 6).translate(0, 1, 0);
    const cloth = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.95, 0), new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(1.1, 1.62, 0)]);
    cloth.computeVertexNormals();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 });
    const tint = new THREE.Color(`rgb(${Math.min(255, rgb[0] + 70)}, ${Math.min(255, rgb[1] + 60)}, ${Math.min(255, rgb[2] + 50)})`);
    const max = tuning.village.maxTier;
    const flags: THREE.Object3D[] = [];
    for (let i = 0; i < max; i++) {
      const top = i === max - 1;
      const mat = new THREE.MeshStandardMaterial({ color: top ? 0xf3c54a : tint, emissive: top ? 0x6a4a10 : 0x000000, roughness: 0.7, side: THREE.DoubleSide });
      const flag = new THREE.Group();
      flag.add(new THREE.Mesh(pole, poleMat), new THREE.Mesh(cloth, mat));
      // Spread along the ridge, the first at the middle and the rest out to either end.
      const along = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * Math.min(1.8, (length - 1.5) / Math.max(1, max));
      flag.position.set(cx + (alongX ? along : 0), b.height + rise - 0.05, cz + (alongX ? 0 : along));
      flag.rotation.y = alongX ? 0 : Math.PI / 2;
      flag.visible = i === 0;
      this.group.add(flag);
      flags.push(flag);
    }
    return flags;
  }

  /** Who is with the party (P10): their figure leaves the tavern's row. */
  setHired(kits: ReadonlySet<HenchKit>): void {
    for (const h of this.hires) {
      const away = kits.has(h.kit);
      h.view.root.visible = !away;
      h.view.effects.visible = !away;
    }
  }

  /**
   * Show each building's tier (P4): its pennants and the numeral on its sign. A building whose ceremony
   * is still raising its scaffold keeps the tier it had until the reveal.
   */
  /** The Hearthgate's seals on the skyline (towns 8), as the player's own save lights them. */
  setSeals(lights: Parameters<Skyline['setSeals']>[0]): void {
    this.skyline?.setSeals(lights);
  }

  setTiers(tiers: Partial<Record<Building['id'], number>>): void {
    for (const [id, m] of this.tierMarks) {
      m.wanted = tiers[id] ?? 1;
      const rite = this.rite;
      this.showTier(m, rite && !rite.revealed && rite.id === id ? Math.min(m.wanted, rite.tier - 1) : m.wanted);
    }
  }

  private showTier(m: TierMarks, tier: number): void {
    if (tier === m.tier) return;
    m.tier = tier;
    m.body.visible = tier >= 1;
    if (m.plot) m.plot.visible = tier < 1;
    // The keeper waits on the plot until it is built, then keeps the counter inside.
    for (const v of this.villagers) {
      if (v.def.building !== this.idOf(m)) continue;
      const at = this.keeperSpot(v.def);
      v.state.x = at.x;
      v.state.z = at.z;
    }
    m.flags.forEach((f, i) => (f.visible = i < tier));
    for (const f of m.fill) f.obj.visible = tier >= f.tier;
    const up = tier >= tuning.villageLook.stepTier;
    for (const o of m.low) o.visible = !up;
    for (const o of m.high) o.visible = up;
    m.sign.material.map?.dispose();
    // With the hanging signs (look 4) the tier is their studs, and the board over the door is the name alone.
    m.sign.material.map = signTexture(tier > 1 && !m.hanging ? `${m.name} ${ROMAN[tier] ?? tier}` : m.name);
    m.sign.material.needsUpdate = true;
    if (m.hanging) {
      m.hanging.mat.map?.dispose();
      m.hanging.mat.map = signTextureFor(m.hanging.icon, tier);
      m.hanging.mat.needsUpdate = true;
    }
    this.showWall();
  }

  /**
   * A building goes up a tier (the upgrade ceremony; Michael, 30 Oct, A): scaffolding climbs its walls,
   * dust rises while the work goes on, the new pennant and sign appear, and the scaffold comes down.
   * The room's village message may come before or after the `upgraded` that starts this, so the old
   * tier is put back on show until the reveal either way.
   */
  ceremony(id: Building['id'], tier: number, seconds: number): void {
    this.endCeremony();
    const m = this.tierMarks.get(id);
    if (!m || seconds <= 0) return;
    m.wanted = Math.max(m.wanted, tier);
    this.showTier(m, Math.min(m.tier, tier - 1));
    this.rite = { id, t: 0, dur: seconds, tier, revealed: false, puff: 0 };
  }

  /** Cut the ceremony short (a key pressed, the village left): the building stands at its new tier at once. */
  endCeremony(): void {
    const rite = this.rite;
    if (!rite) return;
    if (!rite.revealed) this.reveal(rite);
    this.rite = null;
    const s = this.scaffolds.get(rite.id);
    if (s) s.root.visible = false;
    for (const d of this.dust) d.sprite.visible = false;
    if (this.pop) this.pop.flag.scale.setScalar(1);
    this.pop = null;
  }

  get ceremonyRunning(): boolean {
    return this.rite !== null;
  }

  /** The shot the ceremony is watched from: out from the building's door and a little aside, looking up at it. */
  ceremonyShot(id: Building['id']): { from: THREE.Vector3; at: THREE.Vector3 } | null {
    const b = this.scaffolds.get(id)?.building;
    if (!b) return null;
    const face = b.door.facingYawDeg * DEG;
    const out = new THREE.Vector3(Math.sin(face), 0, Math.cos(face));
    const side = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
    const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
    const at = new THREE.Vector3((b.minX + b.maxX) / 2, b.height * 0.75, (b.minZ + b.maxZ) / 2);
    const from = new THREE.Vector3(b.door.x, b.height * 0.9 + 1.5, b.door.z).addScaledVector(out, size * 0.9 + 4).addScaledVector(side, size * 0.35);
    return { from, at };
  }

  private reveal(rite: NonNullable<VillageView['rite']>): void {
    rite.revealed = true;
    const m = this.tierMarks.get(rite.id);
    if (!m) return;
    this.showTier(m, m.wanted);
    const flag = m.flags[m.tier - 1];
    if (flag) {
      flag.scale.setScalar(0.01);
      this.pop = { flag, t: 0 };
    }
  }

  /** Poles at the corners and every few metres along each wall, a little out from it, with planks between at two heights. */
  private buildScaffold(b: Building): void {
    const root = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.95 });
    const height = b.height + 0.8;
    const pole = new THREE.CylinderGeometry(0.06, 0.07, height, 5).translate(0, height / 2, 0);
    const off = 0.55;
    const x0 = b.minX - off;
    const x1 = b.maxX + off;
    const z0 = b.minZ - off;
    const z1 = b.maxZ + off;
    const edges: [number, number, number, number][] = [
      [x0, z0, x1, z0],
      [x1, z0, x1, z1],
      [x1, z1, x0, z1],
      [x0, z1, x0, z0],
    ];
    for (const [ax, az, bx, bz] of edges) {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / 2.4));
      for (let i = 0; i < n; i++) {
        const mesh = new THREE.Mesh(pole, wood);
        mesh.position.set(ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n);
        mesh.castShadow = true;
        root.add(mesh);
      }
      for (const y of [height * 0.45, height * 0.9]) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.32), wood);
        plank.position.set((ax + bx) / 2, y, (az + bz) / 2);
        plank.rotation.y = -Math.atan2(bz - az, bx - ax);
        plank.castShadow = true;
        root.add(plank);
      }
    }
    root.visible = false;
    this.group.add(root);
    this.scaffolds.set(b.id, { root, building: b });
  }

  private buildDust(): void {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(214, 196, 168, 0.9)');
    grad.addColorStop(1, 'rgba(214, 196, 168, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 32; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
      sprite.visible = false;
      this.group.add(sprite);
      this.dust.push({ sprite, age: 0, life: 1, vy: 0, size: 1 });
    }
  }

  /** One puff at the foot of a wall (or, at the reveal, anywhere up its face). */
  private puff(b: Building, high: boolean): void {
    const d = this.dust.find((p) => !p.sprite.visible);
    if (!d) return;
    const along = Math.random();
    const edge = Math.floor(Math.random() * 4);
    const x = edge < 2 ? b.minX + (b.maxX - b.minX) * along : edge === 2 ? b.minX - 0.4 : b.maxX + 0.4;
    const z = edge >= 2 ? b.minZ + (b.maxZ - b.minZ) * along : edge === 0 ? b.minZ - 0.4 : b.maxZ + 0.4;
    d.sprite.position.set(x, high ? Math.random() * b.height : 0.3, z);
    d.sprite.visible = true;
    d.age = 0;
    d.life = 1.1 + Math.random() * 0.8;
    d.vy = 0.6 + Math.random() * 0.8;
    d.size = 1.2 + Math.random() * 1.2;
  }

  private stepCeremony(dt: number): void {
    const rite = this.rite;
    if (rite) {
      rite.t += dt;
      const p = rite.t / rite.dur;
      const s = this.scaffolds.get(rite.id)!;
      // Up over the first quarter, held while the work goes on, down after the reveal.
      const up = p < 0.25 ? p / 0.25 : p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.28);
      s.root.visible = up > 0.01;
      s.root.scale.set(1, Math.max(0.01, up * up * (3 - 2 * up)), 1);
      if (p > 0.08 && p < 0.75) {
        rite.puff += dt * 14;
        for (; rite.puff >= 1; rite.puff--) this.puff(s.building, false);
      }
      if (!rite.revealed && p >= 0.6) {
        this.reveal(rite);
        for (let i = 0; i < 12; i++) this.puff(s.building, true);
      }
      if (p >= 1) this.endCeremony();
    }
    if (this.pop) {
      this.pop.t += dt;
      // A little overshoot, so the new pennant arrives rather than fades in.
      const k = Math.min(1, this.pop.t / 0.4);
      this.pop.flag.scale.setScalar(Math.max(0.01, 1 + Math.sin(k * Math.PI) * 0.35 * (1 - k) - (1 - k) * (1 - k)));
      if (k >= 1) {
        this.pop.flag.scale.setScalar(1);
        this.pop = null;
      }
    }
    for (const d of this.dust) {
      if (!d.sprite.visible) continue;
      d.age += dt;
      const k = d.age / d.life;
      if (k >= 1) {
        d.sprite.visible = false;
        continue;
      }
      d.sprite.position.y += d.vy * (1 - k) * dt;
      d.sprite.scale.setScalar(d.size * (1 + k * 1.8));
      d.sprite.material.opacity = 0.8 * (1 - k) * Math.min(1, k * 6);
    }
  }

  /** Two standing stones with violet crystals either side of the shrine's door: the portal's light. */
  private buildShrineFront(b: Building, out: THREE.Vector3, side: THREE.Vector3): void {
    const stoneMat = standard(fieldstoneTextures(1, 4), 2);
    const crystalMat = new THREE.MeshStandardMaterial({ color: 0xb58aff, emissive: 0x8a5cff, emissiveIntensity: 2.2, roughness: 0.3 });
    for (const s of [-1, 1]) {
      const at = new THREE.Vector3(b.door.x, 0, b.door.z).addScaledVector(out, 1.2).addScaledVector(side, s * 3.2);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.6, 0.8), stoneMat);
      pillar.position.set(at.x, 1.8, at.z);
      pillar.castShadow = true;
      this.group.add(pillar);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), crystalMat);
      crystal.position.set(at.x, 3.95, at.z);
      crystal.scale.y = 1.6;
      this.group.add(crystal);
    }
  }

  /**
   * Lanterns and banners (the look note's item 4: "lanterns by each door and on posts along the path, banners
   * on the shrine and the wall"). A lantern a side of each shop door on a bracket, lanterns on posts round the
   * square's rim between its paths and down the south path, the order's violet banners either side of the
   * shrine's door and on poles where the south path meets the wall. The lanterns' glass is one material, lit
   * with the windows as the day darkens; nothing here casts a light of its own (the note's rule).
   */
  private buildLamps(h: number, buildings: Building[], well: { x: number; z: number }): void {
    const glass = new THREE.MeshStandardMaterial({ color: 0x3a3020, emissive: 0xffb860, emissiveIntensity: tuning.villageLook.windowGlow, roughness: 0.4 });
    this.windows.push(glass);
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 });
    // Built apart, then joined a material at a time: none of it moves, so it all draws in a handful of calls.
    const lamps = new THREE.Group();
    const add = (m: THREE.Mesh, x: number, y: number, z: number, yaw = 0) => {
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      m.castShadow = true;
      lamps.add(m);
      return m;
    };
    // A lantern: an iron cap and foot round a glowing pane, hung with its top at y.
    const lantern = (x: number, y: number, z: number) => {
      add(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 4), IRON()), x, y - 0.06, z, Math.PI / 4);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.24, 0.17), glass), x, y - 0.24, z).castShadow = false;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), IRON()), x, y - 0.38, z);
    };

    // By each shop's door, on brackets from the wall either side.
    for (const b of buildings) {
      if (b.id === 'shrine') continue;
      const face = b.door.facingYawDeg * DEG;
      const out = new THREE.Vector3(Math.sin(face), 0, Math.cos(face));
      const side = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
      for (const s of [-1, 1]) {
        const p = new THREE.Vector3(b.door.x, 0, b.door.z).addScaledVector(side, s * 1.0);
        const arm = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.4), IRON()), 0, 2.35, 0, face);
        arm.position.copy(p).addScaledVector(out, 0.2).setY(2.35);
        const at = p.clone().addScaledVector(out, 0.38);
        lantern(at.x, 2.33, at.z);
      }
    }

    // On posts: round the square's rim wherever no path leaves it, and down the south path, each side in turn.
    const post = (x: number, z: number, yaw: number) => {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), wood), x, 1.3, z);
      const ax = x + Math.sin(yaw) * 0.25;
      const az = z + Math.cos(yaw) * 0.25;
      add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.5), IRON()), ax, 2.55, az, yaw);
      lantern(x + Math.sin(yaw) * 0.45, 2.52, z + Math.cos(yaw) * 0.45);
    };
    for (const p of lampPosts(h, buildings, well)) post(p.x, p.z, p.yaw);

    // The order's banners: violet with the gold star, ragged at the hem (a cape's cloth).
    const cloth = new THREE.MeshStandardMaterial({ map: capeTexture(0x4a2d78, 'star', 0xe8c868), alphaTest: 0.5, roughness: 0.92, side: THREE.DoubleSide });
    const banner = (x: number, top: number, z: number, yaw: number, w: number, len: number) => {
      const card = add(new THREE.Mesh(new THREE.PlaneGeometry(w, len).translate(0, -len / 2, 0), cloth), x, top, z, yaw);
      card.castShadow = false;
      add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.15, 0.06, 0.06), IRON()), x, top + 0.02, z, yaw);
    };
    const shrine = buildings.find((b) => b.id === 'shrine');
    if (shrine) {
      const face = shrine.door.facingYawDeg * DEG;
      const out = new THREE.Vector3(Math.sin(face), 0, Math.cos(face));
      const side = new THREE.Vector3(Math.cos(face), 0, -Math.sin(face));
      for (const s of [-1, 1]) {
        const p = new THREE.Vector3(shrine.door.x, 0, shrine.door.z).addScaledVector(side, s * 1.55).addScaledVector(out, 0.07);
        banner(p.x, shrine.height - 0.25, p.z, face, 0.62, 2.1);
      }
    }
    // Where the south path meets the wall: a pole each side, a banner on each.
    for (const s of [-1, 1]) {
      const x = s * 2.8;
      const z = h - 1.6;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.6, 6), wood), x, 2.3, z);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), GOLD()), x, 4.65, z);
      banner(x, 4.4, z - 0.08, Math.PI, 0.8, 2.6);
    }
    mergeRigidParts(lamps, new Set());
    this.group.add(lamps);
  }

  /**
   * The ring on steps (the look note's item 4: "a standing stone ring on a stepped platform, braziers either
   * side, as 06; the ring itself stays where it is and the same size, so nothing in the sim changes"). A
   * round dais of fieldstone under the ring with a kerb at its edge and a lower step round it, a hand's
   * height in all, so feet on it still meet the ground the sim walks; a brazier on a plinth either side,
   * burning the portal's violet, its embers rising with the village's. Clear of the shrine's path.
   */
  private buildDais(portal: { x: number; z: number; radius: number }): void {
    const stone = standard(fieldstoneTextures(6, 6), 2);
    const kerbMat = new THREE.MeshStandardMaterial({ color: 0x8a8278, roughness: 0.85 });
    const dais = new THREE.Group();
    const r = portal.radius;
    const disc = (radius: number, height: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.04, height, 40), mat);
      m.position.set(portal.x, height / 2, portal.z);
      m.receiveShadow = true;
      dais.add(m);
    };
    disc(r + 1.0, 0.025, stone);
    disc(r + 0.35, 0.05, stone);
    const kerb = new THREE.Mesh(new THREE.TorusGeometry(r + 0.35, 0.05, 6, 48).rotateX(Math.PI / 2), kerbMat);
    kerb.position.set(portal.x, 0.05, portal.z);
    dais.add(kerb);
    for (const { x } of daisBraziers(portal)) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.8), stone);
      plinth.position.set(x, 0.175, portal.z);
      plinth.castShadow = plinth.receiveShadow = true;
      dais.add(plinth);
      const { group, flame } = buildBrazier(0x9a6cff);
      group.position.set(x, 0.35, portal.z);
      dais.add(group);
      this.daisFlames.push(flame);
      this.fireSources.push(new THREE.Vector3(x, 1.65, portal.z));
    }
    // The stone and the kerb are still: joined a material at a time. The braziers keep their own parts.
    mergeRigidParts(dais, new Set(this.daisFlames));
    this.group.add(dais);
  }

  /** A later town's strongbox (towns 5): an iron-bound chest at the collider's size, its lid gold-banded. */
  private buildStrongbox(b: NonNullable<VillageDef['strongbox']>): void {
    const box = new THREE.Group();
    box.name = 'strongbox';
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.7, roughness: 0.5 });
    const w = STRONGBOX_HALF.w * 2;
    const d = STRONGBOX_HALF.d * 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), wood);
    body.position.y = 0.3;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, w, 12, 1, false, 0, Math.PI), wood);
    lid.rotation.set(0, 0, Math.PI / 2);
    lid.position.y = 0.6;
    box.add(body, lid);
    for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, d + 0.04), iron);
      band.position.set(x, 0.31, 0);
      box.add(band);
    }
    for (const m of box.children) m.castShadow = m.receiveShadow = true;
    box.position.set(b.x, 0, b.z);
    box.rotation.y = b.yawDeg * DEG;
    this.group.add(box);
  }

  private buildWell(x: number, z: number, radius: number): void {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.05, 0.9, 20, 1, true), standard(fieldstoneTextures(radius * 6, 0.9), 2));
    ring.position.set(x, 0.45, z);
    ring.castShadow = ring.receiveShadow = true;
    (ring.material as THREE.Material).side = THREE.DoubleSide;
    this.group.add(ring);
    const water = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.9, 20), new THREE.MeshStandardMaterial({ color: 0x23404a, roughness: 0.15, metalness: 0.1 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(x, 0.55, z);
    this.group.add(water);
    const wood = standard(plankTextures(1, 2), 1);
    const roofMat = standard(roofTextures(2, 2, [120, 92, 64], 99), 1.4);
    // The roof and its posts fade when they stand between the camera and the hero (collider "well").
    this.trees.set('well', { mats: [wood, roofMat], opacity: 1 });
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), wood);
      post.position.set(x + s * radius * 0.95, 1.1, z);
      post.castShadow = true;
      this.group.add(post);
    }
    const shape = new THREE.Shape([new THREE.Vector2(-radius * 1.3, 0), new THREE.Vector2(radius * 1.3, 0), new THREE.Vector2(0, 0.8)]);
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: radius * 1.6, bevelEnabled: false });
    roofGeo.translate(0, 0, -radius * 0.8);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(x, 2.2, z);
    roof.castShadow = true;
    this.group.add(roof);
  }

  /**
   * The well becomes a fountain with a statue (the look note's item 4, as `04`): a round stone basin of water
   * on the well's own footprint (its collider is unchanged), a fluted column rising from it, and on the column
   * the Hearthgate's first warden in stone, cloaked, a sword held up; water falls from a bowl under her into
   * the basin. The statue and its column fade, as the well's roof did, when they stand between the camera and
   * the hero (collider "well").
   */
  private buildFountain(x: number, z: number, radius: number): void {
    const stone = standard(fieldstoneTextures(radius * 6, 0.7), 2);
    stone.side = THREE.DoubleSide;
    const carved = new THREE.MeshStandardMaterial({ color: 0xb8b0a2, roughness: 0.8 });
    const water = new THREE.MeshStandardMaterial({ color: 0x2e5a6a, roughness: 0.1, metalness: 0.1 });
    const falling = new THREE.MeshStandardMaterial({ color: 0x5a8898, emissive: 0x0a1a22, roughness: 0.1, transparent: true, opacity: 0.3, depthWrite: false });
    const still = new THREE.Group();
    const add = (m: THREE.Mesh, px: number, py: number, pz: number, parent: THREE.Object3D = still) => {
      m.position.set(px, py, pz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    // The basin: a low wall round the well's footprint, a rim on it, the water inside.
    add(new THREE.Mesh(new THREE.CylinderGeometry(radius * FOUNTAIN.basinTop, radius * FOUNTAIN.basinFoot, 0.6, 24, 1, true), stone), x, 0.3, z);
    add(new THREE.Mesh(new THREE.TorusGeometry(radius * FOUNTAIN.basinTop, FOUNTAIN.rimTube, 6, 28).rotateX(Math.PI / 2), carved), x, 0.6, z);
    const pool = add(new THREE.Mesh(new THREE.CircleGeometry(radius * 0.98, 24).rotateX(-Math.PI / 2), water), x, 0.45, z);
    pool.castShadow = false;
    // The column and the bowl at its head.
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.5, 10), carved), x, 0.75 + 0.45, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.18, 0.18, 14), carved), x, 1.95, z);
    // The warden on the bowl: a cloaked figure, head bowed a little, a sword held up in her right hand.
    const statue = new THREE.Group();
    statue.position.set(x, 2.04, z);
    statue.scale.setScalar(1.35);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.95, 10), carved), 0, 0.48, 0, statue);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.35, 10), carved), 0, 1.1, 0, statue);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), carved), 0, 1.38, 0.01, statue);
    const arm = add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.5, 6), carved), 0.2, 1.42, 0, statue);
    arm.rotation.z = -0.25;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.75, 0.012), carved), 0.27, 2.0, 0, statue);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.04), carved), 0.27, 1.64, 0, statue);
    const shield = add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12).rotateX(Math.PI / 2), carved), -0.2, 0.95, 0.12, statue);
    shield.rotation.y = -0.5;
    still.add(statue);
    mergeRigidParts(still, new Set());
    this.group.add(still);
    // Water over the bowl's lip into the basin: an open cone of falling water, shimmered each frame.
    const sheet = new THREE.Mesh(new THREE.CylinderGeometry(0.48, radius * 0.6, 1.45, 18, 1, true), falling);
    sheet.position.set(x, 1.86 - 1.45 / 2, z);
    sheet.renderOrder = 1;
    this.group.add(sheet);
    this.jets.push(sheet);
    // The statue and the column fade between the camera and the hero, as the well's roof did.
    this.trees.set('well', { mats: [carved], opacity: 1 });
  }

  /**
   * The village that fills as it grows (the look note's item 5): what each tier adds out on the square
   * (`SQUARE_FILL`), shown from its tier up by showTier. Each piece is built plainly and joined a material
   * at a time; dressing only, the sim never knows it.
   */
  private buildFill(): void {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3e2a1a, roughness: 0.9 });
    const canvas = new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.95, side: THREE.DoubleSide });
    const stripes = new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.85, side: THREE.DoubleSide });
    const plank = standard(plankTextures(1, 1), 1);
    const sack = new THREE.MeshStandardMaterial({ color: 0xc8a070, roughness: 0.95 });
    const goods = [0xb83a2a, 0xd8a038, 0x6a9a3a, 0xc87a3a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
    const plinthStone = standard(fieldstoneTextures(1, 1), 2);
    // The shrine's lanterns light with the windows as the day darkens, in the portal's violet.
    const violet = new THREE.MeshStandardMaterial({ color: 0x2a2038, emissive: 0x9a6cff, emissiveIntensity: tuning.villageLook.windowGlow, roughness: 0.4 });
    this.windows.push(violet);
    for (const f of fillIn({ buildings: this.buildings, well: this.well }, this.half)) {
      const m = this.tierMarks.get(f.building);
      if (!m) continue;
      const g = new THREE.Group();
      const add = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        g.add(mesh);
        return mesh;
      };
      const { w, d } = f;
      const flames = new Set<THREE.Object3D>();
      if (f.kind === 'stall' || f.kind === 'awningStall') {
        // A trestle counter with its goods heaped on it, four posts, and a canopy over: plain canvas, or the store's stripes.
        add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d * 0.7), plank), 0, 0.9, d * 0.1);
        add(new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.8, 0.06), dark), 0, 0.45, d * 0.1 + d * 0.33);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.2, 0.09), wood), (sx * w) / 2, 1.1, (sz * d) / 2);
        const canopy = add(new THREE.Mesh(new THREE.PlaneGeometry(w + 0.3, d + 0.5), f.kind === 'awningStall' ? stripes : canvas), 0, 2.25, 0.1);
        canopy.rotation.x = -Math.PI / 2 + 0.25;
        for (let i = 0; i < 6; i++) {
          const k = i % goods.length;
          const heap = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), goods[k]), -w / 2 + 0.3 + i * ((w - 0.6) / 5), 1.04, d * 0.1 + (i % 2 ? 0.1 : -0.1));
          heap.scale.y = 0.7;
        }
        if (f.kind === 'awningStall') add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.4), plank), w / 2 + 0.35, 0.2, d * 0.2);
      } else if (f.kind === 'cart') {
        // A hand cart: its bed on two wheels, the shafts down on the ground, sacks aboard.
        add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d * 0.7), plank), 0, 0.62, -d * 0.1);
        for (const sx of [-1, 1]) {
          add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, d * 0.7), wood), (sx * w) / 2, 0.82, -d * 0.1);
          const wheel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 12).rotateZ(Math.PI / 2), dark), sx * (w / 2 + 0.07), 0.48, -d * 0.15);
          wheel.receiveShadow = true;
          const shaft = add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, d * 0.55), wood), sx * (w / 2 - 0.15), 0.36, d * 0.42);
          shaft.rotation.x = 0.45;
        }
        for (let i = 0; i < 3; i++) {
          const bag = add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), sack), -0.3 + i * 0.3, 0.86, -d * 0.25 + (i % 2) * 0.45);
          bag.scale.set(1, 0.8, 1.15);
        }
      } else if (f.kind === 'table') {
        // A trestle table with a bench either side, tankards on it.
        add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.8), plank), 0, 0.76, 0);
        for (const sx of [-1, 1]) {
          add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.6), wood), sx * 0.65, 0.36, 0);
          add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.3), plank), 0, 0.45, sx * 0.75);
          for (const lx of [-0.65, 0.65]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.22), wood), lx, 0.21, sx * 0.75);
        }
        for (const [mx, mz] of [[-0.45, 0.2], [0.1, -0.22], [0.5, 0.15]]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), goods[3]), mx, 0.88, mz);
      } else if (f.kind === 'kegs') {
        // Two kegs on a rack and one stood on end.
        for (const kx of [-0.3, 0.3]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.7, 10).rotateX(Math.PI / 2), plank), kx, 0.42, 0);
        add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.5), dark), 0, 0.08, 0);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.75, 10), plank), 0.75, 0.375, 0.2);
      } else if (f.kind === 'barrels') {
        // Barrels stood together, one on another, and grain sacks slumped against them.
        for (const [bx, bz] of [[-0.45, -0.2], [0.15, -0.25], [-0.15, 0.3]]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.75, 10), plank), bx, 0.375, bz);
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.7, 10), plank), -0.15, 1.1, -0.2);
        for (const [sx, sz] of [[0.6, 0.15], [0.45, 0.45]]) {
          const bag = add(new THREE.Mesh(new THREE.SphereGeometry(0.27, 8, 6), sack), sx, 0.24, sz);
          bag.scale.set(1, 0.9, 0.8);
        }
      } else if (f.kind === 'brazier') {
        // A fire bowl on a fieldstone plinth, burning the hearth's orange; its flame sways with the ring's.
        add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.3, d * 0.8), plinthStone), 0, 0.15, 0).receiveShadow = true;
        const { group, flame } = buildBrazier(0xffa040);
        group.position.y = 0.3;
        g.add(group);
        flames.add(flame);
        this.daisFlames.push(flame);
      } else if (f.kind === 'violetLantern') {
        // A post with an iron arm out over the path and a lantern of the order's violet hung from it.
        add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), dark), 0, 1.3, 0);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.5), IRON()), 0, 2.55, 0.25);
        add(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 4), IRON()), 0, 2.46, 0.45).rotation.y = Math.PI / 4;
        add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.24, 0.17), violet), 0, 2.28, 0.45).castShadow = false;
        add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), IRON()), 0, 2.14, 0.45);
      } else {
        // Crates stacked by the cart.
        add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), plank), -0.35, 0.3, 0);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), plank), 0.35, 0.3, 0.05).rotation.y = 0.2;
        add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), plank), 0, 0.88, 0).rotation.y = -0.3;
      }
      g.position.set(f.x, 0, f.z);
      g.rotation.y = f.yaw;
      mergeRigidParts(g, flames);
      g.visible = false;
      this.group.add(g);
      m.fill.push({ tier: f.tier, obj: g });
    }
  }

  /**
   * The square's people (the look note's item 5): a cheap figure for each of `CROWD`'s beats, one mesh in the
   * shared vertex-coloured material and a blob under it, shown from its building's tier up as the furniture is.
   */
  private buildCrowd(): void {
    crowdIn({ buildings: this.buildings, well: this.well }).forEach((beat, i) => {
      const m = this.tierMarks.get(beat.building);
      if (!m) return;
      const root = new THREE.Group();
      const body = new THREE.Mesh(crowdGeometry(beat.dress), crowdMaterial());
      const blob = new THREE.Mesh(blobGeometry(), blobMaterial());
      blob.scale.setScalar(beat.dress === 'child' ? 0.35 : 0.5);
      blob.position.y = BLOB_LIFT;
      root.add(body, blob);
      root.position.set(beat.from.x, 0, beat.from.z);
      root.rotation.y = beat.yaw;
      root.visible = false;
      this.group.add(root);
      m.fill.push({ tier: beat.tier, obj: root });
      this.walkers.push({ beat, root, body, offset: i * 3.7 });
    });
  }

  /** A wood beyond the fence, so the square sits in a clearing rather than on a plate. */
  private buildWood(h: number): void {
    const rand = rng(91);
    const spots: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 90; i++) {
      const a = rand() * Math.PI * 2;
      const r = h + 4 + rand() * 22;
      spots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.9 + rand() * 0.8 });
    }
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3e28, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 1, 6), trunkMat, spots.length);
    const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), leafMat, spots.length * 2);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const greens = [0x4f7a2e, 0x5f8a34, 0x7a8f30, 0xa08a2c, 0x3f6a2a];
    spots.forEach((t, i) => {
      const th = 2.6 * t.s;
      m.compose(new THREE.Vector3(t.x, th / 2, t.z), q, new THREE.Vector3(t.s, th, t.s));
      trunks.setMatrixAt(i, m);
      for (let k = 0; k < 2; k++) {
        const r = (1.5 - k * 0.4) * t.s;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6);
        m.compose(new THREE.Vector3(t.x + (rand() - 0.5) * 0.6, th + r * (0.6 + k * 0.9), t.z + (rand() - 0.5) * 0.6), q, new THREE.Vector3(r, r * 0.9, r));
        leaves.setMatrixAt(i * 2 + k, m);
        leaves.setColorAt(i * 2 + k, new THREE.Color(greens[Math.floor(rand() * greens.length)]));
      }
    });
    for (const mesh of [trunks, leaves]) {
      mesh.castShadow = true;
      this.group.add(mesh);
    }
  }

  /** One tree inside the fence: its own materials, so it can fade when it hides the hero. */
  private buildTree(x: number, z: number, s: number, seed: number, id: string): void {
    const rand = rng(200 + seed);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3e28, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: [0x5f8a34, 0x7a8f30, 0x4f7a2e][seed % 3], roughness: 0.9, flatShading: true });
    const th = 2.8 * s;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, th, 6), trunkMat);
    trunk.position.set(x, th / 2, z);
    trunk.castShadow = true;
    this.group.add(trunk);
    for (let k = 0; k < 3; k++) {
      const r = (1.6 - k * 0.35) * s;
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), leafMat);
      leaf.position.set(x + (rand() - 0.5) * 0.9, th + r * (0.5 + k * 0.7), z + (rand() - 0.5) * 0.9);
      leaf.castShadow = true;
      this.group.add(leaf);
    }
    this.trees.set(id, { mats: [trunkMat, leafMat], opacity: 1 });
  }

  /** Barrels and crates by the store and the storehouse, a bench by the tavern. */
  private buildProps(): void {
    const wood = standard(plankTextures(1, 1), 1);
    const barrel = (x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.95, 10), wood);
      mesh.position.set(x, 0.475, z);
      mesh.castShadow = true;
      this.group.add(mesh);
    };
    const crate = (x: number, z: number, s: number, yaw: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), wood);
      mesh.position.set(x, s / 2, z);
      mesh.rotation.y = yaw;
      mesh.castShadow = true;
      this.group.add(mesh);
    };
    for (const p of propsIn({ buildings: this.buildings, well: this.well })) {
      if (p.kind === 'barrel') barrel(p.x, p.z);
      else if (p.kind === 'crate') crate(p.x, p.z, p.s, p.yaw);
      else {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, p.s), wood);
        bench.position.set(p.x, 0.225, p.z);
        bench.rotation.y = p.yaw;
        bench.castShadow = true;
        this.group.add(bench);
      }
    }
  }
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** Furniture an interior's dressing draws itself rather than as a plain box. */
const CUSTOM_FURNITURE = new Set(['barrels-w', 'kegs', 'crates-nw', 'crates-ne']);

/** Each inside in its building's own materials (Michael, 28 Oct: each matching its use, each its own). */
const INTERIOR_STYLE: Record<Building['id'], { floor: 'plank' | 'stone'; floorTint: number; walls: 'stone' | 'timber' | 'plank'; wallTint: number }> = {
  shrine: { floor: 'plank', floorTint: 0x8a7a7a, walls: 'stone', wallTint: 0x9a8aa8 },
  store: { floor: 'plank', floorTint: 0xb89a7a, walls: 'timber', wallTint: 0xe0d0b8 },
  storehouse: { floor: 'stone', floorTint: 0x8a8a90, walls: 'plank', wallTint: 0x8a7a68 },
  tavern: { floor: 'plank', floorTint: 0x9a7452, walls: 'timber', wallTint: 0xb89878 },
  alchemist: { floor: 'stone', floorTint: 0x7a8a7e, walls: 'timber', wallTint: 0xc8d0b8 },
};

// Made once each the first time an interior asks: the materials its props share.
const once = <T,>(make: () => T) => {
  let made: T | null = null;
  return () => (made ??= make());
};
const IRON = once(() => new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.5, metalness: 0.6 }));
const BRASS = once(() => new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.35, metalness: 0.7 }));
const GOLD = once(() => new THREE.MeshStandardMaterial({ color: 0xe8c050, roughness: 0.3, metalness: 0.8 }));
const STEEL = once(() => new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.8 }));
const WAX = once(() => new THREE.MeshStandardMaterial({ color: 0xeee0c8, roughness: 0.7 }));
const FLAME = once(() => new THREE.MeshBasicMaterial({ color: 0xffc060 }));

/** A sign board: the name in warm paint on dark wood, drawn small for the pixel look. */
function signTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 48;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a2416';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#1e120a';
  g.lineWidth = 4;
  g.strokeRect(2, 2, c.width - 4, c.height - 4);
  g.font = "700 22px Georgia, 'Times New Roman', serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f3d79a';
  // A long name with its tier ("General Store III") is squeezed to the board rather than cut off.
  g.fillText(text, c.width / 2, c.height / 2 + 1, c.width - 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

/** The store's awning: red and cream stripes. */
function stripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#efe2c4' : '#a8382a';
    g.fillRect(i * 8, 0, 8, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

/** The Tavern's hanging sign: a stag's head and antlers in rust on dark wood (the Rusted Stag). */
function innSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a2416';
  g.fillRect(0, 0, 48, 32);
  g.strokeStyle = '#1e120a';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 46, 30);
  g.strokeStyle = g.fillStyle = '#c0602a';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(24, 20, 5, 7, 0, 0, Math.PI * 2);
  g.fill();
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(24 + s * 4, 14);
    g.lineTo(24 + s * 12, 5);
    g.moveTo(24 + s * 8, 9);
    g.lineTo(24 + s * 6, 4);
    g.moveTo(24 + s * 10, 7);
    g.lineTo(24 + s * 15, 8);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}
