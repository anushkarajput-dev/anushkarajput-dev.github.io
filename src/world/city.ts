import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { places } from "../content";
import { Auto } from "./auto";
import type { Controls } from "./controls";
import { Ground } from "./ground";
import { clamp01, FOG, FOG_DENSITY, hot, Kit, mix, v3 } from "./kit";
import { buildGate, buildLandmarks, buildLooseThings, type Stop } from "./landmarks";
import { buildSkyline } from "./skyline";
import type { Sound } from "./sound";
import { buildTrail } from "./trail";
import { buildRain, buildSky, buildTraffic } from "./weather";

/** Seconds into the opening: when the light trail reaches the auto. */
const SIGN_ON = 2.3;
/** Degrees of view, top to bottom, on an upright phone. */
const TALL_FOV = 68;

export type Mode = "title" | "drive" | "os";
const STEP = 1 / 60, PAD = 5, START = { x: 2.6, z: 60 };

export class City {
  mode: Mode = "title";
  /** The stop the auto is parked on, if any. */
  here: string | null = null;
  onPlace: (id: string | null) => void = () => {};
  readonly stops: Stop[];
  readonly auto: Auto;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
  private readonly name = document.querySelector("#title h1")!;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly ground: Ground;
  private readonly kit: Kit;
  private readonly rain;
  private readonly trail: ReturnType<typeof buildTrail>;
  private readonly tick: ((t: number) => void)[];
  private readonly pads = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>();
  private readonly aim = v3(0, 3, 40);
  private time = 0;
  private last = 0;
  private lag = 0;
  private parked = 0;
  private quality = 2;
  private frames: number[] = [];
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  static async create(canvas: HTMLCanvasElement, controls: Controls, sound: Sound) {
    await Promise.all([
      RAPIER.init(),
      document.fonts.load('700 100px "Rajdhani"', "Aअ"), document.fonts.load('600 100px "Rajdhani"', "A"),
      document.fonts.load('700 100px "Baloo Tamma 2"', "ಅ"), document.fonts.load('400 100px "Departure Mono"', "A"),
    ]);
    const city = new City(canvas, controls, sound);
    await city.renderer.compileAsync(city.scene, city.camera);
    return city;
  }

