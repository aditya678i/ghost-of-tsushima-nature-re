import * as THREE from './three.module.min.js';
import {
  createTerrainTextures,
  createRockTexture,
  createBarkTextures,
  createPampasPlumeTexture,
  createFoliageSprigTexture,
  createSingleLeafParticleTexture,
  createFlowerTexture
} from './textures.js';
import {
  SHARED_NOISE_GLSL,
  SKY_VERTEX_SHADER,
  SKY_FRAGMENT_SHADER,
  GRASS_VERTEX_SHADER,
  GRASS_FRAGMENT_SHADER,
  TREE_SPRIG_VERTEX_SHADER,
  TREE_SPRIG_FRAGMENT_SHADER,
  POSTPROCESS_VERTEX_SHADER,
  POSTPROCESS_FRAGMENT_SHADER
} from './shaders.js';

// ============================================================================
// Ghost of Tsushima Reverse-Engineered Engine State & Presets
// Extracted from GhostOfTsushima.exe (CGrassParameters, CTreeWindPreset,
// CCloudsSim, CFxVolumetric, Purkinje, GuidingWind)
// ============================================================================
export const ENGINE_PARAMS = {
  preset: 'Golden Sunset',
  timeOfDay: 17.55, // Hours 0..24 (17.55 = dramatic Golden Sunset with low sun rays through tree)
  autoCycle: false,
  cycleSpeed: 0.35,

  // Wind & Gust (GhostOfTsushima.exe globals)
  WIND_DIRECTION: 32, // degrees
  WIND_SPEED: 1.35,
  GUST_AMPLITUDE: 1.55,
  GUST_TRAVEL_SPEED: 1.15,
  GUST_DENSITY: 0.62,
  GUST_MAP_SCALE: 0.78,
  GUST_VARIANCE_RATE: 0.45,
  GUST_AMP_HF: 1.15,
  GUST_TRAVEL_HF: 1.45,
  GUST_SCALE_HF: 1.25,
  GUST_ROT_HF: 1.65,

  // CGrassParameters
  GRASS_HEIGHT: 1.05,
  BASE_TILT: 0.20,
  BASE_BEND: 0.42,
  WIND_SCALE: 1.22,
  WIND_SCALE_HF: 1.05,
  TRANSLUCENCY_SCALE: 0.85,
  DISPLACEMENT_BEND_SCALE: 1.35,
  PAMPAS_DENSITY: 0.82,

  // CTreeWindPreset (3-Level Hierarchical Sway)
  TRUNK_SWAY_DIST: 0.24,
  TRUNK_SWAY_SPEED: 0.82,
  BRANCH_SWAY_DIST: 0.42,
  BRANCH_SWAY_SPEED: 1.38,
  SUBBRANCH_SWAY_DIST: 0.22,
  SUBBRANCH_SWAY_SPEED: 2.35,

  // Atmosphere, Sky, Sun, Moon & Purkinje
  SUN_LIGHT_Z_BIAS: 0.62, // Makes sunrise/sunset more reddish-pink
  SUN_SIZE: 1.15,
  SUN_BRIGHTNESS: 1.45,
  MOON_SIZE: 1.35,
  MOON_BRIGHTNESS: 1.25,
  CLOUD_DENSITY: 0.22, // -0.35 to +0.62
  CLOUD_SPEED: 1.15,
  VOLFOG_CLOUD_SHADOW_SHARPENING: 1.35,
  RAY_STRENGTH: 0.92,
  FLARE_INTENSITY: 0.52,
  PURKINJE_STRENGTH: 0.78,
  PURKINJE_SHIFT_HUE: 0.62,
  PURKINJE_SHIFT_SATURATION: 0.42,

  // Camera
  CAM_FOV: 50
};

export const PRESETS = {
  'Golden Sunset': {
    timeOfDay: 17.55,
    WIND_DIRECTION: 32,
    WIND_SPEED: 1.35,
    GUST_AMPLITUDE: 1.55,
    GUST_TRAVEL_SPEED: 1.15,
    TRANSLUCENCY_SCALE: 0.88,
    PAMPAS_DENSITY: 0.85,
    SUN_LIGHT_Z_BIAS: 0.64,
    CLOUD_DENSITY: 0.22,
    RAY_STRENGTH: 0.95,
    FLARE_INTENSITY: 0.56,
    leafMode: 'maple',
    leafTintA: 0xd9661f,
    leafTintB: 0xf4b23c,
    fogHex: 0x5c362c
  },
  'Crimson Maple': {
    timeOfDay: 15.8,
    WIND_DIRECTION: 48,
    WIND_SPEED: 1.65,
    GUST_AMPLITUDE: 1.85,
    GUST_TRAVEL_SPEED: 1.35,
    TRANSLUCENCY_SCALE: 0.82,
    PAMPAS_DENSITY: 0.72,
    SUN_LIGHT_Z_BIAS: 0.38,
    CLOUD_DENSITY: 0.30,
    RAY_STRENGTH: 0.78,
    FLARE_INTENSITY: 0.36,
    leafMode: 'maple',
    leafTintA: 0xa81c18,
    leafTintB: 0xe24722,
    fogHex: 0x4b4244
  },
  'Sakura Dawn': {
    timeOfDay: 6.45,
    WIND_DIRECTION: 18,
    WIND_SPEED: 1.05,
    GUST_AMPLITUDE: 1.25,
    GUST_TRAVEL_SPEED: 0.92,
    TRANSLUCENCY_SCALE: 0.95,
    PAMPAS_DENSITY: 0.65,
    SUN_LIGHT_Z_BIAS: 0.78,
    CLOUD_DENSITY: 0.14,
    RAY_STRENGTH: 0.88,
    FLARE_INTENSITY: 0.48,
    leafMode: 'sakura',
    leafTintA: 0xf29eb4,
    leafTintB: 0xffe4ec,
    fogHex: 0x624656
  },
  'Nocturnal Moon Rays': {
    timeOfDay: 22.8,
    WIND_DIRECTION: 24,
    WIND_SPEED: 1.15,
    GUST_AMPLITUDE: 1.35,
    GUST_TRAVEL_SPEED: 0.98,
    TRANSLUCENCY_SCALE: 0.65,
    PAMPAS_DENSITY: 0.92,
    SUN_LIGHT_Z_BIAS: 0.35,
    CLOUD_DENSITY: 0.18,
    RAY_STRENGTH: 0.98,
    FLARE_INTENSITY: 0.42,
    leafMode: 'maple',
    leafTintA: 0x7b2d26,
    leafTintB: 0xab4c36,
    fogHex: 0x0b1628
  }
};

// ============================================================================
// Deterministic PRNG + Terrain Heightfield
// ============================================================================
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  // Hero tree crest on subtle elevated knoll at (0, -2.5)
  const treeKnoll = 1.45 * Math.exp(-((x * x + (z + 2.5) * (z + 2.5)) / 52.0));
  // Natural Tsushima hill roll
  const roll =
    0.55 * Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.09 - 0.2) +
    0.28 * Math.sin(x * 0.24 - z * 0.19) +
    0.10 * Math.cos(x * 0.55 + z * 0.47);
  // Cliff rim plateau drop-off outside r > 23.5
  let cliffDrop = 0.0;
  if (r > 22.5) {
    const t = Math.min(1.0, (r - 22.5) / 14.0);
    cliffDrop = -t * t * 18.0;
  }
  return treeKnoll + roll + cliffDrop;
}

// ============================================================================
// Engine Globals & Renderer Setup
// ============================================================================
const container = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Post-process handles ACES filmic + gamma
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sceneFog = new THREE.FogExp2(0x5c362c, 0.0068);
scene.fog = sceneFog;
const camera = new THREE.PerspectiveCamera(ENGINE_PARAMS.CAM_FOV, window.innerWidth / window.innerHeight, 0.15, 420);

// Render Targets for Two-Pass Volumetric Crepuscular Rays (CFxVolumetric)
const rtType = THREE.HalfFloatType;
const beautyRT = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  type: rtType,
  depthBuffer: true
});
const occlusionRT = new THREE.WebGLRenderTarget(
  Math.max(256, Math.floor(window.innerWidth * 0.5)),
  Math.max(144, Math.floor(window.innerHeight * 0.5)),
  {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.UnsignedByteType,
    depthBuffer: true
  }
);

