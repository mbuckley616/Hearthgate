import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { World } from '@hearthgate/shared/level/arena';
import type { PieceInfo, Rect } from '@hearthgate/shared/level/floor';
import { PIT_DEPTH, type HeightRoom, type Pit } from '@hearthgate/shared/level/heights';
import { chasmPits } from '@hearthgate/shared/level/chasm';
import type { BoxCollider, Collider } from '@hearthgate/shared/level/geometry';
import { DOOR_H, DOOR_W, SIDE_DIR, WALL_H as WALL_H_KIT, WALL_T as WALL_T_KIT, type Side } from '@hearthgate/shared/level/kit';
import { DAIS_LEDGE, DAIS_STEP, SARC_HEIGHT, SARC_LONG, SARC_WIDE } from '@hearthgate/shared/level/setPieces';
import { buildBrazier, buildCampfire } from './decor';
import { buildDressing } from './dressing';
import { blockadeFor, buildBlockade, buildTrack, buildTreeLine, roadTrack, treeLine } from './roadBlock';
import { dungeonLookKey, dungeonValue, lavaColour } from './look';
import { freezeStatic } from './freeze';
import { labelTexture } from './PortalView';
import { floorTextures, pillarTextures, wallTextures } from './textures';
import { TIMBER_COLOUR, caveColumnGeometry, caveTextures, caveWallGeometry, isCave, timberFrameGeometry } from './cave';

const DEG = Math.PI / 180;
/** Point lights are costly per material; a few follow the hero to the nearest fires instead of one per torch. */
const LIGHTS = 10;
/** Floor and wall textures span this many metres; geometry UVs are in metres over it, so every block shares one texture. */
const FLOOR_TILE = 4;
const WALL_TILE = 3;

interface Fader {
  materials: THREE.MeshStandardMaterial[];
  opacity: number;
}

interface Fire {
  pos: THREE.Vector3;
  flame: THREE.Mesh;
  phase: number;
  /** Braziers burn a little weaker and shorter than torches. */
  scale: number;
}

/** How wide a road's worn track is: a cart's width and a little, narrower than the 3 m doorways. */
const TRACK_WIDTH = 2.6;
/** How high a road's walls are drawn: a bank about chest high, so the woods beyond show over it. */
const ROAD_BANK_H = 1.6;

interface Gate {
  group: THREE.Group;
  /** Raised (0) to down (1). */
  drop: number;
  /** A road's blockade (towns 3): it lies on the ground, there while the way is shut, gone once clear. */
  ground?: true;
}

/**
 * A generated dungeon floor (T4): every piece's floor block at its height, the staircases' ramps,
 * the walls and lintels from the floor's colliders, pillars, braziers, wall torches, and a
 * portcullis in each doorway of a fight room that drops while the room is shut. No ceiling, like
 * the arena: the camera looks over the walls, which fade when they hide the hero. Built once per
 * floor; update() only moves the gates, the lights and the fades.
 */
export class FloorView {
  readonly group = new THREE.Group();
  /** Where fires burn (torch flames and brazier bowls), for embers. */
  readonly fireSources: THREE.Vector3[] = [];
  private faders = new Map<string, Fader>();
  private fires: Fire[] = [];
  private lights: { light: THREE.PointLight; fire: Fire | null }[] = [];
  private gates = new Map<number, Gate[]>();
  private treasureGates: { key: number; gate: Gate }[] = [];
  private cleared: readonly number[] = [];
  private shut = -1;
  /** The way out (the rest room or the Warden's hall), its portcullis down while fights are still owed (Michael, 31 Oct). */
  private exit = -1;
  private locked = false;
  private lockLabel: THREE.Sprite | null = null;
  private lockShown = -1;
  private lockWidth = 0;
  private focus = new THREE.Vector3();
  private relightIn = 0;
  private colliderDebug: THREE.Group;
  /** The lava's one material (D6): its crust drifts and its glow breathes. */
  private lava: THREE.MeshBasicMaterial | null = null;

  /** Each rising room's vault and the height the camera must stay under to see it. */
  private vaults: { mesh: THREE.Mesh; below: number }[] = [];
  /** Whose stone and torches these are (`tuning.dungeonLook`), so each dungeon looks its own. */
  private lookKey: string | null;

