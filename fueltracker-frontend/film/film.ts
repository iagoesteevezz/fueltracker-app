// Plató del vídeo de portada: ocho coches en círculo y la cámara girando por dentro.
// Cada fotograma es la media de muchas pasadas con la cámara, la luz y el reflejo
// ligeramente movidos: de ahí salen el desenfoque, la profundidad de campo y las sombras suaves.
import {
  AdditiveBlending, Box3, BoxGeometry, CanvasTexture, Color, CubeCamera, CylinderGeometry, DepthTexture, DoubleSide,
  FloatType, Group, HalfFloatType, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoBlending, Object3D,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, ShaderMaterial, SpotLight,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLCubeRenderTarget, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { noiseCanvas } from './textures';

const TAU = Math.PI * 2;
export const FPS = 30;
export const SECONDS = 36; // una vuelta completa: el final enlaza con el principio
const RING = 5.75;
const SLANT = 0.5; // aparcados en batería: se ven el morro y el costado
const ceiling = 3.7;

interface Model { url: string; length: number; yaw: number; paint: RegExp; head: RegExp; drl?: RegExp }
const MODELS: Record<string, Model> = {
  concept: { url: '/film/models/car-concept.glb', length: 4.5, yaw: 0, paint: /^Paint/, head: /^Headlight$/ },
  porsche: { url: '/film/models/porsche-911.glb', length: 4.53, yaw: -Math.PI / 2, paint: /^body_main$/, head: /^headlights_pattern$/, drl: /^lights$/ },
  sport: { url: '/film/models/concept-sport.glb', length: 4.6, yaw: 0, paint: /^Material\.008$/, head: /^Material\.005$/ },
  m4: { url: '/film/models/bmw-m4.glb', length: 4.79, yaw: 0, paint: /zx1|body151|livery1/, head: /led111/ },
  e30: { url: '/film/models/bmw-m3-e30.glb', length: 4.35, yaw: 0, paint: /PAINT$/, head: /LENS$/ },
};
// [modelo, color, metalizado, rugosidad]
const LINEUP: [string, number, number, number][] = [
  ['concept', 0x050607, 0.6, 0.28], ['m4', 0x300102, 0.5, 0.28], ['porsche', 0x1c2023, 0.75, 0.3], ['sport', 0x0a0c0d, 0.5, 0.3],
  ['e30', 0x121416, 0.6, 0.26], ['concept', 0x2a2e31, 0.9, 0.32], ['m4', 0x04100c, 0.5, 0.26], ['porsche', 0x06070a, 0.3, 0.2],
];
const N = LINEUP.length;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const halton = (i: number, b: number) => { let f = 1; let r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

const query = new URLSearchParams(location.search);
const W = Number(query.get('w') ?? 1920);
const H = Number(query.get('h') ?? 1080);

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const scene = new Scene();
scene.background = new Color(0x010202);
const camera = new PerspectiveCamera(40, W / H, 0.05, 60);

// ── Nave ─────────────────────────────────────────────────
const tube = (k: number, c = 0xdfeaff) => new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) });
const studio = new Group();
function buildRoom(): void {
  const grime = new CanvasTexture(noiseCanvas(1024, 6, 70, 190));
  grime.wrapS = grime.wrapT = RepeatWrapping;
  grime.repeat.set(10, 1);
  grime.colorSpace = SRGBColorSpace;
  const concrete = new MeshStandardMaterial({ map: grime, color: 0x2a2f2e, roughness: 0.92, side: DoubleSide });
  // Línea de luz cálida al pie del muro: recorta las siluetas.
  const wash = document.createElement('canvas');
  wash.width = 4; wash.height = 256;
  const g = wash.getContext('2d')!;
  const fall = g.createLinearGradient(0, 256, 0, 0);
  for (const [s, v] of [[0, 1], [0.08, 0.5], [0.25, 0.16], [0.6, 0.02], [1, 0]]) fall.addColorStop(s, `rgb(${v * 255},${v * 255},${v * 255})`);
  g.fillStyle = fall; g.fillRect(0, 0, 4, 256);
  concrete.emissiveMap = new CanvasTexture(wash);
  concrete.emissive.set(0xffa56a); concrete.emissiveIntensity = 0.17;
  const line = new Mesh(new CylinderGeometry(12.9, 12.9, 0.025, 96, 1, true), new MeshBasicMaterial({ color: new Color(0xffb47a).multiplyScalar(2.2), side: DoubleSide }));
  line.position.y = 0.06;
  scene.add(line);
  const wall = new Mesh(new CylinderGeometry(13, 13, ceiling, 48, 1, true), concrete);
  wall.position.y = ceiling / 2;
  const roof = new Mesh(new PlaneGeometry(30, 30), new MeshStandardMaterial({ color: 0x090b0b, roughness: 1 }));
  roof.rotation.x = Math.PI / 2;
  roof.position.y = ceiling;
  scene.add(wall, roof);

  // Pilares entre coche y coche, con su banda pintada.
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * TAU;
    const pillar = new Group();
    const post = new Mesh(new BoxGeometry(0.62, ceiling, 0.62), new MeshStandardMaterial({ color: 0x1b1f1e, roughness: 0.88 }));
    post.position.y = ceiling / 2;
    const band = new Mesh(new BoxGeometry(0.63, 0.95, 0.63), new MeshStandardMaterial({ color: 0x04140f, roughness: 0.6 }));
    band.position.y = 0.55;
    const strip = new Mesh(new BoxGeometry(0.03, 2.1, 0.02), tube(1.6));
    strip.position.set(0, 2.1, -0.32);
    pillar.add(post, band, strip);
    pillar.position.set(Math.sin(a) * 9.1, 0, Math.cos(a) * 9.1);
    pillar.rotation.y = a;
    scene.add(pillar);
    // Vigas radiales.
    const beam = new Mesh(new BoxGeometry(0.4, 0.45, 12), new MeshStandardMaterial({ color: 0x141817, roughness: 0.9 }));
    beam.position.set(Math.sin(a) * 6.4, ceiling - 0.2, Math.cos(a) * 6.4);
    beam.rotation.y = a;
    scene.add(beam);
    // Un tubo largo sobre cada coche: es el que dibuja la carrocería.
    const b = (i / N) * TAU;
    const lamp = new Mesh(new BoxGeometry(0.07, 0.03, 3.6), tube(W < H ? 2 : 5));
    lamp.position.set(Math.sin(b) * 6.2, 3.05, Math.cos(b) * 6.2);
    lamp.rotation.y = b;
    scene.add(lamp);
  }
  // Paneles que solo existen en los reflejos de la chapa: dibujan hombros, capó y techo.
  for (let i = 0; i < N * 2; i++) {
    const a = ((i + 0.5) / (N * 2)) * TAU;
    const panel = new Mesh(new BoxGeometry(0.26, 0.02, 4.6), tube(i % 2 ? 7 : 4));
    panel.position.set(Math.sin(a) * 5.2, 2.75, Math.cos(a) * 5.2);
    panel.rotation.y = a;
    studio.add(panel);
  }
  scene.add(studio);
  const halo = new Mesh(new TorusGeometry(3.7, 0.022, 8, 160), tube(4.5));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 3.15;
  studio.add(halo);
}