const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// ============================================================================
// Shared Wind + Lighting Uniform Block (kept synced every frame)
// ============================================================================
const sharedUniforms = {
  uTime: { value: 0 },
  uWindDir: { value: new THREE.Vector2(Math.sin((32 * Math.PI) / 180), Math.cos((32 * Math.PI) / 180)) },
  uWindSpeed: { value: ENGINE_PARAMS.WIND_SPEED },
  uGustAmplitude: { value: ENGINE_PARAMS.GUST_AMPLITUDE },
  uGustTravelSpeed: { value: ENGINE_PARAMS.GUST_TRAVEL_SPEED },
  uGustDensity: { value: ENGINE_PARAMS.GUST_DENSITY },
  uGustScale: { value: ENGINE_PARAMS.GUST_MAP_SCALE },
  uGustVarianceRate: { value: ENGINE_PARAMS.GUST_VARIANCE_RATE },
  uGustAmpHF: { value: ENGINE_PARAMS.GUST_AMP_HF },
  uGustTravelHF: { value: ENGINE_PARAMS.GUST_TRAVEL_HF },
  uGustScaleHF: { value: ENGINE_PARAMS.GUST_SCALE_HF },
  uGustRotHF: { value: ENGINE_PARAMS.GUST_ROT_HF },

  uGrassHeight: { value: ENGINE_PARAMS.GRASS_HEIGHT },
  uBaseTilt: { value: ENGINE_PARAMS.BASE_TILT },
  uBaseBend: { value: ENGINE_PARAMS.BASE_BEND },
  uWindScale: { value: ENGINE_PARAMS.WIND_SCALE },
  uWindScaleHF: { value: ENGINE_PARAMS.WIND_SCALE_HF },
  uWindSpherePos: { value: new THREE.Vector3(999, 0, 999) },
  uDispBendScale: { value: ENGINE_PARAMS.DISPLACEMENT_BEND_SCALE },
  uPampasDensity: { value: ENGINE_PARAMS.PAMPAS_DENSITY },

  uTrunkSwayDist: { value: ENGINE_PARAMS.TRUNK_SWAY_DIST },
  uTrunkSwaySpeed: { value: ENGINE_PARAMS.TRUNK_SWAY_SPEED },
  uBranchSwayDist: { value: ENGINE_PARAMS.BRANCH_SWAY_DIST },
  uBranchSwaySpeed: { value: ENGINE_PARAMS.BRANCH_SWAY_SPEED },
  uSubBranchSwayDist: { value: ENGINE_PARAMS.SUBBRANCH_SWAY_DIST },
  uSubBranchSwaySpeed: { value: ENGINE_PARAMS.SUBBRANCH_SWAY_SPEED },

  uSunDir: { value: new THREE.Vector3(0.2, 0.25, -0.9).normalize() },
  uMoonDir: { value: new THREE.Vector3(-0.2, -0.25, 0.9).normalize() },
  uSunColor: { value: new THREE.Color(1.0, 0.72, 0.42) },
  uMoonColor: { value: new THREE.Color(0.68, 0.82, 1.0) },
  uDayFactor: { value: 0.7 },
  uTwilightFactor: { value: 0.6 },
  uTranslucencyScale: { value: ENGINE_PARAMS.TRANSLUCENCY_SCALE },
  uOcclusionPass: { value: 0.0 },
  uFogColor: { value: new THREE.Color(0x5c362c) },
  uFogDensity: { value: 0.014 }
};

// ============================================================================
// Textures & Occlusion Material Helpers
// ============================================================================
const terrainTex = createTerrainTextures();
const rockTex = createRockTexture();
const barkTex = createBarkTextures();
const pampasTex = createPampasPlumeTexture();
const mapleTex = createFoliageSprigTexture('maple');
const sakuraTex = createFoliageSprigTexture('sakura');
const leafParticleTex = createSingleLeafParticleTexture(false);
const petalParticleTex = createSingleLeafParticleTexture(true);
const flowerTex = createFlowerTexture();

const blackOcclusionMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
const occlusionSwapList = []; // { mesh, beautyMat, occMat }

// ============================================================================
// 1. Sky Dome + Volumetric Clouds + Sun/Moon/Stars (CFxSky + CCloudsSim)
// ============================================================================
const skyUniforms = {
  uTime: sharedUniforms.uTime,
  uSunDir: sharedUniforms.uSunDir,
  uMoonDir: sharedUniforms.uMoonDir,
  uSunColor: sharedUniforms.uSunColor,
  uMoonColor: sharedUniforms.uMoonColor,
  uSunBrightness: { value: ENGINE_PARAMS.SUN_BRIGHTNESS },
  uMoonBrightness: { value: ENGINE_PARAMS.MOON_BRIGHTNESS },
  uSunSize: { value: ENGINE_PARAMS.SUN_SIZE },
  uMoonSize: { value: ENGINE_PARAMS.MOON_SIZE },
  uSunLightZBias: { value: ENGINE_PARAMS.SUN_LIGHT_Z_BIAS },
  uCloudDensity: { value: ENGINE_PARAMS.CLOUD_DENSITY },
  uCloudSpeed: { value: ENGINE_PARAMS.CLOUD_SPEED },
  uCloudShadowSharpening: { value: ENGINE_PARAMS.VOLFOG_CLOUD_SHADOW_SHARPENING },
  uRayleighStrength: { value: 1.05 },
  uMieStrength: { value: 1.25 },
  uMiePhase: { value: 0.78 },
  uSkyPolarization: { value: 0.65 },
  uStarEmissiveBias: { value: 1.25 },
  uOcclusionPass: sharedUniforms.uOcclusionPass
};

const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  vertexShader: SKY_VERTEX_SHADER,
  fragmentShader: SKY_FRAGMENT_SHADER,
  side: THREE.BackSide,
  depthWrite: false
});
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 32), skyMat);
skyMesh.frustumCulled = false;
scene.add(skyMesh);

// ============================================================================
// 2. Scene Lights (Sun/Moon Directional + Hemisphere + Lantern + Cloud Shadow Sim)
// ============================================================================
const dirLight = new THREE.DirectionalLight(0xffb570, 2.2);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 90;
const dCam = 24;
dirLight.shadow.camera.left = -dCam;
dirLight.shadow.camera.right = dCam;
dirLight.shadow.camera.top = dCam;
dirLight.shadow.camera.bottom = -dCam;
dirLight.shadow.bias = -0.0007;
scene.add(dirLight);
scene.add(dirLight.target);

const hemiLight = new THREE.HemisphereLight(0xaac8eb, 0x3b482e, 1.05);
scene.add(hemiLight);

const bounceLight = new THREE.DirectionalLight(0x88a4c8, 0.42);
bounceLight.position.set(10, 6, 18);
scene.add(bounceLight);

// ============================================================================
// 3. Tsushima Cliff Plateau Terrain, Distant Mountains & Ocean Plane
// ============================================================================
function buildTerrain() {
  const size = 76;
  const segs = 136;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const norm = geo.attributes.normal;
  const grassCol = new THREE.Color(0x526b36);
  const mossCol = new THREE.Color(0x3b4d27);
  const rockCol = new THREE.Color(0x4a4e54);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);
    const slope = 1.0 - Math.max(0, ny);
    const noiseMix = 0.5 + 0.5 * Math.sin(x * 0.35 + z * 0.25);

    const c = grassCol.clone().lerp(mossCol, noiseMix * 0.6);
    if (slope > 0.16) {
      c.lerp(rockCol, Math.min(1.0, (slope - 0.16) * 3.8));
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    vertexColors: true,
    roughness: 0.78, // modulated slightly in loop for TerrainGrassSpec
    metalness: 0.04
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  occlusionSwapList.push({ mesh, beautyMat: mat, occMat: blackOcclusionMat });
  return mat;
}
const terrainMat = buildTerrain();

function buildDistantHorizon() {
  // Distant misty Tsushima coastal mountain ridges around radius 135m..185m
  const ridgeGeo = new THREE.CylinderGeometry(155, 175, 42, 96, 6, true);
  const pos = ridgeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    if (y > 0) {
      const peaks =
        11.0 * Math.sin(angle * 5.0 + 0.6) +
        6.5 * Math.cos(angle * 11.0 - 1.2) +
        4.0 * Math.sin(angle * 19.0 + 2.1);
      pos.setY(i, Math.max(-8, peaks - 1.5));
    } else {
      pos.setY(i, -26);
    }
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x1e252e,
    roughness: 0.95,
    side: THREE.BackSide
  });
  const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
  scene.add(ridgeMesh);
  occlusionSwapList.push({ mesh: ridgeMesh, beautyMat: ridgeMat, occMat: blackOcclusionMat });

  // Distant Moon/Sunset sea plane below the cliff edge
  const seaGeo = new THREE.CircleGeometry(245, 64);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x0c1b29,
    roughness: 0.22,
    metalness: 0.58
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.y = -15.5;
  scene.add(seaMesh);
  occlusionSwapList.push({ mesh: seaMesh, beautyMat: seaMat, occMat: blackOcclusionMat });
}
buildDistantHorizon();

