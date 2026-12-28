import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ROAD_HALF_WIDTH,
  ROAD_ZONE_SEGMENTS,
  TRACK_LENGTH,
  TRACK_RUNOFF_END,
  TRACK_RUNOFF_START,
  getRoadZoneAt,
  sampleTrackAt,
  type RoadZoneType,
  type TrackSample,
} from './trackMath';
import { createProceduralTextures, drawFlagArtwork, type ProceduralTextures } from './textures';
import { createSupercarMesh, type CarMeshRig } from './carMesh';
import { CAR_CATALOG, getEquippedCarSpec, getTerrainByIndex, getTerrainForLevel, type PlayerProfile } from './profile';
import { MPS_TO_KMH, type RaceWorldState, type RacerState } from './raceEngine';
import type { OnlinePlayerAppearance } from '../shared/multiplayerTypes';
import {
  computeRenderPixelRatio,
  type CameraView,
  type GraphicsQuality,
  type ResolutionMode,
} from './settings';
import {
  WEATHER_SPECS,
  getWeatherParticleCount,
  resolveActiveWeather,
  type WeatherId,
  type WeatherMode,
} from './weather';

const _sample: TrackSample = {
  s: 0,
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  ry: 0,
  rz: 0,
  ux: 0,
  uy: 1,
  uz: 0,
  heading: 0,
  curvature: 0,
};

const _camSample: TrackSample = { ..._sample };
const _lookSample: TrackSample = { ..._sample };
const _mat4 = new THREE.Matrix4();
const _basisMat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _vecRight = new THREE.Vector3();
const _vecUp = new THREE.Vector3();
const _vecFwd = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface DisplayRenderInfo {
  cssWidth: number;
  cssHeight: number;
  renderWidth: number;
  renderHeight: number;
  pixelRatio: number;
  devicePixelRatio: number;
  effectiveTier: 'low' | 'medium' | 'high';
  isMobile: boolean;
}

export interface SkywaySceneController {
  syncFromState: (state: RaceWorldState, dt: number, elapsedSec: number) => void;
  renderFrame: (skipAdaptive?: boolean) => void;
  resize: (width: number, height: number) => void;
  setPlayerCarColor: (colorHex: number) => void;
  applyPlayerCustomization: (profile: PlayerProfile) => void;
  applyRemoteCustomization: (racerIndex: number, appearance: OnlinePlayerAppearance) => void;
  setGarageShowcase: (enabled: boolean, yawRad: number, pitchRad?: number) => void;
  setCameraView: (view: CameraView) => void;
  setCameraShakeEnabled: (enabled: boolean) => void;
  setDisplayQuality: (resolution: ResolutionMode, graphics: GraphicsQuality) => void;
  setWeatherMode: (mode: WeatherMode) => void;
  getActiveWeatherId: () => WeatherId;
  getRenderInfo: () => DisplayRenderInfo;
  dispose: () => void;
  isSoftwareGl: boolean;
  afterDraw: (cb: () => void) => number;
}

