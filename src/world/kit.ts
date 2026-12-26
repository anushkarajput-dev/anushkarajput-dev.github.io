import * as THREE from "three";
import type RAPIER from "@dimforge/rapier3d-compat";

/** Colours of a monsoon night: ink above, sodium and magenta haze below. */
export const FOG = new THREE.Color(0x1b1735);
export const FOG_DENSITY = 0.0095;
export const PALETTE = {
  auto: 0xffc400, leaf: 0x18c37d, chilli: 0xff3d6e, sky: 0x38c6ff, ember: 0xff6a2b, violet: 0xa884ff, steel: 0x2a3148, ink: 0x10131f,
};

/** A colour pushed past white, so the bloom pass picks it up. */
export const hot = (hex: number, k = 2) => new THREE.Color(hex).multiplyScalar(k);

export const FONT = { display: '"Rajdhani"', kannada: '"Baloo Tamma 2"', mono: '"Departure Mono"' };
const ANY = `${FONT.display}, ${FONT.kannada}, sans-serif`;

/** A pool of light on the wet ground. The ground shader adds these up. */
export interface Glow { x: number; z: number; color: THREE.Color; radius: number; power: number }

export interface SignOptions { height?: number; color?: number; k?: number; font?: string; weight?: number; stack?: boolean; double?: boolean }

export function neon(text: string, o: SignOptions = {}): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const px = 128, pad = 40;
  const font = `${o.weight ?? 700} ${px}px ${o.font ?? ANY}`;
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d")!;
  const glyphs = o.stack ? [...new Intl.Segmenter().segment(text)].map((s) => s.segment) : [text];
  g.font = font;
  const width = Math.max(...glyphs.map((s) => g.measureText(s).width));
  const step = px * (o.stack ? 1.02 : 1.25);
  canvas.width = Math.ceil(width + pad * 2);
  canvas.height = Math.ceil(step * glyphs.length + pad * 2);
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const css = `#${new THREE.Color(o.color ?? 0xffffff).getHexString()}`;
  glyphs.forEach((s, i) => {
    const y = pad + step * (i + 0.5);
    g.shadowColor = css; g.shadowBlur = 34; g.fillStyle = css;
    g.fillText(s, canvas.width / 2, y);
    g.shadowBlur = 0; g.globalAlpha = 0.22; g.fillStyle = "#fff";
    g.fillText(s, canvas.width / 2, y);
    g.globalAlpha = 1;
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const h = o.height ?? 2;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry((h * canvas.width) / canvas.height, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: o.double ? THREE.DoubleSide : THREE.FrontSide }),
  );
  mesh.material.color.setScalar(o.k ?? 1.5);
  return mesh;
}

/** A screen that is redrawn from code. */
export class Screen {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  readonly g: CanvasRenderingContext2D;
  private readonly map: THREE.CanvasTexture;
  constructor(width: number, height: number, readonly w = 768, k = 1.15) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = Math.round((w * height) / width);
    this.g = canvas.getContext("2d")!;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: this.map, fog: false }));
    this.mesh.material.color.setScalar(k);
  }
  get h() { return this.g.canvas.height; }
  done() { this.map.needsUpdate = true; }
}

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const panels = new Map<number, THREE.MeshLambertMaterial>();
export const panel = (color: number) => {
  let m = panels.get(color);
  if (!m) panels.set(color, (m = new THREE.MeshLambertMaterial({ color })));
  return m;
};
export const lit = (hex: number, k = 2) => new THREE.MeshBasicMaterial({ color: hot(hex, k) });

export function box(w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeometry, material);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material) {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), material);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The same city every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What the city's parts share: the scene, the physics and the lights. */
export class Kit {
  readonly glows: Glow[] = [];
  readonly props: { mesh: THREE.Object3D; body: RAPIER.RigidBody }[] = [];
  constructor(readonly scene: THREE.Scene, readonly world: RAPIER.World, readonly R: typeof RAPIER) {}

  glow(x: number, z: number, color: number, radius: number, power = 1): Glow {
    const g = { x, z, color: new THREE.Color(color), radius, power };
    this.glows.push(g);
    return g;
  }
  solid(x: number, y: number, z: number, hx: number, hy: number, hz: number, turn = 0) {
    const c = this.R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.2).setRestitution(0.15);
    if (turn) c.setRotation({ x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) });
    this.world.createCollider(c);
  }
  /** Something the auto can knock over. */
  loose(mesh: THREE.Object3D, shape: RAPIER.ColliderDesc, x: number, y: number, z: number, density = 0.5) {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(0.3).setAngularDamping(0.6).setCanSleep(true));
    this.world.createCollider(shape.setDensity(density).setFriction(0.6).setRestitution(0.3), body);
    body.sleep();
    this.scene.add(mesh);
    mesh.position.set(x, y, z);
    this.props.push({ mesh, body });
    return body;
  }
}

/** A building with its own space: local +z is its front. */
export class Site {
  readonly group = new THREE.Group();
  update: (t: number) => void = () => {};
  constructor(readonly kit: Kit, readonly x: number, readonly z: number, readonly turn: number) {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = turn;
    kit.scene.add(this.group);
  }
  add<T extends THREE.Object3D>(o: T, x?: number, y?: number, z?: number, ry = 0): T {
    if (x !== undefined) o.position.set(x, y ?? 0, z ?? 0);
    if (ry) o.rotation.y = ry;
    this.group.add(o);
    return o;
  }
  at(lx: number, lz: number) {
    const s = Math.sin(this.turn), c = Math.cos(this.turn);
    return { x: this.x + lx * c + lz * s, z: this.z - lx * s + lz * c };
  }
  solid(lx: number, ly: number, lz: number, hx: number, hy: number, hz: number, extra = 0) {
    const p = this.at(lx, lz);
    this.kit.solid(p.x, ly, p.z, hx, hy, hz, this.turn + extra);
  }
  glow(lx: number, lz: number, color: number, radius: number, power = 1) {
    const p = this.at(lx, lz);
    return this.kit.glow(p.x, p.z, color, radius, power);
  }
}