// ============================================================================
// 4. Sculpted Cliffside Rocks & Stone Lantern (Toro)
// ============================================================================
function buildRocksAndLantern() {
  const rand = mulberry32(4109);
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    color: 0x6f7477,
    roughness: 0.88,
    metalness: 0.05
  });

  const rockSpots = [
    [-3.2, -3.6, 1.35, 0.72],
    [2.6, -3.1, 1.15, 0.62],
    [-8.5, 4.2, 1.85, 0.92],
    [10.2, 5.5, 2.2, 1.05],
    [-14.5, -9.2, 2.8, 1.3],
    [13.4, -10.8, 2.5, 1.15],
    [6.5, -15.0, 2.9, 1.25],
    [-11.0, 13.5, 2.4, 1.0]
  ];

  for (const [rx, rz, scaleXZ, scaleY] of rockSpots) {
    const g = new THREE.IcosahedronGeometry(1.0, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const n = 0.78 + 0.34 * Math.sin(vx * 3.1 + rz) * Math.cos(vz * 2.9 - rx) + 0.14 * rand();
      p.setXYZ(i, vx * n * scaleXZ, vy * n * scaleY, vz * n * scaleXZ);
    }
    g.computeVertexNormals();
    const rock = new THREE.Mesh(g, rockMat);
    rock.position.set(rx, getTerrainHeight(rx, rz) - 0.18 * scaleY, rz);
    rock.rotation.y = rand() * Math.PI * 2;
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    occlusionSwapList.push({ mesh: rock, beautyMat: rockMat, occMat: blackOcclusionMat });
  }

  // Traditional Japanese Stone Lantern (Toro)
  const lx = -4.6;
  const lz = 2.8;
  const ly = getTerrainHeight(lx, lz);
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(lx, ly, lz);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    color: 0x7d807d,
    roughness: 0.86
  });

  const addStonePart = (geo, yPos) => {
    const m = new THREE.Mesh(geo, stoneMat);
    m.position.y = yPos;
    m.castShadow = true;
    m.receiveShadow = true;
    lanternGroup.add(m);
    occlusionSwapList.push({ mesh: m, beautyMat: stoneMat, occMat: blackOcclusionMat });
    return m;
  };

  addStonePart(new THREE.CylinderGeometry(0.46, 0.56, 0.24, 6), 0.12);
  addStonePart(new THREE.CylinderGeometry(0.20, 0.26, 0.85, 8), 0.65);
  addStonePart(new THREE.CylinderGeometry(0.42, 0.30, 0.16, 6), 1.15);

  // Firebox pillars & inner warm shoji paper core
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const flameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), flameMat);
  flameMesh.position.y = 1.38;
  lanternGroup.add(flameMesh);
  occlusionSwapList.push({ mesh: flameMesh, beautyMat: flameMat, occMat: blackOcclusionMat });

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const pMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.08), stoneMat);
    pMesh.position.set(Math.cos(a) * 0.21, 1.38, Math.sin(a) * 0.21);
    pMesh.castShadow = true;
    lanternGroup.add(pMesh);
    occlusionSwapList.push({ mesh: pMesh, beautyMat: stoneMat, occMat: blackOcclusionMat });
  }

  // Curved Pagoda Roof + Finial
  addStonePart(new THREE.ConeGeometry(0.64, 0.34, 6), 1.72);
  addStonePart(new THREE.SphereGeometry(0.11, 10, 8), 1.94);

  const lanternLight = new THREE.PointLight(0xff9b3d, 2.2, 11.5, 1.7);
  lanternLight.position.set(0, 1.4, 0);
  lanternGroup.add(lanternLight);

  scene.add(lanternGroup);
  return { lanternLight, flameMat };
}
const { lanternLight, flameMat } = buildRocksAndLantern();

