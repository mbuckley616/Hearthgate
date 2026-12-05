import * as THREE from 'three';
import { groundHeight, type World } from '@hearthgate/shared/level/arena';
import type { EnemyState } from '@hearthgate/shared/sim/types';
import { tuning } from '@hearthgate/shared/config/tuning';
import { lowTelegraph, telegraphTell, type TelegraphColour } from '@hearthgate/shared/sim/roles';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { windupProgress } from './EnemyView';
import { edgePieces, jumpIconAt, jumpIconCount } from './telegraphEdges';

/** A ground lane's width, in unit beams: about a body wide. */
const LANE_WIDTH = 16;

const DANGER = 0xff3a22;
/**
 * The colour language (E1a; Michael, 29 Oct), the same in every dungeon: red a strike, orange heavy or
 * unblockable (a slam, or anything from an enemy armoured after a stagger), yellow a projectile or a
 * charge, violet magic or a state.
 */
const COLOURS: Record<TelegraphColour, number> = {
  strike: DANGER,
  heavy: 0xff8a1a,
  projectile: 0xffd23a,
  magic: 0xb05cff,
};
/** B4's unblockable rim: the old heavy orange, on the outline alone, pulsing slower than a tell. */
const RIM = COLOURS.heavy;
/** A rimmed lane's border: this much wider than its fill, drawn beneath it. */
const RIM_LANE = 1.35;

interface Marker {
  shape: string;
  group: THREE.Group;
  fill: THREE.Mesh;
  outline: THREE.Mesh;
  /** The jump icons on a low blow (menus 8), none on any other. */
  jumps: THREE.Sprite[];
}

/** A jump icon's size on the floor, and its height over it, in metres. */
const JUMP_ICON_SIZE = 0.9;
const JUMP_ICON_LIFT = 0.55;

/**
 * The jump icon (menus 8; the menus note: "a jump icon riding its front edge"): an arrow up over a wave on
 * a dark disc, white so it reads on every telegraph colour. Drawn once.
 */