  constructor(world: World) {
    const layout = world.level.dungeon!;
    this.lookKey = dungeonLookKey(layout.def.spec);
    const stoneTint = new THREE.Color(dungeonValue(this.lookKey, 'floorColor', 0xffffff));
    const wallTint = dungeonValue(this.lookKey, 'wallColor', 0xffffff);
    const torchColor = dungeonValue(this.lookKey, 'torchColor', tuning.look.torchColor);
    // The Warrens are a cave (Michael, 7 Dec): rock and trodden earth, not the Crypt's courses and flags.
    const cave = isCave(layout.def.spec);
    const floorTex = cave ? caveTextures('earth') : floorTextures(FLOOR_TILE);
    const wallTex = cave ? caveTextures('rock') : wallTextures(WALL_TILE, WALL_TILE);
    const timber = cave ? new THREE.MeshStandardMaterial({ color: TIMBER_COLOUR, roughness: 0.95 }) : null;
    // A road (towns 3): bare earth and rock under the sky, not dressed stone (their own textures are the look pass's).
    const outside = !!layout.def.spec.road;
    const floorMat = (tint: number) =>
      new THREE.MeshStandardMaterial({ map: outside ? null : floorTex.map, bumpMap: outside ? null : floorTex.bump, bumpScale: 1.5, roughness: 0.92, metalness: 0, color: new THREE.Color(tint).multiply(stoneTint) });
    const wallMat = () => new THREE.MeshStandardMaterial({ map: outside ? null : wallTex.map, bumpMap: outside ? null : wallTex.bump, bumpScale: 2, roughness: 0.95, color: wallTint });
    // The rest room reads warm and the Warden's hall dark red; everything else is the arena's stone.
    const floors = { stone: floorMat(0xffffff), rest: floorMat(0xffd9a8), boss: floorMat(0xc98a80) };
    const sideMat = wallMat();

    for (const p of layout.pieces) this.buildPieceFloor(p, p.kind === 'rest' ? floors.rest : p.kind === 'boss' ? floors.boss : floors.stone, sideMat, [...(layout.heights?.piece === p.id ? layout.heights.pits : []), ...(layout.chasm?.piece === p.id ? chasmPits(layout.chasm) : [])]);
    // A road's dirt track over its grass (towns 3), worn door to door through every piece.
    if (outside) {
      const dirt = new THREE.MeshStandardMaterial({ color: dungeonValue(this.lookKey, 'trackColor', 0x9a7f58), roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      this.group.add(buildTrack(roadTrack(layout.pieces), TRACK_WIDTH, dirt));
    }
    // A secret's cell and a treasure room (G5's C): their own floors; their walls come with the rest below.
    for (const sr of [...layout.secrets, ...layout.treasure]) {
      const c = sr.cell;
      const h = sr.y + 0.5;
      const mesh = new THREE.Mesh(boxGeometry(c.maxX - c.minX, h, c.maxZ - c.minZ, FLOOR_TILE), [sideMat, sideMat, floors.stone, floors.stone, sideMat, sideMat]);
      mesh.position.set((c.minX + c.maxX) / 2, sr.y - h / 2, (c.minZ + c.maxZ) / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    // The dungeon's own dressing (skulls, candles, moss, puddles, embers or crystals), merged.
    this.group.add(buildDressing(layout, this.lookKey));

    // The chasm hall's drop (dungeon scale 6 made it real): a shaft into darkness where the floor falls
    // away, as a room with height's pit, so the bridges read as the only way over.
    if (layout.chasm) this.buildShafts(chasmPits(layout.chasm), wallTint, wallTex.map);

    // A room with height (dungeon scale 5): the gallery, its stair, the pit's shaft.
    if (layout.heights) this.buildHeights(layout.heights, floors.stone, wallMat, wallTint, wallTex.map);

    // Walls and lintels: each a block with its own material, so it can fade on its own.
    for (const c of world.colliders) {
      if (c.kind !== 'box' || !/^(wall|lintel)-/.test(c.id)) continue;
      // A road (towns 3) has no lintels over its ways, and its walls are drawn as a low bank of rock
      // with the woods behind; the colliders stay full height, so nothing in the fight changes.
      if (outside && c.id.startsWith('lintel-')) continue;
      const top = outside ? Math.min(c.max.y, c.min.y + ROAD_BANK_H) : c.max.y;
      const mat = wallMat();
      const centre = { x: (c.min.x + c.max.x) / 2, y: (c.min.y + top) / 2, z: (c.min.z + c.max.z) / 2 };
      const geo = cave ? caveWallGeometry(c.max.x - c.min.x, top - c.min.y, c.max.z - c.min.z, centre) : boxGeometry(c.max.x - c.min.x, top - c.min.y, c.max.z - c.min.z, WALL_TILE);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(centre.x, centre.y, centre.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      const materials: THREE.MeshStandardMaterial[] = [mat];
      // An arch round the doorway under a lintel (dungeon scale 2), fading with its lintel.
      const lintel = /^lintel-(\d+)-([nsew])-/.exec(c.id);
      const piece = lintel ? layout.pieces[Number(lintel[1])] : undefined;
      // In a cave every doorway is shored with timber instead (its own material, so it fades with its lintel).
      if (timber && lintel) {
        const wood = timber.clone();
        const m = new THREE.Mesh(timberFrameGeometry(c, lintel[2] as Side), wood);
        m.castShadow = true;
        this.group.add(m);
        materials.push(wood);
      }
      const arch = piece && !timber ? buildDoorArch(c, lintel![2] as Side, piece) : null;
      if (arch) {
        const archMat = new THREE.MeshStandardMaterial({ map: wallTex.map, roughness: 0.9, color: new THREE.Color(wallTint).multiplyScalar(0.85) });
        const m = new THREE.Mesh(arch, archMat);
        m.castShadow = true;
        this.group.add(m);
        materials.push(archMat);
      }
      this.faders.set(c.id, { materials, opacity: 1 });
    }

    // A road's (towns 3) bark and leaves, for its clearings' trees and the blockades across its shut ways.
    const road = !!layout.def.spec.road;
    const bark = road ? new THREE.MeshStandardMaterial({ color: dungeonValue(this.lookKey, 'barkColor', 0x5a4030), roughness: 0.95 }) : null;
    const leaves = road ? new THREE.MeshStandardMaterial({ color: dungeonValue(this.lookKey, 'leafColor', 0x4f7a3a), roughness: 0.85, flatShading: true }) : null;
    const cartWood = road ? new THREE.MeshStandardMaterial({ color: dungeonValue(this.lookKey, 'cartColor', 0x7a5636), roughness: 0.9 }) : null;

    // A road runs through woods (towns 3): a tree line beyond its walls, two draws for the whole stretch.
    if (bark && leaves) {
      const walls = world.colliders.flatMap((c) => (c.kind === 'box' && c.id.startsWith('wall-') ? [c] : []));
      this.group.add(buildTreeLine(treeLine(walls, layout.pieces), bark, leaves));
    }

    // Portcullises in the fight rooms' doorways; on a road, a fallen tree or an overturned cart.
    // A cave's gates are lashed timber, not iron.
    const iron = timber ? new THREE.MeshStandardMaterial({ color: TIMBER_COLOUR, roughness: 0.95 }) : new THREE.MeshStandardMaterial({ color: 0x2c2a28, metalness: 0.7, roughness: 0.5 });
    // The Crypt's processional nave (dungeon scale 4): its far end's portcullis glows violet, `03`'s.
    const pro = layout.processional ?? null;
    const glowColor = tuning.dungeonLook.processionalGlowColor;
    const violetIron = new THREE.MeshStandardMaterial({ color: 0x2c2a28, metalness: 0.7, roughness: 0.5, emissive: glowColor, emissiveIntensity: 0.45 });
    world.roomColliders?.forEach((cs, room) => {
      const gates = cs.filter((c) => c.id.startsWith('gate-'));
      if (!gates.length) return;
      this.gates.set(
        room,
        gates.map((g) => {
          if (bark && leaves && cartWood) return this.buildBlockadeGate(g, layout.pieces[room].y, bark, leaves, cartWood);
          const far = !!pro && pro.open && room === pro.piece && g.id.startsWith(`gate-${pro.piece}-${pro.side}-`);
          const gate = this.buildGate(g, layout.pieces[room].y, far ? violetIron : iron);
          if (far) gate.group.add(processionalGlow(pro.side, glowColor, SIDE_DIR[pro.side], 0.15));
          return gate;
        }),
      );
    });
    // A walled far end: the portcullis is set against the wall, always down, the glow behind its bars.
    if (pro && !pro.open) {
      const out = SIDE_DIR[pro.side];
      const inset = WALL_T_KIT / 2 + 0.14;
      const cx = pro.x - out.x * inset;
      const cz = pro.z - out.z * inset;
      const half = DOOR_W / 2;
      const alongX = out.x === 0;
      const box: BoxCollider = {
        kind: 'box',
        id: 'processional',
        min: { x: alongX ? cx - half : cx - 0.05, y: 0, z: alongX ? cz - 0.05 : cz - half },
        max: { x: alongX ? cx + half : cx + 0.05, y: DOOR_H, z: alongX ? cz + 0.05 : cz + half },
        blocksMovement: false,
        blocksCamera: false,
        fadeable: false,
      };
      const gate = this.buildGate(box, pro.y, violetIron);
      gate.group.visible = true;
      gate.group.position.y = 0;
      gate.group.add(processionalGlow(pro.side, glowColor, out, 0.1));
    }
    // A treasure room's portcullis (G5's C), down until its key room is cleared.
    for (const t of layout.treasure) this.treasureGates.push({ key: t.key, gate: this.buildGate(t.gate, t.y, iron) });

    // Pillars: shaft plus a plinth and capital, sharing one material so they fade together. On a road
    // (towns 3) they are the clearing's trees: a trunk the pillar's width, leaves above head height.
    for (const p of layout.pieces) {
      p.pillars.forEach((pl, i) => {
        if (bark && leaves) {
          const tree = buildTree(pl.radius, bark, leaves);
          tree.position.set(pl.x, p.y, pl.z);
          this.group.add(tree);
          this.faders.set(`pillar-${p.id}-${i}`, { materials: [bark, leaves], opacity: 1 });
          return;
        }
        // In a room that rises, the pillars run up to its vault (dungeon scale 2).
        const h = Math.max(5.5, p.wallH);
        // In a cave, a rock column grown floor to roof, in the walls' rock.
        if (cave) {
          const rockMat = new THREE.MeshStandardMaterial({ map: wallTex.map, bumpMap: wallTex.bump, bumpScale: 2, roughness: 0.95, color: wallTint });
          const column = new THREE.Mesh(caveColumnGeometry(pl.radius, h, p.id * 7 + i), rockMat);
          column.position.set(pl.x, p.y, pl.z);
          column.castShadow = column.receiveShadow = true;
          this.group.add(column);
          this.faders.set(`pillar-${p.id}-${i}`, { materials: [rockMat], opacity: 1 });
          return;
        }
        const pt = pillarTextures(2 * Math.PI * pl.radius, h);
        const mat = new THREE.MeshStandardMaterial({ map: pt.map, bumpMap: pt.bump, bumpScale: 2, roughness: 0.9 });
        const pillar = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(pl.radius, pl.radius, h, 16), mat);
        shaft.position.y = h / 2;
        const ring = (y: number, hgt: number, scale: number) => {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(pl.radius * scale, pl.radius * scale, hgt, 16), mat);
          m.position.y = y;
          return m;
        };
        pillar.add(shaft, ring(0.2, 0.4, 1.3), ring(h - 0.2, 0.4, 1.3));
        pillar.position.set(pl.x, p.y, pl.z);
        pillar.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
        });
        this.group.add(pillar);
        this.faders.set(`pillar-${p.id}-${i}`, { materials: [mat], opacity: 1 });
      });
      for (const b of p.braziers) {
        // A road's camp (the rest room on a road, towns 3) burns a fire on the ground, not an iron bowl.
        const camp = bark && p.kind === 'rest';
        const { group, flame } = camp ? buildCampfire(torchColor, bark) : buildBrazier(torchColor);
        const lift = camp ? 0.6 : 1.6;
        group.position.set(b.x, p.y, b.z);
        this.group.add(group);
        this.addFire(new THREE.Vector3(b.x, p.y + lift, b.z), flame, camp ? 1.1 : 0.8);
        this.fireSources.push(new THREE.Vector3(b.x, p.y + lift - 0.3, b.z));
      }
    }

    // The vault (dungeon scale 2): over a room that rises, stone arches span it every cell along its
    // length, lost in the dark above the torches. Drawn only, one merged mesh a room, and hidden while
    // the camera is above its springing (zoomed out), so it never hangs between the camera and the hero.
    const vaultMat = new THREE.MeshStandardMaterial({ map: wallTex.map, roughness: 0.95, color: new THREE.Color(wallTint).multiplyScalar(0.75) });
    // Open sky over a road: no vault.
    // A cave has no vault: the rock runs up into the dark.
    for (const p of outside || cave ? [] : layout.pieces) {
      const vault = buildVault(p);
      if (!vault) continue;
      const mesh = new THREE.Mesh(vault.geometry, vaultMat);
      this.group.add(mesh);
      this.vaults.push({ mesh, below: vault.springY });
    }

    // Tombs (G5's B): a plinth, the chest and an overhanging lid, one shared material and geometry set.
    if (layout.sarcophagi.length) {
      const stone = new THREE.MeshStandardMaterial({ color: 0x8a8274, roughness: 0.95 });
      const lidMat = new THREE.MeshStandardMaterial({ color: 0x9c9384, roughness: 0.85 });
      const plinthGeo = new THREE.BoxGeometry(SARC_WIDE, 0.2, SARC_LONG);
      const chestGeo = new THREE.BoxGeometry(SARC_WIDE - 0.12, SARC_HEIGHT - 0.38, SARC_LONG - 0.12);
      const lidGeo = new THREE.BoxGeometry(SARC_WIDE + 0.06, 0.18, SARC_LONG + 0.06);
      const effigyGeo = new THREE.BoxGeometry(0.36, 0.12, SARC_LONG * 0.62);
      for (const t of layout.sarcophagi) {
        const tomb = new THREE.Group();
        const plinth = new THREE.Mesh(plinthGeo, stone);
        plinth.position.y = 0.1;
        const chest = new THREE.Mesh(chestGeo, stone);
        chest.position.y = 0.2 + (SARC_HEIGHT - 0.38) / 2;
        const lid = new THREE.Mesh(lidGeo, lidMat);
        lid.position.y = SARC_HEIGHT - 0.09;
        // A worn figure carved on the lid, so a tomb reads as a tomb and not a crate.
        const effigy = new THREE.Mesh(effigyGeo, lidMat);
        effigy.position.y = SARC_HEIGHT + 0.06;
        tomb.add(plinth, chest, lid, effigy);
        tomb.position.set(t.x, t.y, t.z);
        if (t.alongX) tomb.rotation.y = Math.PI / 2;
        tomb.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
        });
        this.group.add(tomb);
      }
    }

