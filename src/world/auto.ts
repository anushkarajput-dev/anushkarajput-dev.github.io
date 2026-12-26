import * as THREE from "three";
import type RAPIER from "@dimforge/rapier3d-compat";
import { box, clamp01, type Kit, lit, mix, neon, PALETTE, panel, rod, v3 } from "./kit";

export interface Drive { gas: number; turn: number; brake: boolean; boost: boolean }

const SCALE = 1.28;
const WHEEL = 0.36;

function profile(points: [number, number][], width: number, material: THREE.Material, nose = 1) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 2 });
  g.translate(0, 0, -width / 2);
  // An auto narrows towards its single front wheel.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * mix(1, nose, clamp01((p.getX(i) - 0.45) / 0.8)));
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

/** The auto-rickshaw, facing +x before it is turned to face -z. */
function buildAuto() {
  const root = new THREE.Group(), shell = new THREE.Group();
  const paint = new THREE.MeshPhongMaterial({ color: 0x0f9a5e, emissive: 0x04291a, specular: 0x99ffdd, shininess: 60 });
  const roof = new THREE.MeshPhongMaterial({ color: 0xffbe0a, emissive: 0x3a2600, specular: 0xffe9a0, shininess: 40 });
  const dark = panel(0x141824), steel = panel(0x5d6880);
  shell.add(profile([[-1.32, 0.36], [-1.38, 1.0], [-0.55, 1.0], [-0.46, 0.46], [0.36, 0.46], [0.5, 0.98], [0.8, 1.04], [1.1, 0.86], [1.27, 0.55], [1.18, 0.36]], 1.2, paint, 0.62));
  shell.add(profile([[-1.42, 1.02], [-1.37, 1.7], [-1.14, 1.9], [0.42, 1.92], [0.64, 1.79], [0.58, 1.71], [0.38, 1.79], [-1.0, 1.77], [-1.2, 1.6], [-1.26, 1.02]], 1.26, roof));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.78), new THREE.MeshPhongMaterial({ color: 0x0d2230, specular: 0xffffff, shininess: 120, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  glass.position.set(0.72, 1.4, 0);
  glass.rotation.set(0, Math.PI / 2, 0);
  glass.rotateX(-0.24);
  shell.add(glass);
  for (const s of [-1, 1]) {
    shell.add(rod(v3(0.8, 1.02, s * 0.5), v3(0.6, 1.78, s * 0.58), 0.03, dark));
    shell.add(rod(v3(-0.5, 1.0, s * 0.62), v3(-0.5, 1.8, s * 0.62), 0.028, dark));
    shell.add(box(1.95, 0.035, 0.03, lit(PALETTE.auto, 2.6), -0.36, 1.86, s * 0.68));
    shell.add(box(0.8, 0.045, 0.03, lit(0x14ffb0, 2.4), -0.95, 0.62, s * 0.66));
    shell.add(box(0.05, 0.09, 0.2, lit(0xff0a1c, 2.4), -1.41, 0.86, s * 0.44));
    shell.add(box(0.06, 0.06, 0.12, lit(0xff8a10, 2), 1.13, 0.88, s * 0.3));
  }
  // Seats and the driver
  shell.add(box(0.5, 0.16, 1.05, panel(0x3b1420), -0.9, 0.78, 0), box(0.14, 0.5, 1.05, panel(0x3b1420), -1.12, 1.06, 0), box(0.34, 0.14, 0.5, panel(0x3b1420), -0.05, 0.78, 0));
  shell.add(box(0.26, 0.5, 0.4, panel(0x8a7443), -0.03, 1.08, 0));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), panel(0x20242f));
  head.position.set(0.0, 1.47, 0);
  shell.add(head, box(0.06, 0.055, 0.24, lit(PALETTE.sky, 3), 0.13, 1.49, 0));
  shell.add(rod(v3(0.52, 1.0, 0), v3(0.42, 1.12, 0), 0.02, dark), box(0.03, 0.03, 0.62, dark, 0.42, 1.14, 0));
  // One round headlamp, as on the real thing
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), lit(0xfff1cf, 5));
  lamp.rotation.z = Math.PI / 2 - 0.5;
  lamp.position.set(1.2, 0.74, 0);
  shell.add(lamp);
  // The meter flag: also the reason for this site
  const hire = neon("FOR HIRE", { height: 0.34, color: 0xff3d2e, k: 1.5 });
  hire.position.set(0.7, 2.06, 0);
  hire.rotation.y = Math.PI / 2;
  shell.add(box(0.06, 0.22, 0.86, dark, 0.66, 2.05, 0), hire);
  const behind = hire.clone();
  behind.position.x = 0.62;
  behind.rotation.y = -Math.PI / 2;
  shell.add(behind);
  const hired = neon("HIRED?", { height: 0.34, color: 0x2ee6a6, k: 1.5 });
  hired.position.copy(hire.position); hired.rotation.copy(hire.rotation);
  const hiredBehind = hired.clone();
  hiredBehind.position.copy(behind.position); hiredBehind.rotation.copy(behind.rotation);
  hired.visible = hiredBehind.visible = false;
  shell.add(hired, hiredBehind);
  const horn = neon("HORN OK PLEASE", { height: 0.3, color: PALETTE.auto, k: 1.35 });
  horn.position.set(-1.47, 1.22, 0);
  horn.rotation.y = -Math.PI / 2;
  const plate = neon("KA 01 AI 2026", { height: 0.2, color: 0xffffff, k: 0.8, font: '"Departure Mono"', weight: 400 });
  plate.position.set(-1.45, 0.52, 0);
  plate.rotation.y = -Math.PI / 2;
  shell.add(horn, plate, box(0.05, 0.1, 1.24, steel, -1.4, 0.36, 0));
  shell.add(box(0.5, 0.04, 0.34, dark, 1.02, 0.52, 0));
  root.add(shell);

  const wheels: THREE.Group[] = [];
  for (const [x, z] of [[0.92, 0], [-0.82, -0.56], [-0.82, 0.56]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL * 0.8, WHEEL * 0.8, 0.17, 20), panel(0x0b0d13));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL * 0.5, 0.022, 6, 22), lit(PALETTE.auto, 1.9));
    tyre.rotation.x = Math.PI / 2;
    const rim2 = rim.clone();
    rim.position.z = 0.09; rim2.position.z = -0.09;
    spin.add(tyre, rim, rim2, box(0.05, WHEEL, 0.19, steel));
    pivot.position.set(x, WHEEL * 0.8, z);
    pivot.add(spin);
    root.add(pivot);
    wheels.push(pivot);
  }
  root.rotation.y = Math.PI / 2;
  root.scale.setScalar(SCALE);
  const group = new THREE.Group();
  group.add(root);
  return { group, shell, wheels, sign: { off: [hire, behind], on: [hired, hiredBehind] } };
}

