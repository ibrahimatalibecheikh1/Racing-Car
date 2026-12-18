import * as THREE from 'three';
import { getFlagSpec } from './profile';

export interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture;
  dirtRoadMap: THREE.CanvasTexture;
  lateriteRoadMap: THREE.CanvasTexture;
  coastalRoadMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  chevronMap: THREE.CanvasTexture;
  buildingMap: THREE.CanvasTexture;
  buildingEmissive: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  finishBannerMap: THREE.CanvasTexture;
  skyMap: THREE.CanvasTexture;
  sunHaloMap: THREE.CanvasTexture;
  billboardMaps: THREE.CanvasTexture[];
  roadFlagMaps: THREE.CanvasTexture[];
  dispose: () => void;
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fillStyle: string
) {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawFlagArtwork(
  ctx: CanvasRenderingContext2D,
  flagId: string,
  w: number,
  h: number
) {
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
    ctx.fillRect(0, 0, Math.max(8, w * 0.08), h);
  } else if (spec.layout === 'vertical') {
    const sw = w / 3;
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, sw + 1, h);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(sw, 0, sw + 1, h);
    ctx.fillStyle = spec.colors[2];
    ctx.fillRect(sw * 2, 0, sw + 1, h);
    if (spec.id === 'sn') {
      drawFivePointStar(ctx, w / 2, h / 2, Math.min(w, h) * 0.22, Math.min(w, h) * 0.09, '#00853f');
    }
  } else if (spec.layout === 'horizontal') {
    const sh = h / 3;
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, w, sh + 1);
    ctx.fillStyle = spec.colors[1];
    ctx.fillRect(0, sh, w, sh + 1);
    ctx.fillStyle = spec.colors[2];
    ctx.fillRect(0, sh * 2, w, sh + 1);
    if (spec.id === 'eg') {
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(w * 0.45, h * 0.39, w * 0.1, h * 0.22);
    }
  } else if (spec.layout === 'circle') {
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, w, h);
    if (spec.id === 'ma') {
      drawFivePointStar(ctx, w / 2, h / 2, Math.min(w, h) * 0.28, Math.min(w, h) * 0.12, '#006233');
    } else {
      ctx.fillStyle = spec.colors[1];
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = spec.colors[0];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = spec.colors[1];
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.1);
    ctx.lineTo(w * 0.9, h / 2);
    ctx.lineTo(w / 2, h * 0.9);
    ctx.lineTo(w * 0.1, h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = spec.colors[2];
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(2, w * 0.015);
  ctx.strokeRect(1, 1, w - 2, h - 2);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Asphalt Road Albedo + Roughness
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d')!;

  rctx.fillStyle = '#252830';
  rctx.fillRect(0, 0, 512, 512);

  // Subtle tire wear lanes
  const laneGrad = rctx.createLinearGradient(0, 0, 512, 0);
  laneGrad.addColorStop(0, 'rgba(12,14,18,0.28)');
  laneGrad.addColorStop(0.18, 'rgba(12,14,18,0.35)');
  laneGrad.addColorStop(0.35, 'rgba(25,28,36,0.08)');
  laneGrad.addColorStop(0.5, 'rgba(12,14,18,0.30)');
  laneGrad.addColorStop(0.65, 'rgba(25,28,36,0.08)');
  laneGrad.addColorStop(0.82, 'rgba(12,14,18,0.35)');
  laneGrad.addColorStop(1, 'rgba(12,14,18,0.28)');
  rctx.fillStyle = laneGrad;
  rctx.fillRect(0, 0, 512, 512);

  // Fine asphalt speckle
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const v = 32 + ((i * 29) % 34);
    rctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rctx.fillRect(x, y, 2, 2);
  }

  // Outer crisp white shoulder lines
  rctx.fillStyle = '#e5e7eb';
  rctx.fillRect(22, 0, 8, 512);
  rctx.fillRect(482, 0, 8, 512);

  // Inner yellow racing line accent (left-center)
  rctx.fillStyle = '#eab308';
  rctx.fillRect(170, 0, 6, 175);
  rctx.fillRect(170, 256, 6, 175);

  // Right-center dashed white divider
  rctx.fillStyle = '#f1f5f9';
  rctx.fillRect(336, 0, 6, 175);
  rctx.fillRect(336, 256, 6, 175);

  // Subtle reflective road cat-eyes along lane lines
  for (let cy = 40; cy < 512; cy += 128) {
    rctx.fillStyle = '#fef08a';
    rctx.fillRect(169, cy, 8, 8);
    rctx.fillStyle = '#e0f2fe';
    rctx.fillRect(335, cy, 8, 8);
  }

  const asphaltMap = new THREE.CanvasTexture(roadCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.ClampToEdgeWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.anisotropy = maxAnisotropy;

  // 1B. Sahara Dirt & Sand Dune Road Albedo
  const dirtCanvas = document.createElement('canvas');
  dirtCanvas.width = 512;
  dirtCanvas.height = 512;
  const dctx = dirtCanvas.getContext('2d')!;
  dctx.fillStyle = '#c59252';
  dctx.fillRect(0, 0, 512, 512);
  const dirtGrad = dctx.createLinearGradient(0, 0, 512, 0);
  dirtGrad.addColorStop(0, '#9d6a32');
  dirtGrad.addColorStop(0.14, '#bd8a4c');
  dirtGrad.addColorStop(0.32, '#8b5c2b');
  dirtGrad.addColorStop(0.5, '#cf9d5d');
  dirtGrad.addColorStop(0.68, '#8b5c2b');
  dirtGrad.addColorStop(0.86, '#bd8a4c');
  dirtGrad.addColorStop(1, '#9d6a32');
  dctx.fillStyle = dirtGrad;
  dctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    dctx.fillStyle = 'rgba(255, 226, 172, 0.14)';
    dctx.fillRect(0, y, 512, 8);
  }
  for (let i = 0; i < 6000; i++) {
    const x = (i * 89) % 512;
    const y = (i * 149) % 512;
    dctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 199, 0.25)' : 'rgba(92, 58, 22, 0.22)';
    dctx.fillRect(x, y, 3, 2);
  }
  dctx.fillStyle = '#fde68a';
  dctx.fillRect(18, 0, 6, 512);
  dctx.fillRect(488, 0, 6, 512);
  const dirtRoadMap = new THREE.CanvasTexture(dirtCanvas);
  dirtRoadMap.colorSpace = THREE.SRGBColorSpace;
  dirtRoadMap.wrapS = THREE.ClampToEdgeWrapping;
  dirtRoadMap.wrapT = THREE.RepeatWrapping;
  dirtRoadMap.anisotropy = maxAnisotropy;

  // 1C. Sahel Red Laterite Pista Albedo
  const latCanvas = document.createElement('canvas');
  latCanvas.width = 512;
  latCanvas.height = 512;
  const lctx = latCanvas.getContext('2d')!;
  lctx.fillStyle = '#9c4328';
  lctx.fillRect(0, 0, 512, 512);
  const latGrad = lctx.createLinearGradient(0, 0, 512, 0);
  latGrad.addColorStop(0, '#722c19');
  latGrad.addColorStop(0.24, '#8b3720');
  latGrad.addColorStop(0.5, '#b25335');
  latGrad.addColorStop(0.76, '#8b3720');
  latGrad.addColorStop(1, '#722c19');
  lctx.fillStyle = latGrad;
  lctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 67) % 512;
    const y = (i * 131) % 512;
    lctx.fillStyle = i % 2 === 0 ? 'rgba(255, 196, 160, 0.16)' : 'rgba(62, 19, 10, 0.24)';
    lctx.fillRect(x, y, 2, 2);
  }
  lctx.fillStyle = '#f8fafc';
  lctx.fillRect(20, 0, 7, 512);
  lctx.fillRect(485, 0, 7, 512);
  lctx.fillStyle = '#fbbf24';
  lctx.fillRect(252, 0, 8, 175);
  lctx.fillRect(252, 256, 8, 175);
  const lateriteRoadMap = new THREE.CanvasTexture(latCanvas);
  lateriteRoadMap.colorSpace = THREE.SRGBColorSpace;
  lateriteRoadMap.wrapS = THREE.ClampToEdgeWrapping;
  lateriteRoadMap.wrapT = THREE.RepeatWrapping;
  lateriteRoadMap.anisotropy = maxAnisotropy;

  // 1D. Atlantic Coastal Highway Albedo
  const coastCanvas = document.createElement('canvas');
  coastCanvas.width = 512;
  coastCanvas.height = 512;
  const cctx2 = coastCanvas.getContext('2d')!;
  cctx2.fillStyle = '#1e293b';
  cctx2.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const x = (i * 79) % 512;
    const y = (i * 113) % 512;
    const v = 30 + ((i * 23) % 28);
    cctx2.fillStyle = `rgb(${v},${v + 12},${v + 28})`;
    cctx2.fillRect(x, y, 2, 2);
  }
  cctx2.fillStyle = '#38bdf8';
  cctx2.fillRect(22, 0, 8, 512);
  cctx2.fillRect(482, 0, 8, 512);
  cctx2.fillStyle = '#f8fafc';
  cctx2.fillRect(170, 0, 6, 175);
  cctx2.fillRect(170, 256, 6, 175);
  cctx2.fillRect(336, 0, 6, 175);
  cctx2.fillRect(336, 256, 6, 175);
  const coastalRoadMap = new THREE.CanvasTexture(coastCanvas);
  coastalRoadMap.colorSpace = THREE.SRGBColorSpace;
  coastalRoadMap.wrapS = THREE.ClampToEdgeWrapping;
  coastalRoadMap.wrapT = THREE.RepeatWrapping;
  coastalRoadMap.anisotropy = maxAnisotropy;

  // Roughness map (linear)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rgCtx = roughCanvas.getContext('2d')!;
  rgCtx.fillStyle = '#9e9e9e';
  rgCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const g = 115 + ((i * 19) % 90);
    rgCtx.fillStyle = `rgb(${g},${g},${g})`;
    rgCtx.fillRect(x, y, 2, 2);
  }
  const asphaltRoughness = new THREE.CanvasTexture(roughCanvas);
  asphaltRoughness.wrapS = THREE.RepeatWrapping;
  asphaltRoughness.wrapT = THREE.RepeatWrapping;
  asphaltRoughness.anisotropy = maxAnisotropy;

  // 2. Red-White Racing Curbs
  const curbCanvas = document.createElement('canvas');
  curbCanvas.width = 64;
  curbCanvas.height = 256;
  const cctx = curbCanvas.getContext('2d')!;
  cctx.fillStyle = '#e11d48';
  cctx.fillRect(0, 0, 64, 128);
  cctx.fillStyle = '#f8fafc';
  cctx.fillRect(0, 128, 64, 128);
  cctx.fillStyle = 'rgba(0,0,0,0.22)';
  cctx.fillRect(0, 0, 8, 256);
  const curbMap = new THREE.CanvasTexture(curbCanvas);
  curbMap.colorSpace = THREE.SRGBColorSpace;
  curbMap.wrapS = THREE.ClampToEdgeWrapping;
  curbMap.wrapT = THREE.RepeatWrapping;
  curbMap.anisotropy = maxAnisotropy;

  // 3. Glowing Amber Chevron Guardrails
  const chevCanvas = document.createElement('canvas');
  chevCanvas.width = 256;
  chevCanvas.height = 128;
  const chCtx = chevCanvas.getContext('2d')!;
  chCtx.fillStyle = '#1e2430';
  chCtx.fillRect(0, 0, 256, 128);
  chCtx.fillStyle = '#334155';
  chCtx.fillRect(0, 0, 256, 14);
  chCtx.fillRect(0, 114, 256, 14);

  chCtx.fillStyle = '#fbbf24';
  for (let x = 16; x < 256; x += 64) {
    chCtx.beginPath();
    chCtx.moveTo(x, 26);
    chCtx.lineTo(x + 24, 26);
    chCtx.lineTo(x + 42, 64);
    chCtx.lineTo(x + 24, 102);
    chCtx.lineTo(x, 102);
    chCtx.lineTo(x + 18, 64);
    chCtx.closePath();
    chCtx.fill();
  }
  const chevronMap = new THREE.CanvasTexture(chevCanvas);
  chevronMap.colorSpace = THREE.SRGBColorSpace;
  chevronMap.wrapS = THREE.RepeatWrapping;
  chevronMap.wrapT = THREE.ClampToEdgeWrapping;
  chevronMap.anisotropy = maxAnisotropy;

  // 4. Skyscraper Glass Facade + Emissive Windows
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 1024;
  const bctx = bCanvas.getContext('2d')!;
  bctx.fillStyle = '#0f172a';
  bctx.fillRect(0, 0, 512, 1024);

  const beCanvas = document.createElement('canvas');
  beCanvas.width = 512;
  beCanvas.height = 1024;
  const bectx = beCanvas.getContext('2d')!;
  bectx.fillStyle = '#000000';
  bectx.fillRect(0, 0, 512, 1024);

  for (let row = 0; row < 64; row++) {
    for (let col = 0; col < 16; col++) {
      const x = col * 32 + 4;
      const y = row * 16 + 3;
      const seed = (row * 17 + col * 31 + (row % 5) * 7) % 23;
      if (seed < 4) {
        bctx.fillStyle = '#e09f67';
        bectx.fillStyle = '#9c562c';
      } else if (seed < 8) {
        bctx.fillStyle = '#4cc3f7';
        bectx.fillStyle = '#1d678c';
      } else if (seed < 11) {
        bctx.fillStyle = '#334e70';
        bectx.fillStyle = '#132238';
      } else {
        bctx.fillStyle = '#1a273d';
        bectx.fillStyle = '#05080f';
      }
      bctx.fillRect(x, y, 22, 9);
      bectx.fillRect(x, y, 22, 9);
    }
    if (row % 4 === 0) {
      bctx.fillStyle = '#0a101d';
      bctx.fillRect(0, row * 16, 512, 3);
    }
  }
  bectx.fillStyle = '#38bdf8';
  bectx.fillRect(3, 0, 5, 1024);
  bectx.fillRect(504, 0, 5, 1024);
  bectx.fillStyle = '#f59e0b';
  bectx.fillRect(254, 0, 3, 1024);

  const buildingMap = new THREE.CanvasTexture(bCanvas);
  buildingMap.colorSpace = THREE.SRGBColorSpace;
  buildingMap.wrapS = THREE.RepeatWrapping;
  buildingMap.wrapT = THREE.RepeatWrapping;
  buildingMap.anisotropy = maxAnisotropy;

  const buildingEmissive = new THREE.CanvasTexture(beCanvas);
  buildingEmissive.colorSpace = THREE.SRGBColorSpace;
  buildingEmissive.wrapS = THREE.RepeatWrapping;
  buildingEmissive.wrapT = THREE.RepeatWrapping;

  // 5. Soft Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sctx = shCanvas.getContext('2d')!;
  const shGrad = sctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
  shGrad.addColorStop(0.6, 'rgba(0,0,0,0.45)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = shGrad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);

  // 6. Finish Gantry Banner
  const finCanvas = document.createElement('canvas');
  finCanvas.width = 512;
  finCanvas.height = 128;
  const fctx = finCanvas.getContext('2d')!;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 16; c++) {
      fctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
      fctx.fillRect(c * 32, r * 32, 32, 32);
    }
  }
  fctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  fctx.fillRect(110, 26, 292, 76);
  fctx.strokeStyle = '#38bdf8';
  fctx.lineWidth = 4;
  fctx.strokeRect(112, 28, 288, 72);
  fctx.fillStyle = '#f8fafc';
  fctx.font = 'bold 34px sans-serif';
  fctx.textAlign = 'center';
  fctx.textBaseline = 'middle';
  fctx.fillText('ARRIVÉE · APEX', 256, 65);
  const finishBannerMap = new THREE.CanvasTexture(finCanvas);
  finishBannerMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Sunset Urban Sky Backdrop Gradient + Soft Horizon Cloud Bands
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 512;
  const skCtx = skyCanvas.getContext('2d')!;
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#0f172a');
  skyGrad.addColorStop(0.26, '#233863');
  skyGrad.addColorStop(0.45, '#5f466b');
  skyGrad.addColorStop(0.57, '#d97a54');
  skyGrad.addColorStop(0.67, '#ffc470');
  skyGrad.addColorStop(0.82, '#2d2538');
  skyGrad.addColorStop(1.0, '#0f1420');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 512, 512);

  // Soft twilight cloud wisps wrapping seamlessly horizontally
  for (let c = 0; c < 18; c++) {
    const cx = (c * 79) % 512;
    const cy = 212 + ((c * 29) % 72);
    const rx = 44 + ((c * 17) % 48);
    const ry = 8 + ((c * 7) % 10);
    const cGrad = skCtx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cGrad.addColorStop(0, c % 2 === 0 ? 'rgba(255, 212, 160, 0.22)' : 'rgba(186, 210, 255, 0.14)');
    cGrad.addColorStop(1, 'rgba(255, 200, 140, 0)');
    skCtx.fillStyle = cGrad;
    skCtx.beginPath();
    skCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    skCtx.fill();
  }

  const skyMap = new THREE.CanvasTexture(skyCanvas);
  skyMap.colorSpace = THREE.SRGBColorSpace;
  skyMap.wrapS = THREE.RepeatWrapping;

  // 7B. Radial Luminous Sun Halo / Corona
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 256;
  haloCanvas.height = 256;
  const hCtx = haloCanvas.getContext('2d')!;
  const haloGrad = hCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
  haloGrad.addColorStop(0.0, 'rgba(255, 248, 220, 0.96)');
  haloGrad.addColorStop(0.24, 'rgba(255, 204, 118, 0.68)');
  haloGrad.addColorStop(0.55, 'rgba(255, 138, 72, 0.22)');
  haloGrad.addColorStop(1.0, 'rgba(255, 110, 48, 0)');
  hCtx.fillStyle = haloGrad;
  hCtx.fillRect(0, 0, 256, 256);
  const sunHaloMap = new THREE.CanvasTexture(haloCanvas);
  sunHaloMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Roadside & Portal Racing Billboards (5 high-contrast sponsor panels)
  const billboardConfigs: Array<{
    bg1: string;
    bg2: string;
    accent: string;
    tag: string;
    title: string;
    sub: string;
  }> = [
    {
      bg1: '#052e16',
      bg2: '#0f172a',
      accent: '#facc15',
      tag: 'GRAND PRIX AFRIQUE',
      title: 'DAKAR APEX 2027',
      sub: 'SÉNÉGAL · CIRCUIT OFFICIEL',
    },
    {
      bg1: '#0c1b33',
      bg2: '#1e1b4b',
      accent: '#38bdf8',
      tag: 'SPONSOR OFFICIEL',
      title: 'SAHARA TURBO',
      sub: 'NITRO PRO · +340 KM/H',
    },
    {
      bg1: '#450a0a',
      bg2: '#18181b',
      accent: '#ef4444',
      tag: 'RACING CAR 2027',
      title: 'ATLAS GP · MAROC',
      sub: 'PODIUM TOP 3 REQUIS',
    },
    {
      bg1: '#172554',
      bg2: '#090d16',
      accent: '#f97316',
      tag: 'MOTORSPORT CLUB',
      title: 'ABIDJAN VELOCE',
      sub: 'CÔTE D’IVOIRE · V12 GT',
    },
    {
      bg1: '#1c1917',
      bg2: '#0f172a',
      accent: '#10b981',
      tag: 'CHAMPIONNAT 2027',
      title: 'RACING CAR 2027',
      sub: 'TURBO · BOUCLIER · VOLANT',
    },
  ];

  const billboardMaps = billboardConfigs.map((cfg) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, cfg.bg1);
    grad.addColorStop(1, cfg.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = cfg.accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(130, 0);
    ctx.lineTo(185, 0);
    ctx.lineTo(55, 256);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 240);

    ctx.fillStyle = cfg.accent;
    ctx.fillRect(36, 28, 250, 32);
    ctx.fillStyle = '#090d16';
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.tag, 48, 44);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.title, 256, 134);

    ctx.fillStyle = cfg.accent;
    ctx.font = '800 22px sans-serif';
    ctx.fillText(cfg.sub, 256, 198);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  });

  // 9. Roadside Country Flag Textures
  const roadFlagIds = ['sn', 'ci', 'ma', 'ml', 'ke', 'za', 'eg', 'fr'];
  const roadFlagMaps = roadFlagIds.map((id) => {
    const fc = document.createElement('canvas');
    fc.width = 192;
    fc.height = 128;
    const fctx2 = fc.getContext('2d')!;
    drawFlagArtwork(fctx2, id, fc.width, fc.height);
    const tex = new THREE.CanvasTexture(fc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  });

  return {
    asphaltMap,
    dirtRoadMap,
    lateriteRoadMap,
    coastalRoadMap,
    asphaltRoughness,
    curbMap,
    chevronMap,
    buildingMap,
    buildingEmissive,
    contactShadowMap,
    finishBannerMap,
    skyMap,
    sunHaloMap,
    billboardMaps,
    roadFlagMaps,
    dispose: () => {
      asphaltMap.dispose();
      dirtRoadMap.dispose();
      lateriteRoadMap.dispose();
      coastalRoadMap.dispose();
      asphaltRoughness.dispose();
      curbMap.dispose();
      chevronMap.dispose();
      buildingMap.dispose();
      buildingEmissive.dispose();
      contactShadowMap.dispose();
      finishBannerMap.dispose();
      skyMap.dispose();
      sunHaloMap.dispose();
      billboardMaps.forEach((t) => t.dispose());
      roadFlagMaps.forEach((t) => t.dispose());
    },
  };
}