    // Grubnose's hoard (dungeon scale 4): a low mound of coin against his hall's back wall, a few
    // chests and a shield half sunk in it, so the Warrens' boss hall reads as a goblin's treasure cave.
    const heap = layout.lootHeap;
    if (heap) {
      const w = heap.maxX - heap.minX;
      const d = heap.maxZ - heap.minZ;
      const gold = new THREE.MeshStandardMaterial({ color: 0xc89a3a, metalness: 0.75, roughness: 0.42, emissive: 0x2a1a04 });
      const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold);
      mound.scale.set(w, 1.8, d);
      const chestGeo = new THREE.BoxGeometry(0.9, 0.55, 0.6);
      const hoard = new THREE.Group();
      hoard.add(mound);
      // Placed on the mound's slope from fixed fractions, so every browser draws the same heap.
      for (const [fx, fz, yaw] of [[-0.3, 0.1, 0.4], [0.28, -0.05, -0.6], [0.05, 0.3, 1.2]]) {
        const chest = new THREE.Mesh(chestGeo, wood);
        chest.position.set(fx * w, 0.55, fz * d);
        chest.rotation.set(0.15, yaw, -0.1);
        hoard.add(chest);
      }
      hoard.position.set((heap.minX + heap.maxX) / 2, heap.y, (heap.minZ + heap.maxZ) / 2);
      hoard.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
      });
      this.group.add(hoard);
    }

    // The dais (G5's B): two dressed-stone steps, a worn slab on top with a darker inlaid border so
    // the top reads as the place to stand. Its height is the sim's (`daisSurfaces`), so feet land on it.
    if (layout.daises.length) {
      const step = new THREE.MeshStandardMaterial({ color: 0x7a7468, roughness: 0.92 });
      const top = new THREE.MeshStandardMaterial({ color: 0x8f877a, roughness: 0.8 });
      const inlay = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.95 });
      for (const d of layout.daises) {
        const inner = d.size - DAIS_LEDGE * 2;
        const lower = new THREE.Mesh(new THREE.BoxGeometry(d.size, DAIS_STEP, d.size), step);
        lower.position.set(d.x, d.y + DAIS_STEP / 2, d.z);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(inner, DAIS_STEP * 2, inner), top);
        upper.position.set(d.x, d.y + DAIS_STEP, d.z);
        const border = new THREE.Mesh(new THREE.BoxGeometry(inner - 0.3, 0.02, inner - 0.3), inlay);
        border.position.set(d.x, d.y + DAIS_STEP * 2 + 0.01, d.z);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(inner - 0.6, 0.03, inner - 0.6), top);
        slab.position.set(d.x, d.y + DAIS_STEP * 2 + 0.015, d.z);
        for (const m of [lower, upper, border, slab]) {
          m.castShadow = m === lower || m === upper;
          m.receiveShadow = true;
          this.group.add(m);
        }
      }
    }

    // Torches: iron bracket and an emissive flame; the light comes from the pool.
    const bracketMat = new THREE.MeshStandardMaterial({ color: 0x2b2522, roughness: 0.6, metalness: 0.6 });
    const armGeo = new THREE.BoxGeometry(0.08, 0.08, 0.45);
    const cupGeo = new THREE.CylinderGeometry(0.12, 0.07, 0.18, 8);
    const flameGeo = new THREE.ConeGeometry(0.1, 0.32, 8);
    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(torchColor).multiplyScalar(4), toneMapped: false });
    for (const tc of layout.torches) {
      const yaw = tc.facingYawDeg * DEG;
      const out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const root = new THREE.Group();
      root.position.set(tc.x, tc.y, tc.z);
      root.rotation.y = yaw;
      const arm = new THREE.Mesh(armGeo, bracketMat);
      arm.position.set(0, 0, 0.22);
      const cup = new THREE.Mesh(cupGeo, bracketMat);
      cup.position.set(0, 0.08, 0.45);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(0, 0.32, 0.45);
      root.add(arm, cup, flame);
      this.group.add(root);
      this.addFire(new THREE.Vector3(tc.x, tc.y + 0.4, tc.z).addScaledVector(out, 0.7), flame, 1);
      this.fireSources.push(new THREE.Vector3(tc.x, tc.y + 0.4, tc.z).addScaledVector(out, 0.45));
    }
    for (let i = 0; i < LIGHTS; i++) {
      const light = new THREE.PointLight(torchColor, 0, tuning.look.torchRange, 2);
      this.group.add(light);
      this.lights.push({ light, fire: null });
    }

    // Lava (D6): a molten strip just above the floor, glowing past the tone map, and a light from each.
    if (layout.lava.length) {
      const tex = lavaTexture();
      this.lava = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(...lavaColour(0)), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const spark = new THREE.Mesh();
      // One mesh for all of it: an ember lake is up to a hundred rects (`level/emberLake.ts`).
      const pos: number[] = [];
      const uvs: number[] = [];
      const index: number[] = [];
      for (const l of layout.lava) {
        const base = pos.length / 3;
        const y = l.y + 0.03;
        for (const [x, z] of [[l.minX, l.minZ], [l.maxX, l.minZ], [l.maxX, l.maxZ], [l.minX, l.maxZ]]) {
          pos.push(x, y, z);
          // A metre of texture to every two metres of lava, laid by the world so rects meet seamlessly.
          uvs.push(x / 2, -z / 2);
        }
        index.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(index);
      geo.computeVertexNormals();
      this.group.add(new THREE.Mesh(geo, this.lava));
      // A light from each strip; a lake's from its five widest stretches, not a hundred.
      const area = (l: (typeof layout.lava)[number]) => (l.maxX - l.minX) * (l.maxZ - l.minZ);
      const lit = layout.emberLake ? [...layout.lava].sort((a, b) => area(b) - area(a)).slice(0, 5) : layout.lava;
      for (const l of lit) this.addFire(new THREE.Vector3((l.minX + l.maxX) / 2, l.y + 0.6, (l.minZ + l.maxZ) / 2), spark, 1.3);
    }

    this.colliderDebug = buildColliderDebug([...world.colliders, ...[...(world.roomColliders ?? [])].flat().filter((c) => c.id.startsWith('gate-'))]);
    this.colliderDebug.visible = false;
    this.group.add(this.colliderDebug);

    // The words over the way out while it is shut, set when the count changes (sync).
    this.exit = layout.def.exit;
    const exitGates = world.exitGates ?? [];
    if (exitGates.length > 0) {
      const g = exitGates[0];
      if (g.kind === 'box') {
        // Inside the doorway under the lintel (above the gate it sank into the wall and only "Clear"
        // showed), drawn over the bars, and shown only near the gate so it is not read through walls.
        this.lockLabel = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
        this.lockLabel.position.set((g.min.x + g.max.x) / 2, g.max.y - 0.7, (g.min.z + g.max.z) / 2);
        this.lockWidth = Math.max(g.max.x - g.min.x, g.max.z - g.min.z) * 0.9;
        this.lockLabel.renderOrder = 3;
        this.lockLabel.visible = false;
        this.group.add(this.lockLabel);
      }
    }
    // Everything else on the floor is stone: only the gates, the carried lights and the flickering flames move.
    if (tuning.look.freezeStatic) {
      const gates = [...[...this.gates.values()].flat(), ...this.treasureGates.map((t) => t.gate)];
      freezeStatic(this.group, [...gates.map((g) => g.group), ...this.lights.map((l) => l.light), ...this.fires.map((f) => f.flame), this.lockLabel]);
    }
  }

  /** Which fight room is shut (-1 for none), and where the hero is, for the nearest fires' lights. */
  sync(shutRoom: number, focus: THREE.Vector3, clearsLeft = 0, cleared: readonly number[] = []): void {
    this.shut = shutRoom;
    this.cleared = cleared;
    this.focus.copy(focus);
    this.locked = clearsLeft > 0;
    if (this.lockLabel && clearsLeft !== this.lockShown) {
      this.lockShown = clearsLeft;
      if (clearsLeft > 0) {
        const mat = this.lockLabel.material;
        mat.map?.dispose();
        const { texture, aspect } = labelTexture(`Clear ${clearsLeft} more fight room${clearsLeft === 1 ? '' : 's'}`);
        mat.map = texture;
        mat.needsUpdate = true;
        const h = Math.min(0.45, this.lockWidth / aspect);
        this.lockLabel.scale.set(h * aspect, h, 1);
      }
    }
    if (this.lockLabel) {
      const range = tuning.look.exitLabelRange;
      this.lockLabel.visible = clearsLeft > 0 && this.lockLabel.position.distanceToSquared(focus) < range * range;
    }
  }

  /** Where the camera is: a vault shows only while the eye is under it. */
  setEye(eye: THREE.Vector3): void {
    for (const v of this.vaults) v.mesh.visible = eye.y < v.below;
  }

  /** Every material the occluder fade turns transparent, for the level's warm-up to ready faded (`WarmExtras`). */
  fadeMaterials(): THREE.Material[] {
    return [...new Set([...this.faders.values()].flatMap((f) => f.materials))];
  }

  update(dt: number, time: number, occluders: ReadonlySet<string>, _gateClosed = false): void {
    // Gates drop fast and rise slowly, and vanish once up: the walls are lower than a raised portcullis.
    for (const [room, gates] of this.gates) {
      const down = room === this.shut || (room === this.exit && this.locked);
      for (const g of gates) {
        g.drop += ((down ? 1 : 0) - g.drop) * (1 - Math.exp(-(down ? 9 : 1.5) * dt));
        if (g.ground) {
          // A blockade does not drop from the lintel: it is across the way while the fight is on.
          g.group.visible = g.drop > 0.5;
          continue;
        }
        g.group.visible = g.drop > 0.02;
        g.group.position.y = (1 - g.drop) * DOOR_H;
      }
    }
    for (const { key, gate: g } of this.treasureGates) {
      const down = !this.cleared.includes(key);
      g.drop += ((down ? 1 : 0) - g.drop) * (1 - Math.exp(-(down ? 9 : 1.5) * dt));
      g.group.visible = g.drop > 0.02;
      g.group.position.y = (1 - g.drop) * DOOR_H;
    }

    const cam = tuning.camera;
    const k = 1 - Math.exp(-cam.occluderFadeRate * dt);
    for (const [id, f] of this.faders) {
      const target = occluders.has(id) ? cam.occluderOpacity : 1;
      if (f.opacity === target) continue;
      f.opacity += (target - f.opacity) * k;
      if (Math.abs(f.opacity - target) < 0.002) f.opacity = target;
      const transparent = f.opacity < 0.999;
      for (const m of f.materials) {
        if (m.transparent !== transparent) {
          m.transparent = transparent;
          m.depthWrite = !transparent;
          m.needsUpdate = true;
        }
        m.opacity = f.opacity;
      }
    }

    // The light pool follows the hero a few times a second.
    this.relightIn -= dt;
    if (this.relightIn <= 0) {
      this.relightIn = 0.25;
      const near = [...this.fires].sort((a, b) => a.pos.distanceToSquared(this.focus) - b.pos.distanceToSquared(this.focus)).slice(0, LIGHTS);
      this.lights.forEach((l, i) => {
        l.fire = near[i] ?? null;
        if (l.fire) l.light.position.copy(l.fire.pos);
      });
    }
    const look = tuning.look;
    for (const f of this.fires) {
      const s = time + f.phase;
      const n = Math.sin(s * 7.3) * 0.5 + Math.sin(s * 13.1 + 1.7) * 0.3 + Math.sin(s * 23.7 + 4.1) * 0.2;
      f.flame.scale.set(1, 1 + n * look.torchFlicker * 1.5, 1);
    }
    for (const l of this.lights) {
      if (!l.fire) {
        l.light.intensity = 0;
        continue;
      }
      const s = time + l.fire.phase;
      const n = Math.sin(s * 7.3) * 0.5 + Math.sin(s * 13.1 + 1.7) * 0.3 + Math.sin(s * 23.7 + 4.1) * 0.2;
      l.light.intensity = look.torchIntensity * (1 + n * look.torchFlicker) * l.fire.scale;
      l.light.distance = look.torchRange * l.fire.scale;
      l.light.color.setHex(dungeonValue(this.lookKey, 'torchColor', look.torchColor));
    }

    if (this.lava) {
      this.lava.map!.offset.set(time * 0.03, time * 0.05);
      const [r, g, b] = lavaColour(time);
      this.lava.color.setRGB(r, g, b);
    }

    this.colliderDebug.visible = tuning.debug.showColliders;
  }

  private addFire(pos: THREE.Vector3, flame: THREE.Mesh, scale: number): void {
    this.fires.push({ pos, flame, phase: Math.random() * 100, scale });
  }

  /** A piece's floor: a block up to its height, or for a staircase its two landings and the ramp between. */
  /**
   * The gallery as a block of wall stone with the floor's stone on top, fading as a pillar does when it
   * hides the hero (its collider is fadeable); its stair as steps over the sim's ramp, as a staircase's;
   * each pit a shaft of dark stone into black, the floor around it built with the hole (`buildPieceFloor`).
   */
  private buildHeights(h: HeightRoom, top: THREE.MeshStandardMaterial, wallMat: () => THREE.MeshStandardMaterial, wallTint: number, wallMap: THREE.Texture): void {
    h.ledges.forEach((l, k) => {
      const side = wallMat();
      const deck = top.clone();
      const mesh = new THREE.Mesh(boxGeometry(l.maxX - l.minX, l.y + 0.5, l.maxZ - l.minZ, FLOOR_TILE), [side, side, deck, side, side, side]);
      mesh.position.set((l.minX + l.maxX) / 2, (l.y - 0.5) / 2, (l.minZ + l.maxZ) / 2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      // A pale coping along its edges, so the gallery's lip reads against the dark floor below it.
      const coping = new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.85, color: new THREE.Color(wallTint).multiplyScalar(1.35) });
      const t = 0.3;
      for (const [x0, x1, z0, z1] of [
        [l.minX, l.maxX, l.minZ, l.minZ + t],
        [l.minX, l.maxX, l.maxZ - t, l.maxZ],
        [l.minX, l.minX + t, l.minZ, l.maxZ],
        [l.maxX - t, l.maxX, l.minZ, l.maxZ],
      ]) {
        const edge = new THREE.Mesh(boxGeometry(x1 - x0 + 0.1, 0.14, z1 - z0 + 0.1, WALL_TILE), coping);
        edge.position.set((x0 + x1) / 2, l.y + 0.07, (z0 + z1) / 2);
        edge.receiveShadow = true;
        this.group.add(edge);
      }
      this.faders.set(`ledge-${h.piece}-${k}`, { materials: [side, deck, coping], opacity: 1 });
    });
    const stepMat = wallMat();
    for (const s of h.stairs) {
      const ns = s.up === 'n' || s.up === 's';
      const rise = s.highY - s.lowY;
      const steps = Math.max(2, Math.round(rise / 0.2));
      const len = ns ? s.maxZ - s.minZ : s.maxX - s.minX;
      const tread = len / steps;
      for (let i = 0; i < steps; i++) {
        const y = s.lowY + (rise * (i + 0.5)) / steps;
        const lo = s.up === 'n' ? s.maxZ - (i + 1) * tread : s.up === 's' ? s.minZ + i * tread : s.up === 'w' ? s.maxX - (i + 1) * tread : s.minX + i * tread;
        const [x0, x1, z0, z1] = ns ? [s.minX, s.maxX, lo, lo + tread] : [lo, lo + tread, s.minZ, s.maxZ];
        const mesh = new THREE.Mesh(boxGeometry(x1 - x0, y - s.lowY + 0.05, z1 - z0, FLOOR_TILE), [stepMat, stepMat, top, stepMat, stepMat, stepMat]);
        mesh.position.set((x0 + x1) / 2, (y + s.lowY - 0.05) / 2, (z0 + z1) / 2);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
    this.buildShafts(h.pits, wallTint, wallMap);
  }

  /** Each pit a shaft of dark stone into black with a worn lip round its hole; the floor is built with the hole. */
  private buildShafts(pits: readonly Pit[], wallTint: number, wallMap: THREE.Texture): void {
    // The shaft: its sides dark dressed stone seen from inside, its bottom black a few metres down, so a
    // pit reads as a drop with nothing to land on. The sim's pit runs deeper than is drawn.
    const shaft = new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.95, color: new THREE.Color(wallTint).multiplyScalar(0.35), side: THREE.BackSide });
    const black = new THREE.MeshBasicMaterial({ color: 0x010102, side: THREE.BackSide });
    // The lip glows a little of its own: lit only by the room, an edge away from a torch read as more
    // dark floor and the drop beside a bridge was not seen at all (Michael, 7 Dec, the chasm hall).
    const lip = new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.95, color: new THREE.Color(wallTint).multiplyScalar(1.2), emissive: new THREE.Color(wallTint).multiplyScalar(PIT_LIP_GLOW) });
    for (const p of pits) {
      const floorY = p.bottom + PIT_DEPTH;
      const mesh = new THREE.Mesh(boxGeometry(p.maxX - p.minX, PIT_DRAWN, p.maxZ - p.minZ, WALL_TILE), [shaft, shaft, shaft, black, shaft, shaft]);
      mesh.position.set((p.minX + p.maxX) / 2, floorY - PIT_DRAWN / 2, (p.minZ + p.maxZ) / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      // A worn lip round the hole, so its edge reads from the camera's height.
      for (const [x0, x1, z0, z1] of [
        [p.minX - PIT_LIP, p.maxX + PIT_LIP, p.minZ - PIT_LIP, p.minZ],
        [p.minX - PIT_LIP, p.maxX + PIT_LIP, p.maxZ, p.maxZ + PIT_LIP],
        [p.minX - PIT_LIP, p.minX, p.minZ, p.maxZ],
        [p.maxX, p.maxX + PIT_LIP, p.minZ, p.maxZ],
      ]) {
        const edge = new THREE.Mesh(boxGeometry(x1 - x0, 0.08, z1 - z0, WALL_TILE), lip);
        edge.position.set((x0 + x1) / 2, floorY + 0.04, (z0 + z1) / 2);
        edge.receiveShadow = true;
        this.group.add(edge);
      }
    }
  }

  private buildPieceFloor(p: PieceInfo, top: THREE.MeshStandardMaterial, side: THREE.MeshStandardMaterial, pits: readonly Rect[] = []): void {
    const block = (minX: number, maxX: number, minZ: number, maxZ: number, y: number) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      const h = y + 0.5;
      const mesh = new THREE.Mesh(boxGeometry(w, h, d, FLOOR_TILE), [side, side, top, top, side, side]);
      mesh.position.set((minX + maxX) / 2, y - h / 2, (minZ + maxZ) / 2);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };
    const b = p.bounds;
    if (!p.ramp) {
      // A pit (dungeon scale 5) is a hole through the floor: the block is built round it.
      for (const r of pits.reduce<Rect[]>((rects, pit) => rects.flatMap((r) => withoutRect(r, pit)), [b])) block(r.minX, r.maxX, r.minZ, r.maxZ, p.y);
      return;
    }
    const r = p.ramp;
    const ns = r.up === 'n' || r.up === 's';
    // The landings either side of the ramp, and the block the ramp sits on.
    if (r.up === 'n') {
      block(b.minX, b.maxX, b.minZ, r.minZ, p.top);
      block(b.minX, b.maxX, r.maxZ, b.maxZ, p.y);
    } else if (r.up === 's') {
      block(b.minX, b.maxX, r.maxZ, b.maxZ, p.top);
      block(b.minX, b.maxX, b.minZ, r.minZ, p.y);
    } else if (r.up === 'w') {
      block(b.minX, r.minX, b.minZ, b.maxZ, p.top);
      block(r.maxX, b.maxX, b.minZ, b.maxZ, p.y);
    } else {
      block(r.maxX, b.maxX, b.minZ, b.maxZ, p.top);
      block(b.minX, r.minX, b.minZ, b.maxZ, p.y);
    }
    // The climb is drawn as steps so it reads as a staircase from behind the hero; the sim walks the
    // slice's smooth ramp under them, each step's top at the ramp's height mid-tread (feet stay within 10 cm).
    const rise = p.top - p.y;
    const steps = Math.max(2, Math.round(rise / 0.2));
    const len = ns ? r.maxZ - r.minZ : r.maxX - r.minX;
    const tread = len / steps;
    for (let i = 0; i < steps; i++) {
      const y = p.y + (rise * (i + 0.5)) / steps;
      // Step i counts from the low end toward the high side.
      const lo = r.up === 'n' ? r.maxZ - (i + 1) * tread : r.up === 's' ? r.minZ + i * tread : r.up === 'w' ? r.maxX - (i + 1) * tread : r.minX + i * tread;
      if (ns) block(r.minX, r.maxX, lo, lo + tread, y);
      else block(lo, lo + tread, r.minZ, r.maxZ, y);
    }
  }

  /** A road's blockade (towns 3) across a gate collider's doorway, there only while its clearing is shut. */
  private buildBlockadeGate(c: Collider, floorY: number, bark: THREE.Material, leaves: THREE.Material, wood: THREE.Material): Gate {
    if (c.kind !== 'box') return { group: new THREE.Group(), drop: 0, ground: true };
    const alongX = c.max.x - c.min.x > c.max.z - c.min.z;
    const len = alongX ? c.max.x - c.min.x : c.max.z - c.min.z;
    const group = buildBlockade(blockadeFor(c.id), len, alongX, bark, leaves, wood);
    group.position.set((c.min.x + c.max.x) / 2, floorY, (c.min.z + c.max.z) / 2);
    group.visible = false;
    this.group.add(group);
    return { group, drop: 0, ground: true };
  }

  /** A portcullis filling a gate collider, raised until its room is shut. */
  private buildGate(c: Collider, floorY: number, iron: THREE.MeshStandardMaterial): Gate {
    const group = new THREE.Group();
    if (c.kind !== 'box') return { group, drop: 0 };
    const alongX = c.max.x - c.min.x > c.max.z - c.min.z;
    const len = alongX ? c.max.x - c.min.x : c.max.z - c.min.z;
    const h = DOOR_H;
    const bars = Math.round(len / 0.35);
    const barGeo = new THREE.CylinderGeometry(0.04, 0.04, h, 6);
    for (let i = 0; i <= bars; i++) {
      const bar = new THREE.Mesh(barGeo, iron);
      const t = -len / 2 + (len * i) / bars;
      bar.position.set(alongX ? t : 0, h / 2, alongX ? 0 : t);
      bar.castShadow = true;
      group.add(bar);
    }
    for (let k = 1; k <= 3; k++) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : 0.07, 0.07, alongX ? 0.07 : len), iron);
      cross.position.y = (h * k) / 4;
      group.add(cross);
    }
    const holder = new THREE.Group();
    holder.position.set((c.min.x + c.max.x) / 2, floorY, (c.min.z + c.max.z) / 2);
    holder.add(group);
    group.visible = false;
    group.position.y = h;
    this.group.add(holder);
    return { group, drop: 0 };
  }
}

