import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INFINITY_AMP_X,
  INFINITY_AMP_Y,
  buildInfinitySvgPath,
  createInfinityGestureState,
  findClosestInfinityPoint,
  resetInfinityGesture,
  sampleInfinityPoint,
  stepInfinityGesture,
} from './infinityControl';

test('sampleInfinityPoint produces a symmetrical figure-eight (∞)', () => {
  const center0 = sampleInfinityPoint(0);
  const centerPi = sampleInfinityPoint(Math.PI);
  const rightApex = sampleInfinityPoint(Math.PI / 2);
  const leftApex = sampleInfinityPoint((3 * Math.PI) / 2);

  assert.ok(Math.abs(center0.nx) < 1e-6 && Math.abs(center0.ny) < 1e-6);
  assert.ok(Math.abs(centerPi.nx) < 1e-6 && Math.abs(centerPi.ny) < 1e-6);
  assert.ok(Math.abs(rightApex.nx - INFINITY_AMP_X) < 1e-6);
  assert.ok(Math.abs(rightApex.ny) < 1e-6);
  assert.ok(Math.abs(leftApex.nx + INFINITY_AMP_X) < 1e-6);
  assert.ok(Math.abs(leftApex.ny) < 1e-6);

  const path = buildInfinitySvgPath(100, 40);
  assert.ok(path.startsWith('M ') && path.endsWith('Z'));
});

test('sliding along left and right ∞ lobes locks on and outputs steering', () => {
  let state = createInfinityGestureState();

  const downLeft = stepInfinityGesture(state, -INFINITY_AMP_X, 0, true);
  assert.equal(downLeft.onTrack, true);
  assert.ok(downLeft.steerNormalized !== null && downLeft.steerNormalized < -0.9);
  state = downLeft.state;

  const rightUpper = sampleInfinityPoint((3 * Math.PI) / 4);
  const moveRightUpper = stepInfinityGesture(state, rightUpper.nx, rightUpper.ny, false);
  assert.equal(moveRightUpper.onTrack, true);
  assert.ok(moveRightUpper.steerNormalized !== null && moveRightUpper.steerNormalized > 0.6);
  state = moveRightUpper.state;

  const rightApex = stepInfinityGesture(state, INFINITY_AMP_X, 0, false);
  assert.equal(rightApex.onTrack, true);
  assert.ok(rightApex.steerNormalized !== null && rightApex.steerNormalized > 0.9);
  assert.ok(rightApex.state.flowMomentum > 0.25);

  const reset = resetInfinityGesture();
  assert.equal(reset.active, false);
  assert.equal(reset.trail.length, 0);
});

test('straight horizontal drag midway across y=0 is rejected as off-track', () => {
  const state = createInfinityGestureState();
  // Near x = +0.44, y = 0 is > 0.28 away from both the center crossing and the right apex (+0.82, 0).
  const midFlat = stepInfinityGesture(state, 0.44, 0, false);
  assert.equal(midFlat.onTrack, false);
  assert.equal(midFlat.steerNormalized, null);
  assert.ok(midFlat.distance > 0.28);

  // Straight horizontal swipe across the centerline is also rejected
  let swipe = stepInfinityGesture(createInfinityGestureState(), 0, 0, true);
  swipe = stepInfinityGesture(swipe.state, 0.2, 0, false);
  swipe = stepInfinityGesture(swipe.state, 0.42, 0, false);
  swipe = stepInfinityGesture(swipe.state, 0.65, 0, false);
  assert.equal(swipe.onTrack, false);
  assert.equal(swipe.steerNormalized, null);
});

test('continuity bias smoothly passes through the center crossing', () => {
  // Approaching center crossing from left-upper lobe (t ~ 1.85*PI -> 0)
  const beforeCross = findClosestInfinityPoint(-0.2, -0.35, Math.PI * 1.85);
  const atCross = findClosestInfinityPoint(0, 0, beforeCross.point.t);
  const distToZero = Math.min(atCross.point.t, Math.PI * 2 - atCross.point.t);
  assert.ok(distToZero < 0.2, `Expected parameter near 0, got ${atCross.point.t}`);

  // Curve amplitude sanity check
  assert.ok(INFINITY_AMP_Y > 0.5 && INFINITY_AMP_X > 0.7);
});
