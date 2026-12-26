import * as THREE from "three";
import { box, FOG, FOG_DENSITY, hot, type Kit, lit, neon, PALETTE, panel, seeded } from "./kit";

interface Block { x: number; z: number; w: number; d: number; h: number; solid: boolean }

/** Every ordinary building: one draw call, with windows drawn in the shader. */
export function buildSkyline(kit: Kit) {
  const rnd = seeded(247);
  const blocks: Block[] = [];
  const put = (x: number, z: number, w: number, d: number, h: number, solid = true) => blocks.push({ x, z, w, d, h, solid });

  // Inside the four blocks: behind and beside each landmark.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (sx < 0 && sz < 0) continue; // the arena needs the whole block
    for (let i = 0; i < 4; i++) put(sx * 47, sz * (15 + i * 10.4), 9, 9.4, 12 + rnd() * 20);
    put(sx * 36, sz * 12, 9, 7, 9 + rnd() * 8);
    put(sx * 37, sz * 49.4, 9, 7.6, 13 + rnd() * 14);
    put(sx * 26, sz * 49.4, 9, 7.6, 8 + rnd() * 9);
  }
  // The outer edge, with gaps for the post office, the market and the metro.
  for (let a = -98; a <= 98; a += 11.5) {
    const w = 9 + rnd() * 2, h = () => 14 + rnd() * 34;
    put(a, 79, w, 12, h());
    if (Math.abs(a) > 17) put(a, -79, w, 12, h());
    if (Math.abs(a) > 25 && Math.abs(a) < 72) put(-79, a, 12, w, h());
  }
  // Far towers. Nobody reaches these.
  for (let i = 0; i < 210; i++) {
    const ang = rnd() * Math.PI * 2, r = 112 + rnd() * 150;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    if (Math.abs(x - 82) < 14 || Math.max(Math.abs(x), Math.abs(z)) < 100) continue;
    put(x, z, 10 + rnd() * 14, 10 + rnd() * 14, 26 + rnd() ** 2 * 95, false);
  }

  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const size = new Float32Array(blocks.length * 3), seed = new Float32Array(blocks.length);
  const tint = new Float32Array(blocks.length * 3);
  const tints = [PALETTE.chilli, PALETTE.sky, PALETTE.leaf, PALETTE.ember, PALETTE.violet, PALETTE.auto].map((c) => new THREE.Color(c));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFog: { value: FOG }, uDensity: { value: FOG_DENSITY } },
    vertexShader: /* glsl */ `
      attribute vec3 aSize, aTint; attribute float aSeed; varying vec3 vL, vN, vW, vSize, vTint; varying float vSeed;
      void main(){ vL = position*aSize; vN = normal; vSize = aSize; vSeed = aSeed; vTint = aTint;
        vec4 w = instanceMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uDensity; uniform vec3 uFog; varying vec3 vL, vN, vW, vSize, vTint; varying float vSeed;
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)+vSeed); p += dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        float dist = length(cameraPosition-vW); vec3 col = vec3(.020,.022,.040)*(1.+.5*vN.x);
        float up = vL.y/vSize.y;
        if(abs(vN.y)<.5){
          float u = abs(vN.x)>.5 ? vL.z+vSize.z*.5 : vL.x+vSize.x*.5; float wide = abs(vN.x)>.5 ? vSize.z : vSize.x;
          float cols = floor(wide/1.7); vec2 g = vec2(u/wide*cols, vL.y/3.1); vec2 c = floor(g), f = fract(g);
          float side = vN.x*3.+vN.z*7.; float h = hash(c+side), h2 = hash(c*1.7+side+5.);
          vec2 aa = fwidth(g)*.8+.001; float lod = smoothstep(.9,.25,max(aa.x,aa.y));
          float w = smoothstep(.16-aa.x,.16+aa.x,f.x)*smoothstep(.84+aa.x,.84-aa.x,f.x)*smoothstep(.24-aa.y,.24+aa.y,f.y)*smoothstep(.80+aa.y,.80-aa.y,f.y);
          float office = step(.55,fract(vSeed*7.7)); float on = office>.5 ? step(.52,hash(vec2(1.,c.y)+side)*.6+h*.4) : step(.66,h);
          if(h2>.985) on *= step(.35,fract(uTime*(2.+h*5.)+h));
          vec3 warm = mix(vec3(1.,.60,.24),vec3(1.,.80,.52),h2), cool = mix(vec3(.45,.75,1.),vTint,.35);
          vec3 glow = mix(warm,cool,office)*(.25+.85*h2*h2)*(.6+.5*f.y);
          col += vec3(.012,.013,.024)*step(f.y,.10);
          col += mix(glow*on*w, glow*.13, 1.-lod)*step(3.1,vL.y);
          // Shopfronts at street level
          float shop = step(vL.y,3.0)*step(.25,vL.y); float unit = floor(u/4.2); float hs = hash(vec2(unit,side));
          col += shop*step(.35,hs)*mix(vTint,vec3(1.,.72,.4),step(.6,hs))*(.12+.55*smoothstep(1.,2.9,vL.y))*step(.06,fract(u/4.2));
          // One lit edge per building
          float ed = min(u,wide-u); if(fract(vSeed*3.3)>.52) col += vTint*(smoothstep(.16+fwidth(u),.10,ed))*1.5;
          col += vTint*smoothstep(.35,.0,vSize.y-vL.y)*step(.4,fract(vSeed*5.1))*1.3;
          col *= .35+.65*smoothstep(0.,6.,vL.y+3.);
        }
        float fog = 1.-exp(-dist*dist*uDensity*uDensity*.42); vec3 haze = mix(uFog*1.25+vec3(.10,.03,.04)*(1.-min(up*1.6,1.)), uFog, clamp(vW.y/70.,0.,1.));
        gl_FragColor = vec4(mix(col,haze,fog),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, blocks.length);
  const m = new THREE.Matrix4();
  blocks.forEach((b, i) => {
    mesh.setMatrixAt(i, m.makeScale(b.w, b.h, b.d).setPosition(b.x, 0, b.z));
    size.set([b.w, b.h, b.d], i * 3);
    seed[i] = rnd();
    tints[Math.floor(rnd() * tints.length)].toArray(tint, i * 3);
    if (b.solid) kit.solid(b.x, b.h / 2, b.z, b.w / 2, b.h / 2, b.d / 2);
  });
  geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 3));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
  geometry.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
  mesh.frustumCulled = false;
  kit.scene.add(mesh);

  // Blade signs, in the city's languages and mine.
  const blades: [string, number, number, number, number, number][] = [
    // text, colour, x, y, z, turn
    ["ಕಾಫಿ", PALETTE.ember, 11.2, 7.5, 53, 0], ["चाय 24×7", PALETTE.leaf, -21.3, 6, 53.4, 0],
    ["ದೋಸೆ", PALETTE.auto, -31, 5.6, 15.7, 0], ["SKIP LOCKED", PALETTE.sky, 31.2, 7, 12, Math.PI / 2],
    ["p99", PALETTE.chilli, 42.2, 11, 20, 0], ["ನಮ್ಮ ಬೆಂಗಳೂರು", PALETTE.chilli, -42.2, 12, 20, 0],
    ["CP-SAT", PALETTE.auto, 42.2, 12, -26, 0], ["RAG", PALETTE.leaf, -31.4, 6, 52.4, 0],
    ["ASYNC", PALETTE.violet, 42.2, 11, -44, 0], ["TOKENS", PALETTE.ember, 31.2, 6.5, -12, Math.PI / 2],
  ];
  for (const [text, color, x, y, z, turn] of blades) {
    const s = neon(text, { stack: !/[ऀ-ൿ]/.test(text) , height: /[ऀ-ൿ]/.test(text) ? 2.4 : Math.min(9, text.length * 1.15), color, double: true });
    s.position.set(x, y, z);
    s.rotation.y = turn;
    kit.scene.add(s);
  }

  // Red lamps on the tallest roofs.
  const tall = blocks.filter((b) => b.h > 44);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 6, 6), lit(0xff2a2a, 3), tall.length);
  tall.forEach((b, i) => lamps.setMatrixAt(i, m.makeTranslation(b.x, b.h + 0.8, b.z)));
  lamps.frustumCulled = false;
  kit.scene.add(lamps);

  // Street lamps along the avenues.
  const poles: [number, number, number][] = [];
  for (const a of [-55, -14, 14, 51]) for (const s of [-1, 1]) { poles.push([s * 8.2, a, s]); }
  for (const [x, z, s] of poles) {
    const g = new THREE.Group();
    g.add(box(0.16, 6.4, 0.16, panel(PALETTE.steel), 0, 3.2, 0), box(2.2, 0.12, 0.2, panel(PALETTE.steel), -s * 1.0, 6.4, 0), box(1.5, 0.07, 0.26, lit(0xffb25e, 3.2), -s * 1.3, 6.3, 0));
    g.position.set(x, 0, z);
    kit.scene.add(g);
    kit.solid(x, 3, z, 0.12, 3, 0.12);
  }
  for (const z of [-26, 26, 50]) kit.glow(0, z, 0xffa04a, 17, 0.75);
  for (const x of [-34, 34]) kit.glow(x, 0, 0xffa04a, 18, 0.6);

  return { update(t: number) { material.uniforms.uTime.value = t; (lamps.material as THREE.MeshBasicMaterial).color.copy(hot(0xff2a2a, 1 + 2.6 * Math.max(0, Math.sin(t * 2.2)))); } };
}
