import test from 'node:test';
import assert from 'node:assert/strict';
import { transfer, atFraction } from './transfer-math.js';
import { systems, sample, stateAt, flight } from './transfer/space/orbits.js';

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

test('the spatial orbits have a solar focus, different apsidal directions and Mars leaves the ecliptic', () => {
  const { earth, mars } = systems.elliptic;
  for (const [body, lo, hi] of [[earth,.98329,1.01671],[mars,1.38140,1.66602]]) {
    const q=sample(body,0), Q=sample(body,Math.PI);
    near(Math.hypot(...q),lo,.00002); near(Math.hypot(...Q),hi,.00002);
    assert.ok(Math.hypot(...q.map((x,i)=>(x+Q[i])/2))>.015, 'the Sun is not at the ellipse centre');
    assert.ok(Math.hypot(...stateAt(body,0).v)>Math.hypot(...stateAt(body,Math.PI).v), 'faster near the Sun');
  }
  const m=sample(mars,0), e=sample(earth,0);
  near(Math.atan2(e[1],e[0])*180/Math.PI,102.938,.005);
  near(Math.atan2(m[1],m[0])*180/Math.PI,-23.95,.04);
  assert.ok(m[2]<-.04 && Math.abs(e[2])<1e-6, 'Mars perihelion is below the Earth plane');
});

test('the near-Hohmann example meets a moving inclined Mars at its node, not its drawn orbit alone', () => {
  const gap=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));
  for(const [system,days] of [[systems.elliptic,252.36],[systems.ideal,258.87]]){
    const start=flight(system,0), mid=flight(system,.5), end=flight(system,1);
    near(start.day,0,1e-8);near(end.day,days,.02);
    near(gap(start.ship.p,start.earth.p),0,1e-8);near(gap(end.ship.p,end.mars.p),0,1e-8);
    near(end.ship.p[2],0,1e-7);assert.ok(gap(start.mars.p,end.mars.p)>2);
    assert.ok(gap(start.ship.p,mid.ship.p)>gap(mid.ship.p,end.ship.p));
  }
  near(systems.ideal.dv1,2.945,.005);near(systems.ideal.dv2,2.649,.005);
  const end=flight(systems.elliptic,1);
  assert.ok(Math.abs(end.mars.v[2]-end.ship.v[2])>.4, 'arrival has a real out-of-plane velocity mismatch (km/s)');
});

test('the aligned-launch experiment changes only Mars’s phase on its inclined ellipse', () => {
  const s=systems.elliptic, start=flight(s,0,true), end=flight(s,1,true), window=flight(s,1);
  const longitude=p=>Math.atan2(p[1],p[0]);
  near(longitude(start.mars.p)-longitude(start.earth.p),0,1e-9);
  near(start.mars.p[2],0,1e-9);
  for(const f of [0,.5,1]){
    const nominal=flight(s,f),aligned=flight(s,f,true);
    assert.deepEqual(aligned.ship,nominal.ship);assert.deepEqual(aligned.earth,nominal.earth);
  }
  near(Math.hypot(...end.mars.p.map((v,i)=>v-window.ship.p[i])),.75728,.00002);
});
