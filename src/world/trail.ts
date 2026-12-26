import * as THREE from "three";
import { clamp01, ease, FOG_DENSITY, v3 } from "./kit";

/** Seconds the light takes to come down the street, go round once and stop at the auto. */
const FROM = 0.3, TO = 2.3;

/** The auto's own tail lights as a long exposure: down the street, one loop, then parked. */
export function buildTrail(scene: THREE.Scene, x: number, z: number) {
  const path: THREE.Vector3[] = [-70, -40, -10, 15, 34, 46].map((far) => v3(-1.7, 0, far));
  for (let k = 0; k <= 30; k++) {
    const u = k / 30, a = -Math.PI / 2 + u * Math.PI * 2.5, r = 4.3 - 1.5 * u * u;
    path.push(v3(x + Math.sin(a) * r, 0, z + Math.cos(a) * r));
  }
  const route = new THREE.CatmullRomCurve3(path, false, "centripetal");
  const u = { uHead: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, uFog: { value: FOG_DENSITY * 0.65 } };
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying float vU; varying float vFar; void main() { vU = uv.x; vec4 p = modelViewMatrix * vec4(position, 1.); vFar = -p.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float uHead, uTime, uFade, uFog, uPower; varying float vU; varying float vFar;
      void main() {
        float drawn = smoothstep(uHead, uHead - .015, vU), ends = smoothstep(0., .12, vU) * smoothstep(1., .84, vU);
        float pulse = fract(uTime * .16), near = vU - pulse * 1.3 + .15;
        float glow = .7 + .9 * smoothstep(-.16, 0., near) * smoothstep(.012, 0., near) + 1.2 * smoothstep(.03, 0., abs(vU - uHead)) * step(uHead, 1.);
        gl_FragColor = vec4(mix(vec3(1., .035, .012), vec3(1., .16, .05), clamp(glow - .9, 0., 1.)) * 1.5 * uPower * glow * drawn * ends * uFade * exp(-pow(uFog * vFar, 2.)), 1.);
      }`,
  });
  const group = new THREE.Group(), up = v3(0, 1, 0);
  // Two lamps, each a few hair-thin strands the way film records them: sideways, height, thickness, strength
  for (const [side, height, thick, power] of [[-0.55, 0.78, 0.011, 1], [0.55, 0.78, 0.011, 1], [-0.49, 0.74, 0.006, 0.5], [0.6, 0.83, 0.006, 0.5], [-0.62, 0.7, 0.005, 0.3], [0.5, 0.71, 0.005, 0.3]]) {
    const line = route.getSpacedPoints(260).map((p, i) => {
      const n = route.getTangentAt(i / 260).cross(up).normalize();
      return p.addScaledVector(n, side).setY(height);
    });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 700, thick, 5), Object.assign(material.clone(), { uniforms: { ...u, uPower: { value: power } } })));
  }
  scene.add(group);
  return (t: number, dt: number, on: boolean, calm: boolean) => {
    if (!group.visible) return;
    u.uTime.value = calm ? 0 : t;
    u.uHead.value = calm ? 1.1 : ease(clamp01((t - FROM) / (TO - FROM))) * 1.05;
    u.uFade.value = clamp01(u.uFade.value + (on ? dt : -dt) * 2);
    group.visible = on || u.uFade.value > 0;
  };
}