/** A road's tree (towns 3) where a clearing's pillar stands: a trunk of its radius and three tiers of leaves, built once. */
export function buildTree(radius: number, bark: THREE.Material, leaves: THREE.Material): THREE.Group {
  const tree = new THREE.Group();
  const trunkH = 3.2;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, trunkH, 8), bark);
  trunk.position.y = trunkH / 2;
  tree.add(trunk);
  // Tiers narrowing upward, the lowest clear of a hero's head (about 1.8 m) so the trunk is what blocks.
  [
    [2.6, 2.4, 2.6],
    [2.0, 2.2, 4.1],
    [1.3, 2.0, 5.5],
  ].forEach(([r, h, y]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), leaves);
    cone.position.y = y;
    tree.add(cone);
  });
  tree.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return tree;
}

/**
 * The violet light behind a processional portcullis's bars: a doorway-sized pane, additive, a little
 * outward of the bars (`out`, the wall's outward direction), so it reads as a glow from beyond the gate.
 */
function processionalGlow(side: Side, color: number, out: { x: number; z: number }, behind: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: tuning.dungeonLook.processionalGlowOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), mat);
  pane.position.set(out.x * behind, DOOR_H / 2, out.z * behind);
  if (side === 'e' || side === 'w') pane.rotation.y = Math.PI / 2;
  return pane;
}

