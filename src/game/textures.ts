import * as THREE from 'three';

export interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  chevronMap: THREE.CanvasTexture;
  buildingMap: THREE.CanvasTexture;
  buildingEmissive: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  finishBannerMap: THREE.CanvasTexture;
  skyMap: THREE.CanvasTexture;
  dispose: () => void;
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

  const asphaltMap = new THREE.CanvasTexture(roadCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.ClampToEdgeWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.anisotropy = maxAnisotropy;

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
  // Metallic horizontal rail ribs
  chCtx.fillStyle = '#334155';
  chCtx.fillRect(0, 0, 256, 14);
  chCtx.fillRect(0, 114, 256, 14);

  // Glowing yellow/amber chevrons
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

  // 4. Skyscraper Glass Facade + Emissive Windows (High-density metropolitan curtain wall)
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
        // Warm sunset reflection / amber interior
        bctx.fillStyle = '#e09f67';
        bectx.fillStyle = '#9c562c';
      } else if (seed < 8) {
        // Cool cyan-blue lit office floor
        bctx.fillStyle = '#4cc3f7';
        bectx.fillStyle = '#1d678c';
      } else if (seed < 11) {
        // Soft twilight glass reflection
        bctx.fillStyle = '#334e70';
        bectx.fillStyle = '#132238';
      } else {
        // Dark architectural glass
        bctx.fillStyle = '#1a273d';
        bectx.fillStyle = '#05080f';
      }
      bctx.fillRect(x, y, 22, 9);
      bectx.fillRect(x, y, 22, 9);
    }
    // Subtle horizontal spandrel floor band every 4 floors
    if (row % 4 === 0) {
      bctx.fillStyle = '#0a101d';
      bctx.fillRect(0, row * 16, 512, 3);
    }
  }
  // Vertical neon cyan / amber architectural edge strips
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

  // 7. Sunset Urban Sky Backdrop Gradient
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32;
  skyCanvas.height = 512;
  const skCtx = skyCanvas.getContext('2d')!;
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#121c38'); // deep twilight zenith
  skyGrad.addColorStop(0.28, '#283d6b'); // indigo dusk
  skyGrad.addColorStop(0.46, '#6e4e6e'); // warm mauve transition
  skyGrad.addColorStop(0.58, '#d97a54'); // golden peach sunset
  skyGrad.addColorStop(0.68, '#ffbe6b'); // sun glow horizon
  skyGrad.addColorStop(0.82, '#2d2538'); // below-horizon shadow
  skyGrad.addColorStop(1.0, '#0f1420');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 32, 512);
  const skyMap = new THREE.CanvasTexture(skyCanvas);
  skyMap.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    asphaltRoughness,
    curbMap,
    chevronMap,
    buildingMap,
    buildingEmissive,
    contactShadowMap,
    finishBannerMap,
    skyMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltRoughness.dispose();
      curbMap.dispose();
      chevronMap.dispose();
      buildingMap.dispose();
      buildingEmissive.dispose();
      contactShadowMap.dispose();
      finishBannerMap.dispose();
      skyMap.dispose();
    },
  };
}
