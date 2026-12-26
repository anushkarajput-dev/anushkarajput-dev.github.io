import * as THREE from "three";
import { FOG, hot, type Kit, seeded } from "./kit";

export function buildSky(scene: THREE.Scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uTime: { value: 0 }, uFog: { value: FOG } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uFog; varying vec3 vD;
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 d = normalize(vD); float y = max(d.y,0.);
        vec3 c = mix(uFog*1.25+vec3(.10,.03,.04), vec3(.055,.030,.115), smoothstep(0.,.20,y)); c = mix(c, vec3(.010,.016,.045), smoothstep(.12,.62,y));
        vec2 p = d.xz/(y+.16)*1.2+uTime*.012; float n = noise(p)*.5+noise(p*2.1)*.3+noise(p*4.3)*.2;
        c += vec3(.26,.07,.13)*smoothstep(.42,.85,n)*smoothstep(.02,.22,y)*smoothstep(.75,.18,y)*.55;
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), material);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
  return { mesh: sky, update(t: number, camera: THREE.Camera) { material.uniforms.uTime.value = t; sky.position.copy(camera.position); } };
}

export function buildRain(scene: THREE.Scene) {
  const N = 1500, rnd = seeded(9), a = new Float32Array(N * 6), end = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const p = [rnd() * 60, rnd() * 26, rnd() * 60];
    a.set([...p, ...p], i * 6);
    end[i * 2 + 1] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(a, 3));
  g.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uEye: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */ `
      attribute float aEnd; uniform float uTime; uniform vec3 uEye; varying float vA;
      void main(){ vec3 p = position; p.y -= uTime*(24.+mod(position.x*7.,6.)); p.x += uTime*1.4;
        vec3 o = uEye-vec3(30.,9.,30.); p = mod(p-o,vec3(60.,26.,60.))+o; p.y += aEnd*.75; p.x -= aEnd*.05;
        float d = length(p-uEye); vA = smoothstep(1.5,5.,d)*smoothstep(32.,12.,d)*(1.-aEnd*.7); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(.55,.68,1.)*vA*.30,1.); }`,
  });
  const rain = new THREE.LineSegments(g, material);
  rain.frustumCulled = false;
  scene.add(rain);
  return { mesh: rain, update(t: number, camera: THREE.Camera) { material.uniforms.uTime.value = t; material.uniforms.uEye.value.copy(camera.position); } };
}

/** Flying cars, in lanes between the towers. */
export function buildTraffic(kit: Kit) {
  const N = 90, rnd = seeded(31);
  const lanes = Array.from({ length: N }, (_, i) => ({
    alongX: i % 2 === 0, off: [-58, -22, 24, 62][Math.floor(rnd() * 4)] + rnd() * 3, y: 26 + Math.floor(rnd() * 4) * 7 + rnd(), v: (9 + rnd() * 9) * (rnd() > 0.5 ? 1 : -1), p: rnd() * 400,
  }));
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.6, 1.1), new THREE.MeshLambertMaterial({ color: 0x20263a }), N);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.22, 0.95), new THREE.MeshBasicMaterial({ color: hot(0xfff0d0, 3), fog: false }), N);
  const tail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.2, 0.95), new THREE.MeshBasicMaterial({ color: hot(0xff2030, 3), fog: false }), N);
  for (const m of [body, head, tail]) { m.frustumCulled = false; kit.scene.add(m); }
  const o = new THREE.Object3D(), h = new THREE.Matrix4(), front = new THREE.Matrix4().makeTranslation(1.32, 0, 0), back = new THREE.Matrix4().makeTranslation(-1.32, 0, 0);
  return { update(t: number) {
    lanes.forEach((l, i) => {
      const s = ((((l.p + l.v * t) % 400) + 400) % 400) - 200;
      o.position.set(l.alongX ? s : l.off, l.y + Math.sin(t + i) * 0.2, l.alongX ? l.off : s);
      o.rotation.y = l.alongX ? (l.v > 0 ? 0 : Math.PI) : l.v > 0 ? -Math.PI / 2 : Math.PI / 2;
      o.updateMatrix();
      body.setMatrixAt(i, o.matrix);
      head.setMatrixAt(i, h.multiplyMatrices(o.matrix, front));
      tail.setMatrixAt(i, h.multiplyMatrices(o.matrix, back));
    });
    for (const m of [body, head, tail]) m.instanceMatrix.needsUpdate = true;
  } };
}
