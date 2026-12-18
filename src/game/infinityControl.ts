export const INFINITY_AMP_X = 0.82;
export const INFINITY_AMP_Y = 0.74;
export const INFINITY_SAMPLES = 96;
export const INFINITY_ON_TRACK_TOLERANCE = 0.28;
export const INFINITY_LOCK_ON_TOLERANCE = 0.36;
export const INFINITY_CONTINUITY_WEIGHT = 0.09;

export interface InfinityPoint {
  nx: number;
  ny: number;
  t: number;
}

export interface InfinityGestureState {
  active: boolean;
  locked: boolean;
  lastT: number | null;
  onTrack: boolean;
  flowMomentum: number; // 0..1 visual engagement while gliding along ∞
  trail: Array<{ x: number; y: number }>;
}

export interface InfinityGestureResult {
  state: InfinityGestureState;
  steerNormalized: number | null; // -1 (left) .. +1 (right), null when not steering on ∞
  curvePoint: InfinityPoint;
  distance: number;
  onTrack: boolean;
}

/**
 * Evaluates a symmetrical figure-eight (∞) Lissajous lemniscate in normalized [-1, 1] space.
 * t=0, π -> (0, 0) center crossing
 * t=π/2  -> (+A, 0) right apex
 * t=3π/2 -> (-A, 0) left apex
 */
export function sampleInfinityPoint(t: number): InfinityPoint {
  const normalizedT = ((t % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return {
    nx: INFINITY_AMP_X * Math.sin(normalizedT),
    ny: INFINITY_AMP_Y * Math.sin(normalizedT * 2),
    t: normalizedT,
  };
}

/**
 * Builds an SVG polyline/path string for the exact parametric ∞ curve.
 */
export function buildInfinitySvgPath(halfWidth: number, halfHeight: number, steps = INFINITY_SAMPLES): string {
  const cmds: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const p = sampleInfinityPoint(t);
    const x = (p.nx * halfWidth).toFixed(2);
    const y = (p.ny * halfHeight).toFixed(2);
    cmds.push(i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

export function createInfinityGestureState(): InfinityGestureState {
  return {
    active: false,
    locked: false,
    lastT: null,
    onTrack: false,
    flowMomentum: 0,
    trail: [],
  };
}

function angularDistance(a: number, b: number): number {
  const twoPi = Math.PI * 2;
  const diff = Math.abs(a - b) % twoPi;
  return diff > Math.PI ? twoPi - diff : diff;
}

/**
 * Finds the nearest point along the ∞ curve, preferring continuity near prevT
 * so crossing the center (0, 0) smoothly transitions between left and right lobes.
 */
export function findClosestInfinityPoint(
  nx: number,
  ny: number,
  prevT: number | null = null,
  samples = INFINITY_SAMPLES
): { point: InfinityPoint; distance: number } {
  let bestPoint: InfinityPoint = sampleInfinityPoint(0);
  let bestDistance = Infinity;
  let bestScore = Infinity;

  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * Math.PI * 2;
    const p = sampleInfinityPoint(t);
    const dist = Math.hypot(nx - p.nx, ny - p.ny);
    const contPenalty = prevT !== null ? angularDistance(t, prevT) * INFINITY_CONTINUITY_WEIGHT : 0;
    const score = dist + contPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestDistance = dist;
      bestPoint = p;
    }
  }

  return { point: bestPoint, distance: bestDistance };
}

/**
 * Maps a curve point on the ∞ to normalized steering [-1, +1].
 */
export function curvePointToSteer(point: InfinityPoint): number {
  return Math.max(-1, Math.min(1, point.nx / INFINITY_AMP_X));
}

/**
 * Processes a pointer sample in normalized [-1, +1] pad coordinates.
 * Rejects straight horizontal drags across the center where distance to the ∞ curve
 * exceeds the tolerance, enforcing real ∞-shaped sliding.
 */
export function stepInfinityGesture(
  prev: InfinityGestureState,
  nxRaw: number,
  nyRaw: number,
  isDownEvent: boolean
): InfinityGestureResult {
  const nx = Math.max(-1.15, Math.min(1.15, nxRaw));
  const ny = Math.max(-1.15, Math.min(1.15, nyRaw));

  const nextTrail = isDownEvent
    ? [{ x: nx, y: ny }]
    : [...prev.trail.slice(-13), { x: nx, y: ny }];

  // Detect a straight horizontal drag along y ≈ 0 (which mimics the removed linear bar)
  const recent = nextTrail.slice(-5);
  let isFlatHorizontalDrag = false;
  if (!isDownEvent && recent.length >= 4) {
    const maxAbsY = Math.max(...recent.map((p) => Math.abs(p.y)));
    const xs = recent.map((p) => p.x);
    const spanX = Math.max(...xs) - Math.min(...xs);
    isFlatHorizontalDrag = maxAbsY < 0.16 && spanX > 0.28;
  }

  const { point, distance } = findClosestInfinityPoint(nx, ny, isDownEvent ? null : prev.lastT);
  const tolerance = isDownEvent ? INFINITY_LOCK_ON_TOLERANCE : INFINITY_ON_TRACK_TOLERANCE;
  const onTrack = distance <= tolerance && !isFlatHorizontalDrag;

  let flowMomentum = prev.flowMomentum;
  if (onTrack) {
    const deltaT = prev.lastT !== null ? angularDistance(point.t, prev.lastT) : 0;
    const boost = Math.min(0.35, deltaT * 0.45);
    flowMomentum = Math.min(1, Math.max(0.25, flowMomentum * 0.92 + boost + 0.06));
  } else {
    flowMomentum = Math.max(0, flowMomentum * 0.72);
  }

  const nextState: InfinityGestureState = {
    active: true,
    locked: onTrack,
    lastT: onTrack ? point.t : prev.lastT,
    onTrack,
    flowMomentum,
    trail: nextTrail,
  };

  return {
    state: nextState,
    steerNormalized: onTrack ? curvePointToSteer(point) : null,
    curvePoint: point,
    distance,
    onTrack,
  };
}

export function resetInfinityGesture(): InfinityGestureState {
  return createInfinityGestureState();
}
