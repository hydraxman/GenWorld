import { eccentricAnomaly, transfer as circular } from '../../transfer-math.js';

const { PI, sin, cos, sqrt } = Math;
const rad=PI/180, tau=2*PI, year=365.256, auDayToKms=149597870.7/86400;
function orbit(a,e,inc,node,peri){
  const O=node*rad, i=inc*rad, w=(peri-node)*rad;
  const P=[cos(O)*cos(w)-sin(O)*sin(w)*cos(i),sin(O)*cos(w)+cos(O)*sin(w)*cos(i),sin(w)*sin(i)];
  const Q=[-cos(O)*sin(w)-sin(O)*cos(w)*cos(i),-sin(O)*sin(w)+cos(O)*cos(w)*cos(i),cos(w)*sin(i)];
  return {a,e,inc,node,peri,P,Q,b:a*sqrt(1-e*e),n:tau/(year*a**1.5)};
}
const rotate=(o,x,y)=>o.P.map((c,i)=>c*x+o.Q[i]*y);
export const sample=(o,E)=>rotate(o,o.a*(cos(E)-o.e),o.b*sin(E));
export function stateAt(o,M){
  const E=eccentricAnomaly(M,o.e), dEdt=o.n/(1-o.e*cos(E))*auDayToKms;
  return {p:sample(o,E),v:rotate(o,-o.a*sin(E)*dEdt,o.b*cos(E)*dEdt)};
}
function meanAtTrue(nu,e){
  const E=2*Math.atan2(sqrt(1-e)*sin(nu/2),sqrt(1+e)*cos(nu/2));
  return E-e*sin(E);
}
export const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
export function flight(s,f,aligned=false){
  const day=Math.min(1,Math.max(0,f))*s.days;
  return { day, earth:stateAt(s.earth,s.start+day*s.earth.n), mars:stateAt(s.mars,(aligned?s.alignedMars0:s.mars0)+day*s.mars.n),
    ship:stateAt(s.arc,day*s.arc.n) };
}
function rendezvous(earth,mars){
  // The endpoints are opposite on the line of nodes. Set phases rather than
  // pretending these simultaneous positions are an ephemeris for a real date.
  const launch=mars.node+180;
  const start=meanAtTrue((launch-earth.peri)*rad,earth.e);
  const arrival=meanAtTrue((mars.node-mars.peri)*rad,mars.e);
  const r1=Math.hypot(...stateAt(earth,start).p),r2=Math.hypot(...stateAt(mars,arrival).p);
  const arc=orbit((r1+r2)/2,(r2-r1)/(r2+r1),0,0,launch);
  const days=PI/arc.n;
  // Earth departs on the descending-node ray of Mars: putting Mars there
  // aligns the heliocentric directions without rotating either orbit.
  const alignedMars0=meanAtTrue((launch-mars.peri)*rad,mars.e);
  const s={earth,mars,arc,days,start,mars0:arrival-mars.n*days,alignedMars0};
  const from=flight(s,0),to=flight(s,1);
  return {...s,dv1:distance(from.ship.v,from.earth.v),dv2:distance(to.mars.v,to.ship.v)};
}
// JPL Approximate Positions, Table 1, J2000. EM Bary stands in for Earth;
// treat its -0.00001531° inclination as the zero reference plane.
const node=49.55953891;
export const systems={
  elliptic:rendezvous(orbit(1.00000261,.01671123,0,0,102.93768193),
                      orbit(1.52371034,.09339410,1.84969142,node,-23.94362959)),
  ideal:rendezvous(orbit(circular.r1,0,0,0,0),orbit(circular.r2,0,0,node,0)),
};
