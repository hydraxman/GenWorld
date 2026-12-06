// Heliocentric, coplanar circular orbits. Positions in AU, elapsed time in days.
const { PI, sin, cos, sqrt } = Math;
const r1 = 1, r2 = 1.523679, year = 365.256;
const auKm = 149597870.7, earthRate = 2 * PI / year, marsRate = earthRate / r2 ** 1.5;
const a = (r1 + r2) / 2, e = (r2 - r1) / (r2 + r1);
const flightDays = year * a ** 1.5 / 2;
const speedUnit = earthRate * auKm / 86400;
const speedAt = r => speedUnit * sqrt(2 / r - 1 / a);
export const transfer = Object.freeze({
  r1, r2, a, e, flightDays,
  lead: PI - marsRate * flightDays,
  windowDays: 2 * PI / (earthRate - marsRate),
  departureDv: speedAt(r1) - speedUnit,
  arrivalDv: speedUnit / sqrt(r2) - speedAt(r2),
});

export function eccentricAnomaly(M, e) {
  let E = M;
  for (let i = 0; i < 5; i++) E -= (E - e * sin(E) - M) / (1 - e * cos(E));
  return E;
}

export function atFraction(fraction, lead = transfer.lead) {
  const f = Math.max(0, Math.min(1, fraction)), day = f * flightDays;
  const E = eccentricAnomaly(PI*f, e);
  const ship = { x: a * (cos(E) - e), y: a * sqrt(1 - e*e) * sin(E) };
  const circle = (r, angle) => ({ x: r * cos(angle), y: r * sin(angle) });
  const mars = circle(r2, lead + marsRate * day);
  const radius = a * (1 - e * cos(E));
  return { day, ship, mars, earth: circle(r1, earthRate * day), radius, speed: speedAt(radius),
    gap: Math.hypot(ship.x - mars.x, ship.y - mars.y) };
}