// ============================================================================
// 5. Hero Japanese Tree (Hierarchical Trunk -> Branch -> Sub-Branch + CSprigSet)
// ============================================================================
function buildHeroTree() {
  const rand = mulberry32(8821);
  const treeOrigin = new THREE.Vector3(0.0, getTerrainHeight(0, -2.5) - 0.15, -2.5);

  // Accumulate bark mesh attributes + tree weights for synchronized 3-level sway
  const barkPositions = [];
  const barkNormals = [];
  const barkUVs = [];
  const barkWeights = [];
  const barkIndices = [];
  let barkVertOffset = 0;

  // Accumulate CSprigSet leaf cluster cards around twig endpoints
  const sprigPositions = [];
  const sprigNormals = [];
  const sprigUVs = [];
  const sprigWeights = [];
  const sprigIndices = [];
  let sprigVertOffset = 0;

  function appendTaperedLimb(points, rStart, rEnd, radialSegs, tubularSegs, weightFn) {
    const curve = new THREE.CatmullRomCurve3(points);
    const frames = curve.computeFrenetFrames(tubularSegs, false);

    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const p = curve.getPointAt(t);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.85));
      const w = weightFn(t, p);

      for (let j = 0; j <= radialSegs; j++) {
        const theta = (j / radialSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        // Subtle bark ridge gnarl
        const ridge = 1.0 + 0.08 * Math.sin(theta * 5.0 + t * 8.0) * (1.0 - t * 0.6);

        const nx = cosT * N.x + sinT * B.x;
        const ny = cosT * N.y + sinT * B.y;
        const nz = cosT * N.z + sinT * B.z;

        barkPositions.push(p.x + nx * r * ridge, p.y + ny * r * ridge, p.z + nz * r * ridge);
        barkNormals.push(nx, ny, nz);
        barkUVs.push(j / radialSegs, t * 4.5);
        barkWeights.push(w[0], w[1], w[2], w[3]);
      }
    }

    const row = radialSegs + 1;
    for (let i = 0; i < tubularSegs; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = barkVertOffset + i * row + j;
        const b = barkVertOffset + (i + 1) * row + j;
        const c = barkVertOffset + (i + 1) * row + (j + 1);
        const d = barkVertOffset + i * row + (j + 1);
        barkIndices.push(a, b, d, b, c, d);
      }
    }
    barkVertOffset += (tubularSegs + 1) * row;
  }

  function addSprigCluster(center, scale, weights) {
    // 3 crossed & slightly arched foliage cards per twig cluster for fluffy 3D volume
    const cards = 3;
    for (let c = 0; c < cards; c++) {
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          (rand() - 0.5) * 0.75,
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.75
        )
      );
      const jitter = new THREE.Vector3(
        (rand() - 0.5) * scale * 0.55,
        (rand() - 0.35) * scale * 0.42,
        (rand() - 0.5) * scale * 0.55
      );
      const posCenter = center.clone().add(jitter);
      const w = scale * (0.85 + rand() * 0.45);
      const h = scale * (0.78 + rand() * 0.4);
      const arch = scale * 0.14;

      // 3x3 curved quad grid (or simple 4-vert slightly arched quad)
      const localVerts = [
        new THREE.Vector3(-w, -h * 0.6, arch),
        new THREE.Vector3(w, -h * 0.6, arch),
        new THREE.Vector3(w * 0.9, h * 0.8, -arch * 0.5),
        new THREE.Vector3(-w * 0.9, h * 0.8, -arch * 0.5)
      ];
      const uvs = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
      ];
      const n = new THREE.Vector3(0, 0.45, 0.89).normalize().applyQuaternion(q);

      for (let v = 0; v < 4; v++) {
        const p = localVerts[v].clone().applyQuaternion(q).add(posCenter);
        sprigPositions.push(p.x, p.y, p.z);
        sprigNormals.push(n.x, n.y, n.z);
        sprigUVs.push(uvs[v][0], uvs[v][1]);
        sprigWeights.push(weights[0], weights[1], weights[2], weights[3]);
      }

      sprigIndices.push(
        sprigVertOffset,
        sprigVertOffset + 1,
        sprigVertOffset + 2,
        sprigVertOffset,
        sprigVertOffset + 2,
        sprigVertOffset + 3
      );
      sprigVertOffset += 4;
    }
  }

  // Surface Roots hugging the knoll
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const p0 = treeOrigin.clone().add(new THREE.Vector3(0, 0.55, 0));
    const p1 = treeOrigin.clone().add(new THREE.Vector3(Math.cos(a) * 0.95, 0.22, Math.sin(a) * 0.95));
    const p2 = treeOrigin.clone().add(new THREE.Vector3(Math.cos(a) * 2.1, -0.25, Math.sin(a) * 2.1));
    appendTaperedLimb([p0, p1, p2], 0.32, 0.07, 7, 6, () => [0, 0, 0, 0]);
  }

  // Main Sculpted S-Curved Trunk
  const trunkPts = [
    treeOrigin.clone(),
    treeOrigin.clone().add(new THREE.Vector3(0.28, 1.6, -0.15)),
    treeOrigin.clone().add(new THREE.Vector3(0.72, 3.2, 0.22)),
    treeOrigin.clone().add(new THREE.Vector3(0.55, 4.7, 0.05))
  ];
  appendTaperedLimb(trunkPts, 0.62, 0.30, 12, 16, (t) => [Math.pow(t, 1.3), 0, 0, 0.15]);

  // 5 Sweeping Japanese Maple / Sakura Primary Limbs + Secondary Boughs + Twigs
  const crownCenter = trunkPts[3];
  const limbAngles = [0.2, 1.35, 2.55, 3.85, 5.15];
  const leafAnchorPositions = [];

  limbAngles.forEach((baseAng, idx) => {
    const limbOrigin = idx % 2 === 0 ? crownCenter : trunkPts[2].clone().lerp(crownCenter, 0.62);
    const len = 3.2 + rand() * 1.1;
    const elev = 1.65 + rand() * 1.05;
    const a = baseAng + (rand() - 0.5) * 0.28;
    const mid = limbOrigin.clone().add(
      new THREE.Vector3(Math.cos(a) * len * 0.52, elev * 0.68, Math.sin(a) * len * 0.52)
    );
    const tip = limbOrigin.clone().add(
      new THREE.Vector3(Math.cos(a) * len, elev, Math.sin(a) * len)
    );
    const phase = rand();
    appendTaperedLimb([limbOrigin, mid, tip], 0.24, 0.09, 9, 10, (t) => [
      0.85,
      Math.pow(t, 1.1),
      0.0,
      phase
    ]);

    // Secondary Boughs & Foliage Clouds
    const secCount = 3;
    for (let s = 0; s < secCount; s++) {
      const startPt = limbOrigin.clone().lerp(tip, 0.45 + s * 0.26);
      const sa = a + (s - 1) * 0.68 + (rand() - 0.5) * 0.25;
      const slen = 1.65 + rand() * 0.85;
      const sElev = 0.55 + rand() * 0.85;
      const sMid = startPt.clone().add(
        new THREE.Vector3(Math.cos(sa) * slen * 0.55, sElev * 0.72, Math.sin(sa) * slen * 0.55)
      );
      const sTip = startPt.clone().add(
        new THREE.Vector3(Math.cos(sa) * slen, sElev, Math.sin(sa) * slen)
      );
      const sphase = rand();
      appendTaperedLimb([startPt, sMid, sTip], 0.11, 0.032, 6, 7, (t) => [
        0.9,
        0.75 + t * 0.25,
        Math.pow(t, 1.2) * 0.85,
        sphase
      ]);

      // Fine sub-branch twigs + Sprig canopy clusters
      for (let tw = 0; tw < 4; tw++) {
        const twOrigin = startPt.clone().lerp(sTip, 0.4 + tw * 0.2);
        const twa = sa + (rand() - 0.5) * 1.4;
        const twTip = twOrigin.clone().add(
          new THREE.Vector3(
            Math.cos(twa) * (0.75 + rand() * 0.65),
            0.2 + rand() * 0.65,
            Math.sin(twa) * (0.75 + rand() * 0.65)
          )
        );
        const tphase = rand();
        appendTaperedLimb([twOrigin, twTip], 0.035, 0.014, 4, 4, (t) => [
          0.95,
          0.95,
          0.5 + t * 0.5,
          tphase
        ]);

        // Place multiple lush sprig clusters along twig tip
        addSprigCluster(twTip, 1.18 + rand() * 0.45, [0.95, 0.95, 1.0, tphase]);
        addSprigCluster(
          twOrigin.clone().lerp(twTip, 0.6),
          1.05 + rand() * 0.35,
          [0.92, 0.9, 0.82, sphase]
        );
        leafAnchorPositions.push(twTip);
      }
    }
  });

  // Central crown apex limb so canopy feels whole
  const apexTip = crownCenter.clone().add(new THREE.Vector3(0.35, 2.75, -0.15));
  appendTaperedLimb(
    [crownCenter, crownCenter.clone().add(new THREE.Vector3(0.15, 1.4, -0.1)), apexTip],
    0.20,
    0.04,
    7,
    8,
    (t) => [0.95, Math.pow(t, 0.9), t * 0.5, 0.5]
  );
  for (let k = 0; k < 12; k++) {
    const ang = (k / 12) * Math.PI * 2;
    const p = apexTip.clone().add(new THREE.Vector3(Math.cos(ang) * 1.15, (rand() - 0.4) * 0.85, Math.sin(ang) * 1.15));
    addSprigCluster(p, 1.25 + rand() * 0.35, [0.98, 0.98, 0.95, rand()]);
    leafAnchorPositions.push(p);
  }

  // Bark BufferGeometry + Standard Material with Hierarchical Wind Hook
  const barkGeo = new THREE.BufferGeometry();
  barkGeo.setAttribute('position', new THREE.Float32BufferAttribute(barkPositions, 3));
  barkGeo.setAttribute('normal', new THREE.Float32BufferAttribute(barkNormals, 3));
  barkGeo.setAttribute('uv', new THREE.Float32BufferAttribute(barkUVs, 2));
  barkGeo.setAttribute('aTreeWeights', new THREE.Float32BufferAttribute(barkWeights, 4));
  barkGeo.setIndex(barkIndices);

  const barkWindHeader = /* glsl */ `
    attribute vec4 aTreeWeights;
    uniform float uTime;
    uniform vec2 uWindDir;
    uniform float uWindSpeed;
    uniform float uGustAmplitude;
    uniform float uGustTravelSpeed;
    uniform float uGustDensity;
    uniform float uGustScale;
    uniform float uGustVarianceRate;
    uniform float uGustAmpHF;
    uniform float uGustTravelHF;
    uniform float uGustScaleHF;
    uniform float uGustRotHF;
    uniform float uTrunkSwayDist;
    uniform float uTrunkSwaySpeed;
    uniform float uBranchSwayDist;
    uniform float uBranchSwaySpeed;
    uniform float uSubBranchSwayDist;
    uniform float uSubBranchSwaySpeed;
    ${SHARED_NOISE_GLSL}
  `;

  const barkWindDisplacement = /* glsl */ `
    vec4 wpTree = modelMatrix * vec4(transformed, 1.0);
    vec3 wSampleTree = sampleTsushimaWind(
      wpTree.xz, uTime, uWindDir, uWindSpeed,
      uGustAmplitude, uGustTravelSpeed, uGustDensity, uGustScale, uGustVarianceRate,
      uGustAmpHF, uGustTravelHF, uGustScaleHF, uGustRotHF
    );
    float tWave = sin(uTime * uTrunkSwaySpeed + wpTree.y * 0.25) * 0.5 + 0.5;
    vec2 tOff = (wSampleTree.xy * 0.35 + uWindDir * tWave) * uTrunkSwayDist * aTreeWeights.x;
    float bWave = sin(uTime * uBranchSwaySpeed * 1.4 + aTreeWeights.w * 6.28 + wpTree.x * 0.4);
    vec2 bOff = (wSampleTree.xy * 0.45 + vec2(-uWindDir.y, uWindDir.x) * bWave * 0.45) * uBranchSwayDist * aTreeWeights.y;
    float sWave = sin(uTime * uSubBranchSwaySpeed * 3.2 + aTreeWeights.w * 12.5 + wpTree.z * 1.8);
    float sVert = cos(uTime * uSubBranchSwaySpeed * 2.7 + aTreeWeights.w * 9.0);
    transformed.x += tOff.x + bOff.x + (wSampleTree.x * 0.25 + sWave * 0.5) * uSubBranchSwayDist * aTreeWeights.z;
    transformed.y += sVert * 0.25 * uSubBranchSwayDist * aTreeWeights.z;
    transformed.z += tOff.y + bOff.y + (wSampleTree.y * 0.25 + sWave * 0.5) * uSubBranchSwayDist * aTreeWeights.z;
  `;

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    color: 0xb89a84,
    bumpScale: 0.11,
    roughness: 0.86,
    metalness: 0.02
  });
  barkMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sharedUniforms);
    shader.vertexShader = barkWindHeader + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${barkWindDisplacement}`);
  };

  // Matched Occlusion Material for Bark so trunk/branches slice sun & moon rays synchronously!
  const barkOccMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    vertexShader: /* glsl */ `
      ${barkWindHeader}
      void main() {
        vec3 transformed = position;
        ${barkWindDisplacement}
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }
    `
  });

  const barkMesh = new THREE.Mesh(barkGeo, barkMat);
  barkMesh.castShadow = true;
  barkMesh.receiveShadow = true;
  scene.add(barkMesh);
  occlusionSwapList.push({ mesh: barkMesh, beautyMat: barkMat, occMat: barkOccMat });

  // Foliage Sprig Mesh (CSprigSet)
  const sprigGeo = new THREE.BufferGeometry();
  sprigGeo.setAttribute('position', new THREE.Float32BufferAttribute(sprigPositions, 3));
  sprigGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sprigNormals, 3));
  sprigGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sprigUVs, 2));
  sprigGeo.setAttribute('aTreeWeights', new THREE.Float32BufferAttribute(sprigWeights, 4));
  sprigGeo.setIndex(sprigIndices);

  const treeUniforms = {
    ...sharedUniforms,
    tLeafMap: { value: mapleTex },
    uLeafTintA: { value: new THREE.Color(PRESETS['Golden Sunset'].leafTintA) },
    uLeafTintB: { value: new THREE.Color(PRESETS['Golden Sunset'].leafTintB) }
  };

  const sprigMat = new THREE.ShaderMaterial({
    uniforms: treeUniforms,
    vertexShader: TREE_SPRIG_VERTEX_SHADER,
    fragmentShader: TREE_SPRIG_FRAGMENT_SHADER,
    side: THREE.DoubleSide
  });

  const sprigMesh = new THREE.Mesh(sprigGeo, sprigMat);
  sprigMesh.castShadow = true;
  scene.add(sprigMesh);

  return { treeUniforms, leafAnchorPositions };
}
const { treeUniforms, leafAnchorPositions } = buildHeroTree();

// ============================================================================
// 6. Instanced Grass & Feathery Pampas Reeds (CGrassParameters + Izu_pampas)
// ============================================================================
function buildGrassAndPampas() {
  const rand = mulberry32(99173);

  // Curved 5-segment tapered grass blade geometry (y in [0, 1])
  function makeCurvedBladeGeo(baseW, tipW) {
    const segs = 5;
    const pos = [];
    const uvs = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const w = THREE.MathUtils.lerp(baseW, tipW, Math.pow(t, 0.85));
      const zCurve = Math.pow(t, 1.8) * 0.08;
      pos.push(-w * 0.5, t, zCurve);
      pos.push(w * 0.5, t, zCurve);
      uvs.push(0, t);
      uvs.push(1, t);
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    return geo;
  }

  const grassBaseGeo = makeCurvedBladeGeo(0.085, 0.004);
  const pampasBaseGeo = makeCurvedBladeGeo(0.24, 0.22); // Keep full card width for plume texture

  const GRASS_COUNT = 22000;
  const gOffsets = new Float32Array(GRASS_COUNT * 3);
  const gParams = new Float32Array(GRASS_COUNT * 4);

  let gi = 0;
  let attempts = 0;
  while (gi < GRASS_COUNT && attempts < GRASS_COUNT * 3) {
    attempts++;
    const rad = 1.2 + Math.pow(rand(), 0.65) * 21.8;
    const ang = rand() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;

    // Leave tiny clear patch right around lantern base & trunk core
    if (Math.hypot(x - 0, z + 2.5) < 0.85) continue;
    if (Math.hypot(x + 4.6, z - 2.8) < 0.9) continue;

    const y = getTerrainHeight(x, z);
    gOffsets[gi * 3] = x;
    gOffsets[gi * 3 + 1] = y - 0.04;
    gOffsets[gi * 3 + 2] = z;

    const hScale = 0.62 + rand() * 0.72;
    const rotAng = rand() * Math.PI * 2;
    const tintNoise = rand();
    gParams[gi * 4] = hScale;
    gParams[gi * 4 + 1] = rotAng;
    gParams[gi * 4 + 2] = tintNoise;
    gParams[gi * 4 + 3] = 0.0; // regular grass blade
    gi++;
  }

  const grassInstGeo = new THREE.InstancedBufferGeometry();
  grassInstGeo.index = grassBaseGeo.index;
  grassInstGeo.attributes.position = grassBaseGeo.attributes.position;
  grassInstGeo.attributes.uv = grassBaseGeo.attributes.uv;
  grassInstGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(gOffsets, 3));
  grassInstGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(gParams, 4));
  grassInstGeo.instanceCount = gi;

  // Feathery Silver Pampas Reeds in sweeping Tsushima clumps (Izu_pampas)
  const PAMPAS_COUNT = 2800;
  const pOffsets = new Float32Array(PAMPAS_COUNT * 3);
  const pParams = new Float32Array(PAMPAS_COUNT * 4);
  const clumpCenters = [];
  for (let c = 0; c < 36; c++) {
    const r = 3.5 + rand() * 17.5;
    const a = rand() * Math.PI * 2;
    clumpCenters.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i < PAMPAS_COUNT; i++) {
    const center = clumpCenters[i % clumpCenters.length];
    const x = center[0] + (rand() - 0.5) * 3.8;
    const z = center[1] + (rand() - 0.5) * 3.8;
    const y = getTerrainHeight(x, z);
    pOffsets[i * 3] = x;
    pOffsets[i * 3 + 1] = y - 0.05;
    pOffsets[i * 3 + 2] = z;

    pParams[i * 4] = 0.85 + rand() * 0.55;
    pParams[i * 4 + 1] = rand() * Math.PI * 2;
    pParams[i * 4 + 2] = rand();
    pParams[i * 4 + 3] = 1.0; // Pampas plume!
  }

  const pampasInstGeo = new THREE.InstancedBufferGeometry();
  pampasInstGeo.index = pampasBaseGeo.index;
  pampasInstGeo.attributes.position = pampasBaseGeo.attributes.position;
  pampasInstGeo.attributes.uv = pampasBaseGeo.attributes.uv;
  pampasInstGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(pOffsets, 3));
  pampasInstGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(pParams, 4));
  pampasInstGeo.instanceCount = PAMPAS_COUNT;

  const grassUniforms = {
    ...sharedUniforms,
    tPampasMap: { value: pampasTex }
  };

  const grassMat = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    vertexShader: GRASS_VERTEX_SHADER,
    fragmentShader: GRASS_FRAGMENT_SHADER,
    side: THREE.DoubleSide
  });

  const grassMesh = new THREE.Mesh(grassInstGeo, grassMat);
  grassMesh.frustumCulled = false;
  scene.add(grassMesh);

  const pampasMesh = new THREE.Mesh(pampasInstGeo, grassMat);
  pampasMesh.frustumCulled = false;
  scene.add(pampasMesh);
}
buildGrassAndPampas();

// ============================================================================
// 7. Wildflowers (FlowerSet01 / Flowers_Vibrant)
// ============================================================================
function buildWildflowers() {
  const rand = mulberry32(55201);
  // Crossed quad clump geometry so flowers look volumetric from all angles
  const q1 = new THREE.PlaneGeometry(0.45, 0.45);
  q1.translate(0, 0.22, 0);
  const q2 = q1.clone().rotateY(Math.PI * 0.5);

  const pos1 = q1.attributes.position.array;
  const pos2 = q2.attributes.position.array;
  const uv1 = q1.attributes.uv.array;
  const uv2 = q2.attributes.uv.array;

  const pos = new Float32Array(pos1.length + pos2.length);
  pos.set(pos1, 0);
  pos.set(pos2, pos1.length);
  const uv = new Float32Array(uv1.length + uv2.length);
  uv.set(uv1, 0);
  uv.set(uv2, uv1.length);
  const idx = [0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7];

  const FLOWER_COUNT = 950;
  const fOffsets = new Float32Array(FLOWER_COUNT * 3);
  const fMeta = new Float32Array(FLOWER_COUNT * 3); // scale, rot, huePick
  for (let i = 0; i < FLOWER_COUNT; i++) {
    const r = 1.6 + rand() * 18.5;
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    fOffsets[i * 3] = x;
    fOffsets[i * 3 + 1] = getTerrainHeight(x, z) - 0.03;
    fOffsets[i * 3 + 2] = z;

    fMeta[i * 3] = 0.75 + rand() * 0.65;
    fMeta[i * 3 + 1] = rand() * Math.PI * 2;
    fMeta[i * 3 + 2] = rand();
  }

  const fGeo = new THREE.InstancedBufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  fGeo.setIndex(idx);
  fGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(fOffsets, 3));
  fGeo.setAttribute('aFlowerMeta', new THREE.InstancedBufferAttribute(fMeta, 3));
  fGeo.instanceCount = FLOWER_COUNT;

  const flowerMat = new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      tFlowerMap: { value: flowerTex }
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec3 aFlowerMeta;
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform float uWindSpeed;
      uniform float uGustAmplitude;
      uniform float uGustTravelSpeed;
      uniform float uGustDensity;
      uniform float uGustScale;
      uniform float uGustVarianceRate;
      uniform float uGustAmpHF;
      uniform float uGustTravelHF;
      uniform float uGustScaleHF;
      uniform float uGustRotHF;
      uniform vec3 uWindSpherePos;
      varying vec2 vUv;
      varying float vHue;
      varying vec3 vWorldPos;
      ${SHARED_NOISE_GLSL}
      void main() {
        vUv = uv;
        vHue = aFlowerMeta.z;
        float s = aFlowerMeta.x;
        float ca = cos(aFlowerMeta.y), sa = sin(aFlowerMeta.y);
        vec3 p = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * s;
        vec3 w = sampleTsushimaWind(
          aOffset.xz, uTime, uWindDir, uWindSpeed,
          uGustAmplitude, uGustTravelSpeed, uGustDensity, uGustScale, uGustVarianceRate,
          uGustAmpHF, uGustTravelHF, uGustScaleHF, uGustRotHF
        );
        float bend = pow(clamp(uv.y, 0.0, 1.0), 1.4);
        vec2 push = w.xy * 0.35;
        float dist = length(aOffset.xz - uWindSpherePos.xz);
        if (dist < 4.0 && dist > 0.01) {
          push += normalize(aOffset.xz - uWindSpherePos.xz) * (1.0 - dist / 4.0) * 0.8;
        }
        vec3 wp = aOffset + p;
        wp.xz += push * bend;
        vWorldPos = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tFlowerMap;
      uniform vec3 uSunColor;
      uniform vec3 uMoonColor;
      uniform float uDayFactor;
      uniform float uOcclusionPass;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying float vHue;
      varying vec3 vWorldPos;
      void main() {
        vec4 tex = texture2D(tFlowerMap, vUv);
        if (tex.a < 0.25) discard;
        if (uOcclusionPass > 0.5) {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
          return;
        }
        // Flowers_Vibrant palette shift: red spider lily / gold / white blossom
        vec3 tint = vHue < 0.38 ? vec3(1.15, 0.42, 0.38) : (vHue < 0.72 ? vec3(1.15, 1.05, 0.75) : vec3(1.1, 1.1, 1.15));
        vec3 col = tex.rgb * tint * (mix(uMoonColor * 0.45, uSunColor, uDayFactor) + vec3(0.24));
        float dist = length(cameraPosition - vWorldPos);
        col = mix(col, uFogColor, clamp(1.0 - exp(-pow(dist * uFogDensity, 1.6)), 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });

  const flowerMesh = new THREE.Mesh(fGeo, flowerMat);
  flowerMesh.frustumCulled = false;
  scene.add(flowerMesh);
}
buildWildflowers();

// ============================================================================
// 8. Drifting Leaves, Sakura Petals & Nocturnal Fireflies (CParticleSystemNew)
// ============================================================================
function buildAirborneParticles() {
  const rand = mulberry32(31904);
  const LEAF_COUNT = 340;
  const FIREFLY_COUNT = 140;

  // Maple Leaves / Sakura Petals (Instanced Plane quads simulated smoothly in JS)
  const leafGeo = new THREE.PlaneGeometry(0.18, 0.18);
  const leafMat = new THREE.MeshBasicMaterial({
    map: leafParticleTex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    color: 0xe86b35
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT);
  leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(leafMesh);
  occlusionSwapList.push({ mesh: leafMesh, beautyMat: leafMat, occMat: blackOcclusionMat });

  const leafState = [];
  for (let i = 0; i < LEAF_COUNT; i++) {
    const anchor = leafAnchorPositions[i % leafAnchorPositions.length];
    leafState.push({
      pos: anchor.clone().add(new THREE.Vector3((rand() - 0.5) * 6, (rand() - 0.5) * 3, (rand() - 0.5) * 6)),
      vel: new THREE.Vector3(0, -0.35 - rand() * 0.3, 0),
      rot: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6),
      rotSpeed: new THREE.Vector3((rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4),
      phase: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.7
    });
  }

  // Nocturnal Fireflies (Hotaru)
  const fPos = new Float32Array(FIREFLY_COUNT * 3);
  const fPhase = new Float32Array(FIREFLY_COUNT);
  for (let i = 0; i < FIREFLY_COUNT; i++) {
    const r = 1.8 + rand() * 11.5;
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    fPos[i * 3] = x;
    fPos[i * 3 + 1] = getTerrainHeight(x, z) + 0.65 + rand() * 3.4;
    fPos[i * 3 + 2] = z;
    fPhase[i] = rand() * 6.283;
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fireflyGeo.setAttribute('aPhase', new THREE.BufferAttribute(fPhase, 1));

  const fireflyUniforms = {
    uTime: sharedUniforms.uTime,
    uNightFactor: { value: 0.0 },
    uOcclusionPass: sharedUniforms.uOcclusionPass
  };

  const fireflyMat = new THREE.ShaderMaterial({
    uniforms: fireflyUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      varying float vPulse;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.8 + aPhase * 3.0) * 0.65;
        p.y += sin(uTime * 1.1 + aPhase * 2.0) * 0.45;
        p.z += cos(uTime * 0.7 + aPhase * 4.0) * 0.65;
        vPulse = 0.55 + 0.45 * sin(uTime * 3.2 + aPhase * 8.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (46.0 / max(1.0, -mv.z)) * (0.75 + vPulse * 0.65);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNightFactor;
      uniform float uOcclusionPass;
      varying float vPulse;
      void main() {
        if (uOcclusionPass > 0.5 || uNightFactor < 0.02) discard;
        vec2 d = gl_PointCoord - 0.5;
        float dist = length(d) * 2.0;
        if (dist > 1.0) discard;
        float glow = exp(-dist * dist * 4.2) * vPulse * uNightFactor;
        gl_FragColor = vec4(vec3(0.68, 1.0, 0.45) * glow * 1.8, glow);
      }
    `
  });
  const fireflyPoints = new THREE.Points(fireflyGeo, fireflyMat);
  scene.add(fireflyPoints);

  const dummy = new THREE.Object3D();
  function updateParticles(dt, time, gustPulse) {
    const wx = sharedUniforms.uWindDir.value.x * (ENGINE_PARAMS.WIND_SPEED + gustPulse * 1.8);
    const wz = sharedUniforms.uWindDir.value.y * (ENGINE_PARAMS.WIND_SPEED + gustPulse * 1.8);

    for (let i = 0; i < LEAF_COUNT; i++) {
      const s = leafState[i];
      const swirl = Math.sin(time * 2.1 + s.phase) * 0.65;
      s.pos.x += (wx * 1.35 + swirl) * dt;
      s.pos.z += (wz * 1.35 + Math.cos(time * 1.8 + s.phase) * 0.65) * dt;
      s.pos.y += (s.vel.y + Math.sin(time * 3.0 + s.phase) * 0.25) * dt;

      s.rot.x += s.rotSpeed.x * dt;
      s.rot.y += s.rotSpeed.y * dt;
      s.rot.z += s.rotSpeed.z * dt;

      const groundY = getTerrainHeight(s.pos.x, s.pos.z);
      if (s.pos.y < groundY + 0.05 || Math.hypot(s.pos.x, s.pos.z) > 22.0) {
        const anchor = leafAnchorPositions[(i * 7 + Math.floor(time * 10)) % leafAnchorPositions.length];
        s.pos.copy(anchor).add(new THREE.Vector3((Math.sin(i + time) - 0.5) * 2.2, 0.2, (Math.cos(i) - 0.5) * 2.2));
      }

      dummy.position.copy(s.pos);
      dummy.rotation.copy(s.rot);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(i, dummy.matrix);
    }
    leafMesh.instanceMatrix.needsUpdate = true;
  }

  return { leafMat, fireflyUniforms, updateParticles };
}
const { leafMat, fireflyUniforms, updateParticles } = buildAirborneParticles();

