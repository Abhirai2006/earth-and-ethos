// Earth & Ethos: the walk-in house, from the studio's own SketchUp model.
//
// The architect modelled a courtyard house (thotti mane) for the website. This
// scene loads it (optimised to /models/house-web.glb, /models/house-lite.glb on
// phones) and tells the same story the site always has, on one scroll value:
// a line drawing of the house on a dark drafting sheet, the walls rising course
// by course from the plinth while the sun moves from morning to golden hour,
// dusk (or night) with warm lamps, then a walk up the path, through the porch
// and the open teak doors to the studio's shrine wall, and on into the
// pillared verandah around the courtyard.
import * as THREE from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import * as TX from "./textures";
import { CHAPTERS } from "./chapters";

const COURSE = 0.085; // one brick course: 75 mm brick + 10 mm mortar
const D2R = Math.PI / 180;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** three.js ACES filmic, same constants as its shader: scene-linear in, display-linear out. */
function aces(c: number[], exposure: number) {
  const k = exposure / 0.6;
  const r = c[0] * k, g = c[1] * k, b = c[2] * k;
  const v = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b];
  const f = v.map((x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081));
  return [
    1.60475 * f[0] - 0.53108 * f[1] - 0.07367 * f[2],
    -0.10208 * f[0] + 1.10813 * f[1] - 0.00605 * f[2],
    -0.00327 * f[0] - 0.07276 * f[1] + 1.07602 * f[2],
  ].map((x) => clamp(x));
}
/** The scene colour that tone-maps to exactly `hex`, so the drawing sheet matches the page's CSS grey. */
function preTone(hex: number, exposure: number, out = new THREE.Color()) {
  const t = new THREE.Color(hex);
  const want = [t.r, t.g, t.b];
  let x = [...want];
  for (let i = 0; i < 30; i++) {
    const y = aces(x, exposure);
    x = x.map((v, j) => Math.max(0, (v * (want[j] + 1e-5)) / (y[j] + 1e-5)));
  }
  return out.setRGB(x[0], x[1], x[2]);
}
const SHEET = 0x2f3436; // keep in step with --print in globals.css

// The model is placed so the house is centred on the origin and the site soil
// sits at y = 0. Measured from the model: interior floor 0.46 m above the soil,
// front wall at z = 8.35, porch roof edge at z = 11.55, shrine wall at z = 4.4,
// courtyard x -3..3, z -4.75..4.15, back wall z = -10.95, walls x = ±9.15.
const OFFSET = new THREE.Vector3(-14.75, 0.46, 14.55);
const FLOOR = 0.46;
const EYE = FLOOR + 1.6;
const ROOF_TOP = 5.4;

// the logo on the shrine wall, by model material: sun disc, brown block, sage block with the
// stem and leaves, and the charcoal block with the lettering. Painted flat, so they are shown
// in these exact colours whatever the exposure (dimmed a little at night).
const BRAND: [RegExp, number][] = [
  [/A08_Garnet_Shadow/, 0xd2b495],
  [/A03_Pink_Ember1/, 0x8c6249],
  [/B02_Almond_Blush/, 0x7a8b73],
  [/A01_Blush_Petal/, 0x3e4444],
];

// materials of the model that are architecture (for the line drawing)
const NOT_ARCH = /Color_|SHRS|Petal|Ember|Blush|Garnet|Metal_10|Metal_06|Material-|Vegetation|\*3[678]|Wood_Cherry|Tile Grey|Soil/;

export class ModelHouse {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private gtao?: GTAOPass;
  private bloom?: UnrealBloomPass;
  private hq: boolean;

  private target = 0;
  private p = 0;
  private raf = 0;
  private running = false;
  private last = 0;
  private clock = 0;
  private uTime = { value: 0 };

  // world
  private world = new THREE.Group();
  private house = new THREE.Group();
  private sky = new Sky();
  private sun = new THREE.DirectionalLight(0xffffff, 0);
  private hemi = new THREE.HemisphereLight(0xbfd4e6, 0x5b4a36, 0);
  private sunDir = new THREE.Vector3();
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envScene = new THREE.Scene();
  private envSky = new Sky();
  private lastEnvKey = "";
  private exposure = 0.4;
  private sheetKey = -1;
  private grade?: ShaderPass;

  // blueprint layer
  private overlay: THREE.Mesh;
  private lines?: THREE.LineSegments;
  private lineCount = 0;
  private grid: THREE.GridHelper;

