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
import { createProceduralTextures, type ProceduralTextures } from './textures';
import { createSupercarMesh, type CarMeshRig } from './carMesh';
import { CAR_CATALOG, getEquippedCarSpec, getTerrainForLevel, type PlayerProfile } from './profile';
import type { RaceWorldState } from './raceEngine';
import type { OnlinePlayerAppearance } from '../shared/multiplayerTypes';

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

export interface SkywaySceneController {
  syncFromState: (state: RaceWorldState, dt: number, elapsedSec: number) => void;
  renderFrame: () => void;
  resize: (width: number, height: number) => void;
  setPlayerCarColor: (colorHex: number) => void;
  applyPlayerCustomization: (profile: PlayerProfile) => void;
  applyRemoteCustomization: (racerIndex: number, appearance: OnlinePlayerAppearance) => void;
  setGarageShowcase: (enabled: boolean, yawRad: number, pitchRad?: number) => void;
  setCameraShakeEnabled: (enabled: boolean) => void;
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
  const width = Math.max(container.clientWidth || 360, 100);
  const height = Math.max(container.clientHeight || 640, 100);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: isSoftwareGl,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc8785c);
  scene.fog = new THREE.FogExp2(0xd68462, 0.0021);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(64, width / height, 0.25, 950);

  const maxAnisotropy = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
  const textures: ProceduralTextures = createProceduralTextures(maxAnisotropy);

  // Sky Dome
  const skyGeo = new THREE.SphereGeometry(760, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: textures.skyMap,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Sun Disc
  const sunGeo = new THREE.CircleGeometry(46, 24);
  const sunMat = new THREE.MeshBasicMaterial({
    color: 0xffd580,
    fog: false,
    transparent: true,
    opacity: 0.9,
  });
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  scene.add(sunDisc);

  // 3-Point Warm/Cool Outdoor Twilight Lighting
  const hemiLight = new THREE.HemisphereLight(0x7ca7e8, 0x3b2a3e, 0.9);
  scene.add(hemiLight);

  const sunKeyLight = new THREE.DirectionalLight(0xffb478, 1.75);
  sunKeyLight.position.set(45, 75, -120);
  sunKeyLight.castShadow = !isSoftwareGl;
  sunKeyLight.shadow.mapSize.width = 1024;
  sunKeyLight.shadow.mapSize.height = 1024;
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

  const rimLight = new THREE.DirectionalLight(0x52c7ff, 0.85);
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
    emissiveIntensity: 0.95,
    roughness: 0.42,
    metalness: 0.55,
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

  // Flanking Metropolitan Glass Skyscrapers
  const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
  const bldgMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.buildingMap,
    emissive: 0xffffff,
    emissiveMap: textures.buildingEmissive,
    emissiveIntensity: 0.72,
    roughness: 0.32,
    metalness: 0.68,
  });

  const bldgCount = 360;
  const buildings = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
  const bldgPalette = [0x9ec5ff, 0xbfd7ff, 0xffd0b0, 0xa8e0ff, 0xd4c2ff];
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
  }
  buildings.instanceMatrix.needsUpdate = true;
  if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
  buildings.computeBoundingSphere();
  scene.add(buildings);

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
    const fx = _sample.x + _sample.rx * side * (ROAD_HALF_WIDTH + 1.35);
    const fy = _sample.y;
    const fz = _sample.z + _sample.rz * side * (ROAD_HALF_WIDTH + 1.35);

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

  // Rare "Volant" Winged Flight Pickup
  const volantGeo = new THREE.BoxGeometry(1.75, 0.24, 0.72);
  const volantMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0xfacc15,
    emissiveIntensity: 1.35,
    metalness: 0.85,
    roughness: 0.16,
  });
  const volantInstanced = new THREE.InstancedMesh(volantGeo, volantMat, 8);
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

  const bombCrateGeo = new THREE.OctahedronGeometry(0.58, 0);
  const bombCrateMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.95,
    metalness: 0.65,
    roughness: 0.25,
  });
  const bombCrateInstanced = new THREE.InstancedMesh(bombCrateGeo, bombCrateMat, ITEM_POOL_MAX);
  bombCrateInstanced.frustumCulled = false;
  scene.add(bombCrateInstanced);

  // Thrown Bomb Projectiles (12 pooled spheres: orange for player, crimson for rivals)
  const bombProjGeo = new THREE.SphereGeometry(0.45, 12, 10);
  const bombProjMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xff5500,
    emissiveIntensity: 1.6,
    metalness: 0.7,
    roughness: 0.2,
  });
  const rivalBombProjMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xef4444,
    emissiveIntensity: 1.9,
    metalness: 0.6,
    roughness: 0.2,
  });
  const bombMeshes: THREE.Mesh[] = Array.from({ length: 12 }, () => {
    const m = new THREE.Mesh(bombProjGeo, bombProjMat);
    m.visible = false;
    scene.add(m);
    return m;
  });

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

  function spawnSparkBurst(wx: number, wy: number, wz: number, count: number, colorHex: number) {
    for (let i = 0; i < count; i++) {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % PARTICLE_COUNT;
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
  let snapGarageCam = false;
  let targetTurntableYaw = 0.65;
  let currentTurntableYaw = 0.65;
  let targetTurntablePitch = 0.26;
  let currentTurntablePitch = 0.26;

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

  function syncFromState(state: RaceWorldState, dt: number, elapsedSec: number) {
    const player = state.racers[state.playerIndex];
    gantryGroup.visible = state.mode !== 'online';
    const terrain = getTerrainForLevel(state.level);
    if (terrain.index !== activeTerrainIdx) {
      activeTerrainIdx = terrain.index;
      scene.background = new THREE.Color(terrain.skyHex);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(terrain.fogHex);
      }
      sunMat.color.setHex(terrain.sunHex);
    }

    // 1. Place racers (hide rival cars during Garage 360° showroom)
    for (let i = 0; i < carRigs.length; i++) {
      const rig = carRigs[i];
      if (i >= state.racers.length || (garageShowcaseEnabled && i !== state.playerIndex)) {
        rig.root.visible = false;
        continue;
      }
      rig.root.visible = true;
      const r = state.racers[i];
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

      if (r.explodedTimer > 0) {
        const pulse = 0.55 + Math.sin(elapsedSec * 18) * 0.35;
        rig.bodyMaterial.emissive.setHex(0xff3300);
        rig.bodyMaterial.emissiveIntensity = pulse;
      } else if (r.hitFlashTimer > 0) {
        rig.bodyMaterial.emissive.setHex(0xffffff);
        rig.bodyMaterial.emissiveIntensity = 0.65;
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
      for (const flame of rig.nitroFlames) {
        flame.visible = showFlame;
        if (showFlame) {
          const pulse = 0.85 + Math.sin(elapsedSec * 45) * 0.25;
          flame.scale.set(1, pulse, 1);
        }
      }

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
      hideAllInstances(volantInstanced, 8);
      hideAllInstances(speedPadInstanced, ITEM_POOL_MAX);
      hideAllInstances(shieldInstanced, ITEM_POOL_MAX);
      hideAllInstances(coinInstanced, ITEM_POOL_MAX * 2);
      hideAllInstances(nitroPadInstanced, ITEM_POOL_MAX);
      hideAllInstances(bombCrateInstanced, ITEM_POOL_MAX);
      for (const m of bombMeshes) m.visible = false;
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
      let bombIdx = 0;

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
        } else if (item.kind === 'volant' && volantIdx < 8) {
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
        } else if (item.kind === 'bomb_crate' && bombIdx < ITEM_POOL_MAX) {
          _pos.set(ix, iy + 0.68 + Math.cos(elapsedSec * 3.5 + item.id) * 0.08, iz);
          _euler.set(elapsedSec * 2.2, elapsedSec * 2.8, 0);
          _quat.setFromEuler(_euler);
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          bombCrateInstanced.setMatrixAt(bombIdx++, _mat4);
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
      for (let i = volantIdx; i < 8; i++) volantInstanced.setMatrixAt(i, _mat4);
      for (let i = speedIdx; i < ITEM_POOL_MAX; i++) speedPadInstanced.setMatrixAt(i, _mat4);
      for (let i = shieldIdx; i < ITEM_POOL_MAX; i++) shieldInstanced.setMatrixAt(i, _mat4);
      for (let i = coinIdx; i < ITEM_POOL_MAX * 2; i++) coinInstanced.setMatrixAt(i, _mat4);
      for (let i = nitroIdx; i < ITEM_POOL_MAX; i++) nitroPadInstanced.setMatrixAt(i, _mat4);
      for (let i = bombIdx; i < ITEM_POOL_MAX; i++) bombCrateInstanced.setMatrixAt(i, _mat4);

      obstacleBarrierInst.instanceMatrix.needsUpdate = true;
      obstacleRockInst.instanceMatrix.needsUpdate = true;
      obstacleBarrelInst.instanceMatrix.needsUpdate = true;
      obstacleTiresInst.instanceMatrix.needsUpdate = true;
      volantInstanced.instanceMatrix.needsUpdate = true;
      speedPadInstanced.instanceMatrix.needsUpdate = true;
      shieldInstanced.instanceMatrix.needsUpdate = true;
      coinInstanced.instanceMatrix.needsUpdate = true;
      nitroPadInstanced.instanceMatrix.needsUpdate = true;
      bombCrateInstanced.instanceMatrix.needsUpdate = true;

      // Active Bomb Projectiles (Player & Rivals)
      for (let i = 0; i < bombMeshes.length; i++) {
        const b = state.bombs[i];
        const m = bombMeshes[i];
        if (!b || !b.active) {
          m.visible = false;
          continue;
        }
        m.material = b.ownerIsPlayer ? bombProjMat : rivalBombProjMat;
        m.visible = true;
        sampleTrackAt(b.s, _sample);
        m.position.set(
          _sample.x + _sample.rx * b.laneX,
          _sample.y + _sample.ry * b.laneX + 0.55,
          _sample.z + _sample.rz * b.laneX
        );
        m.rotation.x += dt * 14;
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
      } else if (ev.type === 'bomb_pickup') {
        spawnSparkBurst(ex, ey + 0.4, ez, 10, 0xf97316);
      } else if (ev.type === 'flight_start') {
        spawnSparkBurst(ex, ey + 0.8, ez, 20, 0x38bdf8);
      } else if (ev.type === 'respawn') {
        spawnSparkBurst(ex, ey + 0.5, ez, 14, 0x38bdf8);
      } else if (ev.type === 'explosion') {
        spawnSparkBurst(ex, ey + 0.5, ez, 28, 0xff4500);
      }
    }

    // Update pooled particles in-place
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
        continue;
      }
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
    sparkInstanced.instanceMatrix.needsUpdate = true;
    if (sparkInstanced.instanceColor) sparkInstanced.instanceColor.needsUpdate = true;

    // 4. Camera Rig (Garage 360 Turntable vs Title Pan vs Gameplay Chase Cam)
    sampleTrackAt(player.s, _camSample);
    sampleTrackAt(player.s + 26, _lookSample);

    if (garageShowcaseEnabled) {
      const damp = 1 - Math.exp(-12 * dt);
      currentTurntableYaw += (targetTurntableYaw - currentTurntableYaw) * damp;
      currentTurntablePitch += (targetTurntablePitch - currentTurntablePitch) * damp;

      const px = _camSample.x + _camSample.rx * player.laneX;
      const py = _camSample.y + _camSample.ry * player.laneX;
      const pz = _camSample.z + _camSample.rz * player.laneX;

      const orbitRadius = 9.4;
      const horizR = Math.cos(currentTurntablePitch) * orbitRadius;
      const localX = Math.sin(currentTurntableYaw) * horizR;
      const localZ = Math.cos(currentTurntableYaw) * horizR;
      const localY = Math.sin(currentTurntablePitch) * orbitRadius + 0.7;

      _targetPos.set(
        px + _camSample.rx * localX - _camSample.tx * localZ,
        py + localY,
        pz + _camSample.rz * localX - _camSample.tz * localZ
      );
      // Aim below car center so the car floats cleanly in the upper-middle area above the Garage dock
      _lookTarget.set(px, py - 0.85, pz);
      camera.fov = 56;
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
    } else {
      const chaseDist = state.isBoosting ? 7.8 : 7.0;
      const chaseHeight = (state.isBoosting ? 3.25 : 3.45) + player.altitudeY * 0.72;
      const camLane = player.laneX * 0.65;

      _targetPos.set(
        _camSample.x - _camSample.tx * chaseDist + _camSample.rx * camLane,
        _camSample.y + chaseHeight,
        _camSample.z - _camSample.tz * chaseDist + _camSample.rz * camLane
      );
      _lookTarget.set(
        _lookSample.x + _lookSample.rx * (player.laneX * 0.3),
        _lookSample.y + 1.55 + player.altitudeY * 0.65,
        _lookSample.z + _lookSample.rz * (player.laneX * 0.3)
      );

      const targetFov = player.flightTimer > 0 ? 78 : state.isBoosting ? 76 : state.isDrafting ? 69 : 64;
      const dampAlpha = 1 - Math.exp(-8 * dt);
      camera.fov += (targetFov - camera.fov) * dampAlpha;
      camera.updateProjectionMatrix();
    }

    if (!camInitialized || snapGarageCam) {
      camPosCurrent.copy(_targetPos);
      camLookCurrent.copy(_lookTarget);
      camInitialized = true;
      snapGarageCam = false;
    } else {
      const posDamp = 1 - Math.exp((garageShowcaseEnabled ? -16 : -10) * dt);
      const lookDamp = 1 - Math.exp((garageShowcaseEnabled ? -18 : -12) * dt);
      camPosCurrent.lerp(_targetPos, posDamp);
      camLookCurrent.lerp(_lookTarget, lookDamp);
    }

    camera.position.copy(camPosCurrent);
    camera.lookAt(camLookCurrent);

    if (cameraShakeEnabled && !garageShowcaseEnabled && state.cameraTrauma > 0.005) {
      const shake = state.cameraTrauma * state.cameraTrauma;
      camera.rotation.z += (Math.random() - 0.5) * 0.045 * shake;
      camera.rotation.x += (Math.random() - 0.5) * 0.03 * shake;
    }

    skyDome.position.copy(camera.position);
    sunDisc.position.set(
      camera.position.x + _camSample.tx * 580 + _camSample.rx * 25,
      camera.position.y + 42,
      camera.position.z + _camSample.tz * 580 + _camSample.rz * 25
    );
    sunDisc.lookAt(camera.position);

    sunKeyLight.position.set(_camSample.x + 35, _camSample.y + 62, _camSample.z - 80);
    sunKeyLight.target.position.set(_camSample.x, _camSample.y, _camSample.z - 15);
    sunKeyLight.target.updateMatrixWorld();
  }

  function renderFrame() {
    renderer.render(scene, camera);
  }

  function resize(newWidth: number, newHeight: number) {
    const w = Math.max(newWidth, 100);
    const h = Math.max(newHeight, 100);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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
    duneGeo.dispose();
    skyGeo.dispose();
    sunGeo.dispose();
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
    bombCrateGeo.dispose();
    bombProjGeo.dispose();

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
    duneMat.dispose();
    skyMat.dispose();
    sunMat.dispose();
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
    volantMat.dispose();
    speedPadMat.dispose();
    shieldMat.dispose();
    coinMat.dispose();
    nitroPadMat.dispose();
    bombCrateMat.dispose();
    bombProjMat.dispose();
    rivalBombProjMat.dispose();

    for (const rig of carRigs) {
      rig.dispose();
    }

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

  function setCameraShakeEnabled(enabled: boolean) {
    cameraShakeEnabled = enabled;
  }

  return {
    syncFromState,
    renderFrame,
    resize,
    setPlayerCarColor,
    applyPlayerCustomization,
    applyRemoteCustomization,
    setGarageShowcase,
    setCameraShakeEnabled,
    dispose,
    isSoftwareGl,
    afterDraw,
  };
}
