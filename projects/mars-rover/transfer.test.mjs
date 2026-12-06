import test from 'node:test';
import assert from 'node:assert/strict';
import { transfer, atFraction } from './transfer-math.js';

const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (actual, expected, tolerance) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} vs ${expected}`);

test('the outward half ellipse is tangent to the two circles and meets a moving Mars', () => {
  const launch = atFraction(0), arrival = atFraction(1);
  near(distance(launch.ship, launch.earth), 0, 1e-9);
  near(distance(arrival.ship, arrival.mars), 0, 1e-9);
  near(transfer.flightDays, 259, .5);
  near(transfer.lead * 180 / Math.PI, 44.3, .1);
  near(transfer.departureDv, 2.94, .01);
  near(transfer.arrivalDv, 2.65, .01);
  near(transfer.windowDays, 780, 1);
  near(launch.ship.y, 0, 1e-9);
  near(arrival.ship.x, -1.524, .001);
});

test('elapsed time, not uniform angle, sets the spacecraft position and speed', () => {
  const mid = atFraction(.5);
  near(mid.ship.x, -.5165, .001);
  near(mid.ship.y, 1.2090, .001);
  assert.ok(atFraction(0).speed > mid.speed && mid.speed > atFraction(1).speed);
  assert.ok(distance(atFraction(.25).ship, atFraction(0).ship) > distance(atFraction(1).ship, atFraction(.75).ship));
});

test('launching with planets aligned reaches the same orbit but misses the planet', () => {
  const normal = atFraction(1), missed = atFraction(1, 0);
  near(distance(normal.ship, missed.ship), 0, 1e-9);
  near(distance(missed.ship, missed.mars), 1.15, .01);
});