/** A box whose UVs are in metres over `tile`, so one repeating texture covers any size without stretching. */
/** How far a pit's shaft is drawn below its room (m) before its black bottom. */
const PIT_DRAWN = 5;
/** The pale lip round a pit (m). */
const PIT_LIP = 0.35;
/** How much of the wall's tint the pit's lip gives off unlit. */
const PIT_LIP_GLOW = 0.45;

/** A rect less another, as up to four rects round the hole. */
export function withoutRect(r: Rect, hole: Rect): Rect[] {
  if (hole.minX >= r.maxX || hole.maxX <= r.minX || hole.minZ >= r.maxZ || hole.maxZ <= r.minZ) return [r];
  const out: Rect[] = [];
  if (hole.minZ > r.minZ) out.push({ ...r, maxZ: hole.minZ });
  if (hole.maxZ < r.maxZ) out.push({ ...r, minZ: hole.maxZ });
  const z0 = Math.max(r.minZ, hole.minZ);
  const z1 = Math.min(r.maxZ, hole.maxZ);
  if (hole.minX > r.minX) out.push({ minX: r.minX, maxX: hole.minX, minZ: z0, maxZ: z1 });
  if (hole.maxX < r.maxX) out.push({ minX: hole.maxX, maxX: r.maxX, minZ: z0, maxZ: z1 });
  return out;
}