// ── Suelo mojado ─────────────────────────────────────────
const seed = { value: 0 };
function buildFloor(): Reflector {
  const floor = new Reflector(new PlaneGeometry(27, 27), { textureWidth: W, textureHeight: H, multisample: 0, clipBias: 0.002 });
  const target = floor.getRenderTarget();
  target.texture.generateMipmaps = true;
  target.texture.minFilter = LinearMipmapLinearFilter;
  const matrix = (floor.material as unknown as { uniforms: { textureMatrix: { value: unknown } } }).uniforms.textureMatrix;
  const size = 2048;
  const base = noiseCanvas(size, 7, 18, 44, [1, 1.02, 1]);
  const g = base.getContext('2d')!;
  g.translate(size / 2, size / 2);
  g.strokeStyle = '#8d907f';
  g.lineWidth = 8;
  for (let i = 0; i < N; i++) {
    g.save();
    g.rotate(((i + 0.5) / N) * TAU);
    g.beginPath(); g.moveTo(0, 4.1 * size / 27); g.lineTo(0, 9.6 * size / 27); g.stroke();
    g.restore();
  }
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3;
  for (const r of [3.1, 9.7]) { g.beginPath(); g.arc(0, 0, r * size / 27, 0, TAU); g.stroke(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'multiply'; g.drawImage(noiseCanvas(512, 5, 60, 255), 0, 0, size, size);
  // Sombra de contacto bajo cada coche.
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    g.save();
    g.translate(size / 2 + (Math.sin(a) * RING * size) / 27, size / 2 + (Math.cos(a) * RING * size) / 27);
    g.rotate(-(a + SLANT));
    g.filter = 'blur(14px)'; g.fillStyle = 'rgba(0,0,0,.96)';
    g.fillRect((-0.95 * size) / 27, (-2.2 * size) / 27, (1.9 * size) / 27, (4.4 * size) / 27);
    g.restore();
  }
  const map = new CanvasTexture(base);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 16;
  const wet = new CanvasTexture(noiseCanvas(1024, 5, 0, 255));
  wet.wrapS = wet.wrapT = RepeatWrapping; wet.repeat.set(2.4, 2.4);
  const material = new MeshStandardMaterial({ map, roughnessMap: wet, roughness: 0.85, envMapIntensity: 0 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uReflection: { value: target.texture }, uMatrix: matrix, uSeed: seed });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMatrix;varying vec4 vRef;varying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRef=uMatrix*vec4(transformed,1.);vW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uReflection;uniform float uSeed;varying vec4 vRef;varying vec3 vW;
      float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`)
      .replace('#include <opaque_fragment>', `
        float puddle=smoothstep(.38,.62,texture2D(roughnessMap,vRoughnessMapUv).g);
        vec2 ruv=vRef.xy/vRef.w;
        // Cada pasada mira un punto distinto: la media da un reflejo difuso, más largo en vertical.
        vec2 j=vec2(h1(gl_FragCoord.xy+uSeed*7.13),h1(gl_FragCoord.yx+uSeed*3.71+91.))-.5;
        float rough=mix(.05,.006,puddle);
        vec3 mirror=textureLod(uReflection,ruv+j*rough*vec2(.55,2.2),mix(2.,.4,puddle)).rgb;
        float f=.1+.9*pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.5);
        outgoingLight=outgoingLight*mix(1.,.45,puddle)+min(mirror,vec3(5.))*f*mix(.42,.95,puddle);
        #include <opaque_fragment>`);
  };
  floor.material = material as unknown as typeof floor.material;
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  return floor;
}