export function jumpIconTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(12, 8, 20, 0.7)';
  g.beginPath();
  g.arc(32, 32, 30, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = 5;
  g.lineCap = g.lineJoin = 'round';
  // The wave along the floor.
  g.beginPath();
  g.moveTo(12, 48);
  g.quadraticCurveTo(19, 40, 26, 48);
  g.quadraticCurveTo(33, 56, 40, 48);
  g.quadraticCurveTo(47, 40, 52, 48);
  g.stroke();
  // The arrow up, clear of it.
  g.beginPath();
  g.moveTo(32, 36);
  g.lineTo(32, 16);
  g.stroke();
  g.beginPath();
  g.moveTo(21, 23);
  g.lineTo(32, 10);
  g.lineTo(43, 23);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function material(opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: DANGER,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Enemy telegraphs on the ground (brief: "1,000 ms ground circle", "900 ms
 * cone", "800 ms visible aim line"): an outline at full size plus a fill that
 * grows until the hit lands. Reads the shapes the sim uses for its hit checks.
 */
export class TelegraphView {
  readonly group = new THREE.Group();
  private markers = new Map<number, Marker>();
  private unitDisc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  private unitRing = new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2);
  /** Thin beam one unit long along +Z. */
  private unitBeam = new THREE.BoxGeometry(0.05, 0.05, 1).translate(0, 0, 0.5);
  private cones = new Map<number, { fill: THREE.BufferGeometry; outline: THREE.BufferGeometry }>();
  /** Each kind's edge (menus 8) by kind and arc, built once. */
  private edges = new Map<string, THREE.BufferGeometry>();
  private jumpMaterial: THREE.SpriteMaterial | null = null;
  private spot = { x: 0, z: 0 };

  constructor(private world: World) {}

  update(enemies: EnemyState[], time: number): void {
    const live = new Set<number>();
    for (const e of enemies) {
      const t = e.tele;
      if (t.shape === 'none' || e.ai === 'dead' || e.ai === 'stagger' || e.frozen > 0) continue;
      live.add(e.id);
      const tell = telegraphTell(e, tuning.bosses.damageTypes);
      const edge = tuning.look.telegraphEdges && t.shape !== 'line' ? tell.colour : null;
      const low = tuning.look.jumpIcons && tuning.jump.clearsLow && t.shape !== 'line' && lowTelegraph(e);
      let m = this.markers.get(e.id);
      // A tell that turns heavy mid wind-up (armoured after a stagger) takes the heavy's edge with its colour.
      if (!m || m.shape !== `${t.shape}:${t.arcDeg}:${edge}:${low}`) {
        if (m) this.group.remove(m.group);
        m = this.create(t.shape, t.arcDeg, edge, low);
        this.markers.set(e.id, m);
        this.group.add(m.group);
      }
      const progress = windupProgress(e);
      const colour = COLOURS[tell.colour];
      const rimColour = tell.rim ? RIM : colour;
      (m.fill.material as THREE.MeshBasicMaterial).color.setHex(colour);
      (m.outline.material as THREE.MeshBasicMaterial).color.setHex(rimColour);
      // A rim pulses slowly and fully, so it reads as its own signal over the fill's quick flicker.
      const pulse = 0.85 + 0.15 * Math.sin(time * 14);
      const rimPulse = tell.rim ? 0.7 + 0.3 * Math.sin(time * 5) : pulse;
      if (t.shape === 'line') {
        // Aim line from the archer's bow to where the shot will go; it brightens as it fires. A body's
        // own line (a Shieldbearer's bash, a Hound's rush, E1b and E1c) is a lane along the ground instead.
        const lane = e.kind !== 'archer';
        const from = new THREE.Vector3(e.x, lane ? e.y + 0.06 : e.y + 1.3, e.z);
        const to = new THREE.Vector3(t.x, groundHeight(this.world, t.x, t.z) + (lane ? 0.06 : 1.1), t.z);
        const len = from.distanceTo(to);
        m.group.position.copy(from);
        m.group.lookAt(to);
        if (lane) m.fill.scale.set(LANE_WIDTH * (0.6 + progress * 0.4), 0.3, len);
        else m.fill.scale.set(1 + progress * 1.5, 1 + progress * 1.5, len);
        (m.fill.material as THREE.MeshBasicMaterial).opacity = (0.25 + progress * 0.65) * pulse;
        // A line has no outline; a rimmed one (a Barrow Knight's rush) gets a wider orange lane beneath.
        m.outline.visible = tell.rim;
        if (tell.rim) {
          m.outline.scale.set(lane ? LANE_WIDTH * RIM_LANE : 2.5 + progress * 1.5, lane ? 0.2 : 2.5 + progress * 1.5, len);
          (m.outline.material as THREE.MeshBasicMaterial).opacity = 0.55 * rimPulse;
        }
        continue;
      }
      const y = groundHeight(this.world, t.x, t.z) + 0.05;
      m.group.position.set(t.x, y, t.z);
      m.group.rotation.y = t.shape === 'cone' ? t.yaw - Math.PI / 2 : 0;
      m.outline.visible = true;
      m.outline.scale.setScalar(t.radius);
      m.fill.scale.setScalar(t.radius * Math.max(0.02, progress));
      (m.outline.material as THREE.MeshBasicMaterial).opacity = (tell.rim ? 0.95 : 0.75) * rimPulse;
      (m.fill.material as THREE.MeshBasicMaterial).opacity = 0.18 + progress * 0.3;
      if (m.jumps.length > 0) {
        // On the fill's front edge, so the icon rides out with the wave.
        const shape = t.shape === 'cone' ? 'cone' : 'circle';
        for (let i = 0; i < m.jumps.length; i++) {
          jumpIconAt(shape, t.radius, progress, i, this.spot);
          m.jumps[i].position.set(this.spot.x, JUMP_ICON_LIFT, this.spot.z);
        }
      }
      // The Hollow King's circles (G4b): one under each hero; the first is his telegraph, the rest drawn alike.
      const extra = e.circles ?? [];
      for (let i = 1; i < extra.length; i++) {
        const key = -(e.id * 8 + i);
        live.add(key);
        let c = this.markers.get(key);
        if (!c) {
          c = this.create('circle', 360, edge, false);
          this.markers.set(key, c);
          this.group.add(c.group);
        }
        (c.fill.material as THREE.MeshBasicMaterial).color.setHex(colour);
        (c.outline.material as THREE.MeshBasicMaterial).color.setHex(rimColour);
        c.group.position.set(extra[i].x, groundHeight(this.world, extra[i].x, extra[i].z) + 0.05, extra[i].z);
        c.outline.scale.setScalar(t.radius);
        c.fill.scale.setScalar(t.radius * Math.max(0.02, progress));
        (c.outline.material as THREE.MeshBasicMaterial).opacity = (tell.rim ? 0.95 : 0.75) * rimPulse;
        (c.fill.material as THREE.MeshBasicMaterial).opacity = 0.18 + progress * 0.3;
      }
    }
    for (const [id, m] of this.markers) {
      if (live.has(id)) continue;
      this.group.remove(m.group);
      this.markers.delete(id);
    }
  }

  private create(shape: string, arcDeg: number, edge: TelegraphColour | null, low: boolean): Marker {
    const group = new THREE.Group();
    let fill: THREE.Mesh;
    let outline: THREE.Mesh;
    if (shape === 'line') {
      fill = new THREE.Mesh(this.unitBeam, material(0.4));
      outline = new THREE.Mesh(this.unitBeam, material(0));
    } else if (shape === 'cone') {
      const geo = this.coneGeometry(arcDeg);
      fill = new THREE.Mesh(geo.fill, material(0.25));
      outline = new THREE.Mesh(edge ? this.edgeGeometry(edge, arcDeg) : geo.outline, material(0.75));
    } else {
      fill = new THREE.Mesh(this.unitDisc, material(0.25));
      outline = new THREE.Mesh(edge ? this.edgeGeometry(edge, 360) : this.unitRing, material(0.75));
    }
    fill.renderOrder = outline.renderOrder = 5;
    group.add(fill, outline);
    const jumps: THREE.Sprite[] = [];
    if (low) {
      this.jumpMaterial ??= new THREE.SpriteMaterial({ map: jumpIconTexture(), transparent: true, depthWrite: false, toneMapped: false });
      const n = jumpIconCount(shape === 'cone' ? 'cone' : 'circle');
      for (let i = 0; i < n; i++) {
        const s = new THREE.Sprite(this.jumpMaterial);
        s.scale.setScalar(JUMP_ICON_SIZE);
        s.renderOrder = 6;
        jumps.push(s);
        group.add(s);
      }
    }
    return { shape: `${shape}:${arcDeg}:${edge}:${low}`, group, fill, outline, jumps };
  }

  /** A kind's edge (solid, double, dashed, runed) round a unit circle or a cone's arc, flat on the ground. */
  private edgeGeometry(kind: TelegraphColour, arcDeg: number): THREE.BufferGeometry {
    const key = `${kind}:${arcDeg}`;
    let g = this.edges.get(key);
    if (!g) {
      const parts = edgePieces(kind, (arcDeg * Math.PI) / 180).map((p) =>
        new THREE.RingGeometry(p.inner, p.outer, Math.max(2, Math.ceil((p.length / (Math.PI * 2)) * 48)), 1, p.start, p.length).toNonIndexed(),
      );
      g = mergeGeometries(parts, false).rotateX(-Math.PI / 2);
      this.edges.set(key, g);
    }
    return g;
  }

  /** Unit-radius sector (and its rim) centred on +X, flat on the ground. */
  private coneGeometry(arcDeg: number): { fill: THREE.BufferGeometry; outline: THREE.BufferGeometry } {
    let g = this.cones.get(arcDeg);
    if (!g) {
      const arc = (arcDeg * Math.PI) / 180;
      g = {
        fill: new THREE.CircleGeometry(1, 32, -arc / 2, arc).rotateX(-Math.PI / 2),
        outline: new THREE.RingGeometry(0.94, 1, 32, 1, -arc / 2, arc).rotateX(-Math.PI / 2),
      };
      this.cones.set(arcDeg, g);
    }
    return g;
  }
}
