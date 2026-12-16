import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { tuning } from '@hearthgate/shared/config/tuning';
import { RetroPass } from './RetroPass';
import { activeLook, lookMood, outdoors } from './look';
import { freezeScene } from './freeze';

/**
 * Renderer, scene-wide lighting and post-processing. Violet moonlight and
 * hemisphere fill against warm torches (in RoomView), soft shadows, purple
 * fog, bloom, then the retro pass. With look.pixelSize > 1 the whole frame
 * renders that many times smaller and the canvas scales it up with hard edges.
 */
/** The longest the canvas holds its picture for a level's programs and first draws (`SceneRenderer.warm`). */
const WARM_CAP_MS = 20_000;
/** How long one of `warm`'s tasks may wait on links before it lets the page run. */
const WARM_SLICE_MS = 8;
/** What one of `warm`'s first-draw tasks aims to take: the chunk of the scene it draws grows under it and shrinks over twice it. */
const PRIME_TASK_MS = 40;
/** The most objects one first-draw task draws. */
const PRIME_CHUNK_MAX = 256;

type Drawable = THREE.Object3D & { isMesh?: boolean; isSprite?: boolean; isPoints?: boolean; isLine?: boolean };

/**
 * What a level's warm-up also readies beyond the scene as built (the critic, 16 Dec: in the Briar Heart's hall
 * the page took a 233 to 450 ms frame each time a fight drew a program the warm-up had not: a wall faded to
 * glass behind the hero, a crate's spray of stone). `extras` are objects the fight adds later, drawn in the
 * warm-up and taken out of the scene after it (never disposed: their materials keep the programs);
 * `faded` are materials a view turns transparent mid-fight, readied in that state too.
 */
export interface WarmExtras {
  extras?: readonly THREE.Object3D[];
  faded?: readonly THREE.Material[];
}

/** Turn each material to the faded state a view's occluder fade puts it in; the returned call puts them back. */
function fadeFor(materials: readonly THREE.Material[]): () => void {
  const was = materials.map((m) => [m.transparent, m.depthWrite] as const);
  const set = (m: THREE.Material, transparent: boolean, depthWrite: boolean): void => {
    if (m.transparent === transparent && m.depthWrite === depthWrite) return;
    m.transparent = transparent;
    m.depthWrite = depthWrite;
    m.needsUpdate = true;
  };
  materials.forEach((m) => set(m, true, false));
  return () => materials.forEach((m, i) => set(m, was[i][0], was[i][1]));
}

/**
 * Show every hidden drawn object among `objects` (and whatever hides it above), keeping the lights the scene
 * lit as they were, so the light count every program is compiled for stays the frames' own; the returned call
 * hides them again. A view builds what it shows later hidden (an enemy's frost shell: the critic, 16 Dec, a
 * 300 ms frame at the first freeze), and three compiles and draws only what is shown.
 */
function revealHidden(scene: THREE.Scene, objects: Iterable<THREE.Object3D>): () => void {
  const lit = new Set<THREE.Object3D>();
  scene.traverseVisible((o) => {
    if ((o as THREE.Light).isLight) lit.add(o);
  });
  const shown: THREE.Object3D[] = [];
  for (const o of objects) {
    for (let q: THREE.Object3D | null = o; q && q !== scene; q = q.parent) {
      if (q.visible) continue;
      q.visible = true;
      shown.push(q);
    }
  }
  const dark: THREE.Object3D[] = [];
  if (shown.length > 0) {
    scene.traverseVisible((o) => {
      if ((o as THREE.Light).isLight && !lit.has(o)) dark.push(o);
    });
    for (const o of dark) o.visible = false;
  }
  return () => {
    for (const o of dark) o.visible = true;
    for (const o of shown) o.visible = false;
  };
}

/** The program three made for a material in `compile`, if any; three keeps it in its own properties. */
function programOf(r: THREE.WebGLRenderer, m: THREE.Material): { isReady(): boolean; getUniforms(): unknown } | undefined {
  return (r.properties.get(m) as { currentProgram?: { isReady(): boolean; getUniforms(): unknown } } | undefined)?.currentProgram;
}