  // construction: one plane rising through the whole house, a course at a time
  private rise = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1);
  private glass: THREE.MeshStandardMaterial[] = [];
  private glows: THREE.MeshStandardMaterial[] = [];
  private brandMats: { mat: THREE.MeshBasicMaterial; hex: number }[] = [];
  private brandKey = "";

  // light
  private nightLights: { light: THREE.Light; base: number }[] = [];
  private lamps: { light: THREE.Light; base: number }[] = [];
  private shrineSpot?: THREE.SpotLight;
  private stars?: THREE.Points;
  private lastAtmos = -1;
  /** 0 = day/evening, 1 = full night; drives the soundscape */
  onAtmosphere?: (night: number) => void;
  private lightPool = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `uniform float uA; varying vec2 vUv;
      void main(){
        float r = length(vUv - 0.5) * 2.0;
        float a = exp(-r * r * 4.0) * (1.0 - smoothstep(0.8, 1.0, r));
        gl_FragColor = vec4(vec3(1.0, 0.68, 0.38) * 0.95, a * uA);
      }`,
  });

  // camera
  private camPath: THREE.CatmullRomCurve3;
  private lookPath: THREE.CatmullRomCurve3;
  private knots = [0, 0.22, 0.4, 0.5, 0.57, 0.63, 0.7, 0.8, 0.9, 1];
  private prevCam = new THREE.Vector3();
  private stride = 0;
  private walk = 0;
  private adapt = 0;
  private nightTarget = 0;
  private nightBlend = 0;
  private nightK = 0;
  private moonDir = new THREE.Vector3(-0.35, 0.62, 0.7).normalize();
  private frameMs = 16;
  private slowMs = 0;
  private level = 0; // 0 = full quality … 3 = lightest
  private crawlMs = 0;
  private lastEnvAt = 0;
  private shadowKey = "";
  private shadowTick = 0;

  private texTargets: { mat: THREE.MeshStandardMaterial; key: "ground" | "paver" }[] = [];
  private texReady = false;
  private houseReady = false;
  private chapter = -1;
  private disposables: { dispose: () => void }[] = [];
  onChapter?: (i: number) => void;
  onReady?: () => void;
  /** the device cannot keep up (or lost the GPU): show the still hero instead */
  onFail?: () => void;
  private size = "";
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, opts: { mobile: boolean }) {
    this.hq = !opts.mobile;
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(window.devicePixelRatio, this.hq ? 1.5 : 1.25));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = this.exposure;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false; // redrawn when something that casts one has moved: see apply()
    r.localClippingEnabled = true;
    this.renderer = r;
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.stop();
      this.onFail?.();
    });
    this.pmrem = new THREE.PMREMGenerator(r);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.08, 4000);
    const far = this.hq ? 1 : 1.2;
    // aerial → round to the front → up the path → porch → doorway → shrine
    // wall → past the armchairs → into the west verandah → up through the open courtyard to the sky
    this.camPath = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(7 * far, 13 * far, 29 * far),
        new THREE.Vector3(-14 * far, 8 * far, 23 * far),
        new THREE.Vector3(-4.5, 3.8, 21.5),
        new THREE.Vector3(-0.15, EYE + 0.1, 18),
        new THREE.Vector3(-0.15, EYE, 12.6),
        new THREE.Vector3(-0.15, EYE, 8.7),
        new THREE.Vector3(-0.1, EYE, 7.5),
        new THREE.Vector3(-4.4, EYE, 6.6),
        new THREE.Vector3(-3.9, EYE, 2.6),
        new THREE.Vector3(-3.45, EYE, -0.4),
      ],
      false,
      "centripetal",
    );
    const lookY = this.hq ? 0 : -2;
    this.lookPath = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 2 + lookY, 0),
        new THREE.Vector3(0, 2 + lookY * 0.8, 0),
        new THREE.Vector3(0, 2.4, 7),
        new THREE.Vector3(-0.15, 2.3, 8),
        new THREE.Vector3(-0.15, 2.0, 4.4),
        new THREE.Vector3(0, 2.1, 4.4),
        new THREE.Vector3(0.05, 2.2, 4.4),
        new THREE.Vector3(-5.2, 1.4, 1.9),
        new THREE.Vector3(-0.5, 3.2, -0.8),
        new THREE.Vector3(1.2, 9.5, -0.6),
      ],
      false,
      "centripetal",
    );

    // blueprint overlay: a full-screen sheet of drafting paper in front of the world
    const ovMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { uA: { value: 1 }, uC: { value: preTone(SHEET, this.exposure) } },
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }",
      fragmentShader: "uniform float uA; uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,uA); }",
    });
    this.overlay = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ovMat);
    this.overlay.frustumCulled = false;
    this.overlay.renderOrder = 10;
    this.disposables.push(ovMat);
    this.grid = new THREE.GridHelper(80, 80, preTone(0x5d6567, this.exposure), preTone(0x434a4c, this.exposure));
    const gm = this.grid.material as THREE.Material;
    gm.transparent = true;
    gm.depthTest = false;
    this.grid.renderOrder = 11;
    this.grid.position.y = 0.02;

    this.buildSite();
    this.scene.add(this.world, this.overlay, this.grid);

    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.hq ? 4 : 0 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (this.hq) {
      this.gtao = new GTAOPass(this.scene, this.camera, size.x, size.y);
      this.gtao.blendIntensity = 0.85;
      this.gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12 });
      this.composer.addPass(this.gtao);
      // threshold high enough that only lamps and lit windows glow, never sunlit walls
      this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0, 0.4, 7);
      this.composer.addPass(this.bloom);
    }
    this.composer.addPass(new OutputPass());
    // photographic finish, in display space; off on the drawing sheet
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uK: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; uniform float uK; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          vec3 col = c.rgb;
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.1 * uK);
          col += uK * (vec3(0.006, 0.003, -0.005) * smoothstep(0.4, 1.0, l) + vec3(-0.004, 0.0, 0.006) * (1.0 - smoothstep(0.0, 0.3, l)));
          vec2 q = vUv - 0.5;
          col *= 1.0 - uK * 0.55 * dot(q, q);
          col += (h(vUv * 1371.0 + fract(uT) * 97.0) - 0.5) * 0.022;
          gl_FragColor = vec4(col, c.a);
        }`,
    });
    this.composer.addPass(this.grade);

    this.updateSun(0, true);
    this.generateTextures();
    this.loadHouse();
  }

  // ── helpers ──────────────────────────────────────────────────
  private std(color: number, key?: "ground" | "paver", extra: THREE.MeshStandardMaterialParameters = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra });
    if (key) this.texTargets.push({ mat: m, key });
    this.disposables.push(m);
    return m;
  }

  private windMaterial(mat: THREE.MeshStandardMaterial, amp: number, heightRef: number) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uTime;
      sh.vertexShader =
        "uniform float uTime;\n" +
        sh.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #else
            vec3 ip = vec3(0.0);
          #endif
          float gust = 0.65 + 0.35 * sin(uTime * 0.45 - ip.x * 0.12 - ip.z * 0.08);
          float wv = (sin(uTime * 1.7 + ip.x * 0.37 + ip.z * 0.23) * 0.6 + sin(uTime * 2.9 + ip.x * 1.3 + ip.y) * 0.3) * gust;
          float hk = clamp(position.y / ${heightRef.toFixed(3)}, 0.0, 1.0);
          transformed.x += wv * ${amp.toFixed(3)} * hk * hk;
          transformed.z += wv * ${(amp * 0.55).toFixed(3)} * hk * hk;`,
        );
    };
  }

  private rngFor(seed: number) {
    let s = seed;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }

  private glow(c = 0xffd09a) {
    const m = new THREE.MeshStandardMaterial({ color: 0x1a120c, emissive: c, emissiveIntensity: 0, roughness: 0.6 });
    this.glows.push(m);
    this.disposables.push(m);
    return m;
  }

  // ── the site: sky, sun, lawn, path, garden, horizon ───────────
  private buildSite() {
    const W = this.world;
    const hq = this.hq;

    this.sky.scale.setScalar(2000);
    this.envSky.scale.setScalar(2000);
    for (const s of [this.sky, this.envSky]) {
      const u = s.material.uniforms;
      u.turbidity.value = 4.4;
      u.rayleigh.value = 2.0;
      u.mieCoefficient.value = 0.004;
      u.mieDirectionalG.value = 0.82;
    }
    this.envScene.add(this.envSky);
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(0xcbbfae, 90, 520);

    const sun = this.sun;
    sun.castShadow = true;
    const sm = hq ? 4096 : 1024;
    sun.shadow.mapSize.set(sm, sm);
    const sc = sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 140;
    sun.shadow.bias = -0.00025;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = hq ? 3 : 2;
    sun.target.position.set(0, 0, 0);
    W.add(sun, sun.target, this.hemi);

    // ground: lawn and soil, metre UVs
    const groundM = this.std(0xffffff, "ground", { roughness: 1 });
    const gGeo = new THREE.PlaneGeometry(320, 320, 1, 1);
    const guv = gGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) * 320, guv.getY(i) * 320);
    const groundMesh = new THREE.Mesh(gGeo, groundM);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    W.add(groundMesh);
    this.disposables.push(gGeo);

    // stepping-stone path from the porch steps, with low bollards
    const paver = this.std(0xffffff, "paver", { roughness: 1 });
    const iron = this.std(0x2f3333, undefined, { roughness: 0.45, metalness: 0.7 });
    const stoneGeo = new THREE.BoxGeometry(1.9, 0.06, 0.95);
    this.disposables.push(stoneGeo);
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(stoneGeo, paver);
      s.position.set(-0.15, 0.03, 12.6 + i * 1.4);
      s.receiveShadow = true;
      W.add(s);
    }
    const poolGeo = new THREE.PlaneGeometry(2.6, 2.6);
    poolGeo.rotateX(-Math.PI / 2);
    const postGeo = new THREE.BoxGeometry(0.12, 0.58, 0.12);
    const capGeo = new THREE.BoxGeometry(0.125, 0.1, 0.125);
    this.disposables.push(poolGeo, postGeo, capGeo);
    const capMat = this.glow();
    for (const [bx, bz] of [[-1.55, 14.0], [1.25, 16.8], [-1.55, 19.6], [1.25, 22.4]]) {
      const post = new THREE.Mesh(postGeo, iron);
      post.position.set(bx, 0.29, bz);
      post.castShadow = true;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(bx, 0.49, bz);
      const pool = new THREE.Mesh(poolGeo, this.lightPool);
      pool.position.set(bx, 0.07, bz);
      pool.renderOrder = 2;
      W.add(post, cap, pool);
    }

    // garden trees around the plot
    const leafTex = TX.leafCard(256);
    this.disposables.push(leafTex);
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75 });
    this.windMaterial(leafMat, 0.12, 1.0);
    const bark = this.std(0x5a4636, undefined, { roughness: 0.95 });
    this.disposables.push(leafMat);
    // fewer trees, with fuller canopies, set back from the house and the path
    const trees: [number, number, number][] = [[-16.5, 8.5, 1.6], [17.5, 6.5, 1.5], [-20, -7, 1.9], [21, -9, 1.9], [-7, -20, 2.1], [10, -20.5, 1.8]];
    trees.forEach(([x, z, s], i) => this.tree(W, x, z, s, bark, leafMat, hq ? 950 : 340, 31 + i));

    // the horizon: a ring of distant trees, softened by the haze
    {
      const blob = new THREE.IcosahedronGeometry(1, 3);
      const bpos = blob.attributes.position as THREE.BufferAttribute;
      const v = new THREE.Vector3();
      for (let i = 0; i < bpos.count; i++) {
        v.fromBufferAttribute(bpos, i);
        const nz = 1 + 0.16 * Math.sin(v.x * 5.1 + v.y * 3.3) * Math.cos(v.z * 4.7 - v.y * 2.1);
        bpos.setXYZ(i, v.x * nz, v.y * nz, v.z * nz);
      }
      blob.computeVertexNormals();
      this.disposables.push(blob);
      const fm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
      this.disposables.push(fm);
      const rnd = this.rngFor(203);
      const count = hq ? 420 : 140;
      const farTrees = new THREE.InstancedMesh(blob, fm, count);
      const o3 = new THREE.Object3D();
      const col = new THREE.Color();
      let n = 0;
      while (n < count) {
        const a = rnd() * Math.PI * 2, rr = 62 + rnd() * 80;
        const tx = Math.cos(a) * rr, tz = Math.sin(a) * rr;
        // a distant belt of trees and scrub: each clump sits on the ground, nothing hangs in the air
        const sw = 3 + rnd() * 3.5, sh = 2.6 + rnd() * 3.2;
        for (let j = 0; j < 4 && n < count; j++) {
          o3.position.set(tx + (rnd() - 0.5) * sw, sh * (0.35 + rnd() * 0.25), tz + (rnd() - 0.5) * sw);
          o3.scale.set(sw * (0.5 + rnd() * 0.4), sh * (0.5 + rnd() * 0.4), sw * (0.5 + rnd() * 0.4));
          o3.rotation.y = rnd() * Math.PI;
          o3.updateMatrix();
          farTrees.setMatrixAt(n, o3.matrix);
          col.setRGB(0.15 + rnd() * 0.06, 0.21 + rnd() * 0.07, 0.11 + rnd() * 0.04);
          farTrees.setColorAt(n++, col);
        }
      }
      W.add(farTrees);
    }

    // grass: individual blades, swaying in a travelling gust (kept off the house and path)
    {
      const count = hq ? 26000 : 4500;
      const blade = new THREE.PlaneGeometry(0.035, 0.38, 1, 4);
      const bp = blade.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < bp.count; i++) {
        const y = bp.getY(i) + 0.19;
        bp.setXYZ(i, bp.getX(i) * (1 - y / 0.42), y, Math.pow(y, 2) * 0.25);
      }
      const bn = blade.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < bn.count; i++) bn.setXYZ(i, 0, 1, 0);
      this.disposables.push(blade);
      const gmat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
      this.windMaterial(gmat, 0.1, 0.38);
      this.disposables.push(gmat);
      const grass = new THREE.InstancedMesh(blade, gmat, count);
      const rnd = this.rngFor(17);
      const col = new THREE.Color();
      const o = new THREE.Object3D();
      let n = 0;
      while (n < count) {
        const a = rnd() * Math.PI * 2, rr = 10 + Math.pow(rnd(), 0.7) * 24;
        const x = Math.cos(a) * rr * 1.15, z = Math.sin(a) * rr * 1.1;
        if (x > -10.6 && x < 10.6 && z > -12 && z < 12.4) continue; // the house and porch
        if (Math.abs(x + 0.15) < 1.5 && z > 12 && z < 25.5) continue; // the path
        if (Math.abs(x) < 15.5 && z > 11 && z < 30) continue; // the front lawn has its own short grass
        o.position.set(x, 0, z);
        o.rotation.set(0, rnd() * Math.PI, 0);
        const s = 0.6 + rnd() * 0.8;
        o.scale.set(1, s, 1);
        o.updateMatrix();
        grass.setMatrixAt(n, o.matrix);
        col.setRGB(0.24 + rnd() * 0.1, 0.36 + rnd() * 0.12, 0.13 + rnd() * 0.05);
        grass.setColorAt(n++, col);
      }
      grass.receiveShadow = true;
      W.add(grass);
    }

    // the front lawn: short, dense blades either side of the path (the long blades read as needles up close)
    {
      const count = hq ? 18000 : 5000;
      const blade = new THREE.PlaneGeometry(0.03, 0.22, 1, 3);
      const bp = blade.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < bp.count; i++) {
        const y = bp.getY(i) + 0.11;
        bp.setXYZ(i, bp.getX(i) * (1 - y / 0.25), y, Math.pow(y, 2) * 0.3);
      }
      const bn = blade.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < bn.count; i++) bn.setXYZ(i, 0, 1, 0);
      this.disposables.push(blade);
      const lmat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
      this.windMaterial(lmat, 0.05, 0.22);
      this.disposables.push(lmat);
      const lawn = new THREE.InstancedMesh(blade, lmat, count);
      const rnd = this.rngFor(23);
      const col = new THREE.Color();
      const o = new THREE.Object3D();
      let n = 0;
      while (n < count) {
        const x = (rnd() - 0.5) * 30, z = 11.6 + rnd() * 18;
        if (Math.abs(x + 0.15) < 1.15 && z < 25.6) continue; // the path
        if (Math.abs(x) < 3.4 && z < 12.2) continue; // the porch steps
        o.position.set(x, 0, z);
        o.rotation.set(0, rnd() * Math.PI, 0);
        const sc = 0.6 + rnd() * 0.7;
        o.scale.set(1, sc, 1);
        o.updateMatrix();
        lawn.setMatrixAt(n, o.matrix);
        col.setRGB(0.2 + rnd() * 0.08, 0.33 + rnd() * 0.1, 0.11 + rnd() * 0.05);
        lawn.setColorAt(n++, col);
      }
      lawn.receiveShadow = true;
      W.add(lawn);
    }

    // the urli in the courtyard (from the architect's plan): a carved stone bowl of water
    // with marigolds, jasmine and rose petals floating on it
    {
      const stone = this.std(0x5f5b55, undefined, { roughness: 0.62 });
      stone.clippingPlanes = [this.rise];
      const prof = [[0, 0], [0.3, 0], [0.32, 0.05], [0.24, 0.11], [0.28, 0.15], [0.52, 0.3], [0.6, 0.42], [0.58, 0.45], [0.5, 0.34], [0.28, 0.2], [0, 0.2]]
        .map(([r, y]) => new THREE.Vector2(r, y));
      const bowlGeo = new THREE.LatheGeometry(prof, 56);
      this.disposables.push(bowlGeo);
      // a short pedestal lifts the bowl so it reads from the verandah above the sunken courtyard
      const urli = new THREE.Group();
      urli.position.set(0, 0.38, -0.3);
      urli.scale.setScalar(1.3);
      const pedGeo = new THREE.CylinderGeometry(0.3, 0.36, 0.38, 40);
      this.disposables.push(pedGeo);
      const ped = new THREE.Mesh(pedGeo, stone);
      ped.position.set(0, 0.19, -0.3);
      ped.castShadow = ped.receiveShadow = true;
      const bowl = new THREE.Mesh(bowlGeo, stone);
      bowl.castShadow = bowl.receiveShadow = true;
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.52, 48), new THREE.MeshStandardMaterial({ color: 0x1b2828, roughness: 0.04, metalness: 0.2, envMapIntensity: 1.5, clippingPlanes: [this.rise] }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.395, 0);
      this.disposables.push(water.geometry, water.material as THREE.Material);
      const petal = new THREE.IcosahedronGeometry(0.034, 1);
      this.disposables.push(petal);
      const fm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, clippingPlanes: [this.rise] });
      this.disposables.push(fm);
      const n = 34;
      const flowers = new THREE.InstancedMesh(petal, fm, n);
      const rnd = this.rngFor(57);
      const o = new THREE.Object3D();
      const col = new THREE.Color();
      const tones = [0xe8871e, 0xf0a51f, 0xf5f0e6, 0xb3262e]; // marigold, yellow marigold, jasmine, rose
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.42;
        const k = i % 4;
        o.position.set(Math.cos(a) * r, 0.41, Math.sin(a) * r);
        const sc = k === 2 ? 0.55 : k === 3 ? 0.7 : 1 + rnd() * 0.3;
        o.scale.set(sc, sc * (k === 3 ? 0.25 : 0.55), sc);
        o.rotation.y = rnd() * Math.PI;
        o.updateMatrix();
        flowers.setMatrixAt(i, o.matrix);
        flowers.setColorAt(i, col.set(tones[k]));
      }
      urli.add(bowl, water, flowers);
      W.add(ped, urli);
    }

    // outdoor lighting, warm 2700K, only at night (positions follow the house)
    const warm = 0xffc896;
    const spot = (pos: [number, number, number], aim: [number, number, number], base: number, angle: number, dist: number, list = this.nightLights) => {
      const l = new THREE.SpotLight(warm, 0, dist, angle, 0.75, 2);
      l.position.set(...pos);
      l.target.position.set(...aim);
      W.add(l, l.target);
      list.push({ light: l, base });
      return l;
    };
    // porch downlights, over the steps and the door
    spot([-1.1, FLOOR + 2.75, 10.2], [-1.1, FLOOR, 10.0], 26, 0.62, 6);
    spot([0.9, FLOOR + 2.75, 10.2], [0.9, FLOOR, 10.0], 26, 0.62, 6);
    // uplights grazing the brick front wall either side of the porch
    spot([-6.2, 0.15, 9.35], [-6.2, 3.6, 8.35], 90, 0.42, 8);
    spot([6.0, 0.15, 9.35], [6.0, 3.6, 8.35], 90, 0.42, 8);
    if (hq) {
      // the side walls at the front corners, and a garden tree
      spot([-10.2, 0.15, 5.5], [-9.2, 3.6, 5.5], 70, 0.45, 8);
      spot([10.2, 0.15, 5.5], [9.2, 3.6, 5.5], 70, 0.45, 8);
      spot([-15.3, 0.12, 9.6], [-16, 4.4, 9], 70, 0.6, 9);
      spot([16.8, 0.12, 7.6], [17.5, 4.2, 7], 60, 0.6, 9);
      // eave downlights washing the front wall beyond the porch
      spot([-7.4, FLOOR + 2.9, 9.0], [-7.4, 0.2, 8.6], 30, 0.7, 6);
      spot([7.4, FLOOR + 2.9, 9.0], [7.4, 0.2, 8.6], 30, 0.7, 6);
    }
    // the courtyard tree, uplit from the courtyard floor
    spot([1.3, 0.08, 1.0], [0, 3.6, -0.3], 70, 0.55, 7);
    if (hq) spot([-1.2, 0.08, -1.6], [0, 3.6, -0.3], 50, 0.55, 7);
    // brass lanterns on the two front porch pillars (glow only, no extra light cost)
    {
      const lantern = new THREE.CylinderGeometry(0.06, 0.075, 0.2, 12);
      this.disposables.push(lantern);
      // brass lanterns by day, an oil-lamp amber glow at night
      const lm = new THREE.MeshStandardMaterial({ color: 0xb08a48, metalness: 0.75, roughness: 0.35, emissive: 0xff9d4a, emissiveIntensity: 0 });
      this.glows.push(lm);
      this.disposables.push(lm);
      for (const x of [-2.05, 2.05]) {
        const l = new THREE.Mesh(lantern, lm);
        l.position.set(x * 0.93, FLOOR + 1.95, 11.05);
        W.add(l);
      }
    }
    // stars, coming out with the night
    {
      const n = hq ? 1400 : 700;
      const pos = new Float32Array(n * 3), size = new Float32Array(n);
      const rnd = this.rngFor(911);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, y = 0.08 + Math.pow(rnd(), 0.8) * 0.92, r = Math.sqrt(1 - y * y);
        pos.set([Math.cos(a) * r * 900, y * 900, Math.sin(a) * r * 900], i * 3);
        size[i] = 0.8 + Math.pow(rnd(), 3) * 2.4;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: { uA: { value: 0 }, uPx: { value: this.renderer.getPixelRatio() } },
        vertexShader: `attribute float aSize; uniform float uPx; varying float vS;
          void main(){ vS = aSize; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx; }`,
        fragmentShader: `uniform float uA; varying float vS;
          void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * uA * (0.35 + vS * 0.25); gl_FragColor = vec4(vec3(0.9, 0.93, 1.0) * 6.0, a); }`,
      });
      this.disposables.push(g, m);
      this.stars = new THREE.Points(g, m);
      this.stars.frustumCulled = false;
      W.add(this.stars);
    }
    // inside: warm lamps in the verandah and the entrance hall, on from the evening
    const lampAt = (x: number, z: number, base: number) => {
      const l = new THREE.PointLight(0xffc893, 0, 8, 2);
      l.position.set(x, FLOOR + 2.2, z);
      W.add(l);
      this.lamps.push({ light: l, base });
    };
    lampAt(0, 6.4, 7);
    lampAt(-3.7, 1.8, 6);
    lampAt(3.7, 1.8, 6);
    if (hq) {
      lampAt(-3.7, -4.2, 5);
      lampAt(3.7, -4.2, 5);
      // lamps in the front rooms, so the windows glow from the garden
      lampAt(-6.6, 5.0, 5);
      lampAt(6.6, 5.0, 5);
    }
    // the studio's shrine wall: a spot from the hall ceiling on the brass Ganesha
    // and the sign; gentle by day, warmer at night
    this.shrineSpot = spot([0.1, FLOOR + 2.35, 7.4], [0, FLOOR + 1.7, 4.4], 0, 0.78, 7, []);
    this.shrineSpot.penumbra = 1;
  }

  private tree(parent: THREE.Object3D, x: number, z: number, s: number, bark: THREE.Material, leafMat: THREE.Material, leaves: number, seed: number) {
    const rnd = this.rngFor(seed);
    const tube = (pts: THREE.Vector3[], r: number) => {
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, r, 7, false);
      this.disposables.push(geo);
      const m = new THREE.Mesh(geo, bark);
      m.castShadow = true;
      parent.add(m);
    };
    const top = new THREE.Vector3(x + (rnd() - 0.5) * 0.6 * s, 3.3 * s, z + (rnd() - 0.5) * 0.6 * s);
    tube([new THREE.Vector3(x, 0, z), new THREE.Vector3(x + (rnd() - 0.5) * 0.3 * s, 1.6 * s, z), top], 0.15 * s);
    const ends: THREE.Vector3[] = [top];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rnd();
      const start = top.clone().add(new THREE.Vector3(0, -rnd() * 0.9 * s, 0));
      const len = (1.3 + rnd() * 1.1) * s;
      const end = start.clone().add(new THREE.Vector3(Math.cos(a) * len, (0.5 + rnd() * 0.9) * s, Math.sin(a) * len));
      const mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.25 * s, 0));
      tube([start, mid, end], 0.055 * s);
      ends.push(end);
    }
    const cardGeo = new THREE.PlaneGeometry(0.8 * s, 0.8 * s);
    this.disposables.push(cardGeo);
    const cards = new THREE.InstancedMesh(cardGeo, leafMat, leaves);
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < leaves; i++) {
      const e = ends[i % ends.length];
      const r = Math.cbrt(rnd()) * 1.25 * s;
      const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1);
      o.position.set(e.x + r * Math.sin(ph) * Math.cos(th), e.y + r * Math.cos(ph) * 0.65, e.z + r * Math.sin(ph) * Math.sin(th));
      o.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
      const sc = 0.7 + rnd() * 0.6;
      o.scale.set(sc, sc, sc);
      o.updateMatrix();
      cards.setMatrixAt(i, o.matrix);
      const v = (0.48 + 0.55 * (r / (1.25 * s))) * (0.82 + rnd() * 0.36);
      col.setRGB(v * (0.88 + rnd() * 0.12), v, v * (0.78 + rnd() * 0.14)); // varied greens, darker inside
      cards.setColorAt(i, col);
    }
    cards.castShadow = true;
    cards.receiveShadow = true;
    parent.add(cards);
  }

  // ── the house: the architect's model ─────────────────────────
  private async loadHouse() {
    const url = this.hq ? "/models/house-web.glb" : "/models/house-lite.glb";
    let gltf;
    try {
      gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    } catch {
      this.onFail?.();
      return;
    }
    if (this.disposed) return;
    const model = gltf.scene;
    model.position.copy(OFFSET);
    this.house.add(model);
    this.world.add(this.house);
    model.updateMatrixWorld(true);

    const plaster = new THREE.MeshStandardMaterial({ color: 0xb9a68f, roughness: 0.92 });
    this.disposables.push(plaster);
    // parts exported without a material take the model's own lime plaster (texture and all)
    let lime: THREE.Material = plaster;
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.Material)?.name === "Plaster_02_1K") lime = m.material as THREE.Material;
    });
    const arch: THREE.Mesh[] = [];
    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      this.disposables.push(m.geometry);
      // the logo and lettering on the shrine wall: shown in the exact brand colours (see BRAND)
      const brandHex = BRAND.find(([re]) => re.test((m.material as THREE.Material)?.name || ""))?.[1];
      if (brandHex !== undefined) {
        const bm = new THREE.MeshBasicMaterial({ clippingPlanes: [this.rise] });
        this.disposables.push(bm);
        m.material = bm;
        this.brandMats.push({ mat: bm, hex: brandHex });
        return;
      }
      // a part exported without a material would render as bare metal: give it lime plaster
      if (!m.material || (Array.isArray(m.material) && !m.material.length)) m.material = lime;
      const mat = m.material as THREE.MeshStandardMaterial;
      const name = mat.name || "";
      // the model's own site plate is replaced by the lawn and path
      if (/Soil_04/.test(name)) {
        m.visible = false;
        return;
      }
      if (mat !== plaster) this.disposables.push(mat);
      if (/Metal_10/.test(name)) {
        // the brass Ganesha and the oil lamps
        mat.color.set(0xc9a25a);
        mat.metalness = 1;
        mat.roughness = 0.32;
        mat.envMapIntensity = 1.6;
      } else if (/Brick 02/.test(name)) {
        // the outer brick walls: the same brick, a little deeper in tone
        mat.color.multiplyScalar(0.74);
      } else if (/^Material-18502/.test(name)) {
        mat.color.set(0x9a4630); // photinia "Red Robin": the red new growth at the top
      } else if (/^Material-18/.test(name)) {
        mat.color.set(0x55753f); // photinia leaves: green, not the export's pale grey
      } else if (/Metal_06/.test(name)) {
        // the gable louvres, rafter ends and brackets: a quiet grey instead of white
        mat.color.setRGB(0.24, 0.24, 0.23);
        mat.envMapIntensity = 0.7;
      } else if (/Marble_06_dado/.test(name)) {
        // the stone panels beside the front door: same texture, a deeper tone
        mat.color.multiplyScalar(0.62);
      } else if (/Glass/.test(name)) {
        // clear glass: a faint dark tint and crisp reflections of the sky, not a frosted sheet
        mat.transparent = true;
        mat.opacity = 0;
        mat.depthWrite = false;
        mat.color.set(0x1f2b2c);
        mat.roughness = 0.02;
        mat.metalness = 0;
        mat.envMapIntensity = 1.6;
        this.glass.push(mat);
      } else {
        mat.envMapIntensity = 0.9;
      }
      // the whole house rises with one plane, a brick course at a time
      mat.clippingPlanes = [this.rise];
      mat.clipShadows = true;
      m.castShadow = !/Glass/.test(name);
      m.receiveShadow = true;
      if (!NOT_ARCH.test(name) && !/Glass/.test(name)) arch.push(m);
    });

    // the line drawing: the architecture's edges, merged into one draw call
    const parts: Float32Array[] = [];
    let total = 0;
    for (const m of arch) {
      const e = new THREE.EdgesGeometry(m.geometry, 32);
      e.applyMatrix4(m.matrixWorld);
      const a = e.attributes.position.array as Float32Array;
      parts.push(a);
      total += a.length;
      e.dispose();
    }
    const pos = new Float32Array(total);
    let off = 0;
    for (const a of parts) {
      pos.set(a, off);
      off += a.length;
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.lineCount = total / 3;
    const lm = new THREE.LineBasicMaterial({ color: preTone(0xeadfc8, this.exposure), transparent: true, opacity: 0.95, depthTest: false, fog: false });
    this.disposables.push(lg, lm);
    this.lines = new THREE.LineSegments(lg, lm);
    this.lines.renderOrder = 12;
    this.lines.frustumCulled = false;
    this.scene.add(this.lines);

    this.houseReady = true;
    this.maybeReady();
  }

  // ground and path textures are generated a few at a time so the page stays responsive
  private async generateTextures() {
    const size = this.hq ? 512 : 256;
    const sets = {} as Record<"ground" | "paver", TX.TexSet>;
    for (const [k, f] of [["ground", () => TX.ground(size)], ["paver", () => TX.paver(size)]] as const) {
      await new Promise((r) => setTimeout(r, 0));
      sets[k] = f();
    }
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    for (const { mat, key } of this.texTargets) {
      const s = sets[key];
      for (const slot of ["map", "normalMap", "roughnessMap"] as const) {
        const t = s[slot].clone();
        t.repeat.set(1 / s.tile[0], 1 / s.tile[1]);
        t.anisotropy = aniso;
        t.needsUpdate = true;
        mat[slot] = t;
        this.disposables.push(t);
      }
      mat.normalScale.set(1, 1);
      mat.needsUpdate = true;
    }
    for (const s of Object.values(sets)) this.disposables.push(s.map, s.normalMap, s.roughnessMap);
    this.texReady = true;
    this.maybeReady();
  }

  private maybeReady() {
    if (!this.texReady || !this.houseReady || this.disposed) return;
    this.p = this.target; // the page may have loaded part of the way down
    this.renderOnce();
    this.onReady?.();
    // compile every material now, while the drawing is on screen, so the first
    // scroll into the build doesn't stall on a phone
    setTimeout(() => this.prewarm(), 60);
  }

  // ── the sun: morning to golden hour while the house goes up
  private updateSun(t: number, force = false) {
    const k = smooth(range(t, 0.12, 0.5));
    // at night the sun keeps sinking: golden and low first, below the horizon last
    const elev = lerp(lerp(50, 24, k), -9, this.nightK) * D2R;
    const az = (lerp(62, -40, k) - this.nightK * 14) * D2R;
    this.sunDir.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az)).normalize();
    for (const s of [this.sky, this.envSky]) s.material.uniforms.sunPosition.value.copy(this.sunDir);
    // the key light is the sun until it has nearly set (and is faint), then the moon:
    // the switch happens while it is dim, so shadows never jump
    const lightDir = this.nightK < 0.76 ? this.sunDir : this.moonDir;
    this.sun.position.copy(this.sun.target.position).addScaledVector(lightDir, 60);
    const warm = 1 - clamp((elev / D2R - 22) / 26);
    this.sun.color.setRGB(lerp(1, 0.62, this.nightK), lerp(lerp(0.95, 0.7, warm), 0.72, this.nightK), lerp(lerp(0.88, 0.46, warm), 1.0, this.nightK));
    for (const s of [this.sky, this.envSky]) s.material.uniforms.turbidity.value = lerp(3.4, 5.6, warm); // clear air, not milky haze
    const key = `${Math.round(elev / D2R / (this.hq ? 1.5 : 4))}:${Math.round(az / D2R / (this.hq ? 3 : 8))}`;
    // relighting the reflections is the costliest step: at most a few times a second, however fast the scroll
    const wait = [160, 350, 600, 900][this.level];
    if (force || (key !== this.lastEnvKey && performance.now() - this.lastEnvAt > wait)) {
      this.lastEnvKey = key;
      this.lastEnvAt = performance.now();
      const old = this.envRT;
      this.envRT = this.pmrem.fromScene(this.envScene, 0, 1, 3000);
      this.scene.environment = this.envRT.texture;
      old?.dispose();
    }
  }

  private pathU(t: number) {
    const k = this.knots;
    let i = 0;
    while (i < k.length - 2 && t > k[i + 1]) i++;
    return (i + smooth(range(t, k[i], k[i + 1]))) / (k.length - 1);
  }

  // ── state for a given scroll position
  private apply(t: number, now: number, dt: number) {
    // 1. drawing → site
    const sheet = 1 - smooth(range(t, 0.095, 0.16));
    (this.overlay.material as THREE.ShaderMaterial).uniforms.uA.value = sheet;
    this.world.visible = this.sky.visible = sheet < 0.999;
    if (this.lines) {
      const draw = Math.max(0.75, range(t, 0, 0.11));
      this.lines.geometry.setDrawRange(0, Math.floor(this.lineCount * (1 - Math.pow(1 - draw, 3))) & ~1);
      const lineA = 1 - smooth(range(t, 0.2, 0.36));
      (this.lines.material as THREE.LineBasicMaterial).opacity = 0.95 * lineA * (sheet > 0.5 ? 1 : 0.6);
      this.lines.visible = lineA > 0.01;
    }
    (this.grid.material as THREE.Material).opacity = sheet;
    this.grid.visible = sheet > 0.01;

    // 2. construction: the house rises from the soil to the ridge, course by course
    const T = range(t, 0.13, 0.46);
    const h = T * (ROOF_TOP + 0.2);
    this.rise.constant = T >= 1 ? 1e4 : T <= 0 ? -1 : Math.floor(h / COURSE) * COURSE;
    for (const g of this.glass) g.opacity = clamp((T - 0.85) / 0.15) * 0.16;

    // 3. sun and sky; night arrives with the evening part of the time-lapse
    // a long, gentle dusk across the build and the walk to the porch
    this.nightK = this.nightBlend * smoother(range(t, 0.2, 0.68));
    this.updateSun(t);
    const k = smooth(range(t, 0.12, 0.5));
    const sunPart = 1 - smooth(range(this.nightK, 0.45, 0.76));
    const moonPart = smooth(range(this.nightK, 0.76, 0.98));
    this.sun.intensity = lerp(5.2, 4.6, k) * lerp(1, 0.6, smooth(range(this.nightK, 0, 0.45))) * sunPart + 0.45 * moonPart;
    this.hemi.intensity = lerp(lerp(0.22, 0.16, k), 0.06, this.nightK);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.setRGB(lerp(lerp(0.78, 0.86, k), 0.06, this.nightK), lerp(lerp(0.8, 0.72, k), 0.08, this.nightK), lerp(lerp(0.82, 0.6, k), 0.13, this.nightK));

    // shadows: again when the walls or the sun have moved, otherwise a few times a second for the leaves
    const sk = `${this.rise.constant.toFixed(2)}:${this.sun.position.x.toFixed(1)}:${this.sun.position.y.toFixed(1)}:${this.sun.position.z.toFixed(1)}`;
    if (sk !== this.shadowKey || ++this.shadowTick >= [3, 6, 12, 30][this.level]) {
      this.shadowKey = sk;
      this.shadowTick = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }

    // 4. evening lamps inside, outdoor lights only at night
    const lamps = Math.max(smooth(range(t, 0.44, 0.6)), this.nightK);
    // outdoor lights switch on one after another as it gets dark
    this.nightLights.forEach((n, i) => (n.light.intensity = n.base * smooth(range(this.nightK, 0.3 + (i % 5) * 0.06, 0.62 + (i % 5) * 0.06))));
    if (this.stars) {
      (this.stars.material as THREE.ShaderMaterial).uniforms.uA.value = smooth(range(this.nightK, 0.7, 1));
      this.stars.visible = this.nightK > 0.7;
    }
    if (this.onAtmosphere && Math.abs(this.nightK - this.lastAtmos) > 0.01) {
      this.lastAtmos = this.nightK;
      this.onAtmosphere(this.nightK);
    }
    for (const n of this.lamps) n.light.intensity = n.base * lamps;
    for (const g of this.glows) g.emissiveIntensity = smooth(range(this.nightK, 0.35, 0.75)) * 4.5;
    this.lightPool.uniforms.uA.value = smooth(range(this.nightK, 0.35, 0.75));
    if (this.shrineSpot) this.shrineSpot.intensity = lerp(3, 6.5, this.nightK);
    if (this.bloom) this.bloom.strength = smooth(range(this.nightK, 0.3, 0.8)) * 0.32; // night lamps only

    // 5. camera: a walk, with footsteps only while you are moving
    const u = this.pathU(t);
    const cam = this.camPath.getPoint(u);
    const moved = cam.distanceTo(this.prevCam);
    this.prevCam.copy(cam);
    const walking = range(t, 0.46, 0.52) * (moved > 0.0005 ? 1 : 0);
    this.walk += (walking - this.walk) * (1 - Math.exp(-dt / 220));
    this.stride += moved;
    const phase = (this.stride / 0.72) * Math.PI;
    cam.y += Math.abs(Math.sin(phase)) * 0.025 * this.walk - 0.012 * this.walk;
    cam.x += Math.sin(phase * 0.5) * 0.012 * this.walk;
    const drift = (1 - range(t, 0, 0.3)) * 0.6;
    cam.x += Math.sin(now * 0.0003) * drift;
    cam.y += Math.cos(now * 0.00025) * drift * 0.5;
    this.camera.position.copy(cam);
    this.camera.lookAt(this.lookPath.getPoint(u));

    // 6. stepping inside: eyes adjusting to the dimmer rooms
    const inside = smooth(range(t, 0.6, 0.68));
    this.adapt += (inside - this.adapt) * (1 - Math.exp(-dt / 900));
    this.renderer.toneMappingExposure = this.exposure * lerp(1, 1.6, this.adapt) * lerp(1, 1.9, this.nightK * (1 - this.adapt * 0.8));
    this.scene.environmentIntensity = lerp(0.55, 0.4, this.adapt);
    {
      // keep the logo in its true colours: undo the exposure and tone curve for these flat panels
      const key = `${this.renderer.toneMappingExposure.toFixed(3)}:${this.nightK.toFixed(2)}`;
      if (key !== this.brandKey && this.brandMats.length) {
        this.brandKey = key;
        const dim = lerp(1, 0.72, this.nightK);
        for (const b of this.brandMats) preTone(b.hex, this.renderer.toneMappingExposure, b.mat.color).multiplyScalar(dim);
      }
    }
    {
      const ov = (this.overlay.material as THREE.ShaderMaterial).uniforms;
      const e = Math.round(this.renderer.toneMappingExposure * 1000);
      if (ov.uA.value > 0.001 && e !== this.sheetKey) {
        this.sheetKey = e;
        preTone(SHEET, e / 1000, ov.uC.value);
      }
      if (this.grade) {
        this.grade.uniforms.uK.value = 1 - ov.uA.value;
        this.grade.uniforms.uT.value = now / 1000;
      }
    }

    const ci = CHAPTERS.reduce((a, c, i) => (t >= c.at ? i : a), 0);
    if (ci !== this.chapter) {
      this.chapter = ci;
      this.onChapter?.(ci);
    }
  }

  private prewarm() {
    if (this.disposed) return;
    const vis = [this.world.visible, this.sky.visible, this.overlay.visible];
    const c = this.rise.constant;
    this.world.visible = this.sky.visible = true;
    this.overlay.visible = false;
    this.rise.constant = 1e4;
    // one hidden, tiny render of the whole house: compiles the shaders (shadow ones
    // too) and uploads every texture, off screen, while nobody is scrolling yet
    const rt = new THREE.WebGLRenderTarget(32, 32);
    let ms = 0;
    try {
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.setRenderTarget(rt);
      this.renderer.render(this.scene, this.camera);
      ms = this.measure();
    } catch {
      /* best effort */
    } finally {
      this.renderer.setRenderTarget(null);
      rt.dispose();
      [this.world.visible, this.sky.visible, this.overlay.visible] = vis;
      this.rise.constant = c;
      this.shadowKey = "";
    }
    this.setLevel(ms > 60 ? 3 : ms > 32 ? 2 : ms > 13 ? 1 : 0);
  }

  /** evening or night: the time-lapse ends at golden hour, or carries on into the night */
  setNight(on: boolean, instant = false) {
    this.nightTarget = on ? 1 : 0;
    if (instant) this.nightBlend = this.nightTarget;
    if (!this.running) this.renderOnce();
  }

  setProgress(t: number) {
    this.target = clamp(t);
    if (!this.running) this.renderOnce();
  }

  resize(w: number, h: number) {
    const key = `${w}x${h}`;
    if (key === this.size) return;
    this.size = key;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 64 : this.hq ? 46 : 54;
    this.camera.updateProjectionMatrix();
    this.renderOnce();
  }

  private renderOnce() {
    this.apply(this.p, performance.now(), 16);
    this.composer.render();
  }

  private loop = (now: number) => {
    if (!this.running) return;
    const real = Math.min(1000, now - (this.last || now));
    const dt = Math.min(64, real);
    this.last = now;
    this.clock += dt / 1000;
    this.frameMs += (dt - this.frameMs) * 0.05;
    // Too slow for 2 s: one step lighter, and carry on. The house is never taken away in the middle of
    // the walk. (38 ms, not 33: a phone in battery saver runs at exactly 30 frames a second.)
    if (this.level < 3 && this.frameMs > (this.level ? 38 : 30)) {
      this.slowMs += real;
      if (this.slowMs > 2000) this.setLevel(this.level + 1);
    } else this.slowMs = 0;
    // a device that only manages a few frames a second at the lightest setting gets the still picture,
    // but only while it is still at the very start, where nothing moves
    this.crawlMs = this.level === 3 && real > 180 ? this.crawlMs + real : 0;
    if (this.crawlMs > 4000 && this.p < 0.01 && this.target < 0.01) {
      this.stop();
      this.onFail?.();
      return;
    }
    this.uTime.value = this.clock;
    this.nightBlend += (this.nightTarget - this.nightBlend) * (1 - Math.exp(-dt / 1400));
    if (Math.abs(this.nightTarget - this.nightBlend) < 0.001) this.nightBlend = this.nightTarget;
    const k = 1 - Math.exp(-dt / 150);
    // follow the scroll smoothly, but never leap: at most half the walk per second
    const most = (dt / 1000) * 0.5;
    this.p += clamp((this.target - this.p) * k, -most, most);
    if (Math.abs(this.target - this.p) < 0.00003) this.p = this.target;
    this.apply(this.p, now, dt);
    this.composer.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  /** 0 = everything; 1 = no ambient occlusion, plain resolution; 2 and 3 = softer picture, smaller shadows */
  private setLevel(level: number) {
    if (level <= this.level) return;
    this.level = level;
    this.slowMs = 0;
    this.frameMs = 16; // judge the new setting afresh
    if (this.gtao) this.gtao.enabled = false;
    if (level > 1 && this.bloom) this.bloom.enabled = false;
    const ratio = Math.min(this.renderer.getPixelRatio(), [1.5, 1, 0.8, 0.62][level]);
    const c = this.renderer.domElement;
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(c.clientWidth, c.clientHeight);
    const shadow = level === 1 ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x > shadow) {
      this.sun.shadow.mapSize.set(shadow, shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.shadowKey = "";
  }

  /** Times one real frame of the finished house, unseen, and picks the setting before the walk begins. */
  private measure() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.hq ? 4 : 0 });
    const px = new Uint16Array(4);
    let ms = 0;
    for (let i = 0; i < 2; i++) {
      const t0 = performance.now();
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.setRenderTarget(rt);
      this.renderer.render(this.scene, this.camera);
      this.renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px); // waits until the frame is really drawn
      ms = performance.now() - t0; // the second one counts: the first still warms up
    }
    this.renderer.setRenderTarget(null);
    rt.dispose();
    return ms;
  }

  get ready() {
    return this.texReady && this.houseReady;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    this.p = this.target; // it was off screen: pick up where the page is now
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.disposables.forEach((d) => d.dispose());
    this.lightPool.dispose();
    this.envRT?.dispose();
    this.pmrem.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
