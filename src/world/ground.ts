import * as THREE from "three";
import { FOG, FOG_DENSITY, type Glow } from "./kit";

const MAX_GLOWS = 28;

const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return noise(p)*.5 + noise(p*2.03)*.25 + noise(p*4.1)*.125 + noise(p*8.2)*.0625; }
`;

/** Wet streets. The city is rendered once more from below, and this shader
 *  smears that picture across the puddles. */
export class Ground {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private readonly eye = new THREE.PerspectiveCamera();
  private readonly look = new THREE.Vector3();
  private readonly u;

  constructor(glows: Glow[]) {
    const list = [...glows].sort((a, b) => b.radius * b.power - a.radius * a.power).slice(0, MAX_GLOWS);
    const pos = Array.from({ length: MAX_GLOWS }, () => new THREE.Vector4());
    const col = Array.from({ length: MAX_GLOWS }, () => new THREE.Color(0));
    this.u = {
      uReflection: { value: this.target.texture }, uMatrix: { value: new THREE.Matrix4() }, uMirror: { value: 1 },
      uTime: { value: 0 }, uFog: { value: FOG }, uDensity: { value: FOG_DENSITY },
      uGlow: { value: pos }, uGlowColor: { value: col },
      uCar: { value: new THREE.Vector4(0, 0, 0, -1) }, uBrake: { value: 0 }, uUnder: { value: new THREE.Color(0x14e0a0) },
    };
    this.sync = () => list.forEach((g, i) => { pos[i].set(g.x, g.z, g.radius, g.power); col[i].copy(g.color); });
    this.sync();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `
        uniform mat4 uMatrix; varying vec4 vR; varying vec3 vW;
        void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vR = uMatrix*w; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uReflection; uniform float uTime, uDensity, uMirror, uBrake; uniform vec3 uFog, uUnder;
        uniform vec4 uGlow[${MAX_GLOWS}]; uniform vec3 uGlowColor[${MAX_GLOWS}]; uniform vec4 uCar;
        varying vec4 vR; varying vec3 vW;
        ${NOISE}
        float road(float v){ return min(abs(v), min(abs(v-60.), abs(v+60.))); }
        vec2 rings(vec2 p){ // raindrops landing
          vec2 n = vec2(0.);
          for(int k=0;k<2;k++){ vec2 q = p*(k==0?1.1:1.9)+float(k)*7.3; vec2 c = floor(q); vec2 f = fract(q)-.5;
            float h = hash(c+float(k)); float a = fract(uTime*.9+h); vec2 o = (vec2(hash(c+3.1),hash(c+9.7))-.5)*.5; vec2 d = f-o; float l = length(d);
            float w = sin((l-a*.45)*60.)*smoothstep(.09,.0,abs(l-a*.45))*(1.-a); n += normalize(d+1e-4)*w; }
          return n; }
        void main(){
          vec2 p = vW.xz; float dist = length(cameraPosition-vW);
          float inside = step(max(abs(p.x),abs(p.y)), 67.);
          float rx = road(p.x), rz = road(p.y);
          float d = min(rx,rz); float cross_ = step(max(rx,rz), 7.);
          float onRoad = inside*step(d,7.);
          float grain = fbm(p*1.7), big = fbm(p*.11+4.);
          vec3 asphalt = vec3(.020,.022,.032)*(.55+grain);
          vec2 tile = abs(fract(p*.5)-.5); float joint = smoothstep(.47,.5,max(tile.x,tile.y))*smoothstep(90.,20.,dist);
          vec3 paving = vec3(.040,.040,.058)*(.6+.7*grain)*(1.-.6*joint)*(.8+.4*hash(floor(p*.5)));
          vec3 base = mix(paving, asphalt, onRoad);
          // Road paint, worn by traffic
          float along = rx<rz ? p.y : p.x; float worn = smoothstep(.2,.55,grain+.12);
          float aa = fwidth(d)+.01;
          float dash_ = (1.-smoothstep(.09,.09+aa,d))*step(fract(along/6.),.5);
          float edge = 1.-smoothstep(.07,.07+aa,abs(d-6.4));
          float zebra = step(7.4,max(rx,rz))*step(max(rx,rz),10.2)*step(d,6.)*step(fract((rx<rz?p.x:p.y)*.62),.5);
          float paint = onRoad*(1.-cross_)*worn*max(max(dash_,edge),zebra);
          base = mix(base, vec3(.20,.19,.16), paint*.85);
          // Light
          vec3 light = vec3(.55,.50,.95)*.55;
          for(int i=0;i<${MAX_GLOWS};i++){ vec2 q = p-uGlow[i].xy; float r = uGlow[i].z; float x = clamp(1.-dot(q,q)/(r*r),0.,1.); light += uGlowColor[i]*uGlow[i].w*x*x*7.; }
          vec2 v = p-uCar.xy; float f = dot(v,uCar.zw), s = abs(v.x*uCar.w-v.y*uCar.z); float l2 = dot(v,v);
          float beam = smoothstep(1.2,3.5,f)*exp(-max(f,0.)*.075)*smoothstep(.62,.05,s/(max(f,0.)+1.5));
          light += vec3(1.,.86,.62)*beam*9.;
          light += vec3(1.,.08,.05)*exp(-(l2+f*3.4+3.)*.35)*(1.+uBrake*6.);
          light *= 1.-.85*exp(-(s*s*1.3+f*f*.42));
          vec3 col = base*light + uUnder*exp(-(s*s*.9+f*f*.3))*.22;
          // Kerb lights
          float strip = (1.-smoothstep(.05,.05+aa,abs(d-7.15)))*(1.-step(max(rx,rz),7.3))*inside;
          col += vec3(.05,.95,.75)*strip*(.35+.25*sin(along*.15-uTime*1.6));
          // Puddles
          float wet = smoothstep(.40,.56,big+.12*grain);
          vec3 view = normalize(cameraPosition-vW); float fres = pow(1.-max(view.y,0.),2.5);
          if(uMirror>.5){
            vec2 n = (vec2(noise(p*2.3+uTime*.4),noise(p*2.3+19.-uTime*.4))-.5)*mix(.030,.007,wet) + rings(p)*.010*wet*smoothstep(38.,8.,dist);
            vec2 uv = vR.xy/vR.w + n; float smear = mix(.050,.008,wet); vec3 m = vec3(0.); float tot = 0.;
            for(int k=-4;k<=4;k++){ float o = float(k)+hash(p*31.+float(k))*.9; float w = exp(-o*o*.09); m += min(texture2D(uReflection, uv+vec2(0.,o*smear*.5)).rgb, vec3(4.))*w; tot += w; }
            col += m/tot*mix(.20,.80,wet)*mix(.28,1.,fres)*(1.-.5*paint);
          } else col += uFog*mix(.1,.7,wet)*fres;
          col = mix(col, uFog, 1.-exp(-dist*dist*uDensity*uDensity));
          gl_FragColor = vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
  }

  /** Copies changed glows (flicker, alarms) into the shader. */
  sync: () => void;

  resize(w: number, h: number) { this.target.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))); }
  set mirror(on: boolean) { this.u.uMirror.value = on ? 1 : 0; }
  get mirror() { return this.u.uMirror.value === 1; }

  update(t: number, car: { x: number; z: number; dx: number; dz: number; brake: number }) {
    this.u.uTime.value = t;
    this.u.uCar.value.set(car.x, car.z, car.dx, car.dz);
    this.u.uBrake.value = car.brake;
  }

  reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, hide: THREE.Object3D[]) {
    const { eye, look } = this;
    camera.updateMatrixWorld();
    eye.position.setFromMatrixPosition(camera.matrixWorld);
    look.set(0, 0, -1).transformDirection(camera.matrixWorld).add(eye.position);
    eye.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    eye.position.y *= -1; look.y *= -1; eye.up.y *= -1;
    eye.lookAt(look);
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.updateMatrixWorld();
    // A mirrored view flips left and right; this matrix flips them back.
    this.u.uMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const seen = hide.map((o) => o.visible);
    this.mesh.visible = false;
    hide.forEach((o) => { o.visible = false; });
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    hide.forEach((o, i) => { o.visible = seen[i]; });
    this.mesh.visible = true;
  }
}