function boxGeometry(w: number, h: number, d: number, tile: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // Faces in order +x, -x, +y, -y, +z, -z, four vertices each: (u, v) spans (d, h), (w, d) or (w, h).
  const spans: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * spans[f][0]) / tile, (uv.getY(i) * spans[f][1]) / tile);
    }
  }
  return geo;
}

function buildColliderDebug(colliders: readonly Collider[]): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0x33ff88, depthTest: false, transparent: true, opacity: 0.6 });
  for (const c of colliders) {
    if (c.id === 'floor' || c.id.startsWith('slab-')) continue;
    const mesh = new THREE.LineSegments(undefined, mat);
    if (c.kind === 'box') {
      mesh.geometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(c.max.x - c.min.x, c.max.y - c.min.y, c.max.z - c.min.z));
      mesh.position.set((c.min.x + c.max.x) / 2, (c.min.y + c.max.y) / 2, (c.min.z + c.max.z) / 2);
    } else {
      mesh.geometry = new THREE.EdgesGeometry(new THREE.CylinderGeometry(c.radius, c.radius, c.yMax - c.yMin, 12));
      mesh.position.set(c.x, (c.yMin + c.yMax) / 2, c.z);
    }
    mesh.renderOrder = 999;
    g.add(mesh);
  }
  return g;
}