  private constructor(private readonly canvas: HTMLCanvasElement, private readonly controls: Controls, private readonly sound: Sound) {
    const { scene } = this;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    scene.fog = new THREE.FogExp2(FOG, FOG_DENSITY * 0.65);
    scene.background = FOG;
    scene.add(new THREE.HemisphereLight(0x7480c8, 0x2a1a30, 1.5));
    const moon = new THREE.DirectionalLight(0x9fb4ff, 0.9);
    moon.position.set(-30, 60, 40);
    scene.add(moon);

    const kit = (this.kit = new Kit(scene, new RAPIER.World({ x: 0, y: -16, z: 0 }), RAPIER));
    kit.world.timestep = STEP;
    kit.solid(0, -0.5, 0, 200, 0.5, 200);
    for (const s of [-1, 1]) { kit.solid(s * 97, 5, 0, 1, 5, 97); kit.solid(0, 5, s * 97, 97, 5, 1); }

    const sky = buildSky(scene), skyline = buildSkyline(kit), traffic = buildTraffic(kit), gate = buildGate(kit);
    this.stops = buildLandmarks(kit);
    buildLooseThings(kit);
    this.rain = buildRain(scene);
    this.auto = new Auto(kit, START.x, START.z);
    this.trail = buildTrail(scene, START.x, START.z);
    for (const s of this.stops) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(PAD - 0.35, PAD, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: hot(places[s.id].color, 1.6) }));
      ring.position.set(s.pad.x, 0.05, s.pad.z);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(PAD - 0.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: new THREE.Color(places[s.id].color).multiplyScalar(0.07) }));
      ring.add(inner);
      scene.add(ring);
      this.pads.set(s.id, ring);
    }
    this.ground = new Ground(kit.glows);
    scene.add(this.ground.mesh);
    this.tick = [
      (t) => sky.update(t, this.camera), (t) => skyline.update(t), (t) => traffic.update(t), (t) => gate.update(t, this.mode !== "title"), (t) => this.rain.update(t, this.camera),
      ...this.stops.map((s) => (t: number) => { if (this.camera.position.distanceTo(s.site.group.position) < 120) s.site.update(t); }),
      () => this.ground.sync(),
    ];

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.92);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.camera.position.set(-3.4, 2.1, 69);
    this.resize();
    addEventListener("resize", () => this.resize());
  }

  private resize() {
    const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, [1, 1.25, 1.75][this.quality]);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.ground.resize(w * dpr * [0.25, 0.4, 0.5][this.quality], h * dpr * [0.25, 0.4, 0.5][this.quality]);
    this.ground.mirror = this.quality > 0;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    const frame = (ms: number) => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, (ms - this.last) / 1000 || STEP);
      this.last = ms;
      if (document.hidden) return;
      this.advance(dt);
      this.draw();
      this.watchSpeed(dt);
    };
    requestAnimationFrame(frame);
  }

  /** Steps down a quality level when the machine cannot keep up. */
  private watchSpeed(dt: number) {
    this.frames.push(dt);
    if (this.frames.length < 100) return;
    const typical = this.frames.sort((a, b) => a - b)[60];
    this.frames = [];
    if (typical > 1 / 38 && this.quality > 0) { this.quality--; this.resize(); }
  }

  /** Is this point on the auto's roof sign? Roomy enough for a thumb. */
  onSign(x: number, y: number) {
    if (this.mode !== "title") return false;
    const [a, b] = this.auto.signEnds().map((p) => p.project(this.camera)).map((p) => ({ x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }));
    const w = Math.abs(a.x - b.x);
    return Math.abs(x - (a.x + b.x) / 2) < Math.max(36, w * 0.65) && Math.abs(y - (a.y + b.y) / 2) < Math.max(24, w * 0.3);
  }

  /** The sign strikes as the headline lands, then stutters now and then so someone tries it. */
  private lightSign() {
    const t = this.time - SIGN_ON, stutter = Math.sin(t * 47) + Math.sin(t * 31) > 0.2 ? 1 : 0;
    if (this.calm || this.mode !== "title") this.auto.light(1);
    else this.auto.light(t < 0 ? 0 : t < 0.7 || (t > 4 && t % 7 < 0.45) ? stutter : 1);
  }

  advance(dt: number) {
    this.time += dt;
    this.lightSign();
    this.trail(this.time, dt, this.mode === "title", this.calm);
    this.lag = Math.min(this.lag + dt, STEP * 5);
    this.controls.read();
    while (this.lag >= STEP) {
      this.auto.step(STEP, this.controls);
      this.kit.world.step();
      this.auto.stepped(STEP);
      this.lag -= STEP;
    }
    this.auto.show(this.lag / STEP, dt);
    for (const { mesh, body } of this.kit.props) if (!body.isSleeping()) { const p = body.translation(), q = body.rotation(); mesh.position.set(p.x, p.y, p.z); mesh.quaternion.set(q.x, q.y, q.z, q.w); }
    this.findPlace(dt);
    this.moveCamera(dt);
    for (const f of this.tick) f(this.time);
    const a = this.auto;
    this.ground.update(this.time, { x: a.position.x, z: a.position.z, dx: a.forward.x, dz: a.forward.z, brake: a.braking });
    this.sound.update(a.speed, this.controls.gas);
  }

  private findPlace(dt: number) {
    const p = this.auto.position;
    const stop = this.mode === "title" ? undefined : this.stops.find((s) => Math.hypot(s.pad.x - p.x, s.pad.z - p.z) < PAD);
    const id = stop?.id ?? null;
    if (id !== this.here) { this.here = id; this.parked = 0; this.onPlace(id); }
    this.parked = stop && Math.abs(this.auto.speed) < 5 && !this.controls.moving ? this.parked + dt : 0;
    for (const [k, ring] of this.pads) { const s = 1 + 0.05 * Math.sin(this.time * 2.4); ring.scale.set(k === id ? 1.08 : s, 1, k === id ? 1.08 : s); }
  }

  private moveCamera(dt: number) {
    const { auto, camera } = this, fast = clamp01(Math.abs(auto.speed) / 30), tall = camera.aspect < 0.8;
    const want = v3(0, 0, 0), look = v3(0, 0, 0);
    const stop = this.here && this.parked > 0.35 ? this.stops.find((s) => s.id === this.here) : undefined;
    if (this.mode === "title") {
      const sway = this.calm ? 0 : Math.sin(this.time * 0.22);
      if (tall) {
        // Phones: tilt down until the wheels stand just above the name, however tall the text is.
        const up = 3, back = 14, wheels = this.name.getBoundingClientRect().top / innerHeight - 0.03;
        const tilt = Math.atan(up / (back - 1.3)) + Math.atan((1 - 2 * wheels) * Math.tan(THREE.MathUtils.degToRad(TALL_FOV / 2)));
        want.copy(auto.position).add(v3(-1.2, up, back));
        look.copy(want).add(v3(0, -Math.tan(tilt) * 28, -28));
      } else {
        want.copy(auto.position).add(v3(-5.6 + sway * 0.7, 1.9 + sway * 0.25, 8.4));
        look.copy(auto.position).add(v3(-3.2, 3.6, -16));
      }
    } else if (stop) {
      const dir = stop.focus.clone().sub(auto.position).setY(0).normalize(), side = v3(-dir.z, 0, dir.x);
      const far = tall ? 19 : 14.5;
      want.copy(auto.position).addScaledVector(dir, -far).addScaledVector(side, this.calm ? 2.5 : 2.5 + Math.sin(this.time * 0.3) * 1.2).add(v3(0, tall ? 7 : 4.9, 0));
      look.copy(auto.position).lerp(stop.focus, 0.66);
    } else {
      const back = auto.speed < -1.5 ? 1.15 : 1;
      want.copy(auto.position).addScaledVector(auto.forward, -(mix(8, 9.6, fast) + (tall ? 3.5 : 0)) * back).add(v3(0, mix(3.7, 3.3, fast) + (tall ? 1.6 : 0), 0));
      look.copy(auto.position).addScaledVector(auto.forward, 7).add(v3(0, 2.1, 0));
    }
    // Stay out of walls: pull the camera in along the line to the auto.
    const from = auto.position.clone().add(v3(0, 1.8, 0)), ray = want.clone().sub(from), len = ray.length();
    ray.divideScalar(len);
    const hit = this.kit.world.castRay(new RAPIER.Ray(from, ray), len, true, RAPIER.QueryFilterFlags.ONLY_FIXED);
    if (hit) want.copy(from).addScaledVector(ray, Math.max(2.5, hit.timeOfImpact - 0.6));
    const k = 1 - Math.exp(-dt * (this.mode === "title" ? 1.6 : stop ? 1.9 : 5.5));
    camera.position.lerp(want, k);
    camera.position.y = Math.max(0.7, camera.position.y);
    this.aim.lerp(look, 1 - Math.exp(-dt * (stop ? 2.2 : this.mode === "title" ? 2 : 8)));
    camera.lookAt(this.aim);
    const fov = (tall ? TALL_FOV : 54) + (this.controls.boost && !this.calm ? 9 : 0) * fast + fast * 5;
    if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
  }

  private draw() {
    if (this.ground.mirror) this.ground.reflect(this.renderer, this.scene, this.camera, [this.rain.mesh]);
    if (this.quality > 0) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  /** Puts the auto on a stop's pad. */
  go(id: string) {
    const s = this.stops.find((x) => x.id === id);
    if (!s) return false;
    this.auto.place(s.pad.x, s.pad.z, s.heading);
    this.camera.position.set(s.pad.x + Math.sin(s.heading) * 11, 5, s.pad.z + Math.cos(s.heading) * 11);
    this.aim.copy(s.focus);
    return true;
  }
  reset() { this.auto.place(START.x, START.z, 0); }
  get level() { return this.quality; }
  get size() { return { w: this.canvas.width, h: this.canvas.height }; }
}
