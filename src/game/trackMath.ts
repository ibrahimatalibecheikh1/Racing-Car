export interface TrackSample {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
  ux: number;
  uy: number;
  uz: number;
  heading: number;
  curvature: number;
}

export const TRACK_LENGTH = 5600;
export const ONLINE_MAX_TRACK_LENGTH = 29000;
export const TRACK_RUNOFF_START = -80;
export const TRACK_RUNOFF_END = 29600;
export const ROAD_HALF_WIDTH = 6.2;
export const CAR_HALF_WIDTH = 1.02;
export const CAR_HALF_LENGTH = 2.25;

export type RoadZoneType = 'asphalt' | 'dirt_dune' | 'laterite' | 'coastal';

export const ROAD_ZONE_SEGMENTS: Array<{
  zone: RoadZoneType;
  label: string;
  lengthMeters: number;
}> = [
  { zone: 'asphalt', label: 'Autoroute Urbaine', lengthMeters: 650 },
  { zone: 'dirt_dune', label: 'Route de Terre & Dunes', lengthMeters: 850 },
  { zone: 'laterite', label: 'Piste Latérite Rouge', lengthMeters: 750 },
  { zone: 'coastal', label: 'Corniche Côtière', lengthMeters: 750 },
];

const ROAD_ZONE_CYCLE_LENGTH = ROAD_ZONE_SEGMENTS.reduce((sum, z) => sum + z.lengthMeters, 0);

export function getRoadZoneAt(s: number): RoadZoneType {
  if (s < 0) return 'asphalt';
  const mod = s % ROAD_ZONE_CYCLE_LENGTH;
  let acc = 0;
  for (const seg of ROAD_ZONE_SEGMENTS) {
    acc += seg.lengthMeters;
    if (mod < acc) return seg.zone;
  }
  return 'asphalt';
}

export function getRoadZoneLabel(zone: RoadZoneType): string {
  return ROAD_ZONE_SEGMENTS.find((z) => z.zone === zone)?.label ?? 'Autoroute Urbaine';
}

// Curvature profile along distance s (radians per meter)
export function rawTrackCurvature(s: number): number {
  if (s < 40) return 0; // straight starting grid
  // Smooth S-curves and sweeping elevated expressway bends
  const w1 = Math.sin(s * 0.0052) * 0.0048;
  const w2 = Math.sin(s * 0.0117 + 0.8) * 0.0031;
  const w3 = Math.cos(s * 0.0029 - 0.4) * 0.0022;
  // Fade curvature smoothly out past finish line
  const endFade = s > TRACK_LENGTH ? Math.max(0, 1 - (s - TRACK_LENGTH) / 140) : 1;
  const startFade = Math.min(1, Math.max(0, (s - 40) / 80));
  return (w1 + w2 + w3) * startFade * endFade;
}

// Elevation profile along distance s (meters)
export function rawTrackSlope(s: number): number {
  if (s < 30) return 0;
  const h1 = Math.sin(s * 0.0065) * 0.042;
  const h2 = Math.cos(s * 0.013 + 1.1) * 0.018;
  const startFade = Math.min(1, Math.max(0, (s - 30) / 60));
  const endFade = s > TRACK_LENGTH ? Math.max(0, 1 - (s - TRACK_LENGTH) / 140) : 1;
  return (h1 + h2) * startFade * endFade;
}

const STEP = 1; // 1 meter resolution
const SAMPLE_COUNT = Math.floor((TRACK_RUNOFF_END - TRACK_RUNOFF_START) / STEP) + 1;
const SAMPLES: TrackSample[] = [];