// ============================================================================
// 9. Post-Process Volumetric Godrays + Optical Flare + Purkinje + ACES
// ============================================================================
const postUniforms = {
  tBeauty: { value: beautyRT.texture },
  tOcclusion: { value: occlusionRT.texture },
  uLightScreenPos: { value: new THREE.Vector2(0.5, 0.65) },
  uLightVisible: { value: 1.0 },
  uRayStrength: { value: ENGINE_PARAMS.RAY_STRENGTH },
  uFlareIntensity: { value: ENGINE_PARAMS.FLARE_INTENSITY },
  uRayTint: { value: new THREE.Color(1.0, 0.68, 0.42) },
  uPurkinjeStrength: { value: ENGINE_PARAMS.PURKINJE_STRENGTH },
  uPurkinjeShiftHue: { value: ENGINE_PARAMS.PURKINJE_SHIFT_HUE },
  uPurkinjeShiftSat: { value: ENGINE_PARAMS.PURKINJE_SHIFT_SATURATION },
  uNightFactor: { value: 0.0 },
  uAspect: { value: window.innerWidth / window.innerHeight }
};

const postQuad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: postUniforms,
    vertexShader: POSTPROCESS_VERTEX_SHADER,
    fragmentShader: POSTPROCESS_FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false
  })
);
postScene.add(postQuad);