export class SceneRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private retro: RetroPass;
  private shownPixelSize = -1;
  private hemi: THREE.HemisphereLight;
  private moon: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  /** Prefiltered reflection map for metal (armour, weapons); not applied scene-wide. */
  readonly envMap: THREE.Texture;
  /** The village's sky: a dome from a gold horizon to blue overhead (T3); hidden in the dungeon. */
  private sky: THREE.Mesh;
  private skyColors: THREE.BufferAttribute;

  constructor(
    container: HTMLElement,
    camera: THREE.PerspectiveCamera,
    roomHalfSize: number,
  ) {
    const look = tuning.look;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.classList.add('game-canvas');
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(dungeonEnvironment(), 0.03).texture;
    pmrem.dispose();

    this.fog = new THREE.FogExp2(look.fogColor, look.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(look.backgroundColor);
    if (look.freezeStatic) freezeScene(this.scene);

    this.hemi = new THREE.HemisphereLight(look.hemiSkyColor, look.hemiGroundColor, look.hemiIntensity);
    this.scene.add(this.hemi);

    // Cool key light from high above, as if through an opening; the only shadow caster.
    this.moon = new THREE.DirectionalLight(look.moonColor, look.moonIntensity);
    this.moon.position.set(-8, 22, 6);
    this.moon.target.position.set(0, 0, 0);
    this.moon.castShadow = true;
    const s = this.moon.shadow;
    s.mapSize.set(look.shadowMapSize, look.shadowMapSize);
    const ext = roomHalfSize + 2;
    s.camera.left = -ext;
    s.camera.right = ext;
    s.camera.top = ext;
    s.camera.bottom = -ext;
    s.camera.near = 1;
    s.camera.far = 60;
    s.bias = -0.0004;
    s.normalBias = 0.03;
    s.radius = look.shadowRadius;
    this.scene.add(this.moon, this.moon.target);

    const skyGeo = new THREE.SphereGeometry(140, 24, 12);
    this.skyColors = new THREE.BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3);
    skyGeo.setAttribute('color', this.skyColors);
    this.sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sky.renderOrder = -1;
    this.sky.visible = false;
    this.scene.add(this.sky);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, camera));
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      look.bloomStrength,
      look.bloomRadius,
      look.bloomThreshold,
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.retro = new RetroPass();
    this.composer.addPass(this.retro);
  }

  /** The level changed (T3): size the shadow area to it and show the sky only outdoors. */
  setLevel(roomHalfSize: number): void {
    const s = this.moon.shadow;
    const ext = roomHalfSize + 2;
    s.camera.left = -ext;
    s.camera.right = ext;
    s.camera.top = ext;
    s.camera.bottom = -ext;
    s.camera.far = Math.max(60, roomHalfSize * 4);
    s.camera.updateProjectionMatrix();
  }

  /** Centre the moon's shadow area on (x, z): a generated floor's shadows follow the hero (T4); every other level keeps it at the origin. */
  followShadow(x: number, z: number): void {
    this.moon.position.set(x - 8, 22, z + 6);
    this.moon.target.position.set(x, 0, z);
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(width, height);
    this.shownPixelSize = tuning.look.pixelSize;
    // Hard-edged upscaling only when we're drawing pixels on purpose.
    this.renderer.domElement.style.imageRendering = tuning.look.pixelSize > 1 ? 'pixelated' : 'auto';
  }

  /** How dim the hall is now (G4b: the Hollow King's third phase), 0 to 1, eased toward its target. */
  private dim = 0;

  /** Ease the hall toward dimmed (the Hollow King's last phase) or back, over `look.kingDimS`. */
  setDimmed(dimmed: boolean, dt: number): void {
    const step = dt / Math.max(0.01, tuning.look.kingDimS);
    this.dim = dimmed ? Math.min(1, this.dim + step) : Math.max(0, this.dim - step);
  }

  /** Programs still linking for the level just built (`warm`), and when that began; empty when none. */
  private warming: THREE.Material[] = [];
  private warmingSince = 0;
  /** Whether `prime` is drawing the level just built a chunk at a time. */
  private priming = false;

  /**
   * Compile every material in the scene a little at a time (the critic, 11 Dec: a friend's page froze 8 to
   * 15 s on Mossford's welcome, three compiling each new program, and every program again for the square's
   * other count of lights, all on the first frame that drew them, so the page answered no ping). `compile`
   * only asks for the programs; the browser's GPU process links them in order while the page runs, and each
   * short task here waits on the next few alone (or, with KHR_parallel_shader_compile, only asks whether they
   * are done), so between tasks the page keeps its socket, its inputs and its session. The canvas holds its
   * last picture until they are all ready. Compiled against the composer's buffer, as the RenderPass draws,
   * so the programs are the ones the frame asks for.
   */
  warm(camera: THREE.Camera, more: WarmExtras = {}): void {
    const r = this.renderer;
    const was = r.getRenderTarget();
    this.syncLook();
    this.takeRehearsal();
    const extras = more.extras ?? [];
    const faded = (more.faded ?? []).filter((m) => !m.transparent);
    if (extras.length > 0) {
      this.rehearsal = new THREE.Group();
      this.rehearsal.name = 'warm-rehearsal';
      // Far under the floor: the first-draw tasks turn culling off, and the frames never see it there.
      this.rehearsal.position.y = -500;
      for (const o of extras) this.rehearsal.add(o);
      this.scene.add(this.rehearsal);
    }
    r.setRenderTarget(this.composer.readBuffer);
    let materials: Set<THREE.Material>;
    const unhide = revealHidden(this.scene, this.drawables());
    try {
      materials = r.compile(this.scene, camera);
      // A material keeps every program it was compiled with, so turning back to opaque costs nothing, and
      // fading mid-fight finds its program ready.
      if (faded.length > 0) {
        const unfade = fadeFor(faded);
        try {
          for (const m of r.compile(this.scene, camera)) materials.add(m);
        } finally {
          unfade();
        }
      }
    } catch {
      this.takeRehearsal();
      return;
    } finally {
      unhide();
      r.setRenderTarget(was);
    }
    this.fadedToPrime = faded;
    const pending = [...materials];
    this.warming = pending;
    this.priming = false;
    this.primedDraws = 0;
    this.warmingSince = performance.now();
    const parallel = r.extensions.has('KHR_parallel_shader_compile');
    const step = (): void => {
      if (this.warming !== pending) return;
      const began = performance.now();
      while (pending.length > 0) {
        const program = programOf(r, pending[0]);
        if (program) {
          if (parallel) {
            if (!program.isReady()) break;
          } else {
            program.getUniforms();
          }
        }
        pending.shift();
        if (performance.now() - began > WARM_SLICE_MS) break;
      }
      if (pending.length > 0) setTimeout(step, parallel ? 10 : 0);
      else {
        this.warmedPrograms = r.info.programs?.length ?? 0;
        this.prime(camera, pending);
      }
    };
    setTimeout(step, 0);
  }

  /** The scene's drawn objects, in the order `traverse` finds them. */
  private drawables(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      const d = o as Drawable;
      if (d.isMesh || d.isSprite || d.isPoints || d.isLine) out.push(o);
    });
    return out;
  }

  /**
   * Draw the new level a few objects at a time before its first real frame (the critic's Mossford joiner,
   * after Session 488). Linked programs are not the whole cost: a software GL (SwiftShader, and any machine
   * without a GPU) compiles each program's draw again at its first use, in the GPU process, and the page waits
   * for all of it at the frame that first draws the square, 3 to 4 s a frame on the critic's box. Here each
   * short task draws one chunk alone into the composer's buffer, culling off so a building behind the camera is
   * drawn too, and reads back one pixel, so the GPU finishes that chunk inside the task. The chunk grows while a
   * task takes under `PRIME_TASK_MS` and halves over twice it, so a real GPU is through in a few tasks. Each
   * task puts every object's visibility and culling back before it ends, so the views' own updates between
   * tasks are never overwritten.
   */
  private prime(camera: THREE.Camera, pending: THREE.Material[]): void {
    const r = this.renderer;
    const target = this.composer.readBuffer;
    const plain = this.drawables();
    // Then once more for what a view fades mid-fight, faded: only the objects that wear those materials.
    const faded = this.fadedToPrime;
    const fadedSet = new Set<THREE.Material>(faded);
    const wearers = faded.length === 0 ? [] : plain.filter((o) => ([] as THREE.Material[]).concat((o as THREE.Mesh).material ?? []).some((m) => fadedSet.has(m)));
    const all = [...plain, ...wearers];
    let next = 0;
    let chunk = 4;
    const task = (): void => {
      if (this.warming !== pending) return;
      const began = performance.now();
      const objects = this.drawables();
      const shown = objects.map((o) => o.visible);
      const culled = objects.map((o) => o.frustumCulled);
      // A chunk never straddles the plain sweep and the faded one.
      const end = next < plain.length ? Math.min(plain.length, next + chunk) : Math.min(all.length, next + chunk);
      const inChunk = new Set(all.slice(next, end));
      const was = r.getRenderTarget();
      const unfade = next >= plain.length ? fadeFor(faded) : null;
      let unhide: (() => void) | null = null;
      try {
        for (const o of objects) {
          if (inChunk.has(o)) o.frustumCulled = false;
          else o.visible = false;
        }
        unhide = revealHidden(this.scene, inChunk);
        r.setRenderTarget(target);
        r.render(this.scene, camera);
        this.finishGpu();
      } catch {
        // A lost context draws nothing; the frames take over.
        this.priming = false;
        this.takeRehearsal();
        return;
      } finally {
        unhide?.();
        objects.forEach((o, i) => {
          o.visible = shown[i];
          o.frustumCulled = culled[i];
        });
        unfade?.();
        r.setRenderTarget(was);
      }
      next = end;
      this.primedDraws = next;
      const took = performance.now() - began;
      if (took < PRIME_TASK_MS) chunk = Math.min(PRIME_CHUNK_MAX, chunk * 2);
      else if (took > PRIME_TASK_MS * 2) chunk = Math.max(1, chunk >> 1);
      if (next < all.length) setTimeout(task, 0);
      else setTimeout(passes, 0);
    };
    // Then the frame's own passes, one a task, each drawn once over the buffers (bloom's blurs, the output and
    // retro passes): their programs and first draws are the rest of a first frame's cost.
    let pass = 0;
    const passes = (): void => {
      if (this.warming !== pending) return;
      const list = this.composer.passes;
      const was = r.getRenderTarget();
      try {
        const p = list[pass];
        const read = this.composer.readBuffer;
        const toScreen = p.renderToScreen;
        // The pass that draws to the screen is drawn into a target three takes for the screen (the critic,
        // 16 Dec: its screen program, sRGB and tone-mapped, compiled on the first real frame, up to 450 ms).
        const write = toScreen ? this.screenTwin() : this.composer.writeBuffer;
        p.renderToScreen = false;
        p.render(r, write, read, 0, false);
        p.renderToScreen = toScreen;
        this.finishGpu();
      } catch {
        this.priming = false;
        this.takeRehearsal();
        return;
      } finally {
        r.setRenderTarget(was);
      }
      pass++;
      if (pass < list.length) setTimeout(passes, 0);
      else {
        this.priming = false;
        this.takeRehearsal();
      }
    };
    // Still warming while the first draws run: `render` holds the canvas until the last chunk is in.
    this.priming = true;
    setTimeout(task, 0);
  }

  private twin: THREE.WebGLRenderTarget | null = null;

  /**
   * A one-pixel target three compiles for as it does the canvas: it reads the output colour space and tone
   * mapping from an XR target's texture as it does from the screen, so a pass drawn into it asks for the
   * canvas's own program without drawing on the canvas, which is holding its picture.
   */
  private screenTwin(): THREE.WebGLRenderTarget {
    const r = this.renderer;
    if (!this.twin || this.twin.texture.colorSpace !== r.outputColorSpace) {
      this.twin?.dispose();
      this.twin = new THREE.WebGLRenderTarget(1, 1, { colorSpace: r.outputColorSpace as THREE.ColorSpace });
      (this.twin as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    }
    return this.twin;
  }

  /** A one-pixel byte target `finishGpu` reads: the composer's buffers are half floats, which three will not read back. */
  private syncTarget = new THREE.WebGLRenderTarget(1, 1);
  private syncPixel = new Uint8Array(4);

  /** Wait here for the GPU to finish what this task asked of it (GL runs in order, so one read waits on all before it). */
  private finishGpu(): void {
    const r = this.renderer;
    r.setRenderTarget(this.syncTarget);
    r.readRenderTargetPixels(this.syncTarget, 0, 0, 1, 1, this.syncPixel);
  }

  /** How many objects the last `warm` has drawn alone so far (`tests/warm-programs.e2e.ts`). */
  primedDraws = 0;

  /** How many programs three held when the last `warm` finished (`tests/warm-programs.e2e.ts`: a frame after it makes almost none). */
  warmedPrograms = -1;

  /** The objects `warm` was given to draw beyond the scene, while it draws them (`WarmExtras`). */
  private rehearsal: THREE.Group | null = null;
  /** The materials `warm` readies faded as well (`WarmExtras`). */
  private fadedToPrime: readonly THREE.Material[] = [];

  /** Take the warm-up's extra objects out of the scene. Never disposed: they share their materials with what the fight draws. */
  private takeRehearsal(): void {
    if (!this.rehearsal) return;
    this.scene.remove(this.rehearsal);
    this.rehearsal.clear();
    this.rehearsal = null;
  }

  /** Whether the canvas is holding its last picture while a level's programs link and its first draws run. */
  get warmingUp(): boolean {
    // A lost context never links; past the cap the frame draws, compiling what is left as it always did.
    const busy = this.warming.length > 0 || this.priming;
    if (busy && performance.now() - this.warmingSince > WARM_CAP_MS) {
      this.warming = [];
      this.priming = false;
      this.takeRehearsal();
      return false;
    }
    return busy;
  }

  render(): void {
    if (this.warmingUp) return;
    this.syncLook();
    this.composer.render();
  }

  /** Colour the sky dome from the horizon up, only when the colours changed. */
  private paintSky(top: number, horizon: number): void {
    const key = `${top}/${horizon}`;
    if (key === paintedSky) return;
    paintedSky = key;
    skyTop.setHex(top);
    skyBottom.setHex(horizon);
    const pos = this.sky.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const up = Math.max(0, pos.getY(i) / 140);
      skyMix.copy(skyBottom).lerp(skyTop, Math.pow(up, 0.6));
      this.skyColors.setXYZ(i, skyMix.r, skyMix.g, skyMix.b);
    }
    this.skyColors.needsUpdate = true;
  }

  /** Apply live tuning changes from the debug panel. */
  private syncLook(): void {
    const look = activeLook();
    // The road is under the same sky as the village (towns 3).
    const village = lookMood() === 'village' || outdoors();
    this.sky.visible = village;
    if (village) {
      const v = tuning.villageLook;
      this.paintSky(look.skyTopColor ?? v.skyTopColor, look.skyHorizonColor ?? v.skyHorizonColor);
      // The sun by day, the moon by dusk and night (the look's one shadow caster), far enough out to light the whole square.
      const el = ((look.sunHeightDeg ?? v.sunHeightDeg) * Math.PI) / 180;
      const az = ((look.sunBearingDeg ?? v.sunBearingDeg) * Math.PI) / 180;
      this.moon.position.set(Math.sin(az) * Math.cos(el) * 40, Math.sin(el) * 40, -Math.cos(az) * Math.cos(el) * 40);
    } else {
      this.moon.position.set(-8, 22, 6);
    }
    this.renderer.toneMappingExposure = look.exposure * (1 - this.dim * tuning.look.kingDim);
    if (pixelRatio() !== this.renderer.getPixelRatio() || look.pixelSize !== this.shownPixelSize) this.resize(window.innerWidth, window.innerHeight);
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.retro.sync(size.x, size.y);
    this.fog.color.setHex(look.fogColor);
    this.fog.density = look.fogDensity;
    (this.scene.background as THREE.Color).setHex(look.backgroundColor);
    this.hemi.color.setHex(look.hemiSkyColor);
    this.hemi.groundColor.setHex(look.hemiGroundColor);
    this.hemi.intensity = look.hemiIntensity;
    this.moon.color.setHex(look.moonColor);
    this.moon.intensity = look.moonIntensity;
    const shadow = this.moon.shadow;
    shadow.radius = look.shadowRadius;
    if (shadow.mapSize.x !== look.shadowMapSize) {
      shadow.mapSize.set(look.shadowMapSize, look.shadowMapSize);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.bloom.strength = look.bloomStrength;
    this.bloom.radius = look.bloomRadius;
    this.bloom.threshold = look.bloomThreshold;
  }
}