function buildTrackSamples(): void {
  // First integrate forward from s = 0 to TRACK_RUNOFF_END, then backward to TRACK_RUNOFF_START
  const zeroIdx = Math.round((0 - TRACK_RUNOFF_START) / STEP);
  const temp: TrackSample[] = new Array(SAMPLE_COUNT);

  // Origin at s = 0, heading -Z (standard Three.js forward)
  let x = 0;
  let y = 0;
  let z = 0;
  let heading = 0; // 0 means moving along -Z; positive heading turns right (+X)

  const makeSample = (
    s: number,
    px: number,
    py: number,
    pz: number,
    hdg: number,
    curv: number,
    slope: number
  ): TrackSample => {
    const sinH = Math.sin(hdg);
    const cosH = Math.cos(hdg);
    // Horizontal forward vector: (sinH, 0, -cosH)
    // Add vertical slope component and normalize
    const rawTx = sinH;
    const rawTy = slope;
    const rawTz = -cosH;
    const tLen = Math.hypot(rawTx, rawTy, rawTz) || 1;
    const tx = rawTx / tLen;
    const ty = rawTy / tLen;
    const tz = rawTz / tLen;

    // Right vector in XZ plane (perpendicular to forward, keeping road flat laterally)
    const rx = cosH;
    const ry = 0;
    const rz = sinH;

    // Up = right x tangent (or world-ish up orthogonalized: tangent x right -> wait:
    // tangent = (0, 0, -1), right = (1, 0, 0) -> right x tangent = (0, 1, 0)!)
    const ux = ry * tz - rz * ty;
    const uy = rz * tx - rx * tz;
    const uz = rx * ty - ry * tx;

    return {
      s,
      x: px,
      y: py,
      z: pz,
      tx,
      ty,
      tz,
      rx,
      ry,
      rz,
      ux,
      uy,
      uz,
      heading: hdg,
      curvature: curv,
    };
  };

  temp[zeroIdx] = makeSample(0, 0, 0, 0, 0, rawTrackCurvature(0), rawTrackSlope(0));

  for (let i = zeroIdx + 1; i < SAMPLE_COUNT; i++) {
    const s = TRACK_RUNOFF_START + i * STEP;
    const curv = rawTrackCurvature(s);
    const slope = rawTrackSlope(s);
    heading += curv * STEP;
    x += Math.sin(heading) * STEP;
    y += slope * STEP;
    z -= Math.cos(heading) * STEP;
    temp[i] = makeSample(s, x, y, z, heading, curv, slope);
  }

  // Backward from zeroIdx
  x = 0;
  y = 0;
  z = 0;
  heading = 0;
  for (let i = zeroIdx - 1; i >= 0; i--) {
    const s = TRACK_RUNOFF_START + i * STEP;
    const curv = rawTrackCurvature(s);
    const slope = rawTrackSlope(s);
    heading -= curv * STEP;
    x -= Math.sin(heading) * STEP;
    y -= slope * STEP;
    z += Math.cos(heading) * STEP;
    temp[i] = makeSample(s, x, y, z, heading, curv, slope);
  }

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    SAMPLES.push(temp[i]);
  }
}

buildTrackSamples();

export function sampleTrackAt(s: number, out: TrackSample): TrackSample {
  const clamped = Math.max(TRACK_RUNOFF_START, Math.min(TRACK_RUNOFF_END - 0.001, s));
  const fIdx = (clamped - TRACK_RUNOFF_START) / STEP;
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(SAMPLE_COUNT - 1, i0 + 1);
  const t = fIdx - i0;
  const a = SAMPLES[i0];
  const b = SAMPLES[i1];

  out.s = clamped;
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  out.z = a.z + (b.z - a.z) * t;

  out.tx = a.tx + (b.tx - a.tx) * t;
  out.ty = a.ty + (b.ty - a.ty) * t;
  out.tz = a.tz + (b.tz - a.tz) * t;
  const tLen = Math.hypot(out.tx, out.ty, out.tz) || 1;
  out.tx /= tLen;
  out.ty /= tLen;
  out.tz /= tLen;

  out.rx = a.rx + (b.rx - a.rx) * t;
  out.ry = a.ry + (b.ry - a.ry) * t;
  out.rz = a.rz + (b.rz - a.rz) * t;
  const rLen = Math.hypot(out.rx, out.ry, out.rz) || 1;
  out.rx /= rLen;
  out.ry /= rLen;
  out.rz /= rLen;

  out.ux = a.ux + (b.ux - a.ux) * t;
  out.uy = a.uy + (b.uy - a.uy) * t;
  out.uz = a.uz + (b.uz - a.uz) * t;
  const uLen = Math.hypot(out.ux, out.uy, out.uz) || 1;
  out.ux /= uLen;
  out.uy /= uLen;
  out.uz /= uLen;

  out.heading = a.heading + (b.heading - a.heading) * t;
  out.curvature = a.curvature + (b.curvature - a.curvature) * t;
  return out;
}

export function getAllTrackSamples(): readonly TrackSample[] {
  return SAMPLES;
}