// ============================================================================
// 10. Smooth Orbital Camera + Interactive GuidingWind Raycaster
// ============================================================================
const camState = {
  yaw: 0.24, // Frames full Hero Tree + Sun/Moon rays piercing through upper crown
  pitch: -0.02,
  dist: 15.8,
  target: new THREE.Vector3(0.2, 3.05, -1.2),
  isDragging: false,
  lastX: 0,
  lastY: 0,
  keys: {}
};

function updateCameraTransform() {
  const cp = Math.cos(camState.pitch);
  const sp = Math.sin(camState.pitch);
  const sy = Math.sin(camState.yaw);
  const cy = Math.cos(camState.yaw);

  camera.position.set(
    camState.target.x + sy * cp * camState.dist,
    Math.max(getTerrainHeight(camState.target.x + sy * cp * camState.dist, camState.target.z + cy * cp * camState.dist) + 0.75, camState.target.y + sp * camState.dist),
    camState.target.z + cy * cp * camState.dist
  );
  camera.lookAt(camState.target);
}
updateCameraTransform();

const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPt = new THREE.Vector3();

renderer.domElement.addEventListener('pointerdown', (e) => {
  camState.isDragging = true;
  camState.lastX = e.clientX;
  camState.lastY = e.clientY;
});
window.addEventListener('pointerup', () => {
  camState.isDragging = false;
});
window.addEventListener('pointermove', (e) => {
  ndcPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  ndcPointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndcPointer, camera);
  if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
    sharedUniforms.uWindSpherePos.value.copy(hitPt);
  }
  if (camState.isDragging) {
    const dx = e.clientX - camState.lastX;
    const dy = e.clientY - camState.lastY;
    camState.lastX = e.clientX;
    camState.lastY = e.clientY;
    camState.yaw -= dx * 0.0055;
    camState.pitch = THREE.MathUtils.clamp(camState.pitch + dy * 0.0045, -0.18, 1.05);
    updateCameraTransform();
  }
});
renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    camState.dist = THREE.MathUtils.clamp(camState.dist + e.deltaY * 0.012, 4.5, 34.0);
    updateCameraTransform();
  },
  { passive: false }
);
window.addEventListener('keydown', (e) => {
  camState.keys[e.code] = true;
  if (e.code === 'Space') triggerGuidingWindGust();
  if (e.code === 'KeyH') document.getElementById('hud-panel')?.classList.toggle('collapsed');
});
window.addEventListener('keyup', (e) => {
  camState.keys[e.code] = false;
});