// ── Coches ───────────────────────────────────────────────
interface Lamp { at: Vector3; dir: Vector3 }
interface Parked { angle: number; root: Group; heads: MeshStandardMaterial[]; lamps: Lamp[]; spot: SpotLight; materials: MeshStandardMaterial[]; k: number; power: number }
const cars: Parked[] = [];
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

async function park(slot: number): Promise<void> {
  const [name, color, metalness, roughness] = LINEUP[slot];
  const def = MODELS[name];
  const model = (await loader.loadAsync(def.url)).scene as Object3D;
  const body = new Group();
  body.add(model);
  model.rotation.y = def.yaw;
  const size = new Box3().setFromObject(model, true).getSize(new Vector3());
  model.scale.multiplyScalar(def.length / size.z);
  const box = new Box3().setFromObject(model, true);
  const center = box.getCenter(new Vector3());
  model.position.add(new Vector3(-center.x, -box.min.y, -center.z));
  model.updateMatrixWorld(true);

  const seen = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  const heads: MeshStandardMaterial[] = [];
  const sums = [new Vector3(), new Vector3()];
  const counts = [0, 0];
  const v = new Vector3();
  model.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const source = o.material as MeshStandardMaterial;
    let m = seen.get(source);
    if (!m) {
      m = source.clone();
      seen.set(source, m);
      if (def.paint.test(m.name)) {
        m = new MeshPhysicalMaterial({ name: m.name, color, metalness, roughness, clearcoat: 1, clearcoatRoughness: 0.025 });
        seen.set(source, m);
      }
      if (m instanceof MeshPhysicalMaterial && m.transmission > 0 || /glass|window|Meshesheadlight/i.test(m.name) && !def.head.test(m.name) && !def.drl?.test(m.name) && !/Taillight/.test(m.name)) {
        if (m instanceof MeshPhysicalMaterial) m.transmission = 0;
        m.transparent = true; m.opacity = /headlight/i.test(m.name) ? 0.12 : 0.62; m.color.set(0x020404); m.roughness = 0.02; m.metalness = 0; m.depthWrite = false;
      }
      if (def.head.test(m.name) || def.drl?.test(m.name)) { m.emissive = new Color(0xe6f0ff); m.emissiveMap = null; heads.push(m); }
      else if (m.emissive) m.emissiveIntensity = 0;
    }
    if (/white41/.test(m.name)) m.color.set(0x060708);
    o.material = m;
    o.castShadow = !m.transparent;
    o.receiveShadow = true;
    if (def.head.test(m.name)) {
      const pos = o.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        const s = v.x > 0 ? 1 : 0;
        sums[s].add(v); counts[s]++;
      }
    }
  });

  const root = new Group();
  root.add(body);
  const angle = (slot / N) * TAU;
  root.position.set(Math.sin(angle) * RING, 0, Math.cos(angle) * RING);
  root.rotation.y = angle + Math.PI + SLANT; // el morro mira al centro
  root.updateMatrixWorld(true);
  const lamps: Lamp[] = sums.flatMap((s, i) => counts[i] ? [{
    at: root.localToWorld(s.divideScalar(counts[i]).add(new Vector3(0, 0, 0.06))),
    dir: new Vector3(0, -0.05, 1).transformDirection(root.matrixWorld),
  }] : []);
  const spot = new SpotLight(0xe9f1ff, 0, 11, 0.55, 0.85, 1.6);
  spot.position.set(0, 0.68, 2.35);
  spot.target.position.set(0, 0.1, 7);
  root.add(spot, spot.target);
  scene.add(root);
  cars[slot] = { angle, root, heads, lamps, spot, k: 0, power: name === 'porsche' ? 5 : name === 'e30' ? 4 : name === 'm4' ? 9 : 14, materials: [...seen.values()] };
}

