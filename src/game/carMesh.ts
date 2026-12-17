import * as THREE from 'three';
import { getFlagSpec, type CarBodyStyle, type CarModelSpec, type RimStyle } from './profile';

export interface CarMeshRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  frontWheels: THREE.Group[];
  allWheels: THREE.Group[];
  nitroFlames: THREE.Mesh[];
  bodyMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  rimMaterial: THREE.MeshStandardMaterial;
  setCustomText: (text: string, colorCss: string) => void;
  setRimStyle: (style: RimStyle) => void;
  setWingStyle: (style: CarModelSpec['wingStyle']) => void;
  setBodyStyle: (style: CarBodyStyle) => void;
  setFlag: (flagId: string) => void;
  animateEffects: (elapsedSec: number, shieldActive: boolean) => void;
  dispose: () => void;
}

let sharedGeos: {
  hull: THREE.BufferGeometry;
  fenderFlare: THREE.BufferGeometry;
  canopy: THREE.BufferGeometry;
  wing: THREE.BufferGeometry;
  wingUpper: THREE.BufferGeometry;
  rearFascia: THREE.BufferGeometry;
  diffuser: THREE.BufferGeometry;
  tire: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  taillightWing: THREE.BufferGeometry;
  taillightCenter: THREE.BufferGeometry;
  headlight: THREE.BufferGeometry;
  flame: THREE.BufferGeometry;
  shadowPlane: THREE.BufferGeometry;
  stripe: THREE.BufferGeometry;
  hoodDecal: THREE.BufferGeometry;
  roofDecal: THREE.BufferGeometry;
  sideDecal: THREE.BufferGeometry;
  mirror: THREE.BufferGeometry;
  exhaust: THREE.BufferGeometry;
  splitter: THREE.BufferGeometry;
  skirt: THREE.BufferGeometry;
  hoodBulge: THREE.BufferGeometry;
  roofScoop: THREE.BufferGeometry;
  flagPole: THREE.BufferGeometry;
  flagCloth: THREE.BufferGeometry;
  shieldDome: THREE.BufferGeometry;
} | null = null;