/** Molten rock: orange and yellow under a broken dark crust, tiling. */
function lavaTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ff6a1a';
  g.fillRect(0, 0, size, size);
  // Hot veins, then crust plates over them; drawn wrapped so the texture tiles.
  const blob = (x: number, y: number, r: number, colour: string) => {
    g.fillStyle = colour;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      g.beginPath();
      g.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      g.fill();
    }
  };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) blob(rnd() * size, rnd() * size, 4 + rnd() * 10, rnd() < 0.5 ? '#ffb030' : '#ffd860');
  for (let i = 0; i < 26; i++) blob(rnd() * size, rnd() * size, 6 + rnd() * 12, rnd() < 0.5 ? 'rgba(70, 18, 8, 0.85)' : 'rgba(110, 30, 10, 0.7)');
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * A rising room's vault: an arch across its short span every cell along its long one, springing
 * from the top of the walls less its rise. Null for a room at the kit's height.
 */
export function buildVault(p: PieceInfo): { geometry: THREE.BufferGeometry; springY: number } | null {
  if (p.ramp || p.wallH < 6) return null;
  const { inner } = p;
  const w = inner.maxX - inner.minX;
  const d = inner.maxZ - inner.minZ;
  const alongX = w >= d;
  const span = alongX ? d : w;
  const length = alongX ? w : d;
  const rise = Math.min(span / 2, p.wallH * 0.3);
  const springY = p.top + p.wallH - rise;
  const n = Math.max(1, Math.round(length / 6));
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * length;
    // A half ring in its own plane, squashed to the rise; the tube keeps a rib's thickness.
    const g = new THREE.TorusGeometry(span / 2, 0.28, 6, 18, Math.PI).scale(1, rise / (span / 2), 1);
    if (alongX) g.rotateY(Math.PI / 2).translate(inner.minX + t, springY, (inner.minZ + inner.maxZ) / 2);
    else g.translate((inner.minX + inner.maxX) / 2, springY, inner.minZ + t);
    parts.push(g);
  }
  // The ridge the arches meet at, down the middle of the room.
  const ridge = new THREE.BoxGeometry(alongX ? length : 0.5, 0.4, alongX ? 0.5 : length);
  ridge.translate((inner.minX + inner.maxX) / 2, springY + rise, (inner.minZ + inner.maxZ) / 2);
  parts.push(ridge.toNonIndexed());
  const geometry = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  return geometry ? { geometry, springY } : null;
}