/** Cada coche refleja lo que tiene alrededor: un sondeo por plaza. */
function probe(floor: Object3D): void {
  const pmrem = new PMREMGenerator(renderer);
  floor.visible = false;
  studio.visible = true;
  for (const car of cars) {
    const cube = new WebGLCubeRenderTarget(512, { type: HalfFloatType });
    const eye = new CubeCamera(0.1, 40, cube);
    eye.position.copy(car.root.position).setY(0.95);
    cars.forEach((c) => { c.root.visible = false; });
    scene.add(eye);
    eye.update(renderer, scene);
    scene.remove(eye);
    const env = pmrem.fromCubemap(cube.texture).texture;
    car.materials.forEach((m) => { m.envMap = env; m.envMapIntensity = 1; });
    cube.dispose();
  }
  cars.forEach((c) => { c.root.visible = true; });
  floor.visible = true;
  studio.visible = false;
}

// ── Luz ──────────────────────────────────────────────────
const key = new SpotLight(0xcfe0ff, 85, 22, 1.15, 0.9, 1.7);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 0.5;
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;

// ── Acabado ──────────────────────────────────────────────
const raw = new WebGLRenderTarget(W, H, { type: HalfFloatType, depthTexture: new DepthTexture(W, H, FloatType) });
const sum = new WebGLRenderTarget(W, H, { type: FloatType });
const adder = new FullScreenQuad(new ShaderMaterial({
  uniforms: { t: { value: raw.texture }, k: { value: 1 } }, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  // El tope evita que un brillo suelto deje un punto blanco en la media.
  fragmentShader: 'uniform sampler2D t;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(7.))*k,k);}',
}));
(adder.material as ShaderMaterial).blending = 5 as never; // CustomBlending
Object.assign(adder.material, { blendSrc: 201, blendDst: 201, blendEquation: 100 }); // uno + uno
// Bruma: cada faro se muestrea a lo largo del rayo con un punto al azar por pasada.
const LAMPS = 6;
const haze = new FullScreenQuad(new ShaderMaterial({
  defines: { LAMPS }, depthTest: false, depthWrite: false, transparent: true,
  uniforms: { depth: { value: raw.depthTexture }, inv: { value: new Matrix4() }, eye: { value: new Vector3() }, gain: { value: 1 }, uSeed: seed,
    at: { value: Array.from({ length: LAMPS }, () => new Vector3()) }, dir: { value: Array.from({ length: LAMPS }, () => new Vector3()) }, k: { value: new Array(LAMPS).fill(0) } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D depth;uniform mat4 inv;uniform vec3 eye;uniform float gain,uSeed;uniform vec3 at[LAMPS];uniform vec3 dir[LAMPS];uniform float k[LAMPS];varying vec2 u;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);}
    void main(){
      vec4 w=inv*vec4(vec3(u,texture2D(depth,u).r)*2.-1.,1.);vec3 ray=w.xyz/w.w-eye;float far=length(ray);ray/=far;
      float sum=0.;
      for(int i=0;i<LAMPS;i++){
        if(k[i]<.01)continue;
        float delta=dot(at[i]-eye,ray);float D=max(length(eye+delta*ray-at[i]),.02);
        float a0=atan(-delta/D),a1=atan((far-delta)/D);
        for(int j=0;j<3;j++){
          float x=(float(j)+h(gl_FragCoord.xy+vec2(uSeed*5.3+float(i)*13.,uSeed*2.1+float(j)*7.)))/3.;
          float t=D*tan(mix(a0,a1,x));vec3 p=eye+(delta+t)*ray;vec3 l=p-at[i];float d=length(l);l/=d;
          float c=dot(l,dir[i]);
          float cone=smoothstep(.80,.985,c)+.012;
          float phase=.25+1.1*pow(max(dot(-ray,l),0.),6.);
          float fog=.55+.9*n3(p*vec3(1.1,2.6,1.1));
          sum+=k[i]*cone*phase*fog*exp(-d*.32)*(a1-a0)/D/3.;
        }
      }
      gl_FragColor=vec4(vec3(.84,.92,1.)*min(sum,6.)*gain,0.);}`,
}));
Object.assign(haze.material, { blending: 5, blendSrc: 201, blendDst: 201, blendEquation: 100 });
function mist(n: number): void {
  const u = (haze.material as ShaderMaterial).uniforms;
  const near = cars.filter((c) => c.k > 0.01).sort((a, b) => b.k - a.k).slice(0, LAMPS / 2).flatMap((c) => c.lamps.map((l) => ({ ...l, k: c.k })));
  for (let i = 0; i < LAMPS; i++) {
    u.k.value[i] = near[i]?.k ?? 0;
    if (near[i]) { u.at.value[i].copy(near[i].at); u.dir.value[i].copy(near[i].dir); }
  }
  u.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  u.eye.value.setFromMatrixPosition(camera.matrixWorld);
  u.gain.value = 0.026 / n;
  haze.render(renderer);
}
const bloom = new UnrealBloomPass(new Vector2(W, H), 0.2, 0.6, 1.1);
const grade = new FullScreenQuad(new ShaderMaterial({
  uniforms: { t: { value: sum.texture }, toneMappingExposure: { value: 1.25 }, time: { value: 0 }, ratio: { value: W / H } }, blending: NoBlending, depthTest: false,
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D t;uniform float time,ratio;varying vec2 u;
    #define saturate(a) clamp(a,0.,1.)
    uniform float toneMappingExposure;
    vec3 fit(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
    vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c*=toneMappingExposure/.6;return saturate(B*fit(A*c));}
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){
      vec3 c=texture2D(t,u).rgb;
      vec2 q=(u-.5)*vec2(min(ratio,1.6),1.);c*=mix(1.,.42,smoothstep(.35,1.05,length(q)));
      c=aces(c);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,1.04);c+=vec3(-.004,.002,.006)*(1.-smoothstep(0.,.25,l)); // sombras frías
      c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
      c+=(h(gl_FragCoord.xy+time*61.)+h(gl_FragCoord.yx+time*17.)-1.)*.011;
      gl_FragColor=vec4(c,1.);}`,
}));