function ensureSharedGeometries() {
  if (sharedGeos) return sharedGeos;

  const hullShape = new THREE.Shape();
  hullShape.moveTo(-2.16, 0.24);
  hullShape.lineTo(-2.06, 0.45);
  hullShape.lineTo(-1.15, 0.65);
  hullShape.lineTo(-0.32, 0.69);
  hullShape.lineTo(1.25, 0.76);
  hullShape.lineTo(2.06, 0.73);
  hullShape.lineTo(2.14, 0.36);
  hullShape.lineTo(1.86, 0.22);
  hullShape.lineTo(-1.86, 0.22);
  hullShape.closePath();

  const hull = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.82,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 3,
    steps: 1,
  });
  hull.center();
  hull.rotateY(-Math.PI / 2);
  hull.computeVertexNormals();

  const fenderFlare = new THREE.BoxGeometry(2.06, 0.34, 1.38);

  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-1.08, 0.0);
  canopyShape.lineTo(-0.34, 0.36);
  canopyShape.lineTo(0.42, 0.37);
  canopyShape.lineTo(1.62, 0.04);
  canopyShape.lineTo(1.62, 0.0);
  canopyShape.closePath();

  const canopy = new THREE.ExtrudeGeometry(canopyShape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  canopy.center();
  canopy.rotateY(Math.PI / 2);
  canopy.computeVertexNormals();

  const wing = new THREE.BoxGeometry(1.92, 0.05, 0.32);
  const wingUpper = new THREE.BoxGeometry(1.76, 0.04, 0.24);
  const rearFascia = new THREE.BoxGeometry(1.78, 0.3, 0.14);
  const diffuser = new THREE.BoxGeometry(1.58, 0.18, 0.18);

  const tire = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 22);
  tire.rotateZ(Math.PI / 2);

  const rim = new THREE.CylinderGeometry(0.23, 0.23, 0.3, 12);
  rim.rotateZ(Math.PI / 2);

  const taillightWing = new THREE.BoxGeometry(0.56, 0.075, 0.06);
  const taillightCenter = new THREE.BoxGeometry(0.66, 0.032, 0.05);
  const headlight = new THREE.BoxGeometry(0.44, 0.07, 0.08);

  const flame = new THREE.ConeGeometry(0.14, 0.95, 10);
  flame.rotateX(Math.PI / 2);

  const shadowPlane = new THREE.PlaneGeometry(2.6, 5.0);
  shadowPlane.rotateX(-Math.PI / 2);

  const stripe = new THREE.BoxGeometry(0.32, 0.02, 1.45);

  const hoodDecal = new THREE.PlaneGeometry(1.22, 0.44);
  hoodDecal.rotateX(-Math.PI / 2);

  const roofDecal = new THREE.PlaneGeometry(1.04, 0.36);
  roofDecal.rotateX(-Math.PI / 2);

  const sideDecal = new THREE.PlaneGeometry(1.28, 0.32);

  const mirror = new THREE.BoxGeometry(0.22, 0.08, 0.13);

  const exhaust = new THREE.CylinderGeometry(0.065, 0.075, 0.24, 10);
  exhaust.rotateX(Math.PI / 2);

  const splitter = new THREE.BoxGeometry(1.94, 0.06, 0.36);
  const skirt = new THREE.BoxGeometry(0.12, 0.1, 2.08);
  const hoodBulge = new THREE.BoxGeometry(0.62, 0.1, 0.92);
  const roofScoop = new THREE.BoxGeometry(0.34, 0.16, 0.62);

  const flagPole = new THREE.CylinderGeometry(0.022, 0.028, 0.95, 8);
  const flagCloth = new THREE.PlaneGeometry(0.62, 0.38);
  // Pivot flag cloth on the front edge so it trails rearward (+Z)
  flagCloth.rotateY(Math.PI / 2);
  flagCloth.translate(0, 0, 0.31);

  const shieldDome = new THREE.IcosahedronGeometry(2.62, 1);

  sharedGeos = {
    hull,
    fenderFlare,
    canopy,
    wing,
    wingUpper,
    rearFascia,
    diffuser,
    tire,
    rim,
    taillightWing,
    taillightCenter,
    headlight,
    flame,
    shadowPlane,
    stripe,
    hoodDecal,
    roofDecal,
    sideDecal,
    mirror,
    exhaust,
    splitter,
    skirt,
    hoodBulge,
    roofScoop,
    flagPole,
    flagCloth,
    shieldDome,
  };
  return sharedGeos;
}