function buildRibbonGeometry(
  startS: number,
  endS: number,
  step: number,
  leftOffset: number,
  rightOffset: number,
  yBottom: number,
  yTop: number,
  uvTileMeters: number,
  isVerticalWall: boolean,
  sideSign: number
): THREE.BufferGeometry {
  const steps = Math.floor((endS - startS) / step);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const s = startS + i * step;
    sampleTrackAt(s, _sample);
    const vCoord = s / uvTileMeters;

    if (!isVerticalWall) {
      const lx = _sample.x + _sample.rx * leftOffset + _sample.ux * yTop;
      const ly = _sample.y + _sample.ry * leftOffset + _sample.uy * yTop;
      const lz = _sample.z + _sample.rz * leftOffset + _sample.uz * yTop;

      const rx = _sample.x + _sample.rx * rightOffset + _sample.ux * yTop;
      const ry = _sample.y + _sample.ry * rightOffset + _sample.uy * yTop;
      const rz = _sample.z + _sample.rz * rightOffset + _sample.uz * yTop;

      positions.push(lx, ly, lz, rx, ry, rz);
      normals.push(_sample.ux, _sample.uy, _sample.uz, _sample.ux, _sample.uy, _sample.uz);
      uvs.push(0, vCoord, 1, vCoord);
    } else {
      const offset = leftOffset;
      const bx = _sample.x + _sample.rx * offset + _sample.ux * yBottom;
      const by = _sample.y + _sample.ry * offset + _sample.uy * yBottom;
      const bz = _sample.z + _sample.rz * offset + _sample.uz * yBottom;

      const tx = _sample.x + _sample.rx * offset + _sample.ux * yTop;
      const ty = _sample.y + _sample.ry * offset + _sample.uy * yTop;
      const tz = _sample.z + _sample.rz * offset + _sample.uz * yTop;

      const nx = -_sample.rx * sideSign;
      const ny = -_sample.ry * sideSign;
      const nz = -_sample.rz * sideSign;

      positions.push(bx, by, bz, tx, ty, tz);
      normals.push(nx, ny, nz, nx, ny, nz);
      uvs.push(vCoord, 0, vCoord, 1);
    }
  }

  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    if (!isVerticalWall || sideSign < 0) {
      indices.push(a, b, c, b, d, c);
    } else {
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createSkywayScene(container: HTMLElement): SkywaySceneController {
  const isSoftwareGl = detectSoftwareWebGL();
  const isMobileDevice =
    !isSoftwareGl &&
    (typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
        Math.min(window.innerWidth, window.innerHeight) <= 520));
  const width = Math.max(container.clientWidth || 360, 100);
  const height = Math.max(container.clientHeight || 640, 100);

  type QualityTier = 'high' | 'balanced' | 'smooth';
  let resolutionModePref: ResolutionMode = 'auto';
  let graphicsQualityPref: GraphicsQuality = 'auto';
  let qualityTier: QualityTier = isSoftwareGl ? 'smooth' : isMobileDevice ? 'balanced' : 'high';
  const tierToSimple = (t: QualityTier): 'low' | 'medium' | 'high' =>
    t === 'smooth' ? 'low' : t === 'balanced' ? 'medium' : 'high';
  const simpleToTier = (g: 'low' | 'medium' | 'high'): QualityTier =>
    g === 'low' ? 'smooth' : g === 'medium' ? 'balanced' : 'high';

  const getTargetPixelRatio = (tier: QualityTier, vw = width, vh = height): number => {
    if (isSoftwareGl && resolutionModePref === 'auto') return 1;
    const dpr = computeRenderPixelRatio({
      resolutionMode: resolutionModePref,
      adaptiveTier: tierToSimple(tier),
      devicePixelRatio: window.devicePixelRatio || 1,
      viewportWidth: vw,
      viewportHeight: vh,
      isMobile: isMobileDevice,
    });
    return isSoftwareGl ? Math.min(1, dpr) : dpr;
  };

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && !isMobileDevice,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: isSoftwareGl,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(getTargetPixelRatio(qualityTier, width, height));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.autoUpdate = !isSoftwareGl && qualityTier === 'high';
  renderer.shadowMap.type = isMobileDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc8785c);
  scene.fog = new THREE.FogExp2(0xd68462, 0.002);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(64, width / height, 0.25, 950);

  const maxAnisotropy = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
  const textures: ProceduralTextures = createProceduralTextures(maxAnisotropy);

  // Sky Dome
  const skyGeo = new THREE.SphereGeometry(760, 28, 18);
  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skyMap,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Sun Halo Corona + Luminous Sun Core
  const sunHaloGeo = new THREE.PlaneGeometry(250, 250);
  const sunHaloMat = new THREE.MeshBasicMaterial({
    map: textures.sunHaloMap,
    color: 0xffd580,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const sunHalo = new THREE.Mesh(sunHaloGeo, sunHaloMat);
  scene.add(sunHalo);

  const sunGeo = new THREE.CircleGeometry(34, 24);
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    fog: false,
    transparent: true,
    opacity: 0.94,
  });
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  scene.add(sunDisc);

  // Vast Biome-Matched Terrain Floor Beneath Elevated Skyway
  const terrainFloorGeo = new THREE.PlaneGeometry(1800, 1800);
  terrainFloorGeo.rotateX(-Math.PI / 2);
  const terrainFloorMat = new THREE.MeshStandardMaterial({
    color: 0xa87a49,
    roughness: 0.94,
    metalness: 0.04,
  });
  const terrainFloorMesh = new THREE.Mesh(terrainFloorGeo, terrainFloorMat);
  terrainFloorMesh.position.set(0, -36, 0);
  scene.add(terrainFloorMesh);

  // 3-Point Warm/Cool Outdoor Twilight Lighting
  const hemiLight = new THREE.HemisphereLight(0x8bb8ff, 0x3f2d42, 1.0);
  scene.add(hemiLight);

  const sunKeyLight = new THREE.DirectionalLight(0xffbd80, 1.88);
  sunKeyLight.position.set(45, 75, -120);
  sunKeyLight.castShadow = !isSoftwareGl && qualityTier === 'high';
  sunKeyLight.shadow.mapSize.width = isMobileDevice ? 512 : 1024;
  sunKeyLight.shadow.mapSize.height = isMobileDevice ? 512 : 1024;
  sunKeyLight.shadow.camera.near = 1;
  sunKeyLight.shadow.camera.far = 140;
  const d = 28;
  sunKeyLight.shadow.camera.left = -d;
  sunKeyLight.shadow.camera.right = d;
  sunKeyLight.shadow.camera.top = d;
  sunKeyLight.shadow.camera.bottom = -d;
  sunKeyLight.shadow.bias = -0.0005;
  sunKeyLight.shadow.normalBias = 0.02;
  scene.add(sunKeyLight);
  scene.add(sunKeyLight.target);

  const rimLight = new THREE.DirectionalLight(0x60d2ff, 0.95);
  rimLight.position.set(-40, 28, 40);
  scene.add(rimLight);

  // --- Zoned Highway / Dirt Dune / Laterite / Coastal Road Segments ---
  const roadMatAsphalt = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.72,
    metalness: 0.14,
  });
  const roadMatDirt = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.dirtRoadMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  const roadMatLaterite = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.lateriteRoadMap,
    roughness: 0.88,
    metalness: 0.06,
  });
  const roadMatCoastal = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.coastalRoadMap,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.62,
    metalness: 0.18,
  });

  const roadZoneGeos: THREE.BufferGeometry[] = [];
  const getRoadMatForZone = (z: RoadZoneType) =>
    z === 'dirt_dune'
      ? roadMatDirt
      : z === 'laterite'
      ? roadMatLaterite
      : z === 'coastal'
      ? roadMatCoastal
      : roadMatAsphalt;

  // Runoff entry (-80 to 0)
  const entryGeo = buildRibbonGeometry(
    TRACK_RUNOFF_START,
    0,
    4,
    -ROAD_HALF_WIDTH,
    ROAD_HALF_WIDTH,
    0,
    0,
    18,
    false,
    1
  );
  roadZoneGeos.push(entryGeo);
  const entryMesh = new THREE.Mesh(entryGeo, roadMatAsphalt);
  entryMesh.receiveShadow = true;
  scene.add(entryMesh);

  let segS = 0;
  let segIdx = 0;
  while (segS < TRACK_RUNOFF_END) {
    const segSpec = ROAD_ZONE_SEGMENTS[segIdx % ROAD_ZONE_SEGMENTS.length];
    const endS = Math.min(TRACK_RUNOFF_END, segS + segSpec.lengthMeters);
    const segGeo = buildRibbonGeometry(
      segS,
      endS,
      4,
      -ROAD_HALF_WIDTH,
      ROAD_HALF_WIDTH,
      0,
      0,
      18,
      false,
      1
    );
    roadZoneGeos.push(segGeo);
    const segMesh = new THREE.Mesh(segGeo, getRoadMatForZone(segSpec.zone));
    segMesh.receiveShadow = true;
    scene.add(segMesh);
    segS = endS;
    segIdx++;
  }

  const deckGeo = buildRibbonGeometry(
    TRACK_RUNOFF_START,
    TRACK_RUNOFF_END,
    8,
    -ROAD_HALF_WIDTH - 1.1,
    ROAD_HALF_WIDTH + 1.1,
    -1.2,
    -0.06,
    24,
    false,
    1
  );
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x333c4d,
    roughness: 0.85,
    metalness: 0.1,
  });
  const deckMesh = new THREE.Mesh(deckGeo, concreteMat);
  scene.add(deckMesh);

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.curbMap,
    roughness: 0.6,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const leftCurbGeo = buildRibbonGeometry(
    TRACK_RUNOFF_START,
    TRACK_RUNOFF_END,
    4,
    -ROAD_HALF_WIDTH - 0.65,
    -ROAD_HALF_WIDTH + 0.05,
    0,
    0.03,
    4.5,
    false,
    1
  );
  const rightCurbGeo = buildRibbonGeometry(
    TRACK_RUNOFF_START,
    TRACK_RUNOFF_END,
    4,
    ROAD_HALF_WIDTH - 0.05,
    ROAD_HALF_WIDTH + 0.65,
    0,
    0.03,
    4.5,
    false,
    1
  );
  scene.add(new THREE.Mesh(leftCurbGeo, curbMat), new THREE.Mesh(rightCurbGeo, curbMat));

  const railMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.chevronMap,
    emissive: 0xffb703,
    emissiveMap: textures.chevronMap,
    emissiveIntensity: 1.05,
    roughness: 0.3,
    metalness: 0.65,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });
  const leftRailGeo = buildRibbonGeometry(
    TRACK_RUNOFF_START,
    TRACK_RUNOFF_END,
    4,
    -ROAD_HALF_WIDTH - 0.65,
    -ROAD_HALF_WIDTH - 0.65,
    0.02,
    1.15,
    7.5,
    true,
    -1
  );
  const rightRailGeo = buildRibbonGeometry(
    TRACK_RUNOFF_START,
    TRACK_RUNOFF_END,
    4,
    ROAD_HALF_WIDTH + 0.65,
    ROAD_HALF_WIDTH + 0.65,
    0.02,
    1.15,
    7.5,
    true,
    1
  );
  scene.add(new THREE.Mesh(leftRailGeo, railMat), new THREE.Mesh(rightRailGeo, railMat));

  // Support Pillars
  const pillarGeo = new THREE.CylinderGeometry(1.1, 1.35, 38, 10);
  const pillarCount = 395;
  const pillars = new THREE.InstancedMesh(pillarGeo, concreteMat, pillarCount);
  for (let i = 0; i < pillarCount; i++) {
    const s = TRACK_RUNOFF_START + i * 75;
    sampleTrackAt(s, _sample);
    _pos.set(_sample.x, _sample.y - 20.2, _sample.z);
    _quat.identity();
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    pillars.setMatrixAt(i, _mat4);
  }
  pillars.instanceMatrix.needsUpdate = true;
  pillars.computeBoundingSphere();
  scene.add(pillars);

  // Streetlamps
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 7.2, 8);
  const lampHeadGeo = new THREE.BoxGeometry(1.3, 0.22, 0.45);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });

  const lampPairs = 340;
  const lampPoles = new THREE.InstancedMesh(poleGeo, poleMat, lampPairs * 2);
  const lampHeads = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, lampPairs * 2);

  let lampIdx = 0;
  for (let i = 0; i < lampPairs; i++) {
    const s = -20 + i * 86;
    sampleTrackAt(s, _sample);
    for (const side of [-1, 1]) {
      const lx = _sample.x + _sample.rx * side * (ROAD_HALF_WIDTH + 1.0);
      const ly = _sample.y + 3.6;
      const lz = _sample.z + _sample.rz * side * (ROAD_HALF_WIDTH + 1.0);
      _pos.set(lx, ly, lz);
      _euler.set(0, -_sample.heading, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      lampPoles.setMatrixAt(lampIdx, _mat4);

      const hx = _sample.x + _sample.rx * side * (ROAD_HALF_WIDTH + 0.35);
      const hy = _sample.y + 7.15;
      const hz = _sample.z + _sample.rz * side * (ROAD_HALF_WIDTH + 0.35);
      _pos.set(hx, hy, hz);
      _mat4.compose(_pos, _quat, _scale);
      lampHeads.setMatrixAt(lampIdx, _mat4);
      lampIdx++;
    }
  }
  lampPoles.instanceMatrix.needsUpdate = true;
  lampHeads.instanceMatrix.needsUpdate = true;
  lampPoles.computeBoundingSphere();
  lampHeads.computeBoundingSphere();
  scene.add(lampPoles, lampHeads);

  // Flanking Metropolitan Glass Skyscrapers + Glowing Rooftop Crowns
  const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
  const bldgMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.buildingMap,
    emissive: 0xffffff,
    emissiveMap: textures.buildingEmissive,
    emissiveIntensity: 0.85,
    roughness: 0.24,
    metalness: 0.76,
    envMapIntensity: 1.25,
  });
  const bldgCrownGeo = new THREE.BoxGeometry(1, 1.5, 1);
  const bldgCrownMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const bldgCount = 360;
  const buildings = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
  const bldgCrowns = new THREE.InstancedMesh(bldgCrownGeo, bldgCrownMat, bldgCount);
  const bldgPalette = [0x9ec5ff, 0xbfd7ff, 0xffd0b0, 0xa8e0ff, 0xd4c2ff];
  const crownPalette = [0x38bdf8, 0xfbbf24, 0x22d3ee, 0xf43f5e];
  const trackPoints: TrackSample[] = [];
  for (let s = TRACK_RUNOFF_START; s <= TRACK_RUNOFF_END; s += 40) {
    const pt: TrackSample = { ..._sample };
    sampleTrackAt(s, pt);
    trackPoints.push(pt);
  }

  for (let i = 0; i < bldgCount; i++) {
    const s = TRACK_RUNOFF_START + (i / bldgCount) * (TRACK_RUNOFF_END - TRACK_RUNOFF_START + 80);
    sampleTrackAt(Math.min(TRACK_RUNOFF_END - 1, s), _sample);
    const side = i % 2 === 0 ? -1 : 1;
    const laneTier = i % 3;
    const lateralDist = ROAD_HALF_WIDTH + 21 + laneTier * 21 + ((i * 17) % 10);
    const w = 14 + ((i * 19) % 14);
    const dDepth = 14 + ((i * 23) % 14);
    const h = 65 + laneTier * 28 + ((i * 41) % 80);

    let bx = _sample.x + _sample.rx * side * lateralDist;
    let bz = _sample.z + _sample.rz * side * lateralDist;

    for (const pt of trackPoints) {
      const dx = bx - pt.x;
      const dz = bz - pt.z;
      const distSq = dx * dx + dz * dz;
      const minClearance = ROAD_HALF_WIDTH + Math.max(w, dDepth) * 0.68 + 8;
      if (distSq < minClearance * minClearance) {
        const dist = Math.sqrt(distSq) || 1;
        const push = minClearance - dist;
        bx += (dx / dist) * push;
        bz += (dz / dist) * push;
      }
    }

    const by = _sample.y - 36 + h * 0.5;
    _pos.set(bx, by, bz);
    _euler.set(0, -_sample.heading + ((i % 5) - 2) * 0.04, 0);
    _quat.setFromEuler(_euler);
    _scale.set(w, h, dDepth);
    _mat4.compose(_pos, _quat, _scale);
    buildings.setMatrixAt(i, _mat4);
    _color.setHex(bldgPalette[i % bldgPalette.length]);
    buildings.setColorAt(i, _color);

    _pos.set(bx, by + h * 0.5 + 0.75, bz);
    _scale.set(w * 0.94, 1, dDepth * 0.94);
    _mat4.compose(_pos, _quat, _scale);
    bldgCrowns.setMatrixAt(i, _mat4);
    _color.setHex(crownPalette[i % crownPalette.length]);
    bldgCrowns.setColorAt(i, _color);
  }
  buildings.instanceMatrix.needsUpdate = true;
  if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
  buildings.computeBoundingSphere();
  bldgCrowns.instanceMatrix.needsUpdate = true;
  if (bldgCrowns.instanceColor) bldgCrowns.instanceColor.needsUpdate = true;
  bldgCrowns.computeBoundingSphere();
  scene.add(buildings, bldgCrowns);

  // Rolling 3D Sand Dunes flanking "dirt_dune" and "laterite" zones
  const duneGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const duneMat = new THREE.MeshStandardMaterial({
    color: 0xd99b52,
    roughness: 0.94,
    metalness: 0.02,
  });
  const dunePositions: Array<{ s: number; side: number; lat: number; sx: number; sy: number; sz: number }> = [];
  for (let s = 120; s < TRACK_RUNOFF_END - 200; s += 85) {
    const z = getRoadZoneAt(s);
    if (z === 'dirt_dune' || z === 'laterite') {
      const side = dunePositions.length % 2 === 0 ? -1 : 1;
      dunePositions.push({
        s,
        side,
        lat: ROAD_HALF_WIDTH + 18 + (dunePositions.length % 3) * 9,
        sx: 14 + (dunePositions.length % 4) * 4,
        sy: 5.5 + (dunePositions.length % 3) * 2.4,
        sz: 24 + (dunePositions.length % 3) * 7,
      });
    }
  }
  const duneCount = Math.max(1, dunePositions.length);
  const dunes = new THREE.InstancedMesh(duneGeo, duneMat, duneCount);
  dunePositions.forEach((d, idx) => {
    sampleTrackAt(d.s, _sample);
    _pos.set(
      _sample.x + _sample.rx * d.side * d.lat,
      _sample.y - 3.0,
      _sample.z + _sample.rz * d.side * d.lat
    );
    _euler.set(0, -_sample.heading + 0.35, 0);
    _quat.setFromEuler(_euler);
    _scale.set(d.sx, d.sy, d.sz);
    _mat4.compose(_pos, _quat, _scale);
    dunes.setMatrixAt(idx, _mat4);
  });
  dunes.instanceMatrix.needsUpdate = true;
  dunes.computeBoundingSphere();
  scene.add(dunes);

  // Finish Line Gantry Arch
  sampleTrackAt(TRACK_LENGTH, _sample);
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(_sample.x, _sample.y, _sample.z);
  gantryGroup.rotation.y = -_sample.heading;

  const gantryPillarGeo = new THREE.BoxGeometry(0.6, 8.2, 0.8);
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 });
  const gpL = new THREE.Mesh(gantryPillarGeo, gantryMat);
  gpL.position.set(-ROAD_HALF_WIDTH - 0.5, 4.1, 0);
  const gpR = new THREE.Mesh(gantryPillarGeo, gantryMat);
  gpR.position.set(ROAD_HALF_WIDTH + 0.5, 4.1, 0);
  const bannerGeo = new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 1.6, 2.2, 0.45);
  const bannerMat = new THREE.MeshBasicMaterial({ map: textures.finishBannerMap });
  const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
  bannerMesh.position.set(0, 7.1, 0);
  gantryGroup.add(gpL, gpR, bannerMesh);
  scene.add(gantryGroup);

  // --- Roadside & Overhead Sponsor Advertising Billboards ---
  const sideBoardPostGeo = new THREE.BoxGeometry(0.28, 5.4, 0.28);
  const sideBoardPanelGeo = new THREE.BoxGeometry(5.8, 2.9, 0.22);
  const sideBoardFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.72,
    roughness: 0.34,
  });
  const billboardMats = textures.billboardMaps.map(
    (tex) =>
      new THREE.MeshBasicMaterial({
        map: tex,
      })
  );

  const sideBoardCount = 24;
  const sideBoardPosts = new THREE.InstancedMesh(
    sideBoardPostGeo,
    sideBoardFrameMat,
    sideBoardCount * 2
  );
  let sbPostIdx = 0;
  for (let i = 0; i < sideBoardCount; i++) {
    const s = 120 + i * 1150;
    if (s > TRACK_RUNOFF_END - 200) break;
    sampleTrackAt(s, _sample);
    const side = i % 2 === 0 ? -1 : 1;
    const lateral = ROAD_HALF_WIDTH + 3.0;
    const bx = _sample.x + _sample.rx * side * lateral;
    const by = _sample.y;
    const bz = _sample.z + _sample.rz * side * lateral;
    const yaw = -_sample.heading + side * 0.22;

    // Twin steel legs
    for (const postOffset of [-1.8, 1.8]) {
      _pos.set(
        bx + Math.cos(yaw) * postOffset,
        by + 2.4,
        bz - Math.sin(yaw) * postOffset
      );
      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      sideBoardPosts.setMatrixAt(sbPostIdx++, _mat4);
    }

    // Illuminated sponsor panel
    const panelMat = billboardMats[i % billboardMats.length];
    const panel = new THREE.Mesh(sideBoardPanelGeo, panelMat);
    panel.position.set(bx, by + 4.35, bz);
    panel.rotation.y = yaw;
    scene.add(panel);
  }
  sideBoardPosts.instanceMatrix.needsUpdate = true;
  sideBoardPosts.computeBoundingSphere();
  scene.add(sideBoardPosts);

  // Overhead Highway Portal Billboards (spaced cleanly along circuit)
  const portalPillarGeo = new THREE.BoxGeometry(0.45, 7.6, 0.55);
  const portalBannerGeo = new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 1.2, 2.5, 0.35);
  const portalPositions = [750, 2600, 4400, 8200, 13400, 18600, 24000];
  portalPositions.forEach((s, idx) => {
    sampleTrackAt(s, _sample);
    const pGroup = new THREE.Group();
    pGroup.position.set(_sample.x, _sample.y, _sample.z);
    pGroup.rotation.y = -_sample.heading;
    const pL = new THREE.Mesh(portalPillarGeo, sideBoardFrameMat);
    pL.position.set(-ROAD_HALF_WIDTH - 0.55, 3.8, 0);
    const pR = new THREE.Mesh(portalPillarGeo, sideBoardFrameMat);
    pR.position.set(ROAD_HALF_WIDTH + 0.55, 3.8, 0);
    const pBanner = new THREE.Mesh(
      portalBannerGeo,
      billboardMats[(idx + 1) % billboardMats.length]
    );
    pBanner.position.set(0, 6.8, 0);
    pGroup.add(pL, pR, pBanner);
    scene.add(pGroup);
  });

  // --- Roadside Country Flags (Senegal, Ivory Coast, Morocco, Mali, Kenya, South Africa, Egypt, France) ---
  const roadFlagPoleGeo = new THREE.CylinderGeometry(0.055, 0.07, 4.6, 8);
  const roadFlagClothGeo = new THREE.PlaneGeometry(2.1, 1.35);
  const roadFlagMats = textures.roadFlagMaps.map(
    (tex) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.DoubleSide,
      })
  );
  const roadFlagCount = 38;
  const roadFlagPoles = new THREE.InstancedMesh(roadFlagPoleGeo, poleMat, roadFlagCount);
  let rfIdx = 0;
  for (let i = 0; i < roadFlagCount; i++) {
    const s = 48 + i * 740;
    if (s > TRACK_RUNOFF_END - 120) break;
    sampleTrackAt(s, _sample);
    const side = i % 2 === 0 ? 1 : -1;
    const fx = _sample.x + _sample.rx * side * (ROAD_HALF_WIDTH + 2.35);
    const fy = _sample.y;
    const fz = _sample.z + _sample.rz * side * (ROAD_HALF_WIDTH + 2.35);

    _pos.set(fx, fy + 2.3, fz);
    _euler.set(0, -_sample.heading, 0);
    _quat.setFromEuler(_euler);
    _scale.set(1, 1, 1);
    _mat4.compose(_pos, _quat, _scale);
    roadFlagPoles.setMatrixAt(rfIdx++, _mat4);

    const flagMesh = new THREE.Mesh(
      roadFlagClothGeo,
      roadFlagMats[i % roadFlagMats.length]
    );
    flagMesh.position.set(
      fx - _sample.rx * side * 1.05,
      fy + 3.92,
      fz - _sample.rz * side * 1.05
    );
    flagMesh.rotation.y = -_sample.heading + side * 0.14;
    scene.add(flagMesh);
  }
  roadFlagPoles.instanceMatrix.needsUpdate = true;
  roadFlagPoles.computeBoundingSphere();
  scene.add(roadFlagPoles);

  // --- Track Interactive Props (4 Distinct Obstacle Variants, Volant, Speed Pads, Shield Pickups, Coins, Road Nitro, Bomb Crates) ---
  const ITEM_POOL_MAX = 48;

  // Variant 1: Jersey Barrier
  const obstacleBarrierGeo = new THREE.BoxGeometry(1.82, 0.92, 0.72);
  const obstacleBarrierMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.curbMap,
    emissive: 0xdc2626,
    emissiveIntensity: 0.38,
    roughness: 0.44,
    metalness: 0.3,
  });
  const obstacleBarrierInst = new THREE.InstancedMesh(
    obstacleBarrierGeo,
    obstacleBarrierMat,
    ITEM_POOL_MAX
  );
  obstacleBarrierInst.frustumCulled = false;
  scene.add(obstacleBarrierInst);

  // Variant 2: Desert Sandstone Boulder
  const obstacleRockGeo = new THREE.DodecahedronGeometry(0.82, 0);
  const obstacleRockMat = new THREE.MeshStandardMaterial({
    color: 0x9a6b42,
    roughness: 0.92,
    metalness: 0.05,
  });
  const obstacleRockInst = new THREE.InstancedMesh(
    obstacleRockGeo,
    obstacleRockMat,
    ITEM_POOL_MAX
  );
  obstacleRockInst.frustumCulled = false;
  scene.add(obstacleRockInst);

  // Variant 3: Hazard Barrel
  const obstacleBarrelGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.08, 12);
  const obstacleBarrelMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.3,
    roughness: 0.38,
    metalness: 0.55,
  });
  const obstacleBarrelInst = new THREE.InstancedMesh(
    obstacleBarrelGeo,
    obstacleBarrelMat,
    ITEM_POOL_MAX
  );
  obstacleBarrelInst.frustumCulled = false;
  scene.add(obstacleBarrelInst);

  // Variant 4: Chicane Tire Wall
  const obstacleTiresGeo = new THREE.TorusGeometry(0.52, 0.24, 10, 16);
  const obstacleTiresMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    emissive: 0xfacc15,
    emissiveIntensity: 0.18,
    roughness: 0.86,
    metalness: 0.12,
  });
  const obstacleTiresInst = new THREE.InstancedMesh(
    obstacleTiresGeo,
    obstacleTiresMat,
    ITEM_POOL_MAX
  );
  obstacleTiresInst.frustumCulled = false;
  scene.add(obstacleTiresInst);

  // Winged "Volant" Flight Pickup (10% across the track)
  const VOLANT_POOL_MAX = 24;
  const volantGeo = new THREE.BoxGeometry(1.75, 0.24, 0.72);
  const volantMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0xfacc15,
    emissiveIntensity: 1.35,
    metalness: 0.85,
    roughness: 0.16,
  });
  const volantInstanced = new THREE.InstancedMesh(volantGeo, volantMat, VOLANT_POOL_MAX);
  volantInstanced.frustumCulled = false;
  scene.add(volantInstanced);

  const speedPadGeo = new THREE.BoxGeometry(2.3, 0.06, 4.4);
  const speedPadMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: 0xa3e635,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const speedPadInstanced = new THREE.InstancedMesh(speedPadGeo, speedPadMat, ITEM_POOL_MAX);
  speedPadInstanced.frustumCulled = false;
  scene.add(speedPadInstanced);

  const shieldGeo = new THREE.TorusGeometry(0.54, 0.14, 10, 20);
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x34d399,
    emissiveIntensity: 1.15,
    metalness: 0.75,
    roughness: 0.18,
  });
  const shieldInstanced = new THREE.InstancedMesh(shieldGeo, shieldMat, ITEM_POOL_MAX);
  shieldInstanced.frustumCulled = false;
  scene.add(shieldInstanced);

  const coinGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.18,
  });
  const coinInstanced = new THREE.InstancedMesh(coinGeo, coinMat, ITEM_POOL_MAX * 2);
  coinInstanced.frustumCulled = false;
  scene.add(coinInstanced);

  const nitroPadGeo = new THREE.BoxGeometry(2.2, 0.06, 3.8);
  const nitroPadMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const nitroPadInstanced = new THREE.InstancedMesh(nitroPadGeo, nitroPadMat, ITEM_POOL_MAX);
  nitroPadInstanced.frustumCulled = false;
  scene.add(nitroPadInstanced);

  // --- Rear Tire-Puncture Spike Traps ("Pointe") ---
  const SPIKE_POOL_MAX = 16;
  const spikeBarGeo = new THREE.BoxGeometry(2.2, 0.12, 0.34);
  const spikeConeGeo = new THREE.ConeGeometry(0.11, 0.46, 6);
  const spikeTipGeo = new THREE.SphereGeometry(0.06, 6, 6);
  const spikeBarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });
  const spikeSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.15 });
  const spikeTipMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const spikeRigs: THREE.Group[] = Array.from({ length: SPIKE_POOL_MAX }, () => {
    const g = new THREE.Group();
    const bar = new THREE.Mesh(spikeBarGeo, spikeBarMat);
    bar.position.set(0, 0.06, 0);
    g.add(bar);
    for (const sx of [-0.88, -0.44, 0, 0.44, 0.88]) {
      const cone = new THREE.Mesh(spikeConeGeo, spikeSteelMat);
      cone.position.set(sx, 0.3, 0);
      const tip = new THREE.Mesh(spikeTipGeo, spikeTipMat);
      tip.position.set(sx, 0.52, 0);
      g.add(cone, tip);
    }
    g.visible = false;
    scene.add(g);
    return g;
  });

  // --- Roadside Cheering & Jumping 3D Spectators with Flags & User Name Placards ---
  const SPECTATOR_POOL_COUNT = 16;
  const spectatorStandGeo = new THREE.BoxGeometry(1.95, 0.22, 1.05);
  const spectatorStandMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.35,
  });
  const specLegGeo = new THREE.CylinderGeometry(0.095, 0.085, 0.62, 8);
  const specTorsoGeo = new THREE.BoxGeometry(0.52, 0.66, 0.3);
  const specHeadGeo = new THREE.SphereGeometry(0.21, 10, 8);
  const specCapGeo = new THREE.CylinderGeometry(0.21, 0.22, 0.1, 10);
  const specArmGeo = new THREE.CylinderGeometry(0.068, 0.058, 0.54, 8);
  const specFlagPoleGeo = new THREE.CylinderGeometry(0.03, 0.036, 1.55, 6);
  const specFlagClothGeo = new THREE.PlaneGeometry(1.06, 0.68);
  const specPlacardPostGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.85, 6);
  const specPlacardGeo = new THREE.PlaneGeometry(2.75, 0.82);

  const specPantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const specSkinMats = [
    new THREE.MeshStandardMaterial({ color: 0x5c3824, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x7a4b30, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0xc98c66, roughness: 0.68 }),
  ];
  const specJerseyMats = [
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.55 }),
  ];

  const racerFlagMatCache = new Map<string, { tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial }>();
  function getSpectatorFlagMaterial(flagId: string): THREE.MeshBasicMaterial {
    const key = flagId || 'sn';
    const existing = racerFlagMatCache.get(key);
    if (existing) return existing.mat;
    const fc = document.createElement('canvas');
    fc.width = 192;
    fc.height = 128;
    const fctx = fc.getContext('2d')!;
    drawFlagArtwork(fctx, key, fc.width, fc.height);
    const tex = new THREE.CanvasTexture(fc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    racerFlagMatCache.set(key, { tex, mat });
    return mat;
  }

  const racerPlacardCache = new Map<
    string,
    { sig: string; tex: THREE.CanvasTexture; mat: THREE.MeshBasicMaterial }
  >();
  function getRacerPlacardMaterial(racer: RacerState): THREE.MeshBasicMaterial {
    const sig = `${racer.name}|${racer.flagId}|${racer.colorHex}`;
    const cached = racerPlacardCache.get(racer.id);
    if (cached && cached.sig === sig) {
      return cached.mat;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 112;
    const ctx = canvas.getContext('2d')!;

    const accentColor = '#' + new THREE.Color(racer.colorHex).lerp(new THREE.Color(0xffffff), 0.35).getHexString();
    ctx.fillStyle = '#081124';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 7;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 14, canvas.height);

    // Draw racer country flag on left side of placard
    ctx.save();
    ctx.translate(28, 22);
    drawFlagArtwork(ctx, racer.flagId, 96, 68);
    ctx.restore();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(28, 22, 96, 68);

    // Draw user/racer name
    const cleanName = (racer.name || 'PILOTE').toUpperCase().slice(0, 15);
    ctx.fillStyle = '#facc15';
    ctx.font = '800 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(racer.isPlayer ? '★ PILOTE' : 'SUPPORTERS', 142, 32);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 32px sans-serif';
    ctx.fillText(cleanName, 142, 72, 224);

    if (cached) {
      cached.tex.dispose();
      cached.mat.dispose();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    racerPlacardCache.set(racer.id, { sig, tex, mat });
    return mat;
  }

  interface SpectatorFanRig {
    bodyGroup: THREE.Group;
    leftArmPivot: THREE.Group;
    rightArmPivot: THREE.Group;
    flagPivot?: THREE.Group;
    flagMesh?: THREE.Mesh;
    phase: number;
    jumpSpeed: number;
  }

  interface SpectatorClusterRig {
    root: THREE.Group;
    fans: SpectatorFanRig[];
    placardMesh: THREE.Mesh;
  }

  function buildFanFigure(
    jerseyIdx: number,
    skinIdx: number,
    withFlag: boolean,
    phase: number
  ): SpectatorFanRig {
    const bodyGroup = new THREE.Group();
    const legL = new THREE.Mesh(specLegGeo, specPantsMat);
    legL.position.set(-0.13, 0.31, 0);
    const legR = new THREE.Mesh(specLegGeo, specPantsMat);
    legR.position.set(0.13, 0.31, 0);

    const torso = new THREE.Mesh(specTorsoGeo, specJerseyMats[jerseyIdx % specJerseyMats.length]);
    torso.position.set(0, 0.94, 0);

    const head = new THREE.Mesh(specHeadGeo, specSkinMats[skinIdx % specSkinMats.length]);
    head.position.set(0, 1.48, 0);
    const cap = new THREE.Mesh(specCapGeo, specJerseyMats[(jerseyIdx + 2) % specJerseyMats.length]);
    cap.position.set(0, 1.65, 0);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.33, 1.2, 0);
    const armL = new THREE.Mesh(specArmGeo, specJerseyMats[jerseyIdx % specJerseyMats.length]);
    armL.position.set(0, 0.22, 0);
    leftArmPivot.add(armL);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.33, 1.2, 0);
    const armR = new THREE.Mesh(specArmGeo, specJerseyMats[jerseyIdx % specJerseyMats.length]);
    armR.position.set(0, 0.22, 0);
    rightArmPivot.add(armR);

    let flagPivot: THREE.Group | undefined;
    let flagMesh: THREE.Mesh | undefined;
    if (withFlag) {
      flagPivot = new THREE.Group();
      flagPivot.position.set(0, 0.4, 0.04);
      const pole = new THREE.Mesh(specFlagPoleGeo, poleMat);
      pole.position.set(0, 0.75, 0);
      flagMesh = new THREE.Mesh(specFlagClothGeo, getSpectatorFlagMaterial('sn'));
      flagMesh.position.set(-0.53, 1.18, 0);
      flagPivot.add(pole, flagMesh);
      leftArmPivot.add(flagPivot);
    }

    bodyGroup.add(legL, legR, torso, head, cap, leftArmPivot, rightArmPivot);
    return {
      bodyGroup,
      leftArmPivot,
      rightArmPivot,
      flagPivot,
      flagMesh,
      phase,
      jumpSpeed: 5.4 + (jerseyIdx % 3) * 0.75,
    };
  }

  const spectatorClusters: SpectatorClusterRig[] = Array.from(
    { length: SPECTATOR_POOL_COUNT },
    (_, idx) => {
      const root = new THREE.Group();
      const stand = new THREE.Mesh(spectatorStandGeo, spectatorStandMat);
      stand.position.set(0, 0.11, 0);
      root.add(stand);

      const fanA = buildFanFigure(idx, idx, true, idx * 0.9);
      fanA.bodyGroup.position.set(-0.5, 0.22, 0.12);
      const fanB = buildFanFigure(idx + 2, idx + 1, false, idx * 0.9 + 1.4);
      fanB.bodyGroup.position.set(0.5, 0.22, -0.04);
      root.add(fanA.bodyGroup, fanB.bodyGroup);

      const placardPost = new THREE.Mesh(specPlacardPostGeo, poleMat);
      placardPost.position.set(0, 1.425, -0.38);
      const placardMesh = new THREE.Mesh(specPlacardGeo, getSpectatorFlagMaterial('sn'));
      placardMesh.position.set(0, 2.98, -0.38);
      root.add(placardPost, placardMesh);

      scene.add(root);
      return {
        root,
        fans: [fanA, fanB],
        placardMesh,
      };
    }
  );

  // --- Composite 8-Car Roster ---
  const initialCarSpecs = [
    { color: 0xb80e2a, accent: 0x111827, flagId: 'sn', isPlayer: true },
    { color: 0x1d70e8, accent: 0xb6ff2e, flagId: 'ci', isPlayer: false },
    { color: 0x18a957, accent: 0xffffff, flagId: 'br', isPlayer: false },
    { color: 0xf59e0b, accent: 0x18181b, flagId: 'sn', isPlayer: false },
    { color: 0x7c3aed, accent: 0x38bdf8, flagId: 'ke', isPlayer: false },
    { color: 0xe2e8f0, accent: 0xef4444, flagId: 'fr', isPlayer: false },
    { color: 0x06b6d4, accent: 0xfef08a, flagId: 'ma', isPlayer: false },
    { color: 0x334155, accent: 0xf97316, flagId: 'ml', isPlayer: false },
  ];

  const carRigs: CarMeshRig[] = initialCarSpecs.map((spec) => {
    const rig = createSupercarMesh({
      bodyColor: spec.color,
      accentColor: spec.accent,
      flagId: spec.flagId,
      isPlayer: spec.isPlayer,
      contactShadowMap: textures.contactShadowMap,
      maxAnisotropy,
    });
    scene.add(rig.root);
    return rig;
  });

  // --- Zero-GC Pooled Spark & Nitro Particles ---
  const PARTICLE_COUNT = 140;
  const sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.45);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sparkInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, PARTICLE_COUNT);
  sparkInstanced.frustumCulled = false;
  scene.add(sparkInstanced);

  const particles: SparkParticle[] = Array.from({ length: PARTICLE_COUNT }, () => ({
    active: false,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.4,
    color: new THREE.Color(0xffaa33),
  }));
  let particleCursor = 0;
  let particlePoolDirty = false;
  let activeParticleCount = 0;

  function spawnSparkBurst(wx: number, wy: number, wz: number, count: number, colorHex: number) {
    const scaledCount =
      qualityTier === 'smooth' ? Math.max(4, Math.round(count * 0.55)) : qualityTier === 'balanced' ? Math.max(6, Math.round(count * 0.8)) : count;
    for (let i = 0; i < scaledCount; i++) {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % PARTICLE_COUNT;
      if (!p.active) activeParticleCount++;
      p.active = true;
      p.x = wx + (Math.random() - 0.5) * 0.7;
      p.y = wy + 0.3 + Math.random() * 0.4;
      p.z = wz + (Math.random() - 0.5) * 0.7;
      p.vx = (Math.random() - 0.5) * 12;
      p.vy = 2.8 + Math.random() * 7.2;
      p.vz = (Math.random() - 0.5) * 12;
      p.life = 0;
      p.maxLife = 0.25 + Math.random() * 0.28;
      p.color.setHex(colorHex);
    }
  }

  // Camera smoothing & Garage Turntable showcase state
  const camPosCurrent = new THREE.Vector3(0, 4.5, 10);
  const camLookCurrent = new THREE.Vector3(0, 1.5, -20);
  let camInitialized = false;
  let cameraShakeEnabled = true;

  let garageShowcaseEnabled = false;
  let cameraViewMode: CameraView = 'interior';
  let snapGarageCam = false;
  let targetTurntableYaw = 0.65;
  let currentTurntableYaw = 0.65;
  let targetTurntablePitch = 0.22;
  let currentTurntablePitch = 0.22;

  // Luxury Hypercar 3D Cockpit Interior (attached to camera so zero clipping/jitter!)
  const cockpitDisposables: Array<{ dispose: () => void }> = [];
  const trackCockpit = <T extends { dispose: () => void }>(item: T): T => {
    cockpitDisposables.push(item);
    return item;
  };
  const cockpitGroup = new THREE.Group();
  cockpitGroup.visible = false;

  const cockpitDarkMat = trackCockpit(
    new THREE.MeshStandardMaterial({ color: 0x0b101a, roughness: 0.78, metalness: 0.25 })
  );
  const cockpitCarbonMat = trackCockpit(
    new THREE.MeshStandardMaterial({ color: 0x172032, roughness: 0.42, metalness: 0.58 })
  );
  const cockpitTrimMat = trackCockpit(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 })
  );
  const cockpitHoodMat = trackCockpit(
    new THREE.MeshStandardMaterial({ color: 0xb80e2a, roughness: 0.24, metalness: 0.65 })
  );
  const cockpitStripeMat = trackCockpit(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.4 })
  );
  const cockpitWheelStripeMat = trackCockpit(
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  const cockpitLedMats: THREE.MeshBasicMaterial[] = [];

  // Sloped luxury hood visible straight ahead through the windshield
  const hoodGeo = trackCockpit(new THREE.BoxGeometry(1.92, 0.09, 1.48));
  const hoodMesh = new THREE.Mesh(hoodGeo, cockpitHoodMat);
  hoodMesh.position.set(0, -0.45, -1.72);
  hoodMesh.rotation.x = 0.07;
  cockpitGroup.add(hoodMesh);

  const hoodRidgeGeo = trackCockpit(new THREE.BoxGeometry(0.11, 0.025, 1.44));
  const hoodStripeL = new THREE.Mesh(hoodRidgeGeo, cockpitStripeMat);
  hoodStripeL.position.set(-0.2, -0.402, -1.72);
  hoodStripeL.rotation.x = 0.07;
  const hoodStripeR = new THREE.Mesh(hoodRidgeGeo, cockpitStripeMat);
  hoodStripeR.position.set(0.2, -0.402, -1.72);
  hoodStripeR.rotation.x = 0.07;
  cockpitGroup.add(hoodStripeL, hoodStripeR);

  // Main wide dashboard deck & lower footwell block
  const dashGeo = trackCockpit(new THREE.BoxGeometry(2.6, 0.24, 0.56));
  const dashMesh = new THREE.Mesh(dashGeo, cockpitDarkMat);
  dashMesh.position.set(0, -0.45, -0.92);
  cockpitGroup.add(dashMesh);

  const dashLipGeo = trackCockpit(new THREE.BoxGeometry(2.4, 0.02, 0.06));
  const dashLip = new THREE.Mesh(dashLipGeo, cockpitTrimMat);
  dashLip.position.set(0, -0.33, -0.78);
  cockpitGroup.add(dashLip);

  // Instrument binnacle hood & glowing digital tach cluster behind wheel
  const binnacleGeo = trackCockpit(new THREE.BoxGeometry(0.56, 0.12, 0.24));
  const binnacleMesh = new THREE.Mesh(binnacleGeo, cockpitCarbonMat);
  binnacleMesh.position.set(0, -0.32, -0.84);
  cockpitGroup.add(binnacleMesh);

  const clusterScreenGeo = trackCockpit(new THREE.PlaneGeometry(0.46, 0.082));
  const clusterScreenMat = trackCockpit(
    new THREE.MeshBasicMaterial({ color: 0x050b16 })
  );
  const clusterScreen = new THREE.Mesh(clusterScreenGeo, clusterScreenMat);
  clusterScreen.position.set(0, -0.315, -0.718);
  cockpitGroup.add(clusterScreen);

  const ledGeo = trackCockpit(new THREE.BoxGeometry(0.048, 0.022, 0.01));
  for (let i = 0; i < 7; i++) {
    const ledMat = trackCockpit(new THREE.MeshBasicMaterial({ color: i < 2 ? 0x22d3ee : 0x1e293b }));
    cockpitLedMats.push(ledMat);
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(-0.18 + i * 0.06, -0.292, -0.712);
    cockpitGroup.add(led);
  }

  // Dynamic racing steering wheel
  const cockpitWheelGroup = new THREE.Group();
  cockpitWheelGroup.position.set(0, -0.37, -0.68);
  cockpitWheelGroup.rotation.x = -0.24;

  const wheelRimGeo = trackCockpit(new THREE.TorusGeometry(0.175, 0.022, 12, 32));
  const wheelRim = new THREE.Mesh(wheelRimGeo, cockpitCarbonMat);
  cockpitWheelGroup.add(wheelRim);

  const wheelTopStripeGeo = trackCockpit(new THREE.BoxGeometry(0.032, 0.048, 0.048));
  const wheelTopStripe = new THREE.Mesh(wheelTopStripeGeo, cockpitWheelStripeMat);
  wheelTopStripe.position.set(0, 0.175, 0);
  cockpitWheelGroup.add(wheelTopStripe);

  const spokeHGeo = trackCockpit(new THREE.BoxGeometry(0.32, 0.03, 0.018));
  const spokeH = new THREE.Mesh(spokeHGeo, cockpitTrimMat);
  spokeH.position.set(0, -0.015, 0);
  cockpitWheelGroup.add(spokeH);

  const spokeVGeo = trackCockpit(new THREE.BoxGeometry(0.038, 0.16, 0.018));
  const spokeV = new THREE.Mesh(spokeVGeo, cockpitTrimMat);
  spokeV.position.set(0, -0.09, 0);
  cockpitWheelGroup.add(spokeV);

  const hubGeo = trackCockpit(new THREE.CylinderGeometry(0.056, 0.056, 0.04, 16));
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, cockpitDarkMat);
  hubMesh.position.set(0, -0.012, 0.008);
  cockpitWheelGroup.add(hubMesh);

  cockpitGroup.add(cockpitWheelGroup);

  // Framing carbon A-pillars, thin roof header & central rearview mirror
  const cockpitPillarGeo = trackCockpit(new THREE.BoxGeometry(0.085, 1.38, 0.12));
  const pillarL = new THREE.Mesh(cockpitPillarGeo, cockpitCarbonMat);
  pillarL.position.set(-0.98, 0.1, -0.82);
  pillarL.rotation.z = -0.3;
  pillarL.rotation.x = 0.22;
  const pillarR = new THREE.Mesh(cockpitPillarGeo, cockpitCarbonMat);
  pillarR.position.set(0.98, 0.1, -0.82);
  pillarR.rotation.z = 0.3;
  pillarR.rotation.x = 0.22;
  cockpitGroup.add(pillarL, pillarR);

  const headerGeo = trackCockpit(new THREE.BoxGeometry(2.4, 0.075, 0.16));
  const headerBar = new THREE.Mesh(headerGeo, cockpitDarkMat);
  headerBar.position.set(0, 0.56, -0.78);
  cockpitGroup.add(headerBar);

  // Helper: create a horizontally flipped PlaneGeometry so rear-camera renders mirror accurately
  function createMirrorGlassGeo(w: number, h: number): THREE.PlaneGeometry {
    const geo = trackCockpit(new THREE.PlaneGeometry(w, h));
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;
    return geo;
  }

  // Real-time WebGLRenderTargets for central + left/right wing mirrors (scaled down on mobile)
  const mirrorRtOpts: THREE.RenderTargetOptions = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
  };
  const centerMw = isMobileDevice ? 192 : 256;
  const centerMh = isMobileDevice ? 72 : 96;
  const sideMw = isMobileDevice ? 128 : 160;
  const sideMh = isMobileDevice ? 88 : 112;
  const centerMirrorRt = trackCockpit(new THREE.WebGLRenderTarget(centerMw, centerMh, mirrorRtOpts));
  const leftMirrorRt = trackCockpit(new THREE.WebGLRenderTarget(sideMw, sideMh, mirrorRtOpts));
  const rightMirrorRt = trackCockpit(new THREE.WebGLRenderTarget(sideMw, sideMh, mirrorRtOpts));
  centerMirrorRt.texture.generateMipmaps = false;
  leftMirrorRt.texture.generateMipmaps = false;
  rightMirrorRt.texture.generateMipmaps = false;

  const centerMirrorCam = new THREE.PerspectiveCamera(56, centerMw / centerMh, 0.35, 320);
  const leftMirrorCam = new THREE.PerspectiveCamera(54, sideMw / sideMh, 0.35, 280);
  const rightMirrorCam = new THREE.PerspectiveCamera(54, sideMw / sideMh, 0.35, 280);

  const centerMirrorMat = trackCockpit(
    new THREE.MeshBasicMaterial({ map: centerMirrorRt.texture })
  );
  const leftMirrorMat = trackCockpit(
    new THREE.MeshBasicMaterial({ map: leftMirrorRt.texture })
  );
  const rightMirrorMat = trackCockpit(
    new THREE.MeshBasicMaterial({ map: rightMirrorRt.texture })
  );
  const mirrorRimMat = trackCockpit(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  const blindSpotLeftMat = trackCockpit(
    new THREE.MeshBasicMaterial({ color: 0x1e293b })
  );
  const blindSpotRightMat = trackCockpit(
    new THREE.MeshBasicMaterial({ color: 0x1e293b })
  );

  // Central Rearview Mirror (positioned cleanly below the top center HUD timer bar on desktop & mobile)
  const mirrorStemGeo = trackCockpit(new THREE.BoxGeometry(0.02, 0.21, 0.02));
  const mirrorStem = new THREE.Mesh(mirrorStemGeo, cockpitTrimMat);
  mirrorStem.position.set(0, 0.455, -0.77);

  const centerMirrorGroup = new THREE.Group();
  centerMirrorGroup.position.set(0, 0.33, -0.76);
  centerMirrorGroup.scale.setScalar(0.92);
  const mirrorBodyGeo = trackCockpit(new THREE.BoxGeometry(0.39, 0.125, 0.028));
  const mirrorBody = new THREE.Mesh(mirrorBodyGeo, cockpitCarbonMat);
  const mirrorTrimGeo = trackCockpit(new THREE.BoxGeometry(0.372, 0.107, 0.004));
  const mirrorTrim = new THREE.Mesh(mirrorTrimGeo, mirrorRimMat);
  mirrorTrim.position.set(0, 0, 0.013);
  const centerGlassGeo = createMirrorGlassGeo(0.36, 0.098);
  const centerGlass = new THREE.Mesh(centerGlassGeo, centerMirrorMat);
  centerGlass.position.set(0, 0, 0.016);
  centerMirrorGroup.add(mirrorBody, mirrorTrim, centerGlass);
  cockpitGroup.add(mirrorStem, centerMirrorGroup);

  // Aerodynamic Left & Right Side Wing Mirrors (visible inside left/right A-pillars)
  const sideHousingGeo = trackCockpit(new THREE.BoxGeometry(0.245, 0.15, 0.04));
  const sideTrimGeo = trackCockpit(new THREE.BoxGeometry(0.228, 0.132, 0.004));
  const sideGlassGeo = createMirrorGlassGeo(0.214, 0.12);
  const sideArmGeo = trackCockpit(new THREE.BoxGeometry(0.32, 0.026, 0.026));
  const blindLedGeo = trackCockpit(new THREE.BoxGeometry(0.022, 0.022, 0.01));

  const leftMirrorGroup = new THREE.Group();
  leftMirrorGroup.position.set(-0.67, -0.095, -0.8);
  leftMirrorGroup.rotation.y = 0.18;
  leftMirrorGroup.scale.setScalar(0.88);
  const leftHousing = new THREE.Mesh(sideHousingGeo, cockpitCarbonMat);
  const leftTrim = new THREE.Mesh(sideTrimGeo, mirrorRimMat);
  leftTrim.position.set(0, 0, 0.019);
  const leftGlass = new THREE.Mesh(sideGlassGeo, leftMirrorMat);
  leftGlass.position.set(0, 0, 0.022);
  const leftArm = new THREE.Mesh(sideArmGeo, cockpitDarkMat);
  leftArm.position.set(-0.22, -0.03, -0.01);
  const leftBlindLed = new THREE.Mesh(blindLedGeo, blindSpotLeftMat);
  leftBlindLed.position.set(-0.088, 0.046, 0.023);
  leftMirrorGroup.add(leftHousing, leftTrim, leftGlass, leftArm, leftBlindLed);
  cockpitGroup.add(leftMirrorGroup);

  const rightMirrorGroup = new THREE.Group();
  rightMirrorGroup.position.set(0.67, -0.095, -0.8);
  rightMirrorGroup.rotation.y = -0.18;
  rightMirrorGroup.scale.setScalar(0.88);
  const rightHousing = new THREE.Mesh(sideHousingGeo, cockpitCarbonMat);
  const rightTrim = new THREE.Mesh(sideTrimGeo, mirrorRimMat);
  rightTrim.position.set(0, 0, 0.019);
  const rightGlass = new THREE.Mesh(sideGlassGeo, rightMirrorMat);
  rightGlass.position.set(0, 0, 0.022);
  const rightArm = new THREE.Mesh(sideArmGeo, cockpitDarkMat);
  rightArm.position.set(0.22, -0.03, -0.01);
  const rightBlindLed = new THREE.Mesh(blindLedGeo, blindSpotRightMat);
  rightBlindLed.position.set(0.088, 0.046, 0.023);
  rightMirrorGroup.add(rightHousing, rightTrim, rightGlass, rightArm, rightBlindLed);
  cockpitGroup.add(rightMirrorGroup);

  const _mirrorSample: TrackSample = { ..._sample };
  const _mirrorLookSample: TrackSample = { ..._sample };
  let mirrorsActive = false;

  camera.add(cockpitGroup);
  scene.add(camera);

  // Sleek glowing 360° showroom turntable platform beneath car in Garage mode
  const turntableGroup = new THREE.Group();
  const ttOuterGeo = new THREE.RingGeometry(2.85, 3.12, 64);
  ttOuterGeo.rotateX(-Math.PI / 2);
  const ttOuterMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
  });
  const ttOuterRing = new THREE.Mesh(ttOuterGeo, ttOuterMat);
  const ttInnerGeo = new THREE.RingGeometry(2.52, 2.58, 64);
  ttInnerGeo.rotateX(-Math.PI / 2);
  const ttInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const ttInnerRing = new THREE.Mesh(ttInnerGeo, ttInnerMat);
  const ttTickGeo = new THREE.BoxGeometry(0.12, 0.02, 0.55);
  const ttTickMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 4; i++) {
    const tick = new THREE.Mesh(ttTickGeo, ttTickMat);
    const angle = (i * Math.PI) / 2;
    tick.position.set(Math.sin(angle) * 3.0, 0.01, Math.cos(angle) * 3.0);
    tick.rotation.y = angle;
    turntableGroup.add(tick);
  }
  turntableGroup.add(ttOuterRing, ttInnerRing);
  turntableGroup.visible = false;
  scene.add(turntableGroup);

  // --- Dynamic 3D Weather System (rain/storm streaks + snow/fog/sand particles) ---
  const WEATHER_RAIN_MAX = 900;
  const WEATHER_RAIN_BOX_X = 58;
  const WEATHER_RAIN_BOX_Y = 28;
  const WEATHER_RAIN_BOX_Z = 78;
  const rainOffsets = new Float32Array(WEATHER_RAIN_MAX * 3);
  const rainPositions = new Float32Array(WEATHER_RAIN_MAX * 2 * 3);
  for (let i = 0; i < WEATHER_RAIN_MAX; i++) {
    rainOffsets[i * 3] = (Math.random() - 0.5) * WEATHER_RAIN_BOX_X;
    rainOffsets[i * 3 + 1] = Math.random() * WEATHER_RAIN_BOX_Y - 4;
    rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * WEATHER_RAIN_BOX_Z;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  rainGeo.setDrawRange(0, 0);
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc2e6ff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    fog: true,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  scene.add(rainLines);

  const particleCanvas = document.createElement('canvas');
  particleCanvas.width = 64;
  particleCanvas.height = 64;
  const pCtx = particleCanvas.getContext('2d');
  if (pCtx) {
    const grad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.68)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = grad;
    pCtx.fillRect(0, 0, 64, 64);
  }
  const weatherParticleTex = new THREE.CanvasTexture(particleCanvas);
  weatherParticleTex.colorSpace = THREE.SRGBColorSpace;

  const WEATHER_PTS_MAX = 680;
  const WEATHER_PTS_BOX_X = 66;
  const WEATHER_PTS_BOX_Y = 26;
  const WEATHER_PTS_BOX_Z = 74;
  const ptOffsets = new Float32Array(WEATHER_PTS_MAX * 3);
  const ptSeeds = new Float32Array(WEATHER_PTS_MAX);
  const ptPositions = new Float32Array(WEATHER_PTS_MAX * 3);
  for (let i = 0; i < WEATHER_PTS_MAX; i++) {
    ptOffsets[i * 3] = (Math.random() - 0.5) * WEATHER_PTS_BOX_X;
    ptOffsets[i * 3 + 1] = Math.random() * WEATHER_PTS_BOX_Y - 3;
    ptOffsets[i * 3 + 2] = (Math.random() - 0.5) * WEATHER_PTS_BOX_Z;
    ptSeeds[i] = Math.random() * Math.PI * 2;
  }
  const weatherPtsGeo = new THREE.BufferGeometry();
  weatherPtsGeo.setAttribute('position', new THREE.BufferAttribute(ptPositions, 3));
  weatherPtsGeo.setDrawRange(0, 0);
  const weatherPtsMat = new THREE.PointsMaterial({
    color: 0xf8fbff,
    map: weatherParticleTex,
    size: 0.62,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    fog: true,
  });
  const weatherPoints = new THREE.Points(weatherPtsGeo, weatherPtsMat);
  weatherPoints.frustumCulled = false;
  weatherPoints.visible = false;
  scene.add(weatherPoints);

  const neutralSkyCanvas = document.createElement('canvas');
  neutralSkyCanvas.width = 4;
  neutralSkyCanvas.height = 128;
  const nsCtx = neutralSkyCanvas.getContext('2d');
  if (nsCtx) {
    const sg = nsCtx.createLinearGradient(0, 0, 0, 128);
    sg.addColorStop(0, '#5a6370');
    sg.addColorStop(0.38, '#a8b2be');
    sg.addColorStop(0.56, '#f2f5f8');
    sg.addColorStop(1, '#c8d0d8');
    nsCtx.fillStyle = sg;
    nsCtx.fillRect(0, 0, 4, 128);
  }
  const neutralSkyTex = new THREE.CanvasTexture(neutralSkyCanvas);
  neutralSkyTex.colorSpace = THREE.SRGBColorSpace;

  let weatherModePref: WeatherMode = 'auto';
  let activeWeatherId: WeatherId = 'sunny';
  let weatherSnapPending = true;
  let lightningTimer = 5.2;
  let lightningFlash = 0;
  const _targetBgColor = new THREE.Color(0xc8785c);
  const _targetSkyTint = new THREE.Color(0xffd1b3);
  const _targetFogColor = new THREE.Color(0xd68462);
  const _targetHemiColor = new THREE.Color(0x99c4ff);
  const _targetSunColor = new THREE.Color(0xffd580);
  const _weatherColorTmp = new THREE.Color();
  const _flashWhite = new THREE.Color(0xe0ecff);

  const sceneBgColor =
    scene.background instanceof THREE.Color
      ? scene.background
      : (() => {
          const c = new THREE.Color(0xc8785c);
          scene.background = c;
          return c;
        })();

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  function hideAllInstances(mesh: THREE.InstancedMesh, count: number) {
    _pos.set(0, -999, 0);
    _quat.identity();
    _scale.set(0.001, 0.001, 0.001);
    _mat4.compose(_pos, _quat, _scale);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, _mat4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  let activeTerrainIdx = -1;
  let currentTerrainRef = getTerrainForLevel(1);
  let currentLevelRef = 1;

  function syncFromState(state: RaceWorldState, dt: number, elapsedSec: number) {
    const player = state.racers[state.playerIndex];
    gantryGroup.visible = true;
    const terrain =
      state.mode === 'online' && state.onlineTerrainIndex !== undefined
        ? getTerrainByIndex(state.onlineTerrainIndex)
        : getTerrainForLevel(state.level);
    currentTerrainRef = terrain;
    currentLevelRef = state.level;
    const nextWeatherId = resolveActiveWeather(weatherModePref, terrain.id, state.level);
    if (nextWeatherId !== activeWeatherId) {
      activeWeatherId = nextWeatherId;
      lightningTimer = 3.8 + Math.random() * 4.2;
    }
    const wSpec = WEATHER_SPECS[activeWeatherId];

    if (terrain.index !== activeTerrainIdx) {
      activeTerrainIdx = terrain.index;
      sunHaloMat.color.setHex(terrain.sunHex);
      sunMat.color.setHex(terrain.sunHex).lerp(new THREE.Color(0xffffff), 0.45);
      terrainFloorMat.color.setHex(terrain.groundHex);
      railMat.emissive.setHex(terrain.railHex);
      railMat.emissiveIntensity = terrain.nightMode ? 1.45 : 0.95;
      lampHeadMat.color.setHex(terrain.lampHex);
      concreteMat.color.setHex(terrain.concreteHex);
      bldgMat.color.setHex(terrain.bldgTintHex);
      bldgMat.emissiveIntensity = terrain.nightMode ? 1.3 : 0.72;
      roadMatAsphalt.color.setHex(terrain.roadTintHex);
      duneMat.color.setHex(terrain.duneHex);
      dunes.visible = terrain.hasDunes;
      weatherSnapPending = true;
    }

    // Smooth atmospheric weather blending (sky, fog, light, road wetness, lightning)
    if (wSpec.lightning) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningFlash = 0.85 + Math.random() * 0.25;
        lightningTimer = 4.5 + Math.random() * 5.0;
      }
      lightningFlash = Math.max(0, lightningFlash - dt * 3.1);
    } else {
      lightningFlash = 0;
    }
    const flashBoost = lightningFlash * lightningFlash;

    _targetBgColor
      .setHex(terrain.skyHex)
      .lerp(_weatherColorTmp.setHex(wSpec.skyHex), wSpec.skyBlend);
    _targetSkyTint
      .setHex(terrain.skyTintHex)
      .lerp(_weatherColorTmp.setHex(wSpec.skyTintHex), wSpec.skyBlend);
    _targetFogColor
      .setHex(terrain.fogHex)
      .lerp(_weatherColorTmp.setHex(wSpec.fogHex), wSpec.fogBlend);
    _targetHemiColor
      .setHex(terrain.nightMode ? 0x5c85d6 : 0x99c4ff)
      .lerp(_weatherColorTmp.setHex(wSpec.hemiColorHex), wSpec.skyBlend * 0.9);
    _targetSunColor
      .setHex(terrain.sunHex)
      .lerp(_weatherColorTmp.setHex(wSpec.skyTintHex), wSpec.skyBlend * 0.35);

    if (flashBoost > 0.01) {
      _targetBgColor.lerp(_flashWhite, flashBoost * 0.48);
      _targetSkyTint.lerp(_flashWhite, flashBoost * 0.55);
      _targetFogColor.lerp(_flashWhite, flashBoost * 0.38);
      _targetHemiColor.lerp(_flashWhite, flashBoost * 0.65);
    }

    const baseFogDensity = terrain.nightMode ? 0.0023 : 0.0019;
    const targetFogDensity = Math.min(0.0105, baseFogDensity * wSpec.fogDensityMult);
    const baseHemiInt = terrain.nightMode ? 0.72 : 1.05;
    const targetHemiInt = baseHemiInt * wSpec.hemiIntensityMult + flashBoost * 1.45;
    const baseSunInt = terrain.nightMode ? 1.2 : 1.88;
    const targetSunInt = baseSunInt * wSpec.sunLightMult + flashBoost * 0.9;
    const targetExposure = 1.08 * wSpec.exposureMult + flashBoost * 0.16;

    const wantNeutralSky = wSpec.skyBlend >= 0.5;
    const nextSkyMap = wantNeutralSky ? neutralSkyTex : textures.skyMap;
    if (skyMat.map !== nextSkyMap) {
      skyMat.map = nextSkyMap;
      skyMat.needsUpdate = true;
    }

    const wLerp = weatherSnapPending ? 1 : 1 - Math.exp(-3.4 * Math.max(0.001, Math.min(0.1, dt)));
    sceneBgColor.lerp(_targetBgColor, wLerp);
    skyMat.color.lerp(_targetSkyTint, wLerp);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_targetFogColor, wLerp);
      scene.fog.density += (targetFogDensity - scene.fog.density) * wLerp;
    }
    hemiLight.color.lerp(_targetHemiColor, wLerp);
    hemiLight.intensity += (targetHemiInt - hemiLight.intensity) * wLerp;
    sunKeyLight.color.lerp(_targetSunColor, wLerp);
    sunKeyLight.intensity += (targetSunInt - sunKeyLight.intensity) * wLerp;
    renderer.toneMappingExposure += (targetExposure - renderer.toneMappingExposure) * wLerp;

    const targetSunOpacity = 0.94 * wSpec.sunVisibleOpacity;
    sunMat.opacity += (targetSunOpacity - sunMat.opacity) * wLerp;
    sunHaloMat.opacity = Math.max(0, Math.min(1, sunMat.opacity * 0.95));
    sunHaloMat.transparent = true;
    const showSun = sunMat.opacity > 0.04;
    sunDisc.visible = showSun;
    sunHalo.visible = showSun;

    // Wet/dry road sheen response
    const targetAsphaltRough = Math.max(0.2, Math.min(0.95, 0.72 * wSpec.roadRoughnessScale));
    const targetAsphaltMetal = Math.max(0.04, Math.min(0.55, 0.14 + wSpec.roadMetalnessBoost));
    roadMatAsphalt.roughness += (targetAsphaltRough - roadMatAsphalt.roughness) * wLerp;
    roadMatAsphalt.metalness += (targetAsphaltMetal - roadMatAsphalt.metalness) * wLerp;
    const targetCoastalRough = Math.max(0.18, Math.min(0.9, 0.62 * wSpec.roadRoughnessScale));
    const targetCoastalMetal = Math.max(0.06, Math.min(0.58, 0.18 + wSpec.roadMetalnessBoost));
    roadMatCoastal.roughness += (targetCoastalRough - roadMatCoastal.roughness) * wLerp;
    roadMatCoastal.metalness += (targetCoastalMetal - roadMatCoastal.metalness) * wLerp;
    const targetDirtRough = Math.max(0.45, Math.min(0.98, 0.92 * Math.max(0.65, wSpec.roadRoughnessScale)));
    roadMatDirt.roughness += (targetDirtRough - roadMatDirt.roughness) * wLerp;
    const targetLatRough = Math.max(0.4, Math.min(0.96, 0.88 * Math.max(0.6, wSpec.roadRoughnessScale)));
    roadMatLaterite.roughness += (targetLatRough - roadMatLaterite.roughness) * wLerp;
    weatherSnapPending = false;

    // 1. Place racers (hide rival cars during Garage 360° showroom; pool nearest 7 rivals if unlimited online room >8)
    const visibleRacers: RacerState[] = [];
    if (garageShowcaseEnabled) {
      if (state.racers[state.playerIndex]) visibleRacers.push(state.racers[state.playerIndex]);
    } else if (state.racers.length <= carRigs.length) {
      visibleRacers.push(...state.racers);
    } else {
      visibleRacers.push(player);
      const others = state.racers
        .filter((_, idx) => idx !== state.playerIndex)
        .sort((a, b) => Math.abs(a.s - player.s) - Math.abs(b.s - player.s))
        .slice(0, carRigs.length - 1);
      visibleRacers.push(...others);
    }

    for (let i = 0; i < carRigs.length; i++) {
      const rig = carRigs[i];
      if (i >= visibleRacers.length) {
        rig.root.visible = false;
        continue;
      }
      const r = visibleRacers[i];
      const inCockpitView =
        !garageShowcaseEnabled &&
        state.phase !== 'title' &&
        state.phase !== 'loading' &&
        cameraViewMode === 'interior';
      rig.root.visible = !(r.isPlayer && inCockpitView);
      sampleTrackAt(r.s, _sample);

      const wx = _sample.x + _sample.rx * r.laneX;
      const wy = _sample.y + _sample.ry * r.laneX + (garageShowcaseEnabled ? 0 : r.altitudeY);
      const wz = _sample.z + _sample.rz * r.laneX;
      rig.root.position.set(wx, wy, wz);

      _vecRight.set(_sample.rx, _sample.ry, _sample.rz);
      _vecUp.set(_sample.ux, _sample.uy, _sample.uz);
      _vecFwd.set(-_sample.tx, -_sample.ty, -_sample.tz);
      _basisMat.makeBasis(_vecRight, _vecUp, _vecFwd);
      _quat.setFromRotationMatrix(_basisMat);
      rig.root.quaternion.copy(_quat);

      const isFlying = !garageShowcaseEnabled && (r.flightTimer > 0 || r.altitudeY > 0.6);
      rig.chassisGroup.rotation.z = garageShowcaseEnabled && r.isPlayer ? 0 : r.bodyRoll;
      rig.chassisGroup.rotation.y = garageShowcaseEnabled && r.isPlayer ? 0 : -r.steerAngle * 0.22;
      rig.chassisGroup.rotation.x = isFlying ? 0.08 + Math.sin(elapsedSec * 4) * 0.03 : 0;

      if (r.isPlayer && garageShowcaseEnabled) {
        turntableGroup.visible = true;
        turntableGroup.position.set(wx, wy + 0.06, wz);
        turntableGroup.quaternion.copy(_quat);
        turntableGroup.rotateY(currentTurntableYaw * 0.25);
        ttOuterMat.opacity = 0.6 + Math.sin(elapsedSec * 3.2) * 0.18;
      } else if (r.isPlayer) {
        turntableGroup.visible = false;
      }

      if (r.hitFlashTimer > 0) {
        rig.bodyMaterial.emissive.setHex(0xffffff);
        rig.bodyMaterial.emissiveIntensity = 0.65;
      } else if (r.punctureTimer > 0) {
        rig.bodyMaterial.emissive.setHex(0xef4444);
        rig.bodyMaterial.emissiveIntensity = 0.55;
      } else if (r.stunTimer > 0) {
        rig.bodyMaterial.emissive.setHex(0xff5500);
        rig.bodyMaterial.emissiveIntensity = 0.45;
      } else {
        rig.bodyMaterial.emissive.setHex(0x000000);
        rig.bodyMaterial.emissiveIntensity = 0;
      }

      const wheelSpin = garageShowcaseEnabled && r.isPlayer ? 0 : r.speedMps * dt * 2.8;
      for (const w of rig.allWheels) {
        w.children[0].rotation.x -= wheelSpin;
        w.children[1].rotation.x -= wheelSpin;
      }
      for (const fw of rig.frontWheels) {
        fw.rotation.y = -r.steerAngle;
      }

      const showFlame =
        state.phase === 'playing' &&
        r.explodedTimer <= 0 &&
        (r.isPlayer ? state.isBoosting || r.speedBoostTimer > 0 || isFlying : r.speedBoostTimer > 0);
      rig.animateNitro(elapsedSec, showFlame, r.isPlayer && state.isBoosting ? 1.25 : 0.9);

      rig.animateEffects(
        elapsedSec,
        r.shieldTimer > 0 && state.phase === 'playing',
        isFlying
      );
    }

    // 2. Place Track Interactive Items (visible during playing/paused)
    const showItems = state.phase === 'playing' || state.phase === 'paused';
    if (!showItems) {
      hideAllInstances(obstacleBarrierInst, ITEM_POOL_MAX);
      hideAllInstances(obstacleRockInst, ITEM_POOL_MAX);
      hideAllInstances(obstacleBarrelInst, ITEM_POOL_MAX);
      hideAllInstances(obstacleTiresInst, ITEM_POOL_MAX);
      hideAllInstances(volantInstanced, VOLANT_POOL_MAX);
      hideAllInstances(speedPadInstanced, ITEM_POOL_MAX);
      hideAllInstances(shieldInstanced, ITEM_POOL_MAX);
      hideAllInstances(coinInstanced, ITEM_POOL_MAX * 2);
      hideAllInstances(nitroPadInstanced, ITEM_POOL_MAX);
      for (const sp of spikeRigs) sp.visible = false;
    } else {
      let barIdx = 0;
      let rockIdx = 0;
      let barrelIdx = 0;
      let tiresIdx = 0;
      let volantIdx = 0;
      let speedIdx = 0;
      let shieldIdx = 0;
      let coinIdx = 0;
      let nitroIdx = 0;

      for (let i = 0; i < state.trackItems.length; i++) {
        const item = state.trackItems[i];
        if (item.kind !== 'obstacle' && item.collected) continue;
        if (item.s < player.s - 22 || item.s > player.s + 360) continue;

        sampleTrackAt(item.s, _sample);
        const ix = _sample.x + _sample.rx * item.laneX;
        const iy = _sample.y + _sample.ry * item.laneX;
        const iz = _sample.z + _sample.rz * item.laneX;

        if (item.kind === 'obstacle') {
          const variant = item.obstacleVariant ?? 'barrier';
          if (variant === 'rock' && rockIdx < ITEM_POOL_MAX) {
            _pos.set(ix, iy + 0.62, iz);
            _euler.set(0.3, item.id * 0.7, 0.2);
            _quat.setFromEuler(_euler);
            _scale.set(1.15, 0.85, 1.05);
            _mat4.compose(_pos, _quat, _scale);
            obstacleRockInst.setMatrixAt(rockIdx++, _mat4);
          } else if (variant === 'barrel' && barrelIdx < ITEM_POOL_MAX) {
            _pos.set(ix, iy + 0.54, iz);
            _euler.set(0, -_sample.heading, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1, 1, 1);
            _mat4.compose(_pos, _quat, _scale);
            obstacleBarrelInst.setMatrixAt(barrelIdx++, _mat4);
          } else if (variant === 'tires' && tiresIdx < ITEM_POOL_MAX) {
            _pos.set(ix, iy + 0.55, iz);
            _euler.set(0, -_sample.heading, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1.35, 0.85, 1);
            _mat4.compose(_pos, _quat, _scale);
            obstacleTiresInst.setMatrixAt(tiresIdx++, _mat4);
          } else if (barIdx < ITEM_POOL_MAX) {
            _pos.set(ix, iy + 0.45, iz);
            _euler.set(0, -_sample.heading, 0);
            _quat.setFromEuler(_euler);
            _scale.set(1, 1, 1);
            _mat4.compose(_pos, _quat, _scale);
            obstacleBarrierInst.setMatrixAt(barIdx++, _mat4);
          }
        } else if (item.kind === 'volant' && volantIdx < VOLANT_POOL_MAX) {
          _pos.set(ix, iy + 1.05 + Math.sin(elapsedSec * 4.2) * 0.16, iz);
          _euler.set(0.18, elapsedSec * 2.5, Math.sin(elapsedSec * 3.5) * 0.15);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          volantInstanced.setMatrixAt(volantIdx++, _mat4);
        } else if (item.kind === 'speed_pad' && speedIdx < ITEM_POOL_MAX) {
          _pos.set(ix, iy + 0.04, iz);
          _euler.set(0, -_sample.heading, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          speedPadInstanced.setMatrixAt(speedIdx++, _mat4);
        } else if (item.kind === 'shield_pickup' && shieldIdx < ITEM_POOL_MAX) {
          _pos.set(ix, iy + 0.72 + Math.sin(elapsedSec * 3.6 + item.id) * 0.12, iz);
          _euler.set(elapsedSec * 1.5, elapsedSec * 2.8 + item.id, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          shieldInstanced.setMatrixAt(shieldIdx++, _mat4);
        } else if (item.kind === 'coin' && coinIdx < ITEM_POOL_MAX * 2) {
          _pos.set(ix, iy + 0.65 + Math.sin(elapsedSec * 4 + item.id) * 0.1, iz);
          _euler.set(0, elapsedSec * 3.4 + item.id * 0.5, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          coinInstanced.setMatrixAt(coinIdx++, _mat4);
        } else if (item.kind === 'nitro_pad' && nitroIdx < ITEM_POOL_MAX) {
          _pos.set(ix, iy + 0.04, iz);
          _euler.set(0, -_sample.heading, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          nitroPadInstanced.setMatrixAt(nitroIdx++, _mat4);
        }
      }

      _pos.set(0, -999, 0);
      _quat.identity();
      _scale.set(0.001, 0.001, 0.001);
      _mat4.compose(_pos, _quat, _scale);
      for (let i = barIdx; i < ITEM_POOL_MAX; i++) obstacleBarrierInst.setMatrixAt(i, _mat4);
      for (let i = rockIdx; i < ITEM_POOL_MAX; i++) obstacleRockInst.setMatrixAt(i, _mat4);
      for (let i = barrelIdx; i < ITEM_POOL_MAX; i++) obstacleBarrelInst.setMatrixAt(i, _mat4);
      for (let i = tiresIdx; i < ITEM_POOL_MAX; i++) obstacleTiresInst.setMatrixAt(i, _mat4);
      for (let i = volantIdx; i < VOLANT_POOL_MAX; i++) volantInstanced.setMatrixAt(i, _mat4);
      for (let i = speedIdx; i < ITEM_POOL_MAX; i++) speedPadInstanced.setMatrixAt(i, _mat4);
      for (let i = shieldIdx; i < ITEM_POOL_MAX; i++) shieldInstanced.setMatrixAt(i, _mat4);
      for (let i = coinIdx; i < ITEM_POOL_MAX * 2; i++) coinInstanced.setMatrixAt(i, _mat4);
      for (let i = nitroIdx; i < ITEM_POOL_MAX; i++) nitroPadInstanced.setMatrixAt(i, _mat4);

      // Sync active dropped rear spike traps ("Pointe")
      let spikeVisIdx = 0;
      for (let i = 0; i < state.spikes.length && spikeVisIdx < SPIKE_POOL_MAX; i++) {
        const sp = state.spikes[i];
        if (!sp.active) continue;
        sampleTrackAt(sp.s, _sample);
        const sRig = spikeRigs[spikeVisIdx++];
        sRig.visible = true;
        sRig.position.set(
          _sample.x + _sample.rx * sp.laneX,
          _sample.y + _sample.ry * sp.laneX + 0.02,
          _sample.z + _sample.rz * sp.laneX
        );
        sRig.rotation.y = -_sample.heading;
      }
      for (let i = spikeVisIdx; i < SPIKE_POOL_MAX; i++) spikeRigs[i].visible = false;

      obstacleBarrierInst.instanceMatrix.needsUpdate = true;
      obstacleRockInst.instanceMatrix.needsUpdate = true;
      obstacleBarrelInst.instanceMatrix.needsUpdate = true;
      obstacleTiresInst.instanceMatrix.needsUpdate = true;
      volantInstanced.instanceMatrix.needsUpdate = true;
      speedPadInstanced.instanceMatrix.needsUpdate = true;
      shieldInstanced.instanceMatrix.needsUpdate = true;
      coinInstanced.instanceMatrix.needsUpdate = true;
      nitroPadInstanced.instanceMatrix.needsUpdate = true;
    }

    // 2B. Roadside Jumping & Cheering Spectators holding Country Flags & User Name Placards
    const showSpectators = !garageShowcaseEnabled && state.racers.length > 0;
    const maxVisibleSpectators =
      qualityTier === 'smooth' ? 6 : qualityTier === 'balanced' ? 10 : spectatorClusters.length;
    const baseSpecSlot = Math.max(0, Math.floor((player.s - 18) / 22));
    for (let i = 0; i < spectatorClusters.length; i++) {
      const cluster = spectatorClusters[i];
      if (!showSpectators || i >= maxVisibleSpectators) {
        cluster.root.visible = false;
        continue;
      }
      const slotIdx = baseSpecSlot + i;
      const specS = 20 + slotIdx * 22;
      if (specS > TRACK_RUNOFF_END - 30) {
        cluster.root.visible = false;
        continue;
      }
      cluster.root.visible = true;
      const side = slotIdx % 2 === 0 ? 1 : -1;
      const lateral = ROAD_HALF_WIDTH + 1.68;
      sampleTrackAt(specS, _sample);

      cluster.root.position.set(
        _sample.x + _sample.rx * side * lateral,
        _sample.y + _sample.ry * side * lateral,
        _sample.z + _sample.rz * side * lateral
      );
      _vecRight.set(_sample.rx, _sample.ry, _sample.rz);
      _vecUp.set(_sample.ux, _sample.uy, _sample.uz);
      _vecFwd.set(-_sample.tx, -_sample.ty, -_sample.tz);
      _basisMat.makeBasis(_vecRight, _vecUp, _vecFwd);
      _quat.setFromRotationMatrix(_basisMat);
      cluster.root.quaternion.copy(_quat);
      cluster.root.rotateY(side > 0 ? -0.44 : 0.44);

      const racerIdx =
        state.mode === 'solo' && slotIdx % 2 === 0
          ? state.playerIndex
          : slotIdx % state.racers.length;
      const supporterTarget = state.racers[racerIdx] ?? player;
      cluster.placardMesh.material = getRacerPlacardMaterial(supporterTarget);

      for (let f = 0; f < cluster.fans.length; f++) {
        const fan = cluster.fans[f];
        const jumpHeight = Math.abs(Math.sin(elapsedSec * fan.jumpSpeed + fan.phase)) * 0.46;
        fan.bodyGroup.position.y = 0.22 + jumpHeight;
        fan.bodyGroup.rotation.z = Math.sin(elapsedSec * fan.jumpSpeed * 0.5 + fan.phase) * 0.08;
        fan.leftArmPivot.rotation.z = 0.45 + Math.sin(elapsedSec * 9.5 + fan.phase) * 0.55;
        fan.rightArmPivot.rotation.z = -0.45 - Math.cos(elapsedSec * 9.2 + fan.phase) * 0.55;
        if (fan.flagMesh && fan.flagPivot) {
          fan.flagMesh.material = getSpectatorFlagMaterial(supporterTarget.flagId);
          fan.flagPivot.rotation.z = Math.sin(elapsedSec * 7.8 + fan.phase) * 0.24;
          fan.flagMesh.rotation.y = Math.sin(elapsedSec * 11 + fan.phase) * 0.22;
        }
      }
    }

    // 3. Process simulation events into spark bursts
    for (const ev of state.events) {
      sampleTrackAt(ev.s, _sample);
      const ex = _sample.x + _sample.rx * ev.laneX;
      const ey = _sample.y + _sample.ry * ev.laneX;
      const ez = _sample.z + _sample.rz * ev.laneX;

      if (ev.type === 'spark' || ev.type === 'bump') {
        spawnSparkBurst(ex, ey, ez, ev.type === 'bump' ? 16 : 10, 0xffae34);
      } else if (ev.type === 'nitro_start' || ev.type === 'nitro_pickup') {
        spawnSparkBurst(ex, ey + 0.2, ez, 14, 0x38bdf8);
      } else if (ev.type === 'speed_pickup') {
        spawnSparkBurst(ex, ey + 0.2, ez, 16, 0xa3e635);
      } else if (ev.type === 'shield_pickup' || ev.type === 'shield_block') {
        spawnSparkBurst(ex, ey + 0.5, ez, 16, 0x34d399);
      } else if (ev.type === 'coin') {
        spawnSparkBurst(ex, ey + 0.5, ez, 10, 0xfacc15);
      } else if (ev.type === 'flight_start') {
        spawnSparkBurst(ex, ey + 0.8, ez, 20, 0x38bdf8);
      } else if (ev.type === 'spike_drop' || ev.type === 'spike_hit') {
        spawnSparkBurst(ex, ey + 0.25, ez, 18, 0xef4444);
      } else if (ev.type === 'respawn') {
        spawnSparkBurst(ex, ey + 0.5, ez, 14, 0x38bdf8);
      }
    }

    // Update pooled particles in-place (skip GPU upload when idle)
    if (activeParticleCount > 0 || particlePoolDirty) {
      let alive = 0;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];
        if (!p.active) {
          _pos.set(0, -999, 0);
          _scale.set(0.001, 0.001, 0.001);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          sparkInstanced.setMatrixAt(i, _mat4);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          _pos.set(0, -999, 0);
          _scale.set(0.001, 0.001, 0.001);
          _quat.identity();
          _mat4.compose(_pos, _quat, _scale);
          sparkInstanced.setMatrixAt(i, _mat4);
          continue;
        }
        alive++;
        p.vy -= 14 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const t = 1 - p.life / p.maxLife;
        _pos.set(p.x, p.y, p.z);
        _scale.set(t, t, t);
        _quat.identity();
        _mat4.compose(_pos, _quat, _scale);
        sparkInstanced.setMatrixAt(i, _mat4);
        sparkInstanced.setColorAt(i, p.color);
      }
      activeParticleCount = alive;
      particlePoolDirty = alive > 0;
      sparkInstanced.instanceMatrix.needsUpdate = true;
      if (sparkInstanced.instanceColor) sparkInstanced.instanceColor.needsUpdate = true;
    }

    // 4. Camera Rig (Garage 360 Turntable vs Title Pan vs Gameplay Chase Cam)
    sampleTrackAt(player.s, _camSample);
    sampleTrackAt(player.s + 26, _lookSample);

    const inCockpitNow =
      !garageShowcaseEnabled &&
      state.phase !== 'title' &&
      state.phase !== 'loading' &&
      cameraViewMode === 'interior';
    cockpitGroup.visible = inCockpitNow;

    if (inCockpitNow) {
      const speedKmh = player.speedMps * MPS_TO_KMH;
      const speedNorm = Math.max(0, Math.min(1, (speedKmh - 40) / 280));
      cockpitWheelGroup.rotation.z = -player.steerAngle * 0.92;
      const vibY =
        (state.isBoosting ? 0.008 : 0.003 * speedNorm) * Math.sin(elapsedSec * 52);
      cockpitGroup.position.set(0, vibY, 0);

      for (let i = 0; i < cockpitLedMats.length; i++) {
        const thresh = (i + 1) / cockpitLedMats.length;
        if (state.isBoosting) {
          cockpitLedMats[i].color.setHex(i >= 5 ? 0xe879f9 : 0x38bdf8);
        } else if (i < 2 || speedNorm >= thresh * 0.92) {
          cockpitLedMats[i].color.setHex(
            i >= 5 ? 0xf43f5e : i >= 3 ? 0xfacc15 : 0x22d3ee
          );
        } else {
          cockpitLedMats[i].color.setHex(0x1e293b);
        }
      }

      // Position real-time rear-view & side wing mirror cameras behind player car
      const backS = Math.max(0, player.s - 0.8);
      const backLookS = Math.max(0, player.s - 42);
      sampleTrackAt(backS, _mirrorSample);
      sampleTrackAt(backLookS, _mirrorLookSample);

      const mirrorY = 1.52 + player.altitudeY * 0.98;
      const mirrorLookY = 1.1 + player.altitudeY * 0.92;

      centerMirrorCam.position.set(
        _mirrorSample.x + _mirrorSample.rx * player.laneX,
        _mirrorSample.y + mirrorY,
        _mirrorSample.z + _mirrorSample.rz * player.laneX
      );
      centerMirrorCam.lookAt(
        _mirrorLookSample.x + _mirrorLookSample.rx * player.laneX,
        _mirrorLookSample.y + mirrorLookY,
        _mirrorLookSample.z + _mirrorLookSample.rz * player.laneX
      );

      const leftCamLane = player.laneX - 1.5;
      const leftLookLane = player.laneX - 7.8;
      leftMirrorCam.position.set(
        _mirrorSample.x + _mirrorSample.rx * leftCamLane,
        _mirrorSample.y + mirrorY - 0.16,
        _mirrorSample.z + _mirrorSample.rz * leftCamLane
      );
      leftMirrorCam.lookAt(
        _mirrorLookSample.x + _mirrorLookSample.rx * leftLookLane,
        _mirrorLookSample.y + mirrorLookY - 0.1,
        _mirrorLookSample.z + _mirrorLookSample.rz * leftLookLane
      );

      const rightCamLane = player.laneX + 1.5;
      const rightLookLane = player.laneX + 7.8;
      rightMirrorCam.position.set(
        _mirrorSample.x + _mirrorSample.rx * rightCamLane,
        _mirrorSample.y + mirrorY - 0.16,
        _mirrorSample.z + _mirrorSample.rz * rightCamLane
      );
      rightMirrorCam.lookAt(
        _mirrorLookSample.x + _mirrorLookSample.rx * rightLookLane,
        _mirrorLookSample.y + mirrorLookY - 0.1,
        _mirrorLookSample.z + _mirrorLookSample.rz * rightLookLane
      );

      // Update blind-spot proximity alert LEDs on left & right wing mirrors
      let leftAlert = false;
      let rightAlert = false;
      for (const r of state.racers) {
        if (r.isPlayer) continue;
        const ds = r.s - player.s;
        if (ds >= -28 && ds <= 3) {
          const dl = r.laneX - player.laneX;
          if (dl < -0.55) leftAlert = true;
          else if (dl > 0.55) rightAlert = true;
        }
      }
      const blinkOn = Math.sin(elapsedSec * 14) > 0;
      blindSpotLeftMat.color.setHex(leftAlert ? (blinkOn ? 0xf59e0b : 0xef4444) : 0x1e293b);
      blindSpotRightMat.color.setHex(rightAlert ? (blinkOn ? 0xf59e0b : 0xef4444) : 0x1e293b);
      mirrorsActive = true;
    } else {
      mirrorsActive = false;
    }

    if (garageShowcaseEnabled) {
      const damp = 1 - Math.exp(-14 * dt);
      let yawDelta = targetTurntableYaw - currentTurntableYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      currentTurntableYaw += yawDelta * damp;
      currentTurntablePitch += (targetTurntablePitch - currentTurntablePitch) * damp;

      const px = _camSample.x + _camSample.rx * player.laneX;
      const py = _camSample.y + _camSample.ry * player.laneX;
      const pz = _camSample.z + _camSample.rz * player.laneX;

      const orbitRadius = 8.1;
      const horizR = Math.cos(currentTurntablePitch) * orbitRadius;
      const localX = Math.sin(currentTurntableYaw) * horizR;
      const localZ = Math.cos(currentTurntableYaw) * horizR;
      const localY = Math.sin(currentTurntablePitch) * orbitRadius + 0.45;

      _targetPos.set(
        px + _camSample.rx * localX - _camSample.tx * localZ,
        py + localY,
        pz + _camSample.rz * localX - _camSample.tz * localZ
      );
      // Center car + wheels + pilot cleanly in the open upper showcase window above the compact Garage dock
      _lookTarget.set(px, py - 0.62, pz);
      camera.fov = 52;
      camera.updateProjectionMatrix();
    } else if (state.phase === 'title' || state.phase === 'loading') {
      const panAngle = Math.sin(elapsedSec * 0.45) * 1.9;
      _targetPos.set(
        _camSample.x - _camSample.tx * 8.4 + _camSample.rx * (player.laneX * 0.4 + panAngle),
        _camSample.y + 3.4 + Math.cos(elapsedSec * 0.35) * 0.25,
        _camSample.z - _camSample.tz * 8.4 + _camSample.rz * (player.laneX * 0.4 + panAngle)
      );
      _lookTarget.set(_lookSample.x, _lookSample.y + 0.6, _lookSample.z);
      camera.fov = 60;
      camera.updateProjectionMatrix();
    } else if (inCockpitNow) {
      const speedKmh = player.speedMps * MPS_TO_KMH;
      const speedNorm = Math.max(0, Math.min(1, (speedKmh - 120) / 190));
      const isAirborne = player.flightTimer > 0 || player.altitudeY > 0.35;
      const eyeHeight = 1.46 + player.altitudeY * 0.98;
      const lookLane = player.laneX + player.steerAngle * 0.75;

      _targetPos.set(
        _camSample.x + _camSample.tx * 0.25 + _camSample.rx * player.laneX,
        _camSample.y + eyeHeight,
        _camSample.z + _camSample.tz * 0.25 + _camSample.rz * player.laneX
      );
      _lookTarget.set(
        _lookSample.x + _lookSample.rx * lookLane,
        _lookSample.y + 1.24 + player.altitudeY * 0.95 + (isAirborne ? 0.14 : 0),
        _lookSample.z + _lookSample.rz * lookLane
      );

      const targetFov = isAirborne
        ? 72
        : state.isBoosting
          ? 76
          : state.isDrafting
            ? 70
            : 65 + speedNorm * 5;
      const dampAlpha = 1 - Math.exp(-9 * dt);
      camera.fov += (targetFov - camera.fov) * dampAlpha;
      camera.updateProjectionMatrix();
    } else {
      const speedKmh = player.speedMps * MPS_TO_KMH;
      const speedNorm = Math.max(0, Math.min(1, (speedKmh - 120) / 190));
      const isAirborne = player.flightTimer > 0 || player.altitudeY > 0.35;
      const chaseDist =
        isAirborne
          ? 6.55
          : state.isBoosting
            ? 6.95
            : 6.45 + speedNorm * 0.4;
      const altFollow = isAirborne ? 0.96 : 0.78;
      const chaseHeight =
        (isAirborne
          ? 2.55
          : state.isBoosting
            ? 2.45
            : 2.58 + speedNorm * 0.08) +
        player.altitudeY * altFollow;
      const camLane = player.laneX * 0.88 - player.steerAngle * 0.35;
      const lookLeadLane = player.laneX * 0.78 + player.steerAngle * 0.35;

      _targetPos.set(
        _camSample.x - _camSample.tx * chaseDist + _camSample.rx * camLane,
        _camSample.y + chaseHeight,
        _camSample.z - _camSample.tz * chaseDist + _camSample.rz * camLane
      );
      _lookTarget.set(
        _lookSample.x + _lookSample.rx * lookLeadLane,
        _lookSample.y + 1.18 + player.altitudeY * (isAirborne ? 0.92 : 0.65),
        _lookSample.z + _lookSample.rz * lookLeadLane
      );

      const targetFov =
        isAirborne
          ? 70
          : state.isBoosting
            ? 72
            : state.isDrafting
              ? 66
              : 58 + speedNorm * 6;
      const dampAlpha = 1 - Math.exp(-8 * dt);
      camera.fov += (targetFov - camera.fov) * dampAlpha;
      camera.updateProjectionMatrix();
    }

    if (!camInitialized || snapGarageCam) {
      camPosCurrent.copy(_targetPos);
      camLookCurrent.copy(_lookTarget);
      camInitialized = true;
      snapGarageCam = false;
    } else if (inCockpitNow) {
      camPosCurrent.copy(_targetPos);
      camLookCurrent.lerp(_lookTarget, 1 - Math.exp(-22 * dt));
    } else {
      const posDamp = 1 - Math.exp((garageShowcaseEnabled ? -16 : -11.5) * dt);
      const lookDamp = 1 - Math.exp((garageShowcaseEnabled ? -18 : -14) * dt);
      camPosCurrent.lerp(_targetPos, posDamp);
      camLookCurrent.lerp(_lookTarget, lookDamp);
    }

    camera.position.copy(camPosCurrent);
    camera.lookAt(camLookCurrent);

    if (!garageShowcaseEnabled && state.phase === 'playing') {
      const dynamicBank = Math.max(
        -0.06,
        Math.min(
          0.06,
          inCockpitNow
            ? -player.bodyRoll * 0.34 - player.steerAngle * 0.045
            : -player.bodyRoll * 0.22 - player.steerAngle * 0.04
        )
      );
      camera.rotation.z += dynamicBank;
    }

    if (cameraShakeEnabled && !garageShowcaseEnabled && state.cameraTrauma > 0.005) {
      const shake = state.cameraTrauma * state.cameraTrauma;
      camera.rotation.z += (Math.random() - 0.5) * 0.045 * shake;
      camera.rotation.x += (Math.random() - 0.5) * 0.03 * shake;
    }

    skyDome.position.copy(camera.position);
    terrainFloorMesh.position.set(camera.position.x, -36, camera.position.z);

    const sunX = camera.position.x + _camSample.tx * 580 + _camSample.rx * 25;
    const sunY = camera.position.y + 42;
    const sunZ = camera.position.z + _camSample.tz * 580 + _camSample.rz * 25;
    sunDisc.position.set(sunX, sunY, sunZ);
    sunDisc.lookAt(camera.position);
    sunHalo.position.set(sunX + _camSample.tx * 4, sunY, sunZ + _camSample.tz * 4);
    sunHalo.lookAt(camera.position);

    sunKeyLight.position.set(_camSample.x + 35, _camSample.y + 62, _camSample.z - 80);
    sunKeyLight.target.position.set(_camSample.x, _camSample.y, _camSample.z - 15);
    sunKeyLight.target.updateMatrixWorld();

    // Update camera-anchored 3D weather particles (zero allocations)
    const simpleTier = tierToSimple(qualityTier);
    const activeCount = getWeatherParticleCount(wSpec, simpleTier);
    const weatherDt = Math.max(0.001, Math.min(0.06, dt));
    const speedFactor = garageShowcaseEnabled ? 0 : Math.min(28, player.speedMps * 0.25);

    if (wSpec.particleKind === 'rain' && activeCount > 0) {
      rainLines.visible = true;
      weatherPoints.visible = false;
      rainMat.color.setHex(wSpec.particleColorHex);
      rainMat.opacity = garageShowcaseEnabled ? wSpec.particleOpacity * 0.45 : wSpec.particleOpacity;

      const count = Math.min(WEATHER_RAIN_MAX, activeCount);
      const halfX = WEATHER_RAIN_BOX_X * 0.5;
      const halfZ = WEATHER_RAIN_BOX_Z * 0.5;
      const minY = -4;
      const streakDx = (wSpec.windSpeedX / wSpec.fallSpeedY) * wSpec.streakLength;
      const streakDy = wSpec.streakLength;
      const streakDz = ((wSpec.windSpeedZ + speedFactor) / wSpec.fallSpeedY) * wSpec.streakLength;

      const camX = camera.position.x;
      const camY = camera.position.y;
      const camZ = camera.position.z;
      const rx = _camSample.rx;
      const rz = _camSample.rz;
      const fx = _camSample.tx;
      const fz = _camSample.tz;

      const moveRight = wSpec.windSpeedX * weatherDt;
      const moveY = -wSpec.fallSpeedY * weatherDt;
      const moveBack = (wSpec.windSpeedZ + speedFactor) * weatherDt;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        let ox = rainOffsets[idx] + moveRight;
        let oy = rainOffsets[idx + 1] + moveY;
        let oz = rainOffsets[idx + 2] + moveBack;

        if (ox < -halfX) ox += WEATHER_RAIN_BOX_X;
        else if (ox > halfX) ox -= WEATHER_RAIN_BOX_X;
        if (oy < minY) oy += WEATHER_RAIN_BOX_Y;
        if (oz > halfZ) oz -= WEATHER_RAIN_BOX_Z;
        else if (oz < -halfZ) oz += WEATHER_RAIN_BOX_Z;

        rainOffsets[idx] = ox;
        rainOffsets[idx + 1] = oy;
        rainOffsets[idx + 2] = oz;

        // Forward in track space is (fx, fz), right is (rx, rz)
        const wx = camX + rx * ox - fx * oz;
        const wy = camY + oy;
        const wz = camZ + rz * ox - fz * oz;

        const v = i * 6;
        rainPositions[v] = wx;
        rainPositions[v + 1] = wy;
        rainPositions[v + 2] = wz;
        rainPositions[v + 3] = wx + rx * streakDx - fx * streakDz;
        rainPositions[v + 4] = wy + streakDy;
        rainPositions[v + 5] = wz + rz * streakDx - fz * streakDz;
      }
      rainGeo.setDrawRange(0, count * 2);
      rainGeo.attributes.position.needsUpdate = true;
    } else if (
      (wSpec.particleKind === 'snow' || wSpec.particleKind === 'fog' || wSpec.particleKind === 'sand') &&
      activeCount > 0
    ) {
      rainLines.visible = false;
      weatherPoints.visible = true;
      weatherPtsMat.color.setHex(wSpec.particleColorHex);
      weatherPtsMat.opacity = garageShowcaseEnabled ? wSpec.particleOpacity * 0.45 : wSpec.particleOpacity;
      weatherPtsMat.size = wSpec.particleSize;

      const count = Math.min(WEATHER_PTS_MAX, activeCount);
      const halfX = WEATHER_PTS_BOX_X * 0.5;
      const halfZ = WEATHER_PTS_BOX_Z * 0.5;
      const minY = -3;
      const maxY = WEATHER_PTS_BOX_Y - 3;

      const camX = camera.position.x;
      const camY = camera.position.y;
      const camZ = camera.position.z;
      const rx = _camSample.rx;
      const rz = _camSample.rz;
      const fx = _camSample.tx;
      const fz = _camSample.tz;

      const moveRight = wSpec.windSpeedX * weatherDt;
      const moveY = -wSpec.fallSpeedY * weatherDt;
      const moveBack = (wSpec.windSpeedZ + speedFactor * (wSpec.particleKind === 'sand' ? 0.65 : 0.35)) * weatherDt;
      const swayAmp = wSpec.particleKind === 'snow' ? 1.4 : wSpec.particleKind === 'fog' ? 0.9 : 0.4;

      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const seed = ptSeeds[i];
        let ox = ptOffsets[idx] + moveRight + Math.sin(elapsedSec * 1.4 + seed) * swayAmp * weatherDt;
        let oy = ptOffsets[idx + 1] + moveY;
        let oz = ptOffsets[idx + 2] + moveBack;

        if (ox < -halfX) ox += WEATHER_PTS_BOX_X;
        else if (ox > halfX) ox -= WEATHER_PTS_BOX_X;
        if (oy < minY) oy += WEATHER_PTS_BOX_Y;
        else if (oy > maxY) oy -= WEATHER_PTS_BOX_Y;
        if (oz > halfZ) oz -= WEATHER_PTS_BOX_Z;
        else if (oz < -halfZ) oz += WEATHER_PTS_BOX_Z;

        ptOffsets[idx] = ox;
        ptOffsets[idx + 1] = oy;
        ptOffsets[idx + 2] = oz;

        ptPositions[idx] = camX + rx * ox - fx * oz;
        ptPositions[idx + 1] = camY + oy;
        ptPositions[idx + 2] = camZ + rz * ox - fz * oz;
      }
      weatherPtsGeo.setDrawRange(0, count);
      weatherPtsGeo.attributes.position.needsUpdate = true;
    } else {
      rainLines.visible = false;
      weatherPoints.visible = false;
    }
  }

  let mirrorFrameCounter = 0;
  let prevMirrorsRendered = false;
  let lastPerfSampleMs = 0;
  let perfWindowStartMs = 0;
  let perfFrameCount = 0;
  let smoothUpgradeStreak = 0;
  let qualityCooldownUntilMs = 0;

  function applyEffectiveQuality(nextTier: QualityTier, forceResize = false) {
    const tierChanged = nextTier !== qualityTier;
    qualityTier = nextTier;
    const cw = Math.max(container.clientWidth || width, 100);
    const ch = Math.max(container.clientHeight || height, 100);
    const nextDpr = getTargetPixelRatio(qualityTier, cw, ch);
    if (forceResize || Math.abs(renderer.getPixelRatio() - nextDpr) > 0.02) {
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(cw, ch, false);
    }
    const wantShadow =
      !isSoftwareGl &&
      (graphicsQualityPref === 'high' ? true : qualityTier === 'high' && !isMobileDevice);
    if (sunKeyLight.castShadow !== wantShadow || renderer.shadowMap.autoUpdate !== wantShadow) {
      sunKeyLight.castShadow = wantShadow;
      renderer.shadowMap.autoUpdate = wantShadow;
      if (wantShadow) renderer.shadowMap.needsUpdate = true;
    }
    if (tierChanged) {
      qualityCooldownUntilMs = performance.now() + 1600;
    }
  }

  function setDisplayQuality(resolution: ResolutionMode, graphics: GraphicsQuality) {
    const prevRes = resolutionModePref;
    const prevGfx = graphicsQualityPref;
    resolutionModePref = resolution;
    graphicsQualityPref = graphics;
    const nextTier: QualityTier =
      graphics === 'auto'
        ? prevGfx !== 'auto'
          ? isSoftwareGl
            ? 'smooth'
            : isMobileDevice
            ? 'balanced'
            : 'high'
          : qualityTier
        : simpleToTier(graphics);
    lastPerfSampleMs = 0;
    perfFrameCount = 0;
    smoothUpgradeStreak = 0;
    applyEffectiveQuality(nextTier, prevRes !== resolution || prevGfx !== graphics);
  }

  function getRenderInfo(): DisplayRenderInfo {
    const cw = Math.max(container.clientWidth || width, 100);
    const ch = Math.max(container.clientHeight || height, 100);
    const pr = renderer.getPixelRatio();
    return {
      cssWidth: Math.round(cw),
      cssHeight: Math.round(ch),
      renderWidth: Math.round(renderer.domElement.width),
      renderHeight: Math.round(renderer.domElement.height),
      pixelRatio: Number(pr.toFixed(2)),
      devicePixelRatio: Number((window.devicePixelRatio || 1).toFixed(2)),
      effectiveTier: tierToSimple(qualityTier),
      isMobile: isMobileDevice,
    };
  }

  function updateAdaptiveQuality() {
    if (isSoftwareGl || graphicsQualityPref !== 'auto' || document.hidden) return;
    const now = performance.now();
    if (now < qualityCooldownUntilMs) {
      lastPerfSampleMs = now;
      perfWindowStartMs = now;
      perfFrameCount = 0;
      return;
    }
    if (lastPerfSampleMs === 0) {
      lastPerfSampleMs = now;
      perfWindowStartMs = now;
      return;
    }
    const frameMs = now - lastPerfSampleMs;
    lastPerfSampleMs = now;
    if (frameMs > 250 || frameMs < 1) {
      perfWindowStartMs = now;
      perfFrameCount = 0;
      return;
    }
    perfFrameCount++;
    const elapsed = now - perfWindowStartMs;
    if (elapsed >= 900 && perfFrameCount >= 8) {
      const avgMs = elapsed / perfFrameCount;
      perfWindowStartMs = now;
      perfFrameCount = 0;
      if (avgMs > 22) {
        smoothUpgradeStreak = 0;
        if (qualityTier === 'high') applyEffectiveQuality('balanced');
        else if (qualityTier === 'balanced') applyEffectiveQuality('smooth');
      } else if (avgMs < 13.5) {
        smoothUpgradeStreak++;
        if (smoothUpgradeStreak >= 2) {
          smoothUpgradeStreak = 0;
          if (qualityTier === 'smooth') applyEffectiveQuality('balanced');
          else if (qualityTier === 'balanced' && !isMobileDevice) applyEffectiveQuality('high');
        }
      } else {
        smoothUpgradeStreak = 0;
      }
    }
  }

  function renderFrame(skipAdaptive = false) {
    if (!skipAdaptive) updateAdaptiveQuality();
    if (mirrorsActive && cockpitGroup.visible) {
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      const prevSkyPosX = skyDome.position.x;
      const prevSkyPosY = skyDome.position.y;
      const prevSkyPosZ = skyDome.position.z;

      renderer.shadowMap.autoUpdate = false;
      cockpitGroup.visible = false;

      if (qualityTier === 'high' || !prevMirrorsRendered) {
        skyDome.position.copy(centerMirrorCam.position);
        renderer.setRenderTarget(centerMirrorRt);
        renderer.render(scene, centerMirrorCam);

        skyDome.position.copy(leftMirrorCam.position);
        renderer.setRenderTarget(leftMirrorRt);
        renderer.render(scene, leftMirrorCam);

        skyDome.position.copy(rightMirrorCam.position);
        renderer.setRenderTarget(rightMirrorRt);
        renderer.render(scene, rightMirrorCam);
      } else {
        const shouldRender = qualityTier === 'balanced' || mirrorFrameCounter % 2 === 0;
        if (shouldRender) {
          const slot = (qualityTier === 'balanced' ? mirrorFrameCounter : Math.floor(mirrorFrameCounter / 2)) % 3;
          if (slot === 0) {
            skyDome.position.copy(centerMirrorCam.position);
            renderer.setRenderTarget(centerMirrorRt);
            renderer.render(scene, centerMirrorCam);
          } else if (slot === 1) {
            skyDome.position.copy(leftMirrorCam.position);
            renderer.setRenderTarget(leftMirrorRt);
            renderer.render(scene, leftMirrorCam);
          } else {
            skyDome.position.copy(rightMirrorCam.position);
            renderer.setRenderTarget(rightMirrorRt);
            renderer.render(scene, rightMirrorCam);
          }
        }
        mirrorFrameCounter++;
      }

      prevMirrorsRendered = true;
      renderer.setRenderTarget(null);
      skyDome.position.set(prevSkyPosX, prevSkyPosY, prevSkyPosZ);
      cockpitGroup.visible = true;
      renderer.shadowMap.autoUpdate = prevShadowAuto;
    } else {
      prevMirrorsRendered = false;
    }
    renderer.render(scene, camera);
  }

  function resize(newWidth: number, newHeight: number) {
    const w = Math.max(newWidth, 100);
    const h = Math.max(newHeight, 100);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(getTargetPixelRatio(qualityTier, w, h));
    renderer.setSize(w, h);
  }

  function afterDraw(cb: () => void): number {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      return window.setTimeout(cb, 80);
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        window.setTimeout(cb, 80);
      }
    };
    return window.setTimeout(poll, 5);
  }

  function dispose() {
    textures.dispose();
    roadZoneGeos.forEach((g) => g.dispose());
    deckGeo.dispose();
    leftCurbGeo.dispose();
    rightCurbGeo.dispose();
    leftRailGeo.dispose();
    rightRailGeo.dispose();
    pillarGeo.dispose();
    poleGeo.dispose();
    lampHeadGeo.dispose();
    bldgGeo.dispose();
    bldgCrownGeo.dispose();
    duneGeo.dispose();
    skyGeo.dispose();
    sunHaloGeo.dispose();
    sunGeo.dispose();
    terrainFloorGeo.dispose();
    gantryPillarGeo.dispose();
    bannerGeo.dispose();
    sideBoardPostGeo.dispose();
    sideBoardPanelGeo.dispose();
    portalPillarGeo.dispose();
    portalBannerGeo.dispose();
    roadFlagPoleGeo.dispose();
    roadFlagClothGeo.dispose();
    sparkGeo.dispose();
    obstacleBarrierGeo.dispose();
    obstacleRockGeo.dispose();
    obstacleBarrelGeo.dispose();
    obstacleTiresGeo.dispose();
    volantGeo.dispose();
    speedPadGeo.dispose();
    shieldGeo.dispose();
    coinGeo.dispose();
    nitroPadGeo.dispose();
    spectatorStandGeo.dispose();
    specLegGeo.dispose();
    specTorsoGeo.dispose();
    specHeadGeo.dispose();
    specCapGeo.dispose();
    specArmGeo.dispose();
    specFlagPoleGeo.dispose();
    specFlagClothGeo.dispose();
    specPlacardPostGeo.dispose();
    specPlacardGeo.dispose();
    ttOuterGeo.dispose();
    ttInnerGeo.dispose();
    ttTickGeo.dispose();

    roadMatAsphalt.dispose();
    roadMatDirt.dispose();
    roadMatLaterite.dispose();
    roadMatCoastal.dispose();
    concreteMat.dispose();
    curbMat.dispose();
    railMat.dispose();
    poleMat.dispose();
    lampHeadMat.dispose();
    bldgMat.dispose();
    bldgCrownMat.dispose();
    duneMat.dispose();
    skyMat.dispose();
    sunHaloMat.dispose();
    sunMat.dispose();
    terrainFloorMat.dispose();
    gantryMat.dispose();
    bannerMat.dispose();
    sideBoardFrameMat.dispose();
    billboardMats.forEach((m) => m.dispose());
    roadFlagMats.forEach((m) => m.dispose());
    sparkMat.dispose();
    obstacleBarrierMat.dispose();
    obstacleRockMat.dispose();
    obstacleBarrelMat.dispose();
    obstacleTiresMat.dispose();
    ttOuterMat.dispose();
    ttInnerMat.dispose();
    ttTickMat.dispose();
    cockpitDisposables.forEach((d) => d.dispose());
    volantMat.dispose();
    speedPadMat.dispose();
    shieldMat.dispose();
    coinMat.dispose();
    nitroPadMat.dispose();
    spikeBarGeo.dispose();
    spikeConeGeo.dispose();
    spikeTipGeo.dispose();
    spikeBarMat.dispose();
    spikeSteelMat.dispose();
    spikeTipMat.dispose();
    spectatorStandMat.dispose();
    specPantsMat.dispose();
    specSkinMats.forEach((m) => m.dispose());
    specJerseyMats.forEach((m) => m.dispose());
    racerFlagMatCache.forEach(({ tex, mat }) => {
      tex.dispose();
      mat.dispose();
    });
    racerPlacardCache.forEach(({ tex, mat }) => {
      tex.dispose();
      mat.dispose();
    });

    for (const rig of carRigs) {
      rig.dispose();
    }

    rainGeo.dispose();
    rainMat.dispose();
    weatherPtsGeo.dispose();
    weatherPtsMat.dispose();
    weatherParticleTex.dispose();
    neutralSkyTex.dispose();

    renderer.dispose();
  }

  function setPlayerCarColor(colorHex: number) {
    if (carRigs[0]) {
      carRigs[0].bodyMaterial.color.setHex(colorHex);
    }
  }

  let lastEquippedCharId: string | null = null;
  function applyPlayerCustomization(profile: PlayerProfile) {
    const rig = carRigs[0];
    if (!rig) return;
    const spec = getEquippedCarSpec(profile);
    lastEquippedCharId = profile.equippedCharacterId ?? null;
    rig.bodyMaterial.color.setHex(profile.carColorHex);
    rig.accentMaterial.color.setHex(profile.accentColorHex);
    cockpitHoodMat.color.setHex(profile.carColorHex);
    cockpitStripeMat.color.setHex(profile.accentColorHex);
    cockpitWheelStripeMat.color.setHex(profile.accentColorHex);
    rig.setRimStyle(profile.rimStyle);
    rig.setWingStyle(spec.wingStyle);
    rig.setBodyStyle(spec.bodyStyle);
    rig.setFlag(profile.flagId);
    rig.setCustomText(profile.customText, profile.customTextColor);
    rig.setDriverCharacter(garageShowcaseEnabled ? lastEquippedCharId : null);
  }

  function applyRemoteCustomization(racerIndex: number, appearance: OnlinePlayerAppearance) {
    const rig = carRigs[racerIndex];
    if (!rig) return;
    const spec = CAR_CATALOG.find((c) => c.id === appearance.carId) ?? CAR_CATALOG[0];
    rig.bodyMaterial.color.setHex(appearance.colorHex);
    rig.accentMaterial.color.setHex(appearance.accentHex);
    rig.setRimStyle(appearance.rimStyle);
    rig.setWingStyle(spec.wingStyle);
    rig.setBodyStyle(spec.bodyStyle);
    rig.setFlag(appearance.flagId);
    rig.setCustomText(appearance.customText || appearance.username, appearance.customTextColor);
  }

  function setGarageShowcase(enabled: boolean, yawRad: number, pitchRad = 0.24) {
    if (enabled && !garageShowcaseEnabled) {
      currentTurntableYaw = yawRad;
      currentTurntablePitch = Math.max(0.08, Math.min(0.65, pitchRad));
      snapGarageCam = true;
    }
    garageShowcaseEnabled = enabled;
    targetTurntableYaw = yawRad;
    targetTurntablePitch = Math.max(0.08, Math.min(0.65, pitchRad));
    if (carRigs[0]) {
      carRigs[0].setDriverCharacter(enabled ? lastEquippedCharId : null);
    }
  }

  function setCameraView(view: CameraView) {
    if (cameraViewMode !== view) {
      cameraViewMode = view;
      camInitialized = false;
    }
  }

  function setCameraShakeEnabled(enabled: boolean) {
    cameraShakeEnabled = enabled;
  }

  function setWeatherMode(mode: WeatherMode) {
    weatherModePref = mode;
    activeWeatherId = resolveActiveWeather(mode, currentTerrainRef.id, currentLevelRef);
    weatherSnapPending = true;
  }

  function getActiveWeatherId(): WeatherId {
    return activeWeatherId;
  }

  return {
    syncFromState,
    renderFrame,
    resize,
    setPlayerCarColor,
    applyPlayerCustomization,
    applyRemoteCustomization,
    setGarageShowcase,
    setCameraView,
    setCameraShakeEnabled,
    setDisplayQuality,
    setWeatherMode,
    getActiveWeatherId,
    getRenderInfo,
    dispose,
    isSoftwareGl,
    afterDraw,
  };
}