// ── Cámara ───────────────────────────────────────────────
const portrait = W < H;
function frameCamera(t: number, lens: Vector2): number {
  // Siempre hay un coche entrando; se acerca a cada morro y toma aire entre uno y otro.
  const beat = Math.cos(t * TAU * N);
  const a = t * TAU;
  const r = (portrait ? 0.45 : 1.5) + beat * 0.16;
  const focus = new Vector3(Math.sin(a) * (RING - 2.0), 0.62, Math.cos(a) * (RING - 2.0));
  const eye = new Vector3(Math.sin(a - 0.6) * r, 0.36 + 0.06 * Math.sin(a * 2), Math.cos(a - 0.6) * r);
  const ahead = focus.clone().sub(eye).normalize();
  const right = new Vector3().crossVectors(ahead, new Vector3(0, 1, 0)).normalize();
  eye.addScaledVector(right, lens.x).add(new Vector3(0, lens.y, 0));
  camera.position.copy(eye);
  camera.fov = portrait ? 52 : 37;
  camera.lookAt(focus);
  return a;
}

/** Los faros se encienden con un parpadeo cuando la cámara llega y se apagan al dejarlos atrás. */
function ignite(a: number): void {
  for (const car of cars) {
    const d = wrap(a - car.angle) / (TAU / N); // en plazas: 0 = de frente
    let k = smooth(-0.62, -0.42, d) * (1 - smooth(0.75, 1.5, d));
    k = Math.max(k, 0.55 * smooth(-0.82, -0.8, d) * (1 - smooth(-0.78, -0.72, d)), 0.04);
    car.heads.forEach((m) => { m.emissiveIntensity = k * car.power; });
    car.k = k;
    car.spot.intensity = k * 18;
  }
}