/** The great rooms, whose doorways take the grander arch. */
const GREAT_ROOMS: ReadonlySet<string> = new Set(['greatHall', 'cavern', 'boss', 'arena']);

/**
 * The arch round a doorway on a room's inner face (dungeon scale 2: "doorways that say what is behind
 * them"): jambs up the sides and a half ring over the top, a fight room's plain, a great room's thicker
 * with a keystone. The doorway itself is the kit's, so joining is untouched. Null for a hall's doorway,
 * a room that neither fights nor rises, or a doorway too low under its wall for an arch.
 */
export function buildDoorArch(lintel: BoxCollider, side: Side, p: PieceInfo): THREE.BufferGeometry | null {
  if (p.ramp || !(p.fight || p.wallH > WALL_H_KIT)) return null;
  const grand = GREAT_ROOMS.has(p.kind);
  const ns = side === 'n' || side === 's';
  const a0 = ns ? lintel.min.x : lintel.min.z;
  const a1 = ns ? lintel.max.x : lintel.max.z;
  const half = (a1 - a0) / 2;
  const mid = (a0 + a1) / 2;
  const spring = lintel.min.y;
  const room = lintel.max.y - spring - 0.25;
  if (room < 0.6) return null;
  const tube = grand ? 0.34 : 0.22;
  const rise = Math.min(half + tube, room);
  // The inner face, and a hand's breadth into the room.
  const face = side === 'n' ? lintel.max.z : side === 's' ? lintel.min.z : side === 'w' ? lintel.max.x : lintel.min.x;
  const into = side === 'n' || side === 'w' ? 1 : -1;
  const depth = grand ? 0.4 : 0.26;
  const off = face + into * (depth / 2);
  const parts: THREE.BufferGeometry[] = [];
  const ring = new THREE.TorusGeometry(half + tube / 2, tube, 6, 16, Math.PI).scale(1, rise / (half + tube / 2), depth / tube / 2);
  parts.push(ring.translate(0, spring, 0));
  const jambW = grand ? 0.55 : 0.36;
  // The jambs stand the doorway's height, floor to springing.
  const jambH = DOOR_H;
  for (const sgn of [-1, 1]) parts.push(new THREE.BoxGeometry(jambW, jambH, depth).translate(sgn * (half + tube / 2), spring - jambH / 2, 0));
  if (grand) parts.push(new THREE.BoxGeometry(0.6, 0.7, depth * 1.3).translate(0, spring + rise - 0.1, 0));
  const g = mergeGeometries(parts.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  if (!g) return null;
  // Built across x at the origin; turned to run along the wall and set on its face.
  if (!ns) g.rotateY(Math.PI / 2);
  if (ns) g.translate(mid, 0, off);
  else g.translate(off, 0, mid);
  return g;
}