const skyTop = new THREE.Color();
const skyBottom = new THREE.Color();
const skyMix = new THREE.Color();
let paintedSky = '';

/** Device pixels per CSS pixel to render at: a fraction when drawing chunky retro pixels. */
function pixelRatio(): number {
  const look = tuning.look;
  const px = Math.max(1, Math.round(look.pixelSize));
  return px > 1 ? 1 / px : Math.min(window.devicePixelRatio, look.maxPixelRatio);
}

/**
 * Dim reflection environment that matches the room: cool dark vault above,
 * warm stone below, a ring of torch-coloured hot spots. Keeps polished metal
 * readable without the blown-out highlights a studio environment gives.
 * The hero screen's figure reflects the same (HeroPreview).
 */
export function dungeonEnvironment(): THREE.Scene {
  const scene = new THREE.Scene();
  const sky = new THREE.SphereGeometry(10, 32, 16);
  const colors: number[] = [];
  const top = new THREE.Color(0x4a3a7a);
  const bottom = new THREE.Color(0x2a1810);
  const pos = sky.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const c = bottom.clone().lerp(top, (pos.getY(i) / 10 + 1) / 2);
    colors.push(c.r, c.g, c.b);
  }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const torch = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a4a).multiplyScalar(3) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), torch);
    spot.position.set(Math.cos(a) * 9, 1.5, Math.sin(a) * 9);
    scene.add(spot);
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb49aff).multiplyScalar(1.5) }));
  moon.position.set(-4, 8, 3);
  scene.add(moon);
  return scene;
}