// GuidingWind Swipe Gust Pulse
let guidingGustPulse = 0.0;
export function triggerGuidingWindGust() {
  guidingGustPulse = 2.6;
}

// ============================================================================
// 11. Preset Switcher & Time-of-Day Orbital Physics (Sun + Moon + Rays)
// ============================================================================
export function applyPreset(name) {
  const p = PRESETS[name];
  if (!p) return;
  ENGINE_PARAMS.preset = name;
  Object.keys(p).forEach((k) => {
    if (k in ENGINE_PARAMS) ENGINE_PARAMS[k] = p[k];
  });

  if (p.leafMode === 'sakura') {
    treeUniforms.tLeafMap.value = sakuraTex;
    leafMat.map = petalParticleTex;
    leafMat.color.setHex(0xffb6c9);
  } else {
    treeUniforms.tLeafMap.value = mapleTex;
    leafMat.map = leafParticleTex;
    leafMat.color.setHex(p.leafTintB);
  }
  leafMat.needsUpdate = true;
  treeUniforms.uLeafTintA.value.setHex(p.leafTintA);
  treeUniforms.uLeafTintB.value.setHex(p.leafTintB);
  sharedUniforms.uFogColor.value.setHex(p.fogHex);

  // Align camera smoothly so sun / moon beams pierce cleanly behind & through the hero tree!
  if (name === 'Nocturnal Moon Rays') {
    camState.yaw = 0.24;
    camState.pitch = -0.03;
  } else if (name === 'Sakura Dawn') {
    camState.yaw = -0.24;
    camState.pitch = -0.02;
  } else {
    camState.yaw = 0.24;
    camState.pitch = -0.02;
  }
  updateCameraTransform();

  if (window.__syncHudFromEngine) window.__syncHudFromEngine();
}
window.applyPreset = applyPreset;
window.triggerGuidingWindGust = triggerGuidingWindGust;
window.ENGINE_PARAMS = ENGINE_PARAMS;

function updateCelestialAndAtmosphere() {
  // Map timeOfDay (0..24) so Dawn (~6.45h), Sunset (~17.55h), and Night Moon (~22.8h)
  // sweep right across the misty horizon & upper hero tree crown for dramatic ray shafts!
  const t = ENGINE_PARAMS.timeOfDay;
  const hourAngle = ((t - 6.0) / 24.0) * Math.PI * 2;
  const sunY = Math.sin(hourAngle) * 0.72 + 0.12;
  // Gentle East (+X) at dawn -> high noon -> West (-X) at sunset
  const sunX = Math.cos(hourAngle) * 0.34;
  const sunZ = -0.88;
  const sunDir = new THREE.Vector3(sunX, sunY, sunZ).normalize();

  // Nocturnal Moon rises gracefully in-frame (~0.26 norm elev) right behind tree crown
  const moonPhaseAng = ((t - 18.0) / 24.0) * Math.PI * 2;
  const moonY = Math.sin(moonPhaseAng) * 0.21 + 0.07;
  const moonX = -Math.cos(moonPhaseAng) * 0.22 - 0.15;
  const moonDir = new THREE.Vector3(moonX, moonY, -0.92).normalize();

  sharedUniforms.uSunDir.value.copy(sunDir);
  sharedUniforms.uMoonDir.value.copy(moonDir);

  const dayFactor = THREE.MathUtils.smoothstep(sunDir.y, -0.06, 0.25);
  const twilightFactor = Math.exp(-Math.pow((sunDir.y - 0.16) * 4.5, 2.0));
  const nightFactor = 1.0 - THREE.MathUtils.smoothstep(sunDir.y, -0.14, 0.08);

  sharedUniforms.uDayFactor.value = dayFactor;
  sharedUniforms.uTwilightFactor.value = twilightFactor;
  fireflyUniforms.uNightFactor.value = nightFactor;
  postUniforms.uNightFactor.value = nightFactor;

  // Sunset / Sunrise Tint (SUN_LIGHT_Z_BIAS)
  const daySun = new THREE.Color(1.0, 0.96, 0.88);
  const sunsetSun = new THREE.Color().lerpColors(
    new THREE.Color(1.0, 0.56, 0.26),
    new THREE.Color(1.0, 0.36, 0.44),
    ENGINE_PARAMS.SUN_LIGHT_Z_BIAS
  );
  const curSunCol = daySun.clone().lerp(sunsetSun, twilightFactor);
  sharedUniforms.uSunColor.value.copy(curSunCol);

  // Dynamic Fog Tint synced to both shaders AND scene.fog (for mountains & terrain)
  const fogDay = new THREE.Color(0x88a4bd);
  const fogSunset = new THREE.Color(0x7c463c);
  const fogNight = new THREE.Color(0x13223b);
  const curFog = fogNight
    .clone()
    .lerp(fogDay.clone().lerp(fogSunset, twilightFactor), THREE.MathUtils.clamp(dayFactor + twilightFactor * 0.85, 0, 1));
  sharedUniforms.uFogColor.value.copy(curFog);
  sharedUniforms.uFogDensity.value = THREE.MathUtils.lerp(0.011, 0.015, nightFactor);
  sceneFog.color.copy(curFog);
  sceneFog.density = THREE.MathUtils.lerp(0.0062, 0.0085, nightFactor + twilightFactor * 0.4);

  // Directional Light switches smoothly between Sun & Moon for crisp shadows
  const useSun = sunDir.y >= -0.02;
  const activeDir = useSun ? sunDir : moonDir;
  dirLight.position.copy(activeDir).multiplyScalar(38);
  dirLight.color.copy(useSun ? curSunCol : sharedUniforms.uMoonColor.value);
  dirLight.intensity = useSun
    ? THREE.MathUtils.lerp(0.85, 2.5, dayFactor)
    : THREE.MathUtils.smoothstep(moonDir.y, -0.04, 0.35) * 1.15;

  hemiLight.intensity = THREE.MathUtils.lerp(0.42, 1.08, dayFactor);
  hemiLight.color.setHex(useSun ? 0xabc8eb : 0x3b5c8c);
  bounceLight.intensity = useSun ? 0.48 : 0.26;
  bounceLight.color.setHex(useSun ? 0xaec4dc : 0x3e5c82);

  // Lantern glows warm amber at dusk & night
  const lanternAlpha = THREE.MathUtils.clamp(twilightFactor * 0.8 + nightFactor, 0.08, 1.0);
  lanternLight.intensity = lanternAlpha * 3.2;
  flameMat.color.setHex(0xffa947).multiplyScalar(0.35 + lanternAlpha * 1.15);

  // Terrain Grass Specular Sheen at low sun/moon grazing angle
  terrainMat.roughness = THREE.MathUtils.lerp(0.84, 0.56, twilightFactor * 0.7 + nightFactor * 0.3);

  // Project active light (Sun or Moon) into screen UV for Crepuscular Raymarch
  const projVec = activeDir.clone().multiplyScalar(220).add(camera.position).project(camera);
  const onScreenX = projVec.x * 0.5 + 0.5;
  const onScreenY = projVec.y * 0.5 + 0.5;
  const inFront = projVec.z < 1.0 && activeDir.y > -0.10;
  // Fade gracefully near screen margins
  const edgeDist = Math.max(Math.abs(onScreenX - 0.5), Math.abs(onScreenY - 0.5));
  const vis = inFront ? THREE.MathUtils.clamp(1.0 - (edgeDist - 0.65) * 2.2, 0.0, 1.0) : 0.0;

  postUniforms.uLightScreenPos.value.set(onScreenX, onScreenY);
  postUniforms.uLightVisible.value = vis;
  postUniforms.uRayTint.value.copy(useSun ? curSunCol : sharedUniforms.uMoonColor.value);
}