export class Auto {
  readonly body: RAPIER.RigidBody;
  readonly group: THREE.Group;
  readonly position = new THREE.Vector3();
  readonly forward = new THREE.Vector3(0, 0, -1);
  speed = 0;
  braking = 0;
  private readonly car: RAPIER.DynamicRayCastVehicleController;
  private readonly shell: THREE.Group;
  private readonly wheels: THREE.Group[];
  private readonly sign: ReturnType<typeof buildAuto>["sign"];
  private steer = 0;
  private roll = 0;
  private spin = 0;
  private stuck = 0;
  private readonly from = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private readonly to = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  private static readonly RIDE = 0.775;

  constructor(kit: Kit, x: number, z: number) {
    const { R, world } = kit;
    const built = buildAuto();
    this.group = built.group; this.shell = built.shell; this.wheels = built.wheels; this.sign = built.sign;
    kit.scene.add(this.group);
    this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, 1.1, z).setCanSleep(false).setLinearDamping(0.12).setAngularDamping(1.4));
    world.createCollider(R.ColliderDesc.roundCuboid(0.7, 0.42, 1.5, 0.12).setTranslation(0, 0.12, 0).setDensity(0).setFriction(0.1).setRestitution(0.2), this.body);
    this.body.setAdditionalMassProperties(160, { x: 0, y: -0.45, z: 0 }, { x: 90, y: 95, z: 60 }, { x: 0, y: 0, z: 0, w: 1 }, true);
    this.car = world.createVehicleController(this.body);
    for (const [wx, wz] of [[-0.68, -1.15], [0.68, -1.15], [-0.72, 1.1], [0.72, 1.1]]) {
      const i = this.car.numWheels();
      this.car.addWheel({ x: wx, y: -0.1, z: wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.42, WHEEL);
      this.car.setWheelSuspensionStiffness(i, 34);
      this.car.setWheelSuspensionCompression(i, 3.6);
      this.car.setWheelSuspensionRelaxation(i, 4.6);
      this.car.setWheelMaxSuspensionTravel(i, 0.3);
      this.car.setWheelSideFrictionStiffness(i, 1);
    }
    this.place(x, z, 0);
  }

  /** The roof sign: 1 is lit, 0 is dark. */
  light(k: number) { this.sign.off[0].material.color.setScalar(0.12 + 1.38 * k); }
  /** Someone clicked it. */
  hire() { for (const s of this.sign.off) s.visible = false; for (const s of this.sign.on) s.visible = true; }
  /** The sign's two ends, for working out where it is on screen. */
  signEnds() { return [-0.5, 0.5].map((z) => this.sign.off[1].parent!.localToWorld(v3(0.66, 2.06, z))); }

  /** heading 0 faces north (-z). */
  place(x: number, z: number, heading: number) {
    const q = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), heading);
    this.body.setTranslation({ x, y: Auto.RIDE + 0.15, z }, true);
    this.body.setRotation(q, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steer = 0;
    this.read(this.to);
    this.from.p.copy(this.to.p); this.from.q.copy(this.to.q);
    this.show(1, 0);
  }

  private read(s: { p: THREE.Vector3; q: THREE.Quaternion }) {
    const p = this.body.translation(), q = this.body.rotation();
    s.p.set(p.x, p.y, p.z); s.q.set(q.x, q.y, q.z, q.w);
  }

  /** One fixed physics step. Call before the world steps. */
  step(dt: number, d: Drive) {
    const v = this.body.linvel();
    const speed = v.x * this.forward.x + v.z * this.forward.z;
    this.speed = speed;
    const top = d.boost ? 34 : 21, fast = clamp01(Math.abs(speed) / 26);
    const against = d.gas * speed < -0.5;
    let force = 0;
    if (d.gas > 0 && speed < top) force = d.gas * (d.boost ? 1500 : 980) * (1 - 0.55 * clamp01(speed / top));
    if (d.gas < 0 && speed > -9) force = d.gas * 760;
    this.braking = d.brake || against ? 1 : 0;
    const limit = mix(0.62, 0.15, Math.sqrt(fast));
    this.steer += (d.turn * limit - this.steer) * Math.min(1, dt * (d.turn ? 7 : 11));
    for (let i = 0; i < 4; i++) {
      const front = i < 2;
      this.car.setWheelSteering(i, front ? this.steer : 0);
      this.car.setWheelEngineForce(i, front ? 0 : -force);
      this.car.setWheelBrake(i, d.brake ? (front ? 5 : 9) : against ? 11 : d.gas === 0 ? 1.6 : 0);
      this.car.setWheelFrictionSlip(i, front ? 2.6 : d.brake && Math.abs(speed) > 6 ? 0.9 : 2.3);
    }
    this.car.updateVehicle(dt);
    // An auto that keeps falling over is realistic, but not fun.
    const w = this.body.angvel();
    this.body.setAngvel({ x: w.x * 0.93, y: w.y, z: w.z * 0.93 }, true);
  }

  /** Call after the world steps. */
  stepped(dt: number) {
    this.from.p.copy(this.to.p); this.from.q.copy(this.to.q);
    this.read(this.to);
    const up = v3(0, 1, 0).applyQuaternion(this.to.q).y;
    this.stuck = up < 0.45 ? this.stuck + dt : 0;
    if (this.stuck > 1.2 || this.to.p.y < -3) this.place(this.to.p.x, this.to.p.z, Math.atan2(-this.forward.x, -this.forward.z));
  }

  show(alpha: number, dt: number) {
    this.group.position.lerpVectors(this.from.p, this.to.p, alpha);
    this.position.copy(this.group.position);
    this.group.quaternion.slerpQuaternions(this.from.q, this.to.q, alpha);
    this.group.translateY(-Auto.RIDE);
    this.forward.set(0, 0, -1).applyQuaternion(this.group.quaternion);
    this.forward.y = 0; this.forward.normalize();
    // Lean out of corners, on soft springs
    this.roll += (this.steer * clamp01(Math.abs(this.speed) / 14) * 0.24 - this.roll) * Math.min(1, dt * 7);
    this.shell.rotation.x = this.roll;
    this.shell.position.y = Math.sin(performance.now() * 0.045) * 0.006;
    this.spin -= (this.speed * dt) / (WHEEL * SCALE * 0.8);
    this.wheels.forEach((w, i) => { if (i === 0) w.rotation.y = this.steer; w.children[0].rotation.z = this.spin; });
  }
}