function drawFlagCanvas(ctx: CanvasRenderingContext2D, flagId: string, w: number, h: number) {
  const spec = getFlagSpec(flagId);
  ctx.clearRect(0, 0, w, h);

  if (spec.layout === 'checkered') {
    const cols = 8;
    const rows = 5;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
        ctx.fillRect(c * cw, r * ch, cw + 1, ch + 1);
      }
    }
    ctx.fillStyle = '#dc1e3a';
    ctx.fillRect(0, 0, 10, h);
  } else if (spec.layout === 'vertical') {
    const sw = w / 3;
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, sw + 1, h);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(sw, 0, sw + 1, h);
    ctx.fillStyle = spec.colors[2];
    ctx.fillRect(sw * 2, 0, sw + 1, h);
    if (spec.id === 'sn') {
      ctx.fillStyle = '#00853f';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (spec.layout === 'horizontal') {
    const sh = h / 3;
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, w, sh + 1);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(0, sh, w, sh + 1);
    ctx.fillStyle = spec.colors[2];
    ctx.fillRect(0, sh * 2, w, sh + 1);
  } else if (spec.layout === 'circle') {
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = spec.colors[1];
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // diamond (Brazil)
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = spec.colors[1];
    ctx.beginPath();
    ctx.moveTo(w / 2, 8);
    ctx.lineTo(w - 10, h / 2);
    ctx.lineTo(w / 2, h - 8);
    ctx.lineTo(10, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = spec.colors[2];
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
}

export function createSupercarMesh(options: {
  bodyColor: number;
  accentColor: number;
  isPlayer: boolean;
  flagId?: string;
  contactShadowMap: THREE.Texture;
  maxAnisotropy?: number;
}): CarMeshRig {
  const geos = ensureSharedGeometries();
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const disposables: THREE.Material[] = [];

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: options.bodyColor,
    metalness: 0.68,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });
  disposables.push(bodyMaterial);

  const hullMesh = new THREE.Mesh(geos.hull, bodyMaterial);
  hullMesh.position.set(0, 0.48, 0);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  chassisGroup.add(hullMesh);

  const flareMesh = new THREE.Mesh(geos.fenderFlare, bodyMaterial);
  flareMesh.position.set(0, 0.46, 1.15);
  flareMesh.castShadow = true;
  chassisGroup.add(flareMesh);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x0b111e,
    metalness: 0.25,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  disposables.push(glassMaterial);

  const canopyMesh = new THREE.Mesh(geos.canopy, glassMaterial);
  canopyMesh.position.set(0, 0.89, 0.14);
  canopyMesh.castShadow = true;
  chassisGroup.add(canopyMesh);

  const carbonMaterial = new THREE.MeshStandardMaterial({
    color: 0x12151e,
    metalness: 0.28,
    roughness: 0.72,
  });
  disposables.push(carbonMaterial);

  const rearFasciaMesh = new THREE.Mesh(geos.rearFascia, carbonMaterial);
  rearFasciaMesh.position.set(0, 0.52, 2.18);
  chassisGroup.add(rearFasciaMesh);

  const diffuserMesh = new THREE.Mesh(geos.diffuser, carbonMaterial);
  diffuserMesh.position.set(0, 0.3, 2.17);
  chassisGroup.add(diffuserMesh);

  // Brand Body Style Aero Trim Parts
  const splitterMesh = new THREE.Mesh(geos.splitter, carbonMaterial);
  splitterMesh.position.set(0, 0.22, -2.1);
  chassisGroup.add(splitterMesh);

  const skirtL = new THREE.Mesh(geos.skirt, carbonMaterial);
  skirtL.position.set(-0.98, 0.22, 0.0);
  const skirtR = new THREE.Mesh(geos.skirt, carbonMaterial);
  skirtR.position.set(0.98, 0.22, 0.0);
  chassisGroup.add(skirtL, skirtR);

  const hoodBulgeMesh = new THREE.Mesh(geos.hoodBulge, carbonMaterial);
  hoodBulgeMesh.position.set(0, 0.67, -1.22);
  hoodBulgeMesh.rotation.x = 0.2;
  hoodBulgeMesh.visible = false;
  chassisGroup.add(hoodBulgeMesh);

  const roofScoopMesh = new THREE.Mesh(geos.roofScoop, bodyMaterial);
  roofScoopMesh.position.set(0, 1.15, 0.24);
  roofScoopMesh.visible = false;
  chassisGroup.add(roofScoopMesh);

  // Rear Spoiler Wing + Optional Bi-Plane / Proto Upper Blade
  const wingMesh = new THREE.Mesh(geos.wing, carbonMaterial);
  wingMesh.position.set(0, 1.01, 1.94);
  wingMesh.rotation.x = 0.07;
  wingMesh.castShadow = true;
  chassisGroup.add(wingMesh);

  const wingUpperMesh = new THREE.Mesh(geos.wingUpper, bodyMaterial);
  wingUpperMesh.position.set(0, 1.14, 1.97);
  wingUpperMesh.rotation.x = 0.08;
  wingUpperMesh.visible = false;
  chassisGroup.add(wingUpperMesh);

  const strutGeo = new THREE.BoxGeometry(0.06, 0.24, 0.15);
  const strutL = new THREE.Mesh(strutGeo, carbonMaterial);
  strutL.position.set(-0.54, 0.88, 1.94);
  const strutR = new THREE.Mesh(strutGeo, carbonMaterial);
  strutR.position.set(0.54, 0.88, 1.94);
  chassisGroup.add(strutL, strutR);

  // Side Mirrors
  const mirrorL = new THREE.Mesh(geos.mirror, bodyMaterial);
  mirrorL.position.set(-1.0, 0.79, -0.42);
  const mirrorR = new THREE.Mesh(geos.mirror, bodyMaterial);
  mirrorR.position.set(1.0, 0.79, -0.42);
  chassisGroup.add(mirrorL, mirrorR);

  // Racing Livery Stripe
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: options.accentColor,
    metalness: 0.35,
    roughness: 0.35,
  });
  disposables.push(accentMaterial);

  const stripeMesh = new THREE.Mesh(geos.stripe, accentMaterial);
  stripeMesh.position.set(0, 0.815, 1.32);
  chassisGroup.add(stripeMesh);

  // Custom Text Livery Decal CanvasTexture
  const decalCanvas = document.createElement('canvas');
  decalCanvas.width = 512;
  decalCanvas.height = 192;
  const decalCtx = decalCanvas.getContext('2d');
  const decalTex = new THREE.CanvasTexture(decalCanvas);
  decalTex.colorSpace = THREE.SRGBColorSpace;
  if (options.maxAnisotropy) decalTex.anisotropy = options.maxAnisotropy;

  const decalMat = new THREE.MeshBasicMaterial({
    map: decalTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  disposables.push(decalMat);

  const hoodDecalMesh = new THREE.Mesh(geos.hoodDecal, decalMat);
  hoodDecalMesh.position.set(0, 0.65, -1.52);
  hoodDecalMesh.rotation.order = 'YXZ';
  hoodDecalMesh.rotation.set(0.21, Math.PI, 0);
  hoodDecalMesh.visible = false;
  chassisGroup.add(hoodDecalMesh);

  const roofDecalMesh = new THREE.Mesh(geos.roofDecal, decalMat);
  roofDecalMesh.position.set(0, 1.135, 0.08);
  roofDecalMesh.rotation.y = Math.PI;
  roofDecalMesh.visible = false;
  chassisGroup.add(roofDecalMesh);

  const leftSideDecalMesh = new THREE.Mesh(geos.sideDecal, decalMat);
  leftSideDecalMesh.position.set(-1.02, 0.49, -0.22);
  leftSideDecalMesh.rotation.y = -Math.PI / 2;
  leftSideDecalMesh.visible = false;
  chassisGroup.add(leftSideDecalMesh);

  const rightSideDecalMesh = new THREE.Mesh(geos.sideDecal, decalMat);
  rightSideDecalMesh.position.set(1.02, 0.49, -0.22);
  rightSideDecalMesh.rotation.y = Math.PI / 2;
  rightSideDecalMesh.visible = false;
  chassisGroup.add(rightSideDecalMesh);

  // LED Headlights & Taillights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xbae6fd,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  disposables.push(headMat);
  const headLeft = new THREE.Mesh(geos.headlight, headMat);
  headLeft.position.set(-0.62, 0.46, -2.13);
  const headRight = new THREE.Mesh(geos.headlight, headMat);
  headRight.position.set(0.62, 0.46, -2.13);
  chassisGroup.add(headLeft, headRight);

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2b45,
    emissive: 0xff1633,
    emissiveIntensity: options.isPlayer ? 3.2 : 2.4,
    roughness: 0.15,
  });
  disposables.push(tailMat);

  const tailLeft = new THREE.Mesh(geos.taillightWing, tailMat);
  tailLeft.position.set(-0.58, 0.6, 2.25);
  tailLeft.rotation.z = 0.06;
  const tailRight = new THREE.Mesh(geos.taillightWing, tailMat);
  tailRight.position.set(0.58, 0.6, 2.25);
  tailRight.rotation.z = -0.06;
  const tailCenter = new THREE.Mesh(geos.taillightCenter, tailMat);
  tailCenter.position.set(0, 0.59, 2.25);
  chassisGroup.add(tailLeft, tailRight, tailCenter);

  // Exhaust & Nitro Flames
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.92,
    roughness: 0.16,
  });
  disposables.push(chromeMat);

  // Rear Car Racing Flag on Sleek Mast
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128;
  flagCanvas.height = 80;
  const flagCtx = flagCanvas.getContext('2d');
  if (flagCtx) {
    drawFlagCanvas(flagCtx, options.flagId ?? 'racing', flagCanvas.width, flagCanvas.height);
  }
  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  if (options.maxAnisotropy) flagTex.anisotropy = options.maxAnisotropy;

  const flagMat = new THREE.MeshBasicMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
  });
  disposables.push(flagMat);

  const flagPoleMesh = new THREE.Mesh(geos.flagPole, chromeMat);
  flagPoleMesh.position.set(-0.74, 1.25, 1.72);
  chassisGroup.add(flagPoleMesh);

  const flagClothMesh = new THREE.Mesh(geos.flagCloth, flagMat);
  flagClothMesh.position.set(-0.74, 1.52, 1.72);
  chassisGroup.add(flagClothMesh);

  // Protective Shield Energy Bubble (active when shield pickup is active)
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    wireframe: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  disposables.push(shieldMat);
  const shieldMesh = new THREE.Mesh(geos.shieldDome, shieldMat);
  shieldMesh.position.set(0, 0.7, 0);
  shieldMesh.scale.set(0.6, 0.42, 1.04);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  disposables.push(flameMat);

  const nitroFlames: THREE.Mesh[] = [];
  for (const ex of [-0.46, 0.46]) {
    const pipe = new THREE.Mesh(geos.exhaust, chromeMat);
    pipe.position.set(ex, 0.31, 2.22);
    chassisGroup.add(pipe);

    const flameMesh = new THREE.Mesh(geos.flame, flameMat);
    flameMesh.position.set(ex, 0.31, 2.75);
    flameMesh.visible = false;
    chassisGroup.add(flameMesh);
    nitroFlames.push(flameMesh);
  }

  // Wheels
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.22,
  });
  disposables.push(tireMat, rimMaterial);

  const wheelCoords: Array<[number, number, number, boolean]> = [
    [-0.96, 0.36, -1.36, true],
    [0.96, 0.36, -1.36, true],
    [-1.0, 0.36, 1.36, false],
    [1.0, 0.36, 1.36, false],
  ];

  const frontWheels: THREE.Group[] = [];
  const allWheels: THREE.Group[] = [];

  for (const [wx, wy, wz, isFront] of wheelCoords) {
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wx, wy, wz);

    const tireMesh = new THREE.Mesh(geos.tire, tireMat);
    tireMesh.castShadow = true;
    const rimMesh = new THREE.Mesh(geos.rim, rimMaterial);
    wheelPivot.add(tireMesh, rimMesh);

    root.add(wheelPivot);
    allWheels.push(wheelPivot);
    if (isFront) frontWheels.push(wheelPivot);
  }

  // Grounded Contact Shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: options.contactShadowMap,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  disposables.push(shadowMat);
  const shadowMesh = new THREE.Mesh(geos.shadowPlane, shadowMat);
  shadowMesh.position.set(0, 0.025, 0);
  root.add(shadowMesh);

  function setCustomText(text: string, colorCss: string) {
    const trimmed = text.trim();
    if (!trimmed || !decalCtx) {
      hoodDecalMesh.visible = false;
      roofDecalMesh.visible = false;
      leftSideDecalMesh.visible = false;
      rightSideDecalMesh.visible = false;
      return;
    }
    decalCtx.clearRect(0, 0, decalCanvas.width, decalCanvas.height);

    decalCtx.fillStyle = 'rgba(8, 12, 22, 0.72)';
    decalCtx.fillRect(24, 34, decalCanvas.width - 48, decalCanvas.height - 68);
    decalCtx.strokeStyle = colorCss;
    decalCtx.lineWidth = 5;
    decalCtx.strokeRect(24, 34, decalCanvas.width - 48, decalCanvas.height - 68);

    decalCtx.fillStyle = colorCss;
    decalCtx.font = 'italic 900 58px sans-serif';
    decalCtx.textAlign = 'center';
    decalCtx.textBaseline = 'middle';
    decalCtx.fillText(trimmed.slice(0, 12), decalCanvas.width / 2, decalCanvas.height / 2 + 2);

    decalTex.needsUpdate = true;
    hoodDecalMesh.visible = true;
    roofDecalMesh.visible = true;
    leftSideDecalMesh.visible = true;
    rightSideDecalMesh.visible = true;
  }

  function setRimStyle(style: RimStyle) {
    if (style === 'matte') {
      rimMaterial.color.setHex(0x1e293b);
      rimMaterial.metalness = 0.35;
      rimMaterial.roughness = 0.65;
    } else if (style === 'gold') {
      rimMaterial.color.setHex(0xfbbf24);
      rimMaterial.metalness = 0.92;
      rimMaterial.roughness = 0.18;
    } else if (style === 'cyan') {
      rimMaterial.color.setHex(0x38bdf8);
      rimMaterial.metalness = 0.82;
      rimMaterial.roughness = 0.2;
    } else {
      rimMaterial.color.setHex(0xdbe2ea);
      rimMaterial.metalness = 0.9;
      rimMaterial.roughness = 0.18;
    }
  }

  function setWingStyle(style: CarModelSpec['wingStyle']) {
    if (style === 'ducktail') {
      wingMesh.position.set(0, 0.86, 2.02);
      wingMesh.rotation.x = 0.32;
      strutL.visible = false;
      strutR.visible = false;
      wingUpperMesh.visible = false;
    } else if (style === 'twin') {
      wingMesh.position.set(0, 0.98, 1.94);
      wingMesh.rotation.x = 0.06;
      strutL.visible = true;
      strutR.visible = true;
      wingUpperMesh.visible = true;
    } else if (style === 'proto') {
      wingMesh.position.set(0, 1.05, 1.95);
      wingMesh.rotation.x = 0.08;
      strutL.visible = true;
      strutR.visible = true;
      wingUpperMesh.visible = true;
      wingUpperMesh.position.set(0, 1.18, 1.98);
    } else {
      wingMesh.position.set(0, 1.01, 1.94);
      wingMesh.rotation.x = 0.07;
      strutL.visible = true;
      strutR.visible = true;
      wingUpperMesh.visible = false;
    }
  }

  function setBodyStyle(style: CarBodyStyle) {
    if (style === 'muscle') {
      splitterMesh.scale.set(0.95, 1.2, 0.85);
      hoodBulgeMesh.visible = true;
      roofScoopMesh.visible = false;
      skirtL.visible = true;
      skirtR.visible = true;
      flareMesh.scale.set(1.06, 1.12, 1.05);
    } else if (style === 'gt_aero') {
      splitterMesh.scale.set(1.04, 1.0, 1.15);
      hoodBulgeMesh.visible = false;
      roofScoopMesh.visible = true;
      skirtL.visible = true;
      skirtR.visible = true;
      flareMesh.scale.set(1.02, 1.0, 1.0);
    } else if (style === 'hyper') {
      splitterMesh.scale.set(1.08, 0.9, 1.35);
      hoodBulgeMesh.visible = true;
      roofScoopMesh.visible = true;
      skirtL.visible = true;
      skirtR.visible = true;
      flareMesh.scale.set(1.05, 1.0, 1.08);
    } else if (style === 'prototype') {
      splitterMesh.scale.set(1.12, 0.9, 1.45);
      hoodBulgeMesh.visible = false;
      roofScoopMesh.visible = true;
      skirtL.visible = true;
      skirtR.visible = true;
      flareMesh.scale.set(1.08, 1.08, 1.12);
    } else {
      splitterMesh.scale.set(0.95, 0.9, 0.95);
      hoodBulgeMesh.visible = false;
      roofScoopMesh.visible = false;
      skirtL.visible = false;
      skirtR.visible = false;
      flareMesh.scale.set(1.0, 1.0, 1.0);
    }
  }

  function setFlag(flagId: string) {
    if (!flagCtx) return;
    drawFlagCanvas(flagCtx, flagId, flagCanvas.width, flagCanvas.height);
    flagTex.needsUpdate = true;
  }

  const flagPhase = options.isPlayer ? 0 : Math.random() * Math.PI * 2;
  function animateEffects(elapsedSec: number, shieldActive: boolean) {
    flagClothMesh.rotation.y = 0.48 + Math.sin(elapsedSec * 7.5 + flagPhase) * 0.2;
    flagClothMesh.rotation.z = Math.cos(elapsedSec * 5.2 + flagPhase) * 0.06;

    shieldMesh.visible = shieldActive;
    if (shieldActive) {
      shieldMesh.rotation.y = elapsedSec * 1.4;
      const pulse = 1 + Math.sin(elapsedSec * 8) * 0.025;
      shieldMesh.scale.set(0.6 * pulse, 0.42 * pulse, 1.04 * pulse);
    }
  }

  return {
    root,
    chassisGroup,
    frontWheels,
    allWheels,
    nitroFlames,
    bodyMaterial,
    accentMaterial,
    rimMaterial,
    setCustomText,
    setRimStyle,
    setWingStyle,
    setBodyStyle,
    setFlag,
    animateEffects,
    dispose: () => {
      strutGeo.dispose();
      decalTex.dispose();
      flagTex.dispose();
      disposables.forEach((m) => m.dispose());
    },
  };
}