// ============================================================================
// 12. Resize Handler + Main Loop
// ============================================================================
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  beautyRT.setSize(w, h);
  occlusionRT.setSize(Math.max(256, Math.floor(w * 0.5)), Math.max(144, Math.floor(h * 0.5)));
  postUniforms.uAspect.value = w / h;
});

let lastTime = performance.now() * 0.001;
let simTime = 0;

applyPreset('Golden Sunset');

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now() * 0.001;
  const dt = Math.min(0.05, now - lastTime);
  lastTime = now;
  simTime += dt;

  if (ENGINE_PARAMS.autoCycle) {
    ENGINE_PARAMS.timeOfDay = (ENGINE_PARAMS.timeOfDay + dt * ENGINE_PARAMS.cycleSpeed) % 24.0;
    if (window.__updateTimeDisplayOnly) window.__updateTimeDisplayOnly();
  }

  // Gentle WASD / Arrow camera pan
  const panSpeed = 6.5 * dt;
  const forward = new THREE.Vector3(-Math.sin(camState.yaw), 0, -Math.cos(camState.yaw));
  const right = new THREE.Vector3(Math.cos(camState.yaw), 0, -Math.sin(camState.yaw));
  let moved = false;
  if (camState.keys['KeyW'] || camState.keys['ArrowUp']) {
    camState.target.addScaledVector(forward, panSpeed);
    moved = true;
  }
  if (camState.keys['KeyS'] || camState.keys['ArrowDown']) {
    camState.target.addScaledVector(forward, -panSpeed);
    moved = true;
  }
  if (camState.keys['KeyA'] || camState.keys['ArrowLeft']) {
    camState.target.addScaledVector(right, -panSpeed);
    moved = true;
  }
  if (camState.keys['KeyD'] || camState.keys['ArrowRight']) {
    camState.target.addScaledVector(right, panSpeed);
    moved = true;
  }
  if (moved) updateCameraTransform();

  // Decay GuidingWind burst
  if (guidingGustPulse > 0.001) {
    guidingGustPulse *= Math.exp(-dt * 1.15);
  } else {
    guidingGustPulse = 0.0;
  }

  // Sync live uniforms
  const wRad = (ENGINE_PARAMS.WIND_DIRECTION * Math.PI) / 180;
  sharedUniforms.uTime.value = simTime;
  sharedUniforms.uWindDir.value.set(Math.sin(wRad), Math.cos(wRad));
  sharedUniforms.uWindSpeed.value = ENGINE_PARAMS.WIND_SPEED + guidingGustPulse * 0.75;
  sharedUniforms.uGustAmplitude.value = ENGINE_PARAMS.GUST_AMPLITUDE + guidingGustPulse * 1.1;
  sharedUniforms.uGustTravelSpeed.value = ENGINE_PARAMS.GUST_TRAVEL_SPEED;
  sharedUniforms.uGustDensity.value = ENGINE_PARAMS.GUST_DENSITY;
  sharedUniforms.uGustScale.value = ENGINE_PARAMS.GUST_MAP_SCALE;
  sharedUniforms.uGustVarianceRate.value = ENGINE_PARAMS.GUST_VARIANCE_RATE;
  sharedUniforms.uGustAmpHF.value = ENGINE_PARAMS.GUST_AMP_HF;
  sharedUniforms.uGustTravelHF.value = ENGINE_PARAMS.GUST_TRAVEL_HF;
  sharedUniforms.uGustScaleHF.value = ENGINE_PARAMS.GUST_SCALE_HF;
  sharedUniforms.uGustRotHF.value = ENGINE_PARAMS.GUST_ROT_HF;

  sharedUniforms.uGrassHeight.value = ENGINE_PARAMS.GRASS_HEIGHT;
  sharedUniforms.uBaseTilt.value = ENGINE_PARAMS.BASE_TILT;
  sharedUniforms.uBaseBend.value = ENGINE_PARAMS.BASE_BEND;
  sharedUniforms.uWindScale.value = ENGINE_PARAMS.WIND_SCALE;
  sharedUniforms.uWindScaleHF.value = ENGINE_PARAMS.WIND_SCALE_HF;
  sharedUniforms.uTranslucencyScale.value = ENGINE_PARAMS.TRANSLUCENCY_SCALE;
  sharedUniforms.uDispBendScale.value = ENGINE_PARAMS.DISPLACEMENT_BEND_SCALE;
  sharedUniforms.uPampasDensity.value = ENGINE_PARAMS.PAMPAS_DENSITY;

  sharedUniforms.uTrunkSwayDist.value = ENGINE_PARAMS.TRUNK_SWAY_DIST;
  sharedUniforms.uTrunkSwaySpeed.value = ENGINE_PARAMS.TRUNK_SWAY_SPEED;
  sharedUniforms.uBranchSwayDist.value = ENGINE_PARAMS.BRANCH_SWAY_DIST;
  sharedUniforms.uBranchSwaySpeed.value = ENGINE_PARAMS.BRANCH_SWAY_SPEED;
  sharedUniforms.uSubBranchSwayDist.value = ENGINE_PARAMS.SUBBRANCH_SWAY_DIST;
  sharedUniforms.uSubBranchSwaySpeed.value = ENGINE_PARAMS.SUBBRANCH_SWAY_SPEED;

  skyUniforms.uSunLightZBias.value = ENGINE_PARAMS.SUN_LIGHT_Z_BIAS;
  skyUniforms.uSunSize.value = ENGINE_PARAMS.SUN_SIZE;
  skyUniforms.uSunBrightness.value = ENGINE_PARAMS.SUN_BRIGHTNESS;
  skyUniforms.uMoonSize.value = ENGINE_PARAMS.MOON_SIZE;
  skyUniforms.uMoonBrightness.value = ENGINE_PARAMS.MOON_BRIGHTNESS;
  skyUniforms.uCloudDensity.value = ENGINE_PARAMS.CLOUD_DENSITY;
  skyUniforms.uCloudSpeed.value = ENGINE_PARAMS.CLOUD_SPEED;
  skyUniforms.uCloudShadowSharpening.value = ENGINE_PARAMS.VOLFOG_CLOUD_SHADOW_SHARPENING;

  postUniforms.uRayStrength.value = ENGINE_PARAMS.RAY_STRENGTH;
  postUniforms.uFlareIntensity.value = ENGINE_PARAMS.FLARE_INTENSITY;
  postUniforms.uPurkinjeStrength.value = ENGINE_PARAMS.PURKINJE_STRENGTH;
  postUniforms.uPurkinjeShiftHue.value = ENGINE_PARAMS.PURKINJE_SHIFT_HUE;
  postUniforms.uPurkinjeShiftSat.value = ENGINE_PARAMS.PURKINJE_SHIFT_SATURATION;

  updateCelestialAndAtmosphere();
  updateParticles(dt, simTime, guidingGustPulse);

  // PASS 1: Half-res Occlusion Mask (Sky/Sun/Moon emit light; Terrain/Tree/Grass/Lantern render black)
  sharedUniforms.uOcclusionPass.value = 1.0;
  scene.fog = null;
  for (const item of occlusionSwapList) item.mesh.material = item.occMat;
  renderer.setRenderTarget(occlusionRT);
  renderer.render(scene, camera);

  // PASS 2: Full-res HDR Beauty Pass
  sharedUniforms.uOcclusionPass.value = 0.0;
  scene.fog = sceneFog;
  for (const item of occlusionSwapList) item.mesh.material = item.beautyMat;
  renderer.setRenderTarget(beautyRT);
  renderer.render(scene, camera);

  // PASS 3: Crepuscular Sun/Moon Rays + Flare + Purkinje + ACES Filmic -> Screen
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

animate();
