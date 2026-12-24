import * as THREE from 'three';
import {
  getCharacterSpec,
  type CarBodyStyle,
  type CarModelSpec,
  type RimStyle,
} from './profile';
import { drawFlagArtwork } from './textures';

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
  setDriverCharacter: (characterId: string | null) => void;
  animateEffects: (elapsedSec: number, shieldActive: boolean, flying?: boolean) => void;
  animateNitro: (elapsedSec: number, active: boolean, intensity?: number) => void;
  dispose: () => void;
}

let sharedGeos: {
  hull: THREE.BufferGeometry;
  fenderFlare: THREE.BufferGeometry;
  canopy: THREE.BufferGeometry;
  wing: THREE.BufferGeometry;
  wingUpper: THREE.BufferGeometry;
  flightWing: THREE.BufferGeometry;
  rearFascia: THREE.BufferGeometry;
  diffuser: THREE.BufferGeometry;
  tire: THREE.BufferGeometry;
  rimBarrel: THREE.BufferGeometry;
  rimRing: THREE.BufferGeometry;
  rimSpoke: THREE.BufferGeometry;
  rimHub: THREE.BufferGeometry;
  caliper: THREE.BufferGeometry;
  taillightWing: THREE.BufferGeometry;
  taillightCenter: THREE.BufferGeometry;
  rainLight: THREE.BufferGeometry;
  headlight: THREE.BufferGeometry;
  drlStrip: THREE.BufferGeometry;
  frontGrille: THREE.BufferGeometry;
  splitterAccent: THREE.BufferGeometry;
  canard: THREE.BufferGeometry;
  sideVent: THREE.BufferGeometry;
  sideAccent: THREE.BufferGeometry;
  diffuserFin: THREE.BufferGeometry;
  roofFin: THREE.BufferGeometry;
  flame: THREE.BufferGeometry;
  shadowPlane: THREE.BufferGeometry;
  stripe: THREE.BufferGeometry;
  hoodDecal: THREE.BufferGeometry;
  roofDecal: THREE.BufferGeometry;
  sideDecal: THREE.BufferGeometry;
  rearPlateDecal: THREE.BufferGeometry;
  wingDecal: THREE.BufferGeometry;
  mirror: THREE.BufferGeometry;
  exhaust: THREE.BufferGeometry;
  splitter: THREE.BufferGeometry;
  skirt: THREE.BufferGeometry;
  hoodBulge: THREE.BufferGeometry;
  roofScoop: THREE.BufferGeometry;
  flagPole: THREE.BufferGeometry;
  flagCloth: THREE.BufferGeometry;
  shieldDome: THREE.BufferGeometry;
  drvTorso: THREE.BufferGeometry;
  drvHead: THREE.BufferGeometry;
  drvHair: THREE.BufferGeometry;
  drvLeg: THREE.BufferGeometry;
  drvArm: THREE.BufferGeometry;
  drvShoe: THREE.BufferGeometry;
  drvPack: THREE.BufferGeometry;
  drvGlasses: THREE.BufferGeometry;
  drvChain: THREE.BufferGeometry;
  drvHeadset: THREE.BufferGeometry;
  drvWatch: THREE.BufferGeometry;
  drvHelmet: THREE.BufferGeometry;
  louver: THREE.BufferGeometry;
  luxTrim: THREE.BufferGeometry;
  flameCore: THREE.BufferGeometry;
  flameOuter: THREE.BufferGeometry;
  nitroRing: THREE.BufferGeometry;
  underglow: THREE.BufferGeometry;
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
  const flightWing = new THREE.BoxGeometry(1.65, 0.06, 0.78);
  const rearFascia = new THREE.BoxGeometry(1.78, 0.3, 0.14);
  const diffuser = new THREE.BoxGeometry(1.58, 0.18, 0.18);

  const tire = new THREE.CylinderGeometry(0.365, 0.365, 0.29, 24);
  tire.rotateZ(Math.PI / 2);

  const rimBarrel = new THREE.CylinderGeometry(0.235, 0.235, 0.25, 16);
  rimBarrel.rotateZ(Math.PI / 2);

  const rimRing = new THREE.TorusGeometry(0.23, 0.024, 8, 22);
  rimRing.rotateY(Math.PI / 2);

  const rimSpoke = new THREE.BoxGeometry(0.032, 0.21, 0.044);

  const rimHub = new THREE.CylinderGeometry(0.064, 0.064, 0.06, 12);
  rimHub.rotateZ(Math.PI / 2);

  const caliper = new THREE.BoxGeometry(0.07, 0.14, 0.11);

  const taillightWing = new THREE.BoxGeometry(0.58, 0.068, 0.06);
  const taillightCenter = new THREE.BoxGeometry(0.72, 0.032, 0.055);
  const rainLight = new THREE.BoxGeometry(0.14, 0.045, 0.05);
  const headlight = new THREE.BoxGeometry(0.38, 0.062, 0.08);
  const drlStrip = new THREE.BoxGeometry(0.42, 0.024, 0.085);

  const frontGrille = new THREE.BoxGeometry(1.18, 0.16, 0.09);
  const splitterAccent = new THREE.BoxGeometry(1.88, 0.026, 0.12);
  const canard = new THREE.BoxGeometry(0.16, 0.036, 0.22);
  const sideVent = new THREE.BoxGeometry(0.08, 0.21, 0.54);
  const sideAccent = new THREE.BoxGeometry(0.05, 0.038, 1.85);
  const diffuserFin = new THREE.BoxGeometry(0.042, 0.18, 0.22);
  const roofFin = new THREE.BoxGeometry(0.045, 0.17, 0.68);

  const flame = new THREE.ConeGeometry(0.14, 0.95, 10);
  flame.rotateX(Math.PI / 2);

  const shadowPlane = new THREE.PlaneGeometry(2.6, 5.0);
  shadowPlane.rotateX(-Math.PI / 2);

  const stripe = new THREE.BoxGeometry(0.32, 0.02, 1.45);

  const hoodDecal = new THREE.PlaneGeometry(1.24, 0.44);
  hoodDecal.rotateX(-Math.PI / 2);

  const roofDecal = new THREE.PlaneGeometry(1.16, 0.4);
  roofDecal.rotateX(-Math.PI / 2);

  const sideDecal = new THREE.PlaneGeometry(1.28, 0.32);
  const rearPlateDecal = new THREE.PlaneGeometry(1.12, 0.23);
  const wingDecal = new THREE.PlaneGeometry(1.66, 0.3);

  const mirror = new THREE.BoxGeometry(0.22, 0.08, 0.13);

  const exhaust = new THREE.CylinderGeometry(0.065, 0.075, 0.24, 10);
  exhaust.rotateX(Math.PI / 2);

  const splitter = new THREE.BoxGeometry(1.94, 0.06, 0.36);
  const skirt = new THREE.BoxGeometry(0.12, 0.1, 2.08);
  const hoodBulge = new THREE.BoxGeometry(0.62, 0.1, 0.92);
  const roofScoop = new THREE.BoxGeometry(0.34, 0.16, 0.62);

  const flagPole = new THREE.CylinderGeometry(0.025, 0.032, 1.1, 8);
  const flagCloth = new THREE.PlaneGeometry(0.84, 0.52);
  flagCloth.rotateY(Math.PI / 2);
  flagCloth.translate(0, 0, 0.42);

  const shieldDome = new THREE.IcosahedronGeometry(2.62, 1);

  // Stylized 3D Driver geometries (stands at height ~1.72m beside the car in garage showcase)
  const drvTorso = new THREE.BoxGeometry(0.46, 0.58, 0.26);
  const drvHead = new THREE.SphereGeometry(0.17, 14, 12);
  const drvHair = new THREE.SphereGeometry(0.175, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const drvLeg = new THREE.CylinderGeometry(0.085, 0.072, 0.72, 10);
  const drvArm = new THREE.CylinderGeometry(0.065, 0.055, 0.52, 10);
  const drvShoe = new THREE.BoxGeometry(0.15, 0.1, 0.24);
  const drvPack = new THREE.BoxGeometry(0.38, 0.46, 0.18);
  const drvGlasses = new THREE.BoxGeometry(0.28, 0.085, 0.12);
  const drvChain = new THREE.TorusGeometry(0.12, 0.02, 8, 16);
  const drvHeadset = new THREE.TorusGeometry(0.19, 0.025, 8, 16, Math.PI);
  const drvWatch = new THREE.CylinderGeometry(0.07, 0.07, 0.06, 10);
  const drvHelmet = new THREE.SphereGeometry(0.18, 14, 12);
  const louver = new THREE.BoxGeometry(0.96, 0.032, 0.14);
  const luxTrim = new THREE.BoxGeometry(1.98, 0.03, 0.08);
  const flameCore = new THREE.ConeGeometry(0.075, 0.95, 12);
  flameCore.rotateX(Math.PI / 2);
  const flameOuter = new THREE.ConeGeometry(0.19, 1.45, 12);
  flameOuter.rotateX(Math.PI / 2);
  const nitroRing = new THREE.TorusGeometry(0.16, 0.025, 8, 20);
  const underglow = new THREE.PlaneGeometry(1.85, 3.85);
  underglow.rotateX(-Math.PI / 2);

  sharedGeos = {
    hull,
    fenderFlare,
    canopy,
    wing,
    wingUpper,
    flightWing,
    rearFascia,
    diffuser,
    tire,
    rimBarrel,
    rimRing,
    rimSpoke,
    rimHub,
    caliper,
    taillightWing,
    taillightCenter,
    rainLight,
    headlight,
    drlStrip,
    frontGrille,
    splitterAccent,
    canard,
    sideVent,
    sideAccent,
    diffuserFin,
    roofFin,
    flame,
    shadowPlane,
    stripe,
    hoodDecal,
    roofDecal,
    sideDecal,
    rearPlateDecal,
    wingDecal,
    mirror,
    exhaust,
    splitter,
    skirt,
    hoodBulge,
    roofScoop,
    flagPole,
    flagCloth,
    shieldDome,
    drvTorso,
    drvHead,
    drvHair,
    drvLeg,
    drvArm,
    drvShoe,
    drvPack,
    drvGlasses,
    drvChain,
    drvHeadset,
    drvWatch,
    drvHelmet,
    louver,
    luxTrim,
    flameCore,
    flameOuter,
    nitroRing,
    underglow,
  };
  return sharedGeos;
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
    metalness: 0.74,
    roughness: 0.17,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.45,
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

  // Sculpted luxury front haunch & chrome trim accent line
  const frontFlare = new THREE.Mesh(geos.fenderFlare, bodyMaterial);
  frontFlare.position.set(0, 0.44, -1.24);
  frontFlare.scale.set(0.96, 0.88, 0.82);
  chassisGroup.add(frontFlare);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x050a14,
    metalness: 0.42,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
  });
  disposables.push(glassMaterial);

  const canopyMesh = new THREE.Mesh(geos.canopy, glassMaterial);
  canopyMesh.position.set(0, 0.89, 0.14);
  canopyMesh.castShadow = true;
  chassisGroup.add(canopyMesh);

  const carbonMaterial = new THREE.MeshStandardMaterial({
    color: 0x10141d,
    metalness: 0.34,
    roughness: 0.64,
  });
  disposables.push(carbonMaterial);

  const rearFasciaMesh = new THREE.Mesh(geos.rearFascia, carbonMaterial);
  rearFasciaMesh.position.set(0, 0.52, 2.18);
  chassisGroup.add(rearFasciaMesh);

  const diffuserMesh = new THREE.Mesh(geos.diffuser, carbonMaterial);
  diffuserMesh.position.set(0, 0.3, 2.17);
  chassisGroup.add(diffuserMesh);

  for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
    const fin = new THREE.Mesh(geos.diffuserFin, carbonMaterial);
    fin.position.set(fx, 0.25, 2.23);
    chassisGroup.add(fin);
  }

  // Brand Body Style Aero Trim Parts, Front Grille & Canards
  const frontGrilleMesh = new THREE.Mesh(geos.frontGrille, carbonMaterial);
  frontGrilleMesh.position.set(0, 0.33, -2.14);
  chassisGroup.add(frontGrilleMesh);

  const splitterMesh = new THREE.Mesh(geos.splitter, carbonMaterial);
  splitterMesh.position.set(0, 0.22, -2.1);
  chassisGroup.add(splitterMesh);

  const canardL = new THREE.Mesh(geos.canard, carbonMaterial);
  canardL.position.set(-0.92, 0.34, -1.94);
  canardL.rotation.set(0.08, 0.26, -0.12);
  const canardR = new THREE.Mesh(geos.canard, carbonMaterial);
  canardR.position.set(0.92, 0.34, -1.94);
  canardR.rotation.set(0.08, -0.26, 0.12);
  chassisGroup.add(canardL, canardR);

  const skirtL = new THREE.Mesh(geos.skirt, carbonMaterial);
  skirtL.position.set(-0.98, 0.22, 0.0);
  const skirtR = new THREE.Mesh(geos.skirt, carbonMaterial);
  skirtR.position.set(0.98, 0.22, 0.0);
  chassisGroup.add(skirtL, skirtR);

  const sideVentL = new THREE.Mesh(geos.sideVent, carbonMaterial);
  sideVentL.position.set(-0.96, 0.48, 0.56);
  const sideVentR = new THREE.Mesh(geos.sideVent, carbonMaterial);
  sideVentR.position.set(0.96, 0.48, 0.56);
  chassisGroup.add(sideVentL, sideVentR);

  const roofFinMesh = new THREE.Mesh(geos.roofFin, carbonMaterial);
  roofFinMesh.position.set(0, 1.13, 0.96);
  chassisGroup.add(roofFinMesh);

  // Luxury rear engine deck louvers & gold crest molding
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.94,
    roughness: 0.14,
    envMapIntensity: 1.5,
  });
  disposables.push(goldTrimMat);

  for (let l = 0; l < 4; l++) {
    const slat = new THREE.Mesh(geos.louver, carbonMaterial);
    slat.position.set(0, 0.785 - l * 0.015, 0.96 + l * 0.22);
    slat.rotation.x = -0.14;
    chassisGroup.add(slat);
  }
  const frontLuxBar = new THREE.Mesh(geos.luxTrim, goldTrimMat);
  frontLuxBar.position.set(0, 0.3, -2.23);
  const rearLuxBar = new THREE.Mesh(geos.luxTrim, goldTrimMat);
  rearLuxBar.position.set(0, 0.48, 2.24);
  rearLuxBar.scale.set(0.94, 0.85, 0.85);
  chassisGroup.add(frontLuxBar, rearLuxBar);

  const hoodBulgeMesh = new THREE.Mesh(geos.hoodBulge, carbonMaterial);
  hoodBulgeMesh.position.set(0, 0.67, -1.22);
  hoodBulgeMesh.rotation.x = 0.2;
  hoodBulgeMesh.visible = false;
  chassisGroup.add(hoodBulgeMesh);

  const roofScoopMesh = new THREE.Mesh(geos.roofScoop, bodyMaterial);
  roofScoopMesh.position.set(0, 1.15, 0.24);
  roofScoopMesh.visible = false;
  chassisGroup.add(roofScoopMesh);

  // Retractable Aero Flight Wings ("Volant" pickup)
  const flightWingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    metalness: 0.75,
    roughness: 0.2,
  });
  disposables.push(flightWingMat);

  const flightWingsGroup = new THREE.Group();
  const fwL = new THREE.Mesh(geos.flightWing, flightWingMat);
  fwL.position.set(-1.68, 0.56, 0.12);
  fwL.rotation.z = 0.14;
  fwL.rotation.y = 0.24;
  const fwR = new THREE.Mesh(geos.flightWing, flightWingMat);
  fwR.position.set(1.68, 0.56, 0.12);
  fwR.rotation.z = -0.14;
  fwR.rotation.y = -0.24;
  flightWingsGroup.add(fwL, fwR);
  flightWingsGroup.visible = false;
  chassisGroup.add(flightWingsGroup);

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

  // Racing Livery Stripe, Splitter Lip & Side Sill Accents
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: options.accentColor,
    metalness: 0.48,
    roughness: 0.28,
    envMapIntensity: 1.2,
  });
  disposables.push(accentMaterial);

  const stripeMesh = new THREE.Mesh(geos.stripe, accentMaterial);
  stripeMesh.position.set(0, 0.815, 1.32);
  chassisGroup.add(stripeMesh);

  const splitterAccentMesh = new THREE.Mesh(geos.splitterAccent, accentMaterial);
  splitterAccentMesh.position.set(0, 0.235, -2.23);
  chassisGroup.add(splitterAccentMesh);

  const sideAccentL = new THREE.Mesh(geos.sideAccent, accentMaterial);
  sideAccentL.position.set(-1.01, 0.23, 0);
  const sideAccentR = new THREE.Mesh(geos.sideAccent, accentMaterial);
  sideAccentR.position.set(1.01, 0.23, 0);
  chassisGroup.add(sideAccentL, sideAccentR);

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
  roofDecalMesh.rotation.y = 0;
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

  const rearPlateDecalMesh = new THREE.Mesh(geos.rearPlateDecal, decalMat);
  rearPlateDecalMesh.position.set(0, 0.45, 2.265);
  rearPlateDecalMesh.visible = false;
  chassisGroup.add(rearPlateDecalMesh);

  const wingDecalMesh = new THREE.Mesh(geos.wingDecal, decalMat);
  wingDecalMesh.position.set(0, 1.09, 2.02);
  wingDecalMesh.rotation.x = -0.45;
  wingDecalMesh.visible = false;
  chassisGroup.add(wingDecalMesh);

  // LED Projector Headlights, Sharp DRL Brows & Signature Taillights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 2.5,
    roughness: 0.12,
  });
  disposables.push(headMat);
  const headLeft = new THREE.Mesh(geos.headlight, headMat);
  headLeft.position.set(-0.64, 0.46, -2.14);
  const headRight = new THREE.Mesh(geos.headlight, headMat);
  headRight.position.set(0.64, 0.46, -2.14);

  const drlLeft = new THREE.Mesh(geos.drlStrip, headMat);
  drlLeft.position.set(-0.66, 0.515, -2.12);
  drlLeft.rotation.z = 0.12;
  const drlRight = new THREE.Mesh(geos.drlStrip, headMat);
  drlRight.position.set(0.66, 0.515, -2.12);
  drlRight.rotation.z = -0.12;
  chassisGroup.add(headLeft, headRight, drlLeft, drlRight);

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2b45,
    emissive: 0xff1633,
    emissiveIntensity: options.isPlayer ? 3.4 : 2.5,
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
  const rainLightMesh = new THREE.Mesh(geos.rainLight, tailMat);
  rainLightMesh.position.set(0, 0.37, 2.27);
  chassisGroup.add(tailLeft, tailRight, tailCenter, rainLightMesh);

  // Exhaust & Nitro Flames
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    metalness: 0.92,
    roughness: 0.16,
  });
  disposables.push(chromeMat);

  // Rear Car Racing Flag on Sleek Mast
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 192;
  flagCanvas.height = 128;
  const flagCtx = flagCanvas.getContext('2d');
  if (flagCtx) {
    drawFlagArtwork(flagCtx, options.flagId ?? 'sn', flagCanvas.width, flagCanvas.height);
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
  flagPoleMesh.position.set(-0.78, 1.32, 1.72);
  chassisGroup.add(flagPoleMesh);

  const flagClothMesh = new THREE.Mesh(geos.flagCloth, flagMat);
  flagClothMesh.position.set(-0.78, 1.66, 1.72);
  chassisGroup.add(flagClothMesh);

  // Protective Shield Energy Bubble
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

  // Multi-layer Plasma Nitro Afterburner VFX + Shock Rings + Underbody Nitro Glow
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const nitroRingMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(flameCoreMat, flameMat, flameOuterMat, nitroRingMat, underglowMat);

  const nitroUnderGlow = new THREE.Mesh(geos.underglow, underglowMat);
  nitroUnderGlow.position.set(0, 0.04, 0.25);
  nitroUnderGlow.visible = false;
  root.add(nitroUnderGlow);

  const nitroFlames: THREE.Mesh[] = [];
  const nitroCores: THREE.Mesh[] = [];
  const nitroOuters: THREE.Mesh[] = [];
  const nitroRings: THREE.Mesh[] = [];
  for (const ex of [-0.56, -0.39, 0.39, 0.56]) {
    const pipe = new THREE.Mesh(geos.exhaust, chromeMat);
    pipe.position.set(ex, 0.31, 2.22);
    chassisGroup.add(pipe);
  }
  for (const fx of [-0.475, 0.475]) {
    const flameMesh = new THREE.Mesh(geos.flame, flameMat);
    flameMesh.position.set(fx, 0.31, 2.75);
    flameMesh.visible = false;
    chassisGroup.add(flameMesh);
    nitroFlames.push(flameMesh);

    const coreMesh = new THREE.Mesh(geos.flameCore, flameCoreMat);
    coreMesh.position.set(fx, 0.31, 2.66);
    coreMesh.visible = false;
    chassisGroup.add(coreMesh);
    nitroCores.push(coreMesh);

    const outerMesh = new THREE.Mesh(geos.flameOuter, flameOuterMat);
    outerMesh.position.set(fx, 0.31, 2.98);
    outerMesh.visible = false;
    chassisGroup.add(outerMesh);
    nitroOuters.push(outerMesh);

    const ringMesh = new THREE.Mesh(geos.nitroRing, nitroRingMat);
    ringMesh.position.set(fx, 0.31, 2.7);
    ringMesh.visible = false;
    chassisGroup.add(ringMesh);
    nitroRings.push(ringMesh);
  }

  // Sculpted 5-Spoke Racing Wheels + Performance Brake Calipers
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x13161b,
    roughness: 0.86,
    metalness: 0.06,
  });
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.35,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.55,
    roughness: 0.25,
  });
  disposables.push(tireMat, rimMaterial, caliperMat);

  const wheelCoords: Array<[number, number, number, boolean]> = [
    [-0.96, 0.365, -1.36, true],
    [0.96, 0.365, -1.36, true],
    [-1.0, 0.365, 1.36, false],
    [1.0, 0.365, 1.36, false],
  ];

  const frontWheels: THREE.Group[] = [];
  const allWheels: THREE.Group[] = [];

  for (const [wx, wy, wz, isFront] of wheelCoords) {
    const sideSign = wx < 0 ? -1 : 1;
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(wx, wy, wz);

    // children[0]: Rotating Tire
    const tireMesh = new THREE.Mesh(geos.tire, tireMat);
    tireMesh.castShadow = true;

    // children[1]: Rotating 5-Spoke Alloy Rim Group
    const rimGroup = new THREE.Group();
    const barrelMesh = new THREE.Mesh(geos.rimBarrel, carbonMaterial);
    const outerRingMesh = new THREE.Mesh(geos.rimRing, rimMaterial);
    outerRingMesh.position.set(sideSign * 0.14, 0, 0);
    const centerHubMesh = new THREE.Mesh(geos.rimHub, accentMaterial);
    centerHubMesh.position.set(sideSign * 0.135, 0, 0);
    rimGroup.add(barrelMesh, outerRingMesh, centerHubMesh);

    for (let k = 0; k < 10; k++) {
      const spokePivot = new THREE.Group();
      spokePivot.rotation.x = (k * Math.PI * 2) / 10;
      const spokeMesh = new THREE.Mesh(geos.rimSpoke, k % 2 === 0 ? rimMaterial : goldTrimMat);
      spokeMesh.scale.set(0.85, 1.0, 0.68);
      spokeMesh.position.set(sideSign * 0.132, 0.115, 0);
      spokePivot.add(spokeMesh);
      rimGroup.add(spokePivot);
    }

    // children[2]: Stationary Performance Brake Caliper
    const caliperMesh = new THREE.Mesh(geos.caliper, caliperMat);
    caliperMesh.position.set(sideSign * 0.06, 0.08, 0.08);

    wheelPivot.add(tireMesh, rimGroup, caliperMesh);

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

  // Stylized 3D Driver Standee standing right beside the car in Garage Showroom
  const driverGroup = new THREE.Group();
  driverGroup.position.set(-1.82, 0, -0.35);
  driverGroup.rotation.y = 0.28;
  driverGroup.visible = false;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x3b261c, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });
  const glassesMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.55, roughness: 0.18 });
  disposables.push(skinMat, hairMat, shirtMat, pantsMat, goldMat, glassesMat);

  const drvUpperBody = new THREE.Group();
  drvUpperBody.position.set(0, 0.72, 0);

  const legL = new THREE.Mesh(geos.drvLeg, pantsMat);
  legL.position.set(-0.11, 0.36, 0);
  const legR = new THREE.Mesh(geos.drvLeg, pantsMat);
  legR.position.set(0.11, 0.36, 0);
  const shoeL = new THREE.Mesh(geos.drvShoe, carbonMaterial);
  shoeL.position.set(-0.11, 0.05, -0.04);
  const shoeR = new THREE.Mesh(geos.drvShoe, carbonMaterial);
  shoeR.position.set(0.11, 0.05, -0.04);

  const torsoMesh = new THREE.Mesh(geos.drvTorso, shirtMat);
  torsoMesh.position.set(0, 0.29, 0);
  torsoMesh.castShadow = true;

  const armL = new THREE.Mesh(geos.drvArm, shirtMat);
  armL.position.set(-0.3, 0.28, 0);
  armL.rotation.z = 0.15;
  const armR = new THREE.Mesh(geos.drvArm, shirtMat);
  armR.position.set(0.3, 0.28, 0);
  armR.rotation.z = -0.15;

  const drvHeadGroup = new THREE.Group();
  drvHeadGroup.position.set(0, 0.74, 0);
  const headMesh = new THREE.Mesh(geos.drvHead, skinMat);
  const hairMesh = new THREE.Mesh(geos.drvHair, hairMat);
  hairMesh.position.set(0, 0.02, 0.01);
  drvHeadGroup.add(headMesh, hairMesh);

  // Driver-specific 3D accessories
  const accBackpack = new THREE.Mesh(geos.drvPack, carbonMaterial);
  accBackpack.position.set(0, 0.3, 0.2);

  const accGlasses = new THREE.Mesh(geos.drvGlasses, glassesMat);
  accGlasses.position.set(0, 0.02, -0.14);
  drvHeadGroup.add(accGlasses);

  const accChain = new THREE.Mesh(geos.drvChain, goldMat);
  accChain.position.set(0, 0.56, -0.13);
  accChain.rotation.x = 0.4;

  const accHeadset = new THREE.Mesh(geos.drvHeadset, chromeMat);
  accHeadset.position.set(0, 0.04, 0);
  drvHeadGroup.add(accHeadset);

  const accWatch = new THREE.Mesh(geos.drvWatch, chromeMat);
  accWatch.position.set(-0.3, 0.12, 0);

  // Andingla racing helmet held under arm
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
  });
  disposables.push(helmetMat);
  const accHelmet = new THREE.Mesh(geos.drvHelmet, helmetMat);
  accHelmet.position.set(0.32, 0.18, -0.06);
  accHelmet.visible = false;

  drvUpperBody.add(torsoMesh, armL, armR, drvHeadGroup, accBackpack, accChain, accWatch, accHelmet);
  driverGroup.add(legL, legR, shoeL, shoeR, drvUpperBody);
  root.add(driverGroup);

  function setDriverCharacter(characterId: string | null) {
    const char = getCharacterSpec(characterId);
    if (!char) {
      driverGroup.visible = false;
      return;
    }
    driverGroup.visible = true;
    shirtMat.color.setHex(char.suitHex);
    pantsMat.color.setHex(
      char.id === 'cherif-kane'
        ? 0x5c2020
        : char.id === 'abdou-faye'
        ? 0xd1d5db
        : char.id === 'ogo'
        ? 0x365314
        : char.id === 'ndiaye-city'
        ? 0xe2e8f0
        : char.id === 'andingla'
        ? 0x1e3a8a
        : 0x334155
    );
    accBackpack.visible = char.accessory === 'backpack';
    accWatch.visible = char.accessory === 'watch';
    accGlasses.visible = char.accessory === 'glasses';
    accChain.visible = char.accessory === 'chain';
    accHeadset.visible = char.accessory === 'headset';
    accHelmet.visible = char.accessory === 'helmet';
  }

  function setCustomText(text: string, colorCss: string) {
    const trimmed = text.trim();
    if (!trimmed || !decalCtx) {
      hoodDecalMesh.visible = false;
      roofDecalMesh.visible = false;
      leftSideDecalMesh.visible = false;
      rightSideDecalMesh.visible = false;
      rearPlateDecalMesh.visible = false;
      wingDecalMesh.visible = false;
      return;
    }
    decalCtx.clearRect(0, 0, decalCanvas.width, decalCanvas.height);

    decalCtx.fillStyle = 'rgba(8, 12, 22, 0.88)';
    decalCtx.fillRect(16, 24, decalCanvas.width - 32, decalCanvas.height - 48);
    decalCtx.strokeStyle = colorCss;
    decalCtx.lineWidth = 6;
    decalCtx.strokeRect(16, 24, decalCanvas.width - 32, decalCanvas.height - 48);

    decalCtx.fillStyle = colorCss;
    decalCtx.font = 'italic 900 62px sans-serif';
    decalCtx.textAlign = 'center';
    decalCtx.textBaseline = 'middle';
    decalCtx.fillText(trimmed.slice(0, 12), decalCanvas.width / 2, decalCanvas.height / 2 + 2);

    decalTex.needsUpdate = true;
    hoodDecalMesh.visible = true;
    roofDecalMesh.visible = true;
    leftSideDecalMesh.visible = true;
    rightSideDecalMesh.visible = true;
    rearPlateDecalMesh.visible = true;
    wingDecalMesh.visible = true;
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
    drawFlagArtwork(flagCtx, flagId, flagCanvas.width, flagCanvas.height);
    flagTex.needsUpdate = true;
  }

  const flagPhase = options.isPlayer ? 0 : Math.random() * Math.PI * 2;
  function animateEffects(elapsedSec: number, shieldActive: boolean, flying = false) {
    flagClothMesh.rotation.y = 0.48 + Math.sin(elapsedSec * 7.5 + flagPhase) * 0.2;
    flagClothMesh.rotation.z = Math.cos(elapsedSec * 5.2 + flagPhase) * 0.06;

    flightWingsGroup.visible = flying;
    if (flying) {
      fwL.rotation.z = 0.14 + Math.sin(elapsedSec * 12) * 0.04;
      fwR.rotation.z = -0.14 - Math.sin(elapsedSec * 12) * 0.04;
    }

    if (driverGroup.visible) {
      drvUpperBody.position.y = 0.72 + Math.sin(elapsedSec * 2.4) * 0.018;
      drvHeadGroup.rotation.y = Math.sin(elapsedSec * 1.4) * 0.14;
      armR.rotation.z = -0.18 - Math.sin(elapsedSec * 2.8) * 0.1;
    }

    shieldMesh.visible = shieldActive;
    if (shieldActive) {
      shieldMesh.rotation.y = elapsedSec * 1.4;
      const pulse = 1 + Math.sin(elapsedSec * 8) * 0.025;
      shieldMesh.scale.set(0.6 * pulse, 0.42 * pulse, 1.04 * pulse);
    }
  }

  function animateNitro(elapsedSec: number, active: boolean, intensity = 1) {
    nitroUnderGlow.visible = active;
    if (active) {
      underglowMat.opacity = (0.24 + Math.sin(elapsedSec * 22) * 0.08) * intensity;
    }
    for (let i = 0; i < nitroFlames.length; i++) {
      const mid = nitroFlames[i];
      const core = nitroCores[i];
      const outer = nitroOuters[i];
      const ring = nitroRings[i];
      mid.visible = active;
      core.visible = active;
      outer.visible = active;
      ring.visible = active;
      if (active) {
        const flicker = 0.88 + Math.sin(elapsedSec * 52 + i * 2.1) * 0.24;
        const boostScale = flicker * (0.85 + intensity * 0.45);
        mid.scale.set(1.0 + Math.sin(elapsedSec * 38) * 0.12, boostScale, 1.0);
        mid.position.z = 2.68 + boostScale * 0.24;
        core.scale.set(1.0, boostScale * 1.12, 1.0);
        core.position.z = 2.58 + boostScale * 0.18;
        outer.scale.set(1.12 + Math.cos(elapsedSec * 30) * 0.18, boostScale * 1.28, 1.12);
        outer.position.z = 2.86 + boostScale * 0.34;

        const ringPhase = (elapsedSec * 4.8 + i * 0.5) % 1;
        ring.position.z = 2.4 + ringPhase * 1.65;
        const rScale = 0.72 + ringPhase * 1.15;
        ring.scale.set(rScale, rScale, 1);
        nitroRingMat.opacity = (1 - ringPhase) * 0.78;
      }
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
    setDriverCharacter,
    animateEffects,
    animateNitro,
    dispose: () => {
      strutGeo.dispose();
      decalTex.dispose();
      flagTex.dispose();
      disposables.forEach((m) => m.dispose());
    },
  };
}