let floor: Reflector;
const buffer = new Vector2();
/** Renderiza el instante t (0–1) como media de n pasadas. */
function shoot(t: number, n: number): void {
  renderer.setRenderTarget(sum);
  renderer.setClearColor(0, 0);
  renderer.clear();
  const shutter = 0.5 / (FPS * SECONDS);
  for (let i = 0; i < n; i++) {
    const [p, q, w] = [halton(i + 1, 2), halton(i + 1, 3), halton(i + 1, 5)];
    const lensR = Math.sqrt(p) * 0.011;
    const a = frameCamera(t + (w - 0.5) * shutter, buffer.set(Math.cos(q * TAU) * lensR, Math.sin(q * TAU) * lensR).clone());
    camera.aspect = W / H;
    camera.setViewOffset(W, H, halton(i + 1, 7) - 0.5, halton(i + 1, 11) - 0.5, W, H);
    ignite(a);
    const lr = Math.sqrt(q) * 2.2;
    key.position.set(Math.cos(p * TAU) * lr, ceiling - 0.2, Math.sin(p * TAU) * lr);
    key.target.position.set(Math.sin(a) * 5, 0, Math.cos(a) * 5);
    key.target.updateMatrixWorld();
    seed.value = i + 1;
    renderer.setRenderTarget(raw);
    renderer.clear();
    renderer.render(scene, camera);
    (adder.material as ShaderMaterial).uniforms.k.value = 1 / n;
    renderer.autoClear = false;
    renderer.setRenderTarget(sum);
    adder.render(renderer);
    mist(n);
    renderer.autoClear = true;
  }
  bloom.render(renderer, sum, sum, 0, false);
  (grade.material as ShaderMaterial).uniforms.time.value = Math.round(t * FPS * SECONDS) % 240;
  renderer.setRenderTarget(null);
  grade.render(renderer);
}

buildRoom();
scene.add(key, key.target);
floor = buildFloor();
await Promise.all(LINEUP.map((_, i) => park(i)));
probe(floor);
Object.assign(window, {
  shoot: async (t: number, n: number, quality = 0.96): Promise<string> => {
    shoot(t, n);
    const blob = await new Promise<Blob>((done) => canvas.toBlob((b) => done(b!), 'image/jpeg', quality));
    return new Promise((done) => { const r = new FileReader(); r.onload = () => done((r.result as string).split(',')[1]); r.readAsDataURL(blob); });
  },
  ready: true,
});
